<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boat_default_configurations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models')
                ->cascadeOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->unique()
                ->constrained('boat_model_assets')
                ->cascadeOnDelete();
            $table->json('configuration');
            $table->string('default_camera_view', 32)->default('perspective');
            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamps();

            $table->index('boat_model_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_default_configurations');
    }
};
