<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\User;
use App\Support\Deployment;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Deployment::guardProduction();
        Deployment::trustProxies();
        $this->configurePasswordRules();
        $this->configureRateLimiting();
        $this->configurePasswordResetLinks();
    }

    /** Single source of truth for password strength (used by register + reset). */
    private function configurePasswordRules(): void
    {
        Password::defaults(fn () => Password::min(8)->mixedCase()->numbers());
    }

    private function configureRateLimiting(): void
    {
        // Applied to register, login, forgot/reset password. Two limits:
        // - per IP + email: stops hammering one account or inbox;
        // - per IP, generous: a college lab or office shares one IP address,
        //   so many different people must be able to sign in in the same minute.
        RateLimiter::for('auth', function (Request $request): array {
            // Runs before validation, so `email` may be missing or not a string.
            $email = $request->input('email');
            $email = is_string($email) ? mb_strtolower(trim($email)) : '';

            return [
                Limit::perMinute(10)->by("auth-email:{$email}|{$request->ip()}"),
                Limit::perMinute(60)->by("auth-ip:{$request->ip()}"),
            ];
        });

        // Resume uploads and applications: per signed-in user (always present
        // on these routes), so people on a shared network don't share a budget.
        RateLimiter::for('uploads', function (Request $request): Limit {
            return Limit::perMinute(10)->by('uploads:'.($request->user()?->id ?? $request->ip()));
        });

        // "Send the confirmation link again": 3 per 10 minutes per account.
        RateLimiter::for('verification', function (Request $request): Limit {
            return Limit::perMinutes(10, 3)->by('verification:'.($request->user()?->id ?? $request->ip()));
        });

        // Full page loads served by Laravel (the app navigates without them),
        // robots.txt and the sitemap: per address.
        RateLimiter::for('pages', function (Request $request): Limit {
            return Limit::perMinute(120)->by('pages:'.$request->ip());
        });

        // Type-ahead in the search boxes: a request per pause in typing. Its own counter, so it
        // never uses up the allowance for searching itself.
        RateLimiter::for('suggestions', function (Request $request): Limit {
            return Limit::perMinute(60)->by('suggest:'.($request->user()?->getAuthIdentifier() ?? $request->ip()));
        });

        // Every change a signed-in user makes (save, edit, move, delete), one
        // budget per account. Reading is not counted. Stricter limits above
        // (uploads, applying, password) still apply on top.
        RateLimiter::for('writes', function (Request $request): Limit {
            return $request->isMethodSafe()
                ? Limit::none()
                : Limit::perMinute(60)->by('writes:'.($request->user()?->id ?? $request->ip()));
        });

        // Download your data: building the ZIP reads every resume, so a few an hour per account.
        RateLimiter::for('data-export', function (Request $request): Limit {
            return Limit::perHour(3)->by('data-export:'.($request->user()?->id ?? $request->ip()));
        });

        // Changing password: per account, so a stolen session can't keep
        // guessing the current password by switching networks, and people
        // sharing an office IP don't block each other.
        RateLimiter::for('password', function (Request $request): Limit {
            return Limit::perMinute(5)->by('password:'.($request->user()?->id ?? $request->ip()));
        });
    }

    /** Reset links open the SPA, which posts the token back to the API. */
    private function configurePasswordResetLinks(): void
    {
        ResetPassword::createUrlUsing(function (User $user, string $token): string {
            return config('app.frontend_url').'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]);
        });
    }
}
