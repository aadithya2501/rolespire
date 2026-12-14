<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\SearchJobsRequest;
use App\Http\Resources\PublicJobResource;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Support\JobSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

final class PublicJobController extends Controller
{
    private const PER_PAGE = 20;

    private const RELATED_LIMIT = 4;

    /** GET /jobs — public search. */
    public function index(SearchJobsRequest $request, JobSearch $search): AnonymousResourceCollection
    {
        $jobs = $search->query($request->validated())
            ->paginate((int) $request->validated('per_page', self::PER_PAGE))
            ->withQueryString();

        return PublicJobResource::collection($jobs);
    }

    /**
     * GET /jobs/{slug}
     * Published jobs, and closed ones (shown as "no longer accepting
     * applications"). Drafts and archived jobs are not public: 404.
     */
    public function show(Request $request, string $slug): JsonResponse
    {
        $job = self::findPublic($slug);
        abort_if($job === null, 404, 'This job could not be found.');

        // Public page, but a signed-in job seeker sees their own application.
        $viewer = $request->user('sanctum');
        $own = $viewer?->isSeeker() ? $job->applications()->where('user_id', $viewer->id)->first() : null;

        $related = JobListing::query()
            ->with(['company.owner', 'industry'])
            ->where('company_id', $job->company_id)
            ->whereKeyNot($job->id)
            ->open()
            ->latest('published_at')
            ->limit(self::RELATED_LIMIT)
            ->get();

        return response()->json([
            'data' => PublicJobResource::make($job->load('skills'))->withDescription(),
            'more_from_company' => PublicJobResource::collection($related),
            'viewer_application' => $own ? [
                'id' => $own->id,
                'status' => $own->status->value,
                'status_label' => $own->status->label(),
                'applied_at' => $own->created_at?->toIso8601String(),
            ] : null,
            // The job's own employer gets no Report link.
            'viewer_is_owner' => $viewer !== null && $job->company->user_id === $viewer->id,
            // "Reported" in place of the link, for the person who has an open report.
            'viewer_reported' => $viewer !== null
                && JobReport::query()->open()->where('job_listing_id', $job->id)->where('user_id', $viewer->id)->exists(),
        ]);
    }

    /**
     * A job anyone may view (published or closed, not held or removed, owner
     * not suspended), with its company loaded.
     */
    public static function findPublic(string $slug): ?JobListing
    {
        return JobListing::query()
            ->with(['company.owner', 'industry'])
            ->where('slug', $slug)
            ->viewable()
            ->first();
    }
}
