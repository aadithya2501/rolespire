<?php

use App\Http\Middleware\EnsureGuest;
use App\Http\Middleware\EnsureNotSuspended;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api/v1',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Sanctum SPA auth: requests from the SPA origin get session + CSRF protection.
        $middleware->statefulApi();

        // A suspended account's session stops working on its next API request.
        $middleware->api(append: [EnsureNotSuspended::class]);

        // Security headers (and the CSP nonce) on every response, web and API.
        $middleware->append(SecurityHeaders::class);

        $middleware->alias([
            'role' => EnsureRole::class,
            'guest.api' => EnsureGuest::class,
        ]);

        // API clients get a JSON 401; this only matters for browser navigation.
        $middleware->redirectGuestsTo(fn () => config('app.frontend_url').'/login');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // The API never renders HTML error pages: every api/* error is JSON,
        // using Laravel's envelope { "message": ..., "errors"?: {...} }.
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request): bool => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
