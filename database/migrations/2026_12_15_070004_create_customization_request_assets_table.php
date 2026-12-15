<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customization_request_assets', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->foreignId('draft_id')
                ->nullable()
                ->constrained('boat_customization_drafts')
                ->nullOnDelete();
            $table->foreignId('customization_request_id')
                ->nullable()
                ->constrained('customization_requests')
                ->cascadeOnDelete();
            $table->string('asset_type', 32);
            $table->string('storage_disk', 32)->default('local');
            $table->string('storage_path');
            $table->string('mime_type', 64);
            $table->unsignedBigInteger('file_size');
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->string('preview_angle', 32)->nullable();
            $table->string('access_token_hash', 64)->nullable()->index();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamps();

            $table->index(['customization_request_id', 'asset_type'], 'cra_request_type_idx');
            $table->index(['draft_id', 'asset_type'], 'cra_draft_type_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customization_request_assets');
    }
};
