<?php

declare(strict_types=1);

namespace Tests\Feature\Moderation;

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Admins are made only by `php artisan rolespire:admin` (spec §5.6). */
final class AdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_command_creates_a_confirmed_admin_and_sends_a_set_password_link(): void
    {
        Notification::fake();

        $this->artisan('rolespire:admin', ['email' => ' Aadi@Example.com ', 'name' => 'Aadi'])
            ->expectsOutputToContain('aadi@example.com is now an admin')
            ->assertSuccessful();

        $admin = User::query()->where('email', 'aadi@example.com')->firstOrFail();
        $this->assertSame(UserRole::Admin, $admin->role);
        $this->assertSame('Aadi', $admin->name);
        $this->assertNotNull($admin->email_verified_at);
        Notification::assertSentTo($admin, ResetPasswordNotification::class);
    }

    public function test_a_new_admin_needs_a_name(): void
    {
        $this->artisan('rolespire:admin', ['email' => 'aadi@example.com'])->assertFailed();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_a_bad_email_is_refused(): void
    {
        $this->artisan('rolespire:admin', ['email' => 'not-an-email', 'name' => 'Aadi'])->assertFailed();
        $this->assertDatabaseCount('users', 0);
    }

    public function test_promoting_an_existing_account_needs_force_without_a_terminal(): void
    {
        Notification::fake();
        $seeker = User::factory()->seeker()->create(['email' => 'asha@example.com']);

        $this->artisan('rolespire:admin', ['email' => 'asha@example.com'])
            ->expectsConfirmation('asha@example.com already has a job seeker account. Make it an admin?', 'no')
            ->assertFailed();
        $this->assertSame(UserRole::Seeker, $seeker->fresh()->role);

        $this->artisan('rolespire:admin', ['email' => 'asha@example.com', '--force' => true])->assertSuccessful();
        $this->assertSame(UserRole::Admin, $seeker->fresh()->role);
        Notification::assertNothingSent(); // keeps their password
    }

    public function test_an_account_whose_email_is_not_confirmed_is_never_promoted(): void
    {
        // Anyone can sign up with an address they don't own; only a confirmed one proves it.
        $squatter = User::factory()->seeker()->unverified()->create(['email' => 'owner@example.com']);

        $this->artisan('rolespire:admin', ['email' => 'owner@example.com', '--force' => true])
            ->expectsOutputToContain('hasn’t confirmed its email')
            ->assertFailed();

        $this->assertSame(UserRole::Seeker, $squatter->fresh()->role);
        $this->assertNull($squatter->fresh()->email_verified_at);
    }

    public function test_a_suspended_account_is_never_promoted(): void
    {
        $suspended = User::factory()->seeker()->suspended()->create(['email' => 'sam@example.com']);

        $this->artisan('rolespire:admin', ['email' => 'sam@example.com', '--force' => true])
            ->expectsOutputToContain('is suspended')
            ->assertFailed();

        $this->assertSame(UserRole::Seeker, $suspended->fresh()->role);
    }

    public function test_an_existing_admin_is_left_alone(): void
    {
        Notification::fake();
        User::factory()->admin()->create(['email' => 'aadi@example.com']);

        $this->artisan('rolespire:admin', ['email' => 'aadi@example.com'])
            ->expectsOutputToContain('already an admin')
            ->assertSuccessful();
        Notification::assertNothingSent();
    }
}
