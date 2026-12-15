<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\ListingModeration;
use App\Models\JobListing;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Full listing as the owning employer sees it (editor + management table).
 * The public shape for job seekers is defined separately in Phase 3.
 *
 * @mixin JobListing
 */
final class EmployerJobListingResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'slug' => $this->slug,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'allowed_transitions' => array_map(fn ($status) => $status->value, $this->resource->allowedTransitions()),
            // Rolespire's hold or removal; the reason is shown only for a removal.
            'moderation' => $this->moderation?->value,
            'moderation_label' => $this->moderation?->label(),
            'moderation_reason' => $this->moderation === ListingModeration::Removed ? $this->moderation_reason : null,
            'can_delete' => $request->user()?->can('delete', $this->resource) ?? false,

            'industry_id' => $this->industry_id,
            'industry' => IndustryResource::make($this->whenLoaded('industry')),
            'description' => $this->description_html,
            'employment_type' => $this->employment_type?->value,
            'work_mode' => $this->work_mode?->value,
            'experience_level' => $this->experience_level?->value,

            'location_city' => $this->location_city,
            'location_state' => $this->location_state,
            'location_country' => $this->location_country,

            'salary_currency' => $this->salary_currency,
            'salary_period' => $this->salary_period->value,
            'salary_min' => $this->salary_min,
            'salary_max' => $this->salary_max,
            'salary_visible' => $this->salary_visible,

            'skills' => $this->whenLoaded('skills', fn () => $this->skills->pluck('name')->values()),
            'missing_for_publishing' => $this->missingForPublishing(),

            'applications_count' => $this->applications_count,
            'published_at' => $this->published_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
            'archived_at' => $this->archived_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
