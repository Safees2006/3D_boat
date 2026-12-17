<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\Auth\MobileForgotPasswordRequest;
use App\Http\Requests\Api\V1\Auth\MobileLoginRequest;
use App\Http\Requests\Api\V1\Auth\MobileRegisterRequest;
use App\Http\Requests\Api\V1\Auth\MobileResetPasswordRequest;
use App\Http\Requests\Api\V1\Auth\UpdateMobileProfileRequest;
use App\Http\Resources\Api\V1\CustomerUserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CustomerAuthController extends ApiController
{
    public function register(MobileRegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::query()->create([
            'role' => User::ROLE_CUSTOMER,
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'phone_number' => isset($validated['phone_number']) && trim($validated['phone_number']) !== ''
                ? trim($validated['phone_number'])
                : null,
            'password' => $validated['password'],
            'is_active' => true,
            'last_login_at' => now(),
        ]);

        $expiresAt = now()->addDays(max(1, (int) config('boatcraft.mobile_token_expiration_days', 30)));
        $deviceName = trim((string) ($validated['device_name'] ?? 'BoatCraft Mobile')) ?: 'BoatCraft Mobile';
        $token = $user->createToken($deviceName, ['customer'], $expiresAt);

        return $this->created([
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => new CustomerUserResource($user->loadMissing('customerProfile')),
        ], 'Customer account registered.');
    }

    public function login(MobileLoginRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $email = strtolower(trim($validated['email']));

        /** @var User|null $user */
        $user = User::query()->where('email', $email)->first();

        if ($user === null || ! Hash::check($validated['password'], (string) $user->password)) {
            throw ValidationException::withMessages([
                'email' => [__('auth.failed')],
            ]);
        }

        if ($user->isAdmin()) {
            return $this->error('Administrator accounts must sign in through the Admin Web Portal.', 403);
        }

        if (! $user->is_active) {
            return $this->error('This account has been deactivated. Contact BoatCraft support.', 403);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        $expiresAt = now()->addDays(max(1, (int) config('boatcraft.mobile_token_expiration_days', 30)));
        $deviceName = trim((string) ($validated['device_name'] ?? 'BoatCraft Mobile')) ?: 'BoatCraft Mobile';
        $token = $user->createToken($deviceName, ['customer'], $expiresAt);

        $user->load('customerProfile')
            ->loadCount([
                'customizationDrafts' => fn ($q) => $q->where('expires_at', '>', now()),
                'customizationRequests',
                'unreadNotifications',
            ]);

        return $this->success([
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => new CustomerUserResource($user),
        ], 'Signed in successfully.');
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user();
        if ($user === null) {
            return $this->error('Unauthenticated.', 401);
        }

        if ($user->isAdmin()) {
            return $this->error('Administrator accounts cannot access customer mobile auth endpoints.', 403);
        }

        if (! $user->is_active) {
            $user->currentAccessToken()?->delete();

            return $this->error('This account has been deactivated.', 403);
        }

        $user->load('customerProfile')
            ->loadCount([
                'customizationDrafts' => fn ($q) => $q->where('expires_at', '>', now()),
                'customizationRequests',
                'unreadNotifications',
            ]);

        return $this->success(
            new CustomerUserResource($user),
            'Customer profile retrieved.',
        );
    }

    public function updateProfile(UpdateMobileProfileRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        if ($user->isAdmin() || ! $user->is_active) {
            return $this->error('Unauthorized.', 403);
        }

        $validated = $request->validated();
        $email = strtolower(trim($validated['email']));
        $emailChanged = $email !== strtolower($user->email);

        $user->fill([
            'name' => trim($validated['name']),
            'email' => $email,
            'phone_number' => isset($validated['phone_number']) && trim($validated['phone_number']) !== ''
                ? trim($validated['phone_number'])
                : null,
        ]);

        if ($emailChanged) {
            $user->email_verified_at = null;
        }
        $user->save();

        if ($user->customerProfile !== null) {
            $profileUpdates = [
                'full_name' => $user->name,
                'email' => $user->email,
            ];
            if ($user->phone_number !== null) {
                $profileUpdates['phone_number'] = $user->phone_number;
            }
            if (array_key_exists('address', $validated)) {
                $profileUpdates['address'] = $validated['address'] !== null && trim($validated['address']) !== ''
                    ? trim($validated['address'])
                    : null;
            }
            $user->customerProfile->update($profileUpdates);
        }

        $user->load('customerProfile')
            ->loadCount([
                'customizationDrafts' => fn ($q) => $q->where('expires_at', '>', now()),
                'customizationRequests',
                'unreadNotifications',
            ]);

        return $this->success(
            new CustomerUserResource($user),
            'Customer profile updated.',
        );
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return $this->success(null, 'Signed out successfully.');
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()?->tokens()->delete();

        return $this->success(null, 'Signed out from all devices.');
    }

    public function forgotPassword(MobileForgotPasswordRequest $request): JsonResponse
    {
        $email = strtolower(trim($request->validated('email')));
        $user = User::query()
            ->where('email', $email)
            ->where('role', User::ROLE_CUSTOMER)
            ->where('is_active', true)
            ->first();

        if ($user !== null) {
            Password::sendResetLink(['email' => $email]);
        }

        return $this->success(
            null,
            'If an active customer account exists for that email address, a password reset link has been sent.',
        );
    }

    public function resetPassword(MobileResetPasswordRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $email = strtolower(trim($validated['email']));

        $candidate = User::query()->where('email', $email)->first();
        if ($candidate !== null && ($candidate->isAdmin() || ! $candidate->is_active)) {
            return $this->error('Password reset is not available for this account through the mobile API.', 403);
        }

        $status = Password::reset(
            [
                'email' => $email,
                'password' => $validated['password'],
                'password_confirmation' => $validated['password'],
                'token' => $validated['token'],
            ],
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => [__($status)],
            ]);
        }

        return $this->success(null, 'Password has been reset successfully.');
    }
}
