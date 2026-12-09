<?php

declare(strict_types=1);

namespace App\Actions\Seekers;

use App\Actions\Jobs\SyncJobSkills;
use App\Models\SeekerProfile;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/** Creates or updates a job seeker's profile and skills. */
final class SaveSeekerProfile
{
    /** @param array<string, mixed> $data validated SaveProfileRequest data */
    public function handle(User $seeker, array $data): SeekerProfile
    {
        try {
            return $this->save($seeker, $data);
        } catch (UniqueConstraintViolationException) {
            // A parallel first save (double submit) created the row meanwhile: update it instead.
            return $this->save($seeker, $data);
        }
    }

    /** @param array<string, mixed> $data */
    private function save(User $seeker, array $data): SeekerProfile
    {
        return DB::transaction(function () use ($seeker, $data): SeekerProfile {
            $fields = collect($data)->except(['skills'])
                ->map(fn ($value) => is_string($value) ? (trim($value) === '' ? null : trim($value)) : $value)
                ->all();

            $profile = $seeker->seekerProfile()->firstOrNew();
            $profile->fill($fields);
            $profile->save();

            $profile->skills()->sync(SyncJobSkills::idsFor($data['skills']));

            return $profile->load('skills');
        });
    }
}
