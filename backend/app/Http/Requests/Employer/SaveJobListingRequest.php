<?php

declare(strict_types=1);

namespace App\Http\Requests\Employer;

use App\Enums\EmploymentType;
use App\Enums\ExperienceLevel;
use App\Enums\SalaryPeriod;
use App\Enums\WorkMode;
use App\Http\Requests\Concerns\ValidatesLocation;
use App\Support\SkillName;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates the job editor. Drafts may be incomplete, so only the title is
 * required here; completeness is checked when publishing.
 */
final class SaveJobListingRequest extends FormRequest
{
    use ValidatesLocation;

    /** Largest salary accepted (whole currency units). */
    private const MAX_SALARY = 1_000_000_000_000;

    public function authorize(): bool
    {
        return true; // Ownership is checked by the controller via JobListingPolicy.
    }

    protected function prepareForValidation(): void
    {
        $this->normaliseCountry('location_country');

        if (is_string($this->input('salary_currency'))) {
            $this->merge(['salary_currency' => strtoupper(trim($this->input('salary_currency')))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'min:3', 'max:160'],
            'industry_id' => ['nullable', 'integer', Rule::exists('industries', 'id')],
            'description' => ['nullable', 'string', 'max:20000'],

            'employment_type' => ['nullable', Rule::enum(EmploymentType::class)],
            'work_mode' => ['nullable', Rule::enum(WorkMode::class)],
            'experience_level' => ['nullable', Rule::enum(ExperienceLevel::class)],

            'location_country' => $this->countryRules(required: false),
            'location_state' => $this->stateRules('location_country'),
            'location_city' => ['nullable', 'string', 'max:100'],

            'salary_currency' => ['sometimes', 'required', 'string', Rule::in(config('jobportal.currencies'))],
            'salary_period' => ['sometimes', 'required', Rule::enum(SalaryPeriod::class)],
            'salary_min' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_SALARY],
            'salary_max' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_SALARY, 'gte:salary_min'],
            'salary_visible' => ['sometimes', 'boolean'],

            'skills' => ['sometimes', 'array', 'max:'.config('jobportal.max_skills_per_job')],
            'skills.*' => ['string', 'min:1', 'max:'.SkillName::MAX_LENGTH],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'salary_max.gte' => 'The maximum salary must be at least the minimum.',
            'skills.max' => 'Add at most :max skills.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'industry_id' => 'industry',
            'location_country' => 'country',
            'location_state' => 'state',
            'location_city' => 'city',
            'salary_min' => 'minimum salary',
            'salary_max' => 'maximum salary',
        ];
    }
}
