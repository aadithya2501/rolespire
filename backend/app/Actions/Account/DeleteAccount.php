<?php

declare(strict_types=1);

namespace App\Actions\Account;

use App\Enums\ModerationActionType;
use App\Enums\ReportStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use App\Models\Resume;
use App\Models\SeekerProfile;
use App\Models\User;
use App\Notifications\AccountDeletedNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * "Delete account" (privacy spec §5.4–5.5, decision 79): the account row is kept
 * so applications, reports and the moderation record still point somewhere, but
 * every personal field is overwritten and it is marked deleted. Rows go in one
 * transaction; files are removed after it commits, then the old address is told.
 */
final class DeleteAccount
{
    public const DELETED_NAME = 'Deleted account';

    public function handle(User $user): void
    {
        abort_if($user->isAdmin(), 403, 'Admin accounts can’t be deleted here.');

        $oldEmail = $user->email;
        /** @var array<string, list<string>> $files disk => paths to delete once committed */
        $files = [Resume::DISK => [], Company::LOGO_DISK => []];

        DB::transaction(function () use ($user, &$files): void {
            $account = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($account->isSeeker()) {
                $this->eraseJobSeeker($account, $files);
            } elseif ($account->isEmployer()) {
                $this->eraseEmployer($account, $files);
            }

            if ($account->avatar_path) {
                $files[Company::LOGO_DISK][] = $account->avatar_path;
            }

            DB::table('sessions')->where('user_id', $account->id)->delete();
            DB::table('password_reset_tokens')->where('email', $account->email)->delete();

            $account->forceFill([
                'name' => self::DELETED_NAME,
                // Unique and unusable (.invalid never resolves); frees the real address for a new sign-up.
                'email' => "deleted-{$account->id}@deleted.invalid",
                'password' => Str::random(64),
                'remember_token' => Str::random(60),
                'avatar_path' => null,
                'email_verified_at' => null,
                'notification_settings' => null,
                'terms_accepted_at' => null,
                'terms_version' => null,
            ])->save();
            $account->delete(); // soft: gone from every query
        });

        foreach ($files as $disk => $paths) {
            foreach (array_unique(array_filter($paths)) as $path) {
                // The rows are erased; a file that can't go is logged, not fatal. These disks
                // report failure by returning false rather than throwing, so check both.
                try {
                    $removed = Storage::disk($disk)->delete($path);
                } catch (Throwable $e) {
                    report($e);
                    $removed = false;
                }
                if (! $removed && Storage::disk($disk)->exists($path)) {
                    Log::warning('Account deletion left a file behind', ['disk' => $disk, 'path' => $path]);
                }
            }
        }

        try {
            Notification::route('mail', $oldEmail)->notifyNow(new AccountDeletedNotification);
        } catch (Throwable $e) {
            report($e);
        }
    }

    /** @param  array<string, list<string>>  $files */
    private function eraseJobSeeker(User $account, array &$files): void
    {
        $profile = SeekerProfile::query()->where('user_id', $account->id)->first();
        if ($profile) {
            $profile->skills()->detach();
            $profile->delete();
        }

        foreach (Resume::query()->where('user_id', $account->id)->get() as $resume) {
            $files[Resume::DISK][] = $resume->stored_path;
            $resume->delete();
        }

        $applications = Application::query()->where('user_id', $account->id);
        $files[Resume::DISK] = [...$files[Resume::DISK], ...(clone $applications)->pluck('resume_snapshot_path')->all()];
        DB::table('application_status_events')
            ->whereIn('application_id', (clone $applications)->select('id'))
            ->update(['note' => null]);
        // The empty trace employers keep: stage and dates only.
        (clone $applications)->update([
            'resume_id' => null,
            'resume_snapshot_path' => null,
            'resume_original_name' => null,
            'resume_mime_type' => null,
            'cover_letter' => null,
            'employer_notes' => null,
        ]);

        DB::table('saved_jobs')->where('user_id', $account->id)->delete();
    }

    /** @param  array<string, list<string>>  $files */
    private function eraseEmployer(User $account, array &$files): void
    {
        $company = Company::withTrashed()->where('user_id', $account->id)->first();
        if ($company === null) {
            return;
        }

        $listings = JobListing::withTrashed()->where('company_id', $company->id);
        $listingIds = (clone $listings)->pluck('id')->all();
        $wasModerated = (clone $listings)->whereNotNull('moderation')->exists();

        // Resume copies people sent this employer, and the employer's notes, go; job
        // seekers keep their own record (job, company name, stage history, letter).
        $sent = Application::query()->whereIn('job_listing_id', $listingIds);
        $files[Resume::DISK] = [...$files[Resume::DISK], ...(clone $sent)->pluck('resume_snapshot_path')->all()];
        (clone $sent)->update([
            'resume_snapshot_path' => null,
            'resume_original_name' => null,
            'resume_mime_type' => null,
            'employer_notes' => null,
        ]);

        // Listings under review or removed: settle the reports, and say why in the record.
        $settled = JobReport::close($listingIds, ReportStatus::Actioned, null);
        if ($settled > 0 || $wasModerated) {
            ModerationAction::record(null, ModerationActionType::AccountDeleted, $account, 'Deleted their account');
        }

        (clone $listings)->whereNull('deleted_at')->update(['deleted_at' => now()]);

        if ($company->logo_path) {
            $files[Company::LOGO_DISK][] = $company->logo_path;
        }
        $company->forceFill(['description' => null, 'website' => null, 'logo_path' => null])->save();
        $company->delete();
    }
}
