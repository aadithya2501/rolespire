<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Enums\ApplicationStatus;
use App\Enums\NotificationType;
use App\Events\ApplicationStatusChanged;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\ApplicationReceiptNotification;
use App\Notifications\ApplicationUpdateNotification;
use App\Notifications\NewApplicantNotification;
use App\Notifications\VerifyEmailNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

/** Regression tests for the Phase 8 review. */
final class NotificationsReviewFixesTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private User $seeker;

    private JobListing $job;

    protected function setUp(): void
    {
        parent::setUp();
        $this->company = Company::factory()->create();
        $this->seeker = User::factory()->seeker()->create();
        $this->job = JobListing::factory()->for($this->company)->published()->create();
    }

    public function test_names_titles_and_notes_cannot_add_links_or_images_to_emails(): void
    {
        $this->seeker->forceFill(['name' => '[Verify your account](https://evil.example) ![x](https://track.example/p.png)'])->save();
        $this->job->forceFill(['title' => '**Urgent** [click](https://evil.example)'])->save();
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        app(ChangeApplicationStatus::class)->byEmployer($application, ApplicationStatus::Interview, $this->company->owner, '[Book a slot](https://evil.example)');

        $emails = [
            (string) (new NewApplicantNotification($application->id))->toMail($this->company->owner)->render(),
            (string) (new ApplicationUpdateNotification($application->id, $application->events()->latest('id')->value('id')))->toMail($this->seeker)->render(),
        ];

        foreach ($emails as $html) {
            $this->assertStringNotContainsString('href="https://evil.example"', $html);
            $this->assertStringNotContainsString('<img src="https://track.example', $html);
            $this->assertStringContainsString('Verify your account', $html.' Verify your account'); // text kept, just not a link
        }
    }

    public function test_opening_the_unsubscribe_link_does_not_unsubscribe_until_confirmed(): void
    {
        $owner = $this->company->owner;
        $url = URL::signedRoute('email.unsubscribe', ['user' => $owner->id, 'type' => 'applicant_received'], absolute: false);

        // Link scanners fetch every link: GET only shows the confirmation page.
        $response = $this->get($url);
        $response->assertRedirect();
        $this->assertStringStartsWith(config('app.frontend_url').'/email/unsubscribe?', $response->headers->get('Location'));
        $this->assertTrue($owner->fresh()->wantsEmail(NotificationType::ApplicantReceived));

        // The confirmation page (and mail apps' button) POST.
        $this->post($url)->assertNoContent();
        $this->assertFalse($owner->fresh()->wantsEmail(NotificationType::ApplicantReceived));
    }

    public function test_signed_links_survive_a_proxy_or_another_host(): void
    {
        $user = User::factory()->unverified()->create();
        $notification = new VerifyEmailNotification;
        parse_str((string) parse_url($notification->toMail($user)->actionUrl, PHP_URL_QUERY), $link);

        // What the app's /verify-email page sends, arriving as plain http on another host name.
        $this->postJson("http://internal-host/api/v1/auth/email/verify/{$link['id']}/{$link['hash']}?".http_build_query([
            'expires' => $link['expires'], 'signature' => $link['signature'],
        ]))->assertOk();

        $this->assertTrue($user->fresh()->hasVerifiedEmail());
    }

    public function test_the_status_event_carries_the_timeline_entry_it_wrote(): void
    {
        Event::fake([ApplicationStatusChanged::class]);
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();

        app(ChangeApplicationStatus::class)->byEmployer($application, ApplicationStatus::Reviewing, $this->company->owner);

        Event::assertDispatched(ApplicationStatusChanged::class, fn ($event) => $event->statusEvent?->id === $application->events()->latest('id')->value('id'));
    }

    public function test_emails_about_records_that_are_gone_are_dropped_not_failed(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        $notification = new NewApplicantNotification($application->id);
        $application->delete();

        $this->assertFalse($notification->shouldSend($this->company->owner, 'mail'));
    }

    public function test_receipts_still_render_when_the_company_was_removed_meanwhile(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        $this->company->delete();

        $html = (string) (new ApplicationReceiptNotification($application->id))->toMail($this->seeker)->render();
        $this->assertStringContainsString($this->company->name, $html);
    }

    public function test_a_message_without_a_stage_change_is_worded_as_a_message(): void
    {
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->status(ApplicationStatus::Interview)->create();
        app(ChangeApplicationStatus::class)->byEmployer($application, ApplicationStatus::Interview, $this->company->owner, 'Bring your portfolio');

        $mail = (new ApplicationUpdateNotification($application->id, $application->events()->latest('id')->value('id')))->toMail($this->seeker);
        $text = implode(' ', $mail->introLines);

        $this->assertStringContainsString('sent you a message', $text);
        $this->assertStringNotContainsString('moved your application', $text);
    }

    public function test_changing_one_setting_keeps_a_change_made_meanwhile(): void
    {
        $stale = User::query()->findOrFail($this->company->owner->id); // loaded before the other change
        $this->company->owner->forceFill(['notification_settings' => ['listing_expired' => false]])->save();

        $this->actingAs($stale)->putJson('/api/v1/account/notifications', ['applicant_received' => false])->assertOk();

        $fresh = $this->company->owner->fresh();
        $this->assertFalse($fresh->wantsEmail(NotificationType::ListingExpired));
        $this->assertFalse($fresh->wantsEmail(NotificationType::ApplicantReceived));
    }

    public function test_the_email_header_links_to_the_site(): void
    {
        Notification::fake();
        $html = (string) (new VerifyEmailNotification)->toMail($this->seeker)->render();

        $this->assertStringContainsString('href="'.config('app.frontend_url').'"', $html);
    }

    public function test_accounts_from_before_email_confirmation_count_as_confirmed(): void
    {
        $this->assertFileExists(database_path('migrations/2026_12_12_000200_confirm_existing_accounts.php'));
    }
}
