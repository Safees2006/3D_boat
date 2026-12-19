import { ProfileDropdown } from '@/components/admin/ProfileDropdown';
import { SidebarDropdown, SidebarSubItemConfig } from '@/components/admin/SidebarDropdown';
import { SidebarItem } from '@/components/admin/SidebarItem';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { AdminContext, User } from '@/types';
import { Link, router } from '@inertiajs/react';
import {
    Anchor,
    BookmarkCheck,
    Box,
    Compass,
    FolderKanban,
    Image,
    Layers,
    LayoutDashboard,
    LogOut,
    LucideIcon,
    MoreVertical,
    PackageCheck,
    Palette,
    Puzzle,
    Settings,
    ShieldCheck,
    Ship,
    Sticker,
    Users,
    X,
} from 'lucide-react';

export const ADMIN_SIDEBAR_DIMENSIONS = {
    expandedWidthClass: 'w-64 min-w-64 max-w-64',
    collapsedWidthClass: 'w-[72px] min-w-[72px] max-w-[72px]',
    mobileWidthClass: 'w-72 min-w-72 max-w-72',
} as const;

interface AdminSidebarItemConfig {
    type: 'link';
    title: string;
    href: string;
    matchPrefix: string;
    icon: LucideIcon;
    implemented: boolean;
}

interface AdminSidebarDropdownConfig {
    type: 'dropdown';
    title: string;
    icon: LucideIcon;
    children: SidebarSubItemConfig[];
}

interface AdminSidebarGroupConfig {
    heading: string;
    items: Array<AdminSidebarItemConfig | AdminSidebarDropdownConfig>;
}

const ADMIN_SIDEBAR_GROUPS: AdminSidebarGroupConfig[] = [
    {
        heading: 'Main Menu',
        items: [
            {
                type: 'link',
                title: 'Dashboard',
                href: '/admin/dashboard',
                matchPrefix: '/admin/dashboard',
                icon: LayoutDashboard,
                implemented: true,
            },
            {
                type: 'link',
                title: 'New Customization',
                href: '/admin/studio?fresh=1',
                matchPrefix: '/admin/studio',
                icon: Compass,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Saved Designs',
                href: '/admin/saved-designs',
                matchPrefix: '/admin/saved-designs',
                icon: BookmarkCheck,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Customers',
                href: '/admin/customers',
                matchPrefix: '/admin/customers',
                icon: Users,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Orders',
                href: '/admin/orders',
                matchPrefix: '/admin/orders',
                icon: PackageCheck,
                implemented: true,
            },
        ],
    },
    {
        heading: 'Boat Management',
        items: [
            {
                type: 'link',
                title: 'Boat Categories',
                href: '/admin/boat-categories',
                matchPrefix: '/admin/boat-categories',
                icon: FolderKanban,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Boat Models',
                href: '/admin/boat-models',
                matchPrefix: '/admin/boat-models',
                icon: Ship,
                implemented: true,
            },
            {
                type: 'link',
                title: '3D Models',
                href: '/admin/3d-models',
                matchPrefix: '/admin/3d-models',
                icon: Box,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Customizable Parts',
                href: '/admin/customizable-parts',
                matchPrefix: '/admin/customizable-parts',
                icon: Puzzle,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Colours',
                href: '/admin/colours',
                matchPrefix: '/admin/colours',
                icon: Palette,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Design Patterns',
                href: '/admin/design-patterns',
                matchPrefix: '/admin/design-patterns',
                icon: Layers,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Stickers',
                href: '/admin/stickers',
                matchPrefix: '/admin/stickers',
                icon: Sticker,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Logos',
                href: '/admin/logos',
                matchPrefix: '/admin/logos',
                icon: Image,
                implemented: true,
            },
        ],
    },
    {
        heading: 'System',
        items: [
            {
                type: 'link',
                title: 'System Users',
                href: '/admin/users',
                matchPrefix: '/admin/users',
                icon: ShieldCheck,
                implemented: true,
            },
            {
                type: 'link',
                title: 'Settings',
                href: '/admin/settings',
                matchPrefix: '/admin/settings',
                icon: Settings,
                implemented: true,
            },
        ],
    },
];

interface AdminSidebarProps {
    currentUrl: string;
    collapsed: boolean;
    mobileOpen: boolean;
    onCloseMobile: () => void;
    user: User | null;
    admin?: AdminContext | null;
}

