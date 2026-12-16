<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotation_acceptances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quotation_id')
                ->constrained('quotations', 'id', 'qa_quotation_fk')
                ->cascadeOnDelete();
            $table->foreignId('quotation_revision_id')
                ->constrained('quotation_revisions', 'id', 'qa_revision_fk')
                ->restrictOnDelete();
            $table->unsignedInteger('revision_number');
            $table->foreignId('customer_id')
                ->constrained('customers', 'id', 'qa_cust_fk')
                ->restrictOnDelete();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users', 'id', 'qa_user_fk')
                ->nullOnDelete();
            $table->decimal('accepted_amount', 14, 2);
            $table->string('currency', 8);
            $table->text('terms_snapshot')->nullable();
            $table->boolean('confirmed_configuration')->default(true);
            $table->boolean('confirmed_pricing')->default(true);
            $table->boolean('confirmed_terms')->default(true);
            $table->text('customer_remarks')->nullable();
            $table->string('accepted_ip', 45)->nullable();
            $table->string('user_agent', 512)->nullable();
            $table->string('idempotency_key', 100)->nullable()->unique();
            $table->dateTime('accepted_at');
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['quotation_id', 'revision_number'], 'qa_quote_rev_uniq');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotation_acceptances');
    }
};
