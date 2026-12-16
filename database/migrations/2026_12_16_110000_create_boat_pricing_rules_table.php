<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boat_pricing_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('boat_model_id')
                ->nullable()
                ->constrained('boat_models')
                ->cascadeOnDelete();
            $table->string('category', 40)->index();
            $table->string('code', 64)->nullable();
            $table->string('name', 140);
            $table->text('description')->nullable();
            $table->string('charge_type', 24)->default('fixed'); // fixed | per_quantity
            $table->string('currency', 8)->default('LKR');
            $table->decimal('unit_price', 14, 2)->nullable(); // null = unconfigured; 0.00 with is_free = explicitly free
            $table->boolean('is_free')->default(false);
            $table->boolean('is_optional')->default(false);
            $table->json('condition_meta')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamps();

            $table->index(['boat_model_id', 'category', 'is_active'], 'bpr_model_cat_active_idx');
            $table->unique(['boat_model_id', 'code'], 'bpr_model_code_uniq');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('boat_pricing_rules');
    }
};
