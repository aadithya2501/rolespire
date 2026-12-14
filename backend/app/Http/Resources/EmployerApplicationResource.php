<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An application as the hiring employer sees it, including private notes.
 *
 * @mixin Application
 */
final class EmployerApplicationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        // The applicant deleted their account: an empty trace, stage and dates only (privacy spec §5.6).
        $deleted = $this->resource->isFromDeletedApplicant();

        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'can_change_status' => ! $deleted && $this->status->employerCanChange(),
            'job' => $this->whenLoaded('jobListing', fn () => ['id' => $this->jobListing->id, 'title' => $this->jobListing->title]),
            'applicant' => $deleted
                ? ['name' => 'Deleted applicant', 'email' => null, 'deleted' => true]
                : ['name' => $this->applicant->name, 'email' => $this->applicant->email, 'deleted' => false],
            // The applicant's live profile: only for employers they applied to,
            // detail page only, and no longer once they withdraw (the resume
            // copy and cover letter they sent stay).
            'profile' => $this->when(
                ! $deleted && $this->applicant->relationLoaded('seekerProfile'),
                fn () => $this->status !== ApplicationStatus::Withdrawn && $this->applicant->seekerProfile
                    ? SeekerProfileResource::make($this->applicant->seekerProfile)
                    : null,
            ),
            'resume_original_name' => $this->resume_original_name,
            'has_cover_letter' => filled($this->cover_letter),
            'cover_letter' => $this->cover_letter,
            'employer_notes' => $this->employer_notes,
            'events' => ApplicationEventResource::collection($this->whenLoaded('events')),
            'applied_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
