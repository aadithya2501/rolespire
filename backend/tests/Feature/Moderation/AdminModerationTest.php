<?php

declare(strict_types=1);

namespace Tests\Feature\Moderation;

use App\Enums\JobStatus;
use App\Enums\ListingModeration;
use App\Enums\ModerationActionType;
use App\Enums\ReportStatus;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\User;
use App\Notifications\AccountSuspendedNotification;
use App\Notifications\ListingRemovedNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use LogicException;
use Tests\TestCase;

/** The admin area's API: queue, review, decisions, accounts, activity (spec §5.2–5.5). */
final class AdminModerationTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->admin = User::factory()->admin()->create(['name' => 'Aadi']);
        $this->company = Company::factory()->create(['name' => 'QuickHire Solutions']);
    }

    private function job(array $attributes = [], ?string $state = 'published'): JobListing
    {
        return JobListing::factory()->for($this->company)->{$state}()->create($attributes);
    }

    private function reports(JobListing $job, int $count, array $attributes = []): void
    {
        JobReport::factory()->for($job, 'job')->count($count)->create($attributes);
    }

    private function asAdmin(): static
    {
        return $this->actingAs($this->admin);
    }

    public function test_only_admins_reach_the_admin_api(): void
    {
        $this->getJson('/api/v1/admin/reports')->assertUnauthorized();
        $this->actingAs(User::factory()->seeker()->create())->getJson('/api/v1/admin/reports')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->company->owner)->getJson('/api/v1/admin/accounts')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->asAdmin()->getJson('/api/v1/admin/reports')->assertOk();
    }

    public function test_the_queue_puts_held_jobs_first_then_most_reported(): void
    {
        $one = $this->job(['title' => 'One report']);
        $this->reports($one, 1, ['reason' => 'spam']);
        $two = $this->job(['title' => 'Two reports']);
        $this->reports($two, 2, ['reason' => 'misleading']);
        $held = $this->job(['title' => 'Held'], 'held');
        $this->reports($held, 3);
        $quiet = $this->job(['title' => 'Never reported']);
        $done = $this->job(['title' => 'Dismissed']);
        $this->reports($done, 2, ['status' => ReportStatus::Dismissed, 'open_slot' => null]);

        $response = $this->asAdmin()->getJson('/api/v1/admin/reports')->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.job.title', 'Held')
            ->assertJsonPath('data.0.moderation', 'held')
            ->assertJsonPath('data.0.open_reports', 3)
            ->assertJsonPath('data.0.reasons.0.label', 'Asks for money or fees')
            ->assertJsonPath('data.0.reasons.0.count', 3)
            ->assertJsonPath('data.0.job.company_name', 'QuickHire Solutions')
            ->assertJsonPath('data.1.job.title', 'Two reports')
            ->assertJsonPath('data.1.moderation', null)
            ->assertJsonPath('data.2.job.title', 'One report')
            ->assertJsonPath('meta.open_jobs', 3)
            ->assertJsonPath('meta.held_jobs', 1);
        $response->assertDontSee($quiet->title);

        $this->getJson('/api/v1/admin/reports?state=dismissed')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.job.title', 'Dismissed');
    }

    public function test_reports_from_suspended_people_stop_counting_in_the_queue(): void
    {
        $onlySuspended = $this->job(['title' => 'Only a suspended person reported this']);
        JobReport::factory()->for($onlySuspended, 'job')->for(User::factory()->seeker()->suspended(), 'reporter')->create();
        $mixed = $this->job(['title' => 'Mixed reports']);
        JobReport::factory()->for($mixed, 'job')->for(User::factory()->seeker()->suspended(), 'reporter')->create();
        JobReport::factory()->for($mixed, 'job')->create();

        $this->asAdmin()->getJson('/api/v1/admin/reports')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.job.title', 'Mixed reports')
            ->assertJsonPath('data.0.open_reports', 1)
            ->assertJsonPath('data.0.reasons.0.count', 1)
            ->assertJsonPath('meta.open_jobs', 1);
    }

    public function test_reports_never_name_who_sent_them(): void
    {
        $job = $this->job();
        $reporter = User::factory()->seeker()->create(['name' => 'Priya Reporter', 'email' => 'priya@example.com']);
        JobReport::factory()->for($job, 'job')->for($reporter, 'reporter')->create(['note' => 'They asked for ₹1,999.']);

        $this->asAdmin()->getJson("/api/v1/admin/jobs/{$job->id}")->assertOk()
            ->assertJsonPath('data.reports.0.note', 'They asked for ₹1,999.')
            ->assertJsonPath('data.reports.0.label', 'Asks for money or fees')
            ->assertJsonPath('data.employer.company.name', 'QuickHire Solutions')
            ->assertJsonPath('data.job.title', $job->title)
            ->assertDontSee('Priya Reporter')
            ->assertDontSee('priya@example.com')
            ->assertJsonMissingPath('data.reports.0.user_id');

        $this->getJson('/api/v1/admin/reports')->assertDontSee('Priya')->assertDontSee('priya@');
    }

    public function test_dismissing_puts_a_held_job_back_up(): void
    {
        $job = $this->job([], 'held');
        $this->reports($job, 3);

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/dismiss", ['reason' => 'Checked: a real opening.'])
            ->assertOk()->assertJsonPath('data.job.moderation', null);

        $this->assertNull($job->fresh()->moderation);
        $this->assertSame(0, JobReport::query()->open()->count());
        $this->assertSame(3, JobReport::query()->where('status', 'dismissed')->whereNull('open_slot')->count());
        $this->assertTrue(JobListing::query()->open()->whereKey($job->id)->exists());
        Notification::assertNothingSent();
    }

    public function test_removing_hides_the_job_for_good_and_emails_the_employer(): void
    {
        $job = $this->job();
        $this->reports($job, 2);

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/remove", ['reason' => 'Asks applicants to pay a registration fee.'])
            ->assertOk()->assertJsonPath('data.job.moderation', 'removed');

        $job->refresh();
        $this->assertSame(ListingModeration::Removed, $job->moderation);
        $this->assertSame('Asks applicants to pay a registration fee.', $job->moderation_reason);
        $this->assertSame(JobStatus::Published, $job->status); // the employer's own status is untouched
        $this->assertSame(2, JobReport::query()->where('status', 'actioned')->count());
        $this->assertFalse(JobListing::query()->viewable()->whereKey($job->id)->exists());
        Notification::assertSentTo($this->company->owner, ListingRemovedNotification::class);
    }

    public function test_restoring_brings_a_removed_job_back(): void
    {
        $job = $this->job([], 'removed');

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/restore", ['reason' => 'The employer showed it was genuine.'])
            ->assertOk()->assertJsonPath('data.job.moderation', null);

        $job->refresh();
        $this->assertNull($job->moderation);
        $this->assertNull($job->moderation_reason);
        $this->assertTrue($job->isOpen());
    }

    public function test_dismiss_and_restore_only_clear_moderation(): void
    {
        // Held, and its closing date passed meanwhile: cleared, it stays closed.
        $job = $this->job(['status' => JobStatus::Closed, 'moderation' => ListingModeration::Held, 'moderated_at' => now()]);
        $this->reports($job, 3);

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/dismiss", ['reason' => 'Checked: a real opening.'])->assertOk();

        $job->refresh();
        $this->assertNull($job->moderation);
        $this->assertSame(JobStatus::Closed, $job->status);
        $this->assertFalse($job->isOpen());
    }

    public function test_suspending_an_employer_signs_them_out_hides_their_jobs_and_company(): void
    {
        $owner = $this->company->owner;
        $live = $this->job();
        $this->reports($live, 1);
        DB::table('sessions')->insert(['id' => 'abc', 'user_id' => $owner->id, 'payload' => '', 'last_activity' => time()]);
        DB::table('sessions')->insert(['id' => 'other', 'user_id' => $this->admin->id, 'payload' => '', 'last_activity' => time()]);

        $this->asAdmin()->postJson("/api/v1/admin/accounts/{$owner->id}/suspend", ['reason' => 'Posts fee-taking listings.'])
            ->assertOk()->assertJsonPath('data.suspended', true);

        $owner->refresh();
        $this->assertTrue($owner->isSuspended());
        $this->assertSame('Posts fee-taking listings.', $owner->suspension_reason);
        $this->assertSame(0, DB::table('sessions')->where('user_id', $owner->id)->count());
        $this->assertSame(1, DB::table('sessions')->where('user_id', $this->admin->id)->count());
        $this->assertFalse(JobListing::query()->open()->whereKey($live->id)->exists());
        $this->assertNull($live->fresh()->moderation); // kept as it was, not removed one by one
        $this->assertSame(1, JobReport::query()->where('status', 'actioned')->count());
        $this->assertFalse(Company::query()->listed()->whereKey($this->company->id)->exists());
        $this->assertSame(1, ModerationAction::query()->where('action', 'suspended')->count());
        Notification::assertSentTo($owner, AccountSuspendedNotification::class);
    }

    public function test_restoring_an_account_brings_everything_back_except_removed_listings(): void
    {
        $owner = User::factory()->employer()->suspended()->create();
        $company = Company::factory()->for($owner, 'owner')->create();
        $live = JobListing::factory()->for($company)->published()->create();
        $removed = JobListing::factory()->for($company)->removed()->create();

        $this->asAdmin()->postJson("/api/v1/admin/accounts/{$owner->id}/restore", ['reason' => 'Verified the company by phone.'])
            ->assertOk()->assertJsonPath('data.suspended', false);

        $this->assertFalse($owner->fresh()->isSuspended());
        $this->assertTrue(JobListing::query()->open()->whereKey($live->id)->exists());
        $this->assertFalse(JobListing::query()->viewable()->whereKey($removed->id)->exists());
        $this->assertSame(1, ModerationAction::query()->where('action', 'unsuspended')->count());
    }

    public function test_admins_cannot_be_suspended(): void
    {
        $other = User::factory()->admin()->create();

        $this->asAdmin()->postJson("/api/v1/admin/accounts/{$other->id}/suspend", ['reason' => 'Testing what happens.'])->assertForbidden();
        $this->postJson("/api/v1/admin/accounts/{$this->admin->id}/suspend", ['reason' => 'Testing what happens.'])->assertForbidden();
        $this->assertSame(0, User::query()->whereNotNull('suspended_at')->count());
    }

    public function test_every_action_needs_a_reason_of_ten_characters(): void
    {
        $job = $this->job([], 'held');
        $seeker = User::factory()->seeker()->create();

        foreach (["/api/v1/admin/jobs/{$job->id}/dismiss", "/api/v1/admin/jobs/{$job->id}/remove", "/api/v1/admin/accounts/{$seeker->id}/suspend"] as $url) {
            $this->asAdmin()->postJson($url, ['reason' => 'Too short'])->assertUnprocessable()->assertJsonValidationErrors('reason');
            $this->postJson($url, [])->assertUnprocessable()->assertJsonValidationErrors('reason');
            $this->postJson($url, ['reason' => str_repeat('a', 501)])->assertUnprocessable()->assertJsonValidationErrors('reason');
        }
        $this->assertSame(0, ModerationAction::query()->count());
    }

    public function test_every_action_is_recorded_once_and_cannot_be_changed(): void
    {
        $job = $this->job();
        $this->reports($job, 1);

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/remove", ['reason' => 'Asks applicants to pay a fee.'])->assertOk();

        $entry = ModerationAction::query()->sole();
        $this->assertSame($this->admin->id, $entry->admin_id);
        $this->assertSame('removed', $entry->action->value);
        $this->assertSame('job', $entry->subject_type);
        $this->assertSame($job->id, $entry->subject_id);
        $this->assertSame('Asks applicants to pay a fee.', $entry->reason);

        $this->expectException(LogicException::class);
        $entry->forceFill(['reason' => 'Changed'])->save();
    }

    public function test_the_record_cannot_be_deleted(): void
    {
        $entry = ModerationAction::record($this->admin, ModerationActionType::Dismissed, $this->job(), 'Checked: a real opening.');

        $this->expectException(LogicException::class);
        $entry->delete();
    }

    public function test_activity_filters_by_action_and_admin(): void
    {
        $other = User::factory()->admin()->create(['name' => 'Meera']);
        $job = $this->job(['title' => 'Data Entry Operator'], 'held');
        $seeker = User::factory()->seeker()->create(['name' => 'Ravi K']);

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/remove", ['reason' => 'Asks applicants to pay a fee.'])->assertOk();
        $this->app['auth']->forgetGuards();
        $this->actingAs($other)->postJson("/api/v1/admin/accounts/{$seeker->id}/suspend", ['reason' => 'Spams employers with reports.'])->assertOk();

        $this->getJson('/api/v1/admin/activity')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.action', 'suspended')
            ->assertJsonPath('data.0.admin.name', 'Meera')
            ->assertJsonPath('data.0.subject.type', 'account')
            ->assertJsonPath('data.0.subject.label', 'Ravi K')
            ->assertJsonPath('data.1.action_label', 'Removed')
            ->assertJsonPath('data.1.subject.label', 'Data Entry Operator');

        $this->getJson('/api/v1/admin/activity?action=removed')->assertJsonCount(1, 'data')->assertJsonPath('data.0.admin.name', 'Aadi');
        $this->getJson("/api/v1/admin/activity?admin_id={$other->id}")->assertJsonCount(1, 'data')->assertJsonPath('data.0.action', 'suspended');
    }

    public function test_accounts_search_and_filters(): void
    {
        $owner = $this->company->owner;
        $owner->forceFill(['name' => 'Ravi Kumar', 'email' => 'ravi@quickhire.example'])->save();
        $this->job();
        User::factory()->seeker()->create(['name' => 'Asha Verma', 'email' => 'asha@example.com']);
        User::factory()->seeker()->suspended()->create(['name' => 'Spammy Sam']);

        // A distinctive term: random factory names ("Travis") can contain "ravi".
        $this->asAdmin()->getJson('/api/v1/admin/accounts?q=quickhire.example')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'ravi@quickhire.example')
            ->assertJsonPath('data.0.role', 'employer')
            ->assertJsonPath('data.0.company.name', 'QuickHire Solutions')
            ->assertJsonPath('data.0.listings.live', 1);

        $this->getJson('/api/v1/admin/accounts?state=suspended')->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Spammy Sam');
        $this->getJson('/api/v1/admin/accounts?role=seeker')->assertJsonCount(2, 'data');
    }

    public function test_acting_on_a_stale_state_is_refused(): void
    {
        $job = $this->job();
        $this->reports($job, 1);

        $this->asAdmin()->postJson("/api/v1/admin/jobs/{$job->id}/remove", ['reason' => 'Asks applicants to pay a fee.'])->assertOk();
        $this->postJson("/api/v1/admin/jobs/{$job->id}/remove", ['reason' => 'Asks applicants to pay a fee.'])->assertStatus(409);
        $this->postJson("/api/v1/admin/jobs/{$job->id}/dismiss", ['reason' => 'Checked: a real opening.'])->assertStatus(409);

        $quiet = $this->job();
        $this->postJson("/api/v1/admin/jobs/{$quiet->id}/dismiss", ['reason' => 'Checked: a real opening.'])->assertStatus(409);
        $this->postJson("/api/v1/admin/jobs/{$quiet->id}/restore", ['reason' => 'Checked: a real opening.'])->assertStatus(409);

        $seeker = User::factory()->seeker()->create();
        $this->postJson("/api/v1/admin/accounts/{$seeker->id}/restore", ['reason' => 'Was never suspended.'])->assertStatus(409);

        $this->assertSame(1, ModerationAction::query()->count());
    }
}
