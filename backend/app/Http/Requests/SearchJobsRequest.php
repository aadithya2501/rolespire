<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\EmploymentType;
use App\Enums\ExperienceLevel;
use App\Enums\WorkMode;
use App\Support\JobSearch;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Query parameters for GET /jobs (see docs/api.md). */
final class SearchJobsRequest extends FormRequest
{
    private const MAX_SALARY = 1_000_000_000_000;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['country', 'currency'] as $field) {
            if (is_string($this->query($field))) {
                $this->merge([$field => strtoupper(trim($this->query($field)))]);
            }
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'location' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'size:2', Rule::in(config('jobportal.countries'))],
            'employment_type' => ['nullable', 'array', 'max:10'],
            'employment_type.*' => [Rule::enum(EmploymentType::class)],
            'work_mode' => ['nullable', 'array', 'max:10'],
            'work_mode.*' => [Rule::enum(WorkMode::class)],
            'experience_level' => ['nullable', 'array', 'max:10'],
            'experience_level.*' => [Rule::enum(ExperienceLevel::class)],
            'industry' => ['nullable', 'array', 'max:30'],
            'industry.*' => ['string', 'max:120'],
            'currency' => ['nullable', 'string', Rule::in(config('jobportal.currencies'))],
            'salary_min' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_SALARY],
            'salary_max' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_SALARY, 'gte:salary_min'],
            'pay_shown' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(JobSearch::SORTS)],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000'],
            // Smaller pages only (e.g. per_page=1 to read a total for the home page).
            'per_page' => ['nullable', 'integer', 'min:1', 'max:20'],
        ];
    }
}
