<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Regression tests for the Phase 7 security review. */
final class SecurityReviewFixesTest extends TestCase
{
    use RefreshDatabase;

    public function test_one_account_cannot_be_guessed_at_from_many_addresses(): void
    {
        $this->withHeader('Origin', 'http://localhost:5173'); // the app's origin: a session, as in real sign-in
        $user = User::factory()->create();
        $wrong = ['email' => $user->email, 'password' => 'Wrong-guess-1'];

        // 20 wrong guesses an hour per account, whichever address they come from.
        for ($i = 0; $i < 20; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "198.51.100.{$i}"])->postJson('/api/v1/auth/login', $wrong)->assertUnprocessable();
        }
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.99'])
            ->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])
            ->assertTooManyRequests();

        // Other accounts are unaffected.
        $other = User::factory()->create();
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.99'])
            ->postJson('/api/v1/auth/login', ['email' => $other->email, 'password' => 'Password1'])
            ->assertOk();
    }

    public function test_reset_password_does_not_reveal_whether_an_email_has_an_account(): void
    {
        $user = User::factory()->create();
        $attempt = fn (string $email) => $this->postJson('/api/v1/auth/reset-password', [
            'token' => 'invalid', 'email' => $email, 'password' => 'NewSecret123', 'password_confirmation' => 'NewSecret123',
        ])->assertUnprocessable()->json('errors.email.0');

        $this->assertSame($attempt($user->email), $attempt('nobody-here@example.com'));
    }

    public function test_applications_are_capped_per_day(): void
    {
        Storage::fake('local');
        config(['jobportal.max_applications_per_day' => 2]);
        $seeker = User::factory()->seeker()->create();
        $resume = Resume::factory()->for($seeker, 'owner')->withFile()->create();
        $jobs = JobListing::factory()->count(3)->for(Company::factory())->published()->create();
        $this->actingAs($seeker);

        $this->postJson("/api/v1/jobs/{$jobs[0]->id}/apply", ['resume_id' => $resume->id])->assertCreated();
        $this->postJson("/api/v1/jobs/{$jobs[1]->id}/apply", ['resume_id' => $resume->id])->assertCreated();
        $this->postJson("/api/v1/jobs/{$jobs[2]->id}/apply", ['resume_id' => $resume->id])
            ->assertUnprocessable()->assertJsonValidationErrors('job');

        $this->travel(25)->hours();
        $this->postJson("/api/v1/jobs/{$jobs[2]->id}/apply", ['resume_id' => $resume->id])->assertCreated();
        $this->assertSame(3, Application::count());
    }

    public function test_skill_suggestions_ignore_skills_only_typed_into_profiles(): void
    {
        Skill::factory()->create(['name' => 'Rust', 'slug' => 'rust', 'is_curated' => true]);
        $used = Skill::factory()->create(['name' => 'Ruby', 'slug' => 'ruby']);
        JobListing::factory()->for(Company::factory())->published()->create()->skills()->attach($used);
        Skill::factory()->create(['name' => 'Rude Word', 'slug' => 'rude-word']); // from a profile, used nowhere

        $this->getJson('/api/v1/skills?q=ru')->assertOk()->assertExactJson(['data' => ['Ruby', 'Rust']]);
    }

    public function test_public_pages_and_reference_data_are_rate_limited(): void
    {
        config(['spa.index_path' => base_path('tests/fixtures/spa-index.html')]);

        for ($i = 0; $i < 120; $i++) {
            $this->get('/sitemap.xml')->assertOk();
        }
        $this->get('/sitemap.xml')->assertTooManyRequests();
        $this->get('/jobs/some-job')->assertTooManyRequests(); // one budget per address for these pages

        for ($i = 0; $i < 120; $i++) {
            $this->getJson('/api/v1/reference-data')->assertOk();
        }
        $this->getJson('/api/v1/reference-data')->assertTooManyRequests();
    }

    public function test_applicants_for_a_job_come_in_pages(): void
    {
        $company = Company::factory()->create();
        $job = JobListing::factory()->for($company)->published()->create();
        Application::factory()->count(25)->for($job)->create();

        $this->actingAs($company->owner)->getJson("/api/v1/employer/jobs/{$job->id}/applications")
            ->assertOk()
            ->assertJsonCount(20, 'data')
            ->assertJsonPath('meta.counts.all', 25)
            ->assertJsonPath('meta.last_page', 2);
    }

    public function test_the_private_disk_is_not_served_by_url(): void
    {
        $this->assertFalse(config('filesystems.disks.local.serve'));
    }
}
