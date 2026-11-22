<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restricts a route to one or more roles.
 * Usage: ->middleware('role:employer') or ->middleware('role:employer,admin')
 * Must run after authentication middleware.
 */
final class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        $allowed = array_map(fn (string $role): UserRole => UserRole::from($role), $roles);

        abort_unless($user?->hasRole(...$allowed), 403, 'Your account does not have access to this area.');

        return $next($request);
    }
}
