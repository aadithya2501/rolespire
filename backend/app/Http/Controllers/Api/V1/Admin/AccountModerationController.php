<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Moderation\ModerateAccount;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ModerationReasonRequest;
use App\Http\Resources\Admin\AdminAccountResource;
use App\Models\User;

/** POST /admin/accounts/{user}/suspend|restore */
final class AccountModerationController extends Controller
{
    public function __construct(private readonly ModerateAccount $moderate) {}

    public function suspend(ModerationReasonRequest $request, User $user): AdminAccountResource
    {
        return $this->account($this->moderate->suspend($request->user(), $user, $request->reason()));
    }

    public function restore(ModerationReasonRequest $request, User $user): AdminAccountResource
    {
        return $this->account($this->moderate->restore($request->user(), $user, $request->reason()));
    }

    private function account(User $user): AdminAccountResource
    {
        return AdminAccountResource::make(AccountController::withListingCounts(User::query())->findOrFail($user->id));
    }
}
