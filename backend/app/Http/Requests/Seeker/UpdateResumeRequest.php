<?php

declare(strict_types=1);

namespace App\Http\Requests\Seeker;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateResumeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'label' => ['sometimes', 'required', 'string', 'max:80'],
            // Only `true` is meaningful: a default is replaced, never removed.
            'is_default' => ['sometimes', 'accepted'],
        ];
    }
}
