<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Seeker;

use App\Actions\Seekers\SaveSeekerProfile;
use App\Http\Controllers\Controller;
use App\Http\Requests\Seeker\SaveProfileRequest;
use App\Http\Resources\SeekerProfileResource;
use App\Models\SeekerProfile;
use App\Support\ProfileChecklist;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ProfileController extends Controller
{
    /** GET /seeker/profile — the saved profile, or empty defaults before the first save. */
    public function show(Request $request): JsonResponse
    {
        $seeker = $request->user();
        $profile = $seeker->seekerProfile()->with('skills')->first() ?? (new SeekerProfile)->setRelation('skills', collect());

        return response()->json([
            'data' => SeekerProfileResource::make($profile),
            'meta' => ['checklist' => ProfileChecklist::for($seeker, $profile), 'max_skills' => SeekerProfile::MAX_SKILLS],
        ]);
    }

    /** PUT /seeker/profile — the whole profile (missing optional fields are cleared). */
    public function update(SaveProfileRequest $request, SaveSeekerProfile $save): JsonResponse
    {
        $seeker = $request->user();
        $profile = $save->handle($seeker, $request->validated());

        return response()->json([
            'data' => SeekerProfileResource::make($profile),
            'meta' => ['checklist' => ProfileChecklist::for($seeker, $profile), 'max_skills' => SeekerProfile::MAX_SKILLS],
        ]);
    }
}
