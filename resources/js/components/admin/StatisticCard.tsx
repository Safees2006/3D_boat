import { Card } from '@astryxdesign/core/Card';
import { Link } from '@inertiajs/react';
import { LucideIcon } from 'lucide-react';

interface StatisticCardProps {
    label: string;
    value: number | string;
    icon: LucideIcon;
    accentClassName: string;
    comparisonText?: string | null;
    href?: string;
}

export function StatisticCard({
    label,
    value,
    icon: Icon,
    accentClassName,
    comparisonText,
    href,
}: StatisticCardProps) {
    const cardBody = (
        <Card padding={4} elevation="low">
            <div className="flex h-full flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accentClassName}`}>
                        <Icon className="h-4.5 w-4.5" />
                    </div>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                    <p className="text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">{value}</p>
                    {comparisonText && (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{comparisonText}</span>
                    )}
                </div>
            </div>
        </Card>
    );

    if (href) {
        return (
            <Link href={href} className="block h-full rounded-xl focus-visible:ring-2 focus-visible:ring-[#0891B2] focus-visible:outline-none">
                {cardBody}
            </Link>
        );
    }

    return cardBody;
}
