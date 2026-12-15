import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Link } from '@inertiajs/react';
import { ChevronDown, LucideIcon } from 'lucide-react';
import { useState } from 'react';

export interface SidebarSubItemConfig {
    title: string;
    href: string;
    matchPrefix: string;
    implemented: boolean;
}

interface SidebarDropdownProps {
    title: string;
    icon: LucideIcon;
    collapsed: boolean;
    currentUrl: string;
    items: SidebarSubItemConfig[];
    disabled?: boolean;
}

export function SidebarDropdown({
    title,
    icon: Icon,
    collapsed,
    currentUrl,
    items,
    disabled = false,
}: SidebarDropdownProps) {
    const hasActiveChild = items.some(
        (item) => item.implemented && (currentUrl === item.matchPrefix || currentUrl.startsWith(`${item.matchPrefix}/`)),
    );
    const [open, setOpen] = useState(hasActiveChild);

    const triggerButton = (
        <button
            type="button"
            disabled={disabled}
            onClick={() => !collapsed && !disabled && setOpen((prev) => !prev)}
            aria-expanded={open}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                collapsed ? 'justify-center px-2' : ''
            } ${
                disabled
                    ? 'cursor-not-allowed text-sky-200/40'
                    : hasActiveChild
                      ? 'bg-white/10 text-white'
                      : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
            }`}
        >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {!collapsed && (
                <>
                    <span className="flex-1 truncate text-left">{title}</span>
                    <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                    />
                </>
            )}
        </button>
    );

    if (collapsed) {
        return (
            <Tooltip>
                <TooltipTrigger asChild>{triggerButton}</TooltipTrigger>
                <TooltipContent side="right" className="border-slate-700 bg-slate-900 text-xs font-medium text-white">
                    {title}
                </TooltipContent>
            </Tooltip>
        );
    }

    return (
        <div>
            {triggerButton}
            <div
                className={`grid transition-all duration-200 ease-in-out ${
                    open ? 'mt-1 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
            >
                <div className="overflow-hidden">
                    <div className="ml-4 space-y-0.5 border-l border-white/15 pl-3">
                        {items.map((sub) => {
                            const active =
                                sub.implemented &&
                                (currentUrl === sub.matchPrefix || currentUrl.startsWith(`${sub.matchPrefix}/`));

                            if (!sub.implemented) {
                                return (
                                    <span
                                        key={sub.href}
                                        aria-disabled="true"
                                        className="flex cursor-not-allowed items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-sky-200/40"
                                    >
                                        <span className="truncate">{sub.title}</span>
                                        <span className="text-[10px]">Soon</span>
                                    </span>
                                );
                            }

                            return (
                                <Link
                                    key={sub.href}
                                    href={sub.href}
                                    className={`block rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                                        active
                                            ? 'bg-[#126B9A] text-white'
                                            : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
                                    }`}
                                >
                                    {sub.title}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}

