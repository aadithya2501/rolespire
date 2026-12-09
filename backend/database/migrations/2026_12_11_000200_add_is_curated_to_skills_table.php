<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('skills', function (Blueprint $table) {
            // Curated (seeded) skills are always suggested; anyone-typed ones
            // only once a real job uses them.
            $table->boolean('is_curated')->default(false)->after('slug');
        });

        // Everything that exists so far came from the seeded list or real jobs.
        DB::table('skills')->update(['is_curated' => true]);
    }

    public function down(): void
    {
        Schema::table('skills', function (Blueprint $table) {
            $table->dropColumn('is_curated');
        });
    }
};
