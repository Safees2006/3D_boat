<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stickers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('code', 64)->unique();
            $table->string('category', 64)->index();
            $table->string('image_path')->nullable();
            $table->decimal('default_scale', 5, 2)->default(1.0);
            $table->integer('default_rotation')->default(0);
            $table->boolean('supports_color_customization')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        Schema::create('boat_model_stickers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models')
                ->cascadeOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->nullable()
                ->constrained('boat_model_assets')
                ->cascadeOnDelete();
            $table->foreignId('sticker_id')
                ->constrained('stickers')
                ->cascadeOnDelete();
            $table->timestamps();

            $table->index(['boat_model_id', 'sticker_id'], 'bm_sticker_model_sticker_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_model_stickers');
        Schema::dropIfExists('stickers');
    }
};
