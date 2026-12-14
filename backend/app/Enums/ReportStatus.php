<?php

declare(strict_types=1);

namespace App\Enums;

/** A report is open until an admin dismisses it or acts on the job. */
enum ReportStatus: string
{
    case Open = 'open';
    case Dismissed = 'dismissed';
    case Actioned = 'actioned';
}
