import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { User } from '@/types';
import { Link, router } from '@inertiajs/react';
import { ChevronDown, LogOut, Settings, User as UserIcon } from 'lucide-react';
import { ReactNode } from 'react';

interface ProfileDropdownProps {
    user: User | null;
    side?: 'bottom' | 'top';
    align?: 'end' | 'start';
    trigger?: ReactNode;
}

export function ProfileDropdown({ user, side = 'bottom', align = 'end', trigger }: ProfileDropdownProps) {
    const handleLogout = () => {
        router.post('/admin/logout');
    };

    const initial = user?.name?.charAt(0)?.toUpperCase() ?? 'A';

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                {trigger ?? (
                    <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#0891B2] focus-visible:outline-none dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#092D40] text-xs font-bold text-white dark:bg-[#0891B2]">
                            {initial}
                        </div>
                        <div className="hidden min-w-0 sm:block">
                            <p className="max-w-[140px] truncate text-xs font-semibold text-slate-900 dark:text-white">{user?.name ?? 'Admin'}</p>
                            {user?.email && <p className="max-w-[140px] truncate text-[11px] text-slate-500 dark:text-slate-400">{user.email}</p>}
                        </div>
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                )}
            </DropdownMenuTrigger>

            <DropdownMenuContent side={side} align={align} className="w-56 dark:border-slate-800 dark:bg-slate-900">
                <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user?.name}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href="/admin/profile" className="cursor-pointer">
                        <UserIcon className="mr-2 h-4 w-4" />
                        My Profile
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href="/admin/settings" className="cursor-pointer">
                        <Settings className="mr-2 h-4 w-4" />
                        Account Settings
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-rose-600 focus:text-rose-600 dark:text-rose-400">
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
