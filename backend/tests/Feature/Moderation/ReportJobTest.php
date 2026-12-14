<?php

declare(strict_types=1);

namespace Tests\Feature\Moderation;

use App\Actions\Moderation\ReportJob;
use App\Enums\ListingModeration;
use App\Enums\ModerationActionType;
use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Reporting a job, and the automatic hold after three reports (spec §5.1). */
final class ReportJobTest extends TestCase
{
    use RefreshDatabase;

    private JobListing $job;

    protected function setUp(): void
    {
        parent::setUp();
        $this->job = JobListing::factory()->for(Company::factory())->published()->create(['title' => 'Data Entry Operator']);
    }

    private function report(User $user, array $data = ['reason' => 'asks_money'], ?JobListing $job = null)
    {
        $job ??= $this->job;

        return $this->actingAs($user)->postJson("/api/v1/jobs/{$job->slug}/reports", $data);
    }

    private function reportFrom(int $people): void
    {
        foreach (User::factory()->seeker()->count($people)->create() as $person) {
            $this->report($person)->assertCreated();
        }
    }

    public function test_a_confirmed_account_reports_a_job_with_a_reason_and_note(): void
    {
        $seeker = User::factory()->seeker()->create();

        $this->report($seeker, ['reason' => 'asks_money', 'note' => '  They asked me to pay ₹1,999 before the interview.  '])
            ->assertCreated()
            ->assertJsonPath('data.reported', true);

        $report = JobReport::query()->sole();
        $this->assertSame($seeker->id, $report->user_id);
        $this->assertSame($this->job->id, $report->job_listing_id);
        $this->assertSame(ReportReason::AsksForMoney, $report->reason);
        $this->assertSame('They asked me to pay ₹1,999 before the interview.', $report->note);
        $this->assertSame(ReportStatus::Open, $report->status);
        $this->assertNull($this->job->fresh()->moderation); // one report doesn't hide anything
    }

    public function test_employers_can_report_other_employers_jobs(): void
    {
        $this->report(User::factory()->employer()->create())->assertCreated();
    }

    public function test_something_else_needs_a_note_and_notes_have_a_limit(): void
    {
        $seeker = User::factory()->seeker()->create();

        $this->report($seeker, ['reason' => 'other'])->assertUnprocessable()->assertJsonValidationErrors('note');
        $this->report($seeker, ['reason' => 'other', 'note' => '   '])->assertUnprocessable()->assertJsonValidationErrors('note');
        $this->report($seeker, ['reason' => 'asks_money', 'note' => str_repeat('a', 501)])->assertUnprocessable()->assertJsonValidationErrors('note');
        $this->report($seeker, ['reason' => 'not-a-reason'])->assertUnprocessable()->assertJsonValidationErrors('reason');
        $this->report($seeker, ['reason' => 'other', 'note' => 'The office address is a residential flat.'])->assertCreated();
    }

    public function test_one_open_report_per_person_per_job(): void
    {
        $seeker = User::factory()->seeker()->create();
        $this->report($seeker)->assertCreated();

        $this->report($seeker, ['reason' => 'spam'])
            ->assertStatus(409)
            ->assertJsonPath('message', 'You’ve already reported this job.');
        $this->assertSame(1, JobReport::query()->count());
    }

    public function test_employers_cannot_report_their_own_job(): void
    {
        $this->report($this->job->company->owner)->assertForbidden();
        $this->assertSame(0, JobReport::query()->count());
    }

    public function test_unconfirmed_accounts_and_guests_cannot_report(): void
    {
        $this->report(User::factory()->seeker()->unverified()->create())->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/v1/jobs/{$this->job->slug}/reports", ['reason' => 'spam'])->assertUnauthorized();
        $this->assertSame(0, JobReport::query()->count());
    }

    public function test_only_published_jobs_can_be_reported(): void
    {
        $seeker = User::factory()->seeker()->create();
        $company = Company::factory()->create();

        foreach ([
            JobListing::factory()->for($company)->create(), // draft
            JobListing::factory()->for($company)->closed()->create(),
            JobListing::factory()->for($company)->held()->create(),
            JobListing::factory()->for($company)->removed()->create(),
        ] as $job) {
            $this->report($seeker, ['reason' => 'spam'], $job)->assertNotFound();
        }
        $this->assertSame(0, JobReport::query()->count());
    }

