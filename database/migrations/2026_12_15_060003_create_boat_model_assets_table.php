<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('boat_model_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models')
                ->cascadeOnDelete();
            $table->string('asset_version', 32);
            $table->string('glb_path');
            $table->json('customization_schema')->nullable();
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['boat_model_id', 'is_active']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('boat_model_assets');
    }
};
