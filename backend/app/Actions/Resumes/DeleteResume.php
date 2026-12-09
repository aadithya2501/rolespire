<?php

declare(strict_types=1);

namespace App\Actions\Resumes;

use App\Models\Resume;
use App\Support\ResumeStorage;
use Illuminate\Support\Facades\DB;

/**
 * Deletes a saved resume and its file. Applications keep their own copy, so
 * employers still see what was sent. If it was the default, the newest
 * remaining resume becomes the default.
 */
final class DeleteResume
{
    public function handle(Resume $resume): void
    {
        DB::transaction(function () use ($resume): void {
            $wasDefault = $resume->is_default;
            $ownerId = $resume->user_id;
            $resume->delete();

            if ($wasDefault) {
                $next = Resume::query()->where('user_id', $ownerId)->latest('id')->first();
                $next && (new SetDefaultResume)->handle($next);
            }
        });

        ResumeStorage::delete($resume->stored_path);
    }
}
