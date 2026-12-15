<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boat_models', function (Blueprint $table) {
            if (! Schema::hasColumn('boat_models', 'capacity')) {
                $table->string('capacity', 120)->nullable()->after('material');
            }
            if (! Schema::hasColumn('boat_models', 'engine_compatibility')) {
                $table->string('engine_compatibility', 255)->nullable()->after('capacity');
            }
        });
    }

    public function down(): void
    {
        Schema::table('boat_models', function (Blueprint $table) {
            if (Schema::hasColumn('boat_models', 'engine_compatibility')) {
                $table->dropColumn('engine_compatibility');
            }
            if (Schema::hasColumn('boat_models', 'capacity')) {
                $table->dropColumn('capacity');
            }
        });
    }
};
