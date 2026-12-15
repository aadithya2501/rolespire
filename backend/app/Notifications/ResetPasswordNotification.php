<?php

declare(strict_types=1);

namespace App\Notifications;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;

/** Password reset link (opens the app's reset page; see AppServiceProvider). Queued, so asking for a reset takes the same time whether or not the account exists. */
final class ResetPasswordNotification extends ResetPassword implements ShouldQueue
{
    use Queueable;

    protected function buildMailMessage($url): MailMessage
    {
        return (new MailMessage)
            ->subject('Reset your password')
            ->greeting('Reset your password')
            ->line('Someone asked to reset the password for your Rolespire account.')
            ->action('Choose a new password', $url)
            ->line('The link works for '.config('auth.passwords.'.config('auth.defaults.passwords').'.expire').' minutes. If you didn’t ask for this, ignore this email; your password stays the same.')
            ->salutation(' ');
    }
}
