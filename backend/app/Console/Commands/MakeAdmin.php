<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * The only way to make an admin (spec §5.6). A new admin gets a link to set
 * their password; an existing account is promoted after confirmation and
 * keeps its password.
 */
final class MakeAdmin extends Command
{
    protected $signature = 'rolespire:admin
        {email : The admin\'s email address}
        {name? : Their name (needed for a new account)}
        {--force : Promote an existing account without asking}';

    protected $description = 'Create a Rolespire admin, or make an existing account an admin';

    public function handle(): int
    {
        $email = mb_strtolower(trim((string) $this->argument('email')));
        $name = trim((string) $this->argument('name'));

        if (Validator::make(['email' => $email], ['email' => ['required', 'email:rfc', 'max:191']])->fails()) {
            $this->error('That is not a valid email address.');

            return self::FAILURE;
        }

        $user = User::withTrashed()->where('email', $email)->first();

        if ($user === null) {
            return $this->create($email, $name);
        }

        if ($user->trashed()) {
            $this->error("{$email} belongs to a deleted account.");

            return self::FAILURE;
        }

        if ($user->isAdmin()) {
            $this->info("{$email} is already an admin.");

            return self::SUCCESS;
        }

        // Anyone can sign up with an address they don't own: only a confirmed
        // email proves the account belongs to the person being made an admin.
        if ($user->email_verified_at === null) {
            $this->error("{$email} hasn’t confirmed its email, so it can’t be made an admin. Confirm it first (or use a different address).");

            return self::FAILURE;
        }

        if ($user->isSuspended()) {
            $this->error("{$email} is suspended, so it can’t be made an admin.");

            return self::FAILURE;
        }

        $kind = $user->isEmployer() ? 'an employer' : 'a job seeker';
        if (! $this->option('force') && ! $this->confirm("{$email} already has {$kind} account. Make it an admin?")) {
            $this->warn('Nothing changed.');

            return self::FAILURE;
        }

        $user->forceFill(['role' => UserRole::Admin])->save();

        $this->info("{$email} is now an admin. They sign in with their existing password.");

        return self::SUCCESS;
    }

    private function create(string $email, string $name): int
    {
        if ($name === '' || mb_strlen($name) > 120) {
            $this->error('Give a name for the new admin, for example: php artisan rolespire:admin '.$email.' "Your Name"');

            return self::FAILURE;
        }

        $user = new User;
        $user->forceFill([
            'name' => $name,
            'email' => $email,
            'role' => UserRole::Admin,
            // Nobody knows this password; the emailed link sets the real one.
            'password' => Str::password(40),
            // The set-password link proves they control the address.
            'email_verified_at' => now(),
        ])->save();

        Password::broker()->sendResetLink(['email' => $email]);

        $this->info("{$email} is now an admin. We've emailed them a link to set their password.");

        return self::SUCCESS;
    }
}
