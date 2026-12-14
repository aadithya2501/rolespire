<?php

declare(strict_types=1);

namespace App\Actions\Auth;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use InvalidArgumentException;

/**
 * Creates a new account with an explicitly assigned role.
 *
 * Dispatches Laravel's `Registered` event; the Phase 8 notifications work
 * attaches the verification email to it.
 */
final class RegisterUser
{
    /**
     * @param  array{name: string, email: string, password: string}  $attributes
     */
    public function handle(array $attributes, UserRole $role): User
    {
        if (! in_array($role, UserRole::selfRegisterable(), true)) {
            throw new InvalidArgumentException("Role [{$role->value}] cannot be self-registered.");
        }

        $user = new User([
            'name' => $attributes['name'],
            'email' => $attributes['email'],
            'password' => $attributes['password'],
        ]);
        $user->role = $role;
        // Only reached after the sign-up form's required agreement (RegisterRequest).
        $user->terms_accepted_at = now();
        $user->terms_version = (string) config('jobportal.policy_version');
        $user->save();

        event(new Registered($user));

        return $user;
    }
}
