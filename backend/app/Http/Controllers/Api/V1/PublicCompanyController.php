<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\PublicCompanyResource;
use App\Http\Resources\PublicJobResource;
use App\Models\Company;
use App\Support\JobSearch;
use Illuminate\Http\JsonResponse;

final class PublicCompanyController extends Controller
{
    private const MAX_JOBS = 50;

    /** GET /companies/{slug} — public profile plus its open jobs. */
    public function show(string $slug, JobSearch $search): JsonResponse
    {
        $company = Company::query()->with('industry')->listed()->where('slug', $slug)->first();
        abort_if($company === null, 404, 'This company could not be found.');

        $jobs = $search->query(['sort' => 'newest'])
            ->where('company_id', $company->id)
            ->limit(self::MAX_JOBS)
            ->get();

        return response()->json([
            'data' => PublicCompanyResource::make($company),
            'jobs' => PublicJobResource::collection($jobs),
        ]);
    }
}
