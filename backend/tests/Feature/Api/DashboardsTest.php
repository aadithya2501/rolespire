<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\SeekerProfile;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

final class DashboardsTest extends TestCase
{
    use RefreshDatabase;

    private const PROFILE = [
        'headline' => 'Frontend engineer',
        'bio' => 'I build dashboards.',
        'phone' => '+91 98765 43210',
        'location_country' => 'in',
        'location_state' => 'Karnataka',
        'location_city' => 'Bengaluru',
        'years_experience' => 5,
        'desired_employment_type' => 'full_time',
        'desired_salary_min' => 1800000,
        'desired_salary_currency' => 'INR',
        'is_open_to_work' => true,
        'linkedin_url' => 'https://linkedin.com/in/asha',
        'portfolio_url' => '',
        'skills' => ['React', 'reactjs', 'TypeScript'],
    ];

    private User $seeker;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seeker = User::factory()->seeker()->create();
        $this->company = Company::factory()->create();
    }

    // --- profile -------------------------------------------------------------

    public function test_profile_starts_empty_and_saves(): void
    {
        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/profile')
            ->assertOk()
            ->assertJsonPath('data.headline', null)
            ->assertJsonPath('data.skills', [])
            ->assertJsonPath('meta.strength.score', 0)
            ->assertJsonPath('meta.strength.level', 'Getting started');

        $this->putJson('/api/v1/seeker/profile', self::PROFILE)
            ->assertOk()
            ->assertJsonPath('data.location_country', 'IN')
            ->assertJsonPath('data.skills', ['React', 'TypeScript']) // "reactjs" is the same skill
            ->assertJsonPath('data.portfolio_url', null)
            ->assertJsonPath('data.desired_employment_type', 'full_time')
            // Filled in, but no resume, two skills, a two-word headline and a one-line summary.
            ->assertJsonPath('meta.strength.score', 60)
            ->assertJsonPath('meta.strength.level', 'Good')
            ->assertJsonPath('meta.strength.tips.0.key', 'resume') // the biggest gain first
            ->assertJsonPath('meta.strength.tips.0.target', 'resumes');

        $this->putJson('/api/v1/seeker/profile', ['skills' => []] + self::PROFILE)->assertJsonPath('data.skills', []);
        $this->assertSame(1, SeekerProfile::count());
    }

    public function test_profile_strength_tips_name_each_field_once(): void
    {
        // Empty: "Add your skills" (+10), not that and "Add at least 5 skills" (+10) in two of three slots.
        $tips = collect($this->actingAs($this->seeker)->getJson('/api/v1/seeker/profile')->json('meta.strength.tips'))->pluck('key');
        $this->assertEmpty($tips->intersect(['headline_detail', 'skills_five', 'summary_detail', 'resume_recent']));
        $this->assertSame('resume', $tips->first());

        // Once the basic one is done, the next step shows.
        $this->putJson('/api/v1/seeker/profile', [...self::PROFILE, 'headline' => 'Engineer'])->assertOk();
        $tips = collect($this->getJson('/api/v1/seeker/profile')->json('meta.strength.tips'))->pluck('key');
        $this->assertContains('headline_detail', $tips);
        $this->assertContains('skills_five', $tips);
        $this->assertNotContains('headline', $tips);
    }

    public function test_profile_strength_judges_quality_not_just_presence(): void
    {
        $this->actingAs($this->seeker)->putJson('/api/v1/seeker/profile', [
            ...self::PROFILE,
            'headline' => 'Senior frontend engineer, fintech',
            'bio' => str_repeat('I build dashboards for lending teams and care about accessibility. ', 4),
            'skills' => ['React', 'TypeScript', 'Laravel', 'SQL', 'Figma'],
        ])->assertOk();
        $resume = Resume::factory()->for($this->seeker, 'owner')->create();

        $this->getJson('/api/v1/seeker/profile')
            ->assertJsonPath('meta.strength.score', 100)
            ->assertJsonPath('meta.strength.level', 'Excellent')
            ->assertJsonPath('meta.strength.tips', []);

        // A resume over a year old costs a little, with a tip to refresh it.
        $resume->forceFill(['created_at' => now()->subMonths(13), 'updated_at' => now()->subMonths(13)])->saveQuietly();
        $this->getJson('/api/v1/seeker/profile')
            ->assertJsonPath('meta.strength.score', 95)
            ->assertJsonPath('meta.strength.level', 'Excellent')
            ->assertJsonPath('meta.strength.tips.0.key', 'resume_recent');
    }

    public function test_profile_validation(): void
    {
        $this->actingAs($this->seeker)->putJson('/api/v1/seeker/profile', [
            'phone' => 'call me',
            'linkedin_url' => 'javascript:alert(1)',
            'location_country' => 'IN',
            'location_state' => 'Atlantis',
            'years_experience' => 99,
            'desired_salary_currency' => 'XYZ',
            'skills' => array_fill(0, 21, 'x'),
        ])->assertUnprocessable()->assertJsonValidationErrors([
            'phone', 'linkedin_url', 'location_state', 'years_experience', 'desired_salary_currency', 'is_open_to_work', 'skills',
        ]);
    }

    public function test_profile_is_for_seekers_only(): void
    {
        $this->actingAs($this->company->owner)->getJson('/api/v1/seeker/profile')->assertForbidden();
    }

    public function test_employers_see_the_profile_of_people_who_applied_and_nobody_else_does(): void
    {
        $this->actingAs($this->seeker)->putJson('/api/v1/seeker/profile', self::PROFILE)->assertOk();
        $job = JobListing::factory()->for($this->company)->published()->create();
        $application = Application::factory()->for($job)->for($this->seeker, 'applicant')->create();

        $this->actingAs($this->company->owner)->getJson("/api/v1/employer/applications/{$application->id}")
            ->assertOk()
            ->assertJsonPath('data.profile.phone', '+91 98765 43210')
            ->assertJsonPath('data.profile.skills', ['React', 'TypeScript']);

        // Lists don't carry it, and other employers can't reach it.
        $this->getJson("/api/v1/employer/jobs/{$job->id}/applications")->assertJsonMissingPath('data.0.profile');
        $this->actingAs(Company::factory()->create()->owner)->getJson("/api/v1/employer/applications/{$application->id}")->assertForbidden();

        // Never in public responses.
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/jobs/{$job->slug}")->assertDontSee('98765');
    }

    // --- seeker overview -------------------------------------------------------

    public function test_seeker_overview(): void
    {
        $react = Skill::factory()->create(['name' => 'React', 'slug' => 'react']);
        $profile = SeekerProfile::factory()->for($this->seeker)->create();
        $profile->skills()->attach($react);

        $applied = JobListing::factory()->for($this->company)->published()->create(['title' => 'Applied Role']);
        $applied->skills()->attach($react);
        $match = JobListing::factory()->for($this->company)->published()->create(['title' => 'React Role']);
        $match->skills()->attach($react);
        JobListing::factory()->for($this->company)->published()->create(['title' => 'Unrelated Role']);
        $closed = JobListing::factory()->for($this->company)->closed()->create();
        $closed->skills()->attach($react);

        $application = Application::factory()->for($applied)->for($this->seeker, 'applicant')->create();
        app(ChangeApplicationStatus::class)->byEmployer($application, ApplicationStatus::Interview, $this->company->owner, 'Panel on 12 Dec');
        Application::factory()->for($this->seeker, 'applicant')->status(ApplicationStatus::Rejected)->create();
        Resume::factory()->for($this->seeker, 'owner')->create();

        $response = $this->actingAs($this->seeker)->getJson('/api/v1/seeker/overview')->assertOk();

        $response->assertJsonPath('data.counts', ['active' => 1, 'interview' => 1, 'offered' => 0, 'closed' => 1])
            ->assertJsonPath('data.recent_updates.0.status_label', 'Interview')
            ->assertJsonPath('data.recent_updates.0.note', 'Panel on 12 Dec')
            ->assertJsonPath('data.recent_updates.0.job_title', 'Applied Role')
            ->assertJsonCount(1, 'data.jobs_for_you')
            ->assertJsonPath('data.jobs_for_you.0.title', 'React Role')
            ->assertJsonPath('data.jobs_for_you.0.matched_skills', ['React']);

        $tips = collect($response->json('data.strength.tips'))->pluck('key');
        $this->assertNotContains('resume', $tips); // has one
        $this->assertContains('summary', $tips);
    }

    public function test_jobs_for_you_falls_back_when_no_job_matches_the_skills(): void
    {
        $profile = SeekerProfile::factory()->for($this->seeker)->create(['desired_employment_type' => 'internship']);
        $profile->skills()->attach(Skill::factory()->create(['name' => 'Cobol', 'slug' => 'cobol']));
        JobListing::factory()->for($this->company)->published()->create(['title' => 'Full-time Role', 'employment_type' => 'full_time']);
        JobListing::factory()->for($this->company)->published()->create(['title' => 'Intern Role', 'employment_type' => 'internship']);

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/overview')
            ->assertJsonCount(1, 'data.jobs_for_you')
            ->assertJsonPath('data.jobs_for_you.0.title', 'Intern Role')
            ->assertJsonPath('data.jobs_for_you.0.matched_skills', []);
    }

    public function test_jobs_for_you_without_skills_shows_the_newest_open_jobs(): void
    {
        JobListing::factory()->count(5)->for($this->company)->published()->create();

        $this->actingAs($this->seeker)->getJson('/api/v1/seeker/overview')
            ->assertJsonCount(4, 'data.jobs_for_you')
            ->assertJsonPath('data.recent_updates', []);
    }

    // --- employer overview and applicants ------------------------------------------

    public function test_employer_overview(): void
    {
        $owner = $this->company->owner;
        $busy = JobListing::factory()->for($this->company)->published()->create(['title' => 'Busy Role']);
        $quiet = JobListing::factory()->for($this->company)->published()->create(['title' => 'Quiet Role']);
        JobListing::factory()->for($this->company)->closed()->create();

        Application::factory()->count(2)->for($busy)->create();
        Application::factory()->for($busy)->status(ApplicationStatus::Interview)->create(['created_at' => now()->subDays(10)]);
        Application::factory()->for($quiet)->status(ApplicationStatus::Reviewing)->create();
        Application::factory()->create(); // another company
        JobListing::query()->whereKey($busy->id)->update(['applications_count' => 3]);
        JobListing::query()->whereKey($quiet->id)->update(['applications_count' => 1]);

        $response = $this->actingAs($owner)->getJson('/api/v1/employer/overview')->assertOk();

        $response->assertJsonPath('data.counts', ['new_this_week' => 3, 'waiting_for_review' => 2, 'in_interview' => 1, 'live_jobs' => 2])
            ->assertJsonPath('data.live_jobs.0.title', 'Busy Role')
            ->assertJsonPath('data.live_jobs.0.new_count', 2)
            ->assertJsonCount(4, 'data.latest_applicants');
        $this->assertSame(2, collect($response->json('data.pipeline'))->firstWhere('status', 'submitted')['count']);
    }

    public function test_employer_overview_needs_a_company(): void
    {
        $this->actingAs(User::factory()->employer()->create())->getJson('/api/v1/employer/overview')->assertStatus(409);
    }

    public function test_applicants_across_jobs_with_filters(): void
    {
        $react = JobListing::factory()->for($this->company)->published()->create(['title' => 'React Role']);
        $design = JobListing::factory()->for($this->company)->published()->create(['title' => 'Design Role']);
        $asha = User::factory()->seeker()->create(['name' => 'Asha Verma', 'email' => 'asha@example.com']);

        Application::factory()->for($react)->for($asha, 'applicant')->status(ApplicationStatus::Interview)->create();
        Application::factory()->for($react)->create();
        Application::factory()->for($design)->create();
        $other = Application::factory()->create(); // another company's job

        $this->actingAs($this->company->owner);
        $this->getJson('/api/v1/employer/applications')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.counts.all', 3)
            ->assertJsonPath('meta.counts.interview', 1)
            ->assertJsonCount(2, 'meta.jobs')
            ->assertJsonPath('data.0.job.title', 'Design Role');

        $this->getJson("/api/v1/employer/applications?job={$react->id}")->assertJsonCount(2, 'data')->assertJsonPath('meta.counts.all', 2);
        $this->getJson('/api/v1/employer/applications?status=interview')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/employer/applications?q=ASHA@')->assertJsonCount(1, 'data')->assertJsonPath('data.0.applicant.name', 'Asha Verma');
        $this->getJson('/api/v1/employer/applications?q=%25')->assertJsonCount(0, 'data'); // "%" is literal
        $this->getJson("/api/v1/employer/applications?job={$other->job_listing_id}")->assertUnprocessable();
    }

    // --- account ---------------------------------------------------------------------

    public function test_changing_name(): void
    {
        $this->actingAs($this->seeker)->putJson('/api/v1/account', ['name' => '  Asha V  '])
            ->assertOk()->assertJsonPath('data.name', 'Asha V');
        $this->putJson('/api/v1/account', ['name' => ''])->assertUnprocessable();
    }

    public function test_changing_password_signs_out_other_sessions(): void
    {
        DB::table('sessions')->insert([
            ['id' => 'other-device', 'user_id' => $this->seeker->id, 'payload' => '', 'last_activity' => time()],
            ['id' => 'someone-else', 'user_id' => $this->company->owner->id, 'payload' => '', 'last_activity' => time()],
        ]);

        $this->actingAs($this->seeker)->putJson('/api/v1/account/password', [
            'current_password' => 'wrong',
            'password' => 'NewPassword2',
            'password_confirmation' => 'NewPassword2',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->putJson('/api/v1/account/password', [
            'current_password' => 'Password1',
            'password' => 'weak',
            'password_confirmation' => 'weak',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->putJson('/api/v1/account/password', [
            'current_password' => 'Password1',
            'password' => 'NewPassword2',
            'password_confirmation' => 'NewPassword2',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewPassword2', $this->seeker->fresh()->password));
        $this->assertDatabaseMissing('sessions', ['id' => 'other-device']);
        $this->assertDatabaseHas('sessions', ['id' => 'someone-else']);
    }

    public function test_account_needs_sign_in(): void
    {
        $this->putJson('/api/v1/account', ['name' => 'X'])->assertUnauthorized();
    }
}
