<?php

declare(strict_types=1);

namespace Tests\Feature\Privacy;

use App\Enums\ApplicationStatus;
use App\Models\Application;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\Resume;
use App\Models\SeekerProfile;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;
use ZipArchive;

/** "Download your data" (privacy spec §5.3): your own data, and nobody else's. */
final class DataExportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->travelTo(now()->setDate(2026, 12, 15)->setTime(9, 0));
    }

    /** @return array{json: array<string, mixed>, raw: string, files: array<string, string>} */
    private function unzip(TestResponse $response): array
    {
        $response->assertOk()
            ->assertHeader('Content-Type', 'application/zip')
            ->assertDownload('rolespire-data-2026-12-15.zip');

        $path = $response->baseResponse->getFile()->getPathname();
        $zip = new ZipArchive;
        $this->assertTrue($zip->open($path) === true);

        $files = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            $files[$name] = (string) $zip->getFromIndex($i);
        }
        $zip->close();
        @unlink($path);

        $this->assertArrayHasKey('data.json', $files);

        return ['json' => json_decode($files['data.json'], true, flags: JSON_THROW_ON_ERROR), 'raw' => $files['data.json'], 'files' => $files];
    }

    private function seekerWithEverything(): User
    {
        $seeker = User::factory()->seeker()->create(['name' => 'Asha Verma', 'email' => 'asha@example.com']);
        $profile = SeekerProfile::factory()->for($seeker)->create(['phone' => '+91 98450 12345', 'headline' => 'Frontend developer']);
        $profile->skills()->attach(Skill::factory()->create(['name' => 'React']));

        $resume = Resume::factory()->for($seeker, 'owner')->withFile()->create(['original_name' => 'Asha_CV.pdf', 'label' => 'Main CV']);

        $job = JobListing::factory()->for(Company::factory()->state(['name' => 'Kaveri Labs']))->published()->create(['title' => 'Senior React Developer']);
        $application = Application::factory()->for($job, 'jobListing')->for($seeker, 'applicant')->create([
            'cover_letter' => 'I build dashboards.',
            'employer_notes' => 'Strong on React; ask about salary.',
            'status' => ApplicationStatus::Interview,
        ]);
        DB::table('application_status_events')->insert([
            'application_id' => $application->id, 'from_status' => 'submitted', 'to_status' => 'interview',
            'note' => 'Panel on 12 Dec', 'created_at' => now(),
        ]);

        $saved = JobListing::factory()->for(Company::factory())->published()->create(['title' => 'Data Analyst']);
        $seeker->savedJobs()->attach($saved->id);

        $reported = JobListing::factory()->for(Company::factory())->published()->create(['title' => 'Data Entry Operator']);
        JobReport::factory()->for($reported, 'job')->for($seeker, 'reporter')->create(['note' => 'They asked for a fee.']);

        return $seeker;
    }

    public function test_a_job_seeker_downloads_their_data_and_resumes(): void
    {
        $seeker = $this->seekerWithEverything();

        $out = $this->unzip($this->actingAs($seeker)->get('/api/v1/account/data'));
        $json = $out['json'];

        $this->assertSame('asha@example.com', $json['account']['email']);
        $this->assertSame('seeker', $json['account']['role']);
        $this->assertSame('+91 98450 12345', $json['profile']['phone']);
        $this->assertSame(['React'], $json['profile']['skills']);
        $this->assertSame('Main CV', $json['resumes'][0]['label']);
        $this->assertSame('Senior React Developer', $json['applications'][0]['job_title']);
        $this->assertSame('Kaveri Labs', $json['applications'][0]['company_name']);
        $this->assertSame('I build dashboards.', $json['applications'][0]['cover_letter']);
        $this->assertSame('Panel on 12 Dec', $json['applications'][0]['history'][0]['note']);
        $this->assertSame('Data Analyst', $json['saved_jobs'][0]['job_title']);
        $this->assertSame('Data Entry Operator', $json['reports'][0]['job_title']);
        $this->assertSame('They asked for a fee.', $json['reports'][0]['note']);

        $this->assertSame("%PDF-1.4\n%test\n", $out['files']['resumes/Asha_CV.pdf']);
    }

    public function test_an_employer_gets_their_company_and_listings_but_no_applicants(): void
    {
        $owner = User::factory()->employer()->create();
        $company = Company::factory()->for($owner, 'owner')->create(['description' => 'We build tools for farmers.']);
        $job = JobListing::factory()->for($company)->published()->create(['title' => 'Field Engineer']);
        Application::factory()->for($job, 'jobListing')->for(User::factory()->seeker()->state(['name' => 'Ravi Applicant', 'email' => 'ravi@example.com']), 'applicant')
            ->create(['cover_letter' => 'Hire me please.']);
        $job->forceFill(['applications_count' => 1])->save();

        $json = $this->unzip($this->actingAs($owner)->get('/api/v1/account/data'));

        $this->assertSame('We build tools for farmers.', $json['json']['company']['description']);
        $this->assertSame('Field Engineer', $json['json']['listings'][0]['title']);
        $this->assertSame(1, $json['json']['listings'][0]['applications_count']);
        $this->assertStringNotContainsString('Ravi Applicant', $json['raw']);
        $this->assertStringNotContainsString('ravi@example.com', $json['raw']);
        $this->assertStringNotContainsString('Hire me please.', $json['raw']);
    }

    public function test_export_never_contains_other_people(): void
    {
        $seeker = $this->seekerWithEverything();
        // An application to a job whose company was deleted, and one to a removed job.
        $gone = Company::factory()->create();
        Application::factory()->for(JobListing::factory()->for($gone)->published(), 'jobListing')->for($seeker, 'applicant')->create();
        $gone->delete();
        Application::factory()->for(JobListing::factory()->for(Company::factory())->removed(), 'jobListing')->for($seeker, 'applicant')->create();
        // Someone else reported the same job.
        $other = User::factory()->seeker()->create(['name' => 'Other Reporter', 'email' => 'other@example.com']);
        JobReport::factory()->for(JobReport::query()->first()->job, 'job')->for($other, 'reporter')->create();

        $out = $this->unzip($this->actingAs($seeker)->get('/api/v1/account/data'));

        $this->assertCount(3, $out['json']['applications']);
        $this->assertStringNotContainsString('Strong on React', $out['raw']); // employer's private notes
        $this->assertStringNotContainsString('employer_notes', $out['raw']);
        $this->assertStringNotContainsString('Other Reporter', $out['raw']);
        $this->assertStringNotContainsString('other@example.com', $out['raw']);
        $this->assertCount(1, $out['json']['reports']);
    }

    public function test_an_admin_gets_their_account(): void
    {
        $admin = User::factory()->admin()->create(['email' => 'aadi@example.com']);

        $json = $this->unzip($this->actingAs($admin)->get('/api/v1/account/data'))['json'];

        $this->assertSame('aadi@example.com', $json['account']['email']);
        $this->assertSame(['account'], array_keys($json));
    }

    public function test_four_downloads_an_hour_is_too_many(): void
    {
        $seeker = User::factory()->seeker()->create();
        $this->actingAs($seeker);

        foreach (range(1, 3) as $i) {
            $path = $this->get('/api/v1/account/data')->assertOk()->baseResponse->getFile()->getPathname();
            @unlink($path);
        }
        $this->get('/api/v1/account/data', ['Accept' => 'application/json'])->assertStatus(429);
    }

    public function test_guests_get_401(): void
    {
        $this->getJson('/api/v1/account/data')->assertUnauthorized();
    }
}
