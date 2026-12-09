<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/**
 * Where an application stands.
 *
 * Employers may move an application to any status except Withdrawn — forward,
 * back, or reopening Hired/Rejected — because every change is recorded in the
 * timeline the job seeker sees. Withdrawn is set only by the job seeker and is
 * final.
 */
enum ApplicationStatus: string
{
    use HasOptions;

    case Submitted = 'submitted';
    case Reviewing = 'reviewing';
    case Shortlisted = 'shortlisted';
    case Interview = 'interview';
    case Offered = 'offered';
    case Hired = 'hired';
    case Rejected = 'rejected';
    case Withdrawn = 'withdrawn';

    public function label(): string
    {
        return match ($this) {
            self::Submitted => 'Applied',
            self::Reviewing => 'Under review',
            self::Shortlisted => 'Shortlisted',
            self::Interview => 'Interview',
            self::Offered => 'Offered',
            self::Hired => 'Hired',
            self::Rejected => 'Not selected',
            self::Withdrawn => 'Withdrawn',
        };
    }

    /** Statuses an employer can set. */
    public static function employerSettable(): array
    {
        return array_values(array_filter(self::cases(), fn (self $status) => $status !== self::Withdrawn));
    }

    public function employerCanChange(): bool
    {
        return $this !== self::Withdrawn;
    }

    /** A job seeker can withdraw while the outcome is still open. */
    public function seekerCanWithdraw(): bool
    {
        return ! in_array($this, [self::Hired, self::Rejected, self::Withdrawn], true);
    }
}
