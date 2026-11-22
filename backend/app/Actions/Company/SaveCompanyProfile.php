<?php

declare(strict_types=1);

namespace App\Actions\Company;

use App\Models\Company;
use App\Models\User;
use App\Support\UniqueSlug;

/**
 * Creates the employer's company on first save, updates it afterwards.
 * The slug is generated once and stays stable so public URLs never break.
 */
final class SaveCompanyProfile
{
    /** @param array<string, mixed> $attributes Validated company fields */
    public function handle(User $employer, array $attributes): Company
    {
        // Query instead of using the cached `company` relation, which may hold a
        // stale "no company" result from earlier in the request.
        $company = $employer->company()->first() ?? new Company;
        $company->fill($attributes);

        if (! $company->exists) {
            $company->user_id = $employer->id;
            $company->slug = UniqueSlug::for(Company::class, $attributes['name']);
        }

        $company->save();
        $employer->setRelation('company', $company);

        return $company->refresh()->load('industry');
    }
}
