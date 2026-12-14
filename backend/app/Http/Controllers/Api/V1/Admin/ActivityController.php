<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\ModerationActionType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\ModerationActionResource;
use App\Models\ModerationAction;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/** GET /admin/activity?action=&admin_id= — every moderation action, newest first. */
final class ActivityController extends Controller
{
    private const PER_PAGE = 30;

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'action' => ['nullable', Rule::enum(ModerationActionType::class)],
            'admin_id' => ['nullable', 'integer'],
        ]);

        $page = ModerationAction::query()
            ->with('admin')
            ->when($filters['action'] ?? null, fn (Builder $query, string $action) => $query->where('action', $action))
            ->when($filters['admin_id'] ?? null, fn (Builder $query, int|string $id) => $query->where('admin_id', (int) $id))
            ->latest('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        ModerationActionResource::withSubjects($page->getCollection());

        return ModerationActionResource::collection($page)->additional([
            'meta' => [
                'actions' => ModerationActionType::options(),
                'admins' => User::query()->where('role', UserRole::Admin->value)->orderBy('name')->get(['id', 'name']),
            ],
        ]);
    }
}
