<?php

declare(strict_types=1);

namespace App\Http\Requests\Auth;

use App\Models\User;
use App\Support\Suspension;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class LoginRequest extends FormRequest
{
    /** Failed attempts allowed per email + IP before a lockout. */
    private const MAX_ATTEMPTS = 5;

    /** Failed attempts allowed per account (any IP) within ACCOUNT_DECAY_SECONDS. */
    private const MAX_ACCOUNT_ATTEMPTS = 20;

    private const ACCOUNT_DECAY_SECONDS = 3600;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->email)) {
            $this->merge(['email' => mb_strtolower(trim($this->email))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Attempts to sign the user in, throttling repeated failures.
     *
     * Two locks: per email + IP (5 a minute, a typo-prone person on one
     * device) and per account (20 an hour from anywhere, so guessing one
     * account's password from many addresses gets nowhere).
     *
     * @throws ValidationException
     */
    public function authenticate(): void
    {
        $this->ensureIsNotRateLimited();

        $credentials = $this->only('email', 'password');

        // Only after the right password: say the account is suspended. A guesser
        // gets the usual error, so a suspension isn't revealed to them.
        $suspended = false;
        $signedIn = Auth::guard('web')->attemptWhen(
            $credentials,
            function (User $user) use (&$suspended): bool {
                $suspended = $user->isSuspended();

                return ! $suspended;
            },
            $this->boolean('remember'),
        );

        if ($suspended) {
            throw ValidationException::withMessages(['account' => Suspension::message()]);
        }

        if (! $signedIn) {
            RateLimiter::hit($this->throttleKey());
            RateLimiter::hit($this->accountKey(), self::ACCOUNT_DECAY_SECONDS);

            // Same message whether the email exists or not (no account enumeration).
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        RateLimiter::clear($this->throttleKey());
        RateLimiter::clear($this->accountKey());
    }

    /** @throws ValidationException */
    private function ensureIsNotRateLimited(): void
    {
        $locked = match (true) {
            RateLimiter::tooManyAttempts($this->throttleKey(), self::MAX_ATTEMPTS) => $this->throttleKey(),
            RateLimiter::tooManyAttempts($this->accountKey(), self::MAX_ACCOUNT_ATTEMPTS) => $this->accountKey(),
            default => null,
        };

        if ($locked === null) {
            return;
        }

        event(new Lockout($this));

        $seconds = RateLimiter::availableIn($locked);

        throw ValidationException::withMessages([
            'email' => __('auth.throttle', [
                'seconds' => $seconds,
                'minutes' => (int) ceil($seconds / 60),
            ]),
        ])->status(429);
    }

    private function throttleKey(): string
    {
        return Str::transliterate($this->string('email')->lower().'|'.$this->ip());
    }

    private function accountKey(): string
    {
        return 'login-account:'.Str::transliterate($this->string('email')->lower());
    }
}
