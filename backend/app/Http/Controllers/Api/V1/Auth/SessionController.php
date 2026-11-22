<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;

final class SessionController extends Controller
{
    /** POST /auth/login */
    public function store(LoginRequest $request): UserResource
    {
        $request->authenticate();

        // New session id after login prevents session fixation.
        $request->session()->regenerate();

        return UserResource::make($request->user('web'));
    }

    /** POST /auth/logout */
    public function destroy(Request $request): Response
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
