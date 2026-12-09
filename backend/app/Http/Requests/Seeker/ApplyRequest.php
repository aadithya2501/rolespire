<?php

declare(strict_types=1);

namespace App\Http\Requests\Seeker;

use App\Rules\ResumeFile;
use Illuminate\Foundation\Http\FormRequest;

/** Apply with a saved resume (resume_id) or a new upload (file), not both. */
final class ApplyRequest extends FormRequest
{
    public const MAX_COVER_LETTER = 3000;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'resume_id' => ['nullable', 'integer', 'required_without:file', 'prohibits:file'],
            'file' => ['nullable', 'required_without:resume_id', new ResumeFile],
            'cover_letter' => ['nullable', 'string', 'max:'.self::MAX_COVER_LETTER],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'resume_id.required_without' => 'Choose a saved resume or upload one.',
            'file.required_without' => 'Choose a saved resume or upload one.',
        ];
    }
}
