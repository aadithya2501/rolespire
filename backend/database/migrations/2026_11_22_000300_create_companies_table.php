<?php

declare(strict_types=1);

use App\Enums\CompanySize;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table): void {
            $table->id();
            // One company per employer account (MVP).
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('industry_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 160);
            $table->string('slug', 191)->unique();
            $table->string('website')->nullable();
            $table->string('logo_path')->nullable();
            $table->enum('size_range', CompanySize::values())->nullable();
            $table->text('description')->nullable();
            $table->string('headquarters_city', 100)->nullable();
            $table->string('headquarters_state', 100)->nullable();
            $table->char('headquarters_country', 2)->default('IN');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('companies');
    }
};
