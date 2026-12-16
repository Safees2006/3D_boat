import { NotificationDropdown } from '@/components/admin/NotificationDropdown';
import { ProfileDropdown } from '@/components/admin/ProfileDropdown';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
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
                    <div className="lg:hidden">
                        <Button
                            label="Open mobile navigation"
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            icon={<Menu className="h-5 w-5" />}
                            onClick={onOpenMobile}
                        />
                    </div>

                    <div className="hidden lg:inline-flex">
                        <Button
                            label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            tooltip={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            icon={collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
                            onClick={onToggleCollapse}
                        />
                    </div>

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
                    <Button
                        label="Search requests..."
                        tooltip="Search customization requests"
                        variant="secondary"
                        size="sm"
                        icon={<Search className="h-4 w-4" />}
                        onClick={() => setSearchOpen(true)}
                    />

                    <ThemeToggle />

                    <NotificationDropdown unreadCount={admin?.unreadNotificationsCount ?? 0} notifications={admin?.notifications ?? []} />

                    <ProfileDropdown user={user} />
                </div>
            </header>

            <Dialog isOpen={searchOpen} onOpenChange={setSearchOpen} width={440} purpose="form" padding={0}>
                <DialogHeader
                    title="Search Customization Requests"
                    subtitle="Enter a reference number (e.g. BC-2026-000001), customer name, phone number, or boat name."
                    hasDivider
                    onOpenChange={setSearchOpen}
                />

                <form onSubmit={handleQuickSearch} className="space-y-4 px-5 py-4">
                    <TextInput
                        label="Search requests"
                        isLabelHidden
                        hasAutoFocus
                        hasClear
                        startIcon={<Search className="h-4 w-4" />}
                        value={searchTerm}
                        onChange={setSearchTerm}
                        placeholder="Search reference, customer, phone..."
                    />
                    <div className="flex justify-end gap-2">
                        <Button label="Cancel" variant="secondary" size="sm" onClick={() => setSearchOpen(false)} />
                        <Button label="Search Requests" type="submit" variant="primary" size="sm" />
                    </div>
                </form>
            </Dialog>
        </>
    );
}
