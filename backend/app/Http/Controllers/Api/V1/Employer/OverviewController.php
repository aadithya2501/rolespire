<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Enums\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** GET /employer/overview — the hiring home page in one request. */
final class OverviewController extends Controller
{
    private const NEW_WITHIN_DAYS = 7;

    private const LIST_LIMIT = 5;

    public function __invoke(Request $request): JsonResponse
    {
        $company = $request->user()->company;
        abort_if($company === null, 409, 'Set up your company profile first.');

        $since = now()->subDays(self::NEW_WITHIN_DAYS);
        // A removed listing's applicants are closed to the employer.
        $applications = fn (): Builder => Application::query()->whereIn('job_listing_id', $company->jobListings()->notRemoved()->select('id'));

        $byStatus = $applications()->selectRaw('status, count(*) as aggregate')->groupBy('status')->pluck('aggregate', 'status');
        $pipeline = collect(ApplicationStatus::cases())->map(fn (ApplicationStatus $status) => [
            'status' => $status->value,
            'label' => $status->label(),
            'count' => (int) ($byStatus[$status->value] ?? 0),
        ])->values();

        $liveJobs = $this->liveJobs($company);

        return response()->json(['data' => [
            'counts' => [
                'new_this_week' => $applications()->where('created_at', '>=', $since)->count(),
                'waiting_for_review' => (int) ($byStatus[ApplicationStatus::Submitted->value] ?? 0),
                'in_interview' => (int) ($byStatus[ApplicationStatus::Interview->value] ?? 0),
                'live_jobs' => $liveJobs->count(),
            ],
            'pipeline' => $pipeline,
            'live_jobs' => $liveJobs->take(self::LIST_LIMIT)->map(fn (JobListing $job) => [
                'id' => $job->id,
                'title' => $job->title,
                'applications_count' => $job->applications_count,
                'new_count' => (int) $job->new_count,
            ])->values(),
            'latest_applicants' => $applications()
                ->with(['applicant', 'jobListing'])
                ->latest('id')
                ->limit(self::LIST_LIMIT)
                ->get()
                ->map(fn (Application $application) => [
                    'id' => $application->id,
                    'name' => $application->isFromDeletedApplicant() ? 'Deleted applicant' : $application->applicant->name,
                    'applicant_deleted' => $application->isFromDeletedApplicant(),
                    'job_title' => $application->jobListing->title,
                    'status' => $application->status->value,
                    'status_label' => $application->status->label(),
                    'applied_at' => $application->created_at?->toIso8601String(),
                ]),
        ]]);
    }

    /** Open jobs, busiest first, with how many applied in the last week. */
    private function liveJobs(Company $company)
    {
        return $company->jobListings()
            ->open()
            ->withCount(['applications as new_count' => fn ($query) => $query->where('created_at', '>=', now()->subDays(self::NEW_WITHIN_DAYS))])
            ->orderByDesc('applications_count')
            ->latest('published_at')
            ->get(['id', 'title', 'applications_count', 'company_id', 'status', 'expires_at', 'published_at']);
    }
}
