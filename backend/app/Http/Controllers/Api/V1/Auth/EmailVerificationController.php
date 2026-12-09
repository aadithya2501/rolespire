<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class EmailVerificationController extends Controller
{
    /**
     * POST /auth/email/verify/{id}/{hash}?expires=&signature=
     * The signed link from the email (via the app's /verify-email page). It is
     * its own proof, so it works even when opened on another device or signed out.
     */
    public function verify(Request $request, int $id, string $hash): JsonResponse
    {
        abort_unless($request->hasValidSignature(absolute: false), 403, 'This link has expired or is not valid. Ask for a new one.');

        $user = User::query()->find($id);
        abort_if($user === null || ! hash_equals(sha1($user->getEmailForVerification()), $hash), 403, 'This link has expired or is not valid. Ask for a new one.');

        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
            event(new Verified($user));
        }

        return response()->json(['message' => 'Email confirmed.', 'data' => UserResource::make($user)]);
    }

    /** POST /auth/email/verification-notification — send the link again. */
    public function resend(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return response()->json(['message' => 'Your email is already confirmed.']);
        }

        $user->sendEmailVerificationNotification();

        return response()->json(['message' => "We sent a new link to {$user->email}."]);
    }
}
