<?php

namespace App\Services\Admin;

use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AdminUserService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = isset($filters['status']) ? trim((string) $filters['status']) : '';

        return User::query()
            ->admins()
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('email', 'like', $like)
                        ->orWhere('phone_number', 'like', $like);
                });
            })
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Create a new Admin account. All system users created through the admin portal have role = 'admin'.
     *
     * @param  array<string, mixed>  $data
     */
    public function createUser(array $data): User
    {
        return DB::transaction(function () use ($data): User {
            return User::query()->create([
                'role' => User::ROLE_ADMIN,
                'name' => trim((string) $data['name']),
                'email' => strtolower(trim((string) $data['email'])),
                'phone_number' => isset($data['phone_number']) && trim((string) $data['phone_number']) !== ''
                    ? trim((string) $data['phone_number'])
                    : null,
                'password' => Hash::make((string) $data['password']),
                'is_active' => (bool) ($data['is_active'] ?? true),
                'email_verified_at' => now(),
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateUser(User $target, array $data, User $actor): User
    {
        $nextActive = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $target->is_active;

        $this->guardFinalActiveAdmin($target, $nextActive);

        if ($actor->id === $target->id && ! $nextActive) {
            throw ValidationException::withMessages([
                'is_active' => ['You cannot deactivate your own active Admin account.'],
            ]);
        }

        return DB::transaction(function () use ($target, $data, $nextActive): User {
            $deactivated = $target->is_active && ! $nextActive;
            $passwordChanged = isset($data['password']) && is_string($data['password']) && $data['password'] !== '';

            $updates = [
                'name' => trim((string) $data['name']),
                'email' => strtolower(trim((string) $data['email'])),
                'phone_number' => isset($data['phone_number']) && trim((string) $data['phone_number']) !== ''
                    ? trim((string) $data['phone_number'])
                    : null,
                'is_active' => $nextActive,
            ];

            if ($passwordChanged) {
                $updates['password'] = Hash::make((string) $data['password']);
            }

            $target->update($updates);

            if ($deactivated || $passwordChanged) {
                $target->tokens()->delete();
            }

            return $target->fresh();
        });
    }

    public function setActiveStatus(User $target, bool $active, User $actor): User
    {
        if ($actor->id === $target->id && ! $active) {
            throw ValidationException::withMessages([
                'is_active' => ['You cannot deactivate your own active Admin account.'],
            ]);
        }

        $this->guardFinalActiveAdmin($target, $active);

        $target->update(['is_active' => $active]);

        if (! $active) {
            $target->tokens()->delete();
        }

        return $target->fresh();
    }

    private function guardFinalActiveAdmin(User $target, bool $nextActive): void
    {
        if (! $target->isActiveAdmin() || $nextActive) {
            return;
        }

        $otherActiveAdmins = User::query()
            ->activeAdmins()
            ->where('id', '!=', $target->id)
            ->count();

        if ($otherActiveAdmins === 0) {
            throw ValidationException::withMessages([
                'is_active' => ['Cannot deactivate the final active Admin account.'],
            ]);
        }
    }
}
