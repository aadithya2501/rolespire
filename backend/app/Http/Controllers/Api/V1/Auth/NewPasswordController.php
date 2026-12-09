<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use App\Notifications\PasswordChangedNotification;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class NewPasswordController extends Controller
{
    /** POST /auth/reset-password */
    public function __invoke(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => $password,
                    'remember_token' => Str::random(60),
                ])->save();

                // Sign the account out everywhere: a reset usually means the
                // old password may be known to someone else.
                DB::table('sessions')->where('user_id', $user->getKey())->delete();

                event(new PasswordReset($user));
                $user->notify(new PasswordChangedNotification);
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            // An unknown email gets the same answer as a bad token, so this
            // endpoint can't be used to find out who has an account.
            $message = $status === Password::INVALID_USER ? Password::INVALID_TOKEN : $status;
            throw ValidationException::withMessages(['email' => __($message)]);
        }

        return response()->json(['message' => __($status)]);
    }
}
