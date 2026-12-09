<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\ApplicationStatusEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One timeline entry. Who made the change is not exposed (employer staff are
 * private); the seeker sees what changed, when, and any note.
 *
 * @mixin ApplicationStatusEvent
 */
final class ApplicationEventResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->to_status->value,
            'status_label' => $this->to_status->label(),
            'note' => $this->note,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
