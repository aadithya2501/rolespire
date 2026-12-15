<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\ListingModeration;
use App\Models\Application;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An application as the job seeker sees it. Never includes employer notes.
 *
 * @mixin Application
 */
final class SeekerApplicationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $job = $this->jobListing;

        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'can_withdraw' => $this->status->seekerCanWithdraw(),
            'job' => [
                'id' => $job->id,
                'slug' => $job->slug,
                'title' => $job->title,
                'company_name' => $job->company?->name,
                'is_open' => $job->isOpen(),
            ],
            // Rolespire took the listing down: the application shows a warning (never pay to apply).
            'job_removed' => $job->moderation === ListingModeration::Removed,
            'resume_original_name' => $this->resume_original_name,
            'cover_letter' => $this->cover_letter,
            'events' => ApplicationEventResource::collection($this->whenLoaded('events')),
            'applied_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
