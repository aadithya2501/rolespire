<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Industry;
use App\Models\User;
use App\Support\Deployment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\TestCase;

final class ProductionSafetyTest extends TestCase
{
    use RefreshDatabase;

    public function test_trusted_proxies_make_the_real_client_ip_visible(): void
    {
        Route::get('/api/_test/ip', fn (Request $request) => $request->ip());

        // Not configured: the forwarded header is ignored (anyone could send it).
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5'])->withHeader('X-Forwarded-For', '203.0.113.9')
            ->get('/api/_test/ip')->assertSee('10.0.0.5');

        config(['app.trusted_proxies' => '10.0.0.5']);
        Deployment::trustProxies();

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5'])->withHeader('X-Forwarded-For', '203.0.113.9')
            ->get('/api/_test/ip')->assertSee('203.0.113.9');
    }

    public function test_production_refuses_to_run_with_debug_on(): void
    {
        $this->app['env'] = 'production';
        config(['app.debug' => true]);

        $this->expectException(RuntimeException::class);
        Deployment::guardProduction();
    }

    public function test_production_without_debug_is_fine(): void
    {
        $this->app['env'] = 'production';
        config(['app.debug' => false]);

        Deployment::guardProduction();
        $this->assertTrue(true);
    }

    public function test_demo_accounts_are_never_seeded_in_production(): void
    {
        $this->app['env'] = 'production';

        $this->artisan('db:seed', ['--force' => true])->assertExitCode(0);

        $this->assertDatabaseMissing('users', ['email' => 'seeker@jobportal.test']);
        $this->assertDatabaseMissing('users', ['email' => 'employer@jobportal.test']);
        $this->assertGreaterThan(0, Industry::count()); // reference data still seeded
        $this->assertSame(0, User::count());
    }
}