    public function test_the_third_report_from_different_people_holds_the_listing(): void
    {
        Notification::fake();

        $this->reportFrom(2);
        $this->assertNull($this->job->fresh()->moderation);
        $this->getJson("/api/v1/jobs/{$this->job->slug}")->assertOk();

        $this->reportFrom(1);

        $job = $this->job->fresh();
        $this->assertSame(ListingModeration::Held, $job->moderation);
        $this->assertNotNull($job->moderated_at);

        $action = ModerationAction::query()->sole();
        $this->assertNull($action->admin_id);
        $this->assertSame(ModerationActionType::Held, $action->action);
        $this->assertSame('job', $action->subject_type);
        $this->assertSame($job->id, $action->subject_id);
        $this->assertSame('Held after 3 reports', $action->reason);

        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/jobs/{$this->job->slug}")->assertNotFound();
        Notification::assertNothingSent(); // no signal to the employer on hold
    }

    public function test_reports_from_suspended_or_unconfirmed_accounts_do_not_count(): void
    {
        JobReport::factory()->for($this->job, 'job')->for(User::factory()->seeker()->suspended(), 'reporter')->create();
        JobReport::factory()->for($this->job, 'job')->for(User::factory()->seeker()->unverified(), 'reporter')->create();

        $this->reportFrom(2);
        $this->assertNull($this->job->fresh()->moderation);

        $this->reportFrom(1);
        $this->assertSame(ListingModeration::Held, $this->job->fresh()->moderation);
    }

    public function test_after_dismissal_people_can_report_again(): void
    {
        $seeker = User::factory()->seeker()->create();
        JobReport::factory()->for($this->job, 'job')->for($seeker, 'reporter')->dismissed()->create();
        JobReport::factory()->for($this->job, 'job')->dismissed()->count(2)->create();

        $this->report($seeker)->assertCreated();
        $this->assertNull($this->job->fresh()->moderation); // dismissed reports don't count towards a hold
        $this->assertSame(1, JobReport::query()->open()->count());
    }

    public function test_eleven_reports_a_day_is_too_many(): void
    {
        $seeker = User::factory()->seeker()->create();
        $jobs = JobListing::factory()->for(Company::factory())->published()->count(11)->create();

        foreach ($jobs->take(10) as $job) {
            $this->report($seeker, ['reason' => 'spam'], $job)->assertCreated();
        }

        $this->report($seeker, ['reason' => 'spam'], $jobs->last())
            ->assertStatus(429)
            ->assertJsonPath('message', 'You can send up to 10 reports a day. Please try again tomorrow.');

        $this->travel(25)->hours();
        $this->report($seeker, ['reason' => 'spam'], $jobs->last())->assertCreated();
    }

    public function test_viewer_reported_is_true_only_for_the_reporter(): void
    {
        $reporter = User::factory()->seeker()->create();
        $other = User::factory()->seeker()->create();
        $this->report($reporter)->assertCreated();

        $this->getJson("/api/v1/jobs/{$this->job->slug}")->assertOk()->assertJsonPath('viewer_reported', true);

        $this->app['auth']->forgetGuards();
        $this->actingAs($other)->getJson("/api/v1/jobs/{$this->job->slug}")->assertOk()->assertJsonPath('viewer_reported', false);

        $this->app['auth']->forgetGuards();
        $this->app['auth']->guard('web')->logout();
        $this->getJson("/api/v1/jobs/{$this->job->slug}")->assertOk()->assertJsonPath('viewer_reported', false);
    }

    public function test_the_job_page_tells_its_employer_it_is_their_own(): void
    {
        $this->actingAs($this->job->company->owner)->getJson("/api/v1/jobs/{$this->job->slug}")
            ->assertOk()->assertJsonPath('viewer_is_owner', true);

        $this->app['auth']->forgetGuards();
        $this->actingAs(User::factory()->employer()->create())->getJson("/api/v1/jobs/{$this->job->slug}")
            ->assertOk()->assertJsonPath('viewer_is_owner', false);
    }

    public function test_concurrent_third_reports_hold_once(): void
    {
        $this->reportFrom(2);
        $action = app(ReportJob::class);

        // Two more reports arriving together: the listing is held, and recorded, once.
        foreach (User::factory()->seeker()->count(2)->create() as $person) {
            $action->handle($person, $this->job->fresh(), ReportReason::Spam, null);
        }

        $this->assertSame(ListingModeration::Held, $this->job->fresh()->moderation);
        $this->assertSame(1, ModerationAction::query()->where('action', 'held')->count());
    }
}
