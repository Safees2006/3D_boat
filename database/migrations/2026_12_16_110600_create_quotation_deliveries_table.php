<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotation_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quotation_id')
                ->constrained('quotations', 'id', 'qd_quotation_fk')
                ->cascadeOnDelete();
            $table->unsignedInteger('revision_number');
            $table->string('channel', 32); // issued_link | pdf_download | manual_share
            $table->string('recipient', 255)->nullable();
            $table->string('status', 32)->default('recorded'); // recorded | failed
            $table->text('notes')->nullable();
            $table->foreignId('recorded_by')
                ->nullable()
                ->constrained('users', 'id', 'qd_user_fk')
                ->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['quotation_id', 'created_at'], 'qd_quote_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotation_deliveries');
    }
};
