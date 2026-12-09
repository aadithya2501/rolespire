<?php

declare(strict_types=1);

namespace App\Events;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\ApplicationStatusEvent;
use App\Models\User;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** An application moved stage (or got a note). Fired after the change is saved. */
final class ApplicationStatusChanged
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly Application $application,
        public readonly ApplicationStatus $from,
        public readonly ApplicationStatus $to,
        public readonly User $changedBy,
        public readonly ?string $note = null,
        // The timeline entry this change wrote (emails refer to exactly this one).
        public readonly ?ApplicationStatusEvent $statusEvent = null,
    ) {}
}
