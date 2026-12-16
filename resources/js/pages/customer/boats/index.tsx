import { BoatCard } from '@/components/customer/BoatCard';
import { CustomerLayout } from '@/layouts/customer-layout';
import { type BoatCatalogueFilters, type BoatCategorySummary, type BoatModelCardData, type LaravelPaginator } from '@/types/catalogue';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, router } from '@inertiajs/react';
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
                        <div className="md:col-span-5">
                            <TextInput
                                label="Search by boat name or model number"
                                isLabelHidden
                                type="search"
                                startIcon={<Search className="size-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Search by boat name or model number..."
                                enterKeyHint="search"
                                width="100%"
                            />
                        </div>

                        {/* Category */}
                        <div className="md:col-span-3">
                            <Selector
                                label="Filter by boat category"
                                isLabelHidden
                                value={category || '__all__'}
                                onChange={(val) => {
                                    const nextCat = !val || val === '__all__' ? '' : val;
                                    setCategory(nextCat);
                                    applyFilters({ category: nextCat });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Categories' },
                                    ...categories.map((cat) => ({ value: cat.slug, label: cat.name })),
                                ]}
                                width="100%"
                            />
                        </div>

                        {/* Size */}
                        <div className="md:col-span-2">
                            <Selector
                                label="Filter by boat size"
                                isLabelHidden
                                value={size || '__all__'}
                                onChange={(val) => {
                                    const nextSize = (!val || val === '__all__' ? '' : val) as BoatCatalogueFilters['size'];
                                    setSize(nextSize);
                                    applyFilters({ size: nextSize });
                                }}
                                options={SIZE_OPTIONS.map((opt) => ({
                                    value: opt.value === '' ? '__all__' : opt.value,
                                    label: opt.label,
                                }))}
                                width="100%"
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 md:col-span-2">
                            <Button
                                label="Filter"
                                type="submit"
                                variant="primary"
                                isLoading={isLoading}
                                icon={<SlidersHorizontal className="size-3.5" />}
                                width="100%"
                            />

                            {hasActiveFilters && (
                                <Button
                                    label="Clear filters"
                                    tooltip="Clear filters"
                                    variant="secondary"
                                    isIconOnly
                                    icon={<RotateCcw className="size-3.5" />}
                                    onClick={handleClearFilters}
                                />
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
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12">
                        <EmptyState
                            icon={<Anchor className="size-6" />}
                            title="No boat models match your criteria"
                            description="Try adjusting your search keywords, category, or size filter to view available boats."
                            actions={
                                hasActiveFilters ? (
                                    <Button
                                        label="Clear Filters"
                                        variant="primary"
                                        icon={<RotateCcw className="size-4" />}
                                        onClick={handleClearFilters}
                                    />
                                ) : undefined
                            }
                        />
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
                            <div className="mt-10 flex justify-center">
                                <Pagination
                                    page={boats.current_page}
                                    totalPages={boats.last_page}
                                    label="Boat catalogue pagination"
                                    onChange={(nextPage) => {
                                        const matched = boats.links.find((l) => l.label === String(nextPage) && Boolean(l.url));
                                        if (matched?.url) {
                                            router.visit(matched.url, { preserveState: true, preserveScroll: true });
                                        }
                                    }}
                                />
                            </div>
                        )}
                    </>
                )}
            </section>
        </CustomerLayout>
    );
}
