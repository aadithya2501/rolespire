<?php

declare(strict_types=1);

use App\Enums\ApplicationStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // The resume picked when applying; null once the seeker deletes it.
            $table->foreignId('resume_id')->nullable()->constrained()->nullOnDelete();
            // Immutable copy of the file that was sent, on the private disk.
            $table->string('resume_snapshot_path');
            $table->string('resume_original_name', 191);
            $table->string('resume_mime_type', 120);
            $table->text('cover_letter')->nullable();
            $table->enum('status', ApplicationStatus::values())->default(ApplicationStatus::Submitted->value);
            $table->text('employer_notes')->nullable(); // never shown to the seeker
            $table->timestamps();

            $table->unique(['job_listing_id', 'user_id']); // one application per job
            $table->index(['job_listing_id', 'status']);
            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('application_status_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->enum('from_status', ApplicationStatus::values())->nullable();
            $table->enum('to_status', ApplicationStatus::values());
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note', 500)->nullable(); // shown to the seeker
            $table->timestamp('created_at')->useCurrent();

            $table->index(['application_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('application_status_events');
        Schema::dropIfExists('applications');
    }
};
