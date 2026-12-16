import { EmptyState as AstryxEmptyState } from '@astryxdesign/core/EmptyState';
import { LucideIcon } from 'lucide-react';
import { ReactNode } from 'react';

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    description: string;
    action?: ReactNode;
    isCompact?: boolean;
}

export function EmptyState({ icon: Icon, title, description, action, isCompact = false }: EmptyStateProps) {
    return (
        <div className="px-4 py-8">
            <AstryxEmptyState
                icon={<Icon className="h-5 w-5" />}
                title={title}
                description={description}
                actions={action}
                isCompact={isCompact}
            />
        </div>
    );
}
