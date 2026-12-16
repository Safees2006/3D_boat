import { Skeleton } from '@astryxdesign/core/Skeleton';

export function StatisticCardSkeleton() {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
                <Skeleton width={96} height={14} radius={1} />
                <Skeleton width={32} height={32} radius={2} />
            </div>
            <div className="mt-4">
                <Skeleton width={64} height={28} radius={1} />
            </div>
        </div>
    );
}

export function ChartSkeleton() {
    return (
        <div className="space-y-3 py-2">
            <Skeleton width={144} height={16} radius={1} />
            <Skeleton width="100%" height={192} radius={2} />
        </div>
    );
}

export function TableRowsSkeleton({ rows = 5 }: { rows?: number }) {
    return (
        <div className="divide-y divide-slate-100 p-4 dark:divide-slate-800">
            {Array.from({ length: rows }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 py-3">
                    <div className="space-y-2">
                        <Skeleton width={112} height={14} radius={1} index={idx} />
                        <Skeleton width={176} height={12} radius={1} index={idx} />
                    </div>
                    <Skeleton width={80} height={24} radius="rounded" index={idx} />
                </div>
            ))}
        </div>
    );
}

export function LoadingSkeleton() {
    return (
        <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
                {Array.from({ length: 7 }).map((_, idx) => (
                    <StatisticCardSkeleton key={idx} />
                ))}
            </div>
            <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                    <ChartSkeleton />
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
                    <ChartSkeleton />
                </div>
            </div>
        </div>
    );
}
