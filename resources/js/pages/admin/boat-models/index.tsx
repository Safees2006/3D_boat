import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatCategoryOption, AdminBoatModelRow, PaginatedPayload } from '@/types/admin';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowUpDown, Box, Eye, Globe, ImagePlus, Pencil, Plus, Power, RotateCcw, Search, Ship, Star, Trash2, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';

interface AdminBoatModelsIndexProps {
    boatModels: PaginatedPayload<AdminBoatModelRow>;
    categories: AdminBoatCategoryOption[];
    filters: {
        search: string;
        boat_category_id: string;
        status: string;
        sort_by: string;
        sort_dir: string;
    };
}

interface SpecPair {
    key: string;
    value: string;
}

function previewSlug(value: string): string {
    const slug = value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    return slug || 'boat-model';
}

export default function AdminBoatModelsIndex({ boatModels, categories, filters }: AdminBoatModelsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [categoryId, setCategoryId] = useState(filters.boat_category_id);
    const [status, setStatus] = useState(filters.status);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingBoat, setEditingBoat] = useState<AdminBoatModelRow | null>(null);
    const [deletingBoat, setDeletingBoat] = useState<AdminBoatModelRow | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [thumbPreview, setThumbPreview] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [formState, setFormState] = useState<{
        boat_category_id: string;
        name: string;
        model_number: string;
        description: string;
        length: string;
        width: string;
        height: string;
        measurement_unit: 'm' | 'ft';
        material: string;
        capacity: string;
        engine_compatibility: string;
        sort_order: number;
        is_active: boolean;
        is_published: boolean;
        is_featured: boolean;
        thumbnail: File | null;
        remove_thumbnail: boolean;
        galleryFiles: File[];
    }>({
        boat_category_id: categories[0] ? String(categories[0].id) : '',
        name: '',
        model_number: '',
        description: '',
        length: '',
        width: '',
        height: '',
        measurement_unit: 'm',
        material: '',
        capacity: '',
        engine_compatibility: '',
        sort_order: 0,
        is_active: true,
        is_published: false,
        is_featured: false,
        thumbnail: null,
        remove_thumbnail: false,
        galleryFiles: [],
    });

    const [specPairs, setSpecPairs] = useState<SpecPair[]>([]);

    useEffect(() => {
        return () => {
            if (thumbPreview && thumbPreview.startsWith('blob:')) {
                URL.revokeObjectURL(thumbPreview);
            }
        };
    }, [thumbPreview]);

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            boat_category_id: categoryId,
            status,
            sort_by: filters.sort_by,
            sort_dir: filters.sort_dir,
            ...overrides,
        };

        router.get(
            '/admin/boat-models',
            {
                search: merged.search || undefined,
                boat_category_id: merged.boat_category_id || undefined,
                status: merged.status || undefined,
                sort_by: merged.sort_by || undefined,
                sort_dir: merged.sort_dir || undefined,
            },
            { preserveState: true },
        );
    };

    const handleFilterSubmit = (e: FormEvent) => {
        e.preventDefault();
        runQuery();
    };

    const toggleSort = (column: string) => {
        const nextDir = filters.sort_by === column && filters.sort_dir === 'asc' ? 'desc' : 'asc';
        runQuery({ sort_by: column, sort_dir: nextDir });
    };

    const openCreateDrawer = () => {
        setErrors({});
        setEditingBoat(null);
        setThumbPreview(null);
        setSpecPairs([]);
        setFormState({
            boat_category_id: categories.find((c) => c.isActive)?.id ? String(categories.find((c) => c.isActive)!.id) : '',
            name: '',
            model_number: '',
            description: '',
            length: '',
            width: '',
            height: '',
            measurement_unit: 'm',
            material: 'Fiberglass Reinforced Plastic (FRP)',
            capacity: '',
            engine_compatibility: '',
            sort_order: 0,
            is_active: true,
            is_published: false,
            is_featured: false,
            thumbnail: null,
            remove_thumbnail: false,
            galleryFiles: [],
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (boat: AdminBoatModelRow) => {
        setErrors({});
        setEditingBoat(boat);
        setThumbPreview(boat.thumbnailUrl);
        const existingSpecs: SpecPair[] = boat.specifications
            ? Object.entries(boat.specifications).map(([key, value]) => ({ key, value: String(value) }))
            : [];
        setSpecPairs(existingSpecs);
        setFormState({
            boat_category_id: String(boat.boatCategoryId),
            name: boat.name,
            model_number: boat.modelNumber,
            description: boat.description ?? '',
            length: boat.length !== null ? String(boat.length) : '',
            width: boat.width !== null ? String(boat.width) : '',
            height: boat.height !== null ? String(boat.height) : '',
            measurement_unit: boat.measurementUnit === 'ft' ? 'ft' : 'm',
            material: boat.material ?? '',
            capacity: boat.capacity ?? '',
            engine_compatibility: boat.engineCompatibility ?? '',
            sort_order: boat.sortOrder,
            is_active: boat.isActive,
            is_published: boat.isPublished,
            is_featured: boat.isFeatured,
            thumbnail: null,
            remove_thumbnail: false,
            galleryFiles: [],
        });
        setDrawerOpen(true);
    };

    const handleThumbChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (thumbPreview && thumbPreview.startsWith('blob:')) {
            URL.revokeObjectURL(thumbPreview);
        }
        if (file) {
            setFormState((p) => ({ ...p, thumbnail: file, remove_thumbnail: false }));
            setThumbPreview(URL.createObjectURL(file));
        }
    };

    const clearThumb = () => {
        if (thumbPreview && thumbPreview.startsWith('blob:')) {
            URL.revokeObjectURL(thumbPreview);
        }
        setFormState((p) => ({ ...p, thumbnail: null, remove_thumbnail: Boolean(editingBoat?.thumbnailUrl) }));
        setThumbPreview(null);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        const specsObj: Record<string, string> = {};
        specPairs.forEach((pair) => {
            const k = pair.key.trim();
            const v = pair.value.trim();
            if (k && v) {
                specsObj[k] = v;
            }
        });

        const payload = new FormData();
        payload.append('boat_category_id', formState.boat_category_id);
        payload.append('name', formState.name);
        payload.append('model_number', formState.model_number);
        payload.append('description', formState.description);
        if (formState.length !== '') payload.append('length', formState.length);
        if (formState.width !== '') payload.append('width', formState.width);
        if (formState.height !== '') payload.append('height', formState.height);
        payload.append('measurement_unit', formState.measurement_unit);
        payload.append('material', formState.material);
        payload.append('capacity', formState.capacity);
        payload.append('engine_compatibility', formState.engine_compatibility);
        payload.append('specifications', JSON.stringify(specsObj));
        payload.append('sort_order', String(formState.sort_order));
        payload.append('is_active', formState.is_active ? '1' : '0');
        payload.append('is_published', formState.is_published ? '1' : '0');
        payload.append('is_featured', formState.is_featured ? '1' : '0');
        payload.append('remove_thumbnail', formState.remove_thumbnail ? '1' : '0');

        if (formState.thumbnail) {
            payload.append('thumbnail', formState.thumbnail);
        }

        if (!editingBoat && formState.galleryFiles.length > 0) {
            formState.galleryFiles.forEach((file) => {
                payload.append('images[]', file);
            });
        }

        const targetUrl = editingBoat ? `/admin/boat-models/${editingBoat.id}` : '/admin/boat-models';
        if (editingBoat) {
            payload.append('_method', 'patch');
        }

        router.post(targetUrl, payload, {
            preserveScroll: true,
            onStart: () => {
                setSubmitting(true);
                setErrors({});
            },
            onError: (errs) => setErrors(errs),
            onSuccess: () => setDrawerOpen(false),
            onFinish: () => setSubmitting(false),
        });
    };

    const handleToggleStatus = (boat: AdminBoatModelRow) => {
        router.patch(`/admin/boat-models/${boat.id}/status`, { is_active: !boat.isActive }, { preserveScroll: true });
    };

    const handleTogglePublish = (boat: AdminBoatModelRow) => {
        router.patch(`/admin/boat-models/${boat.id}/publish`, { is_published: !boat.isPublished }, { preserveScroll: true });
    };

    const handleConfirmDelete = () => {
        if (!deletingBoat) return;
        setDeleteError(null);

        router.delete(`/admin/boat-models/${deletingBoat.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeletingBoat(null),
            onError: (errs) => setDeleteError(errs.boat_model ?? 'Unable to delete this boat model.'),
        });
    };

    return (
        <AdminLayout
            title="Boat Models"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Boat Models', href: '/admin/boat-models' },
            ]}
        >
            <Head title="Boat Models — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="Boat Models"
                    description="Manage fishing boat hull models, technical dimensions, image galleries, 3D asset links, and catalogue publication."
                    actions={
                        <Button type="button" onClick={openCreateDrawer} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            <Plus className="mr-1.5 h-4 w-4" />
                            Add New Boat
                        </Button>
                    }
                />

                {/* Search & Filters */}
                <form
                    onSubmit={handleFilterSubmit}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
                >
                    <div className="space-y-1 sm:col-span-5">
                        <Label htmlFor="boat-search" className="text-xs text-slate-600 dark:text-slate-300">
                            Search Boat Models (Name, Model No., Slug)
                        </Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="boat-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="e.g. Negombo Explorer, BC-FRP-01..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                            />
                        </div>
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                        <Label htmlFor="boat-cat-filter" className="text-xs text-slate-600 dark:text-slate-300">
                            Category
                        </Label>
                        <select
                            id="boat-cat-filter"
                            value={categoryId}
                            onChange={(e) => {
                                setCategoryId(e.target.value);
                                runQuery({ boat_category_id: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Categories</option>
                            {categories.map((cat) => (
                                <option key={cat.id} value={String(cat.id)}>
                                    {cat.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="boat-status-filter" className="text-xs text-slate-600 dark:text-slate-300">
                            Visibility
                        </Label>
                        <select
                            id="boat-status-filter"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                runQuery({ status: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Statuses</option>
                            <option value="published">Published</option>
                            <option value="draft">Unpublished (Draft)</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="featured">Featured</option>
                        </select>
                    </div>

                    <div className="flex items-end gap-2 sm:col-span-2">
                        <Button type="submit" size="sm" className="w-full bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Apply
                        </Button>
                        {(search || categoryId || status) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    setCategoryId('');
                                    setStatus('');
                                    router.get('/admin/boat-models');
                                }}
                                title="Clear Filters"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </div>
                </form>

                {/* Boat Models Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {boatModels.data.length === 0 ? (
                        <EmptyState
                            icon={Ship}
                            title="No Boat Models Found"
                            description="Add your first Sri Lankan FRP fishing boat model or clear your active search filters."
                            action={
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={openCreateDrawer}
                                    className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                >
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add New Boat
                                </Button>
                            }
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('name')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Boat Model <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3">Dimensions</th>
                                        <th className="px-4 py-3">3D Asset / Media</th>
                                        <th className="px-4 py-3">Visibility</th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('customization_requests_count')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Requests <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {boatModels.data.map((boat) => (
                                        <tr key={boat.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                                        {boat.thumbnailUrl ? (
                                                            <img src={boat.thumbnailUrl} alt={boat.name} className="h-full w-full object-cover" />
                                                        ) : (
                                                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                                <Ship className="h-4 w-4" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <Link
                                                                href={`/admin/boat-models/${boat.id}`}
                                                                className="truncate font-semibold text-slate-900 hover:text-[#126B9A] dark:text-white dark:hover:text-sky-300"
                                                            >
                                                                {boat.name}
                                                            </Link>
                                                            {boat.isFeatured && (
                                                                <span title="Featured model">
                                                                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="font-mono text-[11px] font-semibold text-[#126B9A] dark:text-sky-400">
                                                            {boat.modelNumber}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                                    {boat.categoryName}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                                                {boat.length !== null ? (
                                                    <span>
                                                        {boat.length}
                                                        {boat.measurementUnit} × {boat.width ?? '—'}
                                                        {boat.measurementUnit}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400">Unspecified</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <div className="flex flex-col gap-1">
                                                    {boat.activeAssetVersion ? (
                                                        <span className="inline-flex w-fit items-center gap-1 rounded bg-sky-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                                                            <Box className="h-3 w-3" /> v{boat.activeAssetVersion}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[11px] text-amber-600 dark:text-amber-400">No 3D asset yet</span>
                                                    )}
                                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                                        {boat.imagesCount} gallery {boat.imagesCount === 1 ? 'image' : 'images'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-wrap gap-1.5">
                                                    <span
                                                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                            boat.isPublished
                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                                        }`}
                                                    >
                                                        {boat.isPublished ? 'Published' : 'Draft'}
                                                    </span>
                                                    {!boat.isActive && (
                                                        <span className="inline-flex rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                            Inactive
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                                                {boat.customizationRequestsCount}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Link
                                                        href={`/admin/boat-models/${boat.id}`}
                                                        title="View Details & Gallery"
                                                        className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </Link>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openEditDrawer(boat)}
                                                        title="Edit Boat Model"
                                                        className="h-8 px-2"
                                                    >
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleTogglePublish(boat)}
                                                        title={boat.isPublished ? 'Unpublish' : 'Publish to Catalogue'}
                                                        className={`h-8 px-2 ${
                                                            boat.isPublished
                                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                                : 'text-slate-500 dark:text-slate-400'
                                                        }`}
                                                    >
                                                        <Globe className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleToggleStatus(boat)}
                                                        title={boat.isActive ? 'Deactivate' : 'Activate'}
                                                        className={`h-8 px-2 ${
                                                            boat.isActive
                                                                ? 'text-amber-600 dark:text-amber-400'
                                                                : 'text-emerald-600 dark:text-emerald-400'
                                                        }`}
                                                    >
                                                        <Power className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setDeletingBoat(boat);
                                                        }}
                                                        title="Delete Boat Model"
                                                        className="h-8 px-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <AdminPagination
                        currentPage={boatModels.current_page}
                        lastPage={boatModels.last_page}
                        total={boatModels.total}
                        from={boatModels.from}
                        to={boatModels.to}
                        links={boatModels.links}
                    />
                </div>
            </div>

            {/* Add / Edit Right-Side Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingBoat ? `Edit ${editingBoat.name}` : 'Add New Boat Model'}
                subtitle="Enter verified specifications, optional dimensions, thumbnail, and catalogue visibility."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="bm-name">Boat Name *</Label>
                            <Input
                                id="bm-name"
                                value={formState.name}
                                onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                                placeholder="e.g. Negombo 22ft FRP Explorer"
                                required
                            />
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Auto slug preview: <span className="font-mono text-[#126B9A] dark:text-sky-400">/{previewSlug(formState.name)}</span>
                            </p>
                            <InputError message={errors.name} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="bm-code">Unique Model Number *</Label>
                            <Input
                                id="bm-code"
                                value={formState.model_number}
                                onChange={(e) => setFormState((p) => ({ ...p, model_number: e.target.value }))}
                                placeholder="e.g. BC-OD-22"
                                required
                            />
                            <InputError message={errors.model_number} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="bm-category">Category *</Label>
                            <select
                                id="bm-category"
                                value={formState.boat_category_id}
                                onChange={(e) => setFormState((p) => ({ ...p, boat_category_id: e.target.value }))}
                                required
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                                <option value="">Select category...</option>
                                {categories.map((cat) => (
                                    <option key={cat.id} value={String(cat.id)}>
                                        {cat.name}
                                        {!cat.isActive ? ' (Inactive)' : ''}
                                    </option>
                                ))}
                            </select>
                            <InputError message={errors.boat_category_id} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="bm-desc">Description</Label>
                        <textarea
                            id="bm-desc"
                            rows={3}
                            value={formState.description}
                            onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                            placeholder="Hull profile, sea handling, and intended fishing zone..."
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                        <InputError message={errors.description} />
                    </div>

                    {/* Dimensions & Specs */}
                    <div className="grid grid-cols-4 gap-2.5">
                        <div className="space-y-1">
                            <Label htmlFor="bm-len" className="text-xs">
                                Length
                            </Label>
                            <Input
                                id="bm-len"
                                type="number"
                                step="0.01"
                                min="0.1"
                                value={formState.length}
                                onChange={(e) => setFormState((p) => ({ ...p, length: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="bm-wid" className="text-xs">
                                Width / Beam
                            </Label>
                            <Input
                                id="bm-wid"
                                type="number"
                                step="0.01"
                                min="0.1"
                                value={formState.width}
                                onChange={(e) => setFormState((p) => ({ ...p, width: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="bm-hei" className="text-xs">
                                Depth
                            </Label>
                            <Input
                                id="bm-hei"
                                type="number"
                                step="0.01"
                                min="0.1"
                                value={formState.height}
                                onChange={(e) => setFormState((p) => ({ ...p, height: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="bm-unit" className="text-xs">
                                Unit
                            </Label>
                            <select
                                id="bm-unit"
                                value={formState.measurement_unit}
                                onChange={(e) => setFormState((p) => ({ ...p, measurement_unit: e.target.value === 'ft' ? 'ft' : 'm' }))}
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                                <option value="m">Meters (m)</option>
                                <option value="ft">Feet (ft)</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                            <Label htmlFor="bm-material" className="text-xs">
                                Material
                            </Label>
                            <Input
                                id="bm-material"
                                value={formState.material}
                                onChange={(e) => setFormState((p) => ({ ...p, material: e.target.value }))}
                                placeholder="e.g. FRP / Fiberglass"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="bm-capacity" className="text-xs">
                                Crew / Hold Capacity
                            </Label>
                            <Input
                                id="bm-capacity"
                                value={formState.capacity}
                                onChange={(e) => setFormState((p) => ({ ...p, capacity: e.target.value }))}
                                placeholder="e.g. 4 Crew / 1,200 kg Fish Hold"
                            />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                            <Label htmlFor="bm-engine" className="text-xs">
                                Engine Compatibility
                            </Label>
                            <Input
                                id="bm-engine"
                                value={formState.engine_compatibility}
                                onChange={(e) => setFormState((p) => ({ ...p, engine_compatibility: e.target.value }))}
                                placeholder="e.g. Single 40–60 HP Outboard / Inboard Diesel"
                            />
                        </div>
                    </div>

                    {/* Additional Technical Specifications */}
                    <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Additional Specifications</span>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setSpecPairs((prev) => [...prev, { key: '', value: '' }])}
                                className="h-7 px-2 text-xs"
                            >
                                <Plus className="mr-1 h-3 w-3" /> Add Row
                            </Button>
                        </div>
                        {specPairs.length === 0 ? (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Optional key/value technical parameters.</p>
                        ) : (
                            <div className="space-y-2">
                                {specPairs.map((pair, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                        <Input
                                            value={pair.key}
                                            placeholder="Spec name"
                                            onChange={(e) =>
                                                setSpecPairs((prev) => prev.map((item, i) => (i === idx ? { ...item, key: e.target.value } : item)))
                                            }
                                            className="h-8 text-xs"
                                        />
                                        <Input
                                            value={pair.value}
                                            placeholder="Value"
                                            onChange={(e) =>
                                                setSpecPairs((prev) => prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item)))
                                            }
                                            className="h-8 text-xs"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setSpecPairs((prev) => prev.filter((_, i) => i !== idx))}
                                            className="rounded p-1 text-slate-400 hover:text-rose-500"
                                            aria-label="Remove spec row"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Thumbnail & Gallery */}
                    <div className="space-y-1.5">
                        <Label htmlFor="bm-thumb">Thumbnail Image</Label>
                        {thumbPreview ? (
                            <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                                <img src={thumbPreview} alt="Thumbnail preview" className="h-36 w-full object-cover" />
                                <button
                                    type="button"
                                    onClick={clearThumb}
                                    aria-label="Remove thumbnail"
                                    className="absolute top-2 right-2 rounded-full bg-slate-900/75 p-1.5 text-white hover:bg-rose-600"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        ) : (
                            <label
                                htmlFor="bm-thumb"
                                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-[#0891B2] dark:border-slate-700 dark:bg-slate-950/60"
                            >
                                <ImagePlus className="h-5 w-5 text-slate-400" />
                                <span className="mt-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                                    Upload boat thumbnail (PNG, JPG, WebP)
                                </span>
                            </label>
                        )}
                        <input id="bm-thumb" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleThumbChange} className="sr-only" />
                        <InputError message={errors.thumbnail} />
                    </div>

                    {!editingBoat && (
                        <div className="space-y-1.5">
                            <Label htmlFor="bm-gallery">Gallery Images (Optional multiple)</Label>
                            <Input
                                id="bm-gallery"
                                type="file"
                                multiple
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(e) => setFormState((p) => ({ ...p, galleryFiles: Array.from(e.target.files ?? []) }))}
                            />
                            <InputError message={errors.images} />
                        </div>
                    )}

                    {/* Visibility & Ordering */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <div className="space-y-1">
                            <Label htmlFor="bm-order" className="text-xs">
                                Display Order
                            </Label>
                            <Input
                                id="bm-order"
                                type="number"
                                min={0}
                                max={9999}
                                value={formState.sort_order}
                                onChange={(e) => setFormState((p) => ({ ...p, sort_order: Number(e.target.value) || 0 }))}
                            />
                        </div>
                        <div className="space-y-2 pt-1 text-xs">
                            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                <input
                                    type="checkbox"
                                    checked={formState.is_active}
                                    onChange={(e) => setFormState((p) => ({ ...p, is_active: e.target.checked }))}
                                />
                                Active
                            </label>
                            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                <input
                                    type="checkbox"
                                    checked={formState.is_published}
                                    onChange={(e) => setFormState((p) => ({ ...p, is_published: e.target.checked }))}
                                />
                                Published
                            </label>
                            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                <input
                                    type="checkbox"
                                    checked={formState.is_featured}
                                    onChange={(e) => setFormState((p) => ({ ...p, is_featured: e.target.checked }))}
                                />
                                Featured on Home
                            </label>
                        </div>
                    </div>

                    <InputError message={errors.is_published} />

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {editingBoat ? 'Save Changes' : 'Create Boat Model'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            {/* Safe Delete Dialog */}
            <ConfirmActionDialog
                open={deletingBoat !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingBoat(null);
                        setDeleteError(null);
                    }
                }}
                title={`Delete "${deletingBoat?.name ?? ''}"?`}
                description={
                    deleteError
                        ? deleteError
                        : deletingBoat && deletingBoat.customizationRequestsCount > 0
                          ? `This model is referenced by ${deletingBoat.customizationRequestsCount} submitted customization request(s) and cannot be permanently deleted. Deactivate or unpublish it instead.`
                          : 'This permanently deletes the boat model and any unreferenced gallery images.'
                }
                confirmLabel="Delete Boat Model"
                variant="danger"
                onConfirm={handleConfirmDelete}
            />
        </AdminLayout>
    );
}
