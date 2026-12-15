<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\ListingModeration;
use App\Enums\NotificationType;
use App\Models\User;
use App\Notifications\Concerns\LoadsApplication;
use App\Notifications\Concerns\OptionalEmail;
use App\Support\MailText;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the employer: an applicant withdrew. Same setting as new applicants. */
final class ApplicantWithdrewNotification extends Notification implements ShouldQueue
{
    use LoadsApplication, OptionalEmail, Queueable;

    public function __construct(public readonly int $applicationId) {}

    protected function type(): NotificationType
    {
        return NotificationType::ApplicantReceived;
    }

    /**
     * Checked when the email is sent: a listing Rolespire removed has its
     * applicants closed to the employer, and a suspended employer hears nothing.
     */
    public function shouldSend(User $notifiable, string $channel): bool
    {
        return $this->applicationExists()
            && $this->application()->jobListing->moderation !== ListingModeration::Removed
            && ! $notifiable->isSuspended();
    }

    public function toMail(User $notifiable): MailMessage
    {
        $application = $this->application();
        $name = $application->applicant->name;
        $job = $application->jobListing->title;

        $message = (new MailMessage)
            ->subject("{$name} withdrew from {$job}")
            ->greeting(MailText::plain($name).' withdrew their application')
            ->line('They are no longer applying for '.MailText::plain($job).'. Their application stays in your list, marked Withdrawn.')
            ->action('See applicants', config('app.frontend_url')."/employer/jobs/{$application->job_listing_id}/applicants")
            ->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
