<?php

namespace App\Http\Controllers\Api\V1;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerNotificationController extends ApiController
{
    /**
     * Paginated list of customer-visible notifications for the authenticated customer.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Unauthenticated.', 401);
        }

        if ($user->isAdmin() || ! $user->is_active) {
            return $this->error('Unauthorized.', 403);
        }

        $unreadOnly = filter_var($request->query('unread', false), FILTER_VALIDATE_BOOLEAN);

        $notifications = $user->notifications()
            ->when($unreadOnly, fn ($q) => $q->whereNull('read_at'))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString()
            ->through(fn ($n) => [
                'id' => $n->id,
                'type' => $n->data['type'] ?? 'notification',
                'data' => $n->data,
                'read_at' => $n->read_at?->toIso8601String(),
                'created_at' => $n->created_at?->toIso8601String(),
            ]);

        return $this->paginated($notifications, 'Customer notifications retrieved.');
    }

    /**
     * Return the current unread notification count for the authenticated customer.
     */
    public function unreadCount(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Unauthenticated.', 401);
        }

        if ($user->isAdmin() || ! $user->is_active) {
            return $this->error('Unauthorized.', 403);
        }

        return $this->success([
            'unread_count' => $user->unreadNotifications()->count(),
        ], 'Unread notification count retrieved.');
    }

    /**
     * Mark a single notification owned by the authenticated customer as read.
     */
    public function markRead(Request $request, string $notification): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Unauthenticated.', 401);
        }

        if ($user->isAdmin() || ! $user->is_active) {
            return $this->error('Unauthorized.', 403);
        }

        $record = $user->notifications()->where('id', $notification)->firstOrFail();
        if ($record->read_at === null) {
            $record->markAsRead();
        }

        return $this->success([
            'id' => $record->id,
            'read_at' => $record->read_at?->toIso8601String(),
            'unread_count' => $user->unreadNotifications()->count(),
        ], 'Notification marked as read.');
    }

    /**
     * Mark all unread notifications for the authenticated customer as read.
     */
    public function markAllRead(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Unauthenticated.', 401);
        }

        if ($user->isAdmin() || ! $user->is_active) {
            return $this->error('Unauthorized.', 403);
        }

        $user->unreadNotifications->markAsRead();

        return $this->success([
            'unread_count' => 0,
        ], 'All notifications marked as read.');
    }
}
