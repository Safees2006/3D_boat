<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customization_requests', function (Blueprint $table) {
            $table->foreignId('assigned_to')
                ->nullable()
                ->after('status')
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('reviewed_by')
                ->nullable()
                ->after('assigned_to')
                ->constrained('users')
                ->nullOnDelete();
            $table->dateTime('reviewed_at')
                ->nullable()
                ->after('reviewed_by');
            $table->foreignId('approved_by')
                ->nullable()
                ->after('reviewed_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->dateTime('approved_at')
                ->nullable()
                ->after('approved_by');
            $table->foreignId('rejected_by')
                ->nullable()
                ->after('approved_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->dateTime('rejected_at')
                ->nullable()
                ->after('rejected_by');
            $table->foreignId('cancelled_by')
                ->nullable()
                ->after('rejected_at')
                ->constrained('users')
                ->nullOnDelete();
            $table->dateTime('cancelled_at')
                ->nullable()
                ->after('cancelled_by');

            $table->index(['assigned_to', 'status'], 'cr_assigned_status_idx');
        });
    }

    public function down(): void
    {
        Schema::table('customization_requests', function (Blueprint $table) {
            $table->dropIndex('cr_assigned_status_idx');
            $table->dropConstrainedForeignId('cancelled_by');
            $table->dropConstrainedForeignId('rejected_by');
            $table->dropConstrainedForeignId('approved_by');
            $table->dropConstrainedForeignId('reviewed_by');
            $table->dropConstrainedForeignId('assigned_to');
            $table->dropColumn([
                'reviewed_at',
                'approved_at',
                'rejected_at',
                'cancelled_at',
            ]);
        });
    }
};
