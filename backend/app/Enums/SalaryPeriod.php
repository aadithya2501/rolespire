<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

enum SalaryPeriod: string
{
    use HasOptions;

    case Year = 'year';
    case Month = 'month';
    case Hour = 'hour';

    public function label(): string
    {
        return match ($this) {
            self::Year => 'Per year',
            self::Month => 'Per month',
            self::Hour => 'Per hour',
        };
    }

    /** Multiplier that converts an amount in this period to a yearly amount. */
    public function annualMultiplier(): int
    {
        return match ($this) {
            self::Year => 1,
            self::Month => 12,
            self::Hour => 2080, // 40 h × 52 weeks
        };
    }
}
