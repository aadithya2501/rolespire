<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\ApplicationStatus;
use App\Enums\CompanySize;
use App\Enums\EmploymentType;
use App\Enums\ExperienceLevel;
use App\Enums\SalaryPeriod;
use App\Enums\WorkMode;
use App\Http\Controllers\Controller;
use App\Http\Resources\IndustryResource;
use App\Models\Industry;
use Illuminate\Http\JsonResponse;

/**
 * GET /reference-data — every dropdown option the forms need, in one
 * request. Country and currency *names* are rendered client-side
 * with Intl.DisplayNames, so only codes are sent.
 */
final class ReferenceDataController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'data' => [
                'industries' => IndustryResource::collection(Industry::query()->orderBy('name')->get()),
                'currencies' => config('jobportal.currencies'),
                'countries' => config('jobportal.countries'),
                'india_states' => config('jobportal.india_states'),
                'defaults' => [
                    'country' => config('jobportal.default_country'),
                    'currency' => config('jobportal.default_currency'),
                ],
                'listing_expiry' => config('jobportal.listing_expiry'),
                // Where employers and suspended accounts write to Rolespire.
                'support_email' => config('jobportal.support_email'),
                // The privacy policy and terms pages: version and the operator's details.
                'policy_version' => config('jobportal.policy_version'),
                'legal' => self::legal(),
                'max_skills_per_job' => config('jobportal.max_skills_per_job'),
                'employment_types' => EmploymentType::options(),
                'work_modes' => WorkMode::options(),
                'experience_levels' => ExperienceLevel::options(),
                'salary_periods' => SalaryPeriod::options(),
                'company_sizes' => CompanySize::options(),
                // Stages an employer can set (Withdrawn is the applicant's own action).
                'application_statuses' => array_map(
                    fn (ApplicationStatus $status) => ['value' => $status->value, 'label' => $status->label()],
                    ApplicationStatus::employerSettable(),
                ),
            ],
        ]);
        // No HTTP caching: SPA requests start a session, so this response
        // carries Set-Cookie and must never be stored by a shared cache.
        // The SPA keeps the data in memory after the first load instead.
    }

    /**
     * The operator's details for the policy pages; unset ones are null (shown as blanks).
     * Complaints go to the support address until a grievance address is set.
     *
     * @return array<string, string|null>
     */
    private static function legal(): array
    {
        $legal = array_map(
            fn (mixed $value): ?string => is_string($value) && trim($value) !== '' ? trim($value) : null,
            (array) config('jobportal.legal'),
        );
        $legal['grievance_email'] ??= config('jobportal.support_email');

        return $legal;
    }
}
