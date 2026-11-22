<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

enum ExperienceLevel: string
{
    use HasOptions;

    case Entry = 'entry';
    case Mid = 'mid';
    case Senior = 'senior';
    case Lead = 'lead';

    public function label(): string
    {
        return match ($this) {
            self::Entry => 'Entry level (0–2 yrs)',
            self::Mid => 'Mid level (2–5 yrs)',
            self::Senior => 'Senior (5–10 yrs)',
            self::Lead => 'Lead / Principal (10+ yrs)',
        };
    }
}
