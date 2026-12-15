<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')
                ->nullable()
                ->after('id')
                ->constrained('roles')
                ->nullOnDelete();
            $table->string('phone_number', 30)
                ->nullable()
                ->after('email');
            $table->boolean('is_active')
                ->default(true)
                ->after('password')
                ->index();
            $table->dateTime('last_login_at')
                ->nullable()
                ->after('remember_token');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('role_id');
            $table->dropIndex(['is_active']);
            $table->dropColumn(['phone_number', 'is_active', 'last_login_at']);
        });
    }
};
