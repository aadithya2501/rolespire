<?php

declare(strict_types=1);

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

/** Every admin decision carries a reason, long enough that the record says something. */
final class ModerationReasonRequest extends FormRequest
{
    public const MIN = 10;

    public const MAX = 500;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'min:'.self::MIN, 'max:'.self::MAX]];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'reason.required' => 'Give a reason.',
            'reason.min' => 'Give a reason of at least '.self::MIN.' characters.',
            'reason.max' => 'Keep the reason to '.self::MAX.' characters.',
        ];
    }

    public function reason(): string
    {
        return trim((string) $this->validated('reason'));
    }
}
