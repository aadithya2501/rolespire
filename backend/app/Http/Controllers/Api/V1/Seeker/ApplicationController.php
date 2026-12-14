<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Seeker;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Actions\Applications\SubmitApplication;
use App\Http\Controllers\Controller;
use App\Http\Requests\Seeker\ApplyRequest;
use App\Http\Resources\SeekerApplicationResource;
use App\Models\Application;
use App\Models\JobListing;
use App\Models\Resume;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

final class ApplicationController extends Controller
{
    /**
     * Relations every response needs. The company is loaded even if it was
     * removed later, so past applications still say where they went.
     *
     * @return array<int|string, mixed>
     */
    private function relations(bool $withEvents = false): array
    {
        return [
            'jobListing.company' => fn ($query) => $query->withTrashed(),
            'jobListing.company.owner',
            ...($withEvents ? ['events'] : []),
        ];
    }

    /** POST /jobs/{job}/apply (multipart or JSON: resume_id | file, cover_letter?) */
    public function store(ApplyRequest $request, JobListing $job, SubmitApplication $submit): JsonResponse
    {
        // ApplyRequest has already checked that the resume exists and is theirs.
        $resume = $request->filled('resume_id') ? Resume::findOrFail($request->integer('resume_id')) : null;

        $application = $submit->handle(
            $request->user(),
            $job,
            $resume,
            $request->file('file'),
            $request->validated('cover_letter'),
        );

        return SeekerApplicationResource::make($application->load($this->relations(withEvents: true)))
            ->response()->setStatusCode(201);
    }

    /** GET /seeker/applications — most recently updated first. */
    public function index(Request $request): AnonymousResourceCollection
    {
        return SeekerApplicationResource::collection(
            $request->user()->applications()->with($this->relations())->latest('updated_at')->latest('id')->get(),
        );
    }

    /** GET /seeker/applications/{application} — with the timeline. */
    public function show(Application $application): SeekerApplicationResource
    {
        Gate::authorize('viewAsApplicant', $application);

        return SeekerApplicationResource::make($application->load($this->relations(withEvents: true)));
    }

    /** PATCH /seeker/applications/{application}/withdraw */
    public function withdraw(Request $request, Application $application, ChangeApplicationStatus $change): SeekerApplicationResource
    {
        Gate::authorize('viewAsApplicant', $application);

        $change->withdrawBySeeker($application, $request->user());

        return SeekerApplicationResource::make($application->load($this->relations(withEvents: true)));
    }
}
