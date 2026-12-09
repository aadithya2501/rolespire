<?php

declare(strict_types=1);

namespace App\Http\Requests\Employer;

use App\Enums\ApplicationStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ChangeApplicationStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(ApplicationStatus::class)->only(ApplicationStatus::employerSettable())],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['status.enum' => 'Choose one of the listed stages.'];
    }

    public function targetStatus(): ApplicationStatus
    {
        return ApplicationStatus::from($this->validated('status'));
    }
}
