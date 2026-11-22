<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * API version of "guest" middleware: rejects the request with 409 when a user
 * is already signed in, instead of redirecting like the web middleware does.
 */
final class EnsureGuest
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_if(Auth::guard('web')->check(), 409, 'You are already signed in.');

        return $next($request);
    }
}
