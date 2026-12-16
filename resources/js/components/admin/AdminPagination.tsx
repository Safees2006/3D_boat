import { Pagination } from '@astryxdesign/core/Pagination';
import { router } from '@inertiajs/react';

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

export function AdminPagination({ currentPage, lastPage, total, from, to, links }: AdminPaginationProps) {
    if (total === 0 || lastPage <= 1) {
        return null;
    }

    const handlePageChange = (nextPage: number) => {
        const matchedLink = links.find((link) => link.label === String(nextPage) && Boolean(link.url));

        if (matchedLink?.url) {
            router.visit(matchedLink.url, { preserveScroll: true, preserveState: true });
            return;
        }

        const url = new URL(window.location.href);
        url.searchParams.set('page', String(nextPage));
        router.visit(url.toString(), { preserveScroll: true, preserveState: true });
    };

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{from ?? 0}</span> to{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{to ?? 0}</span> of{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{total}</span> records
            </p>

            <Pagination
                page={currentPage}
                totalPages={lastPage}
                onChange={handlePageChange}
                size="sm"
                variant="pages"
                label="Pagination"
            />
        </div>
    );
}
