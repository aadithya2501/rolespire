<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Seeker;

use App\Actions\Resumes\DeleteResume;
use App\Actions\Resumes\SetDefaultResume;
use App\Actions\Resumes\StoreResume;
use App\Http\Controllers\Controller;
use App\Http\Requests\Seeker\StoreResumeRequest;
use App\Http\Requests\Seeker\UpdateResumeRequest;
use App\Http\Resources\ResumeResource;
use App\Models\Resume;
use App\Support\ResumeStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class ResumeController extends Controller
{
    /** GET /seeker/resumes — default first, then newest. */
    public function index(Request $request): AnonymousResourceCollection
    {
        return ResumeResource::collection(
            $request->user()->resumes()->orderByDesc('is_default')->latest('id')->get(),
        )->additional(['meta' => ['max' => Resume::MAX_PER_USER]]);
    }

    /** POST /seeker/resumes (multipart: file, label?, is_default?) */
    public function store(StoreResumeRequest $request, StoreResume $store): JsonResponse
    {
        $resume = $store->handle($request->user(), $request->file('file'), $request->validated('label'), $request->boolean('is_default'));

        return ResumeResource::make($resume)->response()->setStatusCode(201);
    }

    /** PATCH /seeker/resumes/{resume} — rename and/or make default. */
    public function update(UpdateResumeRequest $request, Resume $resume, SetDefaultResume $setDefault): ResumeResource
    {
        Gate::authorize('manage', $resume);

        if ($request->has('label')) {
            $resume->label = $request->validated('label');
            $resume->save();
        }
        if ($request->boolean('is_default')) {
            $setDefault->handle($resume);
        }

        return ResumeResource::make($resume->refresh());
    }

    /** DELETE /seeker/resumes/{resume} */
    public function destroy(Resume $resume, DeleteResume $delete): Response
    {
        Gate::authorize('manage', $resume);
        $delete->handle($resume);

        return response()->noContent();
    }

    /** GET /seeker/resumes/{resume}/download */
    public function download(Resume $resume): StreamedResponse
    {
        Gate::authorize('manage', $resume);

        return ResumeStorage::download($resume->stored_path, $resume->original_name, $resume->mime_type);
    }
}
