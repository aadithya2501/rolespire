<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Enums\ApplicationStatus;
use App\Events\ApplicationStatusChanged;
use App\Events\ApplicationSubmitted;
use App\Notifications\ApplicantWithdrewNotification;
use App\Notifications\ApplicationReceiptNotification;
use App\Notifications\ApplicationUpdateNotification;
use App\Notifications\NewApplicantNotification;

/**
 * Who hears about what happens to an application. The emails themselves are
 * queued, carry ids, and check the recipient's email settings.
 */
final class SendApplicationEmails
{
    public function handleSubmitted(ApplicationSubmitted $event): void
    {
        $application = $event->application->loadMissing(['jobListing.company.owner', 'applicant']);

        $application->jobListing->company?->owner?->notify(new NewApplicantNotification($application->id));
        $application->applicant->notify(new ApplicationReceiptNotification($application->id));
    }

    public function handleStatusChanged(ApplicationStatusChanged $event): void
    {
        $application = $event->application->loadMissing(['jobListing.company.owner', 'applicant']);

        if ($event->to === ApplicationStatus::Withdrawn) {
            $application->jobListing->company?->owner?->notify(new ApplicantWithdrewNotification($application->id));

            return;
        }

        // Employer changes only (the seeker's own actions don't email them),
        // about exactly the timeline entry this change wrote.
        if ($event->changedBy->id === $application->user_id || $event->statusEvent === null) {
            return;
        }

        $application->applicant->notify(new ApplicationUpdateNotification($application->id, $event->statusEvent->id));
    }
}
