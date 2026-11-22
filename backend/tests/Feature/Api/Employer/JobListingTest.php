<?php

declare(strict_types=1);

namespace Tests\Feature\Api\Employer;

use App\Enums\JobStatus;
use App\Events\JobListingExpired;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class JobListingTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = Company::factory()->create();
        $this->actingAs($this->company->owner);
    }

    private function completePayload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Senior React Developer',
            'industry_id' => $this->company->industry_id,
            'description' => '<h3>About the role</h3><p>'.str_repeat('Build delightful, accessible interfaces. ', 5).'</p><script>alert(1)</script>',
            'employment_type' => 'full_time',
            'work_mode' => 'hybrid',
            'experience_level' => 'senior',
            'location_city' => 'Bengaluru',
            'location_state' => 'Karnataka',
            'location_country' => 'IN',
            'salary_currency' => 'INR',
            'salary_period' => 'month',
            'salary_min' => 150000,
            'salary_max' => 200000,
            'skills' => ['React', 'reactjs', 'TypeScript'],
        ], $overrides);
    }

    // --- create & update ---------------------------------------------------

    public function test_creating_a_job_saves_a_sanitised_draft(): void
    {
        $response = $this->postJson('/api/v1/employer/jobs', $this->completePayload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.missing_for_publishing', [])
            ->assertJsonPath('data.skills', ['React', 'TypeScript']); // "reactjs" merged into React

        $this->assertStringNotContainsString('<script>', $response->json('data.description'));

        $job = JobListing::firstOrFail();
        $this->assertSame(1_800_000, $job->salary_min_annual); // 150,000 × 12
        $this->assertSame(2_400_000, $job->salary_max_annual);
        $this->assertStringStartsWith('About the role', $job->description_text);
        $this->assertStringStartsWith('senior-react-developer-bengaluru-', $job->slug);
        $this->assertSame($this->company->owner->id, $job->posted_by);
    }

    public function test_a_draft_only_needs_a_title(): void
    {
        $this->postJson('/api/v1/employer/jobs', ['title' => 'Untitled role'])
            ->assertCreated()
            ->assertJsonPath('data.location_country', 'IN')
            ->assertJsonPath('data.salary_currency', 'INR');
    }

    public function test_job_validation(): void
    {
        $this->postJson('/api/v1/employer/jobs', [
            'title' => '',
            'employment_type' => 'forever',
            'location_country' => 'ZZ',
            'salary_currency' => 'XYZ',
            'salary_min' => 500000,
            'salary_max' => 100000,
            'skills' => array_fill(0, 16, 'Skill'),
        ])->assertUnprocessable()->assertJsonValidationErrors([
            'title', 'employment_type', 'location_country', 'salary_currency', 'salary_max', 'skills',
        ]);
    }

    public function test_posting_requires_a_company_profile(): void
    {
        $this->actingAs(User::factory()->employer()->create());

        $this->postJson('/api/v1/employer/jobs', ['title' => 'Role'])->assertStatus(409);
    }

    public function test_updating_a_job_and_its_skills(): void
    {
        $job = JobListing::factory()->for($this->company)->create();
        $job->skills()->attach(Skill::factory()->create(['name' => 'Old', 'slug' => 'old']));

        $this->putJson("/api/v1/employer/jobs/{$job->id}", $this->completePayload([
            'title' => 'Staff Engineer',
            'skills' => ['Go'],
        ]))->assertOk()
            ->assertJsonPath('data.title', 'Staff Engineer')
            ->assertJsonPath('data.skills', ['Go']);
    }

    public function test_slug_stays_stable_once_published(): void
    {
        $job = JobListing::factory()->for($this->company)->published()->create(['slug' => 'original-slug']);

        $this->putJson("/api/v1/employer/jobs/{$job->id}", $this->completePayload(['title' => 'Renamed role']))
            ->assertOk()
            ->assertJsonPath('data.slug', 'original-slug');
    }

    public function test_a_published_job_cannot_be_emptied(): void
    {
        $job = JobListing::factory()->for($this->company)->published()->create();

        $this->putJson("/api/v1/employer/jobs/{$job->id}", $this->completePayload(['description' => '<p>Too short</p>']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('description');
    }

    // --- ownership ---------------------------------------------------------

    public function test_employers_cannot_touch_other_companies_jobs(): void
    {
        $foreign = JobListing::factory()->create();

        $this->getJson("/api/v1/employer/jobs/{$foreign->id}")->assertForbidden();
        $this->putJson("/api/v1/employer/jobs/{$foreign->id}", $this->completePayload())->assertForbidden();
        $this->patchJson("/api/v1/employer/jobs/{$foreign->id}/status", ['status' => 'archived'])->assertForbidden();
        $this->deleteJson("/api/v1/employer/jobs/{$foreign->id}")->assertForbidden();
    }

    public function test_seekers_cannot_use_employer_job_endpoints(): void
    {
        $this->actingAs(User::factory()->seeker()->create());

        $this->getJson('/api/v1/employer/jobs')->assertForbidden();
        $this->postJson('/api/v1/employer/jobs', ['title' => 'Role'])->assertForbidden();
    }

    // --- listing -----------------------------------------------------------

    public function test_index_filters_by_status_and_search_and_reports_counts(): void
    {
        JobListing::factory()->for($this->company)->create(['title' => 'Draft React role']);
        JobListing::factory()->for($this->company)->published()->create(['title' => 'Live Laravel role']);
        JobListing::factory()->for($this->company)->closed()->create(['title' => 'Closed role']);
        JobListing::factory()->for($this->company)->archived()->create(['title' => 'Archived role']);
        JobListing::factory()->create(['title' => 'Someone else’s role']);

        $this->getJson('/api/v1/employer/jobs')
            ->assertOk()
            ->assertJsonCount(3, 'data') // archived hidden from "all"
            ->assertJsonPath('meta.counts', ['all' => 3, 'draft' => 1, 'published' => 1, 'closed' => 1, 'archived' => 1])
            ->assertJsonPath('meta.total', 3);

        $this->getJson('/api/v1/employer/jobs?status=archived')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/employer/jobs?q=laravel')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Live Laravel role');
    }

    // --- status ------------------------------------------------------------

    public function test_publishing_sets_dates_and_expiry(): void
    {
        $job = JobListing::factory()->for($this->company)->create();

        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'published', 'expires_in_days' => 14])
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        $job->refresh();
        $this->assertNotNull($job->published_at);
        $this->assertSame(14, (int) round(now()->diffInDays($job->expires_at)));
    }

    public function test_publishing_an_incomplete_draft_lists_what_is_missing(): void
    {
        $job = JobListing::factory()->for($this->company)->incomplete()->create();

        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'published'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status', 'missing']);

        $this->assertSame(JobStatus::Draft, $job->fresh()->status);
    }

    public function test_headings_do_not_count_toward_the_description_minimum(): void
    {
        $job = JobListing::factory()->for($this->company)->create([
            'description_html' => '<h3>About the role</h3><p>Short.</p><h3>What you will do</h3><ul><li>Things.</li></ul>'
                .'<h3>What we are looking for</h3><h3>Benefits and perks for everyone</h3>',
        ]);

        $this->assertContains('description', $job->missingForPublishing());
        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'published'])->assertUnprocessable();
    }

    public function test_remote_jobs_do_not_need_a_city(): void
    {
        $job = JobListing::factory()->for($this->company)->create(['work_mode' => 'remote', 'location_city' => null]);

        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'published'])->assertOk();
    }

    public function test_invalid_transitions_are_rejected(): void
    {
        $draft = JobListing::factory()->for($this->company)->create();
        $archived = JobListing::factory()->for($this->company)->archived()->create();

        $this->patchJson("/api/v1/employer/jobs/{$draft->id}/status", ['status' => 'closed'])
            ->assertUnprocessable()->assertJsonValidationErrors('status');
        $this->patchJson("/api/v1/employer/jobs/{$archived->id}/status", ['status' => 'published'])
            ->assertUnprocessable()->assertJsonValidationErrors('status');
    }

    public function test_expiry_days_are_bounded(): void
    {
        $job = JobListing::factory()->for($this->company)->create();

        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'published', 'expires_in_days' => 365])
            ->assertUnprocessable()->assertJsonValidationErrors('expires_in_days');
    }

    public function test_archive_and_restore(): void
    {
        $job = JobListing::factory()->for($this->company)->published()->create();

        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'archived'])->assertOk();
        $this->assertNotNull($job->fresh()->archived_at);

        $this->patchJson("/api/v1/employer/jobs/{$job->id}/status", ['status' => 'draft'])
            ->assertOk()
            ->assertJsonPath('data.status', 'draft');
        $this->assertNull($job->fresh()->archived_at);
    }

    // --- delete ------------------------------------------------------------

    public function test_only_never_published_drafts_can_be_deleted(): void
    {
        $draft = JobListing::factory()->for($this->company)->create();
        $wasLive = JobListing::factory()->for($this->company)->closed()->create();

        $this->deleteJson("/api/v1/employer/jobs/{$wasLive->id}")->assertForbidden();
        $this->deleteJson("/api/v1/employer/jobs/{$draft->id}")->assertNoContent();

        $this->assertSoftDeleted($draft);
    }

    // --- expiry ------------------------------------------------------------

    public function test_expired_listings_are_closed_by_the_scheduled_command(): void
    {
        Event::fake([JobListingExpired::class]);

        $expired = JobListing::factory()->for($this->company)->published()->create(['expires_at' => now()->subMinute()]);
        $active = JobListing::factory()->for($this->company)->published()->create();

        $this->artisan('jobs:close-expired')->assertSuccessful();

        $this->assertSame(JobStatus::Closed, $expired->fresh()->status);
        $this->assertSame(JobStatus::Published, $active->fresh()->status);
        Event::assertDispatched(JobListingExpired::class, fn ($event) => $event->jobListing->is($expired));
        Event::assertDispatchedTimes(JobListingExpired::class, 1);
    }
}
