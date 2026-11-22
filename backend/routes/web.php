<?php

use App\Http\Controllers\SeoFilesController;
use App\Http\Controllers\SpaController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web routes: the React app, served by Laravel (see config/spa.php)
|--------------------------------------------------------------------------
| The API lives under /api/v1 (routes/api.php). Sanctum registers
| GET /sanctum/csrf-cookie itself. Built assets are static files in
| public/spa and never reach these routes.
*/

Route::get('/robots.txt', [SeoFilesController::class, 'robots']);
Route::get('/sitemap.xml', [SeoFilesController::class, 'sitemap']);

Route::get('/jobs/{slug}', [SpaController::class, 'job'])->where('slug', '[A-Za-z0-9-]+');
Route::get('/companies/{slug}', [SpaController::class, 'company'])->where('slug', '[A-Za-z0-9-]+');

// Every other page URL. Excludes the API, Sanctum, built assets, uploads
// and the health check, so those keep their own responses.
Route::get('/{path?}', [SpaController::class, 'page'])
    ->where('path', '^(?!api/|api$|sanctum/|spa/|storage/|up$).*$');
