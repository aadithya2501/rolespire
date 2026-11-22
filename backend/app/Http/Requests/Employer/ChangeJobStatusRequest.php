<?php

declare(strict_types=1);

namespace App\Http\Requests\Employer;

use App\Enums\JobStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ChangeJobStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $expiry = config('jobportal.listing_expiry');

        return [
            'status' => ['required', Rule::enum(JobStatus::class)],
            'expires_in_days' => ['nullable', 'integer', "min:{$expiry['min']}", "max:{$expiry['max']}"],
        ];
    }

    public function targetStatus(): JobStatus
    {
        return JobStatus::from($this->validated('status'));
    }

    public function expiresInDays(): ?int
    {
        $days = $this->validated('expires_in_days');

        return $days === null ? null : (int) $days;
    }
}
