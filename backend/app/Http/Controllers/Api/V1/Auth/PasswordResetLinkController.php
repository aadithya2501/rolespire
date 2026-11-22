<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;

final class PasswordResetLinkController extends Controller
{
    /**
     * POST /auth/forgot-password
     *
     * Always returns the same response so the endpoint cannot be used to
     * discover which emails have accounts.
     */
    public function __invoke(ForgotPasswordRequest $request): JsonResponse
    {
        Password::sendResetLink($request->only('email'));

        return response()->json([
            'message' => 'If an account exists for that email, we have sent a link to reset the password.',
        ]);
    }
}
