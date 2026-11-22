<?php

declare(strict_types=1);

namespace App\Actions\Company;

use App\Models\Company;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Stores (or removes) a company logo on the public disk, deleting the old file.
 * Files get random names so they can be cached forever and never collide.
 */
final class UpdateCompanyLogo
{
    public function store(Company $company, UploadedFile $file): Company
    {
        $path = $file->store('logos', Company::LOGO_DISK);

        $this->deleteCurrent($company);
        $company->logo_path = $path;
        $company->save();

        return $company;
    }

    public function remove(Company $company): Company
    {
        $this->deleteCurrent($company);
        $company->logo_path = null;
        $company->save();

        return $company;
    }

    private function deleteCurrent(Company $company): void
    {
        if ($company->logo_path) {
            Storage::disk(Company::LOGO_DISK)->delete($company->logo_path);
        }
    }
}
