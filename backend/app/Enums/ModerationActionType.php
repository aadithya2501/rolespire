<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/** One entry in the moderation record. */
enum ModerationActionType: string
{
    use HasOptions;

    case Held = 'held';
    case Dismissed = 'dismissed';
    case Removed = 'removed';
    case Restored = 'restored';
    case Suspended = 'suspended';
    case Unsuspended = 'unsuspended';
    case AccountDeleted = 'account_deleted';

    public function label(): string
    {
        return match ($this) {
            self::Held => 'Held',
            self::Dismissed => 'Dismissed reports',
            self::Removed => 'Removed',
            self::Restored => 'Restored',
            self::Suspended => 'Suspended',
            self::Unsuspended => 'Restored account',
            self::AccountDeleted => 'Deleted their account',
        };
    }
}
