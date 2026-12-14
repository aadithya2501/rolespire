<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Moderation (phase 10): a moderation state on listings beside the employer's
 * own status, suspension on accounts, reports, and an append-only record.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('job_listings', function (Blueprint $table) {
            $table->string('moderation', 16)->nullable()->after('status'); // null | held | removed
            $table->timestamp('moderated_at')->nullable()->after('moderation');
            $table->text('moderation_reason')->nullable()->after('moderated_at');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('suspended_at')->nullable();
            $table->text('suspension_reason')->nullable();
        });

        Schema::create('job_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_listing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reason', 32);
            $table->text('note')->nullable();
            $table->string('status', 16)->default('open'); // open | dismissed | actioned
            // 1 while open, null once closed: one open report per person per job,
            // and the same person may report again after a decision.
            $table->unsignedTinyInteger('open_slot')->nullable()->default(1);
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->unique(['job_listing_id', 'user_id', 'open_slot']);
            $table->index(['status', 'job_listing_id']);
            $table->index(['user_id', 'created_at']);
        });

        Schema::create('moderation_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->nullable()->constrained('users')->nullOnDelete(); // null = automatic
            $table->string('action', 16);
            $table->string('subject_type', 16); // job | account
            $table->unsignedBigInteger('subject_id');
            $table->text('reason');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['subject_type', 'subject_id']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('moderation_actions');
        Schema::dropIfExists('job_reports');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['suspended_at', 'suspension_reason']);
        });
        Schema::table('job_listings', function (Blueprint $table) {
            $table->dropColumn(['moderation', 'moderated_at', 'moderation_reason']);
        });
    }
};
