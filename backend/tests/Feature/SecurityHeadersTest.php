<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class SecurityHeadersTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['spa.index_path' => base_path('tests/fixtures/spa-index.html'), 'app.url' => 'https://rolespire.test']);
    }

    public function test_every_response_carries_the_basic_headers(): void
    {
        foreach (['/', '/api/v1/health', '/robots.txt'] as $path) {
            $this->get($path)
                ->assertHeader('X-Content-Type-Options', 'nosniff')
                ->assertHeader('X-Frame-Options', 'DENY')
                ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
                ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
        }
    }

    public function test_app_pages_allow_only_their_own_scripts(): void
    {
        $response = $this->get('/jobs')->assertOk();
        $csp = $response->headers->get('Content-Security-Policy');

        $this->assertNotNull($csp);
        $this->assertMatchesRegularExpression("#script-src 'self' 'nonce-([A-Za-z0-9+/=]{20,})'#", $csp);
        preg_match("#'nonce-([^']+)'#", $csp, $nonce);
        $this->assertStringContainsString("frame-ancestors 'none'", $csp);
        $this->assertStringContainsString("object-src 'none'", $csp);

        // Every script in the page carries this request's nonce.
        $html = $response->getContent();
        $this->assertSame(substr_count($html, '<script'), substr_count($html, '<script nonce="'.$nonce[1].'"'));

        // A fresh nonce per request.
        $again = $this->get('/jobs')->headers->get('Content-Security-Policy');
        $this->assertNotSame($csp, $again);
    }

    public function test_the_page_own_inline_style_is_allowed_by_its_nonce_only(): void
    {
        // The first-load preloader is styled inline in the page shell.
        $response = $this->get('/jobs')->assertOk();
        $csp = $response->headers->get('Content-Security-Policy');

        $this->assertMatchesRegularExpression("#style-src 'self' 'nonce-([A-Za-z0-9+/=]{20,})'#", $csp);
        preg_match("#style-src 'self' 'nonce-([^']+)'#", $csp, $nonce);

        $html = $response->getContent();
        $this->assertGreaterThan(0, substr_count($html, '<style'));
        $this->assertSame(substr_count($html, '<style'), substr_count($html, '<style nonce="'.$nonce[1].'"'));
    }

    public function test_api_responses_forbid_rendering_as_a_page(): void
    {
        $this->getJson('/api/v1/health')->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    }

    public function test_hsts_only_over_https_in_production(): void
    {
        $this->get('/api/v1/health')->assertHeaderMissing('Strict-Transport-Security');

        $this->app['env'] = 'production';
        $this->get('https://rolespire.test/api/v1/health')->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        $this->get('http://rolespire.test/api/v1/health')->assertHeaderMissing('Strict-Transport-Security');
    }
}
