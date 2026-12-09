<?php

declare(strict_types=1);

namespace App\Actions\Applications;

use App\Enums\ApplicationStatus;
use App\Events\ApplicationStatusChanged;
use App\Models\Application;
use App\Models\ApplicationStatusEvent;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Records a status change and its timeline entry.
 *
 * Employers may set any status except Withdrawn; job seekers may only
 * withdraw, and only while the outcome is still open. Withdrawn is final.
 *
 * The rules are checked against the row as it is in the database (locked),
 * not the copy the request loaded: the other side may have changed it in
 * the meantime (e.g. the seeker withdrew while the employer had the page open).
 */
final class ChangeApplicationStatus
{
    public function byEmployer(Application $application, ApplicationStatus $to, User $employer, ?string $note = null): Application
    {
        if ($to === ApplicationStatus::Withdrawn) {
            throw ValidationException::withMessages(['status' => 'Only the applicant can withdraw an application.']);
        }

        return $this->record($application, $to, $employer, $note, function (ApplicationStatus $current): void {
            if (! $current->employerCanChange()) {
                throw ValidationException::withMessages(['status' => 'The applicant withdrew this application, so it can no longer change.']);
            }
        });
    }

    public function withdrawBySeeker(Application $application, User $seeker): Application
    {
        return $this->record($application, ApplicationStatus::Withdrawn, $seeker, null, function (ApplicationStatus $current): void {
            if (! $current->seekerCanWithdraw()) {
                throw ValidationException::withMessages(['status' => 'This application can no longer be withdrawn.']);
            }
        });
    }

    /** @param  Closure(ApplicationStatus): void  $guard  throws when the change is not allowed */
    private function record(Application $application, ApplicationStatus $to, User $by, ?string $note, Closure $guard): Application
    {
        $note = filled($note) ? trim($note) : null;

        $written = DB::transaction(function () use ($application, $to, $by, $note, $guard): ?ApplicationStatusEvent {
            $current = Application::query()->whereKey($application->id)->lockForUpdate()->value('status');
            $from = $current instanceof ApplicationStatus ? $current : ApplicationStatus::from($current);
            $guard($from);

            if ($from === $to && $note === null) {
                return null; // nothing to record
            }

            $application->status = $to;
            $application->updated_at = now(); // also when only a note is added
            $application->save();

            $event = new ApplicationStatusEvent;
            $event->application_id = $application->id;
            $event->from_status = $from;
            $event->to_status = $to;
            $event->changed_by = $by->id;
            $event->note = $note;
            $event->save();

            return $event;
        });

        if ($written === null) {
            $application->status = $to; // the stored value; keep the caller's copy in step
            $application->syncOriginalAttribute('status');

            return $application;
        }

        ApplicationStatusChanged::dispatch($application, $written->from_status, $to, $by, $note, $written);

        return $application;
    }
}
