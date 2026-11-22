<?php

use App\Http\Controllers\Api\V1\HealthController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — prefix /api/v1 (configured in bootstrap/app.php)
|--------------------------------------------------------------------------
| See docs/api.md for the full endpoint reference.
*/

Route::get('/health', HealthController::class)->name('health');
