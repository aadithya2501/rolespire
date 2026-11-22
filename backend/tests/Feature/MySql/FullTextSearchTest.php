<?php

declare(strict_types=1);

namespace Tests\Feature\MySql;

use App\Models\Company;
use App\Models\JobListing;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\Group;
use Tests\TestCase;
use Throwable;

/**
 * Keyword search on the real engine: MySQL FULLTEXT behaves differently from
 * the LIKE fallback used by the fast SQLite suite. Runs against the
 * `job_portal_test` database and is skipped when MySQL isn't reachable.
 */
#[Group('mysql')]
final class FullTextSearchTest extends TestCase
{
    // Not RefreshDatabase: it migrates once per run, and by now that has
    // happened on SQLite, so the MySQL tables would never be created.
    use DatabaseMigrations;

    public function createApplication(): Application
    {
        $app = parent::createApplication();
        $app['config']->set('database.default', 'mysql_testing');

        return $app;
    }

    protected function setUp(): void
    {
        try {
            parent::setUp();
            DB::connection()->getPdo();
        } catch (Throwable $e) {
            $this->markTestSkipped('MySQL test database unavailable: '.$e->getMessage());
        }
    }

    public function test_fulltext_matches_words_and_ranks_title_hits_higher(): void
    {
        $company = Company::factory()->create(['name' => 'Kaveri Labs']);
        JobListing::factory()->for($company)->published()->create([
            'title' => 'Office Manager',
            'description_text' => 'You will coordinate the team that maintains our Laravel billing system.',
            'published_at' => now(),
        ]);
        JobListing::factory()->for($company)->published()->create([
            'title' => 'Laravel Developer',
            'description_text' => 'Build Laravel APIs for lending products, using Laravel queues and Laravel Horizon.',
            'published_at' => now()->subDays(3),
        ]);
        JobListing::factory()->for($company)->published()->create([
            'title' => 'Accountant',
            'description_text' => 'Prepare GST returns and monthly reports.',
        ]);

        $titles = collect($this->getJson('/api/v1/jobs?q=laravel')->assertOk()->json('data'))->pluck('title')->all();

        // Relevance beats recency: the older job mentions Laravel far more.
        $this->assertSame(['Laravel Developer', 'Office Manager'], $titles);
        $this->assertSame('mysql', DB::getDriverName());
    }

    public function test_short_keywords_fall_back_to_partial_matching(): void
    {
        JobListing::factory()->published()->create(['title' => 'Go Engineer']);

        // InnoDB FULLTEXT ignores words under 3 characters; "Go" still matches.
        $this->getJson('/api/v1/jobs?q=go')->assertOk()->assertJsonPath('data.0.title', 'Go Engineer');
    }
}
