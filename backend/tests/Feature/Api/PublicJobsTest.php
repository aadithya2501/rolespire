<?php

declare(strict_types=1);

namespace Tests\Feature\Api;

use App\Enums\JobStatus;
use App\Models\Company;
use App\Models\Industry;
use App\Models\JobListing;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class PublicJobsTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;

    protected function setUp(): void
    {
        parent::setUp();
        $this->company = Company::factory()->create(['name' => 'Kaveri Labs']);
    }

    private function job(array $attributes = [], string $state = 'published'): JobListing
    {
        $factory = JobListing::factory()->for($this->company);
        $factory = match ($state) {
            'published' => $factory->published(),
            'closed' => $factory->closed(),
            'archived' => $factory->archived(),
            default => $factory,
        };

        return $factory->create($attributes);
    }

    /** @return list<string> titles in the order returned */
    private function search(array $query = []): array
    {
        return collect($this->getJson('/api/v1/jobs?'.http_build_query($query))->assertOk()->json('data'))
            ->pluck('title')->all();
    }

    // --- what is public ------------------------------------------------------

    public function test_only_open_jobs_are_listed(): void
    {
        $this->job(['title' => 'Open role']);
        $this->job(['title' => 'Draft role'], 'draft');
        $this->job(['title' => 'Closed role'], 'closed');
        $this->job(['title' => 'Archived role'], 'archived');
        $this->job(['title' => 'Expired but not yet closed', 'expires_at' => now()->subMinute()]);
        JobListing::factory()->published()->for(Company::factory()->create(['deleted_at' => now()]))->create(['title' => 'Deleted company role']);

        $this->assertSame(['Open role'], $this->search());
    }

    public function test_public_jobs_never_expose_a_hidden_salary_or_employer_fields(): void
    {
        $this->job(['title' => 'Hidden pay', 'salary_visible' => false]);

        $job = $this->getJson('/api/v1/jobs')->assertOk()->json('data.0');

        $this->assertNull($job['salary']);
        $this->assertSame('Kaveri Labs', $job['company']['name']);
        foreach (['salary_min', 'salary_min_annual', 'posted_by', 'company_id', 'allowed_transitions', 'status', 'description'] as $field) {
            $this->assertArrayNotHasKey($field, $job);
        }
        $this->assertArrayHasKey('excerpt', $job);
    }

    // --- filters -------------------------------------------------------------

    public function test_keywords_match_title_description_and_company_name(): void
    {
        $this->job(['title' => 'React Developer']);
        $this->job(['title' => 'Analyst', 'description_text' => 'You will write React dashboards']);
        $this->job(['title' => 'Accountant']);

        $this->assertEqualsCanonicalizing(['React Developer', 'Analyst'], $this->search(['q' => 'react']));
        $this->assertCount(3, $this->search(['q' => 'kaveri']));
    }

    public function test_location_filters(): void
    {
        $this->job(['title' => 'Bengaluru', 'location_city' => 'Bengaluru', 'location_state' => 'Karnataka', 'work_mode' => 'hybrid']);
        $this->job(['title' => 'Pune', 'location_city' => 'Pune', 'location_state' => 'Maharashtra', 'work_mode' => 'onsite']);
        $this->job(['title' => 'Remote', 'location_city' => null, 'work_mode' => 'remote']);
        $this->job(['title' => 'Dubai', 'location_city' => 'Dubai', 'location_state' => null, 'location_country' => 'AE']);

        $this->assertSame(['Bengaluru'], $this->search(['location' => 'bengal']));
        $this->assertSame(['Pune'], $this->search(['location' => 'Maharashtra']));
        $this->assertSame(['Remote'], $this->search(['location' => 'Remote']));
        $this->assertSame(['Dubai'], $this->search(['country' => 'ae']));
    }

    public function test_type_mode_level_and_industry_filters(): void
    {
        $health = Industry::factory()->create(['slug' => 'healthcare']);
        $this->job(['title' => 'Intern', 'employment_type' => 'internship', 'experience_level' => 'entry']);
        $this->job(['title' => 'Nurse lead', 'industry_id' => $health->id, 'experience_level' => 'lead', 'work_mode' => 'onsite']);
        $this->job(['title' => 'Remote senior', 'work_mode' => 'remote', 'experience_level' => 'senior']);

        $this->assertSame(['Intern'], $this->search(['employment_type' => ['internship']]));
        $this->assertEqualsCanonicalizing(['Nurse lead', 'Remote senior'], $this->search(['work_mode' => ['onsite', 'remote']]));
        $this->assertSame(['Remote senior'], $this->search(['experience_level' => ['senior']]));
        $this->assertSame(['Nurse lead'], $this->search(['industry' => ['healthcare']]));
    }

    public function test_salary_filter_matches_overlapping_yearly_ranges_in_one_currency(): void
    {
        $this->job(['title' => '6-12 LPA', 'salary_min_annual' => 600_000, 'salary_max_annual' => 1_200_000]);
        $this->job(['title' => '20-30 LPA', 'salary_min_annual' => 2_000_000, 'salary_max_annual' => 3_000_000]);
        $this->job(['title' => 'Monthly 50k', 'salary_period' => 'month', 'salary_min' => 50_000, 'salary_max' => null, 'salary_min_annual' => 600_000, 'salary_max_annual' => null]);
        $this->job(['title' => 'Hidden 10 LPA', 'salary_visible' => false, 'salary_min_annual' => 1_000_000, 'salary_max_annual' => 1_000_000]);
        $this->job(['title' => 'No salary', 'salary_min' => null, 'salary_max' => null, 'salary_min_annual' => null, 'salary_max_annual' => null]);
        $this->job(['title' => 'USD role', 'salary_currency' => 'USD', 'salary_min_annual' => 1_000_000, 'salary_max_annual' => 1_500_000]);

        // 10-15 LPA overlaps 6-12 only. Hidden, missing and other-currency salaries never match.
        $this->assertSame(['6-12 LPA'], $this->search(['salary_min' => 1_000_000, 'salary_max' => 1_500_000]));
        // "At least 5 LPA" — monthly 50k = 6 LPA a year.
        $this->assertEqualsCanonicalizing(['6-12 LPA', '20-30 LPA', 'Monthly 50k'], $this->search(['salary_min' => 500_000]));
        $this->assertSame(['USD role'], $this->search(['currency' => 'usd', 'salary_min' => 1]));
    }

    public function test_pay_shown_only_lists_jobs_that_show_their_pay(): void
    {
        $this->job(['title' => 'Shows pay']);
        $this->job(['title' => 'Hides pay', 'salary_visible' => false]);
        $this->job(['title' => 'No amounts', 'salary_min' => null, 'salary_max' => null, 'salary_min_annual' => null, 'salary_max_annual' => null]);

        $this->assertSame(['Shows pay'], $this->search(['pay_shown' => 1]));
        $this->assertCount(3, $this->search(['pay_shown' => 0]));
        $this->getJson('/api/v1/jobs?pay_shown=maybe')->assertUnprocessable()->assertJsonValidationErrors('pay_shown');
    }

    public function test_search_can_ask_for_a_smaller_page_to_read_a_total(): void
    {
        JobListing::factory()->count(3)->for($this->company)->published()->create();

        $this->getJson('/api/v1/jobs?per_page=1')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 3);
        // Pages can only shrink: the default (20) is also the most.
        $this->getJson('/api/v1/jobs?per_page=21')->assertUnprocessable()->assertJsonValidationErrors('per_page');
    }

    public function test_sorting(): void
    {
        $this->job(['title' => 'Old, well paid', 'published_at' => now()->subDays(5), 'salary_max_annual' => 5_000_000]);
        $this->job(['title' => 'New, modest', 'published_at' => now()->subDay(), 'salary_max_annual' => 800_000]);
        $this->job(['title' => 'Hidden, huge', 'published_at' => now()->subDays(2), 'salary_visible' => false, 'salary_max_annual' => 9_000_000]);

        $this->assertSame(['New, modest', 'Hidden, huge', 'Old, well paid'], $this->search(['sort' => 'newest']));
        // Hidden salaries sort last, so their position reveals nothing.
        $this->assertSame(['Old, well paid', 'New, modest', 'Hidden, huge'], $this->search(['sort' => 'salary']));
    }

    public function test_salary_sort_puts_the_chosen_currency_first(): void
    {
        $this->job(['title' => 'USD 150k', 'salary_currency' => 'USD', 'salary_max_annual' => 150_000]);
        $this->job(['title' => 'INR 5 LPA', 'salary_currency' => 'INR', 'salary_max_annual' => 500_000]);
        $this->job(['title' => 'INR 30 LPA', 'salary_currency' => 'INR', 'salary_max_annual' => 3_000_000]);

        // Raw numbers across currencies are meaningless (500,000 INR < 150,000 USD).
        $this->assertSame(['INR 30 LPA', 'INR 5 LPA', 'USD 150k'], $this->search(['sort' => 'salary']));
        $this->assertSame(['USD 150k', 'INR 30 LPA', 'INR 5 LPA'], $this->search(['sort' => 'salary', 'currency' => 'USD']));
    }

    public function test_symbol_and_short_word_searches_match_titles(): void
    {
        $this->job(['title' => 'C++ Developer']);
        $this->job(['title' => 'UI/UX Designer']);
        $this->job(['title' => 'Accountant']);

        $this->assertSame(['C++ Developer'], $this->search(['q' => 'C++']));
        $this->assertSame(['UI/UX Designer'], $this->search(['q' => 'UI UX']));
        $this->assertSame(['UI/UX Designer'], $this->search(['q' => 'UI/UX']));
    }

    public function test_search_validation(): void
    {
        $this->getJson('/api/v1/jobs?'.http_build_query([
            'employment_type' => ['forever'],
            'country' => 'ZZ',
            'currency' => 'XYZ',
            'salary_min' => 500,
            'salary_max' => 100,
            'sort' => 'random',
        ]))->assertUnprocessable()->assertJsonValidationErrors([
            'employment_type.0', 'country', 'currency', 'salary_max', 'sort',
        ]);
    }

    public function test_results_are_paginated(): void
    {
        JobListing::factory()->count(25)->for($this->company)->published()->create();

        $this->getJson('/api/v1/jobs?page=2')
            ->assertOk()
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.total', 25)
            ->assertJsonPath('meta.last_page', 2);
    }

    // --- job page ------------------------------------------------------------

    public function test_job_page_shows_a_published_job_with_related_jobs(): void
    {
        $job = $this->job(['title' => 'React Developer', 'description_html' => '<p>Build things</p>']);
        $this->job(['title' => 'Sibling role']);
        $this->job(['title' => 'Draft sibling'], 'draft');

        $this->getJson("/api/v1/jobs/{$job->slug}")
            ->assertOk()
            ->assertJsonPath('data.title', 'React Developer')
            ->assertJsonPath('data.description', '<p>Build things</p>')
            ->assertJsonPath('data.is_open', true)
            ->assertJsonPath('more_from_company.0.title', 'Sibling role')
            ->assertJsonCount(1, 'more_from_company');
    }

    public function test_closed_jobs_stay_viewable_but_drafts_and_archived_do_not(): void
    {
        $closed = $this->job([], 'closed');
        $this->getJson("/api/v1/jobs/{$closed->slug}")->assertOk()->assertJsonPath('data.is_open', false);

        foreach (['draft', 'archived'] as $state) {
            $hidden = $this->job([], $state);
            $this->getJson("/api/v1/jobs/{$hidden->slug}")->assertNotFound();
        }
        $this->getJson('/api/v1/jobs/does-not-exist')->assertNotFound();
    }

    // --- company page ----------------------------------------------------------

    public function test_company_page_lists_only_open_jobs(): void
    {
        $this->job(['title' => 'Open role']);
        $this->job(['title' => 'Draft role'], 'draft');

        $this->getJson("/api/v1/companies/{$this->company->slug}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Kaveri Labs')
            ->assertJsonMissingPath('data.user_id')
            ->assertJsonCount(1, 'jobs')
            ->assertJsonPath('jobs.0.title', 'Open role');

        $this->getJson('/api/v1/companies/nope')->assertNotFound();
    }

    public function test_job_status_enum_matches_public_statuses(): void
    {
        // Guards findPublic(): only these two statuses may ever be public.
        $this->assertSame(['published', 'closed'], [JobStatus::Published->value, JobStatus::Closed->value]);
    }
}
