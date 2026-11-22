<?php

declare(strict_types=1);

namespace Tests\Feature;

use Illuminate\Console\Scheduling\Schedule;
use Tests\TestCase;

final class ScheduleTest extends TestCase
{
    public function test_expiry_task_runs_hourly_and_recovers_quickly_from_a_crash(): void
    {
        $event = collect($this->app->make(Schedule::class)->events())
            ->first(fn ($event) => str_contains((string) $event->command, 'jobs:close-expired'));

        $this->assertNotNull($event, 'jobs:close-expired is not scheduled');
        $this->assertSame('0 * * * *', $event->expression);
        $this->assertTrue($event->withoutOverlapping);
        // A crashed run must not block the next ones for the default 24 hours.
        $this->assertSame(10, $event->expiresAt);
    }
}
