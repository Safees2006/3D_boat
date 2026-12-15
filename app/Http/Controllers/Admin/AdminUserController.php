<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminUserRequest;
use App\Http\Requests\Admin\StoreAdminUserRequest;
use App\Http\Requests\Admin\UpdateAdminUserRequest;
use App\Http\Requests\Admin\UpdateAdminUserStatusRequest;
use App\Models\User;
use App\Services\Admin\AdminUserService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminUserController extends Controller
{
    public function __construct(
        private AdminUserService $userService,
    ) {}

    public function index(IndexAdminUserRequest $request): Response
    {
        $this->authorize('viewAny', User::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);

        $users = $this->userService->paginate($validated, $perPage)->through(
            fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phoneNumber' => $user->phone_number,
                'isActive' => (bool) $user->is_active,
                'lastLoginAt' => $user->last_login_at?->toIso8601String(),
                'createdAt' => $user->created_at?->toIso8601String(),
            ],
        );

        return Inertia::render('admin/users/index', [
            'users' => $users,
            'filters' => [
                'search' => $validated['search'] ?? '',
                'status' => $validated['status'] ?? '',
            ],
        ]);
    }

    public function store(StoreAdminUserRequest $request): RedirectResponse
    {
        $this->authorize('create', User::class);

        $created = $this->userService->createUser($request->validated());

        return back()->with('success', "Admin user {$created->name} created successfully.");
    }

    public function update(UpdateAdminUserRequest $request, int $id): RedirectResponse
    {
        $target = User::query()->admins()->findOrFail($id);
        $this->authorize('update', $target);

        $updated = $this->userService->updateUser($target, $request->validated(), $request->user());

        return back()->with('success', "Admin user {$updated->name} updated successfully.");
    }

    public function updateStatus(UpdateAdminUserStatusRequest $request, int $id): RedirectResponse
    {
        $target = User::query()->admins()->findOrFail($id);
        $this->authorize('updateStatus', $target);

        $updated = $this->userService->setActiveStatus(
            $target,
            (bool) $request->validated()['is_active'],
            $request->user(),
        );

        return back()->with(
            'success',
            $updated->is_active
                ? "{$updated->name} has been activated."
                : "{$updated->name} has been deactivated and active API tokens revoked.",
        );
    }
}
