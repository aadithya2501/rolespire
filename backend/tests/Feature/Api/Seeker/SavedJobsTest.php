<?php

declare(strict_types=1);

namespace Tests\Feature\Api\Seeker;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class SavedJobsTest extends TestCase
{
    use RefreshDatabase;

    private User $seeker;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seeker = User::factory()->seeker()->create();
        $this->company = Company::factory()->create();
    }

    public function test_saving_listing_and_removing_jobs(): void
    {
        $first = JobListing::factory()->for($this->company)->published()->create(['title' => 'First']);
        $second = JobListing::factory()->for($this->company)->published()->create(['title' => 'Second']);

        $this->actingAs($this->seeker);
        $this->putJson("/api/v1/seeker/saved-jobs/{$first->id}")->assertNoContent();
        $this->travel(1)->minutes();
        $this->putJson("/api/v1/seeker/saved-jobs/{$second->id}")->assertNoContent();
        $this->putJson("/api/v1/seeker/saved-jobs/{$second->id}")->assertNoContent(); // saving again is harmless

        $this->getJson('/api/v1/seeker/saved-jobs')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.job.title', 'Second') // newest first
            ->assertJsonPath('data.0.is_available', true)
            ->assertJsonPath('data.0.application', null)
            ->assertJsonPath('meta.max', 200);

        $this->deleteJson("/api/v1/seeker/saved-jobs/{$second->id}")->assertNoContent();
        $this->deleteJson("/api/v1/seeker/saved-jobs/{$second->id}")->assertNoContent();
        $this->getJson('/api/v1/seeker/saved-jobs')->assertJsonCount(1, 'data');
    }

    public function test_saved_jobs_show_closed_removed_and_applied_states(): void
    {
        $closed = JobListing::factory()->for($this->company)->published()->create(['title' => 'Will close']);
        $archived = JobListing::factory()->for($this->company)->published()->create(['title' => 'Will be archived']);
        $applied = JobListing::factory()->for($this->company)->published()->create(['title' => 'Applied']);
        $this->seeker->savedJobs()->attach([$closed->id, $archived->id, $applied->id]);

        JobListing::query()->whereKey($closed->id)->update(['status' => 'closed']);
        JobListing::query()->whereKey($archived->id)->update(['status' => 'archived']);
        Application::factory()->for($applied)->for($this->seeker, 'applicant')->status(ApplicationStatus::Interview)->create();

        $items = collect($this->actingAs($this->seeker)->getJson('/api/v1/seeker/saved-jobs')->assertOk()->json('data'))->keyBy('job.title');

        $this->assertTrue($items['Will close']['is_available']);
        $this->assertFalse($items['Will close']['job']['is_open']);
        $this->assertFalse($items['Will be archived']['is_available']);
        $this->assertArrayNotHasKey('slug', $items['Will be archived']['job']); // no link to a page that 404s
        $this->assertSame('Interview', $items['Applied']['application']['status_label']);
    }

    public function test_only_public_jobs_can_be_saved(): void
    {
        $draft = JobListing::factory()->for($this->company)->create();
        $this->actingAs($this->seeker)->putJson("/api/v1/seeker/saved-jobs/{$draft->id}")->assertNotFound();
        $this->putJson('/api/v1/seeker/saved-jobs/999999')->assertNotFound();
    }

    public function test_saved_jobs_are_private_to_job_seekers(): void
    {
        $job = JobListing::factory()->for($this->company)->published()->create();
        $other = User::factory()->seeker()->create();
        $other->savedJobs()->attach($job);

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/saved-jobs')->assertJsonCount(0, 'data');
        $this->actingAs($this->company->owner)->getJson('/api/v1/seeker/saved-jobs')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->putJson("/api/v1/seeker/saved-jobs/{$job->id}")->assertUnauthorized();
    }

    public function test_employer_job_search_treats_underscore_literally(): void
    {
        JobListing::factory()->for($this->company)->create(['title' => 'C_Sharp Developer']);
        JobListing::factory()->for($this->company)->create(['title' => 'CXSharp Developer']);

        $this->actingAs($this->company->owner)->getJson('/api/v1/employer/jobs?q='.urlencode('c_sharp'))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'C_Sharp Developer');
    }

    // --- Phase 6 review fixes ---------------------------------------------------

    public function test_ids_only_list_for_bookmark_buttons(): void
    {
        $job = JobListing::factory()->for($this->company)->published()->create();
        $this->seeker->savedJobs()->attach($job);

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/saved-jobs?ids=1')
            ->assertOk()
            ->assertExactJson(['data' => [$job->id]]);
    }

    public function test_jobs_deleted_by_the_employer_stay_listed_as_unavailable(): void
    {
        $job = JobListing::factory()->for($this->company)->published()->create(['title' => 'Deleted later']);
        $this->seeker->savedJobs()->attach($job);
        $job->delete();

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/saved-jobs')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.job.title', 'Deleted later')
            ->assertJsonPath('data.0.is_available', false);
    }

    public function test_saving_past_the_limit_is_refused(): void
    {
        $jobs = JobListing::factory()->count(3)->for($this->company)->published()->create();
        config(['jobportal.max_saved_jobs' => 2]);
        $this->actingAs($this->seeker);

        $this->putJson("/api/v1/seeker/saved-jobs/{$jobs[0]->id}")->assertNoContent();
        $this->putJson("/api/v1/seeker/saved-jobs/{$jobs[1]->id}")->assertNoContent();
        $this->putJson("/api/v1/seeker/saved-jobs/{$jobs[2]->id}")->assertUnprocessable()->assertJsonValidationErrors('job');
        $this->putJson("/api/v1/seeker/saved-jobs/{$jobs[1]->id}")->assertNoContent(); // already saved: still fine at the limit
    }
}
