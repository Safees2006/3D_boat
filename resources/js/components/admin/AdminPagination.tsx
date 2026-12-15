import { Link } from '@inertiajs/react';

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface AdminPaginationProps {
    currentPage: number;
    lastPage: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
}

export function AdminPagination({ total, from, to, links }: AdminPaginationProps) {
    if (total === 0 || links.length <= 3) {
        return null;
    }

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{from ?? 0}</span> to{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{to ?? 0}</span> of{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{total}</span> records
            </p>

            <nav className="flex flex-wrap items-center gap-1" aria-label="Pagination">
                {links.map((link, idx) => {
                    const cleanLabel = link.label.replace('&laquo; Previous', 'Prev').replace('Next &raquo;', 'Next');

                    if (!link.url) {
                        return (
                            <span
                                key={`${cleanLabel}-${idx}`}
                                className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-400 dark:text-slate-600"
                            >
                                {cleanLabel}
                            </span>
                        );
                    }

                    return (
                        <Link
                            key={`${cleanLabel}-${idx}`}
                            href={link.url}
                            preserveScroll
                            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                                link.active
                                    ? 'bg-[#092D40] text-white dark:bg-[#0891B2]'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                        >
                            {cleanLabel}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
