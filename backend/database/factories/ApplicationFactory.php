<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\JobListing;
use App\Models\User;
use App\Rules\ResumeFile;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * Application rows (no timeline entries; tests that need them go through the
 * SubmitApplication action).
 *
 * @extends Factory<Application>
 */
class ApplicationFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'job_listing_id' => JobListing::factory()->published(),
            'user_id' => User::factory()->seeker(),
            'resume_id' => null,
            'resume_snapshot_path' => fn (array $attributes) => "applications/{$attributes['job_listing_id']}/".Str::uuid().'.pdf',
            'resume_original_name' => 'resume.pdf',
            'resume_mime_type' => ResumeFile::PDF,
            'cover_letter' => null,
            'status' => ApplicationStatus::Submitted,
        ];
    }

    public function status(ApplicationStatus $status): static
    {
        return $this->state(fn () => ['status' => $status]);
    }
}
