<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\JobStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\SearchJobsRequest;
use App\Http\Resources\PublicJobResource;
use App\Models\JobListing;
use App\Support\JobSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class PublicJobController extends Controller
{
    private const PER_PAGE = 20;

    private const RELATED_LIMIT = 4;

    /** GET /jobs — public search. */
    public function index(SearchJobsRequest $request, JobSearch $search): AnonymousResourceCollection
    {
        $jobs = $search->query($request->validated())
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return PublicJobResource::collection($jobs);
    }

    /**
     * GET /jobs/{slug}
     * Published jobs, and closed ones (shown as "no longer accepting
     * applications"). Drafts and archived jobs are not public: 404.
     */
    public function show(string $slug): JsonResponse
    {
        $job = self::findPublic($slug);
        abort_if($job === null, 404, 'This job could not be found.');

        $related = JobListing::query()
            ->with(['company', 'industry'])
            ->where('company_id', $job->company_id)
            ->whereKeyNot($job->id)
            ->where('status', JobStatus::Published->value)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->latest('published_at')
            ->limit(self::RELATED_LIMIT)
            ->get();

        return response()->json([
            'data' => PublicJobResource::make($job->load('skills'))->withDescription(),
            'more_from_company' => PublicJobResource::collection($related),
        ]);
    }

    /** A job anyone may view (published or closed), with its company loaded. */
    public static function findPublic(string $slug): ?JobListing
    {
        return JobListing::query()
            ->with(['company', 'industry'])
            ->whereHas('company')
            ->where('slug', $slug)
            ->whereIn('status', [JobStatus::Published->value, JobStatus::Closed->value])
            ->first();
    }
}
