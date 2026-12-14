<?php

declare(strict_types=1);

namespace App\Actions\Moderation;

use App\Enums\ListingModeration;
use App\Enums\ModerationActionType;
use App\Enums\ReportStatus;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\User;
use App\Notifications\ListingRemovedNotification;
use Illuminate\Support\Facades\DB;

/**
 * An admin's decision on a listing (spec §5.2): dismiss its reports, remove it,
 * or restore it. Each one locks the listing, refuses a decision that no longer
 * fits its state (409, e.g. two admins at once), and is recorded once.
 * Only the moderation state changes; the employer's own status is untouched.
 */
final class ModerateListing
{
    public function dismiss(User $admin, JobListing $job, string $reason): JobListing
    {
        return DB::transaction(function () use ($admin, $job, $reason): JobListing {
            $listing = $this->lock($job);

            abort_if($listing->moderation === ListingModeration::Removed, 409, 'This listing is removed. Restore it instead.');
            $hasOpenReports = JobReport::query()->open()->where('job_listing_id', $listing->id)->exists();
            abort_if(! $hasOpenReports && $listing->moderation === null, 409, 'There are no open reports to dismiss.');

            JobReport::close($listing->id, ReportStatus::Dismissed, $admin);
            if ($listing->moderation === ListingModeration::Held) {
                $this->clear($listing);
            }
            ModerationAction::record($admin, ModerationActionType::Dismissed, $listing, $reason);

            return $listing;
        });
    }

    public function remove(User $admin, JobListing $job, string $reason): JobListing
    {
        $listing = DB::transaction(function () use ($admin, $job, $reason): JobListing {
            $listing = $this->lock($job);

            abort_if($listing->moderation === ListingModeration::Removed, 409, 'This listing is already removed.');

            $listing->forceFill([
                'moderation' => ListingModeration::Removed,
                'moderated_at' => now(),
                'moderation_reason' => $reason,
            ])->save();
            JobReport::close($listing->id, ReportStatus::Actioned, $admin);
            ModerationAction::record($admin, ModerationActionType::Removed, $listing, $reason);

            return $listing;
        });

        $listing->company?->owner?->notify(new ListingRemovedNotification($listing->id));

        return $listing;
    }

    public function restore(User $admin, JobListing $job, string $reason): JobListing
    {
        return DB::transaction(function () use ($admin, $job, $reason): JobListing {
            $listing = $this->lock($job);

            abort_if($listing->moderation === null, 409, 'This listing isn’t held or removed.');

            // Restoring a held listing settles its reports too, or the next report would hold it again.
            JobReport::close($listing->id, ReportStatus::Dismissed, $admin);
            $this->clear($listing);
            ModerationAction::record($admin, ModerationActionType::Restored, $listing, $reason);

            return $listing;
        });
    }

    private function lock(JobListing $job): JobListing
    {
        return JobListing::query()->with('company.owner')->whereKey($job->id)->lockForUpdate()->firstOrFail();
    }

    private function clear(JobListing $listing): void
    {
        $listing->forceFill([
            'moderation' => null,
            'moderated_at' => now(),
            'moderation_reason' => null,
        ])->save();
    }
}
