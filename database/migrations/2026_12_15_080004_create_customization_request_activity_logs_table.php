<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customization_request_activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customization_request_id')
                ->constrained('customization_requests', indexName: 'cral_request_fk')
                ->cascadeOnDelete();
            $table->foreignId('actor_user_id')
                ->nullable()
                ->constrained('users', indexName: 'cral_actor_fk')
                ->nullOnDelete();
            $table->string('event_type', 64)->index();
            $table->string('description', 500);
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['customization_request_id', 'created_at'], 'cral_req_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customization_request_activity_logs');
    }
};
