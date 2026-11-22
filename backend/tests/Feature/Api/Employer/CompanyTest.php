<?php

declare(strict_types=1);

namespace Tests\Feature\Api\Employer;

use App\Models\Company;
use App\Models\Industry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class CompanyTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Kaveri Labs',
            'industry_id' => Industry::factory()->create()->id,
            'size_range' => '51-200',
            'website' => 'kaveri-labs.example',
            'description' => 'Payments software for small businesses.',
            'headquarters_city' => 'Bengaluru',
            'headquarters_state' => 'Karnataka',
            'headquarters_country' => 'in',
        ], $overrides);
    }

    public function test_company_is_null_until_set_up(): void
    {
        $this->actingAs(User::factory()->employer()->create());

        $this->getJson('/api/v1/employer/company')->assertOk()->assertExactJson(['data' => null]);
    }

    public function test_employer_creates_then_updates_their_company(): void
    {
        $employer = User::factory()->employer()->create();
        $this->actingAs($employer);

        $created = $this->putJson('/api/v1/employer/company', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.name', 'Kaveri Labs')
            ->assertJsonPath('data.website', 'https://kaveri-labs.example')
            ->assertJsonPath('data.headquarters_country', 'IN');

        $slug = $created->json('data.slug');

        $this->putJson('/api/v1/employer/company', $this->payload(['name' => 'Kaveri Labs Pvt Ltd']))
            ->assertOk()
            ->assertJsonPath('data.name', 'Kaveri Labs Pvt Ltd')
            ->assertJsonPath('data.slug', $slug); // slug never changes

        $this->assertSame(1, Company::where('user_id', $employer->id)->count());
    }

    public function test_company_validation(): void
    {
        $this->actingAs(User::factory()->employer()->create());

        $this->putJson('/api/v1/employer/company', $this->payload([
            'name' => '',
            'industry_id' => 999,
            'size_range' => 'huge',
            'headquarters_country' => 'XX',
        ]))->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'industry_id', 'size_range', 'headquarters_country']);
    }

    public function test_indian_state_must_be_from_the_list(): void
    {
        $this->actingAs(User::factory()->employer()->create());

        $this->putJson('/api/v1/employer/company', $this->payload(['headquarters_state' => 'Atlantis']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('headquarters_state');

        // Outside India, the state is free text.
        $this->putJson('/api/v1/employer/company', $this->payload([
            'headquarters_country' => 'US',
            'headquarters_state' => 'California',
        ]))->assertCreated();
    }

    public function test_seekers_cannot_access_company_endpoints(): void
    {
        $this->actingAs(User::factory()->seeker()->create());

        $this->getJson('/api/v1/employer/company')->assertForbidden();
        $this->putJson('/api/v1/employer/company', $this->payload())->assertForbidden();
    }

    public function test_logo_upload_replaces_the_previous_file(): void
    {
        Storage::fake('public');
        $company = Company::factory()->create();
        $this->actingAs($company->owner);

        $first = $this->post('/api/v1/employer/company/logo', [
            'logo' => UploadedFile::fake()->image('logo.png', 200, 200),
        ], ['Accept' => 'application/json'])->assertOk();

        $firstPath = $company->fresh()->logo_path;
        Storage::disk('public')->assertExists($firstPath);
        $this->assertStringContainsString('/storage/logos/', $first->json('data.logo_url'));

        $this->post('/api/v1/employer/company/logo', [
            'logo' => UploadedFile::fake()->image('new.jpg', 300, 300),
        ], ['Accept' => 'application/json'])->assertOk();

        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($company->fresh()->logo_path);
    }

    public function test_logo_must_be_a_raster_image_of_sensible_size(): void
    {
        Storage::fake('public');
        $company = Company::factory()->create();
        $this->actingAs($company->owner);

        $svg = UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        $this->post('/api/v1/employer/company/logo', ['logo' => $svg], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('logo');

        $tiny = UploadedFile::fake()->image('tiny.png', 10, 10);
        $this->post('/api/v1/employer/company/logo', ['logo' => $tiny], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('logo');

        $huge = UploadedFile::fake()->image('huge.png', 500, 500)->size(3000);
        $this->post('/api/v1/employer/company/logo', ['logo' => $huge], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('logo');
    }

    public function test_logo_can_be_removed(): void
    {
        Storage::fake('public');
        $company = Company::factory()->create(['logo_path' => 'logos/old.png']);
        Storage::disk('public')->put('logos/old.png', 'x');
        $this->actingAs($company->owner);

        $this->deleteJson('/api/v1/employer/company/logo')->assertOk()->assertJsonPath('data.logo_url', null);
        Storage::disk('public')->assertMissing('logos/old.png');
    }

    public function test_logo_upload_requires_a_company(): void
    {
        Storage::fake('public');
        $this->actingAs(User::factory()->employer()->create());

        $this->post('/api/v1/employer/company/logo', [
            'logo' => UploadedFile::fake()->image('logo.png', 200, 200),
        ], ['Accept' => 'application/json'])->assertStatus(409);
    }
}
