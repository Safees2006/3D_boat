import { EmptyState } from '@/components/admin/EmptyState';
import { TableRowsSkeleton } from '@/components/admin/LoadingSkeleton';
import { AdminDashboardData } from '@/types/admin';
import { Anchor } from 'lucide-react';

interface PopularBoatModelsProps {
    models: AdminDashboardData['top_boat_models'];
    loading?: boolean;
}

export function PopularBoatModels({ models, loading = false }: PopularBoatModelsProps) {
    if (loading) {
        return <TableRowsSkeleton rows={4} />;
    }

    if (models.length === 0) {
        return (
            <EmptyState
                icon={Anchor}
                title="No Popular Models Yet"
                description="Boat demand rankings will display after customization requests are recorded."
            />
        );
    }

    return (
        <div className="space-y-2.5">
            {models.map((boat) => (
                <div
                    key={boat.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-2.5 transition hover:border-slate-200 dark:border-slate-800 dark:hover:border-slate-700"
                >
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                            {boat.thumbnail_url ? (
                                <img src={boat.thumbnail_url} alt={boat.name} className="h-full w-full object-cover" />
                            ) : (
                                <div className="flex h-full w-full items-center justify-center text-slate-400">
                                    <Anchor className="h-4 w-4" />
                                </div>
                            )}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{boat.name}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{boat.model_number}</p>
                        </div>
                    </div>

                    <span className="shrink-0 rounded-md bg-[#092D40]/10 px-2.5 py-1 text-xs font-bold text-[#092D40] tabular-nums dark:bg-sky-900/50 dark:text-sky-200">
                        {boat.requests_count} {boat.requests_count === 1 ? 'req' : 'reqs'}
                    </span>
                </div>
            ))}
        </div>
    );
}

