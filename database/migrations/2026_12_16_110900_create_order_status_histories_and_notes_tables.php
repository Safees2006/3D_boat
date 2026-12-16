<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')
                ->constrained('orders', 'id', 'osh_order_fk')
                ->cascadeOnDelete();
            $table->string('previous_status', 32)->nullable();
            $table->string('new_status', 32);
            $table->foreignId('changed_by_user_id')
                ->nullable()
                ->constrained('users', 'id', 'osh_user_fk')
                ->nullOnDelete();
            $table->text('remarks')->nullable();
            $table->boolean('customer_visible')->default(true);
            $table->timestamp('created_at')->useCurrent();

            $table->index(['order_id', 'created_at'], 'osh_order_created_idx');
        });

        Schema::create('order_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')
                ->constrained('orders', 'id', 'onote_order_fk')
                ->cascadeOnDelete();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users', 'id', 'onote_user_fk')
                ->nullOnDelete();
            $table->text('content');
            $table->boolean('is_edited')->default(false);
            $table->timestamps();

            $table->index(['order_id', 'created_at'], 'onote_order_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_notes');
        Schema::dropIfExists('order_status_histories');
    }
};
