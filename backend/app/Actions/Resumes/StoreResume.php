<?php

declare(strict_types=1);

namespace App\Actions\Resumes;

use App\Models\Resume;
use App\Models\User;
use App\Support\ResumeStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Saves an uploaded resume for a job seeker (max 5). The first resume, or one
 * explicitly requested, becomes the default.
 */
final class StoreResume
{
    public function handle(User $seeker, UploadedFile $file, ?string $label = null, bool $makeDefault = false): Resume
    {
        $path = null;

        try {
            return DB::transaction(function () use ($seeker, $file, $label, $makeDefault, &$path): Resume {
                // Lock the seeker's row so two parallel uploads can't both pass the limit.
                User::query()->whereKey($seeker->id)->lockForUpdate()->first();
                $count = $seeker->resumes()->count();

                if ($count >= Resume::MAX_PER_USER) {
                    throw ValidationException::withMessages([
                        'file' => 'You can keep up to '.Resume::MAX_PER_USER.' resumes. Delete one to add another.',
                    ]);
                }

                [$path, $mime] = ResumeStorage::storeUpload($file, "resumes/{$seeker->id}");

                $resume = new Resume(['label' => $this->labelFor($label, $file)]);
                $resume->user_id = $seeker->id;
                $resume->original_name = mb_substr($file->getClientOriginalName(), 0, 191);
                $resume->stored_path = $path;
                $resume->mime_type = $mime;
                $resume->size_bytes = (int) $file->getSize();
                $resume->is_default = false;
                $resume->save();

                if ($makeDefault || $count === 0) {
                    (new SetDefaultResume)->handle($resume);
                }

                return $resume->refresh();
            });
        } catch (Throwable $exception) {
            // The row was rolled back; don't leave its file on disk.
            ResumeStorage::delete($path);
            throw $exception;
        }
    }

    private function labelFor(?string $label, UploadedFile $file): string
    {
        $label = trim((string) $label);

        return mb_substr($label !== '' ? $label : pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME), 0, 80) ?: 'Resume';
    }
}
