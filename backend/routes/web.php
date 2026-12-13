<?php

use App\Http\Controllers\SeoFilesController;
use App\Http\Controllers\ShareImageController;
use App\Http\Controllers\SpaController;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

/*
|--------------------------------------------------------------------------
| Web routes: the React app, served by Laravel (see config/spa.php)
|--------------------------------------------------------------------------
| The API lives under /api/v1 (routes/api.php). Sanctum registers
| GET /sanctum/csrf-cookie itself. Built assets are static files in
| public/spa and never reach these routes.
|
| These routes only read public data and serve the same shell to everyone,
| so they skip sessions: otherwise every cookieless crawler or link-preview
| hit would insert a session row. The app gets its session and CSRF cookie
| from /sanctum/csrf-cookie and the API.
*/

Route::withoutMiddleware([
    StartSession::class,
    AddQueuedCookiesToResponse::class,
    ShareErrorsFromSession::class,
    VerifyCsrfToken::class,
])->middleware('throttle:pages')->group(function (): void {
    Route::get('/robots.txt', [SeoFilesController::class, 'robots']);
    Route::get('/sw.js', [SpaController::class, 'serviceWorker']);
    Route::get('/sitemap.xml', [SeoFilesController::class, 'sitemap']);

    Route::get('/jobs/{slug}/share.png', [ShareImageController::class, 'job'])->where('slug', '[A-Za-z0-9-]+');
    Route::get('/jobs/{slug}', [SpaController::class, 'job'])->where('slug', '[A-Za-z0-9-]+');
    Route::get('/companies/{slug}', [SpaController::class, 'company'])->where('slug', '[A-Za-z0-9-]+');

    // Every other page URL. Excludes the API, Sanctum, built assets, uploads
    // and the health check, so those keep their own responses.
    Route::get('/{path?}', [SpaController::class, 'page'])
        ->where('path', '^(?!api/|api$|sanctum/|spa/|storage/|up$).*$');
});
