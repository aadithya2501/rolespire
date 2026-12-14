<?php

declare(strict_types=1);

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

/** Why someone reported a job. */
enum ReportReason: string
{
    use HasOptions;

    case AsksForMoney = 'asks_money';
    case FakeCompany = 'fake_company';
    case Misleading = 'misleading';
    case Discriminatory = 'discriminatory';
    case Spam = 'spam';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::AsksForMoney => 'Asks for money or fees',
            self::FakeCompany => 'Fake or impersonated company',
            self::Misleading => 'Misleading pay or details',
            self::Discriminatory => 'Discriminatory',
            self::Spam => 'Spam or duplicate',
            self::Other => 'Something else',
        };
    }
}
