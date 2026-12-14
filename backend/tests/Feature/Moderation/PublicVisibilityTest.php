<?php

declare(strict_types=1);

namespace Tests\Feature\Moderation;

use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Resume;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * One visibility rule: a held or removed listing, or any listing of a suspended
 * employer, is out of sight everywhere the public can reach (spec §4).
 */
final class PublicVisibilityTest extends TestCase
{
    use RefreshDatabase;

    private const TITLE = 'Zephyrine Data Entry Operator';

    private Company $company;

    private JobListing $job;

    private JobListing $sibling;

    private User $seeker;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->company = Company::factory()->create(['name' => 'Quokkahire Solutions']);
        $this->job = JobListing::factory()->for($this->company)->published()->create(['title' => self::TITLE]);
        $this->sibling = JobListing::factory()->for($this->company)->published()->create(['title' => 'Back Office Executive']);
        $this->seeker = User::factory()->seeker()->create();
        $this->seeker->savedJobs()->attach($this->job->id);
    }

    /** @return array<string, array{string}> */
    public static function hiddenStates(): array
    {
        return ['held' => ['held'], 'removed' => ['removed'], 'suspended owner' => ['suspended owner']];
    }

    private function hide(string $state): void
    {
        match ($state) {
            'held' => $this->job->forceFill(['moderation' => 'held', 'moderated_at' => now()])->save(),
            'removed' => $this->job->forceFill(['moderation' => 'removed', 'moderated_at' => now(), 'moderation_reason' => 'Asks applicants to pay a fee.'])->save(),
            'suspended owner' => $this->company->owner->forceFill(['suspended_at' => now(), 'suspension_reason' => 'Posts fee-taking listings.'])->save(),
        };
    }

    #[DataProvider('hiddenStates')]
    public function test_a_hidden_listing_is_out_of_sight_everywhere_public(string $state): void
    {
        $this->hide($state);
        $slug = $this->job->slug;

        $this->getJson('/api/v1/jobs')->assertOk()->assertDontSee(self::TITLE);
        $this->getJson('/api/v1/jobs?q=Zephyrine')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/v1/jobs/{$slug}")->assertNotFound();
        $this->get("/jobs/{$slug}")->assertNotFound();
        $this->get("/jobs/{$slug}/share.png")->assertNotFound();
        $this->getJson('/api/v1/search-suggestions?q=Zephyr')->assertOk()->assertDontSee(self::TITLE);
        $this->get('/sitemap.xml')->assertOk()->assertDontSee($slug);

        if ($state === 'suspended owner') {
            $this->getJson("/api/v1/companies/{$this->company->slug}")->assertNotFound();
            $this->get("/companies/{$this->company->slug}")->assertNotFound();
            $this->getJson("/api/v1/jobs/{$this->sibling->slug}")->assertNotFound();
            $this->get('/sitemap.xml')->assertDontSee("companies/{$this->company->slug}");
        } else {
            $this->getJson("/api/v1/companies/{$this->company->slug}")->assertOk()->assertDontSee(self::TITLE);
            $this->getJson("/api/v1/jobs/{$this->sibling->slug}")->assertOk()->assertDontSee(self::TITLE);
        }

        $this->actingAs($this->seeker);
        $this->getJson('/api/v1/seeker/saved-jobs')->assertOk()
            ->assertJsonPath('data.0.job.id', $this->job->id)
            ->assertJsonPath('data.0.is_available', false)
            ->assertJsonMissingPath('data.0.job.slug');
        $this->putJson("/api/v1/seeker/saved-jobs/{$this->job->id}")->assertNotFound();
        $this->getJson('/api/v1/seeker/overview')->assertOk()->assertDontSee(self::TITLE);

        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();
        $status = $this->post("/api/v1/jobs/{$this->job->id}/apply", ['resume_id' => $resume->id], ['Accept' => 'application/json'])->status();
        $this->assertContains($status, [404, 422]);
        $this->assertSame(0, Application::query()->count());
    }

    public function test_a_normal_published_listing_is_still_visible_everywhere(): void
    {
        $slug = $this->job->slug;

        $this->getJson('/api/v1/jobs?q=Zephyrine')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/jobs/{$slug}")->assertOk()->assertJsonPath('data.is_open', true);
        $this->get("/jobs/{$slug}")->assertOk();
        $this->getJson('/api/v1/search-suggestions?q=Zephyr')->assertOk()->assertSee(self::TITLE);
        $this->get('/sitemap.xml')->assertOk()->assertSee($slug);
        $this->getJson("/api/v1/companies/{$this->company->slug}")->assertOk()->assertSee(self::TITLE);
        $this->get("/companies/{$this->company->slug}")->assertOk();

        $this->actingAs($this->seeker);
        $this->getJson('/api/v1/seeker/saved-jobs')->assertOk()->assertJsonPath('data.0.is_available', true);
        $this->getJson('/api/v1/seeker/overview')->assertOk()->assertSee(self::TITLE);

        $resume = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();
        $this->post("/api/v1/jobs/{$this->job->id}/apply", ['resume_id' => $resume->id], ['Accept' => 'application/json'])->assertCreated();
    }

    #[DataProvider('hiddenStates')]
    public function test_the_model_rule_matches_the_query_rule(string $state): void
    {
        $this->assertTrue($this->job->fresh()->isOpen());
        $this->assertTrue(JobListing::query()->open()->whereKey($this->job->id)->exists());

        $this->hide($state);
        $job = $this->job->fresh();

        $this->assertFalse($job->isOpen());
        $this->assertFalse($job->isViewable());
        $this->assertFalse(JobListing::query()->open()->whereKey($job->id)->exists());
        $this->assertFalse(JobListing::query()->viewable()->whereKey($job->id)->exists());
    }
}
