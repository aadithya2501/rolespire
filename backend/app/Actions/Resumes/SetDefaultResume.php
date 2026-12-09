<?php

declare(strict_types=1);

namespace App\Actions\Resumes;

use App\Models\Resume;
use Illuminate\Support\Facades\DB;

/** Makes one resume the default and clears the flag on the owner's others. */
final class SetDefaultResume
{
    public function handle(Resume $resume): void
    {
        DB::transaction(function () use ($resume): void {
            Resume::query()->where('user_id', $resume->user_id)->whereKeyNot($resume->id)->update(['is_default' => false]);
            Resume::query()->whereKey($resume->id)->update(['is_default' => true]);
        });

        $resume->is_default = true;
    }
}
