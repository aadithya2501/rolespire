<?php

use Illuminate\Support\Facades\Schedule;

/*
| Scheduled tasks. In production run `php artisan schedule:run` every minute
| (cron / Task Scheduler); locally use `php artisan schedule:work`.
*/

// Close listings past their expiry date (fires JobListingExpired for each).
// The overlap lock expires after 10 minutes, so a crashed run can't block the
// next runs for the default 24 hours.
Schedule::command('jobs:close-expired')->hourly()->withoutOverlapping(10);
