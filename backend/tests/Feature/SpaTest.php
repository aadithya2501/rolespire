<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Company;
use App\Models\JobListing;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class SpaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'spa.index_path' => base_path('tests/fixtures/spa-index.html'),
            'app.url' => 'https://rolespire.test',
            'app.name' => 'Rolespire',
        ]);
    }

    /** @return array<string, mixed> the JobPosting JSON-LD in the page, or [] */
    private function jsonLd(string $html): array
    {
        preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $match);

        return isset($match[1]) ? json_decode($match[1], true, flags: JSON_THROW_ON_ERROR) : [];
    }

    public function test_home_gets_default_tags_once(): void
    {
        $html = $this->get('/')->assertOk()->getContent();

        $this->assertSame(1, substr_count($html, '<title>'));
        $this->assertStringContainsString('<title>Rolespire · Jobs that fit your life</title>', $html);
        $this->assertStringNotContainsString('Build default', $html);
        $this->assertStringContainsString('<link rel="canonical" href="https://rolespire.test/" />', $html);
        $this->assertStringContainsString('/spa/assets/index-test.js', $html);
        $this->assertStringNotContainsString('noindex', $html);
    }

    public function test_job_pages_carry_their_own_preview_and_job_posting_data(): void
    {
        $job = JobListing::factory()->published()->for(Company::factory()->create(['name' => 'Kaveri Labs']))->create([
            'title' => 'React Developer',
            'location_city' => 'Bengaluru',
            'description_text' => 'Build the merchant dashboard.',
            'salary_currency' => 'INR',
            'salary_min' => 1_800_000,
            'salary_max' => 2_800_000,
        ]);

        $html = $this->get("/jobs/{$job->slug}")->assertOk()->getContent();

        $this->assertStringContainsString('<title>React Developer at Kaveri Labs, Bengaluru · Rolespire</title>', $html);
        // Pay first, then where, how and what kind of job (spec 6.7).
        $this->assertStringContainsString('<meta property="og:description" content="₹18–28 LPA · Bengaluru · Hybrid · Full-time. Build the merchant dashboard." />', $html);

        // A picture drawn for this job, versioned so chat apps fetch it again after the job changes.
        $this->assertMatchesRegularExpression('#<meta property="og:image" content="https://rolespire.test/jobs/'.$job->slug.'/share.png\?v=[0-9a-f]{8}" />#', $html);
        $this->assertStringContainsString('<meta property="og:image:width" content="1200" />', $html);
        $this->assertStringContainsString('<meta property="og:image:height" content="630" />', $html);
        $this->assertStringContainsString('<meta property="og:image:alt" content="React Developer at Kaveri Labs: ₹18–28 LPA" />', $html);
        $this->assertStringContainsString('<meta name="twitter:card" content="summary_large_image" />', $html);
        $this->assertStringContainsString("href=\"https://rolespire.test/jobs/{$job->slug}\"", $html);

        $schema = $this->jsonLd($html);
        $this->assertSame('JobPosting', $schema['@type']);
        $this->assertSame('Kaveri Labs', $schema['hiringOrganization']['name']);
        $this->assertSame('FULL_TIME', $schema['employmentType']);
        $this->assertSame(['@type' => 'QuantitativeValue', 'minValue' => 1_800_000, 'maxValue' => 2_800_000, 'unitText' => 'YEAR'], $schema['baseSalary']['value']);
    }

    public function test_hidden_pay_is_left_out_of_the_link_preview(): void
    {
        $job = JobListing::factory()->published()->for(Company::factory()->create(['name' => 'Kaveri Labs']))->create([
            'title' => 'React Developer',
            'location_city' => 'Pune',
            'description_text' => 'Build the merchant dashboard.',
            'salary_visible' => false,
        ]);

        $html = $this->get("/jobs/{$job->slug}")->assertOk()->getContent();

        $this->assertStringContainsString('<meta property="og:description" content="Pune · Hybrid · Full-time. Build the merchant dashboard." />', $html);
        $this->assertStringContainsString('<meta property="og:image:alt" content="React Developer at Kaveri Labs" />', $html);
    }

    public function test_hidden_salary_is_left_out_of_job_posting_data(): void
    {
        $job = JobListing::factory()->published()->create(['salary_visible' => false]);

        $this->assertArrayNotHasKey('baseSalary', $this->jsonLd($this->get("/jobs/{$job->slug}")->getContent()));
    }

    public function test_job_text_cannot_break_out_of_the_page_head(): void
    {
        $job = JobListing::factory()->published()->create([
            'title' => '</title><script>alert(1)</script>',
            'description_html' => '<p></script><script>alert(2)</script></p>',
        ]);

        $html = $this->get("/jobs/{$job->slug}")->getContent();

        $this->assertStringNotContainsString('<script>alert', $html);
        $this->assertSame('JobPosting', $this->jsonLd($html)['@type']);
    }

    public function test_dollar_signs_and_backslashes_in_job_text_survive_intact(): void
    {
        // preg_replace() treats "$1" and "\" in a replacement as backreferences.
        $job = JobListing::factory()->published()->create([
            'title' => 'Earn $100k $1 \\0 role',
            'description_text' => 'Pay is $50/hour.',
            'description_html' => '<p>Path C:\\jobs \\", \\"injected\\": \\"x</p>',
        ]);

        $html = $this->get("/jobs/{$job->slug}")->assertOk()->getContent();

        $this->assertStringContainsString('<title>Earn $100k $1 \\0 role at ', $html);
        // The description now leads with the pay summary; the job's own text follows intact.
        $this->assertStringContainsString('. Pay is $50/hour." />', $html);
        $schema = $this->jsonLd($html);
        $this->assertSame('<p>Path C:\\jobs \\", \\"injected\\": \\"x</p>', $schema['description']);
        $this->assertArrayNotHasKey('injected', $schema);
    }

    public function test_deeper_paths_under_jobs_and_companies_are_404(): void
    {
        $this->get('/jobs/a/b')->assertNotFound();
        $this->get('/jobs/Foo_Bar')->assertNotFound();
        $this->get('/companies/x/y')->assertNotFound();
    }

    public function test_page_views_do_not_create_sessions(): void
    {
        // Crawlers and link-preview bots send no cookies; each hit must not
        // insert a session row.
        $job = JobListing::factory()->published()->create();

        foreach (['/', "/jobs/{$job->slug}", '/jobs?q=react', '/robots.txt', '/sitemap.xml'] as $path) {
            $this->get($path)->assertCookieMissing(config('session.cookie'));
        }
    }

    public function test_job_pages_start_fetching_their_job_with_the_page(): void
    {
        $job = JobListing::factory()->published()->create();

        // The app asks for this exact URL with cookies; the browser fetches it alongside the scripts.
        $this->get("/jobs/{$job->slug}")->assertOk()->assertSee(
            '<link rel="preload" as="fetch" crossorigin="use-credentials" href="/api/v1/jobs/'.$job->slug.'">',
            false,
        );
        $this->assertStringNotContainsString('as="fetch"', (string) $this->get('/jobs/no-such-job')->getContent());
        $this->assertStringNotContainsString('as="fetch"', (string) $this->get('/jobs')->getContent());
    }

    public function test_closed_jobs_are_viewable_but_not_indexed(): void
    {
        $job = JobListing::factory()->closed()->create();

        $html = $this->get("/jobs/{$job->slug}")->assertOk()->getContent();

        $this->assertStringContainsString('<meta name="robots" content="noindex" />', $html);
        $this->assertSame([], $this->jsonLd($html));
    }

    public function test_unknown_pages_get_a_real_404(): void
    {
        $draft = JobListing::factory()->create();

        $this->get("/jobs/{$draft->slug}")->assertNotFound()->assertSee('noindex', false);
        $this->get('/jobs/does-not-exist')->assertNotFound();
        $this->get('/companies/does-not-exist')->assertNotFound();
        // Still the app shell (its root holds the first-load preloader).
        $this->get('/no-such-page')->assertNotFound()->assertSee('<div id="root">', false);
    }

    public function test_private_areas_are_noindex_and_app_routes_resolve(): void
    {
        $this->get('/employer/jobs/7/edit')->assertOk()->assertSee('noindex', false);
        $this->get('/login')->assertOk()->assertSee('noindex', false);
        $this->get('/jobs?q=react')->assertOk()->assertDontSee('noindex', false);
        $this->get('/employers')->assertOk()->assertDontSee('noindex', false);
    }

    public function test_api_and_sanctum_routes_are_not_swallowed_by_the_app_shell(): void
    {
        $this->getJson('/api/v1/health')->assertOk()->assertJsonPath('status', 'ok');
        $this->getJson('/api/v1/nope')->assertNotFound()->assertJsonStructure(['message']);
        $this->get('/sanctum/csrf-cookie')->assertNoContent();
    }

    public function test_pages_preload_the_two_first_paint_fonts(): void
    {
        config(['spa.manifest_path' => base_path('tests/fixtures/spa-manifest.json')]);
        $html = (string) $this->get('/jobs')->assertOk()->getContent();

        // Only the Latin Anek variable font and Mukta 400, as woff2; not the .woff copy,
        // the extended-Latin subset or the other weights (they load when used).
        $this->assertSame(2, substr_count($html, 'rel="preload"'));
        $this->assertStringContainsString('<link rel="preload" as="font" type="font/woff2" crossorigin href="/spa/assets/anek-latin-latin-wght-normal-DZcssQ26.woff2">', $html);
        $this->assertStringContainsString('<link rel="preload" as="font" type="font/woff2" crossorigin href="/spa/assets/mukta-latin-400-normal-DXND9OdD.woff2">', $html);
        $this->assertLessThan(strpos($html, '</head>'), strpos($html, 'rel="preload"'));

        // A build without a manifest (or the dev server) simply has no preloads.
        config(['spa.manifest_path' => base_path('tests/fixtures/does-not-exist.json')]);
        $this->assertStringNotContainsString('rel="preload"', (string) $this->get('/jobs')->assertOk()->getContent());
    }

    public function test_the_service_worker_is_served_from_the_site_root(): void
    {
        config(['spa.service_worker_path' => base_path('tests/fixtures/sw.js')]);

        // From the root, so it may look after the whole site; never cached, so updates arrive.
        $response = $this->get('/sw.js')->assertOk();
        $this->assertStringStartsWith('text/javascript', (string) $response->headers->get('Content-Type'));
        $this->assertStringContainsString('no-cache', (string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('Fixture: stands in for the built service worker.', (string) $response->getContent());
        $this->assertEmpty($response->headers->getCookies());
        // A worker obeys the policy sent with its own script: it must be able to reach the site.
        $this->assertSame("default-src 'self'", $response->headers->get('Content-Security-Policy'));

        config(['spa.service_worker_path' => base_path('tests/fixtures/does-not-exist.js')]);
        $this->get('/sw.js')->assertNotFound();
    }

    public function test_missing_build_explains_itself(): void
    {
        config(['spa.index_path' => base_path('tests/fixtures/does-not-exist.html')]);

        $this->get('/')->assertStatus(503)->assertSee('npm run build');
    }

    public function test_robots_txt_hides_private_areas_only(): void
    {
        $robots = $this->get('/robots.txt')->assertOk()->getContent();
        $rules = collect(explode("\n", $robots))
            ->filter(fn ($line) => str_starts_with($line, 'Disallow:'))
            ->map(fn ($line) => trim(substr($line, strlen('Disallow:'))));

        // RFC 9309: prefix match; a trailing "$" anchors the end.
        $blocked = fn (string $path) => $rules->contains(
            fn ($rule) => str_ends_with($rule, '$') ? $path === substr($rule, 0, -1) : str_starts_with($path, $rule),
        );

        foreach (['/employer', '/employer/jobs', '/seeker', '/login', '/register', '/reset-password', '/api/v1/jobs'] as $path) {
            $this->assertTrue($blocked($path), "{$path} should be blocked");
        }
        foreach (['/', '/jobs', '/jobs/react-dev-abc123', '/companies/kaveri', '/employers'] as $path) {
            $this->assertFalse($blocked($path), "{$path} should be indexable");
        }
        $this->assertStringContainsString('Sitemap: https://rolespire.test/sitemap.xml', $robots);
    }

    public function test_sitemap_lists_open_jobs_and_their_companies(): void
    {
        $open = JobListing::factory()->published()->create();
        $draft = JobListing::factory()->create();
        $closed = JobListing::factory()->closed()->create();

        $xml = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8')->getContent();
        $urls = [];
        foreach (simplexml_load_string($xml)->url as $url) {
            $urls[] = (string) $url->loc;
        }

        $this->assertContains("https://rolespire.test/jobs/{$open->slug}", $urls);
        $this->assertContains("https://rolespire.test/companies/{$open->company->slug}", $urls);
        $this->assertNotContains("https://rolespire.test/jobs/{$draft->slug}", $urls);
        $this->assertNotContains("https://rolespire.test/jobs/{$closed->slug}", $urls);
        $this->assertContains('https://rolespire.test/employers', $urls);
    }

    public function test_the_employers_page_has_its_own_title_and_is_indexed(): void
    {
        $html = $this->get('/employers')->assertOk()->getContent();

        $this->assertStringContainsString('<title>Hire in India and beyond · Rolespire</title>', $html);
        $this->assertStringContainsString('Post jobs with salaries in rupees or any currency', $html);
        $this->assertStringNotContainsString('noindex', $html);
    }
}
