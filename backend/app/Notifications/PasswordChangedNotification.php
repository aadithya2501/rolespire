<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Security notice after a password change or reset. Always sent. */
final class PasswordChangedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your password was changed')
            ->greeting('Your password was changed')
            ->line('The password for your Rolespire account ('.$notifiable->email.') was just changed, and other devices were signed out.')
            ->line('If this wasn’t you, reset your password now: someone else may know it.')
            ->action('Reset password', config('app.frontend_url').'/forgot-password')
            ->salutation(' ');
    }
}
