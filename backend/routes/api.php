<?php

use App\Http\Controllers\Api\V1\Auth\CurrentUserController;
use App\Http\Controllers\Api\V1\Auth\NewPasswordController;
use App\Http\Controllers\Api\V1\Auth\PasswordResetLinkController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Auth\SessionController;
use App\Http\Controllers\Api\V1\HealthController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — prefix /api/v1 (configured in bootstrap/app.php)
|--------------------------------------------------------------------------
| See docs/api.md for the full endpoint reference.
*/

Route::get('/health', HealthController::class)->name('health');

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
