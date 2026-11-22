<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Actions\Company\SaveCompanyProfile;
use App\Http\Controllers\Controller;
use App\Http\Requests\Employer\SaveCompanyRequest;
use App\Http\Resources\CompanyResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CompanyController extends Controller
{
    /**
     * GET /employer/company
     * Returns `{ "data": null }` until the employer has set up their company.
     */
    public function show(Request $request): JsonResponse
    {
        $company = $request->user()->company?->load('industry');

        return response()->json(['data' => $company ? CompanyResource::make($company) : null]);
    }

    /** PUT /employer/company — creates on first save, updates afterwards. */
    public function update(SaveCompanyRequest $request, SaveCompanyProfile $save): JsonResponse
    {
        $isNew = ! $request->user()->company()->exists();
        $company = $save->handle($request->user(), $request->validated());

        return CompanyResource::make($company)->response()->setStatusCode($isNew ? 201 : 200);
    }
}
