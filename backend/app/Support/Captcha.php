<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * The optional captcha on sign-up and password reset (phase 9 design §5). Off until
 * CAPTCHA_PROVIDER (turnstile or recaptcha), CAPTCHA_SITE_KEY and CAPTCHA_SECRET are set;
 * off means no third-party script, no data to a provider and no extra policy origins.
 */
final class Captcha
{
    private const PROVIDERS = [
        // Cloudflare Turnstile (recommended: no tracking, usually no puzzle).
        'turnstile' => [
            'verify' => 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
            'script' => ['https://challenges.cloudflare.com'],
            'frame' => ['https://challenges.cloudflare.com'],
            'connect' => ['https://challenges.cloudflare.com'],
        ],
        // Google reCAPTCHA v2 (checkbox).
        'recaptcha' => [
            'verify' => 'https://www.google.com/recaptcha/api/siteverify',
            'script' => ['https://www.google.com', 'https://www.gstatic.com'],
            'frame' => ['https://www.google.com', 'https://recaptcha.google.com'],
            'connect' => ['https://www.google.com'],
        ],
    ];

    /** The provider in use, or null when the captcha is off (or half configured). */
    public static function provider(): ?string
    {
        $config = (array) config('services.captcha');
        $provider = $config['provider'] ?? null;

        return is_string($provider) && isset(self::PROVIDERS[$provider]) && filled($config['site_key'] ?? null) && filled($config['secret'] ?? null)
            ? $provider
            : null;
    }

    public static function enabled(): bool
    {
        return self::provider() !== null;
    }

    public static function siteKey(): string
    {
        return (string) config('services.captcha.site_key');
    }

    /**
     * Origins the page must allow for the provider's widget, for one CSP directive.
     *
     * @param  'script'|'frame'|'connect'  $directive
     * @return list<string>
     */
    public static function origins(string $directive): array
    {
        $provider = self::provider();

        return $provider === null ? [] : self::PROVIDERS[$provider][$directive];
    }

    /** Asks the provider whether the token is good. Unreachable or unsure counts as no. */
    public static function verify(string $token, ?string $ip): bool
    {
        $provider = self::provider();
        if ($provider === null) {
            return true;
        }

        try {
            $response = Http::asForm()->timeout(5)->post(self::PROVIDERS[$provider]['verify'], [
                'secret' => (string) config('services.captcha.secret'),
                'response' => $token,
                'remoteip' => $ip,
            ]);
        } catch (Throwable) {
            return false;
        }

        return $response->successful() && $response->json('success') === true;
    }
}
