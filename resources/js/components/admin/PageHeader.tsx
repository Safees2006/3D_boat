import { Card } from '@astryxdesign/core/Card';
import { ReactNode } from 'react';

interface PageHeaderProps {
    title: string;
    description?: string;
    actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
    return (
        <Card padding={5} elevation="low">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="min-w-0">
                    <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl dark:text-white">{title}</h2>
                    {description && <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">{description}</p>}
                </div>
                {actions && <div className="shrink-0">{actions}</div>}
            </div>
        </Card>
    );
}
