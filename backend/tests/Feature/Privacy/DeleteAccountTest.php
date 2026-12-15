<?php

declare(strict_types=1);

namespace Tests\Feature\Privacy;

use App\Enums\ApplicationStatus;
use App\Enums\ListingModeration;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\Resume;
use App\Models\SeekerProfile;
use App\Models\Skill;
use App\Models\User;
use App\Notifications\AccountDeletedNotification;
use App\Notifications\NewApplicantNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Mockery;
use Tests\TestCase;

/** Deleting your account (privacy spec §5.4–5.6): nothing personal left; employers keep an empty trace. */
final class DeleteAccountTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private JobListing $job;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
        $this->company = Company::factory()->create(['name' => 'Kaveri Labs']);
        $this->job = JobListing::factory()->for($this->company)->published()->create(['title' => 'Senior React Developer']);
    }

    private function deleteAccount(User $user, string $password = 'Password1')
    {
        return $this->actingAs($user)->deleteJson('/api/v1/account', ['password' => $password]);
    }

    /** A job seeker with something in every place personal data lives. */
    private function seeker(): array
    {
        $seeker = User::factory()->seeker()->create(['name' => 'Asha Verma', 'email' => 'asha@example.com', 'avatar_path' => 'avatars/asha.png']);
        Storage::disk('public')->put('avatars/asha.png', 'png');
        $profile = SeekerProfile::factory()->for($seeker)->create(['phone' => '+91 98450 12345', 'bio' => 'I love building dashboards in Pune.']);
        $profile->skills()->attach(Skill::factory()->create(['name' => 'React']));
        $resumes = Resume::factory()->for($seeker, 'owner')->withFile()->count(2)->create();

        $application = Application::factory()->for($this->job, 'jobListing')->for($seeker, 'applicant')->create([
            'resume_id' => $resumes[0]->id,
            'cover_letter' => 'Dear Kaveri Labs, I build dashboards.',
            'employer_notes' => 'Asha seems strong; call her on Monday.',
            'status' => ApplicationStatus::Interview,
        ]);
        Storage::disk('local')->put($application->resume_snapshot_path, '%PDF copy');
        DB::table('application_status_events')->insert([
            'application_id' => $application->id, 'from_status' => 'submitted', 'to_status' => 'interview',
            'note' => 'Asha, the panel is on 12 Dec.', 'created_at' => now(),
        ]);
        $this->job->forceFill(['applications_count' => 1])->save();

        $seeker->savedJobs()->attach($this->job->id);
        DB::table('sessions')->insert(['id' => 'other-device', 'user_id' => $seeker->id, 'payload' => '', 'last_activity' => time()]);
        DB::table('password_reset_tokens')->insert(['email' => 'asha@example.com', 'token' => 'x', 'created_at' => now()]);

        return [$seeker, $application, $resumes];
    }

    public function test_a_wrong_password_deletes_nothing(): void
    {
        [$seeker] = $this->seeker();

        $this->deleteAccount($seeker, 'Wrong123')
            ->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'That password isn’t right.');

        $this->assertNull($seeker->fresh()->deleted_at);
        $this->assertSame('Asha Verma', $seeker->fresh()->name);
    }

    public function test_admins_cannot_delete_their_account_here(): void
    {
        $admin = User::factory()->admin()->create();

        $this->deleteAccount($admin)->assertForbidden()->assertJsonPath('message', 'Admin accounts can’t be deleted here.');
        $this->assertNull($admin->fresh()->deleted_at);
    }

    public function test_nothing_personal_is_left_of_a_job_seeker(): void
    {
        Notification::fake();
        [$seeker, $application, $resumes] = $this->seeker();

        $this->deleteAccount($seeker)->assertNoContent();

        $row = User::withTrashed()->findOrFail($seeker->id);
        $this->assertNotNull($row->deleted_at);
        $this->assertSame('Deleted account', $row->name);
        $this->assertStringEndsWith('@deleted.invalid', $row->email);
        $this->assertNull($row->avatar_path);
        $this->assertNull($row->terms_accepted_at);
        $this->assertNull($row->notification_settings);
        $this->assertNull($row->email_verified_at);

        $this->assertDatabaseCount('seeker_profiles', 0);
        $this->assertDatabaseCount('resumes', 0);
        $this->assertDatabaseCount('saved_jobs', 0);
        $this->assertSame(0, DB::table('sessions')->where('user_id', $seeker->id)->count());
        $this->assertSame(0, DB::table('password_reset_tokens')->count());

        $trace = $application->fresh();
        $this->assertNull($trace->cover_letter);
        $this->assertNull($trace->employer_notes);
        $this->assertNull($trace->resume_snapshot_path);
        $this->assertNull($trace->resume_original_name);
        $this->assertSame(ApplicationStatus::Interview, $trace->status);
        $this->assertNull(DB::table('application_status_events')->where('application_id', $application->id)->value('note'));

        Storage::disk('public')->assertMissing('avatars/asha.png');
        Storage::disk('local')->assertMissing($application->resume_snapshot_path);
        foreach ($resumes as $resume) {
            Storage::disk('local')->assertMissing($resume->stored_path);
        }

        // Nowhere in the tables that held it.
        foreach (['users', 'seeker_profiles', 'resumes', 'applications', 'application_status_events', 'saved_jobs', 'sessions', 'password_reset_tokens'] as $table) {
            $dump = DB::table($table)->get()->toJson(JSON_UNESCAPED_UNICODE);
            foreach (['Asha', 'asha@example.com', '98450', 'dashboards', 'Monday', '12 Dec'] as $value) {
                $this->assertStringNotContainsString($value, $dump, "{$value} left in {$table}");
            }
        }
    }

    public function test_the_email_can_sign_up_again(): void
    {
        [$seeker] = $this->seeker();
        $this->deleteAccount($seeker)->assertNoContent();
        $this->app['auth']->forgetGuards();

        $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/v1/auth/register', [
            'name' => 'Asha Verma', 'email' => 'asha@example.com', 'password' => 'Secret123',
            'password_confirmation' => 'Secret123', 'role' => 'seeker', 'accept_terms' => true,
        ])->assertCreated();
    }

    public function test_a_deleted_account_cannot_sign_in_anywhere(): void
    {
        [$seeker] = $this->seeker();
        $this->deleteAccount($seeker)->assertNoContent();
        $this->app['auth']->forgetGuards();

        $this->assertSame(0, DB::table('sessions')->where('user_id', $seeker->id)->count());
        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/auth/login', ['email' => 'asha@example.com', 'password' => 'Password1'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', __('auth.failed'));
    }

    public function test_the_confirmation_goes_to_the_old_address_at_once(): void
    {
        Notification::fake();
        [$seeker] = $this->seeker();

        $this->deleteAccount($seeker)->assertNoContent();

        Notification::assertSentOnDemand(
            AccountDeletedNotification::class,
            fn ($notification, array $channels, $notifiable) => $notifiable->routes['mail'] === 'asha@example.com',
        );
    }

    public function test_the_confirmation_is_not_queued(): void
    {
        Queue::fake();
        [$seeker] = $this->seeker();

        $this->deleteAccount($seeker)->assertNoContent();

        Queue::assertNotPushed(SendQueuedNotifications::class);
    }

    public function test_queued_emails_to_a_deleted_account_are_dropped(): void
    {
        $owner = $this->company->owner;
        $application = Application::factory()->for($this->job, 'jobListing')->create();
        $this->deleteAccount($owner)->assertNoContent();

        $deleted = User::withTrashed()->findOrFail($owner->id);
        $this->assertNull($deleted->routeNotificationFor('mail'));

        $sent = fn (): int => count(app('mail.manager')->mailer('array')->getSymfonyTransport()->messages());
        $before = $sent(); // the deletion confirmation, to the old address
        $deleted->notifyNow(new NewApplicantNotification($application->id));
        $this->assertSame($before, $sent());
    }

    public function test_deleting_an_employer_takes_down_their_company_and_listings(): void
    {
        $owner = $this->company->owner;
        $this->company->forceFill(['description' => 'Rohan’s team in Bengaluru.', 'website' => 'https://kaveri.example', 'logo_path' => 'logos/kaveri.png'])->save();
        Storage::disk('public')->put('logos/kaveri.png', 'png');
        [, $application] = $this->seeker();
        $held = JobListing::factory()->for($this->company)->held()->create();
        JobReport::factory()->for($held, 'job')->count(2)->create();

        $this->deleteAccount($owner)->assertNoContent();

        $company = Company::withTrashed()->findOrFail($this->company->id);
        $this->assertNotNull($company->deleted_at);
        $this->assertSame('Kaveri Labs', $company->name);
        $this->assertNull($company->description);
        $this->assertNull($company->website);
        $this->assertNull($company->logo_path);
        Storage::disk('public')->assertMissing('logos/kaveri.png');
        $this->assertSame(0, JobListing::query()->where('company_id', $company->id)->count());

        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/jobs/{$this->job->slug}")->assertNotFound();
        $this->getJson("/api/v1/companies/{$company->slug}")->assertNotFound();

        // The resume copy sent to this employer is erased, and their notes.
        $trace = $application->fresh();
        $this->assertNull($trace->resume_snapshot_path);
        $this->assertNull($trace->employer_notes);
        Storage::disk('local')->assertMissing($application->resume_snapshot_path);

        // The job seeker keeps their own record.
        $seeker = User::query()->findOrFail($application->user_id);
        $this->actingAs($seeker)->getJson("/api/v1/seeker/applications/{$application->id}")->assertOk()
            ->assertJsonPath('data.job.title', 'Senior React Developer')
            ->assertJsonPath('data.job.company_name', 'Kaveri Labs')
            ->assertJsonPath('data.job.is_open', false)
            ->assertJsonPath('data.cover_letter', 'Dear Kaveri Labs, I build dashboards.')
            ->assertJsonPath('data.events.0.note', 'Asha, the panel is on 12 Dec.');

        // Reports about their listings are settled, and the record says why.
        $this->assertSame(0, JobReport::query()->open()->count());
        $this->assertSame(1, ModerationAction::query()->where('action', 'account_deleted')->count());
        $this->assertSame(ListingModeration::Held, JobListing::withTrashed()->find($held->id)->moderation);
    }

    public function test_employers_see_an_empty_trace_everywhere(): void
    {
        [$seeker, $application] = $this->seeker();
        $this->deleteAccount($seeker)->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->company->owner);

        $this->getJson("/api/v1/employer/jobs/{$this->job->id}/applications")->assertOk()
            ->assertJsonPath('data.0.applicant.name', 'Deleted applicant')
            ->assertJsonPath('data.0.applicant.email', null)
            ->assertJsonPath('data.0.applicant.deleted', true)
            ->assertJsonPath('data.0.status', 'interview')
            ->assertJsonPath('data.0.can_change_status', false)
            ->assertJsonPath('meta.counts.all', 1);
        $this->getJson("/api/v1/employer/applications/{$application->id}")->assertOk()
            ->assertJsonPath('data.applicant.name', 'Deleted applicant')
            ->assertJsonPath('data.cover_letter', null)
            ->assertJsonPath('data.employer_notes', null)
            ->assertJsonPath('data.resume_original_name', null)
            ->assertJsonPath('data.profile', null);
        $this->getJson('/api/v1/employer/applications')->assertOk()->assertJsonPath('data.0.applicant.name', 'Deleted applicant');
        $this->getJson('/api/v1/employer/overview')->assertOk()->assertJsonPath('data.latest_applicants.0.name', 'Deleted applicant');

        $this->getJson("/api/v1/employer/applications/{$application->id}/resume")->assertStatus(410)
            ->assertJsonPath('message', 'This applicant deleted their account.');
        $this->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'offered'])->assertStatus(409);
        $this->patchJson("/api/v1/employer/applications/{$application->id}", ['employer_notes' => 'x'])->assertStatus(409);
    }

    public function test_deleted_reporters_stop_counting(): void
    {
        $reporter = User::factory()->seeker()->create();
        JobReport::factory()->for($this->job, 'job')->for($reporter, 'reporter')->create();
        $this->deleteAccount($reporter)->assertNoContent();
        $this->app['auth']->forgetGuards();

        foreach (User::factory()->seeker()->count(2)->create() as $person) {
            $this->actingAs($person)->postJson("/api/v1/jobs/{$this->job->slug}/reports", ['reason' => 'spam'])->assertCreated();
            $this->app['auth']->forgetGuards();
        }

        $this->assertNull($this->job->fresh()->moderation);
    }

    public function test_missing_files_do_not_stop_deletion(): void
    {
        [$seeker, , $resumes] = $this->seeker();
        Storage::disk('local')->delete($resumes[0]->stored_path);

        $this->deleteAccount($seeker)->assertNoContent();

        $this->assertDatabaseCount('resumes', 0);
    }

    public function test_a_file_that_cannot_be_removed_is_logged(): void
    {
        [$seeker] = $this->seeker();
        $disk = Mockery::mock(Storage::disk('local'))->makePartial();
        $disk->shouldReceive('delete')->andReturn(false); // what the disk reports when it can't (it doesn't throw)
        Storage::set('local', $disk);
        Log::spy();

        $this->deleteAccount($seeker)->assertNoContent();

        Log::shouldHaveReceived('warning')->withArgs(fn ($message) => str_contains($message, 'left a file'))->atLeast()->once();
    }
}
