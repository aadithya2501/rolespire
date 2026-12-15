<?php

declare(strict_types=1);

namespace Tests\Feature\Moderation;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** A suspended account can't sign in, and a live session stops working (spec §5.5). */
final class SuspensionTest extends TestCase
{
    use RefreshDatabase;

    private const MESSAGE = 'This account is suspended. If you think this is a mistake, write to help@rolespire.test.';

    protected function setUp(): void
    {
        parent::setUp();
        config(['jobportal.support_email' => 'help@rolespire.test']);
        $this->withHeader('Origin', 'http://localhost:5173');
    }

    public function test_a_suspended_account_cannot_sign_in_even_with_the_right_password(): void
    {
        $user = User::factory()->employer()->suspended()->create();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.account.0', self::MESSAGE)
            ->assertJsonMissingPath('errors.email');

        $this->assertGuest('web');
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_a_wrong_password_on_a_suspended_account_gets_the_usual_error(): void
    {
        $user = User::factory()->employer()->suspended()->create();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Wrong123'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', __('auth.failed'));
    }

    public function test_a_live_session_is_refused_once_suspended(): void
    {
        $user = User::factory()->seeker()->create();
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])->assertOk();
        $this->getJson('/api/v1/auth/me')->assertOk();

        $user->forceFill(['suspended_at' => now()])->save();
        $this->app['auth']->forgetGuards(); // each real request loads the account afresh

        $this->getJson('/api/v1/auth/me')->assertForbidden()->assertJsonPath('message', self::MESSAGE);
        $this->assertGuest('web');

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_after_the_refusal_a_suspended_session_browses_as_a_guest(): void
    {
        $user = User::factory()->seeker()->create();
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])->assertOk();
        $user->forceFill(['suspended_at' => now()])->save();
        $this->app['auth']->forgetGuards(); // each real request loads the account afresh

        // Any request is refused once (spec §5.5), then public pages work as a guest's.
        $this->getJson('/api/v1/jobs')->assertForbidden()->assertJsonPath('message', self::MESSAGE);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/jobs')->assertOk();
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }
}
