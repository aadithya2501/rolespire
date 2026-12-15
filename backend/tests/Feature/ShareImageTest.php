<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Company;
use App\Models\JobListing;
use App\Support\ShareImage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** The picture chat apps show for a shared job link (spec 6.7). */
final class ShareImageTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = sys_get_temp_dir().'/rolespire-share-test-'.bin2hex(random_bytes(4));
        config(['spa.share_image_path' => $this->dir, 'app.url' => 'https://rolespire.test']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    private function job(array $attributes = []): JobListing
    {
        return JobListing::factory()->published()->for(Company::factory()->create(['name' => 'Kaveri Labs']))->create([
            'title' => 'Frontend Engineer',
            'salary_min' => 1_800_000,
            'salary_max' => 2_400_000,
            ...$attributes,
        ]);
    }

    public function test_a_job_gets_a_1200_by_630_picture_that_caches_well(): void
    {
        $job = $this->job();

        $response = $this->get("/jobs/{$job->slug}/share.png")->assertOk()->assertHeader('Content-Type', 'image/png');

        $size = getimagesize($response->baseResponse->getFile()->getPathname());
        $this->assertSame([1200, 630], [$size[0], $size[1]]);
        $this->assertStringContainsString('public', (string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('max-age=', (string) $response->headers->get('Cache-Control'));
        // Link-preview crawlers have no cookies: no session row per hit.
        $this->assertEmpty($response->headers->getCookies());
    }

    public function test_the_picture_is_drawn_once_and_redrawn_when_what_it_shows_changes(): void
    {
        $job = $this->job();
        $this->get("/jobs/{$job->slug}/share.png")->assertOk();
        $first = glob("{$this->dir}/job-{$job->id}-*.png");
        $this->assertCount(1, $first);

        $this->get("/jobs/{$job->slug}/share.png")->assertOk();
        $this->assertSame($first, glob("{$this->dir}/job-{$job->id}-*.png"));

        $job->update(['title' => 'Senior Frontend Engineer']);
        $this->get("/jobs/{$job->slug}/share.png")->assertOk();
        $now = glob("{$this->dir}/job-{$job->id}-*.png");
        $this->assertCount(1, $now); // the old picture is gone
        $this->assertNotSame($first, $now);
        $this->assertStringContainsString(ShareImage::version($job->fresh()), $now[0]);
    }

    public function test_hidden_pay_long_titles_and_accented_names_still_draw(): void
    {
        foreach ([
            ['salary_visible' => false],
            ['title' => str_repeat('Principal Platform Reliability Engineer ', 4)],
            ['title' => 'Café Manager – Søren’s Bistro', 'location_city' => 'Zürich'],
        ] as $attributes) {
            $job = $this->job($attributes);
            $this->get("/jobs/{$job->slug}/share.png")->assertOk()->assertHeader('Content-Type', 'image/png');
        }
    }

    public function test_text_the_picture_cannot_draw_properly_gets_no_picture(): void
    {
        // GD has no text shaping: Indian and Arabic scripts would come out malformed or as boxes.
        foreach ([
            ['title' => 'वरिष्ठ डेटा विश्लेषक'],
            ['location_city' => 'पुणे'],
            ['title' => 'محاسب أول'],
            ['title' => 'データアナリスト'],
        ] as $attributes) {
            $job = $this->job($attributes);

            $this->get("/jobs/{$job->slug}/share.png")->assertNotFound();
            $html = (string) $this->get("/jobs/{$job->slug}")->assertOk()->getContent();
            $this->assertStringNotContainsString('/share.png', $html);
            $this->assertStringContainsString('<meta name="twitter:card" content="summary" />', $html);
        }
    }

    public function test_only_public_jobs_have_a_picture(): void
    {
        $draft = $this->job(['status' => 'draft', 'published_at' => null]);

        $this->get('/jobs/no-such-job/share.png')->assertNotFound();
        $this->get("/jobs/{$draft->slug}/share.png")->assertNotFound();
        $this->assertDirectoryDoesNotExist($this->dir);
    }
}
