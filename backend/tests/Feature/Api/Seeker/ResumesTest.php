<?php

declare(strict_types=1);

namespace Tests\Feature\Api\Seeker;

use App\Models\Resume;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Support\ResumeUploads;
use Tests\TestCase;

final class ResumesTest extends TestCase
{
    use RefreshDatabase;

    private User $seeker;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->seeker = User::factory()->seeker()->create();
        $this->actingAs($this->seeker);
    }

    private function upload($file, array $extra = [])
    {
        return $this->post('/api/v1/seeker/resumes', ['file' => $file] + $extra, ['Accept' => 'application/json']);
    }

    public function test_uploading_pdf_and_docx_resumes(): void
    {
        $this->upload(ResumeUploads::pdf())
            ->assertCreated()
            ->assertJsonPath('data.label', 'Asha_Verma')
            ->assertJsonPath('data.format', 'PDF')
            ->assertJsonPath('data.is_default', true); // first one becomes default

        $this->upload(ResumeUploads::docx(), ['label' => 'Frontend CV'])
            ->assertCreated()
            ->assertJsonPath('data.format', 'DOCX')
            ->assertJsonPath('data.is_default', false);

        $resume = Resume::where('label', 'Frontend CV')->firstOrFail();
        Storage::disk('local')->assertExists($resume->stored_path);
        $this->assertStringStartsWith("resumes/{$this->seeker->id}/", $resume->stored_path);
        $this->assertStringEndsWith('.docx', $resume->stored_path);
    }

    public function test_fake_and_unsafe_files_are_rejected(): void
    {
        $this->upload(ResumeUploads::renamedExecutable())->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->upload(ResumeUploads::docx('fake.docx', withDocument: false))->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->upload(ResumeUploads::docx('macros.docx', withMacros: true))->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->upload(ResumeUploads::pdf('resume.doc'))->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->upload(ResumeUploads::pdf('big.pdf', padBytes: 5 * 1024 * 1024 + 1))
            ->assertUnprocessable()
            ->assertJsonPath('errors.file.0', 'The resume must be 5 MB or smaller.');

        $this->assertDatabaseCount('resumes', 0);
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_at_most_five_resumes(): void
    {
        Resume::factory()->count(5)->for($this->seeker, 'owner')->create();

        $this->upload(ResumeUploads::pdf())->assertUnprocessable()->assertJsonValidationErrors('file');
    }

    public function test_listing_renaming_and_switching_the_default(): void
    {
        $first = Resume::factory()->for($this->seeker, 'owner')->default()->create(['label' => 'First']);
        $second = Resume::factory()->for($this->seeker, 'owner')->create(['label' => 'Second']);
        Resume::factory()->create(); // someone else's

        $this->getJson('/api/v1/seeker/resumes')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.label', 'First')
            ->assertJsonPath('meta.max', 5);

        $this->patchJson("/api/v1/seeker/resumes/{$second->id}", ['label' => 'Backend CV', 'is_default' => true])
            ->assertOk()
            ->assertJsonPath('data.label', 'Backend CV')
            ->assertJsonPath('data.is_default', true);

        $this->assertFalse($first->fresh()->is_default);
    }

    public function test_deleting_the_default_promotes_the_newest_remaining(): void
    {
        $old = Resume::factory()->for($this->seeker, 'owner')->withFile()->create();
        $default = Resume::factory()->for($this->seeker, 'owner')->default()->withFile()->create();

        $this->deleteJson("/api/v1/seeker/resumes/{$default->id}")->assertNoContent();

        Storage::disk('local')->assertMissing($default->stored_path);
        $this->assertTrue($old->fresh()->is_default);
    }

    public function test_downloading_your_own_resume_only(): void
    {
        $mine = Resume::factory()->for($this->seeker, 'owner')->withFile()->create(['original_name' => 'My CV (final)!.pdf']);
        $theirs = Resume::factory()->withFile()->create();

        $response = $this->get("/api/v1/seeker/resumes/{$mine->id}/download")->assertOk();
        $this->assertStringContainsString('attachment', $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('My CV final.pdf', $response->headers->get('Content-Disposition'));
        $response->assertHeader('X-Content-Type-Options', 'nosniff');

        $this->get("/api/v1/seeker/resumes/{$theirs->id}/download")->assertForbidden();
        $this->deleteJson("/api/v1/seeker/resumes/{$theirs->id}")->assertForbidden();
    }

    public function test_employers_cannot_use_resume_endpoints(): void
    {
        $this->actingAs(User::factory()->employer()->create());

        $this->getJson('/api/v1/seeker/resumes')->assertForbidden();
    }
}
