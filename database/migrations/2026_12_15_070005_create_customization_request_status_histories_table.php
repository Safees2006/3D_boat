<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customization_request_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customization_request_id')
                ->constrained('customization_requests', indexName: 'crsh_request_fk')
                ->cascadeOnDelete();
            $table->string('previous_status', 32)->nullable();
            $table->string('new_status', 32);
            $table->foreignId('changed_by_user_id')
                ->nullable()
                ->constrained('users', indexName: 'crsh_changed_by_fk')
                ->nullOnDelete();
            $table->text('remarks')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['customization_request_id', 'created_at'], 'crsh_request_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customization_request_status_histories');
    }
};
