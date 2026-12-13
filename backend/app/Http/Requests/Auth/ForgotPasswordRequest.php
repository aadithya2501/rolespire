<?php

declare(strict_types=1);

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

final class ForgotPasswordRequest extends FormRequest
{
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
            ...RegisterRequest::botChecks($this->ip()),
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            // Only bots fill the hidden field; a plain message tells them nothing.
            'website.prohibited' => 'Something went wrong. Please try again.',
            'captcha_token.required' => 'Please confirm you’re not a robot.',
        ];
    }
}
