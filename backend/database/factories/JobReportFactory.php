<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<JobReport>
 */
class JobReportFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'job_listing_id' => JobListing::factory()->published(),
            'user_id' => User::factory()->seeker(),
            'reason' => ReportReason::AsksForMoney,
            'note' => null,
            'status' => ReportStatus::Open,
            'open_slot' => 1,
        ];
    }

    public function dismissed(): static
    {
        return $this->state(fn () => ['status' => ReportStatus::Dismissed, 'open_slot' => null, 'resolved_at' => now()]);
    }
}
