import { Skeleton } from '@/components/ui/skeleton';

export function StatisticCardSkeleton() {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="mt-4 h-7 w-16" />
        </div>
    );
}

export function ChartSkeleton() {
    return (
        <div className="space-y-3 py-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-48 w-full rounded-lg" />
        </div>
    );
}

export function TableRowsSkeleton({ rows = 5 }: { rows?: number }) {
    return (
        <div className="divide-y divide-slate-100 p-4 dark:divide-slate-800">
            {Array.from({ length: rows }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 py-3">
                    <div className="space-y-2">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-44" />
                    </div>
                    <Skeleton className="h-6 w-20 rounded-full" />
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
