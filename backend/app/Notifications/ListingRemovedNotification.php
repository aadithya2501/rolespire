<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\JobListing;
use App\Models\User;
use App\Support\MailText;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the employer: Rolespire removed one of their listings, and why (spec §5.3). Always sent. */
final class ListingRemovedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly int $jobListingId) {}

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function shouldSend(User $notifiable, string $channel): bool
    {
        return JobListing::query()->whereKey($this->jobListingId)->whereNotNull('moderation_reason')->exists();
    }

    public function toMail(User $notifiable): MailMessage
    {
        $job = JobListing::query()->findOrFail($this->jobListingId);
        $support = (string) config('jobportal.support_email');

        return (new MailMessage)
            ->subject("Rolespire removed your listing “{$job->title}”")
            ->greeting('We removed '.MailText::plain($job->title))
            ->line('Reason: '.MailText::plain($job->moderation_reason))
            ->line('Job seekers can no longer see it, and it can’t be republished.')
            ->line('If you think this is a mistake, write to '.MailText::plain($support).'.')
            ->action('Go to your jobs', config('app.frontend_url').'/employer/jobs')
            ->salutation(' ');
    }
}
