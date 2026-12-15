<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Resources\Api\V1\Admin\AdminNotificationResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminNotificationController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $notifications = $user->notifications()
            ->latest()
            ->paginate($this->resolvePerPage($request));

        return $this->paginated(
            AdminNotificationResource::collection($notifications),
            'Notifications retrieved.',
        );
    }

    public function markAsRead(Request $request, string $id): JsonResponse
    {
        $notification = $request->user()
            ->notifications()
            ->where('id', $id)
            ->firstOrFail();

        if ($notification->read_at === null) {
            $notification->markAsRead();
        }

        return $this->success([
            'notification' => (new AdminNotificationResource($notification->fresh()))->resolve($request),
            'unread_count' => $request->user()->unreadNotifications()->count(),
        ], 'Notification marked as read.');
    }

    public function markAllAsRead(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return $this->success([
            'unread_count' => 0,
        ], 'All notifications marked as read.');
    }
}
