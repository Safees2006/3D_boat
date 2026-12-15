import { ReactNode } from 'react';

interface PageHeaderProps {
    title: string;
    description?: string;
    actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
    return (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
            <div className="min-w-0">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl dark:text-white">{title}</h2>
                {description && <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">{description}</p>}
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
        </div>
    );
}

