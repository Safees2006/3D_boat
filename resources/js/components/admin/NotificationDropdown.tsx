import { Button } from '@astryxdesign/core/Button';
import { Popover } from '@astryxdesign/core/Popover';
import { AdminNotificationItem } from '@/types';
import { router } from '@inertiajs/react';
import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';

interface NotificationDropdownProps {
    unreadCount: number;
    notifications: AdminNotificationItem[];
}

export function NotificationDropdown({ unreadCount, notifications }: NotificationDropdownProps) {
    const [open, setOpen] = useState(false);

    const handleNotificationClick = (id: string, actionUrl?: string) => {
        setOpen(false);
        router.patch(
            `/admin/notifications/${id}/read`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (actionUrl) {
                        router.visit(actionUrl);
                    }
                },
            },
        );
    };

    const handleMarkAllRead = () => {
        router.post('/admin/notifications/read-all', {}, { preserveScroll: true });
    };

    return (
        <Popover
            isOpen={open}
            onOpenChange={setOpen}
            placement="below"
            alignment="end"
            width={360}
            padding={0}
            label="Admin notifications"
            content={
                <div>
                    <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            Notifications ({unreadCount} unread)
                        </span>
                        {unreadCount > 0 && (
                            <Button
                                label="Mark all as read"
                                size="sm"
                                variant="ghost"
                                icon={<CheckCheck className="h-3.5 w-3.5" />}
                                onClick={handleMarkAllRead}
                            />
                        )}
                    </div>

                    {notifications.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            No new customization request notifications.
                        </div>
                    ) : (
                        <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                            {notifications.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => handleNotificationClick(item.id, item.data.action_url)}
                                    className={`flex w-full flex-col gap-0.5 px-3.5 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/70 ${
                                        item.readAt === null ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                            {item.data.title ?? 'Customization Request'}
                                        </span>
                                        {item.readAt === null && <span className="h-2 w-2 shrink-0 rounded-full bg-[#0891B2]" />}
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.data.message}</p>
                                    {item.createdAt && (
                                        <span className="text-[11px] text-slate-400">
                                            {new Date(item.createdAt).toLocaleString()}
                                        </span>
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            }
        >
            <button
                type="button"
                aria-label="Admin notifications"
                title="Notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#0891B2] focus-visible:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#F59E0B] px-1 text-[10px] font-bold text-slate-950">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>
        </Popover>
    );
}
