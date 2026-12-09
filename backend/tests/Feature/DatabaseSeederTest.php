<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\ApplicationStatus;
use App\Enums\JobStatus;
use App\Enums\SalaryPeriod;
use App\Models\Application;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeding_creates_the_demo_accounts_and_jobs(): void
    {
        Storage::fake('local');
        $this->seed();

        $employer = User::where('email', 'employer@jobportal.test')->firstOrFail();
        $this->assertTrue($employer->isEmployer());
        $this->assertTrue(User::where('email', 'seeker@jobportal.test')->firstOrFail()->isSeeker());

        $this->assertSame('Kaveri Labs', $employer->company->name);
        $this->assertSame(6, JobListing::count());
        $this->assertSame(4, JobListing::where('status', JobStatus::Published)->count());

        // Per-job values must not be overwritten by shared defaults.
        $intern = JobListing::where('title', 'Product Design Intern')->firstOrFail();
        $this->assertSame(SalaryPeriod::Month, $intern->salary_period);
        $this->assertSame(300_000, $intern->salary_min_annual);
    }

    public function test_seeding_twice_does_not_duplicate_data(): void
    {
        Storage::fake('local');
        $this->seed();
        $this->seed();

        $this->assertSame(2, User::count());
        $this->assertSame(6, JobListing::count());
        $this->assertSame(2, Application::count());
        $this->assertSame(1, Resume::count());
    }

    public function test_the_demo_seeker_has_a_resume_and_an_application_at_interview(): void
    {
        Storage::fake('local');
        $this->seed();

        $seeker = User::where('email', 'seeker@jobportal.test')->firstOrFail();
        $resume = $seeker->resumes()->firstOrFail();
        Storage::disk('local')->assertExists($resume->stored_path);

        $interview = $seeker->applications()->where('status', ApplicationStatus::Interview)->firstOrFail();
        $this->assertSame('Senior React Developer', $interview->jobListing->title);
        $this->assertCount(4, $interview->events); // applied, review, shortlist, interview
    }
}
