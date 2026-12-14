<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\AdminAccountResource;
use App\Models\User;
use App\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/** GET /admin/accounts?q=&role=&state= — find an account by name or email. */
final class AccountController extends Controller
{
    private const PER_PAGE = 20;

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::enum(UserRole::class)],
            'state' => ['nullable', Rule::in(['active', 'suspended'])],
        ]);

        $page = self::withListingCounts(User::query())
            ->when(filled($filters['q'] ?? null), fn (Builder $query) => $query->where(
                fn (Builder $w) => Like::where(Like::where($w, 'name', trim($filters['q'])), 'email', trim($filters['q']), 'or'),
            ))
            ->when($filters['role'] ?? null, fn (Builder $query, string $role) => $query->where('role', $role))
            ->when(($filters['state'] ?? null) === 'suspended', fn (Builder $query) => $query->whereNotNull('suspended_at'))
            ->when(($filters['state'] ?? null) === 'active', fn (Builder $query) => $query->whereNull('suspended_at'))
            ->latest('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return AdminAccountResource::collection($page);
    }

    /**
     * @param  Builder<User>  $query
     * @return Builder<User>
     */
    public static function withListingCounts(Builder $query): Builder
    {
        return $query->with(['company' => fn ($company) => $company->withCount([
            'jobListings as listings_total',
            'jobListings as listings_live' => fn (Builder $jobs) => $jobs->open(),
        ])]);
    }
}
