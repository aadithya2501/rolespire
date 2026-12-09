<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Enums\ApplicationStatus;
use App\Events\ApplicationStatusChanged;
use App\Events\ApplicationSubmitted;
use App\Models\ApplicationStatusEvent;
use App\Notifications\ApplicantWithdrewNotification;
use App\Notifications\ApplicationReceiptNotification;
use App\Notifications\ApplicationUpdateNotification;
use App\Notifications\NewApplicantNotification;

/**
 * Who hears about what happens to an application. The emails themselves are
 * queued, and each checks the recipient's email settings.
 */
final class SendApplicationEmails
{
    public function handleSubmitted(ApplicationSubmitted $event): void
    {
        $application = $event->application->loadMissing(['jobListing.company.owner', 'applicant']);

        $application->jobListing->company?->owner?->notify(new NewApplicantNotification($application));
        $application->applicant->notify(new ApplicationReceiptNotification($application));
    }

    public function handleStatusChanged(ApplicationStatusChanged $event): void
    {
        $application = $event->application->loadMissing(['jobListing.company.owner', 'applicant']);

        if ($event->to === ApplicationStatus::Withdrawn) {
            $application->jobListing->company?->owner?->notify(new ApplicantWithdrewNotification($application));

            return;
        }

        // Employer changes only (the seeker's own actions don't email them).
        if ($event->changedBy->id === $application->user_id) {
            return;
        }

        // The timeline entry just written for this change (events fire after commit).
        $eventId = ApplicationStatusEvent::query()
            ->where('application_id', $application->id)
            ->latest('created_at')->latest('id')
            ->value('id');

        if ($eventId !== null) {
            $application->applicant->notify(new ApplicationUpdateNotification($application->id, $eventId));
        }
    }
}
