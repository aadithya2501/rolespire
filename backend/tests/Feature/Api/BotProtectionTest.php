<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Bot protection on sign-up and password reset (phase 9 design §5). */
final class BotProtectionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withHeader('Origin', 'http://localhost:5173');
        config(['spa.index_path' => base_path('tests/fixtures/spa-index.html')]);
    }

    private function signUp(array $extra = []): TestResponse
    {
        return $this->postJson('/api/v1/auth/register', [
            'name' => 'Asha Verma',
            'email' => 'asha@example.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'role' => 'seeker',
            'accept_terms' => true,
            ...$extra,
        ]);
    }

    private function turnstile(): void
    {
        config(['services.captcha' => ['provider' => 'turnstile', 'site_key' => '1x00000000000000000000AA', 'secret' => 'test-secret']]);
    }

    public function test_the_hidden_field_turns_away_form_filling_bots(): void
    {
        $this->signUp(['website' => 'http://spam.example'])->assertUnprocessable()
            ->assertJsonPath('errors.website.0', 'Something went wrong. Please try again.');
        $this->assertSame(0, User::count());

        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'asha@example.com', 'website' => 'x'])->assertUnprocessable();

        // People never see the field, so it arrives empty (or not at all).
        $this->signUp(['website' => ''])->assertCreated();
    }

    public function test_the_captcha_is_off_until_configured(): void
    {
        Http::fake();

        $this->signUp()->assertCreated(); // no token needed
        Http::assertNothingSent();

        $page = $this->get('/');
        $this->assertStringNotContainsString('captcha', (string) $page->getContent());
        $this->assertStringNotContainsString('challenges.cloudflare.com', (string) $page->headers->get('Content-Security-Policy'));
    }

    public function test_when_on_sign_up_needs_a_token_the_provider_accepts(): void
    {
        $this->turnstile();
        Http::fake(['challenges.cloudflare.com/*' => Http::sequence()->push(['success' => false])->push(['success' => true])]);

        $this->signUp()->assertUnprocessable()->assertJsonPath('errors.captcha_token.0', 'Please confirm you’re not a robot.');
        $this->signUp(['captcha_token' => 'refused'])->assertUnprocessable()->assertJsonValidationErrors('captcha_token');
        $this->signUp(['captcha_token' => 'good'])->assertCreated();

        Http::assertSent(fn ($request) => $request->url() === 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
            && $request['secret'] === 'test-secret'
            && $request['response'] === 'good');
    }

    public function test_when_on_password_reset_needs_a_token_too(): void
    {
        $this->turnstile();
        Http::fake(['challenges.cloudflare.com/*' => ['success' => true]]);

        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'asha@example.com'])->assertJsonValidationErrors('captcha_token');
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'asha@example.com', 'captcha_token' => 'good'])->assertOk();
    }

    public function test_a_provider_that_cannot_be_reached_does_not_let_anyone_through(): void
    {
        $this->turnstile();
        Http::fake(['challenges.cloudflare.com/*' => Http::response('down', 503)]);

        $this->signUp(['captcha_token' => 'good'])->assertUnprocessable()->assertJsonValidationErrors('captcha_token');
        $this->assertSame(0, User::count());
    }

    public function test_when_on_the_page_names_the_provider_and_allows_only_its_origins(): void
    {
        $this->turnstile();
        $page = $this->get('/');

        $page->assertSee('<meta name="captcha-provider" content="turnstile" />', false)
            ->assertSee('<meta name="captcha-site-key" content="1x00000000000000000000AA" />', false);
        $policy = (string) $page->headers->get('Content-Security-Policy');
        $this->assertMatchesRegularExpression("#script-src 'self' 'nonce-[^']+' https://challenges\\.cloudflare\\.com#", $policy);
        $this->assertStringContainsString('frame-src https://challenges.cloudflare.com', $policy);
        $this->assertStringNotContainsString('google.com', $policy);
    }

    public function test_google_recaptcha_can_be_chosen_instead(): void
    {
        config(['services.captcha' => ['provider' => 'recaptcha', 'site_key' => 'site', 'secret' => 'secret']]);
        Http::fake(['www.google.com/*' => ['success' => true]]);

        $this->signUp(['captcha_token' => 'good'])->assertCreated();
        Http::assertSent(fn ($request) => $request->url() === 'https://www.google.com/recaptcha/api/siteverify');

        $policy = (string) $this->get('/')->headers->get('Content-Security-Policy');
        $this->assertStringContainsString('https://www.google.com', $policy);
        $this->assertStringContainsString('https://www.gstatic.com', $policy);
    }
}
