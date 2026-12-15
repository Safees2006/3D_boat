import { LucideIcon } from 'lucide-react';
import { ReactNode } from 'react';

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    description: string;
    action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                <Icon className="h-5 w-5" />
            </div>
            <h4 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">{description}</p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

