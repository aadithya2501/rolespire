<?php

use App\Http\Controllers\Api\V1\Account\AccountController;
use App\Http\Controllers\Api\V1\Account\DataExportController;
use App\Http\Controllers\Api\V1\Account\NotificationSettingsController;
use App\Http\Controllers\Api\V1\Admin\AccountController as AdminAccountController;
use App\Http\Controllers\Api\V1\Admin\AccountModerationController as AdminAccountModerationController;
use App\Http\Controllers\Api\V1\Admin\ActivityController as AdminActivityController;
use App\Http\Controllers\Api\V1\Admin\JobModerationController as AdminJobModerationController;
use App\Http\Controllers\Api\V1\Admin\JobReviewController as AdminJobReviewController;
use App\Http\Controllers\Api\V1\Admin\ReportQueueController as AdminReportQueueController;
use App\Http\Controllers\Api\V1\Auth\CurrentUserController;
use App\Http\Controllers\Api\V1\Auth\EmailVerificationController;
use App\Http\Controllers\Api\V1\Auth\NewPasswordController;
use App\Http\Controllers\Api\V1\Auth\PasswordResetLinkController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Auth\SessionController;
use App\Http\Controllers\Api\V1\Employer\AllApplicantsController;
use App\Http\Controllers\Api\V1\Employer\ApplicantController;
use App\Http\Controllers\Api\V1\Employer\CompanyController;
use App\Http\Controllers\Api\V1\Employer\CompanyLogoController;
use App\Http\Controllers\Api\V1\Employer\JobListingController;
use App\Http\Controllers\Api\V1\Employer\JobListingStatusController;
use App\Http\Controllers\Api\V1\Employer\OverviewController as EmployerOverviewController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\JobReportController;
use App\Http\Controllers\Api\V1\PublicCompanyController;
use App\Http\Controllers\Api\V1\PublicJobController;
use App\Http\Controllers\Api\V1\ReferenceDataController;
use App\Http\Controllers\Api\V1\SearchSuggestionsController;
use App\Http\Controllers\Api\V1\Seeker\ApplicationController as SeekerApplicationController;
use App\Http\Controllers\Api\V1\Seeker\OverviewController as SeekerOverviewController;
use App\Http\Controllers\Api\V1\Seeker\ProfileController;
use App\Http\Controllers\Api\V1\Seeker\ResumeController;
use App\Http\Controllers\Api\V1\Seeker\SavedJobController;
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
Route::get('/reference-data', ReferenceDataController::class)->middleware('throttle:120,1')->name('reference-data');
Route::get('/skills', SkillSearchController::class)->middleware('throttle:60,1')->name('skills.search');
Route::get('/search-suggestions', SearchSuggestionsController::class)->middleware('throttle:suggestions')->name('search-suggestions');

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

    // The signed link from the email: works signed in or not.
    Route::post('email/verify/{id}/{hash}', [EmailVerificationController::class, 'verify'])
        ->whereNumber('id')
        ->middleware('throttle:6,1')
        ->name('verification.verify');

    Route::middleware('throttle:auth')->group(function (): void {
        Route::post('forgot-password', PasswordResetLinkController::class)->name('password.email');
        Route::post('reset-password', NewPasswordController::class)->name('password.store');
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::post('logout', [SessionController::class, 'destroy'])->name('logout');
        Route::get('me', CurrentUserController::class)->name('me');
        Route::post('email/verification-notification', [EmailVerificationController::class, 'resend'])
            ->middleware('throttle:verification')
            ->name('verification.send');
    });
});

// Employer area
Route::prefix('employer')
    ->name('employer.')
    ->middleware(['auth:sanctum', 'role:employer', 'throttle:writes'])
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

        Route::get('overview', EmployerOverviewController::class)->name('overview');
        Route::get('applications', AllApplicantsController::class)->name('applications.index');

        // Applicants
        Route::get('jobs/{job}/applications', [ApplicantController::class, 'index'])->whereNumber('job')->name('jobs.applications');
        Route::get('applications/{application}', [ApplicantController::class, 'show'])->whereNumber('application')->name('applications.show');
        Route::patch('applications/{application}', [ApplicantController::class, 'updateNotes'])->whereNumber('application')->name('applications.notes');
        Route::patch('applications/{application}/status', [ApplicantController::class, 'updateStatus'])->whereNumber('application')->name('applications.status');
        Route::get('applications/{application}/resume', [ApplicantController::class, 'downloadResume'])->whereNumber('application')->name('applications.resume');
    });

