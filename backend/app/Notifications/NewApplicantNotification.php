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

/** To the employer: someone applied to one of their jobs. */
final class NewApplicantNotification extends Notification implements ShouldQueue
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
        $name = $application->applicant->name;
        $job = $application->jobListing->title;

        $message = (new MailMessage)
            ->subject("New applicant for {$job}: {$name}")
            ->greeting("{$name} applied for {$job}")
            ->line($application->cover_letter ? 'They included a cover letter.' : 'They sent their resume without a cover letter.')
            ->action('Review the application', config('app.frontend_url')."/employer/applicants/{$application->id}")
            ->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
