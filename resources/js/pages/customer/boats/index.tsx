import { BoatCard } from '@/components/customer/BoatCard';
import { CustomerLayout } from '@/layouts/customer-layout';
import { type BoatCatalogueFilters, type BoatCategorySummary, type BoatModelCardData, type LaravelPaginator } from '@/types/catalogue';
import { Head, Link, router } from '@inertiajs/react';
import { AlertCircle, Anchor, Loader2, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

interface BoatCataloguePageProps {
    boats: LaravelPaginator<BoatModelCardData>;
    categories: BoatCategorySummary[];
    filters: BoatCatalogueFilters;
}

const SIZE_OPTIONS = [
    { value: '', label: 'All Sizes' },
    { value: 'small', label: 'Small (Under 5.5m)' },
    { value: 'medium', label: 'Medium (5.5m – 8.0m)' },
    { value: 'large', label: 'Large (Over 8.0m)' },
] as const;

export default function BoatCataloguePage({ boats, categories, filters }: BoatCataloguePageProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [category, setCategory] = useState(filters.category ?? '');
    const [size, setSize] = useState<BoatCatalogueFilters['size']>(filters.size ?? '');
    const [isLoading, setIsLoading] = useState(false);
    const [requestError, setRequestError] = useState<string | null>(null);

    useEffect(() => {
        setSearch(filters.search ?? '');
        setCategory(filters.category ?? '');
        setSize(filters.size ?? '');
    }, [filters.category, filters.search, filters.size]);

    const applyFilters = (next: Partial<BoatCatalogueFilters>) => {
        const payload = {
            search: next.search !== undefined ? next.search : search,
            category: next.category !== undefined ? next.category : category,
            size: next.size !== undefined ? next.size : size,
        };

        const cleaned: Record<string, string> = {};
        if (payload.search.trim() !== '') {
            cleaned.search = payload.search.trim();
        }
        if (payload.category !== '') {
            cleaned.category = payload.category;
        }
        if (payload.size !== '') {
            cleaned.size = payload.size;
        }

        setRequestError(null);
        router.get('/boats', cleaned, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => setIsLoading(true),
            onFinish: () => setIsLoading(false),
            onError: () => setRequestError('Unable to update boat catalogue filters. Please try again.'),
        });
    };

    const handleSearchSubmit = (event: FormEvent) => {
        event.preventDefault();
        applyFilters({ search });
    };

    const handleClearFilters = () => {
        setSearch('');
        setCategory('');
        setSize('');
        setRequestError(null);
        router.get(
            '/boats',
            {},
            {
                preserveState: true,
                onStart: () => setIsLoading(true),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const hasActiveFilters = search.trim() !== '' || category !== '' || size !== '';

    return (
        <CustomerLayout>
            <Head title="Fishing Boat Catalogue" />

            {/* Catalogue Header */}
            <section className="bg-marine-navy border-b border-slate-200 py-12 text-white">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                            <Anchor className="size-3.5" />
                            Sri Lankan FRP Boat Models
                        </span>
                        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Fishing Boat Catalogue</h1>
                        <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                            Browse published boat models, filter by category or hull length, inspect verified specifications, and launch the 3D
                            configurator.
                        </p>
                    </div>
                </div>
            </section>

            {/* Filter Toolbar + Grid */}
            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <form onSubmit={handleSearchSubmit} className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                        {/* Search */}
                        <div className="relative md:col-span-5">
                            <label htmlFor="catalogue-search" className="sr-only">
                                Search by boat name or model number
                            </label>
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                            <input
                                id="catalogue-search"
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by boat name or model number..."
                                className="bg-marine-surface focus:border-marine-teal focus:ring-marine-teal/20 h-10 w-full rounded-xl border border-slate-200 pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:outline-none"
                            />
                        </div>

                        {/* Category */}
                        <div className="md:col-span-3">
                            <label htmlFor="catalogue-category" className="sr-only">
                                Filter by boat category
                            </label>
                            <select
                                id="catalogue-category"
                                value={category}
                                onChange={(e) => {
                                    const nextCat = e.target.value;
                                    setCategory(nextCat);
                                    applyFilters({ category: nextCat });
                                }}
                                className="bg-marine-surface focus:border-marine-teal focus:ring-marine-teal/20 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:outline-none"
                            >
                                <option value="">All Categories</option>
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.slug}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Size */}
                        <div className="md:col-span-2">
                            <label htmlFor="catalogue-size" className="sr-only">
                                Filter by boat size
                            </label>
                            <select
                                id="catalogue-size"
                                value={size}
                                onChange={(e) => {
                                    const nextSize = e.target.value as BoatCatalogueFilters['size'];
                                    setSize(nextSize);
                                    applyFilters({ size: nextSize });
                                }}
                                className="bg-marine-surface focus:border-marine-teal focus:ring-marine-teal/20 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:outline-none"
                            >
                                {SIZE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 md:col-span-2">
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="bg-marine-ocean hover:bg-marine-navy inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white transition disabled:opacity-60"
                            >
                                <SlidersHorizontal className="size-3.5" />
                                Filter
                            </button>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={handleClearFilters}
                                    title="Clear filters"
                                    aria-label="Clear filters"
                                    className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                    <RotateCcw className="size-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                            Showing <strong className="text-marine-navy">{boats.total}</strong> {boats.total === 1 ? 'boat model' : 'boat models'}
                        </span>
                        {isLoading && (
                            <span className="text-marine-teal inline-flex items-center gap-1.5 font-medium">
                                <Loader2 className="size-3.5 animate-spin" />
                                Updating catalogue...
                            </span>
                        )}
                    </div>
                </form>

                {/* Error State */}
                {requestError && (
                    <div
                        role="alert"
                        className="mb-6 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                    >
                        <AlertCircle className="size-4 shrink-0" />
                        <span>{requestError}</span>
                    </div>
                )}

                {/* Catalogue Grid or Empty State */}
                {boats.data.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                        <div className="bg-marine-surface text-marine-ocean mx-auto mb-3 flex size-12 items-center justify-center rounded-full">
                            <Anchor className="size-6" />
                        </div>
                        <h2 className="text-marine-navy text-lg font-semibold">No boat models match your criteria</h2>
                        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                            Try adjusting your search keywords, category, or size filter to view available boats.
                        </p>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="bg-marine-ocean hover:bg-marine-navy mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition"
                            >
                                <RotateCcw className="size-4" />
                                Clear Filters
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div
                            className={`grid grid-cols-1 gap-6 transition-opacity md:grid-cols-2 lg:grid-cols-3 ${
                                isLoading ? 'opacity-60' : 'opacity-100'
                            }`}
                        >
                            {boats.data.map((boat) => (
                                <BoatCard key={boat.id} boat={boat} />
                            ))}
                        </div>

                        {/* Pagination */}
                        {boats.last_page > 1 && (
                            <nav aria-label="Boat catalogue pagination" className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
                                {boats.links.map((link, idx) => {
                                    const label = link.label.replace('&laquo;', '«').replace('&raquo;', '»');

                                    if (!link.url) {
                                        return (
                                            <span
                                                key={`${label}-${idx}`}
                                                className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-400"
                                            >
                                                {label}
                                            </span>
                                        );
                                    }

                                    return (
                                        <Link
                                            key={`${label}-${idx}`}
                                            href={link.url}
                                            preserveState
                                            className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-xs font-medium transition ${
                                                link.active
                                                    ? 'border-marine-navy bg-marine-navy text-white'
                                                    : 'hover:border-marine-ocean hover:text-marine-ocean border-slate-200 bg-white text-slate-700'
                                            }`}
                                        >
                                            {label}
                                        </Link>
                                    );
                                })}
                            </nav>
                        )}
                    </>
                )}
            </section>
        </CustomerLayout>
    );
}
