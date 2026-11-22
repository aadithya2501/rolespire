<?php

declare(strict_types=1);

namespace App\Http\Requests\Employer;

use App\Enums\CompanySize;
use App\Http\Requests\Concerns\ValidatesLocation;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class SaveCompanyRequest extends FormRequest
{
    use ValidatesLocation;

    public function authorize(): bool
    {
        return true; // Route is already restricted to employers.
    }

    protected function prepareForValidation(): void
    {
        $this->normaliseCountry('headquarters_country');

        $website = $this->input('website');
        if (is_string($website) && $website !== '' && ! preg_match('#^https?://#i', $website)) {
            // Accept "example.com" and store it as a full URL.
            $this->merge(['website' => 'https://'.trim($website)]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'industry_id' => ['required', 'integer', Rule::exists('industries', 'id')],
            'size_range' => ['nullable', Rule::enum(CompanySize::class)],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'headquarters_city' => ['nullable', 'string', 'max:100'],
            'headquarters_state' => $this->stateRules('headquarters_country'),
            'headquarters_country' => $this->countryRules(),
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'industry_id' => 'industry',
            'size_range' => 'company size',
            'headquarters_city' => 'city',
            'headquarters_state' => 'state',
            'headquarters_country' => 'country',
        ];
    }
}
