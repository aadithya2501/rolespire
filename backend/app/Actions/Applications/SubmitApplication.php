<?php

declare(strict_types=1);

namespace App\Actions\Applications;

use App\Actions\Resumes\DeleteResume;
use App\Actions\Resumes\StoreResume;
use App\Enums\ApplicationStatus;
use App\Events\ApplicationSubmitted;
use App\Models\Application;
use App\Models\ApplicationStatusEvent;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\User;
use App\Support\ResumeStorage;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * A job seeker applies to an open job with a saved resume or a new upload.
 *
 * A copy of the resume is stored with the application, so the employer keeps
 * the exact file that was sent even if the seeker later edits or deletes their
 * saved resumes. One application per seeker per job (enforced by a unique
 * index, so two parallel clicks can't create two).
 */
final class SubmitApplication
{
    public function __construct(
        private readonly StoreResume $storeResume,
        private readonly DeleteResume $deleteResume,
    ) {}

    public function handle(User $seeker, JobListing $job, ?Resume $resume, ?UploadedFile $upload, ?string $coverLetter): Application
    {
        // A job whose company was removed is not open, even if still marked published.
        if (! $job->isOpen() || ! $job->company()->exists()) {
            throw ValidationException::withMessages(['job' => 'This job is no longer accepting applications.']);
        }

        if ($job->applications()->where('user_id', $seeker->id)->exists()) {
            abort(409, 'You have already applied to this job.');
        }

        // A generous cap for people, a wall for scripts (each application stores a resume copy).
        $perDay = (int) config('jobportal.max_applications_per_day');
        if ($seeker->applications()->where('created_at', '>=', now()->subDay())->count() >= $perDay) {
            throw ValidationException::withMessages(['job' => "You can send up to {$perDay} applications a day. Please try again tomorrow."]);
        }

        // A new upload is saved to the seeker's resumes first, like any other.
        $newUpload = $resume === null ? $this->storeResume->handle($seeker, $upload) : null;
        $resume ??= $newUpload;

        $snapshot = null;

        try {
            $snapshot = ResumeStorage::copy($resume->stored_path, "applications/{$job->id}");

            $application = DB::transaction(function () use ($seeker, $job, $resume, $snapshot, $coverLetter): Application {
                $application = new Application;
                $application->job_listing_id = $job->id;
                $application->user_id = $seeker->id;
                $application->resume_id = $resume->id;
                $application->resume_snapshot_path = $snapshot;
                $application->resume_original_name = $resume->original_name;
                $application->resume_mime_type = $resume->mime_type;
                $application->cover_letter = filled($coverLetter) ? trim($coverLetter) : null;
                $application->status = ApplicationStatus::Submitted;
                $application->save();

                $event = new ApplicationStatusEvent;
                $event->application_id = $application->id;
                $event->from_status = null;
                $event->to_status = ApplicationStatus::Submitted;
                $event->changed_by = $seeker->id;
                $event->save();

                // Atomic: correct even when several people apply at once.
                JobListing::query()->whereKey($job->id)->increment('applications_count');

                return $application;
            });
        } catch (Throwable $exception) {
            ResumeStorage::delete($snapshot);

            if ($exception instanceof UniqueConstraintViolationException) {
                // A parallel request already applied; the file uploaded for this one isn't wanted.
                if ($newUpload !== null) {
                    $this->deleteResume->handle($newUpload);
                }
                abort(409, 'You have already applied to this job.');
            }

            throw $exception;
        }

        ApplicationSubmitted::dispatch($application);

        return $application;
    }
}
