<?php

declare(strict_types=1);

namespace App\Http\Requests\Seeker;

use App\Rules\ResumeFile;
use Illuminate\Foundation\Http\FormRequest;

final class StoreResumeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'file' => ['required', new ResumeFile],
            'label' => ['nullable', 'string', 'max:80'],
            'is_default' => ['sometimes', 'boolean'],
        ];
    }
}
