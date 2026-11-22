<?php

use App\Http\Controllers\Api\V1\Auth\CurrentUserController;
use App\Http\Controllers\Api\V1\Auth\NewPasswordController;
use App\Http\Controllers\Api\V1\Auth\PasswordResetLinkController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Auth\SessionController;
use App\Http\Controllers\Api\V1\Employer\CompanyController;
use App\Http\Controllers\Api\V1\Employer\CompanyLogoController;
use App\Http\Controllers\Api\V1\Employer\JobListingController;
use App\Http\Controllers\Api\V1\Employer\JobListingStatusController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\PublicCompanyController;
use App\Http\Controllers\Api\V1\PublicJobController;
use App\Http\Controllers\Api\V1\ReferenceDataController;
use App\Http\Controllers\Api\V1\SkillSearchController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — prefix /api/v1 (configured in bootstrap/app.php)
|--------------------------------------------------------------------------
| See docs/api.md for the full endpoint reference.
*/

Route::get('/health', HealthController::class)->name('health');

// Public reference data
Route::get('/reference-data', ReferenceDataController::class)->name('reference-data');
Route::get('/skills', SkillSearchController::class)->middleware('throttle:60,1')->name('skills.search');

// Public job search and pages
Route::middleware('throttle:120,1')->group(function (): void {
    Route::get('/jobs', [PublicJobController::class, 'index'])->name('jobs.index');
    Route::get('/jobs/{slug}', [PublicJobController::class, 'show'])->where('slug', '[A-Za-z0-9-]+')->name('jobs.show');
    Route::get('/companies/{slug}', [PublicCompanyController::class, 'show'])->where('slug', '[A-Za-z0-9-]+')->name('companies.show');
});

Route::prefix('auth')->name('auth.')->group(function (): void {
    Route::middleware(['guest.api', 'throttle:auth'])->group(function (): void {
        Route::post('register', RegisterController::class)->name('register');
        Route::post('login', [SessionController::class, 'store'])->name('login');
    });

    Route::middleware('throttle:auth')->group(function (): void {
        Route::post('forgot-password', PasswordResetLinkController::class)->name('password.email');
        Route::post('reset-password', NewPasswordController::class)->name('password.store');
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::post('logout', [SessionController::class, 'destroy'])->name('logout');
        Route::get('me', CurrentUserController::class)->name('me');
    });
});

// Employer area
Route::prefix('employer')
    ->name('employer.')
    ->middleware(['auth:sanctum', 'role:employer'])
    ->group(function (): void {
        Route::get('company', [CompanyController::class, 'show'])->name('company.show');
        Route::put('company', [CompanyController::class, 'update'])->name('company.update');
        Route::post('company/logo', [CompanyLogoController::class, 'store'])->name('company.logo.store');
        Route::delete('company/logo', [CompanyLogoController::class, 'destroy'])->name('company.logo.destroy');

        Route::apiResource('jobs', JobListingController::class)
            ->parameters(['jobs' => 'job'])
            ->whereNumber('job');
        Route::patch('jobs/{job}/status', JobListingStatusController::class)
            ->whereNumber('job')
            ->name('jobs.status');
    });
