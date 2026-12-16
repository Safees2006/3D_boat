<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotations', function (Blueprint $table) {
            $table->id();
            $table->string('quotation_number', 32)->unique();
            $table->foreignId('customization_request_id')
                ->constrained('customization_requests', 'id', 'qt_req_fk')
                ->restrictOnDelete();
            $table->foreignId('customer_id')
                ->constrained('customers', 'id', 'qt_cust_fk')
                ->restrictOnDelete();
            $table->foreignId('user_id')
                ->nullable()
                ->constrained('users', 'id', 'qt_user_fk')
                ->nullOnDelete();
            $table->foreignId('boat_model_id')
                ->constrained('boat_models', 'id', 'qt_model_fk')
                ->restrictOnDelete();
            $table->foreignId('boat_model_asset_id')
                ->constrained('boat_model_assets', 'id', 'qt_asset_fk')
                ->restrictOnDelete();
            $table->string('model_version', 32);
            $table->unsignedSmallInteger('schema_version')->default(2);
            $table->unsignedInteger('current_revision_number')->default(1);
            $table->string('status', 32)->default('draft')->index();
            $table->string('currency', 8)->default('LKR');
            $table->date('quotation_date');
            $table->date('valid_until');
            $table->date('estimated_completion_date')->nullable();
            $table->decimal('subtotal', 14, 2)->default('0.00');
            $table->string('discount_type', 24)->default('none');
            $table->decimal('discount_value', 14, 2)->default('0.00');
            $table->decimal('discount_amount', 14, 2)->default('0.00');
            $table->decimal('tax_rate', 6, 2)->nullable();
            $table->decimal('tax_amount', 14, 2)->default('0.00');
            $table->decimal('grand_total', 14, 2)->default('0.00');
            $table->json('configuration');
            $table->json('customer_snapshot');
            $table->json('boat_snapshot');
            $table->text('terms_and_conditions')->nullable();
            $table->text('customer_notes')->nullable();
            $table->text('private_notes')->nullable();
            $table->string('access_token_hash', 64)->nullable()->index();
            $table->dateTime('issued_at')->nullable();
            $table->dateTime('accepted_at')->nullable();
            $table->dateTime('declined_at')->nullable();
            $table->dateTime('expired_at')->nullable();
            $table->dateTime('cancelled_at')->nullable();
            $table->dateTime('converted_at')->nullable();
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users', 'id', 'qt_created_by_fk')
                ->nullOnDelete();
            $table->foreignId('updated_by')
                ->nullable()
                ->constrained('users', 'id', 'qt_updated_by_fk')
                ->nullOnDelete();
            $table->timestamps();

            $table->index(['status', 'quotation_date'], 'qt_status_date_idx');
            $table->index(['customer_id', 'status'], 'qt_cust_status_idx');
            $table->index(['boat_model_id', 'status'], 'qt_model_status_idx');
            $table->index(['customization_request_id', 'created_at'], 'qt_req_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quotations');
    }
};
