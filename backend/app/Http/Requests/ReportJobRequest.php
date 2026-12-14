<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\ReportReason;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ReportJobRequest extends FormRequest
{
    public const NOTE_MAX = 500;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', Rule::enum(ReportReason::class)],
            // "Something else" needs a few words to act on.
            'note' => ['nullable', 'string', 'max:'.self::NOTE_MAX, Rule::requiredIf($this->input('reason') === ReportReason::Other->value)],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'reason.required' => 'Choose what’s wrong with this job.',
            'reason.enum' => 'Choose what’s wrong with this job.',
            'note.required' => 'Tell us what’s wrong with this job.',
            'note.max' => 'Keep it to '.self::NOTE_MAX.' characters.',
        ];
    }

    public function reason(): ReportReason
    {
        return ReportReason::from((string) $this->validated('reason'));
    }

    public function note(): ?string
    {
        $note = $this->validated('note');

        return is_string($note) && trim($note) !== '' ? trim($note) : null;
    }
}
