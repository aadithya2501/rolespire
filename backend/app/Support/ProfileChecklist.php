<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\SeekerProfile;
use App\Models\User;

/**
 * What a job seeker still has to add for a complete profile. Shown as a
 * checklist on their overview; employers see the details when they apply.
 */
final class ProfileChecklist
{
    /** @return array{percent: int, items: list<array{key: string, label: string, done: bool}>} */
    public static function for(User $seeker, ?SeekerProfile $profile): array
    {
        $items = [
            ['key' => 'headline', 'label' => 'Add a headline', 'done' => filled($profile?->headline)],
            ['key' => 'skills', 'label' => 'Add your skills', 'done' => (bool) $profile?->skills->isNotEmpty()],
            ['key' => 'location', 'label' => 'Add your city', 'done' => filled($profile?->location_city)],
            ['key' => 'experience', 'label' => 'Add your years of experience', 'done' => $profile?->years_experience !== null],
            ['key' => 'bio', 'label' => 'Write a short summary', 'done' => filled($profile?->bio)],
            ['key' => 'resume', 'label' => 'Upload a resume', 'done' => $seeker->resumes()->exists()],
        ];

        $done = count(array_filter($items, fn (array $item) => $item['done']));

        return ['percent' => (int) round($done / count($items) * 100), 'items' => $items];
    }
}
