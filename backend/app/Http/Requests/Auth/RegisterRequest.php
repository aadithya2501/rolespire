<?php

declare(strict_types=1);

namespace App\Http\Requests\Auth;

use App\Enums\UserRole;
use App\Rules\PassesCaptcha;
use App\Support\Captcha;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

final class RegisterRequest extends FormRequest
{
    public const CONSENT_MESSAGE = 'Please agree to the Terms of use and the Privacy policy to create an account.';

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'name' => is_string($this->name) ? trim($this->name) : $this->name,
            'email' => is_string($this->email) ? mb_strtolower(trim($this->email)) : $this->email,
        ]);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email:rfc', 'max:191', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
            'role' => ['required', 'string', Rule::in(UserRole::selfRegisterableValues())],
            // The record of consent (privacy spec §5.2): an unticked box they must tick.
            'accept_terms' => ['required', 'accepted'],
            ...self::botChecks($this->ip()),
        ];
    }

    /**
     * The hidden field people never see (a honeypot), and the captcha when it is on
     * (phase 9 design §5). Also used by the forgot-password form.
     *
     * @return array<string, list<mixed>>
     */
    public static function botChecks(?string $ip): array
    {
        $checks = ['website' => ['prohibited']];
        if (Captcha::enabled()) {
            $checks['captcha_token'] = ['required', 'string', 'max:4096', new PassesCaptcha($ip)];
        }

        return $checks;
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'email.unique' => 'An account with this email already exists.',
            'accept_terms.required' => self::CONSENT_MESSAGE,
            'accept_terms.accepted' => self::CONSENT_MESSAGE,
            'role.in' => 'Choose whether you are looking for work or hiring.',
            // Only bots fill the hidden field; a plain message tells them nothing.
            'website.prohibited' => 'Something went wrong. Please try again.',
            'captcha_token.required' => 'Please confirm you’re not a robot.',
        ];
    }

    public function role(): UserRole
    {
        return UserRole::from($this->validated('role'));
    }
}
