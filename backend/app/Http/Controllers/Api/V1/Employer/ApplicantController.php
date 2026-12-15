<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Enums\ApplicationStatus;
use App\Enums\ListingModeration;
use App\Http\Controllers\Controller;
use App\Http\Requests\Employer\ChangeApplicationStatusRequest;
use App\Http\Resources\EmployerApplicationResource;
use App\Models\Application;
use App\Models\JobListing;
use App\Support\ResumeStorage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class ApplicantController extends Controller
{
    private const PER_PAGE = 20;

    /** The board shows up to this many applicants of one job. */
    private const MAX_PER_PAGE = 100;

    /** What the detail responses load (the profile includes skills). */
    private const DETAIL = ['applicant.seekerProfile.skills', 'jobListing', 'events'];

    /**
     * GET /employer/jobs/{job}/applications?status=&per_page=
     * Newest first; `meta.counts` gives a count per status for filter tabs.
     * `per_page` (1–100, default 20) lets the board load a whole job at once.
     */
    public function index(Request $request, JobListing $job): AnonymousResourceCollection
    {
        Gate::authorize('manage', $job);
        abort_if($job->moderation === ListingModeration::Removed, 403, 'Rolespire removed this listing, so its applicants are no longer available.');
        $validated = $request->validate([
            'status' => ['nullable', Rule::enum(ApplicationStatus::class)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:'.self::MAX_PER_PAGE],
        ]);
        $status = $validated['status'] ?? null;

        $applications = $job->applications()
            ->with('applicant')
            ->when($status, fn ($query) => $query->where('status', $status))
            ->latest('id')
            ->paginate((int) ($validated['per_page'] ?? self::PER_PAGE))
            ->withQueryString();

        $counts = $job->applications()->selectRaw('status, count(*) as aggregate')->groupBy('status')->pluck('aggregate', 'status');
        $byStatus = collect(ApplicationStatus::values())->mapWithKeys(fn ($value) => [$value => (int) ($counts[$value] ?? 0)]);

        return EmployerApplicationResource::collection($applications)->additional([
            'meta' => [
                'job' => ['id' => $job->id, 'title' => $job->title, 'status' => $job->status->value],
                'counts' => ['all' => $byStatus->sum()] + $byStatus->all(),
                'statuses' => ApplicationStatus::options(),
            ],
        ]);
    }

    /** GET /employer/applications/{application} — with timeline and notes. */
    public function show(Application $application): EmployerApplicationResource
    {
        Gate::authorize('manageAsEmployer', $application);

        return EmployerApplicationResource::make($application->load(self::DETAIL));
    }

    /** PATCH /employer/applications/{application}/status { status, note? } */
    public function updateStatus(ChangeApplicationStatusRequest $request, Application $application, ChangeApplicationStatus $change): EmployerApplicationResource
    {
        Gate::authorize('manageAsEmployer', $application);
        self::refuseDeletedApplicant($application, 409);

        $change->byEmployer($application, $request->targetStatus(), $request->user(), $request->validated('note'));

        return EmployerApplicationResource::make($application->load(self::DETAIL));
    }

    /** PATCH /employer/applications/{application} { employer_notes } — private notes. */
    public function updateNotes(Request $request, Application $application): EmployerApplicationResource
    {
        Gate::authorize('manageAsEmployer', $application);
        self::refuseDeletedApplicant($application, 409);
        $data = $request->validate(['employer_notes' => ['present', 'nullable', 'string', 'max:5000']]);

        $application->employer_notes = filled($data['employer_notes'] ?? null) ? trim($data['employer_notes']) : null;
        $application->save();

        return EmployerApplicationResource::make($application->load(self::DETAIL));
    }

    /** GET /employer/applications/{application}/resume — the copy that was sent. */
    public function downloadResume(Application $application): StreamedResponse
    {
        Gate::authorize('manageAsEmployer', $application);
        self::refuseDeletedApplicant($application, 410);

        return ResumeStorage::download($application->resume_snapshot_path, $application->resume_original_name, $application->resume_mime_type);
    }

    /** An applicant who deleted their account leaves only a trace: nothing to download or change. */
    private static function refuseDeletedApplicant(Application $application, int $status): void
    {
        abort_if($application->isFromDeletedApplicant(), $status, 'This applicant deleted their account.');
    }
}
