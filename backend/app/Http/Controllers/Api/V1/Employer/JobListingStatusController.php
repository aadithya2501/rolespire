<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Actions\Jobs\ChangeJobListingStatus;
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

        $job = $change->handle($job, $request->targetStatus(), $request->expiresInDays());

        return EmployerJobListingResource::make($job->load(['skills', 'industry']));
    }
}
