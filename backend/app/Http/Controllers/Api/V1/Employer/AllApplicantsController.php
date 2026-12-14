<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Enums\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\EmployerApplicationResource;
use App\Models\Application;
use App\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * GET /employer/applications?status=&job=&q=&page= — applicants across all of
 * the company's jobs, newest first. `meta.counts` per stage (for the current
 * job and search filters) and `meta.jobs` for the job filter.
 */
final class AllApplicantsController extends Controller
{
    private const PER_PAGE = 20;

    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $company = $request->user()->company;
        abort_if($company === null, 409, 'Set up your company profile first.');

        $jobIds = $company->jobListings()->notRemoved()->pluck('id'); // a removed listing's applicants are closed
        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(ApplicationStatus::class)],
            'job' => ['nullable', 'integer', Rule::in($jobIds->all())],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $base = fn (): Builder => Application::query()
            ->whereIn('job_listing_id', isset($filters['job']) ? [$filters['job']] : $jobIds)
            ->when(filled($filters['q'] ?? null), function (Builder $query) use ($filters): void {
                $term = trim($filters['q']);
                // Grouped, so the OR can't widen the search beyond this company's jobs.
                $query->whereHas('applicant', fn (Builder $q) => $q->where(
                    fn (Builder $w) => Like::where(Like::where($w, 'name', $term), 'email', $term, 'or'),
                ));
            });

        $counts = $base()->selectRaw('status, count(*) as aggregate')->groupBy('status')->pluck('aggregate', 'status');
        $byStatus = collect(ApplicationStatus::values())->mapWithKeys(fn ($value) => [$value => (int) ($counts[$value] ?? 0)]);

        $page = $base()
            ->with(['applicant', 'jobListing'])
            ->when($filters['status'] ?? null, fn (Builder $query, $status) => $query->where('status', $status))
            ->latest('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return EmployerApplicationResource::collection($page)->additional([
            'meta' => [
                'counts' => ['all' => $byStatus->sum()] + $byStatus->all(),
                'statuses' => ApplicationStatus::options(),
                'jobs' => $company->jobListings()->notRemoved()->latest('id')->get(['id', 'title'])->map->only(['id', 'title'])->values(),
            ],
        ]);
    }
}
