<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\JobListing;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Fired when a published listing reaches its expiry date and is closed.
 * Phase 8 attaches the "your listing has expired" email to this event.
 */
final class JobListingExpired
{
    use Dispatchable, SerializesModels;

    public function __construct(public readonly JobListing $jobListing) {}
}
