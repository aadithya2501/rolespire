<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Auth\Events\Registered;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

final class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Requests from the SPA origin get Sanctum's stateful (session) handling.
        $this->withHeader('Origin', 'http://localhost:5173');

        Route::middleware(['api', 'auth:sanctum', 'role:employer'])
            ->get('/api/v1/_test/employer-only', fn () => ['ok' => true]);
    }

    private function registrationData(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Asha Verma',
            'email' => 'Asha@Example.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'role' => 'seeker',
            'accept_terms' => true,
        ], $overrides);
    }

    public function test_a_seeker_can_register_and_is_signed_in(): void
    {
        Event::fake([Registered::class]);

        $this->postJson('/api/v1/auth/register', $this->registrationData())
            ->assertCreated()
            ->assertJsonPath('data.email', 'asha@example.com')
            ->assertJsonPath('data.role', 'seeker')
            ->assertJsonMissingPath('data.password');

        $this->assertAuthenticated('web');
        Event::assertDispatched(Registered::class);
    }

    public function test_an_employer_can_register(): void
    {
        $this->postJson('/api/v1/auth/register', $this->registrationData(['role' => 'employer']))
            ->assertCreated()
            ->assertJsonPath('data.role', 'employer');
    }

    public function test_admin_role_cannot_be_self_registered(): void
    {
        $this->postJson('/api/v1/auth/register', $this->registrationData(['role' => 'admin']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('role');

        $this->assertDatabaseCount('users', 0);
    }

    public function test_registration_validates_input(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => '',
            'email' => 'not-an-email',
            'password' => 'weak',
            'password_confirmation' => 'different',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'password', 'role']);
    }

    public function test_email_must_be_unique_case_insensitively(): void
    {
        User::factory()->create(['email' => 'asha@example.com']);

        $this->postJson('/api/v1/auth/register', $this->registrationData())
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_a_user_can_log_in_and_fetch_themselves(): void
    {
        $user = User::factory()->employer()->create(['password' => Hash::make('Secret123')]);

        $this->postJson('/api/v1/auth/login', ['email' => strtoupper($user->email), 'password' => 'Secret123'])
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.role', 'employer');

        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.email', $user->email);
    }

    public function test_login_fails_with_a_generic_message(): void
    {
        $user = User::factory()->create();

        $wrongPassword = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Wrong123'])
            ->assertUnprocessable()
            ->json('errors.email.0');

        $unknownEmail = $this->postJson('/api/v1/auth/login', ['email' => 'nobody@example.com', 'password' => 'Wrong123'])
            ->assertUnprocessable()
            ->json('errors.email.0');

        $this->assertSame($wrongPassword, $unknownEmail);
        $this->assertGuest('web');
    }

    public function test_login_is_throttled_after_five_failures(): void
    {
        $user = User::factory()->create();

        foreach (range(1, 5) as $_) {
            $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Wrong123']);
        }

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])
            ->assertStatus(429);
    }

    public function test_many_people_on_one_network_can_sign_in(): void
    {
        // A college lab or office shares one IP address. Different people
        // signing in during the same minute must not lock each other out.
        foreach (range(1, 12) as $i) {
            $user = User::factory()->create(['email' => "student{$i}@example.com"]);

            $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])->assertOk();
            $this->postJson('/api/v1/auth/logout')->assertNoContent();
        }
    }

    public function test_a_malformed_email_is_a_validation_error_not_a_crash(): void
    {
        // The rate limiter reads `email` before validation runs.
        $this->postJson('/api/v1/auth/login', ['email' => ['a@b.c'], 'password' => 'x'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');

        $this->postJson('/api/v1/auth/forgot-password', ['email' => ['a@b.c']])
            ->assertUnprocessable();
    }

    public function test_soft_deleted_users_cannot_log_in(): void
    {
        $user = User::factory()->create();
        $user->delete();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])
            ->assertUnprocessable();
    }

    public function test_signed_in_users_cannot_register_or_log_in_again(): void
    {
        $this->actingAs(User::factory()->create(), 'web');

        $this->postJson('/api/v1/auth/register', $this->registrationData())->assertStatus(409);
        $this->postJson('/api/v1/auth/login', ['email' => 'x@example.com', 'password' => 'x'])->assertStatus(409);
    }

    public function test_a_user_can_log_out(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Password1'])->assertOk();
        $this->postJson('/api/v1/auth/logout')->assertNoContent();

        $this->assertGuest('web');
    }

    public function test_me_requires_authentication(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized()->assertJsonStructure(['message']);
    }

    public function test_role_middleware_blocks_other_roles(): void
    {
        $this->actingAs(User::factory()->seeker()->create(), 'web');
        $this->getJson('/api/v1/_test/employer-only')->assertForbidden();
    }

    public function test_role_middleware_allows_matching_role(): void
    {
        $this->actingAs(User::factory()->employer()->create(), 'web');
        $this->getJson('/api/v1/_test/employer-only')->assertOk();
    }

    public function test_forgot_password_sends_a_link_to_the_spa(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();

        Notification::assertSentTo($user, ResetPasswordNotification::class, function (ResetPasswordNotification $notification) use ($user) {
            $url = $notification->toMail($user)->actionUrl;

            return str_starts_with($url, 'http://localhost:5173/reset-password?token=');
        });
    }

    public function test_forgot_password_response_does_not_reveal_unknown_emails(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $known = $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->json('message');
        $unknown = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com'])
            ->assertOk()
            ->json('message');

        $this->assertSame($known, $unknown);
    }

    public function test_password_can_be_reset_with_a_valid_token(): void
    {
        $user = User::factory()->create();
        $token = Password::createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'NewSecret123',
            'password_confirmation' => 'NewSecret123',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewSecret123', $user->fresh()->password));
    }

    public function test_password_reset_fails_with_an_invalid_token(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => 'invalid',
            'email' => $user->email,
            'password' => 'NewSecret123',
            'password_confirmation' => 'NewSecret123',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_user_role_enum_lists_only_public_roles_as_registerable(): void
    {
        $this->assertSame(['seeker', 'employer'], UserRole::selfRegisterableValues());
    }
}
