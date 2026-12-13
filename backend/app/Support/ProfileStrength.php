<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\SeekerProfile;
use App\Models\User;

/**
 * How strong a job seeker's profile is (spec: phase 9 design §2): twelve checks worth 100
 * points that look at quality, not just whether a field is filled, and the tips that would
 * raise the score most, biggest first.
 */
final class ProfileStrength
{
    private const SUMMARY_DETAIL = 200; // characters: two or three sentences

    private const RESUME_MONTHS = 12;

    private const LEVELS = [90 => 'Excellent', 70 => 'Strong', 40 => 'Good', 0 => 'Getting started'];

    /** A next-step tip shows only once its basic check is done, so each field is named once. */
    private const NEXT_STEP_OF = ['headline_detail' => 'headline', 'skills_five' => 'skills', 'summary_detail' => 'summary', 'resume_recent' => 'resume'];

    /**
     * @return array{score: int, level: string, tips: list<array{key: string, label: string, hint: string, points: int, target: string}>}
     */
    public static function for(User $seeker, ?SeekerProfile $profile): array
    {
        $headline = trim((string) $profile?->headline);
        $summary = trim(strip_tags((string) $profile?->bio));
        $skills = $profile?->skills->count() ?? 0;
        $newestResume = $seeker->resumes()->max('updated_at');

        $checks = [
            ['headline', 10, $headline !== '', 'Add a headline', 'One line on what you do, shown at the top of your profile.', 'profile'],
            ['headline_detail', 5, count(preg_split('/\s+/u', $headline) ?: []) >= 3, 'Make your headline specific', 'Say your role and level, for example "Senior React developer, fintech".', 'profile'],
            ['skills', 10, $skills >= 1, 'Add your skills', 'Jobs are matched to you on skills.', 'profile'],
            ['skills_five', 10, $skills >= 5, 'Add at least 5 skills', 'More skills means more jobs matched to you.', 'profile'],
            ['location', 10, filled($profile?->location_city), 'Add your city', 'Employers often hire for a place.', 'profile'],
            ['experience', 10, $profile?->years_experience !== null, 'Add your years of experience', 'It helps employers see your level at a glance.', 'profile'],
            ['summary', 10, $summary !== '', 'Write a short summary', 'A few lines on what you are good at and what you want next.', 'profile'],
            ['summary_detail', 5, mb_strlen($summary) >= self::SUMMARY_DETAIL, 'Say a little more in your summary', 'Two or three sentences read better than one line.', 'profile'],
            ['resume', 15, $newestResume !== null, 'Upload a resume', 'You need one to apply, and employers read it first.', 'resumes'],
            ['resume_recent', 5, $newestResume !== null && now()->subMonths(self::RESUME_MONTHS)->lessThan($newestResume), 'Refresh your resume', 'Your newest resume is over a year old.', 'resumes'],
            ['preferences', 5, $profile?->desired_employment_type !== null, 'Say what kind of job you want', 'Full-time, part-time, contract or internship.', 'profile'],
            ['links', 5, filled($profile?->linkedin_url) || filled($profile?->portfolio_url), 'Add LinkedIn or a portfolio', 'A link lets employers see more of your work.', 'profile'],
        ];

        $done = array_column(array_map(static fn (array $check): array => [$check[0], $check[2]], $checks), 1, 0);

        $score = 0;
        $tips = [];
        foreach ($checks as [$key, $points, $met, $label, $hint, $target]) {
            if ($met) {
                $score += $points;
            } elseif (! isset(self::NEXT_STEP_OF[$key]) || $done[self::NEXT_STEP_OF[$key]]) {
                $tips[] = compact('key', 'label', 'hint', 'points', 'target');
            }
        }
        usort($tips, static fn (array $a, array $b): int => $b['points'] <=> $a['points']);

        $level = 'Getting started';
        foreach (self::LEVELS as $min => $name) {
            if ($score >= $min) {
                $level = $name;
                break;
            }
        }

        return ['score' => $score, 'level' => $level, 'tips' => $tips];
    }
}
