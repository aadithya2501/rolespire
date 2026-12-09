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

/** To the job seeker: a copy of the application they sent (off by default). */
final class ApplicationReceiptNotification extends Notification implements ShouldQueue
{
    use LoadsApplication, OptionalEmail, Queueable;

    public function __construct(public readonly int $applicationId) {}

    protected function type(): NotificationType
    {
        return NotificationType::ApplicationReceipts;
    }

    public function shouldSend(User $notifiable, string $channel): bool
    {
        return $this->applicationExists();
    }

    public function toMail(User $notifiable): MailMessage
    {
        $application = $this->application();
        $job = $application->jobListing;

        $message = (new MailMessage)
            ->subject("Application sent: {$job->title}")
            ->greeting('Your application to '.MailText::plain($job->company->name).' was sent')
            ->line('Job: '.MailText::plain($job->title).'. Resume: '.MailText::plain($application->resume_original_name).'.')
            ->action('Follow your application', config('app.frontend_url')."/seeker/applications/{$application->id}")
            ->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
