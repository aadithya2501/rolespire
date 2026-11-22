<?php

declare(strict_types=1);

namespace App\Http\Requests\Concerns;

use Closure;
use Illuminate\Validation\Rule;

/**
 * Location rules shared by the company and job forms: ISO country codes, and
 * for India, a state/UT from the official list.
 */
trait ValidatesLocation
{
    /** @return array<int, mixed> */
    protected function countryRules(bool $required = true): array
    {
        return [
            $required ? 'required' : 'nullable',
            'string',
            'size:2',
            Rule::in(config('jobportal.countries')),
        ];
    }

    /** @return array<int, mixed> */
    protected function stateRules(string $countryField): array
    {
        return [
            'nullable',
            'string',
            'max:100',
            function (string $attribute, mixed $value, Closure $fail) use ($countryField): void {
                if ($this->input($countryField) === 'IN' && ! in_array($value, config('jobportal.india_states'), true)) {
                    $fail('Choose a state or union territory from the list.');
                }
            },
        ];
    }

    /** Upper-cases country codes before validation. */
    protected function normaliseCountry(string $field): void
    {
        if (is_string($this->input($field))) {
            $this->merge([$field => strtoupper(trim($this->input($field)))]);
        }
    }
}
