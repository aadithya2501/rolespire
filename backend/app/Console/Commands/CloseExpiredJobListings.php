<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\JobStatus;
use App\Events\JobListingExpired;
use App\Models\JobListing;
use Illuminate\Console\Command;

/**
 * Closes published listings whose expiry date has passed.
 * Scheduled hourly in routes/console.php.
 */
final class CloseExpiredJobListings extends Command
{
    protected $signature = 'jobs:close-expired';

    protected $description = 'Close published job listings that have passed their expiry date';

    public function handle(): int
    {
        $closed = 0;

        JobListing::query()->expired()->chunkById(200, function ($jobs) use (&$closed): void {
            foreach ($jobs as $job) {
                $job->status = JobStatus::Closed;
                $job->save();

                JobListingExpired::dispatch($job);
                $closed++;
            }
        });

        $this->info("Closed {$closed} expired listing(s).");

        return self::SUCCESS;
    }
}
