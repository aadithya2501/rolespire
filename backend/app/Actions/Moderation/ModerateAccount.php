<?php

declare(strict_types=1);

namespace App\Actions\Moderation;

use App\Enums\ModerationActionType;
use App\Enums\ReportStatus;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\User;
use App\Notifications\AccountSuspendedNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Suspend or restore an account (spec §5.5). Suspending signs the person out
 * everywhere and (for an employer) hides every listing of their company
 * without changing the listings themselves; restoring brings them back.
 */
final class ModerateAccount
{
    public function suspend(User $admin, User $account, string $reason): User
    {
        abort_if($account->isAdmin(), 403, 'Admin accounts can’t be suspended.');

        $account = DB::transaction(function () use ($admin, $account, $reason): User {
            $locked = User::query()->with('company')->whereKey($account->id)->lockForUpdate()->firstOrFail();
            abort_if($locked->isSuspended(), 409, 'This account is already suspended.');

            $locked->forceFill([
                'suspended_at' => now(),
                'suspension_reason' => $reason,
                // A remember-me cookie stops matching, on top of the per-request check.
                'remember_token' => Str::random(60),
            ])->save();

            DB::table('sessions')->where('user_id', $locked->id)->delete();

            // Their listings are out of sight now, so reports about them are settled.
            if ($locked->company !== null) {
                JobReport::close($locked->company->jobListings()->pluck('id')->all(), ReportStatus::Actioned, $admin);
            }

            ModerationAction::record($admin, ModerationActionType::Suspended, $locked, $reason);

            return $locked;
        });

        $account->notify(new AccountSuspendedNotification($reason));

        return $account;
    }

    public function restore(User $admin, User $account, string $reason): User
    {
        return DB::transaction(function () use ($admin, $account, $reason): User {
            $locked = User::query()->whereKey($account->id)->lockForUpdate()->firstOrFail();
            abort_unless($locked->isSuspended(), 409, 'This account isn’t suspended.');

            $locked->forceFill(['suspended_at' => null, 'suspension_reason' => null])->save();
            ModerationAction::record($admin, ModerationActionType::Unsuspended, $locked, $reason);

            return $locked;
        });
    }
}
