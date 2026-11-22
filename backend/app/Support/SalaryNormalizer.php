<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\SalaryPeriod;

/**
 * Converts salary amounts to yearly figures so listings with different pay
 * periods can be filtered and sorted together (within one currency).
 */
final class SalaryNormalizer
{
    public static function annual(?int $amount, SalaryPeriod $period): ?int
    {
        return $amount === null ? null : $amount * $period->annualMultiplier();
    }
}
