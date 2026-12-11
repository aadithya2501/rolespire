<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\JobListing;
use NumberFormatter;

/**
 * Pay written as the job page writes it (frontend lib/format.js and lib/pay.js), for
 * link previews and share pictures: "₹18–24 LPA" (lakhs per annum) for rupees a year,
 * "AED 14,000 – AED 18,000 a month" otherwise.
 */
final class PayText
{
    private const LAKH = 100000;

    private const PERIOD_WORDS = ['year' => 'a year', 'month' => 'a month', 'hour' => 'an hour'];

    /** The job's pay, or null when the employer hides it or gave no figures. */
    public static function forJob(JobListing $job): ?string
    {
        if (! $job->salary_visible) {
            return null;
        }

        return self::range(
            $job->salary_min,
            $job->salary_max,
            $job->salary_currency ?? 'INR',
            $job->salary_period->value ?? 'year',
        );
    }

    public static function range(?int $min, ?int $max, string $currency, string $period): ?string
    {
        if ($min === null && $max === null) {
            return null;
        }

        if ($currency === 'INR' && $period === 'year') {
            if ($min !== null && $max !== null) {
                return $min === $max ? '₹'.self::lakhs($min).' LPA' : '₹'.self::lakhs($min).'–'.self::lakhs($max).' LPA';
            }

            return $min !== null ? 'From ₹'.self::lakhs($min).' LPA' : 'Up to ₹'.self::lakhs((int) $max).' LPA';
        }

        $money = static fn (int $amount): string => self::money($amount, $currency);
        if ($min !== null && $max !== null) {
            $figure = $min === $max ? $money($min) : $money($min).' – '.$money($max);
        } else {
            $figure = $min !== null ? 'From '.$money($min) : 'Up to '.$money((int) $max);
        }

        $unit = self::PERIOD_WORDS[$period] ?? null;

        return $unit === null ? $figure : "{$figure} {$unit}";
    }

    /** 1250000 → "12.5" */
    private static function lakhs(int $amount): string
    {
        $lakhs = round($amount / self::LAKH, 1);

        return floor($lakhs) === $lakhs ? (string) (int) $lakhs : (string) $lakhs;
    }

    /** Whole units with the currency's sign; Indian grouping for rupees. Plain spaces only. */
    private static function money(int $amount, string $currency): string
    {
        $formatter = new NumberFormatter($currency === 'INR' ? 'en_IN' : 'en_US', NumberFormatter::CURRENCY);
        $formatter->setAttribute(NumberFormatter::MAX_FRACTION_DIGITS, 0);
        $text = (string) $formatter->formatCurrency($amount, $currency);

        return str_replace(["\u{00A0}", "\u{202F}"], ' ', $text);
    }
}
