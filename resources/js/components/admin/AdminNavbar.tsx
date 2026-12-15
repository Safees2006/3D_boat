import { NotificationDropdown } from '@/components/admin/NotificationDropdown';
import { ProfileDropdown } from '@/components/admin/ProfileDropdown';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { AdminContext, BreadcrumbItem, User } from '@/types';
import { Link, router } from '@inertiajs/react';
import { Menu, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminNavbarProps {
    title?: string;
    breadcrumbs: BreadcrumbItem[];
    collapsed: boolean;
    onToggleCollapse: () => void;
    onOpenMobile: () => void;
    user: User | null;
    admin: AdminContext | null;
}

export function AdminNavbar({ title, breadcrumbs, collapsed, onToggleCollapse, onOpenMobile, user, admin }: AdminNavbarProps) {
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    const handleQuickSearch = (e: FormEvent) => {
        e.preventDefault();
        const q = searchTerm.trim();
        setSearchOpen(false);
        setSearchTerm('');
        router.get('/admin/customization-requests', q ? { search: q } : {});
    };

    return (
        <>
            <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <button
                        type="button"
                        onClick={onOpenMobile}
                        aria-label="Open mobile navigation"
                        className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                        <Menu className="h-5 w-5" />
                    </button>

                    <button
                        type="button"
                        onClick={onToggleCollapse}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        className="hidden rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:inline-flex dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                        {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
                    </button>

                    <div className="min-w-0">
                        {breadcrumbs.length > 0 && (
                            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                {breadcrumbs.map((crumb, idx) => (
                                    <span key={`${crumb.href}-${idx}`} className="flex items-center gap-1.5 truncate">
                                        {idx > 0 && <span>/</span>}
                                        <Link
                                            href={crumb.href}
                                            className={`truncate hover:text-[#126B9A] dark:hover:text-sky-300 ${
                                                idx === breadcrumbs.length - 1 ? 'font-medium text-slate-700 dark:text-slate-200' : ''
                                            }`}
                                        >
                                            {crumb.title}
                                        </Link>
                                    </span>
                                ))}
                            </nav>
                        )}
                        {title && <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-white">{title}</h1>}
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-2.5">
                    <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        aria-label="Search customization requests"
                        title="Search customization requests"
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[#0891B2] focus-visible:outline-none sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                        <Search className="h-4 w-4 text-slate-400" />
                        <span className="hidden md:inline">Search requests...</span>
                    </button>

                    <ThemeToggle />

                    <NotificationDropdown unreadCount={admin?.unreadNotificationsCount ?? 0} notifications={admin?.notifications ?? []} />

                    <ProfileDropdown user={user} />
                </div>
            </header>

            <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
                <DialogContent className="sm:max-w-md dark:border-slate-800 dark:bg-slate-950">
                    <DialogHeader>
                        <DialogTitle className="text-base dark:text-white">Search Customization Requests</DialogTitle>
                        <DialogDescription className="text-xs dark:text-slate-400">
                            Enter a reference number (e.g. BC-2026-000001), customer name, phone number, or boat name.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleQuickSearch} className="space-y-3 pt-1">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                autoFocus
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Search reference, customer, phone..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button type="button" size="sm" variant="outline" onClick={() => setSearchOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" size="sm" className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                                Search Requests
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
