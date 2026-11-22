<?php

declare(strict_types=1);

use App\Enums\EmploymentType;
use App\Enums\ExperienceLevel;
use App\Enums\JobStatus;
use App\Enums\SalaryPeriod;
use App\Enums\WorkMode;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('job_listings', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('company_id')->constrained()->cascadeOnDelete();
            $table->foreignId('posted_by')->constrained('users')->cascadeOnDelete();
            $table->foreignId('industry_id')->nullable()->constrained()->nullOnDelete();

            $table->string('title', 160);
            $table->string('slug', 191)->unique();

            // Drafts may be incomplete, so most descriptive fields are nullable;
            // completeness is enforced when publishing (JobListing::missingForPublishing).
            $table->text('description_html')->nullable();
            $table->text('description_text')->nullable();

            $table->enum('employment_type', EmploymentType::values())->nullable()->index();
            $table->enum('work_mode', WorkMode::values())->nullable()->index();
            $table->enum('experience_level', ExperienceLevel::values())->nullable()->index();

            $table->string('location_city', 100)->nullable();
            $table->string('location_state', 100)->nullable();
            $table->char('location_country', 2)->default('IN');

            $table->char('salary_currency', 3)->default('INR');
            $table->enum('salary_period', SalaryPeriod::values())->default(SalaryPeriod::Year->value);
            $table->unsignedBigInteger('salary_min')->nullable();
            $table->unsignedBigInteger('salary_max')->nullable();
            $table->unsignedBigInteger('salary_min_annual')->nullable();
            $table->unsignedBigInteger('salary_max_annual')->nullable();
            $table->boolean('salary_visible')->default(true);

            $table->enum('status', JobStatus::values())->default(JobStatus::Draft->value);
            $table->timestamp('published_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('archived_at')->nullable();

            $table->unsignedInteger('applications_count')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'published_at']);
            $table->index(['status', 'expires_at']);
            $table->index(['location_country', 'location_city']);
            $table->index(['salary_currency', 'salary_min_annual', 'salary_max_annual'], 'job_listings_salary_index');
        });

        // FULLTEXT for Phase 3 search. SQLite (used by the fast test suite) has no
        // FULLTEXT indexes; search tests run against MySQL.
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            Schema::table('job_listings', function (Blueprint $table): void {
                $table->fullText(['title', 'description_text'], 'job_listings_search_fulltext');
            });
        }

        Schema::create('job_listing_skill', function (Blueprint $table): void {
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $table->primary(['job_listing_id', 'skill_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_listing_skill');
        Schema::dropIfExists('job_listings');
    }
};
