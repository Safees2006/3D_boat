<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customization_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference_number', 32)->unique();
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained()
                ->nullOnDelete();
            $table->foreignId('customer_id')
                ->constrained('customers')
                ->restrictOnDelete();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models')
                ->restrictOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->constrained('boat_model_assets')
                ->restrictOnDelete();
            $table->foreignId('source_draft_id')
                ->nullable()
                ->constrained('boat_customization_drafts')
                ->nullOnDelete();
            $table->string('model_version', 32);
            $table->unsignedSmallInteger('schema_version')->default(2);
            $table->json('configuration');
            $table->json('customer_snapshot');
            $table->json('boat_snapshot');
            $table->text('additional_requirements')->nullable();
            $table->string('status', 32)->default('submitted');
            $table->dateTime('confirmed_at');
            $table->dateTime('submitted_at');
            $table->string('access_token_hash', 64)->nullable()->unique();
            $table->timestamps();

            $table->index(['status', 'submitted_at']);
            $table->index(['user_id', 'submitted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customization_requests');
    }
};
