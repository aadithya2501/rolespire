<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Actions\Moderation\ReportJob;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReportJobRequest;
use App\Models\JobListing;
use Illuminate\Http\JsonResponse;

final class JobReportController extends Controller
{
    /** POST /jobs/{slug}/reports — only jobs that are open to the public. */
    public function store(ReportJobRequest $request, string $slug, ReportJob $reportJob): JsonResponse
    {
        $job = JobListing::query()->with('company')->open()->where('slug', $slug)->first();
        abort_if($job === null, 404, 'This job could not be found.');

        $reportJob->handle($request->user(), $job, $request->reason(), $request->note());

        return response()->json(['data' => ['reported' => true]], 201);
    }
}
