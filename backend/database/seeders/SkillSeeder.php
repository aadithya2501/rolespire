<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Skill;
use App\Support\SkillName;
use Illuminate\Database\Seeder;

/** Common skills so autocomplete is useful from day one (idempotent). */
class SkillSeeder extends Seeder
{
    private const SKILLS = [
        // Engineering
        'JavaScript', 'TypeScript', 'React', 'Node.js', 'Vue.js', 'Angular', 'Next.js', 'HTML', 'CSS',
        'PHP', 'Laravel', 'Python', 'Django', 'Java', 'Spring Boot', 'Kotlin', 'Swift', 'Go', 'Rust',
        'C', 'C++', 'C#', '.NET', 'Ruby', 'SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'Redis',
        'AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'Linux', 'Git',
        'REST APIs', 'GraphQL', 'Microservices', 'CI/CD', 'Android', 'iOS', 'Flutter', 'React Native',
        // Data
        'Machine Learning', 'Data Analysis', 'Power BI', 'Tableau', 'Excel', 'Pandas', 'TensorFlow',
        'Statistics', 'Data Engineering', 'Apache Spark',
        // Design & product
        'Figma', 'UI Design', 'UX Research', 'Product Management', 'Agile', 'Scrum',
        // Business
        'Sales', 'Business Development', 'Digital Marketing', 'SEO', 'Content Writing',
        'Customer Support', 'Accounting', 'Tally', 'GST', 'Financial Analysis', 'Recruitment',
        'Operations', 'Supply Chain Management', 'Project Management', 'Communication',
        'Hindi', 'English',
    ];

    public function run(): void
    {
        foreach (self::SKILLS as $name) {
            Skill::updateOrCreate(['slug' => SkillName::slug($name)], ['name' => $name, 'is_curated' => true]);
        }
    }
}
