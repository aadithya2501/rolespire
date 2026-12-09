<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Resume;
use App\Models\User;

/** Saved resumes are private to their owner. */
final class ResumePolicy
{
    public function manage(User $user, Resume $resume): bool
    {
        return $user->isSeeker() && $resume->user_id === $user->id;
    }
}
