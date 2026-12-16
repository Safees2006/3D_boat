<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotation_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quotation_id')
                ->constrained('quotations', 'id', 'qsh_quotation_fk')
                ->cascadeOnDelete();
            $table->unsignedInteger('revision_number')->nullable();
            $table->string('previous_status', 32)->nullable();
            $table->string('new_status', 32);
            $table->foreignId('changed_by_user_id')
                ->nullable()
                ->constrained('users', 'id', 'qsh_user_fk')
                ->nullOnDelete();
            $table->string('actor_type', 24)->default('admin');
            $table->text('remarks')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['quotation_id', 'created_at'], 'qsh_quote_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotation_status_histories');
    }
};