// Job seeker area
Route::prefix('seeker')
    ->name('seeker.')
    ->middleware(['auth:sanctum', 'role:seeker', 'throttle:writes'])
    ->group(function (): void {
        Route::get('overview', SeekerOverviewController::class)->name('overview');
        Route::get('profile', [ProfileController::class, 'show'])->name('profile.show');
        Route::put('profile', [ProfileController::class, 'update'])->name('profile.update');

        Route::get('resumes', [ResumeController::class, 'index'])->name('resumes.index');
        Route::post('resumes', [ResumeController::class, 'store'])->middleware('throttle:uploads')->name('resumes.store');
        Route::patch('resumes/{resume}', [ResumeController::class, 'update'])->whereNumber('resume')->name('resumes.update');
        Route::delete('resumes/{resume}', [ResumeController::class, 'destroy'])->whereNumber('resume')->name('resumes.destroy');
        Route::get('resumes/{resume}/download', [ResumeController::class, 'download'])->whereNumber('resume')->name('resumes.download');

        Route::get('applications', [SeekerApplicationController::class, 'index'])->name('applications.index');
        Route::get('applications/{application}', [SeekerApplicationController::class, 'show'])->whereNumber('application')->name('applications.show');
        Route::patch('applications/{application}/withdraw', [SeekerApplicationController::class, 'withdraw'])->whereNumber('application')->name('applications.withdraw');

        Route::get('saved-jobs', [SavedJobController::class, 'index'])->name('saved-jobs.index');
        Route::put('saved-jobs/{job}', [SavedJobController::class, 'store'])->whereNumber('job')->name('saved-jobs.store');
        Route::delete('saved-jobs/{job}', [SavedJobController::class, 'destroy'])->whereNumber('job')->name('saved-jobs.destroy');
    });

// Reporting a job (anyone signed in with a confirmed email; daily cap in the action)
Route::post('/jobs/{slug}/reports', [JobReportController::class, 'store'])
    ->where('slug', '[A-Za-z0-9-]+')
    ->middleware(['auth:sanctum', 'verified', 'throttle:writes'])
    ->name('jobs.reports.store');

// Applying (job seekers only)
Route::post('/jobs/{job}/apply', [SeekerApplicationController::class, 'store'])
    ->whereNumber('job')
    ->middleware(['auth:sanctum', 'role:seeker', 'verified', 'throttle:writes', 'throttle:uploads'])
    ->name('jobs.apply');

// Own account (both roles)
Route::prefix('account')
    ->name('account.')
    ->middleware(['auth:sanctum', 'throttle:writes'])
    ->group(function (): void {
        Route::put('/', [AccountController::class, 'update'])->name('update');
        Route::delete('/', [AccountController::class, 'destroy'])->middleware('throttle:password')->name('destroy');
        Route::get('data', DataExportController::class)->middleware('throttle:data-export')->name('data');
        Route::put('password', [AccountController::class, 'updatePassword'])->middleware('throttle:password')->name('password');
        Route::get('notifications', [NotificationSettingsController::class, 'show'])->name('notifications.show');
        Route::put('notifications', [NotificationSettingsController::class, 'update'])->name('notifications.update');
    });

// One-click "stop these emails" from a notification email (signed link, no sign-in).
Route::match(['get', 'post'], '/email/unsubscribe/{user}/{type}', [NotificationSettingsController::class, 'unsubscribe'])
    ->whereNumber('user')
    ->middleware(['signed:relative', 'throttle:30,1'])
    ->name('email.unsubscribe');

// Admin area: reported jobs, decisions, accounts and the moderation record.
Route::prefix('admin')
    ->name('admin.')
    ->middleware(['auth:sanctum', 'role:admin', 'throttle:writes'])
    ->group(function (): void {
        Route::get('reports', AdminReportQueueController::class)->name('reports');
        Route::get('jobs/{job}', AdminJobReviewController::class)->whereNumber('job')->name('jobs.show');
        Route::post('jobs/{job}/dismiss', [AdminJobModerationController::class, 'dismiss'])->whereNumber('job')->name('jobs.dismiss');
        Route::post('jobs/{job}/remove', [AdminJobModerationController::class, 'remove'])->whereNumber('job')->name('jobs.remove');
        Route::post('jobs/{job}/restore', [AdminJobModerationController::class, 'restore'])->whereNumber('job')->name('jobs.restore');
        Route::get('accounts', [AdminAccountController::class, 'index'])->name('accounts.index');
        Route::post('accounts/{user}/suspend', [AdminAccountModerationController::class, 'suspend'])->whereNumber('user')->name('accounts.suspend');
        Route::post('accounts/{user}/restore', [AdminAccountModerationController::class, 'restore'])->whereNumber('user')->name('accounts.restore');
        Route::get('activity', AdminActivityController::class)->name('activity');
    });
