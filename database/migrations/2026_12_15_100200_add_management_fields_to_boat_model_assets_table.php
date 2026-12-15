<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boat_model_assets', function (Blueprint $table) {
            if (! Schema::hasColumn('boat_model_assets', 'uploaded_by')) {
                $table->foreignId('uploaded_by')
                    ->nullable()
                    ->after('boat_model_id')
                    ->constrained('users')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('boat_model_assets', 'file_size')) {
                $table->unsignedBigInteger('file_size')->nullable()->after('glb_path');
            }
            if (! Schema::hasColumn('boat_model_assets', 'orientation')) {
                $table->json('orientation')->nullable()->after('file_size');
            }
            if (! Schema::hasColumn('boat_model_assets', 'scale')) {
                $table->decimal('scale', 8, 4)->default(1.0)->after('orientation');
            }
            if (! Schema::hasColumn('boat_model_assets', 'inspection_metadata')) {
                $table->json('inspection_metadata')->nullable()->after('customization_schema');
            }
        });
    }

    public function down(): void
    {
        Schema::table('boat_model_assets', function (Blueprint $table) {
            if (Schema::hasColumn('boat_model_assets', 'inspection_metadata')) {
                $table->dropColumn('inspection_metadata');
            }
            if (Schema::hasColumn('boat_model_assets', 'scale')) {
                $table->dropColumn('scale');
            }
            if (Schema::hasColumn('boat_model_assets', 'orientation')) {
                $table->dropColumn('orientation');
            }
            if (Schema::hasColumn('boat_model_assets', 'file_size')) {
                $table->dropColumn('file_size');
            }
            if (Schema::hasColumn('boat_model_assets', 'uploaded_by')) {
                $table->dropConstrainedForeignId('uploaded_by');
            }
        });
    }
};
