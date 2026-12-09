<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Actions\Jobs\ChangeJobListingStatus;
use App\Enums\JobStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Employer\ChangeJobStatusRequest;
use App\Http\Resources\EmployerJobListingResource;
use App\Models\JobListing;
use Illuminate\Support\Facades\Gate;

final class JobListingStatusController extends Controller
{
    /**
     * PATCH /employer/jobs/{job}/status
     * Body: { "status": "published", "expires_in_days": 30 }
     */
    public function __invoke(ChangeJobStatusRequest $request, JobListing $job, ChangeJobListingStatus $change): EmployerJobListingResource
    {
        Gate::authorize('manage', $job);

        // Drafts are fine; going live needs a confirmed email (stops throwaway
        // accounts from publishing listings).
        if ($request->targetStatus() === JobStatus::Published && ! $request->user()->hasVerifiedEmail()) {
            abort(403, 'Confirm your email to publish jobs. We sent you a link when you signed up.');
        }

        $job = $change->handle($job, $request->targetStatus(), $request->expiresInDays());

        return EmployerJobListingResource::make($job->load(['skills', 'industry']));
    }
}
