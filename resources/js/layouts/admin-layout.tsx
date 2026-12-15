import { AdminNavbar } from '@/components/admin/AdminNavbar';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { BreadcrumbItem, SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { ReactNode, useEffect, useState } from 'react';

interface AdminLayoutProps {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
    title?: string;
}

export default function AdminLayout({ children, breadcrumbs = [], title }: AdminLayoutProps) {
    const page = usePage<SharedData>();
    const { auth, admin, flash } = page.props;
    const currentUrl = page.url.split('?')[0];

    const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('boatcraft_admin_sidebar_collapsed') === '1';
    });
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

    useEffect(() => {
        setMobileSidebarOpen(false);
    }, [currentUrl]);

    const toggleSidebarCollapse = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('boatcraft_admin_sidebar_collapsed', next ? '1' : '0');
            return next;
        });
    };

    return (
        <div className="flex h-dvh w-full overflow-hidden bg-[#F4F7FA] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
            <AdminSidebar
                currentUrl={currentUrl}
                collapsed={sidebarCollapsed}
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                user={auth.user}
                admin={admin}
            />

            <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <AdminNavbar
                    title={title}
                    breadcrumbs={breadcrumbs}
                    collapsed={sidebarCollapsed}
                    onToggleCollapse={toggleSidebarCollapse}
                    onOpenMobile={() => setMobileSidebarOpen(true)}
                    user={auth.user}
                    admin={admin}
                />

                <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6">
                    {flash?.success && (
                        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200">
                            {flash.success}
                        </div>
                    )}
                    {flash?.error && (
                        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200">
                            {flash.error}
                        </div>
                    )}

                    <div className="min-w-0">{children}</div>
                </main>
            </div>
        </div>
    );
}
