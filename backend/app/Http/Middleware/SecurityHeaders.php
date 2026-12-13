<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Captcha;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browser security headers on every response.
 *
 * - App pages get a Content Security Policy: scripts only from this site or
 *   carrying this request's nonce (SpaController stamps it onto the page's
 *   scripts), no plugins, no framing.
 * - API responses get a policy that forbids rendering them as a page.
 * - HSTS only in production over HTTPS, so local http:// keeps working.
 */
final class SecurityHeaders
{
    public const NONCE = 'csp.nonce';

    public function handle(Request $request, Closure $next): Response
    {
        app()->instance(self::NONCE, base64_encode(random_bytes(18)));

        $response = $next($request);
        $headers = $response->headers;

        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('X-Frame-Options', 'DENY');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');

        if ($request->secure() && app()->isProduction()) {
            $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        if (! $headers->has('Content-Security-Policy')) {
            if (str_starts_with((string) $headers->get('Content-Type'), 'text/html')) {
                $headers->set('Content-Security-Policy', self::pagePolicy(app(self::NONCE)));
            } elseif ($request->is('api/*')) {
                $headers->set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
            }
        }

        return $response;
    }

    private static function pagePolicy(string $nonce): string
    {
        // The captcha's provider, only while it is switched on (phase 9 design §5).
        $with = static fn (string $sources, string $directive): string => trim($sources.' '.implode(' ', Captcha::origins($directive)));
        $frames = Captcha::origins('frame');

        return implode('; ', array_filter([
            "default-src 'self'",
            $with("script-src 'self' 'nonce-{$nonce}'", 'script'),
            $frames === [] ? null : 'frame-src '.implode(' ', $frames),
            // The page shell's one inline <style> (the first-load preloader) carries the nonce.
            "style-src 'self' 'nonce-{$nonce}'",
            // React's style={{ ... }} (progress bars, pipeline widths) sets style attributes.
            "style-src-attr 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self'",
            $with("connect-src 'self'", 'connect'),
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ]));
    }
}
