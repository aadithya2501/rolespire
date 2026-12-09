<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Seeker;

use App\Enums\JobStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\PublicJobResource;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A job seeker's bookmarked jobs. Jobs stay in the list when they close (shown
 * as no longer accepting applications) or are taken down or deleted (shown as
 * no longer available, with only the title and company).
 */
final class SavedJobController extends Controller
{
    /**
     * GET /seeker/saved-jobs — newest first, with the seeker's application stage.
     * GET /seeker/saved-jobs?ids=1 — just the job ids (for bookmark buttons).
     */
    public function index(Request $request): JsonResponse
    {
        $seeker = $request->user();

        if ($request->boolean('ids')) {
            return response()->json(['data' => DB::table('saved_jobs')->where('user_id', $seeker->id)->pluck('job_listing_id')]);
        }

        $jobs = $seeker->savedJobs()
            ->withTrashed()
            ->with(['company' => fn ($query) => $query->withTrashed(), 'industry'])
            ->orderByPivot('created_at', 'desc')
            ->get();

        $applications = $seeker->applications()
            ->whereIn('job_listing_id', $jobs->modelKeys())
            ->get(['id', 'job_listing_id', 'status'])
            ->keyBy('job_listing_id');

        return response()->json([
            'data' => $jobs->map(function (JobListing $job) use ($applications) {
                $available = ! $job->trashed()
                    && in_array($job->status, [JobStatus::Published, JobStatus::Closed], true)
                    && ! $job->company->trashed();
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
            'meta' => ['max' => self::max()],
        ]);
    }

    /**
     * PUT /seeker/saved-jobs/{job} — idempotent. Only jobs anyone may view can be
     * saved. The seeker's row is locked so parallel saves can't pass the limit,
     * and a duplicate insert is ignored rather than failing.
     */
    public function store(Request $request, JobListing $job): Response
    {
        $viewable = in_array($job->status, [JobStatus::Published, JobStatus::Closed], true) && $job->company()->exists();
        abort_unless($viewable, 404, 'This job could not be found.');

        $seekerId = $request->user()->id;

        DB::transaction(function () use ($seekerId, $job): void {
            User::query()->whereKey($seekerId)->lockForUpdate()->first();
            $saved = DB::table('saved_jobs')->where('user_id', $seekerId);

            if ((clone $saved)->where('job_listing_id', $job->id)->exists()) {
                return;
            }
            if ((clone $saved)->count() >= self::max()) {
                throw ValidationException::withMessages(['job' => 'You can save up to '.self::max().' jobs. Remove some to save more.']);
            }

            DB::table('saved_jobs')->insertOrIgnore(['user_id' => $seekerId, 'job_listing_id' => $job->id, 'created_at' => now()]);
        });

        return response()->noContent();
    }

    /** DELETE /seeker/saved-jobs/{job} — idempotent; also works for a job that has since been deleted. */
    public function destroy(Request $request, int $job): Response
    {
        DB::table('saved_jobs')->where('user_id', $request->user()->id)->where('job_listing_id', $job)->delete();

        return response()->noContent();
    }

    private static function max(): int
    {
        return (int) config('jobportal.max_saved_jobs');
    }
}
