<?php

declare(strict_types=1);

namespace App\Notifications;

use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;

/**
 * "Confirm your email". The link opens the app (/verify-email), which sends
 * the signed parameters back to the API; the signature covers the API URL.
 */
final class VerifyEmailNotification extends VerifyEmail implements ShouldQueue
{
    use Queueable;

    public const LIFETIME_MINUTES = 60 * 24;

    protected function verificationUrl($notifiable): string
    {
        // Signed without the host: behind a proxy, or on www vs bare domain, the
        // API still sees the same path and query (see EmailVerificationController).
        $api = URL::temporarySignedRoute(
            'auth.verification.verify',
            Carbon::now()->addMinutes(self::LIFETIME_MINUTES),
            ['id' => $notifiable->getKey(), 'hash' => sha1($notifiable->getEmailForVerification())],
            absolute: false,
        );

        // Same id, hash, expiry and signature, presented by the app's page.
        parse_str((string) parse_url($api, PHP_URL_QUERY), $query);

        return config('app.frontend_url').'/verify-email?'.http_build_query([
            'id' => $notifiable->getKey(),
            'hash' => sha1($notifiable->getEmailForVerification()),
        ] + $query);
    }

    protected function buildMailMessage($url): MailMessage
    {
        return (new MailMessage)
            ->subject('Confirm your email')
            ->greeting('Confirm your email')
            ->line('Confirm this address to apply for jobs and publish job listings on Rolespire.')
            ->action('Confirm email', $url)
            ->line('The link works for 24 hours. If you didn’t create a Rolespire account, you can ignore this email.')
            ->salutation(' ');
    }
}
