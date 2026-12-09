<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Http\Middleware\TrustProxies;
use RuntimeException;

/** Settings that only matter once the app runs on a real server. See docs/deployment.md. */
final class Deployment
{
    /**
     * Behind a load balancer or CDN, every request arrives from the proxy's
     * address; without this, all users would share one IP (and one rate limit).
     * TRUSTED_PROXIES lists the proxies' addresses (comma-separated, CIDR allowed),
     * or "*" when the app is only reachable through the proxy. Unset: forwarded
     * headers are ignored, since anyone could send them.
     */
    public static function trustProxies(): void
    {
        $proxies = trim((string) config('app.trusted_proxies'));
        if ($proxies === '') {
            return;
        }

        TrustProxies::at($proxies === '*' ? '*' : array_values(array_filter(array_map('trim', explode(',', $proxies)))));
    }

    /** Debug pages show code, settings and data to anyone who triggers an error. */
    public static function guardProduction(): void
    {
        if (app()->isProduction() && config('app.debug')) {
            throw new RuntimeException('APP_DEBUG must be false in production. Set APP_DEBUG=false in .env and run "php artisan config:cache".');
        }
    }
}
