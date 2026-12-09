<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\SeekerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Regression tests for the Phase 5 review findings. */
final class DashboardsReviewFixesTest extends TestCase
{
    use RefreshDatabase;

    private const NEW_PASSWORD = ['current_password' => 'Password1', 'password' => 'NewPassword2', 'password_confirmation' => 'NewPassword2'];

    public function test_changing_password_keeps_remember_me_working_on_this_device(): void
    {
        $user = User::factory()->seeker()->create();
        $this->withHeader('Origin', 'http://localhost:5173');

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1', 'remember' => true])->assertOk();
        $response = $this->putJson('/api/v1/account/password', self::NEW_PASSWORD)->assertOk();

        // A fresh "remember me" cookie matching the new remember token.
        $recaller = collect($response->headers->getCookies())->first(fn ($cookie) => str_starts_with($cookie->getName(), 'remember_web_'));
        $this->assertNotNull($recaller, 'Expected a new remember-me cookie.');
        $this->assertStringContainsString($user->fresh()->getRememberToken(), decrypt($recaller->getValue(), false));
    }

    public function test_password_attempts_are_limited_per_user_not_per_network(): void
    {
        $wrong = ['current_password' => 'wrong'] + self::NEW_PASSWORD;
        $first = User::factory()->seeker()->create();

        for ($i = 0; $i < 5; $i++) {
            $this->actingAs($first)->putJson('/api/v1/account/password', $wrong)->assertUnprocessable();
        }
        $this->actingAs($first)->putJson('/api/v1/account/password', $wrong)->assertTooManyRequests();

        // Someone else on the same network is unaffected.
        $this->actingAs(User::factory()->seeker()->create())->putJson('/api/v1/account/password', $wrong)->assertUnprocessable();
    }

    public function test_employers_stop_seeing_contact_details_once_the_applicant_withdraws(): void
    {
        $seeker = User::factory()->seeker()->create();
        SeekerProfile::factory()->for($seeker)->create(['phone' => '+91 98765 43210', 'linkedin_url' => 'https://linkedin.com/in/asha']);
        $company = Company::factory()->create();
        $job = JobListing::factory()->for($company)->published()->create();
        $application = Application::factory()->for($job)->for($seeker, 'applicant')->status(ApplicationStatus::Withdrawn)->create();

        $this->actingAs($company->owner)->getJson("/api/v1/employer/applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.profile', null)
            ->assertDontSee('98765');
    }

    public function test_search_treats_underscore_and_percent_literally(): void
    {
        $company = Company::factory()->create();
        $job = JobListing::factory()->for($company)->published()->create();
        Application::factory()->for($job)->for(User::factory()->seeker()->create(['name' => 'Asha_Verma']), 'applicant')->create();
        Application::factory()->for($job)->for(User::factory()->seeker()->create(['name' => 'AshaXVerma']), 'applicant')->create();

        $this->actingAs($company->owner)->getJson('/api/v1/employer/applications?q=a_v')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.applicant.name', 'Asha_Verma');
    }
}
