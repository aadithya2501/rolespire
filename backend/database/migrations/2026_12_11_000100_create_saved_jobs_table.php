<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('saved_jobs', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->primary(['user_id', 'job_listing_id']); // a job is saved once
            $table->index(['user_id', 'created_at']);
        });

        // Employer overview: "new this week" across a company's jobs.
        Schema::table('applications', function (Blueprint $table) {
            $table->index(['job_listing_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropIndex(['job_listing_id', 'created_at']);
        });
        Schema::dropIfExists('saved_jobs');
    }
};
