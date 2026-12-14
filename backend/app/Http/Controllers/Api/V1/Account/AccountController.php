<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Account;

use App\Actions\Account\DeleteAccount;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Notifications\PasswordChangedNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

/** The signed-in user's own account (both roles). */
final class AccountController extends Controller
{
    /** PUT /account { name } */
    public function update(Request $request): UserResource
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:120']]);

        $user = $request->user();
        $user->name = trim($data['name']);
        $user->save();

        return UserResource::make($user);
    }

    /**
     * PUT /account/password { current_password, password, password_confirmation }
     * Signs out every other session; this one stays signed in.
     */
    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string', 'current_password:web'],
            'password' => ['required', 'confirmed', 'different:current_password', Password::defaults()],
        ], [
            'current_password.current_password' => 'That isn’t your current password.',
            'password.different' => 'Choose a password different from your current one.',
        ]);

        $user = $request->user();
        $user->forceFill(['password' => $data['password'], 'remember_token' => Str::random(60)])->save();

        // Re-issues this device's "remember me" cookie for the new remember
        // token; without it, this device would be signed out when its session ends.
        Auth::guard('web')->logoutOtherDevices($data['password']);

        $current = $request->hasSession() ? $request->session()->getId() : null;
        DB::table('sessions')->where('user_id', $user->getKey())->where('id', '!=', $current)->delete();
        $user->notify(new PasswordChangedNotification);

        return response()->json(['message' => 'Password changed. Other devices have been signed out.']);
    }

    /**
     * DELETE /account { password } — erases the account (privacy spec §5.4) and
     * signs this device out; every other session is already gone.
     */
    public function destroy(Request $request, DeleteAccount $delete): Response
    {
        abort_if($request->user()->isAdmin(), 403, 'Admin accounts can’t be deleted here.');
        $request->validate(
            ['password' => ['required', 'string', 'current_password:web']],
            ['password.required' => 'Enter your password.', 'password.current_password' => 'That password isn’t right.'],
        );

        $delete->handle($request->user());

        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }
}
