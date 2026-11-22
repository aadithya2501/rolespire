<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Employer;

use App\Actions\Company\UpdateCompanyLogo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Employer\UploadLogoRequest;
use App\Http\Resources\CompanyResource;
use App\Models\Company;
use Illuminate\Http\Request;

final class CompanyLogoController extends Controller
{
    /** POST /employer/company/logo (multipart: logo) */
    public function store(UploadLogoRequest $request, UpdateCompanyLogo $logos): CompanyResource
    {
        $company = $this->companyOf($request);

        return CompanyResource::make($logos->store($company, $request->file('logo'))->load('industry'));
    }

    /** DELETE /employer/company/logo */
    public function destroy(Request $request, UpdateCompanyLogo $logos): CompanyResource
    {
        return CompanyResource::make($logos->remove($this->companyOf($request))->load('industry'));
    }

    private function companyOf(Request $request): Company
    {
        $company = $request->user()->company;
        abort_if($company === null, 409, 'Set up your company profile first.');

        return $company;
    }
}
