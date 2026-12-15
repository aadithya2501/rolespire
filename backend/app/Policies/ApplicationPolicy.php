<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Application;
use App\Models\User;

final class ApplicationPolicy
{
    /** The job seeker who applied. */
    public function viewAsApplicant(User $user, Application $application): bool
    {
        return $user->isSeeker() && $application->user_id === $user->id;
    }

    /**
     * The employer whose company posted the job, unless Rolespire removed the
     * listing (a scam listing's applicants and resumes are closed to it).
     */
    public function manageAsEmployer(User $user, Application $application): bool
    {
        $company = $user->company;

        return $user->isEmployer()
            && $company !== null
            && $application->jobListing()->where('company_id', $company->id)->notRemoved()->exists();
    }
}
