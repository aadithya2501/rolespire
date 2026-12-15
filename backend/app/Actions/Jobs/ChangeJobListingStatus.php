<?php

declare(strict_types=1);

namespace App\Actions\Jobs;

use App\Enums\JobStatus;
use App\Models\JobListing;
use Illuminate\Validation\ValidationException;

/**
 * Moves a listing through its lifecycle (see JobStatus for the diagram).
 *
 * Publishing (or reopening) requires a complete listing and sets a fresh
 * expiry date. Archiving records when; restoring returns it to draft.
 */
final class ChangeJobListingStatus
{
    public function handle(JobListing $job, JobStatus $target, ?int $expiresInDays = null): JobListing
    {
        if ($job->status === $target) {
            return $job;
        }

        // Held: nothing until Rolespire decides. Removed: only archiving.
        if (($lock = $job->moderationLock()) !== null && ! in_array($target, $job->allowedTransitions(), true)) {
            throw ValidationException::withMessages(['status' => $lock]);
        }

        if (! $job->status->canTransitionTo($target)) {
            throw ValidationException::withMessages([
                'status' => "A {$job->status->label()} job cannot be moved to {$target->label()}.",
            ]);
        }

        match ($target) {
            JobStatus::Published => $this->publish($job, $expiresInDays),
            JobStatus::Archived => $job->archived_at = now(),
            JobStatus::Draft => $job->archived_at = null,
            JobStatus::Closed => null,
        };

        $job->status = $target;
        $job->save();

        return $job;
    }

    private function publish(JobListing $job, ?int $expiresInDays): void
    {
        $missing = $job->missingForPublishing();

        if ($missing !== []) {
            throw ValidationException::withMessages([
                'status' => 'Complete the listing before publishing.',
                'missing' => $missing,
            ]);
        }

        $days = $expiresInDays ?? (int) config('jobportal.listing_expiry.default');

        $job->published_at ??= now();
        $job->expires_at = now()->addDays($days);
    }
}
