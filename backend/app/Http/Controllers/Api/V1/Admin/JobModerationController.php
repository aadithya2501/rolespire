<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Moderation\ModerateListing;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ModerationReasonRequest;
use App\Models\JobListing;
use Illuminate\Http\JsonResponse;

/** POST /admin/jobs/{job}/dismiss|remove|restore — each answers with the updated review page. */
final class JobModerationController extends Controller
{
    public function __construct(private readonly ModerateListing $moderate) {}

    public function dismiss(ModerationReasonRequest $request, JobListing $job): JsonResponse
    {
        return $this->review($this->moderate->dismiss($request->user(), $job, $request->reason()));
    }

    public function remove(ModerationReasonRequest $request, JobListing $job): JsonResponse
    {
        return $this->review($this->moderate->remove($request->user(), $job, $request->reason()));
    }

    public function restore(ModerationReasonRequest $request, JobListing $job): JsonResponse
    {
        return $this->review($this->moderate->restore($request->user(), $job, $request->reason()));
    }

    private function review(JobListing $job): JsonResponse
    {
        return response()->json(['data' => JobReviewController::payload($job->fresh())]);
    }
}
