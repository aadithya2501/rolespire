<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Models\Application;
use App\Models\User;
use App\Notifications\Concerns\OptionalEmail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the employer: an applicant withdrew. Same setting as new applicants. */
final class ApplicantWithdrewNotification extends Notification implements ShouldQueue
{
    use OptionalEmail, Queueable;

    public function __construct(public readonly Application $application) {}

    protected function type(): NotificationType
    {
        return NotificationType::ApplicantReceived;
    }

    public function toMail(User $notifiable): MailMessage
    {
        $application = $this->application->loadMissing(['applicant', 'jobListing']);
        $job = $application->jobListing->title;

        $message = (new MailMessage)
            ->subject("{$application->applicant->name} withdrew from {$job}")
            ->greeting("{$application->applicant->name} withdrew their application")
            ->line("They are no longer applying for {$job}. Their application stays in your list, marked Withdrawn.")
            ->action('See applicants', config('app.frontend_url')."/employer/jobs/{$application->job_listing_id}/applicants")
            ->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