export function AdminSidebar({ currentUrl, collapsed, mobileOpen, onCloseMobile, user }: AdminSidebarProps) {
    const visibleGroups = ADMIN_SIDEBAR_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => {
            if (item.type === 'link') {
                return item.implemented;
            }
            return item.children.length > 0;
        }),
    })).filter((group) => group.items.length > 0);

    const isItemActive = (matchPrefix: string) => {
        if (matchPrefix === '/admin/settings') {
            return currentUrl === '/admin/settings' || currentUrl === '/admin/profile';
        }
        return currentUrl === matchPrefix || currentUrl.startsWith(`${matchPrefix}/`);
    };

    const handleLogout = () => {
        router.post('/admin/logout');
    };

    const renderSidebarBody = (isCollapsed: boolean) => (
            <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
                    <Link href="/admin/dashboard" className={`flex items-center gap-2.5 overflow-hidden ${isCollapsed ? 'mx-auto' : ''}`}>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0891B2] text-white shadow-xs">
                            <Anchor className="h-5 w-5" />
                        </div>
                        {!isCollapsed && (
                            <div className="min-w-0">
                                <p className="truncate text-sm font-bold tracking-tight text-white">BoatCraft</p>
                                <p className="truncate text-[11px] font-medium text-sky-200/75">Admin Console</p>
                            </div>
                        )}
                    </Link>

                    {mobileOpen && (
                        <button
                            type="button"
                            onClick={onCloseMobile}
                            aria-label="Close navigation menu"
                            className="rounded-lg p-1.5 text-sky-100 hover:bg-white/10 lg:hidden"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    )}
                </div>

                <nav
                    className="admin-scrollbar min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto px-3 py-4"
                    aria-label="Administration navigation"
                >
                    {visibleGroups.map((group) => (
                        <div key={group.heading}>
                            {!isCollapsed && (
                                <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-sky-200/55 uppercase">{group.heading}</p>
                            )}
                            <div className="space-y-1">
                                {group.items.map((item) => {
                                    if (item.type === 'dropdown') {
                                        return (
                                            <SidebarDropdown
                                                key={item.title}
                                                title={item.title}
                                                icon={item.icon}
                                                collapsed={isCollapsed}
                                                currentUrl={currentUrl}
                                                items={item.children}
                                            />
                                        );
                                    }

                                    return (
                                        <SidebarItem
                                            key={item.href}
                                            title={item.title}
                                            href={item.href}
                                            icon={item.icon}
                                            isActive={isItemActive(item.matchPrefix)}
                                            collapsed={isCollapsed}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </nav>

                <div className="shrink-0 border-t border-white/10 p-3">
                    {isCollapsed ? (
                        <div className="flex flex-col items-center gap-2">
                            <ProfileDropdown
                                user={user}
                                side="top"
                                align="start"
                                renderTrigger={(triggerProps) => (
                                    <button
                                        type="button"
                                        {...triggerProps}
                                        title={user?.name ?? 'Profile Menu'}
                                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0891B2] text-xs font-bold text-white transition hover:ring-2 hover:ring-white/40"
                                    >
                                        {user?.name?.charAt(0)?.toUpperCase() ?? 'A'}
                                    </button>
                                )}
                            />
                            <Tooltip content="Logout" placement="end">
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    aria-label="Logout"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-200/80 transition hover:bg-white/10 hover:text-white"
                                >
                                    <LogOut className="h-4 w-4" />
                                </button>
                            </Tooltip>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0891B2] text-xs font-bold text-white">
                                        {user?.name?.charAt(0)?.toUpperCase() ?? 'A'}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="truncate text-xs font-semibold text-white">{user?.name ?? 'Admin'}</p>
                                        <p className="truncate text-[11px] text-sky-200/75">{user?.email ?? ''}</p>
                                    </div>
                                </div>

                                <ProfileDropdown
                                    user={user}
                                    side="top"
                                    align="end"
                                    renderTrigger={(triggerProps) => (
                                        <button
                                            type="button"
                                            {...triggerProps}
                                            aria-label="Open profile menu"
                                            className="rounded-md p-1 text-sky-200/75 transition hover:bg-white/10 hover:text-white"
                                        >
                                            <MoreVertical className="h-4 w-4" />
                                        </button>
                                    )}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={handleLogout}
                                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-sky-100/90 transition hover:bg-white/10 hover:text-white"
                            >
                                <LogOut className="h-3.5 w-3.5" />
                                Log Out
                            </button>
                        </div>
                    )}
                </div>
            </div>
    );

    return (
        <>
            <aside
                className={`hidden h-full flex-none shrink-0 grow-0 flex-col overflow-hidden bg-[#092D40] transition-[width,min-width,max-width] duration-200 lg:flex dark:border-r dark:border-slate-800 dark:bg-slate-900 ${
                    collapsed ? ADMIN_SIDEBAR_DIMENSIONS.collapsedWidthClass : ADMIN_SIDEBAR_DIMENSIONS.expandedWidthClass
                }`}
            >
                {renderSidebarBody(collapsed)}
            </aside>

            {mobileOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
                    <div
                        className="animate-in fade-in fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-150"
                        onClick={onCloseMobile}
                    />
                    <aside
                        className={`animate-in slide-in-from-left relative z-10 flex h-full min-h-0 flex-none shrink-0 grow-0 flex-col overflow-hidden bg-[#092D40] shadow-xl duration-200 dark:bg-slate-900 ${ADMIN_SIDEBAR_DIMENSIONS.mobileWidthClass}`}
                    >
                        {renderSidebarBody(false)}
                    </aside>
                </div>
            )}
        </>
    );
}
