<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class CreateAdminCommand extends Command
{
    protected $signature = 'boatcraft:create-admin
        {--name= : Full name for the Admin user}
        {--email= : Email address for the Admin user}
        {--password= : Password (min 10 chars; omit to enter interactively)}
        {--phone= : Optional contact phone number}';

    protected $description = 'Securely initialize a BoatCraft Admin account without duplicating or resetting existing accounts.';

    public function handle(): int
    {
        $name = $this->option('name') ?: $this->ask('Full Name', 'BoatCraft Admin');
        $email = $this->option('email') ?: $this->ask('Email Address');
        $phone = $this->option('phone');
        if ($phone === null && ! $this->option('email')) {
            $phone = $this->ask('Phone Number (optional)', '');
        }
        $phone = (string) ($phone ?? '');

        $normalizedEmail = strtolower(trim((string) $email));

        $existing = User::query()->where('email', $normalizedEmail)->first();
        if ($existing !== null) {
            $this->error("A user account with email [{$normalizedEmail}] already exists. Aborting without modifying credentials.");

            return self::FAILURE;
        }

        $password = $this->option('password');
        if (! is_string($password) || $password === '') {
            $password = $this->secret('Password (minimum 10 characters)');
            $confirmation = $this->secret('Confirm Password');

            if ($password !== $confirmation) {
                $this->error('Password confirmation does not match.');

                return self::FAILURE;
            }
        }

        $validator = Validator::make([
            'name' => trim((string) $name),
            'email' => $normalizedEmail,
            'password' => $password,
            'phone_number' => $phone !== '' ? trim($phone) : null,
        ], [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:10'],
            'phone_number' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9\s\-()]{7,20}$/'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        User::query()->create([
            'role' => User::ROLE_ADMIN,
            'name' => $validator->validated()['name'],
            'email' => $validator->validated()['email'],
            'phone_number' => $validator->validated()['phone_number'],
            'password' => Hash::make($validator->validated()['password']),
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        $this->info("Admin account created successfully for {$normalizedEmail}.");

        return self::SUCCESS;
    }
}
