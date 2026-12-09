<?php

declare(strict_types=1);

namespace App\Events;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\User;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * An application moved to a new status (by the employer, or withdrawn by the
 * seeker). Phase 8 sends the "status changed" email from this.
 */
final class ApplicationStatusChanged
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public readonly Application $application,
        public readonly ApplicationStatus $from,
        public readonly ApplicationStatus $to,
        public readonly User $changedBy,
        public readonly ?string $note = null,
    ) {}
}
