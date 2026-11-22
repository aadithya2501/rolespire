<?php

declare(strict_types=1);

namespace App\Actions\Jobs;

use App\Models\JobListing;
use App\Models\Skill;
use App\Support\SkillName;

/**
 * Attaches skills to a listing by name, creating any that don't exist yet.
 * Names are normalised so variants ("reactjs", "React.js") reuse one record.
 */
final class SyncJobSkills
{
    /** @param list<string> $names */
    public function handle(JobListing $job, array $names): void
    {
        $ids = [];

        foreach ($names as $name) {
            $clean = SkillName::clean($name);
            if ($clean === '') {
                continue;
            }

            $slug = SkillName::slug($clean);
            if ($slug === '') {
                continue;
            }

            $ids[] = Skill::firstOrCreate(['slug' => $slug], ['name' => $clean])->id;
        }

        $job->skills()->sync(array_values(array_unique($ids)));
    }
}
