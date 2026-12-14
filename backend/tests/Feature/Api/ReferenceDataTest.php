<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Models\JobListing;
use App\Models\Skill;
use Database\Seeders\IndustrySeeder;
use Database\Seeders\SkillSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class ReferenceDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_reference_data_lists_every_form_option(): void
    {
        $this->seed(IndustrySeeder::class);

        $response = $this->getJson('/api/v1/reference-data')
            ->assertOk()
            ->assertJsonPath('data.defaults', ['country' => 'IN', 'currency' => 'INR'])
            ->assertJsonPath('data.currencies.0', 'INR')
            ->assertJsonPath('data.support_email', config('jobportal.support_email'))
            ->assertJsonCount(count(IndustrySeeder::INDUSTRIES), 'data.industries')
            ->assertJsonCount(36, 'data.india_states')
            ->assertJsonFragment(['value' => 'full_time', 'label' => 'Full-time']);

        $this->assertCount(249, $response->json('data.countries'));
        $this->assertContains('IN', $response->json('data.countries'));
    }

    public function test_reference_data_is_never_publicly_cacheable(): void
    {
        // SPA requests start a session, so the response carries Set-Cookie.
        // A "public" response could be stored by a shared cache and replayed
        // — cookie included — to other visitors.
        $response = $this->withHeaders(['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/'])
            ->getJson('/api/v1/reference-data')
            ->assertOk();

        $this->assertStringNotContainsString('public', (string) $response->headers->get('Cache-Control'));
    }

    public function test_skill_search_suggests_most_used_matches_first(): void
    {
        $this->seed(SkillSeeder::class);
        $popular = Skill::where('slug', 'postgresql')->firstOrFail();
        JobListing::factory()->count(2)->create()->each(fn ($job) => $job->skills()->attach($popular));

        $this->getJson('/api/v1/skills?q=p')
            ->assertOk()
            ->assertJsonPath('data.0', 'PostgreSQL');

        $this->getJson('/api/v1/skills?q=reactjs')->assertJsonPath('data.0', 'React'); // alias match
        $this->getJson('/api/v1/skills?q=')->assertExactJson(['data' => []]);
    }
}
