<?php

declare(strict_types=1);

namespace App\Events;

use App\Models\Application;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** A job seeker applied. Phase 8 sends the "new applicant" email from this. */
final class ApplicationSubmitted
{
    use Dispatchable, SerializesModels;

    public function __construct(public readonly Application $application) {}
}
