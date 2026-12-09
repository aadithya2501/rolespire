<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\ApplicationStatus;
use App\Enums\NotificationType;
use App\Models\Application;
use App\Models\ApplicationStatusEvent;
use App\Models\User;
use App\Notifications\Concerns\OptionalEmail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * To the job seeker: an employer moved their application (or added a message).
 *
 * Sent after a short delay, and only if this is still the latest change: an
 * employer clicking through stages, or fixing a misclick, sends one email
 * about where it ended up rather than one per click.
 */
final class ApplicationUpdateNotification extends Notification implements ShouldQueue
{
    use OptionalEmail, Queueable;

    public const DELAY_SECONDS = 120;

    public function __construct(public readonly int $applicationId, public readonly int $eventId)
    {
        $this->delay(now()->addSeconds(self::DELAY_SECONDS));
    }

    protected function type(): NotificationType
    {
        return NotificationType::ApplicationUpdates;
    }

    public function shouldSend(User $notifiable, string $channel): bool
    {
        $latest = ApplicationStatusEvent::query()->where('application_id', $this->applicationId)->latest('created_at')->latest('id')->value('id');
        $status = Application::query()->whereKey($this->applicationId)->value('status');

        return $latest === $this->eventId && $status !== null && $status !== ApplicationStatus::Withdrawn->value && $status !== ApplicationStatus::Withdrawn;
    }

    public function toMail(User $notifiable): MailMessage
    {
        $application = Application::query()->with(['jobListing.company' => fn ($query) => $query->withTrashed()])->findOrFail($this->applicationId);
        $event = ApplicationStatusEvent::query()->findOrFail($this->eventId);
        $job = $application->jobListing;
        $company = $job->company->name;
        $stage = $event->to_status->label();

        $message = (new MailMessage)
            ->subject("{$company}: your application is now “{$stage}”")
            ->greeting(match ($event->to_status) {
                ApplicationStatus::Interview => 'You’re through to the interview',
                ApplicationStatus::Offered => 'You have an offer',
                ApplicationStatus::Hired => 'You’re hired',
                default => "Update on your application to {$company}",
            })
            ->line("{$company} moved your application for **{$job->title}** to **{$stage}**.");

        if ($event->note) {
            $message->line('Their message: “'.$event->note.'”');
        }

        $message->action('View your application', config('app.frontend_url')."/seeker/applications/{$application->id}")->salutation(' ');

        return $this->withUnsubscribe($message, $notifiable);
    }
}
