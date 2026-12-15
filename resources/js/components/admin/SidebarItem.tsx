import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Link } from '@inertiajs/react';
import { LucideIcon } from 'lucide-react';

interface SidebarItemProps {
    title: string;
    href: string;
    icon: LucideIcon;
    isActive: boolean;
    collapsed: boolean;
    disabled?: boolean;
    badge?: string;
}

export function SidebarItem({
    title,
    href,
    icon: Icon,
    isActive,
    collapsed,
    disabled = false,
    badge,
}: SidebarItemProps) {
    const content = (
        <div
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                collapsed ? 'justify-center px-2' : ''
            } ${
                disabled
                    ? 'cursor-not-allowed text-sky-200/40'
                    : isActive
                      ? 'bg-[#126B9A] text-white shadow-xs'
                      : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
            }`}
        >
            <Icon className="h-4.5 w-4.5 shrink-0" />
            {!collapsed && <span className="flex-1 truncate">{title}</span>}
            {!collapsed && badge && (
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-100/80">
                    {badge}
                </span>
            )}
        </div>
    );

    const node = disabled ? (
        <span aria-disabled="true" className="block">
            {content}
        </span>
    ) : (
        <Link href={href} className="block focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:outline-none rounded-lg">
            {content}
        </Link>
    );

    if (!collapsed) {
        return node;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>{node}</TooltipTrigger>
            <TooltipContent side="right" className="border-slate-700 bg-slate-900 text-xs font-medium text-white">
                {title}
            </TooltipContent>
        </Tooltip>
    );
}

