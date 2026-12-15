<?php

declare(strict_types=1);

namespace Tests\Feature\Moderation;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\ApplicantWithdrewNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** What employers and applicants see of a held or removed listing (spec §5.3, §5.4, §9). */
final class EmployerEffectsTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->company = Company::factory()->create();
        $this->owner = $this->company->owner;
    }

    private function payload(): array
    {
        return [
            'title' => 'Data Entry Operator',
            'industry_id' => $this->company->industry_id,
            'description' => '<p>'.str_repeat('Enter data carefully every day. ', 6).'</p>',
            'employment_type' => 'full_time',
            'work_mode' => 'remote',
            'experience_level' => 'entry',
            'location_country' => 'IN',
            'salary_currency' => 'INR',
            'salary_period' => 'month',
            'salary_min' => 30000,
            'salary_max' => 45000,
        ];
    }

    public function test_held_and_removed_listings_are_locked_for_the_employer(): void
    {
        $held = JobListing::factory()->for($this->company)->held()->create();
        $removed = JobListing::factory()->for($this->company)->removed()->create();
        $this->actingAs($this->owner);

        $this->putJson("/api/v1/employer/jobs/{$held->id}", $this->payload())
            ->assertUnprocessable()->assertJsonPath('message', 'This listing is under review. You can’t change it until Rolespire has checked it.');
        foreach (['closed', 'archived'] as $status) {
            $this->patchJson("/api/v1/employer/jobs/{$held->id}/status", ['status' => $status])->assertUnprocessable();
        }

        $this->putJson("/api/v1/employer/jobs/{$removed->id}", $this->payload())
            ->assertUnprocessable()->assertJsonPath('message', 'Rolespire removed this listing. It can’t be edited or republished.');
        $this->patchJson("/api/v1/employer/jobs/{$removed->id}/status", ['status' => 'closed'])->assertUnprocessable();

        // Archiving a removed listing is the one thing left to do with it, and it stays removed.
        $this->patchJson("/api/v1/employer/jobs/{$removed->id}/status", ['status' => 'archived'])->assertOk();
        $this->patchJson("/api/v1/employer/jobs/{$removed->id}/status", ['status' => 'draft'])->assertUnprocessable();
        $this->assertSame('archived', $removed->fresh()->status->value);
        $this->assertSame('removed', $removed->fresh()->moderation->value);

        $this->assertNotSame('Data Entry Operator', $held->fresh()->title);
    }

    public function test_the_employer_sees_the_state_and_the_removal_reason(): void
    {
        $held = JobListing::factory()->for($this->company)->held()->create();
        $removed = JobListing::factory()->for($this->company)->removed('Asks applicants to pay a registration fee.')->create();
        $live = JobListing::factory()->for($this->company)->published()->create();
        $this->actingAs($this->owner);

        $this->getJson("/api/v1/employer/jobs/{$held->id}")->assertOk()
            ->assertJsonPath('data.moderation', 'held')
            ->assertJsonPath('data.moderation_label', 'Under review')
            ->assertJsonPath('data.moderation_reason', null)
            ->assertJsonPath('data.allowed_transitions', []);

        $this->getJson("/api/v1/employer/jobs/{$removed->id}")->assertOk()
            ->assertJsonPath('data.moderation', 'removed')
            ->assertJsonPath('data.moderation_label', 'Removed by Rolespire')
            ->assertJsonPath('data.moderation_reason', 'Asks applicants to pay a registration fee.')
            ->assertJsonPath('data.allowed_transitions', ['archived']);

        $this->getJson("/api/v1/employer/jobs/{$live->id}")->assertOk()
            ->assertJsonPath('data.moderation', null)
            ->assertJsonPath('data.allowed_transitions', ['closed', 'archived']);

        $this->getJson('/api/v1/employer/jobs')->assertOk()->assertSee('Removed by Rolespire')->assertSee('Under review');
    }

    public function test_removed_listing_applicants_are_closed_to_the_employer(): void
    {
        $removed = JobListing::factory()->for($this->company)->removed()->create();
        $held = JobListing::factory()->for($this->company)->held()->create();
        $hidden = Application::factory()->for($removed, 'jobListing')->for(User::factory()->seeker()->state(['name' => 'Asha Hidden']), 'applicant')->create();
        $kept = Application::factory()->for($held, 'jobListing')->for(User::factory()->seeker()->state(['name' => 'Ravi Kept']), 'applicant')->create();
        Storage::disk('local')->put($hidden->resume_snapshot_path, '%PDF-1.4');
        $this->actingAs($this->owner);

        $this->getJson("/api/v1/employer/jobs/{$removed->id}/applications")->assertForbidden();
        $this->getJson("/api/v1/employer/applications/{$hidden->id}")->assertForbidden();
        $this->get("/api/v1/employer/applications/{$hidden->id}/resume")->assertForbidden();
        $this->patchJson("/api/v1/employer/applications/{$hidden->id}/status", ['status' => 'reviewing'])->assertForbidden();
        $this->getJson('/api/v1/employer/applications')->assertOk()->assertDontSee('Asha Hidden')->assertSee('Ravi Kept');
        $this->getJson('/api/v1/employer/overview')->assertOk()->assertDontSee('Asha Hidden');

        // Held: nothing is decided yet, so the employer keeps working on existing applications.
        $this->getJson("/api/v1/employer/jobs/{$held->id}/applications")->assertOk()->assertSee('Ravi Kept');
        $this->patchJson("/api/v1/employer/applications/{$kept->id}/status", ['status' => 'reviewing'])->assertOk();
    }

    public function test_applicants_see_that_a_listing_was_removed(): void
    {
        $seeker = User::factory()->seeker()->create();
        $removed = Application::factory()->for(JobListing::factory()->for($this->company)->removed(), 'jobListing')->for($seeker, 'applicant')->create();
        $held = Application::factory()->for(JobListing::factory()->for($this->company)->held(), 'jobListing')->for($seeker, 'applicant')->create();
        $this->actingAs($seeker);

        $this->getJson("/api/v1/seeker/applications/{$removed->id}")->assertOk()
            ->assertJsonPath('data.job_removed', true)
            ->assertJsonPath('data.job.is_open', false);
        $this->getJson("/api/v1/seeker/applications/{$held->id}")->assertOk()->assertJsonPath('data.job_removed', false);
        $this->getJson('/api/v1/seeker/applications')->assertOk()->assertJsonPath('data.1.job_removed', true);
    }

    public function test_applicants_can_still_withdraw_from_held_or_removed_listings(): void
    {
        $seeker = User::factory()->seeker()->create();
        $this->actingAs($seeker);

        foreach (['held', 'removed'] as $state) {
            $application = Application::factory()->for(JobListing::factory()->for($this->company)->{$state}(), 'jobListing')->for($seeker, 'applicant')->create();
            $this->patchJson("/api/v1/seeker/applications/{$application->id}/withdraw")->assertOk();
            $this->assertSame(ApplicationStatus::Withdrawn, $application->fresh()->status);
        }
    }

    public function test_no_one_is_told_who_withdrew_from_a_removed_listing_or_to_a_suspended_employer(): void
    {
        Notification::fake();
        $seeker = User::factory()->seeker()->create();
        $this->actingAs($seeker);

        $removed = Application::factory()->for(JobListing::factory()->for($this->company)->removed(), 'jobListing')->for($seeker, 'applicant')->create();
        $this->patchJson("/api/v1/seeker/applications/{$removed->id}/withdraw")->assertOk();
        Notification::assertNotSentTo($this->owner, ApplicantWithdrewNotification::class);

        $live = Application::factory()->for(JobListing::factory()->for($this->company)->published(), 'jobListing')->for($seeker, 'applicant')->create();
        $this->owner->forceFill(['suspended_at' => now()])->save();
        $this->patchJson("/api/v1/seeker/applications/{$live->id}/withdraw")->assertOk();
        Notification::assertNotSentTo($this->owner, ApplicantWithdrewNotification::class);

        // Held: nothing is decided yet, so the employer still hears.
        $this->owner->forceFill(['suspended_at' => null])->save();
        $held = Application::factory()->for(JobListing::factory()->for($this->company)->held(), 'jobListing')->for($seeker, 'applicant')->create();
        $this->patchJson("/api/v1/seeker/applications/{$held->id}/withdraw")->assertOk();
        Notification::assertSentTo($this->owner, ApplicantWithdrewNotification::class);
    }
}
