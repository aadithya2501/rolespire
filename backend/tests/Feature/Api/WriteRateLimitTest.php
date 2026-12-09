<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Models\Company;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class WriteRateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_changes_are_limited_per_account_but_reading_is_not(): void
    {
        $seeker = User::factory()->seeker()->create();
        $job = JobListing::factory()->for(Company::factory())->published()->create();
        $this->actingAs($seeker);

        for ($i = 0; $i < 60; $i++) {
            $this->putJson("/api/v1/seeker/saved-jobs/{$job->id}")->assertNoContent();
        }
        $this->putJson("/api/v1/seeker/saved-jobs/{$job->id}")->assertTooManyRequests();
        $this->putJson('/api/v1/account', ['name' => 'Asha'])->assertTooManyRequests(); // one budget for all changes

        // Reading still works, and other people are unaffected.
        $this->getJson('/api/v1/seeker/saved-jobs')->assertOk();
        $this->actingAs(User::factory()->seeker()->create())->putJson("/api/v1/seeker/saved-jobs/{$job->id}")->assertNoContent();
    }

    public function test_employer_changes_are_limited_too(): void
    {
        $owner = Company::factory()->create()->owner;
        $this->actingAs($owner);

        for ($i = 0; $i < 60; $i++) {
            $this->putJson('/api/v1/account', ['name' => 'Rohan'])->assertOk();
        }
        $this->postJson('/api/v1/employer/jobs', ['title' => 'Late job'])->assertTooManyRequests();
        $this->getJson('/api/v1/employer/jobs')->assertOk();
    }
}
