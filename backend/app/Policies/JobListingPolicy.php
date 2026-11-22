<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\JobStatus;
use App\Models\JobListing;
use App\Models\User;

/**
 * Employers manage only their own company's listings.
 * (Public read access to published jobs is handled in Phase 3.)
 */
final class JobListingPolicy
{
    public function manage(User $user, JobListing $job): bool
    {
        return $user->isEmployer()
            && $user->company !== null
            && $user->company->id === $job->company_id;
    }

    /** Only drafts that never went live can be deleted; everything else is archived. */
    public function delete(User $user, JobListing $job): bool
    {
        return $this->manage($user, $job)
            && $job->status === JobStatus::Draft
            && ! $job->hasEverBeenPublished();
    }
}
