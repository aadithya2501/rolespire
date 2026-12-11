<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Enums\ApplicationStatus;
use App\Events\ApplicationStatusChanged;
use App\Events\ApplicationSubmitted;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Tests\Support\ResumeUploads;
use Tests\TestCase;

final class ApplicationsTest extends TestCase
{
    use RefreshDatabase;

    private User $seeker;

    private Company $company;

    private JobListing $job;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->seeker = User::factory()->seeker()->create();
        $this->company = Company::factory()->create();
        $this->job = JobListing::factory()->for($this->company)->published()->create();
    }

    private function apply(array $data, ?JobListing $job = null)
    {
        $job ??= $this->job;

        return $this->actingAs($this->seeker)->post("/api/v1/jobs/{$job->id}/apply", $data, ['Accept' => 'application/json']);
    }

    // --- applying --------------------------------------------------------------

    public function test_applying_with_a_saved_resume_keeps_a_copy(): void
    {
        Event::fake([ApplicationSubmitted::class]);
        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create(['original_name' => 'Asha.pdf']);

        $this->apply(['resume_id' => $resume->id, 'cover_letter' => '  I build dashboards.  '])
            ->assertCreated()
            ->assertJsonPath('data.status', 'submitted')
            ->assertJsonPath('data.status_label', 'Applied')
            ->assertJsonPath('data.cover_letter', 'I build dashboards.')
            ->assertJsonPath('data.events.0.status', 'submitted')
            ->assertJsonMissingPath('data.employer_notes');

        $application = Application::firstOrFail();
        $this->assertNotSame($resume->stored_path, $application->resume_snapshot_path);
        Storage::disk('local')->assertExists($application->resume_snapshot_path);
        $this->assertSame(1, $this->job->fresh()->applications_count);
        Event::assertDispatched(ApplicationSubmitted::class);

        // Deleting the saved resume leaves the employer's copy intact.
        $this->actingAs($this->seeker)->deleteJson("/api/v1/seeker/resumes/{$resume->id}")->assertNoContent();
        Storage::disk('local')->assertExists($application->resume_snapshot_path);
        $this->assertNull($application->fresh()->resume_id);
    }

    public function test_applying_with_a_new_upload_saves_it_to_resumes(): void
    {
        $this->apply(['file' => ResumeUploads::docx()])->assertCreated();

        $this->assertSame(1, $this->seeker->resumes()->count());
        $this->assertTrue($this->seeker->resumes()->first()->is_default);
    }

    public function test_one_application_per_job(): void
    {
        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();

        $this->apply(['resume_id' => $resume->id])->assertCreated();
        $this->apply(['resume_id' => $resume->id])->assertStatus(409);

        $this->assertSame(1, Application::count());
        $this->assertSame(1, $this->job->fresh()->applications_count);
    }

    public function test_closed_expired_and_draft_jobs_do_not_accept_applications(): void
    {
        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();

        foreach ([
            JobListing::factory()->for($this->company)->closed()->create(),
            JobListing::factory()->for($this->company)->published()->create(['expires_at' => now()->subMinute()]),
            JobListing::factory()->for($this->company)->create(), // draft
        ] as $job) {
            $this->apply(['resume_id' => $resume->id], $job)->assertUnprocessable()->assertJsonValidationErrors('job');
        }
    }

    public function test_application_validation(): void
    {
        $theirs = Resume::factory()->withFile()->create();

        $this->apply([])->assertUnprocessable()->assertJsonValidationErrors(['resume_id', 'file']);
        $this->apply(['resume_id' => $theirs->id])->assertUnprocessable()->assertJsonValidationErrors('resume_id');
        $this->apply(['file' => ResumeUploads::renamedExecutable()])->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->apply(['file' => ResumeUploads::pdf(), 'cover_letter' => str_repeat('a', 3001)])
            ->assertUnprocessable()->assertJsonValidationErrors('cover_letter');
    }

    public function test_only_seekers_can_apply(): void
    {
        $this->actingAs(User::factory()->employer()->create())
            ->postJson("/api/v1/jobs/{$this->job->id}/apply", [])
            ->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/v1/jobs/{$this->job->id}/apply", [])->assertUnauthorized();
    }

    public function test_the_job_page_tells_a_seeker_they_applied(): void
    {
        $this->actingAs($this->seeker)->getJson("/api/v1/jobs/{$this->job->slug}")->assertJsonPath('viewer_application', null);

        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();
        $this->apply(['resume_id' => $resume->id]);

        $this->getJson("/api/v1/jobs/{$this->job->slug}")
            ->assertJsonPath('viewer_application.status', 'submitted')
            ->assertJsonPath('viewer_application.status_label', 'Applied');
    }

    // --- seeker views ------------------------------------------------------------

    public function test_seekers_see_only_their_own_applications_without_employer_notes(): void
    {
        $mine = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create(['employer_notes' => 'secret']);
        $theirs = Application::factory()->for($this->job)->create();

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/applications')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $mine->id)
            ->assertJsonPath('data.0.job.title', $this->job->title)
            ->assertJsonMissingPath('data.0.employer_notes');

        $this->getJson("/api/v1/seeker/applications/{$mine->id}")->assertOk()->assertDontSee('secret');
        $this->getJson("/api/v1/seeker/applications/{$theirs->id}")->assertForbidden();
    }

    public function test_seekers_can_withdraw_while_the_outcome_is_open(): void
    {
        Event::fake([ApplicationStatusChanged::class]);
        $active = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->status(ApplicationStatus::Interview)->create();
        $hired = Application::factory()->for($this->seeker, 'applicant')->status(ApplicationStatus::Hired)->create();

        $this->actingAs($this->seeker)->patchJson("/api/v1/seeker/applications/{$active->id}/withdraw")
            ->assertOk()
            ->assertJsonPath('data.status', 'withdrawn')
            ->assertJsonPath('data.can_withdraw', false)
            ->assertJsonPath('data.events.0.status', 'withdrawn');

        $this->patchJson("/api/v1/seeker/applications/{$hired->id}/withdraw")->assertUnprocessable();
        Event::assertDispatchedTimes(ApplicationStatusChanged::class, 1);
    }

    // --- employer views ------------------------------------------------------------

    public function test_employers_list_their_applicants_with_counts(): void
    {
        Application::factory()->for($this->job)->status(ApplicationStatus::Interview)->create();
        Application::factory()->count(2)->for($this->job)->create();
        Application::factory()->create(); // another company's job

        $this->actingAs($this->company->owner)->getJson("/api/v1/employer/jobs/{$this->job->id}/applications")
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.counts.all', 3)
            ->assertJsonPath('meta.counts.submitted', 2)
            ->assertJsonPath('meta.counts.interview', 1)
            ->assertJsonPath('meta.job.title', $this->job->title);

        $this->getJson("/api/v1/employer/jobs/{$this->job->id}/applications?status=interview")->assertJsonCount(1, 'data');
    }

    public function test_per_job_applicants_can_be_fetched_in_larger_pages(): void
    {
        Application::factory()->count(25)->for($this->job)->create();
        $this->actingAs($this->company->owner);

        $this->getJson("/api/v1/employer/jobs/{$this->job->id}/applications")->assertJsonCount(20, 'data');
        $this->getJson("/api/v1/employer/jobs/{$this->job->id}/applications?per_page=100")
            ->assertOk()
            ->assertJsonCount(25, 'data')
            ->assertJsonPath('meta.last_page', 1);
        $this->getJson("/api/v1/employer/jobs/{$this->job->id}/applications?per_page=101")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('per_page');
    }

    public function test_employers_move_applications_freely_and_the_seeker_sees_the_timeline(): void
    {
        Event::fake([ApplicationStatusChanged::class]);
        $application = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        $owner = $this->company->owner;

        $this->actingAs($owner)->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'rejected'])->assertOk();
        // A misclick can be undone, and every change is recorded.
        $this->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'interview', 'note' => 'Panel on 12 Dec'])
            ->assertOk()
            ->assertJsonPath('data.status', 'interview')
            ->assertJsonPath('data.events.0.note', 'Panel on 12 Dec');

        $this->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'withdrawn'])
            ->assertUnprocessable()->assertJsonValidationErrors('status');

        Event::assertDispatched(ApplicationStatusChanged::class, fn ($event) => $event->to === ApplicationStatus::Interview && $event->note === 'Panel on 12 Dec');

        $this->actingAs($this->seeker)->getJson("/api/v1/seeker/applications/{$application->id}")
            ->assertJsonPath('data.events.0.status_label', 'Interview')
            ->assertJsonPath('data.events.1.status_label', 'Not selected');
    }

    public function test_withdrawn_applications_are_final_for_employers(): void
    {
        $application = Application::factory()->for($this->job)->status(ApplicationStatus::Withdrawn)->create();

        $this->actingAs($this->company->owner)
            ->patchJson("/api/v1/employer/applications/{$application->id}/status", ['status' => 'reviewing'])
            ->assertUnprocessable();
    }

    public function test_private_notes_and_resume_download_for_the_owning_employer_only(): void
    {
        $application = Application::factory()->for($this->job)->create(['resume_original_name' => 'Asha CV.pdf']);
        Storage::disk('local')->put($application->resume_snapshot_path, "%PDF-1.4\n");

        $this->actingAs($this->company->owner)
            ->patchJson("/api/v1/employer/applications/{$application->id}", ['employer_notes' => 'Strong React'])
            ->assertOk()
            ->assertJsonPath('data.employer_notes', 'Strong React');

        $this->get("/api/v1/employer/applications/{$application->id}/resume")
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $other = Company::factory()->create()->owner;
        $this->actingAs($other);
        $this->getJson("/api/v1/employer/applications/{$application->id}")->assertForbidden();
        $this->get("/api/v1/employer/applications/{$application->id}/resume")->assertForbidden();
        $this->getJson("/api/v1/employer/jobs/{$this->job->id}/applications")->assertForbidden();
    }
}
