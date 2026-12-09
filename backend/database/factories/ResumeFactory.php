<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Resume;
use App\Models\User;
use App\Rules\ResumeFile;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Resume rows. Tests that download or apply must also put a file at
 * stored_path on the faked "local" disk (see withFile()).
 *
 * @extends Factory<Resume>
 */
class ResumeFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->seeker(),
            'label' => 'Resume',
            'original_name' => 'resume.pdf',
            'stored_path' => fn (array $attributes) => "resumes/{$attributes['user_id']}/".Str::uuid().'.pdf',
            'mime_type' => ResumeFile::PDF,
            'size_bytes' => 1234,
            'is_default' => false,
        ];
    }

    public function default(): static
    {
        return $this->state(fn () => ['is_default' => true]);
    }

    /** Also writes a small PDF at stored_path on the resume disk. */
    public function withFile(): static
    {
        return $this->afterCreating(function (Resume $resume): void {
            Storage::disk(Resume::DISK)->put($resume->stored_path, "%PDF-1.4\n%test\n");
        });
    }
}
