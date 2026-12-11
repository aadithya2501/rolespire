<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Support\PayText;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Pay as the job page writes it (frontend lib/pay.js), for link previews and share pictures. */
final class PayTextTest extends TestCase
{
    /** @return array<string, array{?int, ?int, string, string, ?string}> */
    public static function ranges(): array
    {
        return [
            'rupees a year, in lakhs' => [1800000, 2400000, 'INR', 'year', '₹18–24 LPA'],
            'part lakhs' => [1250000, 1850000, 'INR', 'year', '₹12.5–18.5 LPA'],
            'one figure' => [1200000, 1200000, 'INR', 'year', '₹12 LPA'],
            'from' => [800000, null, 'INR', 'year', 'From ₹8 LPA'],
            'up to' => [null, 600000, 'INR', 'year', 'Up to ₹6 LPA'],
            'rupees a month, Indian grouping' => [50000, 150000, 'INR', 'month', '₹50,000 – ₹1,50,000 a month'],
            'dirhams a month' => [14000, 18000, 'AED', 'month', 'AED 14,000 – AED 18,000 a month'],
            'dollars an hour' => [40, null, 'USD', 'hour', 'From $40 an hour'],
            'no figures' => [null, null, 'INR', 'year', null],
        ];
    }

    #[DataProvider('ranges')]
    public function test_pay_reads_like_the_job_page(?int $min, ?int $max, string $currency, string $period, ?string $expected): void
    {
        $this->assertSame($expected, PayText::range($min, $max, $currency, $period));
    }
}
