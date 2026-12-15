<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Support\MailText;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * To the address an account had: it has been deleted (privacy spec §5.4).
 * Sent straight away (not queued), so the address never waits in the queue table.
 */
final class AccountDeletedNotification extends Notification
{
    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $contact = (string) (config('jobportal.legal.grievance_email') ?: config('jobportal.support_email'));

        return (new MailMessage)
            ->subject('Your Rolespire account has been deleted')
            ->greeting('Your account has been deleted')
            ->line('Your Rolespire account and the personal details in it have been erased, as you asked.')
            ->line('If you didn’t do this, write to '.MailText::plain($contact).' straight away.')
            ->salutation(' ');
    }
}
