<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\JobStatus;
use App\Models\JobListing;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * A job listing as anyone on the internet sees it. Never exposes drafts'
 * internals, employer-only fields or a salary the employer chose to hide.
 *
 * Use `->withDescription()` on the detail page; lists send a short excerpt.
 *
 * @mixin JobListing
 */
final class PublicJobResource extends JsonResource
{
    private const EXCERPT_LENGTH = 180;

    private bool $includeDescription = false;

    public function withDescription(): self
    {
        $this->includeDescription = true;

        return $this;
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $company = $this->company;

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'company' => [
                'name' => $company->name,
                'slug' => $company->slug,
                'logo_url' => $company->logoUrl(),
            ],
            'industry' => $this->industry ? ['name' => $this->industry->name, 'slug' => $this->industry->slug] : null,
            'employment_type' => $this->employment_type?->value,
            'employment_type_label' => $this->employment_type?->label(),
            'work_mode' => $this->work_mode?->value,
            'work_mode_label' => $this->work_mode?->label(),
            'experience_level' => $this->experience_level?->value,
            'experience_level_label' => $this->experience_level?->label(),
            'location_city' => $this->location_city,
            'location_state' => $this->location_state,
            'location_country' => $this->location_country,
            'salary' => $this->salary_visible && ($this->salary_min !== null || $this->salary_max !== null) ? [
                'min' => $this->salary_min,
                'max' => $this->salary_max,
                'currency' => $this->salary_currency,
                'period' => $this->salary_period->value,
            ] : null,
            'skills' => $this->whenLoaded('skills', fn () => $this->skills->pluck('name')->values()),
            'excerpt' => $this->when(! $this->includeDescription, fn () => Str::limit((string) $this->description_text, self::EXCERPT_LENGTH)),
            'description' => $this->when($this->includeDescription, fn () => $this->description_html),
            'is_open' => $this->isOpen(),
            'published_at' => $this->published_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
        ];
    }

    private function isOpen(): bool
    {
        return $this->status === JobStatus::Published
            && ($this->expires_at === null || $this->expires_at->isFuture());
    }
}
