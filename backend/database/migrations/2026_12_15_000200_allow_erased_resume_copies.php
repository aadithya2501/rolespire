<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Deleting an account erases the resume copy sent with an application while
 * the application stays as an empty trace (privacy spec §5.5), so the copy's
 * columns become optional.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->string('resume_snapshot_path')->nullable()->change();
            $table->string('resume_original_name', 191)->nullable()->change();
            $table->string('resume_mime_type', 120)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->string('resume_snapshot_path')->nullable(false)->change();
            $table->string('resume_original_name', 191)->nullable(false)->change();
            $table->string('resume_mime_type', 120)->nullable(false)->change();
        });
    }
};
