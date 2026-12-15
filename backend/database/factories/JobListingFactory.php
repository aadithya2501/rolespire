<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\EmploymentType;
use App\Enums\ExperienceLevel;
use App\Enums\JobStatus;
use App\Enums\ListingModeration;
use App\Enums\SalaryPeriod;
use App\Enums\WorkMode;
use App\Models\Company;
use App\Models\JobListing;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<JobListing>
 */
class JobListingFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        $title = fake()->jobTitle();
        $text = fake()->paragraphs(3, true);
        $min = fake()->numberBetween(4, 20) * 100_000;
        $max = $min + fake()->numberBetween(2, 10) * 100_000;

        return [
            'company_id' => Company::factory(),
            // withTrashed: tests also create jobs for soft-deleted companies.
            'posted_by' => fn (array $attributes) => Company::withTrashed()->find($attributes['company_id'])->user_id,
            'industry_id' => fn (array $attributes) => Company::withTrashed()->find($attributes['company_id'])->industry_id,
            'title' => $title,
            'slug' => Str::slug($title).'-'.Str::lower(Str::random(6)),
            'description_html' => '<p>'.e($text).'</p>',
            'description_text' => $text,
            'employment_type' => EmploymentType::FullTime,
            'work_mode' => WorkMode::Hybrid,
            'experience_level' => ExperienceLevel::Mid,
            'location_city' => 'Bengaluru',
            'location_state' => 'Karnataka',
            'location_country' => 'IN',
            'salary_currency' => 'INR',
            'salary_period' => SalaryPeriod::Year,
            'salary_min' => $min,
            'salary_max' => $max,
            'salary_min_annual' => $min,
            'salary_max_annual' => $max,
            'salary_visible' => true,
            'status' => JobStatus::Draft,
        ];
    }

    public function published(int $daysUntilExpiry = 30): static
    {
        return $this->state(fn () => [
            'status' => JobStatus::Published,
            'published_at' => now(),
            'expires_at' => now()->addDays($daysUntilExpiry),
        ]);
    }

    public function closed(): static
    {
        return $this->state(fn () => [
            'status' => JobStatus::Closed,
            'published_at' => now()->subDays(10),
            'expires_at' => now()->subDay(),
        ]);
    }

    public function archived(): static
    {
        return $this->state(fn () => [
            'status' => JobStatus::Archived,
            'archived_at' => now(),
        ]);
    }

    /** Published, but hidden by Rolespire after three reports. */
    public function held(): static
    {
        return $this->published()->state(fn () => [
            'moderation' => ListingModeration::Held,
            'moderated_at' => now(),
        ]);
    }

    /** Published, but taken down by Rolespire. */
    public function removed(string $reason = 'Asks applicants to pay a registration fee.'): static
    {
        return $this->published()->state(fn () => [
            'moderation' => ListingModeration::Removed,
            'moderated_at' => now(),
            'moderation_reason' => $reason,
        ]);
    }

    /** A bare draft with only a title, as saved early in the editor. */
    public function incomplete(): static
    {
        return $this->state(fn () => [
            'industry_id' => null,
            'description_html' => null,
            'description_text' => null,
            'employment_type' => null,
            'work_mode' => null,
            'experience_level' => null,
            'location_city' => null,
        ]);
    }
}
