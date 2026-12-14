<?php

declare(strict_types=1);

namespace App\Http\Resources\Admin;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An account as the admin area shows it. Load `company` and the listing counts
 * (listings_total, listings_live) for employers.
 *
 * @mixin User
 */
final class AdminAccountResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $company = $this->relationLoaded('company') ? $this->company : null;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role->value,
            'role_label' => $this->role->label(),
            'joined_at' => $this->created_at?->toIso8601String(),
            'email_confirmed' => $this->email_verified_at !== null,
            'suspended' => $this->isSuspended(),
            'suspended_at' => $this->suspended_at?->toIso8601String(),
            'suspension_reason' => $this->suspension_reason,
            'company' => $company ? ['id' => $company->id, 'name' => $company->name, 'slug' => $company->slug] : null,
            'listings' => $company ? [
                'total' => (int) ($company->getAttribute('listings_total') ?? 0),
                'live' => (int) ($company->getAttribute('listings_live') ?? 0),
            ] : null,
        ];
    }
}
