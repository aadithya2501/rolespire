<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Events\JobListingExpired;
use App\Notifications\ListingExpiredNotification;

final class SendListingExpiredEmail
{
    public function handle(JobListingExpired $event): void
    {
        $job = $event->jobListing->loadMissing('company.owner');
        $job->company?->owner?->notify(new ListingExpiredNotification($job->id));
    }
}
