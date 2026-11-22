<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Actions\Jobs\SaveJobListing;
use App\Enums\JobStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Employer\SaveJobListingRequest;
use App\Http\Resources\EmployerJobListingResource;
use App\Models\Company;
use App\Models\JobListing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

final class JobListingController extends Controller
{
    private const PER_PAGE = 20;

    /**
     * GET /employer/jobs?status=&q=&page=
     * `status` = all (default: everything except archived) | draft | published | closed | archived.
     * `meta.counts` holds a count per status for the tab badges.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'status' => ['nullable', Rule::in(['all', ...JobStatus::values()])],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $company = $request->user()->company;

        if ($company === null) {
            return EmployerJobListingResource::collection(collect())->additional([
                'meta' => ['counts' => $this->emptyCounts()],
            ]);
        }

        $status = $validated['status'] ?? 'all';
        $search = trim($validated['q'] ?? '');

        $jobs = $company->jobListings()
            ->with('industry')
            ->when($status === 'all', fn ($query) => $query->where('status', '!=', JobStatus::Archived->value))
            ->when($status !== 'all', fn ($query) => $query->where('status', $status))
            ->when($search !== '', fn ($query) => $query->where('title', 'like', '%'.addcslashes($search, '%_\\').'%'))
            ->latest('updated_at')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return EmployerJobListingResource::collection($jobs)->additional([
            'meta' => ['counts' => $this->countsFor($company)],
        ]);
    }

    /** POST /employer/jobs — always creates a draft. */
    public function store(SaveJobListingRequest $request, SaveJobListing $save): JsonResponse
    {
        $company = $request->user()->company;
        abort_if($company === null, 409, 'Set up your company profile before posting jobs.');

        $job = $save->handle($company, $request->user(), $request->validated());

        return EmployerJobListingResource::make($job)->response()->setStatusCode(201);
    }

    /** GET /employer/jobs/{job} */
    public function show(JobListing $job): EmployerJobListingResource
    {
        Gate::authorize('manage', $job);

        return EmployerJobListingResource::make($job->load(['skills', 'industry']));
    }

    /** PUT /employer/jobs/{job} */
    public function update(SaveJobListingRequest $request, JobListing $job, SaveJobListing $save): EmployerJobListingResource
    {
        Gate::authorize('manage', $job);

        return EmployerJobListingResource::make(
            $save->handle($job->company, $request->user(), $request->validated(), $job),
        );
    }

    /** DELETE /employer/jobs/{job} — only never-published drafts. */
    public function destroy(JobListing $job): Response
    {
        Gate::authorize('delete', $job);

        $job->delete();

        return response()->noContent();
    }

    /** @return array<string, int> */
    private function countsFor(Company $company): array
    {
        $counts = $company->jobListings()
            ->selectRaw('status, count(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status')
            ->map(fn ($count) => (int) $count)
            ->all();

        $result = $this->emptyCounts();
        foreach (JobStatus::values() as $status) {
            $result[$status] = $counts[$status] ?? 0;
        }
        $result['all'] = array_sum($result) - $result[JobStatus::Archived->value];

        return $result;
    }

    /** @return array<string, int> */
    private function emptyCounts(): array
    {
        return ['all' => 0] + array_fill_keys(JobStatus::values(), 0);
    }
}
