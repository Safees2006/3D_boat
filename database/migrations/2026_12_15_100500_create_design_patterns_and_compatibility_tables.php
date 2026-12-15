<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('design_patterns', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('code', 64)->unique();
            $table->text('description')->nullable();
            $table->string('preview_image_path')->nullable();
            $table->string('renderer_type', 32)->default('procedural');
            $table->string('mask_image_path')->nullable();
            $table->json('renderer_config')->nullable();
            $table->string('primary_default_color', 7)->default('#06B6D4');
            $table->string('secondary_default_color', 7)->default('#FFFFFF');
            $table->string('accent_default_color', 7)->default('#DC2626');
            $table->json('customizable_channels')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        Schema::create('boat_model_design_patterns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models')
                ->cascadeOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->nullable()
                ->constrained('boat_model_assets')
                ->cascadeOnDelete();
            $table->foreignId('design_pattern_id')
                ->constrained('design_patterns')
                ->cascadeOnDelete();
            $table->timestamps();

            $table->index(['boat_model_id', 'design_pattern_id'], 'bm_dp_model_pattern_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_model_design_patterns');
        Schema::dropIfExists('design_patterns');
    }
};
