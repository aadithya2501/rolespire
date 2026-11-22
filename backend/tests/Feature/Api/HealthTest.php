<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use Tests\TestCase;

final class HealthTest extends TestCase
{
    public function test_health_endpoint_reports_ok(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJson([
                'status' => 'ok',
                'version' => 'v1',
                'database' => 'up',
            ])
            ->assertJsonStructure(['status', 'app', 'version', 'database', 'time']);
    }

    public function test_unknown_api_route_returns_json_404(): void
    {
        // Even without an Accept: application/json header, API errors must be JSON.
        $this->get('/api/v1/does-not-exist')
            ->assertNotFound()
            ->assertHeader('Content-Type', 'application/json')
            ->assertJsonStructure(['message']);
    }

    public function test_cors_allows_spa_origin_with_credentials(): void
    {
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Access-Control-Request-Method' => 'GET',
        ])->options('/api/v1/health')
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173')
            ->assertHeader('Access-Control-Allow-Credentials', 'true');
    }

    public function test_browsers_may_reuse_the_preflight_answer(): void
    {
        // Without this, the browser sends an extra OPTIONS request before
        // every single API call.
        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Access-Control-Request-Method' => 'GET',
        ])->options('/api/v1/health')
            ->assertHeader('Access-Control-Max-Age', '7200');
    }

    public function test_cors_never_echoes_an_unknown_origin(): void
    {
        // With a single allowed origin the CORS layer always answers with that
        // fixed origin, so browsers block any other site. It must never echo
        // the caller's origin back.
        $response = $this->withHeaders([
            'Origin' => 'https://evil.example',
            'Access-Control-Request-Method' => 'GET',
        ])->options('/api/v1/health');

        $this->assertNotSame(
            'https://evil.example',
            $response->headers->get('Access-Control-Allow-Origin'),
        );
    }

    public function test_csrf_cookie_endpoint_is_available(): void
    {
        $this->get('/sanctum/csrf-cookie')
            ->assertNoContent()
            ->assertCookie('XSRF-TOKEN');
    }
}
