<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Enums\ApplicationStatus;
use App\Enums\NotificationType;
use App\Events\ApplicationSubmitted;
use App\Events\JobListingExpired;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\User;
use App\Notifications\ApplicantWithdrewNotification;
use App\Notifications\ApplicationReceiptNotification;
use App\Notifications\ApplicationUpdateNotification;
use App\Notifications\ListingExpiredNotification;
use App\Notifications\NewApplicantNotification;
use App\Notifications\PasswordChangedNotification;
use App\Notifications\ResetPasswordNotification;
use App\Notifications\VerifyEmailNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

final class NotificationsTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private User $seeker;

    private JobListing $job;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->company = Company::factory()->create();
        $this->seeker = User::factory()->seeker()->create();
        $this->job = JobListing::factory()->for($this->company)->published()->create(['title' => 'Senior React Developer']);
    }

    // --- email confirmation --------------------------------------------------

    public function test_signing_up_sends_a_confirmation_link_to_the_app(): void
    {
        $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/v1/auth/register', [
            'role' => 'seeker', 'name' => 'Asha Verma', 'email' => 'asha@example.com', 'accept_terms' => true,
            'password' => 'Password1', 'password_confirmation' => 'Password1',
        ])->assertCreated()->assertJsonPath('data.email_verified', false);

        $user = User::where('email', 'asha@example.com')->firstOrFail();
        Notification::assertSentTo($user, VerifyEmailNotification::class, function (VerifyEmailNotification $notification) use ($user) {
            $url = $notification->toMail($user)->actionUrl;

            return str_starts_with($url, config('app.frontend_url').'/verify-email?') && str_contains($url, 'signature=');
        });
    }

    public function test_the_link_confirms_the_email_once_and_only_when_genuine(): void
    {
        $user = User::factory()->seeker()->unverified()->create();
        $url = URL::temporarySignedRoute('auth.verification.verify', now()->addDay(), ['id' => $user->id, 'hash' => sha1($user->email)], absolute: false);

        $this->postJson($url)->assertOk()->assertJsonPath('data.email_verified', true);
        $this->assertTrue($user->fresh()->hasVerifiedEmail());

        $other = User::factory()->unverified()->create();
        $tampered = str_replace("/verify/{$user->id}/", "/verify/{$other->id}/", $url);
        $this->postJson($tampered)->assertForbidden();
        $expired = URL::temporarySignedRoute('auth.verification.verify', now()->subMinute(), ['id' => $other->id, 'hash' => sha1($other->email)], absolute: false);
        $this->postJson($expired)->assertForbidden();
        $this->assertFalse($other->fresh()->hasVerifiedEmail());
    }

    public function test_the_link_can_be_sent_again_a_few_times(): void
    {
        $user = User::factory()->seeker()->unverified()->create();
        $this->actingAs($user);

        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/v1/auth/email/verification-notification')->assertOk();
        }
        $this->postJson('/api/v1/auth/email/verification-notification')->assertTooManyRequests();
        Notification::assertSentToTimes($user, VerifyEmailNotification::class, 3);
    }

    public function test_unconfirmed_accounts_cannot_apply_or_publish(): void
    {
        Storage::fake('local');
        $seeker = User::factory()->seeker()->unverified()->create();
        $resume = Resume::factory()->for($seeker, 'owner')->withFile()->create();
        $this->actingAs($seeker)->postJson("/api/v1/jobs/{$this->job->id}/apply", ['resume_id' => $resume->id])
            ->assertForbidden();

        $employer = User::factory()->employer()->unverified()->create();
        $company = Company::factory()->for($employer, 'owner')->create();
        $draft = JobListing::factory()->for($company)->create();
        $this->actingAs($employer)->patchJson("/api/v1/employer/jobs/{$draft->id}/status", ['status' => 'published'])
            ->assertForbidden()
            ->assertJsonPath('message', 'Confirm your email to publish jobs. We sent you a link when you signed up.');
    }

    // --- application emails ----------------------------------------------------

    public function test_a_new_application_tells_the_employer_and_receipts_are_opt_in(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        ApplicationSubmitted::dispatch($application);

        Notification::assertSentTo($this->company->owner, NewApplicantNotification::class, function ($notification, array $channels) {
            return $channels === ['mail'];
        });
        // Receipts are off by default...
        Notification::assertNotSentTo($this->seeker, ApplicationReceiptNotification::class);

        // ...and arrive once switched on.
        $this->seeker->forceFill(['notification_settings' => ['application_receipts' => true]])->save();
        ApplicationSubmitted::dispatch($application->fresh());
        Notification::assertSentTo($this->seeker, ApplicationReceiptNotification::class);
    }

    public function test_employer_stage_changes_reach_the_seeker_after_a_delay_and_only_the_latest_is_sent(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        $change = app(ChangeApplicationStatus::class);

        $change->byEmployer($application, ApplicationStatus::Rejected, $this->company->owner);
        $change->byEmployer($application, ApplicationStatus::Interview, $this->company->owner, 'Panel on 12 Dec');

        $sent = Notification::sent($this->seeker, ApplicationUpdateNotification::class);
        $this->assertCount(2, $sent);
        $this->assertNotNull($sent->first()->delay);

        // When the delay is up, only the last change still goes out.
        [$first, $last] = [$sent->first(), $sent->last()];
        $this->assertFalse($first->shouldSend($this->seeker, 'mail'));
        $this->assertTrue($last->shouldSend($this->seeker, 'mail'));

        $mail = $last->toMail($this->seeker);
        $this->assertSame('You’re through to the interview', $mail->greeting);
        $this->assertStringContainsString('Panel on 12 Dec', implode(' ', $mail->introLines));
    }

    public function test_seekers_are_not_emailed_about_their_own_withdrawal_but_the_employer_is(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();

        app(ChangeApplicationStatus::class)->withdrawBySeeker($application, $this->seeker);

        Notification::assertNotSentTo($this->seeker, ApplicationUpdateNotification::class);
        Notification::assertSentTo($this->company->owner, ApplicantWithdrewNotification::class);
    }

    public function test_expired_listings_tell_the_employer(): void
    {
        JobListingExpired::dispatch($this->job);

        Notification::assertSentTo($this->company->owner, ListingExpiredNotification::class);
    }

    public function test_every_email_is_queued(): void
    {
        foreach ([NewApplicantNotification::class, ApplicationUpdateNotification::class, ListingExpiredNotification::class,
            ApplicationReceiptNotification::class, ApplicantWithdrewNotification::class, PasswordChangedNotification::class,
            VerifyEmailNotification::class, ResetPasswordNotification::class] as $class) {
            $this->assertTrue(is_subclass_of($class, ShouldQueue::class), "{$class} should be queued");
        }
    }

    // --- settings and unsubscribing ------------------------------------------------

    public function test_settings_show_only_the_emails_for_your_role_and_can_be_changed(): void
    {
        $this->actingAs($this->seeker)->getJson('/api/v1/account/notifications')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.type', 'application_updates')
            ->assertJsonPath('data.0.enabled', true)
            ->assertJsonPath('data.1.enabled', false);

        $this->putJson('/api/v1/account/notifications', ['application_updates' => false, 'applicant_received' => false])
            ->assertOk()
            ->assertJsonPath('data.0.enabled', false);

        $this->assertFalse($this->seeker->fresh()->wantsEmail(NotificationType::ApplicationUpdates));
        $this->assertArrayNotHasKey('applicant_received', $this->seeker->fresh()->notification_settings); // not their role
    }

    public function test_switched_off_emails_are_not_sent(): void
    {
        $this->company->owner->forceFill(['notification_settings' => ['applicant_received' => false]])->save();
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();

        ApplicationSubmitted::dispatch($application);

        Notification::assertNotSentTo($this->company->owner, NewApplicantNotification::class);
    }

    public function test_one_click_unsubscribe_works_without_signing_in(): void
    {
        $owner = $this->company->owner;
        $url = URL::signedRoute('email.unsubscribe', ['user' => $owner->id, 'type' => 'applicant_received'], absolute: false);

        // Opening the link only shows the app's confirmation page...
        $this->get($url)->assertRedirect();
        $this->assertTrue($owner->fresh()->wantsEmail(NotificationType::ApplicantReceived));
        // ...which confirms with a POST.
        $this->post($url)->assertNoContent();
        $this->assertFalse($owner->fresh()->wantsEmail(NotificationType::ApplicantReceived));

        // Mail apps' own button (RFC 8058) posts to the same link.
        $expiredUrl = URL::signedRoute('email.unsubscribe', ['user' => $owner->id, 'type' => 'listing_expired'], absolute: false);
        $this->post($expiredUrl)->assertNoContent();
        $this->assertFalse($owner->fresh()->wantsEmail(NotificationType::ListingExpired));

        // A forged link does nothing.
        $this->get("/api/v1/email/unsubscribe/{$this->seeker->id}/application_updates")->assertForbidden();
        $this->assertTrue($this->seeker->fresh()->wantsEmail(NotificationType::ApplicationUpdates));
    }

    public function test_optional_emails_carry_the_unsubscribe_link_and_headers(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        $mail = (new NewApplicantNotification($application->id))->toMail($this->company->owner);

        $this->assertStringContainsString('/api/v1/email/unsubscribe/'.$this->company->owner->id.'/applicant_received', implode(' ', $mail->outroLines));
        $this->assertNotEmpty($mail->callbacks);
    }

    public function test_every_email_renders_with_the_rolespire_template(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create(['cover_letter' => 'Hello']);
        $owner = $this->company->owner;
        app(ChangeApplicationStatus::class)->byEmployer($application, ApplicationStatus::Interview, $owner, 'Panel');
        $eventId = $application->events()->latest('id')->value('id');

        foreach ([
            [new NewApplicantNotification($application->id), $owner],
            [new ApplicantWithdrewNotification($application->id), $owner],
            [new ListingExpiredNotification($this->job->id), $owner],
            [new ApplicationReceiptNotification($application->id), $this->seeker],
            [new ApplicationUpdateNotification($application->id, $eventId), $this->seeker],
            [new PasswordChangedNotification, $this->seeker],
            [new VerifyEmailNotification, $this->seeker],
            [new ResetPasswordNotification('token'), $this->seeker],
        ] as [$notification, $to]) {
            $html = (string) $notification->toMail($to)->render();
            // The Pay-first theme: peacock links and buttons, the marigold header mark, no old indigo.
            $this->assertStringContainsStringIgnoringCase('#0B6B6F', $html, $notification::class);
            $this->assertStringContainsStringIgnoringCase('#F5B301', $html, $notification::class);
            $this->assertStringNotContainsStringIgnoringCase('#2e3a8c', $html, $notification::class);
            $this->assertStringNotContainsString('Regards', $html);
        }
    }

    public function test_changing_password_sends_a_security_notice(): void
    {
        $this->actingAs($this->seeker)->putJson('/api/v1/account/password', [
            'current_password' => 'Password1', 'password' => 'NewPassword2', 'password_confirmation' => 'NewPassword2',
        ])->assertOk();

        Notification::assertSentTo($this->seeker, PasswordChangedNotification::class);
    }
}
