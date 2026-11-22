<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Company;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Company
 */
final class CompanyResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'industry' => IndustryResource::make($this->whenLoaded('industry')),
            'industry_id' => $this->industry_id,
            'size_range' => $this->size_range?->value,
            'website' => $this->website,
            'logo_url' => $this->logoUrl(),
            'description' => $this->description,
            'headquarters_city' => $this->headquarters_city,
            'headquarters_state' => $this->headquarters_state,
            'headquarters_country' => $this->headquarters_country,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
