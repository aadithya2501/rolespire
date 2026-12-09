<?php

declare(strict_types=1);

namespace App\Http\Requests\Seeker;

use App\Enums\EmploymentType;
use App\Http\Requests\Concerns\ValidatesLocation;
use App\Models\SeekerProfile;
use App\Support\SkillName;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class SaveProfileRequest extends FormRequest
{
    use ValidatesLocation;

    public const MAX_SALARY = 1_000_000_000_000;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->normaliseCountry('location_country');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'headline' => ['nullable', 'string', 'max:160'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+()\-\s]{6,30}$/'],
            'location_country' => $this->countryRules(),
            'location_state' => $this->stateRules('location_country'),
            'location_city' => ['nullable', 'string', 'max:100'],
            'years_experience' => ['nullable', 'integer', 'min:0', 'max:60'],
            'desired_employment_type' => ['nullable', Rule::enum(EmploymentType::class)],
            'desired_salary_min' => ['nullable', 'integer', 'min:0', 'max:'.self::MAX_SALARY],
            'desired_salary_currency' => ['required', 'string', Rule::in(config('jobportal.currencies'))],
            'is_open_to_work' => ['required', 'boolean'],
            'linkedin_url' => ['nullable', 'url:https,http', 'max:255'],
            'portfolio_url' => ['nullable', 'url:https,http', 'max:255'],
            'skills' => ['present', 'array', 'max:'.SeekerProfile::MAX_SKILLS],
            'skills.*' => ['string', 'min:1', 'max:'.SkillName::MAX_LENGTH],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'phone.regex' => 'Enter a phone number using digits, spaces, +, - or brackets.',
            'linkedin_url.url' => 'Enter a full link starting with https://',
            'portfolio_url.url' => 'Enter a full link starting with https://',
        ];
    }
}
