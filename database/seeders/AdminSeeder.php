<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    /**
     * Initialize an Admin account from environment variables without
     * hardcoding credentials, duplicating records, or resetting existing passwords.
     */
    public function run(): void
    {
        $email = config('boatcraft.admin.email');
        $password = config('boatcraft.admin.password');
        $name = config('boatcraft.admin.name', 'BoatCraft Admin');
        $phone = config('boatcraft.admin.phone_number');

        if (! is_string($email) || trim($email) === '' || ! is_string($password) || trim($password) === '') {
            if ($this->command) {
                $this->command->warn(
                    'AdminSeeder skipped: set BOATCRAFT_ADMIN_EMAIL and BOATCRAFT_ADMIN_PASSWORD in .env, or run "php artisan boatcraft:create-admin".',
                );
            }

            return;
        }

        $normalizedEmail = strtolower(trim($email));
        $existing = User::query()->where('email', $normalizedEmail)->first();

        if ($existing !== null) {
            if (! $existing->isAdmin()) {
                $existing->forceFill([
                    'role' => User::ROLE_ADMIN,
                    'is_active' => true,
                ])->save();
            }

            if ($this->command) {
                $this->command->info("Admin account already exists for {$normalizedEmail}; existing password preserved.");
            }

            return;
        }

        User::query()->create([
            'role' => User::ROLE_ADMIN,
            'name' => trim((string) $name) ?: 'BoatCraft Admin',
            'email' => $normalizedEmail,
            'phone_number' => is_string($phone) && trim($phone) !== '' ? trim($phone) : null,
            'password' => Hash::make($password),
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        if ($this->command) {
            $this->command->info("Initialized Admin account for {$normalizedEmail}.");
        }
    }
}
