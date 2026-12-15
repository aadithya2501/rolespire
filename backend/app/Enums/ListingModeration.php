<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Rolespire's own hold on a listing, kept apart from the employer's status
 * (no value = nothing hides it).
 */
enum ListingModeration: string
{
    case Held = 'held';
    case Removed = 'removed';

    /** What the employer sees. */
    public function label(): string
    {
        return match ($this) {
            self::Held => 'Under review',
            self::Removed => 'Removed by Rolespire',
        };
    }
}
