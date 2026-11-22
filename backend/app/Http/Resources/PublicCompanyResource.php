<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Company;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Company profile as job seekers see it (no owner or internal fields).
 *
 * @mixin Company
 */
final class PublicCompanyResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->name,
            'slug' => $this->slug,
            'industry' => $this->industry ? ['name' => $this->industry->name, 'slug' => $this->industry->slug] : null,
            'size_label' => $this->size_range?->label(),
            'website' => $this->website,
            'logo_url' => $this->logoUrl(),
            'description' => $this->description,
            'headquarters_city' => $this->headquarters_city,
            'headquarters_state' => $this->headquarters_state,
            'headquarters_country' => $this->headquarters_country,
        ];
    }
}
