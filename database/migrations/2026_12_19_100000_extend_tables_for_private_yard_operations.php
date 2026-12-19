<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->text('notes')->nullable()->after('address');
        });

        Schema::table('boat_customization_drafts', function (Blueprint $table) {
            $table->string('reference_number', 32)->nullable()->unique()->after('id');
            $table->string('status', 24)->default('draft')->index()->after('model_version');
            $table->text('notes')->nullable()->after('status');
            $table->string('preview_image_path')->nullable()->after('notes');
            $table->foreignId('created_by')
                ->nullable()
                ->after('preview_image_path')
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('updated_by')
                ->nullable()
                ->after('created_by')
                ->constrained('users')
                ->nullOnDelete();
            $table->dateTime('archived_at')->nullable()->after('expires_at');
        });

        // Non-destructively assign unique DES references to any pre-existing draft rows.
        DB::table('boat_customization_drafts')
            ->whereNull('reference_number')
            ->orderBy('id')
            ->get(['id', 'created_at'])
            ->each(function ($row): void {
                $year = $row->created_at ? date('Y', strtotime((string) $row->created_at)) : now()->format('Y');
                DB::table('boat_customization_drafts')
                    ->where('id', $row->id)
                    ->update([
                        'reference_number' => sprintf('DES-%s-%06d', $year, (int) $row->id),
                    ]);
            });

        Schema::table('customization_request_assets', function (Blueprint $table) {
            $table->string('display_name', 120)->nullable()->after('asset_type');
            $table->boolean('is_library_logo')->default(false)->index()->after('preview_angle');
            $table->boolean('is_active')->default(true)->after('is_library_logo');
            $table->foreignId('uploaded_by')
                ->nullable()
                ->after('user_id')
                ->constrained('users')
                ->nullOnDelete();
        });

        // Make quotation & legacy customization_request links nullable on orders so Admin
        // can create confirmed orders directly from Approved Saved Designs while keeping
        // existing quotation-converted orders intact.
        if (DB::getDriverName() !== 'sqlite') {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropForeign('ord_quotation_fk');
                $table->dropForeign('ord_qrev_fk');
                $table->dropForeign('ord_req_fk');
            });
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedBigInteger('quotation_id')->nullable()->change();
            $table->unsignedBigInteger('quotation_revision_id')->nullable()->change();
            $table->unsignedBigInteger('customization_request_id')->nullable()->change();
        });

        Schema::table('orders', function (Blueprint $table) {
            if (DB::getDriverName() !== 'sqlite') {
                $table->foreign('quotation_id', 'ord_quotation_fk')
                    ->references('id')
                    ->on('quotations')
                    ->restrictOnDelete();
                $table->foreign('quotation_revision_id', 'ord_qrev_fk')
                    ->references('id')
                    ->on('quotation_revisions')
                    ->restrictOnDelete();
                $table->foreign('customization_request_id', 'ord_req_fk')
                    ->references('id')
                    ->on('customization_requests')
                    ->restrictOnDelete();
            }

            $table->foreignId('boat_customization_draft_id')
                ->nullable()
                ->after('customization_request_id')
                ->constrained('boat_customization_drafts', 'id', 'ord_draft_fk')
                ->nullOnDelete();
            $table->string('design_reference', 32)->nullable()->index()->after('boat_customization_draft_id');
            $table->string('preview_image_path')->nullable()->after('design_reference');
            $table->decimal('advance_payment', 14, 2)->default('0.00')->after('grand_total');
            $table->decimal('remaining_balance', 14, 2)->default('0.00')->after('advance_payment');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign('ord_draft_fk');
            $table->dropColumn([
                'boat_customization_draft_id',
                'design_reference',
                'preview_image_path',
                'advance_payment',
                'remaining_balance',
            ]);
        });

        Schema::table('customization_request_assets', function (Blueprint $table) {
            $table->dropConstrainedForeignId('uploaded_by');
            $table->dropColumn(['display_name', 'is_library_logo', 'is_active']);
        });

        Schema::table('boat_customization_drafts', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by');
            $table->dropConstrainedForeignId('updated_by');
            $table->dropColumn([
                'reference_number',
                'status',
                'notes',
                'preview_image_path',
                'archived_at',
            ]);
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->dropColumn('notes');
        });
    }
};
