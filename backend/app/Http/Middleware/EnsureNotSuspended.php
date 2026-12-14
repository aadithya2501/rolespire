<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Support\Suspension;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * A suspended account's session (or remember-me cookie) stops working at once:
 * the request is refused, the person signed out, and the next request is a guest's.
 */
final class EnsureNotSuspended
{
    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('web');

        if ($guard->check() && $guard->user()?->isSuspended()) {
            $guard->logout();
            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            abort(403, Suspension::message());
        }

        return $next($request);
    }
}
