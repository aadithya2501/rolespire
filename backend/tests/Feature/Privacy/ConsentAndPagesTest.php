<?php

declare(strict_types=1);

namespace Tests\Feature\Privacy;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Agreeing at sign-up, the policy facts, and the policy pages served (privacy spec §5.1–5.2). */
final class ConsentAndPagesTest extends TestCase
{
    use RefreshDatabase;

    private function register(array $overrides = [])
    {
        return $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/v1/auth/register', array_merge([
            'name' => 'Asha Verma',
            'email' => 'asha@example.com',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'role' => 'seeker',
        ], $overrides));
    }

    public function test_sign_up_needs_the_agreement(): void
    {
        $this->register()
            ->assertUnprocessable()
            ->assertJsonPath('errors.accept_terms.0', 'Please agree to the Terms of use and the Privacy policy to create an account.');
        $this->register(['accept_terms' => false])->assertUnprocessable()->assertJsonValidationErrors('accept_terms');
        $this->assertDatabaseCount('users', 0);

        $this->travelTo(now()->setDate(2026, 12, 16)->setTime(10, 0));
        $this->register(['accept_terms' => true])->assertCreated();

        $user = User::query()->sole();
        $this->assertSame('2026-12-15', $user->terms_version);
        $this->assertTrue($user->terms_accepted_at->equalTo(now()));
    }

    public function test_reference_data_carries_the_policy_facts(): void
    {
        config(['jobportal.support_email' => 'support@rolespire.test']);

        $this->getJson('/api/v1/reference-data')->assertOk()
            ->assertJsonPath('data.policy_version', '2026-12-15')
            ->assertJsonPath('data.legal.name', null)
            ->assertJsonPath('data.legal.address', null)
            ->assertJsonPath('data.legal.grievance_name', null)
            ->assertJsonPath('data.legal.grievance_email', 'support@rolespire.test')
            ->assertJsonPath('data.legal.hosting', null)
            ->assertJsonPath('data.legal.email_provider', null);

        config(['jobportal.legal' => [
            'name' => 'Rolespire Technologies Pvt Ltd', 'address' => '12 MG Road, Bengaluru 560001',
            'grievance_name' => 'Meera Rao', 'grievance_email' => 'grievance@rolespire.test',
            'hosting' => 'DigitalOcean, Bengaluru, India', 'email_provider' => 'Amazon SES',
        ]]);

        $this->getJson('/api/v1/reference-data')->assertOk()
            ->assertJsonPath('data.legal.name', 'Rolespire Technologies Pvt Ltd')
            ->assertJsonPath('data.legal.grievance_email', 'grievance@rolespire.test')
            ->assertJsonPath('data.legal.hosting', 'DigitalOcean, Bengaluru, India');
    }

    public function test_the_policy_pages_and_admin_open_directly(): void
    {
        $this->get('/privacy')->assertOk()->assertSee('<title>Privacy policy · Rolespire</title>', false);
        $this->get('/terms')->assertOk()->assertSee('<title>Terms of use · Rolespire</title>', false);

        $admin = $this->get('/admin');
        $admin->assertOk();
        $this->assertStringContainsString('noindex', $admin->getContent());
    }

    public function test_the_sitemap_lists_the_policy_pages(): void
    {
        $this->get('/sitemap.xml')->assertOk()->assertSee('/privacy</loc>', false)->assertSee('/terms</loc>', false);
    }
}
