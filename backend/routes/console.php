<?php

use Illuminate\Support\Facades\Schedule;

/*
| Scheduled tasks. In production run `php artisan schedule:run` every minute
| (cron / Task Scheduler); locally use `php artisan schedule:work`.
*/

// Close listings past their expiry date (fires JobListingExpired for each).
Schedule::command('jobs:close-expired')->hourly()->withoutOverlapping();
