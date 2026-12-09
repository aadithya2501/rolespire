<?php

declare(strict_types=1);

namespace App\Notifications\Concerns;

use App\Models\Application;

/**
 * Emails about an application carry its id and load it when they are sent:
 * if it is gone by then (deleted job, deleted account), the email is dropped
 * instead of failing in the queue. The company is loaded even if it was removed.
 */
trait LoadsApplication
{
    private ?Application $loaded = null;

    protected function application(): ?Application
    {
        return $this->loaded ??= Application::query()
            ->with(['applicant', 'jobListing' => fn ($query) => $query->withTrashed(), 'jobListing.company' => fn ($query) => $query->withTrashed()])
            ->find($this->applicationId);
    }

    protected function applicationExists(): bool
    {
        $application = $this->application();

        return $application !== null && $application->applicant !== null && $application->jobListing !== null && $application->jobListing->company !== null;
    }
}
