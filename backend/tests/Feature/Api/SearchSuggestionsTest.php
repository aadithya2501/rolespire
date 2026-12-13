<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Models\Company;
use App\Models\JobListing;
use App\Models\Skill;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Suggestions while typing in the job search boxes (phase 9 design §3). */
final class SearchSuggestionsTest extends TestCase
{
    use RefreshDatabase;

    /** @return list<array{kind: string, label: string}> */
    private function suggest(string $q, string $field = 'what'): array
    {
        return $this->getJson('/api/v1/search-suggestions?'.http_build_query(['q' => $q, 'field' => $field]))
            ->assertOk()
            ->json('data');
    }

    public function test_what_suggests_titles_skills_and_companies_from_open_jobs_only(): void
    {
        $hiring = Company::factory()->create(['name' => 'Reactive Labs']);
        JobListing::factory()->count(2)->for($hiring)->published()->create(['title' => 'React Developer']);
        JobListing::factory()->for($hiring)->published()->create(['title' => 'React Native Engineer']);
        JobListing::factory()->for($hiring)->closed()->create(['title' => 'React Lead']);
        JobListing::factory()->for($hiring)->create(['title' => 'React Architect']); // a draft
        Company::factory()->create(['name' => 'Reach Media']); // no open jobs
        Skill::factory()->create(['name' => 'React', 'slug' => 'react', 'is_curated' => true]);

        $this->assertSame([
            ['kind' => 'title', 'label' => 'React Developer'], // most open jobs first
            ['kind' => 'title', 'label' => 'React Native Engineer'],
            ['kind' => 'skill', 'label' => 'React'],
            ['kind' => 'company', 'label' => 'Reactive Labs'],
        ], $this->suggest('rea'));
    }

    public function test_where_suggests_cities_with_open_jobs_and_remote(): void
    {
        $company = Company::factory()->create();
        JobListing::factory()->count(2)->for($company)->published()->create(['location_city' => 'Bengaluru']);
        JobListing::factory()->for($company)->published()->create(['location_city' => 'Belagavi']);
        JobListing::factory()->for($company)->closed()->create(['location_city' => 'Bellary']);

        $this->assertSame([['kind' => 'place', 'label' => 'Bengaluru'], ['kind' => 'place', 'label' => 'Belagavi']], $this->suggest('be', 'where'));
        $this->assertSame([['kind' => 'place', 'label' => 'Remote']], $this->suggest('rem', 'where'));
    }

    public function test_short_or_odd_input_suggests_nothing(): void
    {
        JobListing::factory()->for(Company::factory())->published()->create(['title' => 'Data Analyst']);

        $this->assertSame([], $this->suggest('d'));
        $this->assertSame([], $this->suggest('%%')); // LIKE wildcards are text, not "anything"
        $this->assertSame([], $this->suggest('__'));
        $this->getJson('/api/v1/search-suggestions?q=data&field=nope')->assertUnprocessable();
        $this->getJson('/api/v1/search-suggestions?q='.str_repeat('a', 61))->assertUnprocessable();
    }
}
