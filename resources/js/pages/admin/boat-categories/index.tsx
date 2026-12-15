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
import { AdminBoatCategoryRow, PaginatedPayload } from '@/types/admin';
import { Head, router } from '@inertiajs/react';
import { ArrowUpDown, Eye, FolderOpen, ImagePlus, Layers, Pencil, Plus, Power, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';

interface AdminBoatCategoriesIndexProps {
    categories: PaginatedPayload<AdminBoatCategoryRow>;
    filters: {
        search: string;
        status: string;
        sort_by: string;
        sort_dir: string;
    };
}

function previewSlug(value: string): string {
    const slug = value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    return slug || 'boat-category';
}

export default function AdminBoatCategoriesIndex({ categories, filters }: AdminBoatCategoriesIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<AdminBoatCategoryRow | null>(null);
    const [viewingCategory, setViewingCategory] = useState<AdminBoatCategoryRow | null>(null);
    const [deletingCategory, setDeletingCategory] = useState<AdminBoatCategoryRow | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});
    const [data, setDataState] = useState<{
        name: string;
        description: string;
        sort_order: number;
        is_active: boolean;
        image: File | null;
        remove_image: boolean;
    }>({
        name: '',
        description: '',
        sort_order: 0,
        is_active: true,
        image: null,
        remove_image: false,
    });

    const setField = <K extends keyof typeof data>(key: K, value: (typeof data)[K]) => {
        setDataState((prev) => ({ ...prev, [key]: value }));
    };

    const setData = setField;
    const errors = formErrors;
    const processing = submitting;
    const clearErrors = () => setFormErrors({});
    const reset = () =>
        setDataState({
            name: '',
            description: '',
            sort_order: 0,
            is_active: true,
            image: null,
            remove_image: false,
        });

    useEffect(() => {
        return () => {
            if (previewUrl && previewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            status,
            sort_by: filters.sort_by,
            sort_dir: filters.sort_dir,
            ...overrides,
        };

        router.get(
            '/admin/boat-categories',
            {
                search: merged.search || undefined,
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
        clearErrors();
        setEditingCategory(null);
        setPreviewUrl(null);
        reset();
        setDataState({
            name: '',
            description: '',
            sort_order: 0,
            is_active: true,
            image: null,
            remove_image: false,
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (category: AdminBoatCategoryRow) => {
        clearErrors();
        setEditingCategory(category);
        setPreviewUrl(category.imageUrl);
        setDataState({
            name: category.name,
            description: category.description ?? '',
            sort_order: category.sortOrder,
            is_active: category.isActive,
            image: null,
            remove_image: false,
        });
        setDrawerOpen(true);
    };

    const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (previewUrl && previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(previewUrl);
        }

        if (file) {
            setData('image', file);
            setData('remove_image', false);
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleClearSelectedImage = () => {
        if (previewUrl && previewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(previewUrl);
        }
        setData('image', null);
        setData('remove_image', Boolean(editingCategory?.imageUrl));
        setPreviewUrl(null);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        const payload: Record<string, string | number | boolean | File> = {
            name: data.name,
            description: data.description,
            sort_order: data.sort_order,
            is_active: data.is_active ? 1 : 0,
            remove_image: data.remove_image ? 1 : 0,
        };

        if (data.image) {
            payload.image = data.image;
        }

        if (editingCategory) {
            router.post(
                `/admin/boat-categories/${editingCategory.id}`,
                {
                    ...payload,
                    _method: 'patch',
                },
                {
                    forceFormData: true,
                    preserveScroll: true,
                    onStart: () => {
                        setSubmitting(true);
                        setFormErrors({});
                    },
                    onError: (errs) => setFormErrors(errs),
                    onSuccess: () => setDrawerOpen(false),
                    onFinish: () => setSubmitting(false),
                },
            );
            return;
        }

        router.post('/admin/boat-categories', payload, {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => {
                setSubmitting(true);
                setFormErrors({});
            },
            onError: (errs) => setFormErrors(errs),
            onSuccess: () => setDrawerOpen(false),
            onFinish: () => setSubmitting(false),
        });
    };

    const handleToggleStatus = (category: AdminBoatCategoryRow) => {
        router.patch(`/admin/boat-categories/${category.id}/status`, { is_active: !category.isActive }, { preserveScroll: true });
    };

    const handleConfirmDelete = () => {
        if (!deletingCategory) return;
        setDeleteError(null);

        router.delete(`/admin/boat-categories/${deletingCategory.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingCategory(null);
            },
            onError: (errs) => {
                setDeleteError(errs.category ?? 'Unable to delete this boat category.');
            },
        });
    };

    return (
        <AdminLayout
            title="Boat Categories"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-categories' },
                { title: 'Boat Categories', href: '/admin/boat-categories' },
            ]}
        >
            <Head title="Boat Categories — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="Boat Categories"
                    description="Organize Sri Lankan FRP fishing vessel classes, display ordering, imagery, and catalogue visibility."
                    actions={
                        <Button type="button" onClick={openCreateDrawer} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            <Plus className="mr-1.5 h-4 w-4" />
                            Add New Category
                        </Button>
                    }
                />

                {/* Search & Filters */}
                <form
                    onSubmit={handleFilterSubmit}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900"
                >
                    <div className="flex-1 space-y-1">
                        <Label htmlFor="cat-search" className="text-xs text-slate-600 dark:text-slate-300">
                            Search Categories (Name, Slug, Description)
                        </Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="cat-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="e.g. Multiday Trawler, Outrigger, Coastal..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                            />
                        </div>
                    </div>

                    <div className="w-full space-y-1 sm:w-44">
                        <Label htmlFor="cat-status" className="text-xs text-slate-600 dark:text-slate-300">
                            Status
                        </Label>
                        <select
                            id="cat-status"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                runQuery({ status: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Categories</option>
                            <option value="active">Active Only</option>
                            <option value="inactive">Inactive Only</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button type="submit" size="sm" className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Apply
                        </Button>
                        {(search || status) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    setStatus('');
                                    router.get('/admin/boat-categories');
                                }}
                            >
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Clear
                            </Button>
                        )}
                    </div>
                </form>

                {/* Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {categories.data.length === 0 ? (
                        <EmptyState
                            icon={FolderOpen}
                            title="No Boat Categories Found"
                            description="Create a boat category or adjust your active search and status filters."
                            action={
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={openCreateDrawer}
                                    className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                >
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add New Category
                                </Button>
                            }
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('name')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Slug & Description <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('boat_models_count')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Boat Models <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('sort_order')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Order <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {categories.data.map((cat) => (
                                        <tr key={cat.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                                        {cat.imageUrl ? (
                                                            <img src={cat.imageUrl} alt={cat.name} className="h-full w-full object-cover" />
                                                        ) : (
                                                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                                <Layers className="h-4 w-4" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-semibold text-slate-900 dark:text-white">{cat.name}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="max-w-xs px-4 py-3">
                                                <p className="font-mono text-[11px] font-medium text-[#126B9A] dark:text-sky-400">/{cat.slug}</p>
                                                <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                                    {cat.description || 'No description provided'}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                                                    {cat.boatModelsCount} {cat.boatModelsCount === 1 ? 'model' : 'models'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
                                                {cat.sortOrder}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        cat.isActive
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                    }`}
                                                >
                                                    {cat.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => setViewingCategory(cat)}
                                                        title="View Category"
                                                        className="h-8 px-2"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openEditDrawer(cat)}
                                                        title="Edit Category"
                                                        className="h-8 px-2"
                                                    >
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleToggleStatus(cat)}
                                                        title={cat.isActive ? 'Deactivate Category' : 'Activate Category'}
                                                        className={`h-8 px-2 ${
                                                            cat.isActive
                                                                ? 'text-amber-600 hover:text-amber-700 dark:text-amber-400'
                                                                : 'text-emerald-600 hover:text-emerald-700 dark:text-emerald-400'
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
                                                            setDeletingCategory(cat);
                                                        }}
                                                        title="Delete Category"
                                                        className="h-8 px-2 text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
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
                        currentPage={categories.current_page}
                        lastPage={categories.last_page}
                        total={categories.total}
                        from={categories.from}
                        to={categories.to}
                        links={categories.links}
                    />
                </div>
            </div>

            {/* Create / Edit Right-Side Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingCategory ? 'Edit Boat Category' : 'Add New Boat Category'}
                subtitle="Categories group Sri Lankan FRP fishing boats in the catalogue and mobile API. Inactive categories are hidden from customers."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="cat-form-name">Category Name *</Label>
                        <Input
                            id="cat-form-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="e.g. Single-Day Coastal Boats"
                            required
                        />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Auto-generated slug preview: <span className="font-mono text-[#126B9A] dark:text-sky-400">/{previewSlug(data.name)}</span>
                        </p>
                        <InputError message={errors.name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="cat-form-image">Category Image (PNG, JPEG, WebP — max 5 MB)</Label>
                        {previewUrl ? (
                            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                                <img src={previewUrl} alt="Category preview" className="h-40 w-full object-cover" />
                                <button
                                    type="button"
                                    onClick={handleClearSelectedImage}
                                    aria-label="Remove category image"
                                    className="absolute top-2 right-2 rounded-full bg-slate-900/75 p-1.5 text-white transition hover:bg-rose-600"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        ) : (
                            <label
                                htmlFor="cat-form-image"
                                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-[#0891B2] dark:border-slate-700 dark:bg-slate-950/60"
                            >
                                <ImagePlus className="h-6 w-6 text-slate-400" />
                                <span className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">Click to upload category image</span>
                                <span className="mt-0.5 text-[11px] text-slate-400">PNG, JPG, or WebP up to 5 MB</span>
                            </label>
                        )}
                        <input
                            id="cat-form-image"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleImageChange}
                            className="sr-only"
                        />
                        <InputError message={errors.image} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="cat-form-desc">Description</Label>
                        <textarea
                            id="cat-form-desc"
                            rows={3}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Brief description of this boat class and fishing application..."
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0891B2] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="cat-form-order">Display Order</Label>
                            <Input
                                id="cat-form-order"
                                type="number"
                                min={0}
                                max={9999}
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', Number(e.target.value) || 0)}
                            />
                            <InputError message={errors.sort_order} />
                        </div>

                        <div className="flex items-end pb-2">
                            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="rounded border-slate-300 text-[#092D40] focus:ring-[#0891B2]"
                                />
                                Active in catalogue
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {editingCategory ? 'Save Changes' : 'Create Category'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            {/* View Category Drawer */}
            <RightDrawer
                open={viewingCategory !== null}
                onClose={() => setViewingCategory(null)}
                title={viewingCategory?.name ?? 'Category Details'}
                subtitle="Inspect category metadata, visibility, and linked boat models."
            >
                {viewingCategory && (
                    <div className="space-y-5">
                        {viewingCategory.imageUrl && (
                            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                                <img src={viewingCategory.imageUrl} alt={viewingCategory.name} className="h-44 w-full object-cover" />
                            </div>
                        )}

                        <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                            <div>
                                <dt className="text-slate-500 dark:text-slate-400">Slug</dt>
                                <dd className="mt-0.5 font-mono font-semibold text-[#126B9A] dark:text-sky-400">/{viewingCategory.slug}</dd>
                            </div>
                            <div>
                                <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                                    {viewingCategory.isActive ? 'Active (Visible)' : 'Inactive (Hidden)'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-500 dark:text-slate-400">Display Order</dt>
                                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{viewingCategory.sortOrder}</dd>
                            </div>
                            <div>
                                <dt className="text-slate-500 dark:text-slate-400">Linked Boat Models</dt>
                                <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{viewingCategory.boatModelsCount}</dd>
                            </div>
                        </dl>

                        <div>
                            <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">Description</h4>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                {viewingCategory.description || 'No description entered.'}
                            </p>
                        </div>

                        <div>
                            <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                                Associated Boat Models ({viewingCategory.boatModelsCount})
                            </h4>
                            {viewingCategory.boatModels.length === 0 ? (
                                <p className="mt-2 rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                                    No boat models belong to this category yet.
                                </p>
                            ) : (
                                <ul className="mt-2 space-y-2">
                                    {viewingCategory.boatModels.map((boat) => (
                                        <li
                                            key={boat.id}
                                            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                                        >
                                            <div>
                                                <p className="font-semibold text-slate-900 dark:text-white">{boat.name}</p>
                                                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{boat.modelNumber}</p>
                                            </div>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                                    boat.isActive && boat.isPublished
                                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                }`}
                                            >
                                                {boat.isPublished ? 'Published' : 'Draft'}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}
            </RightDrawer>

            {/* Delete Confirmation Dialog */}
            <ConfirmActionDialog
                open={deletingCategory !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingCategory(null);
                        setDeleteError(null);
                    }
                }}
                title={`Delete "${deletingCategory?.name ?? ''}"?`}
                description={
                    deleteError
                        ? deleteError
                        : deletingCategory && deletingCategory.boatModelsCount > 0
                          ? `This category currently has ${deletingCategory.boatModelsCount} associated boat model(s) and cannot be deleted until those models are reassigned or removed. Consider deactivating it instead.`
                          : 'This permanently deletes the boat category and removes its uploaded image.'
                }
                confirmLabel="Delete Category"
                variant="danger"
                onConfirm={handleConfirmDelete}
            />
        </AdminLayout>
    );
}
