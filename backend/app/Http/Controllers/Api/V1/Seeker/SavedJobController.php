<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Seeker;

use App\Enums\JobStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\PublicJobResource;
use App\Models\JobListing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * A job seeker's bookmarked jobs. Jobs stay in the list when they close (shown
 * as no longer accepting applications) or are taken down (shown as no longer
 * available, without details beyond the title and company).
 */
final class SavedJobController extends Controller
{
    public const MAX = 200;

    /** GET /seeker/saved-jobs — newest first, with the seeker's application stage if they applied. */
    public function index(Request $request): JsonResponse
    {
        $seeker = $request->user();

        $jobs = $seeker->savedJobs()
            ->with(['company' => fn ($query) => $query->withTrashed(), 'industry'])
            ->orderByPivot('created_at', 'desc')
            ->get();

        $applications = $seeker->applications()
            ->whereIn('job_listing_id', $jobs->modelKeys())
            ->get(['id', 'job_listing_id', 'status'])
            ->keyBy('job_listing_id');

        return response()->json([
            'data' => $jobs->map(function (JobListing $job) use ($applications) {
                $available = in_array($job->status, [JobStatus::Published, JobStatus::Closed], true) && ! $job->company->trashed();
                $application = $applications->get($job->id);

                return [
                    'job' => $available
                        ? PublicJobResource::make($job)->resolve()
                        : ['id' => $job->id, 'title' => $job->title, 'company' => ['name' => $job->company->name]],
                    'is_available' => $available,
                    'saved_at' => $job->pivot->created_at ? Carbon::parse($job->pivot->created_at)->toIso8601String() : null,
                    'application' => $application ? [
                        'id' => $application->id,
                        'status' => $application->status->value,
                        'status_label' => $application->status->label(),
                    ] : null,
                ];
            })->values(),
            'meta' => ['max' => self::MAX],
        ]);
    }

    /** PUT /seeker/saved-jobs/{job} — idempotent. Only jobs anyone may view can be saved. */
    public function store(Request $request, JobListing $job): Response
    {
        $viewable = in_array($job->status, [JobStatus::Published, JobStatus::Closed], true) && $job->company()->exists();
        abort_unless($viewable, 404, 'This job could not be found.');

        $seeker = $request->user();
        if (! $seeker->savedJobs()->whereKey($job->id)->exists()) {
            if ($seeker->savedJobs()->count() >= self::MAX) {
                throw ValidationException::withMessages(['job' => 'You can save up to '.self::MAX.' jobs. Remove some to save more.']);
            }
            $seeker->savedJobs()->syncWithoutDetaching([$job->id]);
        }

        return response()->noContent();
    }

    /** DELETE /seeker/saved-jobs/{job} — idempotent. */
    public function destroy(Request $request, JobListing $job): Response
    {
        $request->user()->savedJobs()->detach($job->id);

        return response()->noContent();
    }
}
