<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminUserRequest;
use App\Http\Requests\Admin\StoreAdminUserRequest;
use App\Http\Requests\Admin\UpdateAdminUserRequest;
use App\Http\Requests\Admin\UpdateAdminUserStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminUserResource;
use App\Models\User;
use App\Services\Admin\AdminUserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminUserController extends ApiController
{
    public function __construct(
        private AdminUserService $userService,
    ) {}

    public function index(IndexAdminUserRequest $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);

        $paginator = $this->userService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminUserResource::collection($paginator),
            'System users retrieved.',
        );
    }

    public function store(StoreAdminUserRequest $request): JsonResponse
    {
        $this->authorize('create', User::class);

        $user = $this->userService->createUser($request->validated());

        return $this->created(
            new AdminUserResource($user),
            'System user created.',
        );
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $target = User::query()
            ->admins()
            ->findOrFail($id);

        $this->authorize('view', $target);

        return $this->success(
            new AdminUserResource($target),
            'System user retrieved.',
        );
    }

    public function update(UpdateAdminUserRequest $request, int $id): JsonResponse
    {
        $target = User::query()->admins()->findOrFail($id);
        $this->authorize('update', $target);

        $updated = $this->userService->updateUser($target, $request->validated(), $request->user());

        return $this->success(
            new AdminUserResource($updated),
            'System user updated.',
        );
    }

    public function updateStatus(UpdateAdminUserStatusRequest $request, int $id): JsonResponse
    {
        $target = User::query()->admins()->findOrFail($id);
        $this->authorize('updateStatus', $target);

        $updated = $this->userService->setActiveStatus(
            $target,
            (bool) $request->validated()['is_active'],
            $request->user(),
        );

        return $this->success(
            new AdminUserResource($updated),
            $updated->is_active ? 'System user activated.' : 'System user deactivated.',
        );
    }
}
