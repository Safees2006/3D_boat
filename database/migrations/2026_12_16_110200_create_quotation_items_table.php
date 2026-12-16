<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotation_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quotation_id')
                ->constrained('quotations', 'id', 'qi_quotation_fk')
                ->cascadeOnDelete();
            $table->foreignId('pricing_rule_id')
                ->nullable()
                ->constrained('boat_pricing_rules', 'id', 'qi_rule_fk')
                ->nullOnDelete();
            $table->string('item_type', 40)->default('other');
            $table->string('description', 255);
            $table->decimal('quantity', 10, 2)->default('1.00');
            $table->decimal('unit_rate', 14, 2)->default('0.00');
            $table->decimal('amount', 14, 2)->default('0.00');
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_manual')->default(false);
            $table->timestamps();

            $table->index(['quotation_id', 'sort_order'], 'qi_quote_sort_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotation_items');
    }
};
