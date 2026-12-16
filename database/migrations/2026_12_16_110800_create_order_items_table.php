<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')
                ->constrained('orders', 'id', 'oi_order_fk')
                ->cascadeOnDelete();
            $table->string('item_type', 40)->default('other');
            $table->string('description', 255);
            $table->decimal('quantity', 10, 2)->default('1.00');
            $table->decimal('unit_rate', 14, 2)->default('0.00');
            $table->decimal('amount', 14, 2)->default('0.00');
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['order_id', 'sort_order'], 'oi_order_sort_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
    }
};
