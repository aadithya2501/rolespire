<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\User;
use App\Support\MailText;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** To the account holder: Rolespire suspended their account, and why (spec §5.5). Always sent. */
final class AccountSuspendedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly string $reason) {}

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $support = (string) config('jobportal.support_email');
        $hidden = $notifiable->isEmployer() ? ' Your job listings are hidden while it’s suspended.' : '';

        return (new MailMessage)
            ->subject('Your Rolespire account is suspended')
            ->greeting('Your account is suspended')
            ->line('Reason: '.MailText::plain($this->reason))
            ->line('You can’t sign in while it’s suspended.'.$hidden)
            ->line('If you think this is a mistake, write to '.MailText::plain($support).'.')
            ->salutation(' ');
    }
}
