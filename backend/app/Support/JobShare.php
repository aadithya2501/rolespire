<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\JobListing;

/** The short lines a shared job link shows: pay first, then where, how and what kind of job. */
final class JobShare
{
    /** "₹18–24 LPA · Bengaluru · Hybrid · Full-time" (pay left out when hidden). */
    public static function summary(JobListing $job): string
    {
        return implode(' · ', array_filter([PayText::forJob($job), self::details($job)], static fn (?string $part): bool => $part !== null && $part !== ''));
    }

    /** "Bengaluru · Hybrid · Full-time" */
    public static function details(JobListing $job): string
    {
        $parts = [$job->location_city, $job->work_mode?->label(), $job->employment_type?->label()];

        return implode(' · ', array_filter($parts, static fn (?string $part): bool => $part !== null && $part !== ''));
    }

    /** "Frontend Engineer at Kaveri Labs: ₹18–24 LPA", for the picture's alt text. */
    public static function headline(JobListing $job): string
    {
        $pay = PayText::forJob($job);

        return "{$job->title} at {$job->company->name}".($pay !== null ? ": {$pay}" : '');
    }
}
