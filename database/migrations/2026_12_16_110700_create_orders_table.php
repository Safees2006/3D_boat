<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number', 32)->unique();
            $table->foreignId('quotation_id')
                ->unique('ord_quotation_uniq')
                ->constrained('quotations', 'id', 'ord_quotation_fk')
                ->restrictOnDelete();
            $table->foreignId('quotation_revision_id')
                ->constrained('quotation_revisions', 'id', 'ord_qrev_fk')
                ->restrictOnDelete();
            $table->foreignId('customization_request_id')
                ->constrained('customization_requests', 'id', 'ord_req_fk')
                ->restrictOnDelete();
            $table->foreignId('customer_id')
                ->constrained('customers', 'id', 'ord_cust_fk')
                ->restrictOnDelete();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users', 'id', 'ord_user_fk')
                ->nullOnDelete();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models', 'id', 'ord_model_fk')
                ->restrictOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->constrained('boat_model_assets', 'id', 'ord_asset_fk')
                ->restrictOnDelete();
            $table->string('model_version', 32);
            $table->unsignedSmallInteger('schema_version')->default(2);
            $table->string('status', 32)->default('confirmed')->index();
            $table->string('currency', 8)->default('LKR');
            $table->date('order_date');
            $table->date('estimated_production_start_date')->nullable();
            $table->date('actual_production_start_date')->nullable();
            $table->date('estimated_completion_date')->nullable();
            $table->date('actual_completion_date')->nullable();
            $table->date('delivery_date')->nullable();
            $table->decimal('subtotal', 14, 2);
            $table->string('discount_type', 24)->default('none');
            $table->decimal('discount_value', 14, 2)->default('0.00');
            $table->decimal('discount_amount', 14, 2)->default('0.00');
            $table->decimal('tax_rate', 6, 2)->nullable();
            $table->decimal('tax_amount', 14, 2)->default('0.00');
            $table->decimal('grand_total', 14, 2);
            $table->json('configuration');
            $table->json('customer_snapshot');
            $table->json('boat_snapshot');
            $table->text('terms_and_conditions')->nullable();
            $table->text('customer_notes')->nullable();
            $table->text('cancellation_reason')->nullable();
            $table->string('access_token_hash', 64)->nullable()->index();
            $table->dateTime('confirmed_at');
            $table->dateTime('cancelled_at')->nullable();
            $table->dateTime('delivered_at')->nullable();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users', 'id', 'ord_created_by_fk')
                ->nullOnDelete();
            $table->timestamps();

            $table->index(['status', 'order_date'], 'ord_status_date_idx');
            $table->index(['customer_id', 'status'], 'ord_cust_status_idx');
            $table->index(['boat_model_id', 'status'], 'ord_model_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
