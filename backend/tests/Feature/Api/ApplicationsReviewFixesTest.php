<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Tests\Support\ResumeUploads;
use Tests\TestCase;

/** Regression tests for the Phase 4 review findings. */
final class ApplicationsReviewFixesTest extends TestCase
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

    private function apply(array $data)
    {
        return $this->actingAs($this->seeker)->post("/api/v1/jobs/{$this->job->id}/apply", $data, ['Accept' => 'application/json']);
    }

    public function test_an_employer_change_cannot_overwrite_a_withdrawal_made_meanwhile(): void
    {
        $stale = Application::factory()->for($this->job)->create();
        Application::query()->whereKey($stale->id)->update(['status' => ApplicationStatus::Withdrawn->value]);

        try {
            app(ChangeApplicationStatus::class)->byEmployer($stale, ApplicationStatus::Interview, $this->company->owner);
            $this->fail('Expected the change to be refused.');
        } catch (ValidationException) {
        }

        $this->assertSame(ApplicationStatus::Withdrawn, $stale->fresh()->status);
    }

    public function test_a_seeker_cannot_withdraw_after_an_outcome_set_meanwhile(): void
    {
        $stale = Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        Application::query()->whereKey($stale->id)->update(['status' => ApplicationStatus::Hired->value]);

        $this->expectException(ValidationException::class);
        app(ChangeApplicationStatus::class)->withdrawBySeeker($stale, $this->seeker);
    }

    public function test_the_timeline_records_the_real_previous_stage(): void
    {
        $stale = Application::factory()->for($this->job)->create();
        Application::query()->whereKey($stale->id)->update(['status' => ApplicationStatus::Reviewing->value]);

        app(ChangeApplicationStatus::class)->byEmployer($stale, ApplicationStatus::Interview, $this->company->owner);

        $this->assertSame(ApplicationStatus::Reviewing, $stale->events()->first()->from_status);
    }

    public function test_a_failed_resume_save_leaves_no_file_behind(): void
    {
        Resume::saving(fn () => throw new RuntimeException('database down'));

        try {
            $this->actingAs($this->seeker)->post('/api/v1/seeker/resumes', ['file' => ResumeUploads::pdf()], ['Accept' => 'application/json']);
        } catch (RuntimeException) {
        }

        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_a_failed_application_leaves_no_resume_copy_behind(): void
    {
        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();
        Application::saving(fn () => throw new RuntimeException('database down'));

        try {
            $this->apply(['resume_id' => $resume->id]);
        } catch (RuntimeException) {
        }

        $this->assertSame([$resume->stored_path], Storage::disk('local')->allFiles());
    }

    public function test_losing_a_duplicate_race_does_not_keep_the_new_upload(): void
    {
        // Another request from the same seeker wins while this upload is being saved.
        Resume::created(fn () => Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create());

        $this->apply(['file' => ResumeUploads::pdf()])->assertStatus(409);

        $this->assertSame(0, $this->seeker->resumes()->count());
        $this->assertSame([], Storage::disk('local')->files('resumes', true));
    }

    public function test_jobs_of_a_removed_company_do_not_accept_applications(): void
    {
        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();
        $this->company->delete();

        $this->apply(['resume_id' => $resume->id])->assertUnprocessable()->assertJsonValidationErrors('job');
    }

    public function test_applications_stay_listed_after_their_company_is_removed(): void
    {
        Application::factory()->for($this->job)->for($this->seeker, 'applicant')->create();
        $this->company->delete();

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/applications')
            ->assertOk()
            ->assertJsonPath('data.0.job.company_name', $this->company->name);
    }

    public function test_saving_notes_without_the_field_does_not_clear_them(): void
    {
        $application = Application::factory()->for($this->job)->create(['employer_notes' => 'Strong React']);

        $this->actingAs($this->company->owner)->patchJson("/api/v1/employer/applications/{$application->id}", [])
            ->assertUnprocessable()->assertJsonValidationErrors('employer_notes');

        $this->assertSame('Strong React', $application->fresh()->employer_notes);
    }

    public function test_unknown_or_someone_elses_resume_is_a_field_error(): void
    {
        $theirs = Resume::factory()->withFile()->create();

        $this->apply(['resume_id' => 999999])->assertUnprocessable()->assertJsonValidationErrors('resume_id');
        $this->apply(['resume_id' => $theirs->id])->assertUnprocessable()->assertJsonValidationErrors('resume_id');
    }
}
