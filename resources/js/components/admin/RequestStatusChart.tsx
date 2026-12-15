import { EmptyState } from '@/components/admin/EmptyState';
import { ChartSkeleton } from '@/components/admin/LoadingSkeleton';
import { RequestStatusValue } from '@/types/admin';
import { PieChart } from 'lucide-react';
import { useState } from 'react';

export interface StatusDistributionItem {
    status: RequestStatusValue;
    label: string;
    count: number;
    percentage: number;
}

const STATUS_COLORS: Record<RequestStatusValue, string> = {
    submitted: '#0284c7',
    under_review: '#f59e0b',
    changes_requested: '#ea580c',
    approved: '#059669',
    rejected: '#e11d48',
    cancelled: '#64748b',
};

interface RequestStatusChartProps {
    data: StatusDistributionItem[];
    loading?: boolean;
}

export function RequestStatusChart({ data, loading = false }: RequestStatusChartProps) {
    const [hoveredStatus, setHoveredStatus] = useState<RequestStatusValue | null>(null);

    if (loading) {
        return <ChartSkeleton />;
    }

    const total = data.reduce((sum, item) => sum + item.count, 0);

    if (total === 0) {
        return (
            <EmptyState
                icon={PieChart}
                title="No Request Statuses Yet"
                description="Status breakdown across Submitted, Under Review, Approved, and Rejected requests will appear here."
            />
        );
    }

    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let cumulativeFraction = 0;
    const activeItem = hoveredStatus ? data.find((d) => d.status === hoveredStatus) : null;

    return (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <div className="relative h-42 w-42 shrink-0">
                <svg
                    viewBox="0 0 140 140"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label="Request status donut chart"
                    onMouseLeave={() => setHoveredStatus(null)}
                >
                    <circle
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        strokeWidth="18"
                        className="stroke-slate-100 dark:stroke-slate-800"
                    />
                    {data
                        .filter((item) => item.count > 0)
                        .map((item) => {
                            const fraction = item.count / total;
                            const strokeLength = fraction * circumference;
                            const offset = -cumulativeFraction * circumference;
                            cumulativeFraction += fraction;
                            const isHovered = hoveredStatus === item.status;

                            return (
                                <circle
                                    key={item.status}
                                    cx="70"
                                    cy="70"
                                    r={radius}
                                    fill="none"
                                    strokeWidth={isHovered ? '22' : '18'}
                                    stroke={STATUS_COLORS[item.status]}
                                    strokeDasharray={`${strokeLength} ${circumference}`}
                                    strokeDashoffset={offset}
                                    className="cursor-pointer transition-all duration-150"
                                    opacity={hoveredStatus && !isHovered ? 0.55 : 1}
                                    onMouseEnter={() => setHoveredStatus(item.status)}
                                />
                            );
                        })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                    <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                        {activeItem ? activeItem.count : total}
                    </span>
                    <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {activeItem ? activeItem.label : 'Total Requests'}
                    </span>
                </div>
            </div>

            <div className="grid w-full flex-1 gap-2">
                {data.map((item) => {
                    const isHovered = hoveredStatus === item.status;
                    return (
                        <div
                            key={item.status}
                            onMouseEnter={() => setHoveredStatus(item.status)}
                            onMouseLeave={() => setHoveredStatus(null)}
                            className={`flex cursor-default items-center justify-between gap-3 rounded-md px-2 py-1 text-xs transition ${
                                isHovered ? 'bg-slate-100/80 dark:bg-slate-800/80' : ''
                            }`}
                        >
                            <div className="flex items-center gap-2">
                                <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: STATUS_COLORS[item.status] }}
                                />
                                <span className="font-medium text-slate-700 dark:text-slate-200">{item.label}</span>
                            </div>
                            <div className="flex items-center gap-2 tabular-nums">
                                <span className="font-semibold text-slate-900 dark:text-white">{item.count}</span>
                                <span className="w-11 text-right text-slate-500 dark:text-slate-400">{item.percentage}%</span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

