import { RequestStatusValue } from '@/types/admin';

const STATUS_STYLE_MAP: Record<RequestStatusValue, { badge: string; dot: string; label: string }> = {
    submitted: {
        badge: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-200',
        dot: 'bg-sky-500',
        label: 'Submitted',
    },
    under_review: {
        badge: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200',
        dot: 'bg-amber-500',
        label: 'Under Review',
    },
    changes_requested: {
        badge: 'border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-800/70 dark:bg-orange-950/60 dark:text-orange-200',
        dot: 'bg-orange-500',
        label: 'Changes Requested',
    },
    approved: {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-200',
        dot: 'bg-emerald-500',
        label: 'Approved',
    },
    rejected: {
        badge: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-200',
        dot: 'bg-rose-500',
        label: 'Rejected',
    },
    cancelled: {
        badge: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        dot: 'bg-slate-400',
        label: 'Cancelled',
    },
};

export function StatusIndicator({ status, label }: { status: RequestStatusValue; label?: string }) {
    const meta = STATUS_STYLE_MAP[status] ?? STATUS_STYLE_MAP.submitted;

    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${meta.badge}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {label ?? meta.label}
        </span>
    );
}

