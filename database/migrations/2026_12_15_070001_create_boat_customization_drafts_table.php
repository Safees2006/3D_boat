<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boat_customization_drafts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->foreignId('customer_id')
                ->nullable()
                ->constrained('customers')
                ->nullOnDelete();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models')
                ->restrictOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->nullable()
                ->constrained('boat_model_assets')
                ->restrictOnDelete();
            $table->string('title')->nullable();
            $table->json('configuration');
            $table->unsignedSmallInteger('schema_version')->default(2);
            $table->string('model_version', 32);
            $table->string('access_token_hash', 64)->nullable()->unique();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamps();

            $table->index(['user_id', 'updated_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_customization_drafts');
    }
};
