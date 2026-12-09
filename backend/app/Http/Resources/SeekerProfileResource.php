<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\SeekerProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A job seeker's profile. Used for the seeker themself and for employers they
 * applied to; never in a public response.
 *
 * @mixin SeekerProfile
 */
final class SeekerProfileResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'headline' => $this->headline,
            'bio' => $this->bio,
            'phone' => $this->phone,
            'location_city' => $this->location_city,
            'location_state' => $this->location_state,
            'location_country' => $this->location_country,
            'years_experience' => $this->years_experience,
            'desired_employment_type' => $this->desired_employment_type?->value,
            'desired_employment_type_label' => $this->desired_employment_type?->label(),
            'desired_salary_min' => $this->desired_salary_min,
            'desired_salary_currency' => $this->desired_salary_currency,
            'is_open_to_work' => $this->is_open_to_work,
            'linkedin_url' => $this->linkedin_url,
            'portfolio_url' => $this->portfolio_url,
            'skills' => $this->whenLoaded('skills', fn () => $this->skills->pluck('name')->values()),
        ];
    }
}
