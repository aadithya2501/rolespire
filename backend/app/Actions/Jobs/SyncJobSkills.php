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
        $job->skills()->sync(self::idsFor($names));
    }

    /**
     * Skill ids for free-typed names, creating skills that don't exist yet.
     * Names that normalise to the same slug ("reactjs", "React.js") collapse.
     *
     * @param  list<string>  $names
     * @return list<int>
     */
    public static function idsFor(array $names): array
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

        return array_values(array_unique($ids));
    }
}
