<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotation_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quotation_id')
                ->constrained('quotations', 'id', 'qrev_quotation_fk')
                ->cascadeOnDelete();
            $table->unsignedInteger('revision_number');
            $table->string('status', 32);
            $table->string('currency', 8);
            $table->date('quotation_date');
            $table->date('valid_until');
            $table->date('estimated_completion_date')->nullable();
            $table->json('customer_snapshot');
            $table->json('boat_snapshot');
            $table->json('configuration');
            $table->foreignId('boat_model_asset_id')
                ->constrained('boat_model_assets', 'id', 'qrev_asset_fk')
                ->restrictOnDelete();
            $table->string('model_version', 32);
            $table->json('items_snapshot');
            $table->decimal('subtotal', 14, 2);
            $table->string('discount_type', 24)->default('none');
            $table->decimal('discount_value', 14, 2)->default('0.00');
            $table->decimal('discount_amount', 14, 2)->default('0.00');
            $table->decimal('tax_rate', 6, 2)->nullable();
            $table->decimal('tax_amount', 14, 2)->default('0.00');
            $table->decimal('grand_total', 14, 2);
            $table->text('terms_and_conditions')->nullable();
            $table->text('customer_notes')->nullable();
            $table->text('revision_reason')->nullable();
            $table->boolean('is_superseded')->default(false);
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users', 'id', 'qrev_created_by_fk')
                ->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['quotation_id', 'revision_number'], 'qrev_quote_rev_uniq');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotation_revisions');
    }
};
