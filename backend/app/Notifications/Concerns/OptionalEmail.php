<?php

declare(strict_types=1);

namespace App\Notifications\Concerns;

use App\Enums\NotificationType;
use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\Mime\Email;

/**
 * For emails people can switch off: sent only if the recipient wants them,
 * with a one-click "stop these emails" link that works without signing in
 * (and the List-Unsubscribe headers mail apps use for their own button).
 */
trait OptionalEmail
{
    abstract protected function type(): NotificationType;

    /** @return list<string> */
    public function via(User $notifiable): array
    {
        return $notifiable->wantsEmail($this->type()) ? ['mail'] : [];
    }

    protected function unsubscribeUrl(User $notifiable): string
    {
        // Signed without the host (see VerifyEmailNotification), then made absolute.
        return rtrim((string) config('app.url'), '/')
            .URL::signedRoute('email.unsubscribe', ['user' => $notifiable->id, 'type' => $this->type()->value], absolute: false);
    }

    /** Adds the footer link and the List-Unsubscribe headers. */
    protected function withUnsubscribe(MailMessage $message, User $notifiable): MailMessage
    {
        $url = $this->unsubscribeUrl($notifiable);

        return $message
            ->line('You get these emails because of your Rolespire account. [Stop emails about '.mb_strtolower($this->type()->label())."]({$url}) · [Email settings](".config('app.frontend_url').'/account)')
            ->withSymfonyMessage(function (Email $email) use ($url): void {
                $email->getHeaders()->addTextHeader('List-Unsubscribe', "<{$url}>");
                $email->getHeaders()->addTextHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
            });
    }
}
