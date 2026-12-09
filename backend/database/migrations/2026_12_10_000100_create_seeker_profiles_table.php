<?php

declare(strict_types=1);

use App\Enums\EmploymentType;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('seeker_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('headline', 160)->nullable();
            $table->text('bio')->nullable();
            $table->string('phone', 30)->nullable();
            $table->string('location_city', 100)->nullable();
            $table->string('location_state', 100)->nullable();
            $table->char('location_country', 2)->default('IN');
            $table->unsignedTinyInteger('years_experience')->nullable();
            $table->enum('desired_employment_type', EmploymentType::values())->nullable();
            $table->unsignedBigInteger('desired_salary_min')->nullable();
            $table->char('desired_salary_currency', 3)->default('INR');
            $table->boolean('is_open_to_work')->default(true);
            $table->string('linkedin_url')->nullable();
            $table->string('portfolio_url')->nullable();
            $table->timestamps();
        });

        Schema::create('seeker_profile_skill', function (Blueprint $table) {
            $table->foreignId('seeker_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $table->primary(['seeker_profile_id', 'skill_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seeker_profile_skill');
        Schema::dropIfExists('seeker_profiles');
    }
};
