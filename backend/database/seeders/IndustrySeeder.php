<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Industry;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/** Reference industries (safe to run repeatedly). */
class IndustrySeeder extends Seeder
{
    public const INDUSTRIES = [
        'Information Technology & Software',
        'Banking, Financial Services & Insurance',
        'Healthcare & Hospitals',
        'Pharmaceuticals & Life Sciences',
        'Education & EdTech',
        'Manufacturing & Engineering',
        'Retail & E-commerce',
        'Telecommunications',
        'Media, Entertainment & Gaming',
        'Consulting & Professional Services',
        'Logistics & Supply Chain',
        'Hospitality & Travel',
        'Real Estate & Construction',
        'Energy & Utilities',
        'Automotive',
        'Agriculture & Food Processing',
        'Government & Public Sector',
        'Non-profit & Social Impact',
        'Legal',
        'Design & Creative',
        'Marketing & Advertising',
        'FMCG & Consumer Goods',
    ];

    public function run(): void
    {
        foreach (self::INDUSTRIES as $name) {
            Industry::updateOrCreate(['slug' => Str::slug($name)], ['name' => $name]);
        }
    }
}
