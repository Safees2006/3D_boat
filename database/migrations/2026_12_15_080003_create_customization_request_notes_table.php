<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customization_request_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customization_request_id')
                ->constrained('customization_requests', indexName: 'crn_request_fk')
                ->cascadeOnDelete();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users', indexName: 'crn_user_fk')
                ->nullOnDelete();
            $table->text('content');
            $table->boolean('is_edited')->default(false);
            $table->timestamps();

            $table->index(['customization_request_id', 'created_at'], 'crn_req_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customization_request_notes');
    }
};
