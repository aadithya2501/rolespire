<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Models\User;
use App\Notifications\Concerns\LoadsApplication;
use App\Notifications\Concerns\OptionalEmail;
use App\Support\MailText;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the employer: someone applied to one of their jobs. */
final class NewApplicantNotification extends Notification implements ShouldQueue
{
    use LoadsApplication, OptionalEmail, Queueable;

    public function __construct(public readonly int $applicationId) {}

    protected function type(): NotificationType
    {
        return NotificationType::ApplicantReceived;
    }

    public function shouldSend(User $notifiable, string $channel): bool
    {
        return $this->applicationExists();
    }

    public function toMail(User $notifiable): MailMessage
    {
        $application = $this->application();
        $name = $application->applicant->name;
        $job = $application->jobListing->title;

        $message = (new MailMessage)
            ->subject("New applicant for {$job}: {$name}")
            ->greeting(MailText::plain($name).' applied for '.MailText::plain($job))
            ->line($application->cover_letter ? 'They included a cover letter.' : 'They sent their resume without a cover letter.')
            ->action('Review the application', config('app.frontend_url')."/employer/applicants/{$application->id}")
            ->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
