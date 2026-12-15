<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boat_parts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boat_model_asset_id')
                ->constrained('boat_model_assets')
                ->cascadeOnDelete();
            $table->string('part_key', 64);
            $table->string('display_name', 120);
            $table->json('mesh_names');
            $table->json('material_names')->nullable();
            $table->string('default_color', 7)->default('#FFFFFF');
            $table->boolean('allow_custom_hex')->default(true);
            $table->boolean('is_customizable')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['boat_model_asset_id', 'part_key']);
            $table->index(['boat_model_asset_id', 'is_active', 'sort_order'], 'boat_parts_asset_active_order_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_parts');
    }
};
