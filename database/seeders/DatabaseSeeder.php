<?php

namespace Database\Seeders;

use App\Models\User;
// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->seedUser('Test User', 'test@example.com', 'password');
        $this->seedUser('Muhammed Safees', 'muhammedsafees54@gmail.com', 'safees@123');

        $this->call([
            AdminSeeder::class,
            BoatCatalogueSeeder::class,
            DynamicDesignSeeder::class,
        ]);
    }

    private function seedUser(string $name, string $email, string $password): void
    {
        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
            ],
        );

        if (! $user->hasVerifiedEmail()) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }
    }
}
