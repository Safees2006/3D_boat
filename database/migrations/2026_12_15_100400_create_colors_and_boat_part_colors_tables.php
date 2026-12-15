<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('colors', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('code', 64)->unique();
            $table->string('hex_code', 7);
            $table->text('description')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        Schema::create('boat_part_colors', function (Blueprint $table) {
            $table->foreignId('boat_part_id')
                ->constrained('boat_parts')
                ->cascadeOnDelete();
            $table->foreignId('color_id')
                ->constrained('colors')
                ->cascadeOnDelete();
            $table->primary(['boat_part_id', 'color_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_part_colors');
        Schema::dropIfExists('colors');
    }
};
