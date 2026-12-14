<?php

declare(strict_types=1);

namespace App\Actions\Moderation;

use App\Enums\ListingModeration;
use App\Enums\ModerationActionType;
use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * Someone reports a job (spec §5.1). On the third open report from different
 * people (email confirmed, not suspended) the listing is held: hidden until an
 * admin decides, recorded as an automatic action, and the employer isn't told.
 */
final class ReportJob
{
    public const ALREADY_REPORTED = 'You’ve already reported this job.';

    public function handle(User $reporter, JobListing $job, ReportReason $reason, ?string $note): JobReport
    {
        abort_if($job->company?->user_id === $reporter->id, 403, 'You can’t report your own job.');

        $perDay = (int) config('jobportal.max_reports_per_day');
        $sentToday = JobReport::query()->where('user_id', $reporter->id)->where('created_at', '>=', now()->subDay())->count();
        abort_if($sentToday >= $perDay, 429, "You can send up to {$perDay} reports a day. Please try again tomorrow.");

        try {
            return DB::transaction(function () use ($reporter, $job, $reason, $note): JobReport {
                // Lock the listing: reports arriving together count, and hold it, once.
                $listing = JobListing::query()->whereKey($job->id)->lockForUpdate()->firstOrFail();

                $already = JobReport::query()->open()
                    ->where('job_listing_id', $listing->id)
                    ->where('user_id', $reporter->id)
                    ->exists();
                abort_if($already, 409, self::ALREADY_REPORTED);

                $report = new JobReport;
                $report->forceFill([
                    'job_listing_id' => $listing->id,
                    'user_id' => $reporter->id,
                    'reason' => $reason,
                    'note' => $note,
                    'status' => ReportStatus::Open,
                    'open_slot' => 1,
                ])->save();

                $this->holdIfReportedEnough($listing);

                return $report;
            });
        } catch (UniqueConstraintViolationException) {
            abort(409, self::ALREADY_REPORTED); // two clicks at once
        }
    }

    private function holdIfReportedEnough(JobListing $listing): void
    {
        $threshold = (int) config('jobportal.reports_to_hold');

        if ($listing->moderation !== null) {
            return;
        }

        $counted = JobReport::query()->open()
            ->where('job_listing_id', $listing->id)
            ->whereHas('reporter', fn ($people) => $people->whereNull('suspended_at')->whereNotNull('email_verified_at'))
            ->distinct()
            ->count('user_id');

        if ($counted < $threshold) {
            return;
        }

        $listing->forceFill([
            'moderation' => ListingModeration::Held,
            'moderated_at' => now(),
            'moderation_reason' => null,
        ])->save();

        ModerationAction::record(null, ModerationActionType::Held, $listing, "Held after {$threshold} reports");
    }
}
