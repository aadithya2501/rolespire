<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Enums\JobStatus;
use App\Enums\SalaryPeriod;
use App\Support\SalaryNormalizer;
use App\Support\SkillName;
use PHPUnit\Framework\TestCase;

final class SkillNameAndSalaryTest extends TestCase
{
    public function test_skill_variants_share_one_slug(): void
    {
        $this->assertSame('react', SkillName::slug('React'));
        $this->assertSame('react', SkillName::slug('reactjs'));
        $this->assertSame('react', SkillName::slug('React.js'));
        $this->assertSame('node-dot-js', SkillName::slug('Node.js'));
        $this->assertSame('node-dot-js', SkillName::slug('nodejs'));
    }

    public function test_symbol_languages_stay_distinct(): void
    {
        $this->assertSame('c', SkillName::slug('C'));
        $this->assertSame('c-plus-plus', SkillName::slug('C++'));
        $this->assertSame('c-sharp', SkillName::slug('C#'));
        $this->assertSame('dot-net', SkillName::slug('.NET'));
    }

    public function test_skill_display_name_is_tidied(): void
    {
        $this->assertSame('Machine Learning', SkillName::clean("  Machine \n Learning "));
        $this->assertSame(SkillName::MAX_LENGTH, mb_strlen(SkillName::clean(str_repeat('a', 80))));
    }

    public function test_salaries_are_normalised_to_yearly_amounts(): void
    {
        $this->assertSame(1_200_000, SalaryNormalizer::annual(1_200_000, SalaryPeriod::Year));
        $this->assertSame(600_000, SalaryNormalizer::annual(50_000, SalaryPeriod::Month));
        $this->assertSame(1_040_000, SalaryNormalizer::annual(500, SalaryPeriod::Hour));
        $this->assertNull(SalaryNormalizer::annual(null, SalaryPeriod::Month));
    }

    public function test_job_status_transitions(): void
    {
        $this->assertTrue(JobStatus::Draft->canTransitionTo(JobStatus::Published));
        $this->assertTrue(JobStatus::Published->canTransitionTo(JobStatus::Closed));
        $this->assertTrue(JobStatus::Closed->canTransitionTo(JobStatus::Published));
        $this->assertTrue(JobStatus::Archived->canTransitionTo(JobStatus::Draft));

        $this->assertFalse(JobStatus::Draft->canTransitionTo(JobStatus::Closed));
        $this->assertFalse(JobStatus::Archived->canTransitionTo(JobStatus::Published));
        $this->assertFalse(JobStatus::Published->canTransitionTo(JobStatus::Draft));
    }
}
