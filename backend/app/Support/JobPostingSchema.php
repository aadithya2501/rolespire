<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\EmploymentType;
use App\Enums\SalaryPeriod;
use App\Enums\WorkMode;
use App\Models\JobListing;

/**
 * schema.org JobPosting data, the format Google for Jobs reads.
 * https://developers.google.com/search/docs/appearance/structured-data/job-posting
 */
final class JobPostingSchema
{
    private const EMPLOYMENT_TYPES = [
        EmploymentType::FullTime->value => 'FULL_TIME',
        EmploymentType::PartTime->value => 'PART_TIME',
        EmploymentType::Contract->value => 'CONTRACTOR',
        EmploymentType::Internship->value => 'INTERN',
        EmploymentType::Temporary->value => 'TEMPORARY',
    ];

    private const SALARY_UNITS = [
        SalaryPeriod::Year->value => 'YEAR',
        SalaryPeriod::Month->value => 'MONTH',
        SalaryPeriod::Hour->value => 'HOUR',
    ];

    /** @return array<string, mixed> */
    public static function for(JobListing $job): array
    {
        $company = $job->company;

        $organization = array_filter([
            '@type' => 'Organization',
            'name' => $company->name,
            'sameAs' => $company->website,
            'logo' => $company->logoUrl(),
        ]);

        $schema = [
            '@context' => 'https://schema.org/',
            '@type' => 'JobPosting',
            'title' => $job->title,
            'description' => (string) $job->description_html,
            'identifier' => ['@type' => 'PropertyValue', 'name' => $company->name, 'value' => (string) $job->id],
            'datePosted' => $job->published_at?->toDateString(),
            'validThrough' => $job->expires_at?->toIso8601String(),
            'employmentType' => self::EMPLOYMENT_TYPES[$job->employment_type?->value] ?? null,
            'hiringOrganization' => $organization,
            'directApply' => false,
        ];

        $address = array_filter([
            '@type' => 'PostalAddress',
            'addressLocality' => $job->location_city,
            'addressRegion' => $job->location_state,
            'addressCountry' => $job->location_country,
        ]);

        if ($job->work_mode === WorkMode::Remote) {
            $schema['jobLocationType'] = 'TELECOMMUTE';
            $schema['applicantLocationRequirements'] = ['@type' => 'Country', 'name' => $job->location_country];
        }

        if ($job->work_mode !== WorkMode::Remote || $job->location_city) {
            $schema['jobLocation'] = ['@type' => 'Place', 'address' => $address];
        }

        if ($job->salary_visible && ($job->salary_min !== null || $job->salary_max !== null)) {
            $schema['baseSalary'] = [
                '@type' => 'MonetaryAmount',
                'currency' => $job->salary_currency,
                'value' => array_filter([
                    '@type' => 'QuantitativeValue',
                    'minValue' => $job->salary_min,
                    'maxValue' => $job->salary_max,
                    'unitText' => self::SALARY_UNITS[$job->salary_period->value],
                ], fn ($value) => $value !== null),
            ];
        }

        return array_filter($schema, fn ($value) => $value !== null);
    }
}
