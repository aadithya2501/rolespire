<?php

declare(strict_types=1);

namespace App\Actions\Applications;

use App\Enums\ApplicationStatus;
use App\Events\ApplicationStatusChanged;
use App\Models\Application;
use App\Models\ApplicationStatusEvent;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Records a status change and its timeline entry.
 *
 * Employers may set any status except Withdrawn; job seekers may only
 * withdraw, and only while the outcome is still open. Withdrawn is final.
 */
final class ChangeApplicationStatus
{
    public function byEmployer(Application $application, ApplicationStatus $to, User $employer, ?string $note = null): Application
    {
        if (! $application->status->employerCanChange()) {
            throw ValidationException::withMessages(['status' => 'The applicant withdrew this application, so it can no longer change.']);
        }
        if ($to === ApplicationStatus::Withdrawn) {
            throw ValidationException::withMessages(['status' => 'Only the applicant can withdraw an application.']);
        }

        return $this->record($application, $to, $employer, $note);
    }

    public function withdrawBySeeker(Application $application, User $seeker): Application
    {
        if (! $application->status->seekerCanWithdraw()) {
            throw ValidationException::withMessages(['status' => 'This application can no longer be withdrawn.']);
        }

        return $this->record($application, ApplicationStatus::Withdrawn, $seeker, null);
    }

    private function record(Application $application, ApplicationStatus $to, User $by, ?string $note): Application
    {
        $from = $application->status;
        $note = filled($note) ? trim($note) : null;

        if ($from === $to && $note === null) {
            return $application; // nothing to record
        }

        DB::transaction(function () use ($application, $from, $to, $by, $note): void {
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
        });

        ApplicationStatusChanged::dispatch($application, $from, $to, $by, $note);

        return $application;
    }
}
