<?php

declare(strict_types=1);

namespace App\Rules;

use App\Support\Captcha;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** The captcha token is one the provider accepts (see Captcha). */
final class PassesCaptcha implements ValidationRule
{
    public function __construct(private readonly ?string $ip) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! Captcha::verify($value, $this->ip)) {
            $fail('Please confirm you’re not a robot, then try again.');
        }
    }
}
