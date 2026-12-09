<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\NotificationType;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\Concerns\OptionalEmail;
use App\Support\MailText;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the employer: a job reached its closing date and was closed. */
final class ListingExpiredNotification extends Notification implements ShouldQueue
{
    use OptionalEmail, Queueable;

    public function __construct(public readonly int $jobListingId) {}

    protected function type(): NotificationType
    {
        return NotificationType::ListingExpired;
    }

    public function shouldSend(User $notifiable, string $channel): bool
    {
        return JobListing::query()->whereKey($this->jobListingId)->exists();
    }

    public function toMail(User $notifiable): MailMessage
    {
        $job = JobListing::query()->findOrFail($this->jobListingId);
        $count = $job->applications_count;

        $message = (new MailMessage)
            ->subject("Your listing “{$job->title}” has closed")
            ->greeting(MailText::plain($job->title).' has closed')
            ->line('It reached its closing date, so it no longer accepts applications. '.($count === 1 ? '1 person applied.' : "{$count} people applied."))
            ->line('You can reopen it from your jobs list to keep it running.')
            ->action('Go to your jobs', config('app.frontend_url').'/employer/jobs?status=closed')
            ->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
