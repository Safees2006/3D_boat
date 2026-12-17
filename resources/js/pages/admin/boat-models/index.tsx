import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FileInput } from '@astryxdesign/core/FileInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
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
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                label="Pricing Rules"
                                variant="secondary"
                                onClick={() => router.visit('/admin/pricing-rules')}
                            />
                            <Button
                                label="Add New Boat"
                                variant="primary"
                                icon={<Plus className="h-4 w-4" />}
                                onClick={openCreateDrawer}
                            />
                        </div>
                    }
                />

                {/* Search & Filters */}
                <Card padding={4} elevation="low">
                    <form onSubmit={handleFilterSubmit} className="grid gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-5">
                            <TextInput
                                label="Search Boat Models (Name, Model No., Slug)"
                                startIcon={<Search className="h-4 w-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="e.g. Negombo Explorer, BC-FRP-01..."
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <Selector
                                label="Category"
                                hasSearch
                                value={categoryId || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setCategoryId(next);
                                    runQuery({ boat_category_id: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Categories' },
                                    ...categories.map((cat) => ({ value: String(cat.id), label: cat.name })),
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <Selector
                                label="Visibility"
                                value={status || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setStatus(next);
                                    runQuery({ status: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Statuses' },
                                    { value: 'published', label: 'Published' },
                                    { value: 'draft', label: 'Unpublished (Draft)' },
                                    { value: 'active', label: 'Active' },
                                    { value: 'inactive', label: 'Inactive' },
                                    { value: 'featured', label: 'Featured' },
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="flex items-end gap-2 sm:col-span-2">
                            <Button label="Apply" type="submit" size="sm" variant="primary" width="100%" />
                            {(search || categoryId || status) && (
                                <Button
                                    label="Clear Filters"
                                    tooltip="Clear Filters"
                                    size="sm"
                                    variant="secondary"
                                    isIconOnly
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    onClick={() => {
                                        setSearch('');
                                        setCategoryId('');
                                        setStatus('');
                                        router.get('/admin/boat-models');
                                    }}
                                />
                            )}
                        </div>
                    </form>
                </Card>

                {/* Boat Models Table */}
                <Card padding={0} elevation="low">
                    {boatModels.data.length === 0 ? (
                        <EmptyState
                            icon={Ship}
                            title="No Boat Models Found"
                            description="Add your first Sri Lankan FRP fishing boat model or clear your active search filters."
                            action={
                                <Button
                                    label="Add New Boat"
                                    size="sm"
                                    variant="primary"
                                    icon={<Plus className="h-3.5 w-3.5" />}
                                    onClick={openCreateDrawer}
                                />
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
                                                    <Badge
                                                        variant={boat.isPublished ? 'success' : 'warning'}
                                                        icon={
                                                            <StatusDot
                                                                variant={boat.isPublished ? 'success' : 'warning'}
                                                                label={boat.isPublished ? 'Published' : 'Draft'}
                                                            />
                                                        }
                                                        label={boat.isPublished ? 'Published' : 'Draft'}
                                                    />
                                                    {!boat.isActive && <Badge variant="neutral" label="Inactive" />}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                                                {boat.customizationRequestsCount}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        label="View Details & Gallery"
                                                        tooltip="View Details & Gallery"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Eye className="h-3.5 w-3.5" />}
                                                        onClick={() => router.visit(`/admin/boat-models/${boat.id}`)}
                                                    />
                                                    <Button
                                                        label="Edit Boat Model"
                                                        tooltip="Edit Boat Model"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Pencil className="h-3.5 w-3.5" />}
                                                        onClick={() => openEditDrawer(boat)}
                                                    />
                                                    <Button
                                                        label={boat.isPublished ? 'Unpublish' : 'Publish to Catalogue'}
                                                        tooltip={boat.isPublished ? 'Unpublish' : 'Publish to Catalogue'}
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Globe className="h-3.5 w-3.5" />}
                                                        onClick={() => handleTogglePublish(boat)}
                                                    />
                                                    <Button
                                                        label={boat.isActive ? 'Deactivate' : 'Activate'}
                                                        tooltip={boat.isActive ? 'Deactivate' : 'Activate'}
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Power className="h-3.5 w-3.5" />}
                                                        onClick={() => handleToggleStatus(boat)}
                                                    />
                                                    <Button
                                                        label="Delete Boat Model"
                                                        tooltip="Delete Boat Model"
                                                        size="sm"
                                                        variant="destructive"
                                                        isIconOnly
                                                        icon={<Trash2 className="h-3.5 w-3.5" />}
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setDeletingBoat(boat);
                                                        }}
                                                    />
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
                </Card>
            </div>

            {/* Add / Edit Right-Side Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingBoat ? `Edit ${editingBoat.name}` : 'Add New Boat Model'}
                subtitle="Enter verified specifications, optional dimensions, thumbnail, and catalogue visibility."
                isDirty={
                    drawerOpen &&
                    (editingBoat
                        ? String(editingBoat.boatCategoryId) !== formState.boat_category_id ||
                          editingBoat.name !== formState.name ||
                          editingBoat.modelNumber !== formState.model_number ||
                          (editingBoat.description ?? '') !== formState.description ||
                          (editingBoat.length !== null ? String(editingBoat.length) : '') !== formState.length ||
                          (editingBoat.width !== null ? String(editingBoat.width) : '') !== formState.width ||
                          (editingBoat.height !== null ? String(editingBoat.height) : '') !== formState.height ||
                          (editingBoat.material ?? '') !== formState.material ||
                          (editingBoat.capacity ?? '') !== formState.capacity ||
                          (editingBoat.engineCompatibility ?? '') !== formState.engine_compatibility ||
                          editingBoat.sortOrder !== formState.sort_order ||
                          editingBoat.isActive !== formState.is_active ||
                          editingBoat.isPublished !== formState.is_published ||
                          editingBoat.isFeatured !== formState.is_featured ||
                          formState.thumbnail !== null ||
                          formState.remove_thumbnail ||
                          formState.galleryFiles.length > 0
                        : formState.name !== '' ||
                          formState.model_number !== '' ||
                          formState.description !== '' ||
                          formState.length !== '' ||
                          formState.width !== '' ||
                          formState.height !== '' ||
                          formState.capacity !== '' ||
                          formState.engine_compatibility !== '' ||
                          formState.thumbnail !== null ||
                          formState.galleryFiles.length > 0 ||
                          specPairs.length > 0)
                }
                isSubmitting={submitting}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : editingBoat ? 'Save Changes' : 'Create Boat Model'}
                            type="submit"
                            form="boat-model-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="boat-model-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 sm:col-span-2">
                            <TextInput
                                label="Boat Name"
                                isRequired
                                value={formState.name}
                                onChange={(value) => setFormState((p) => ({ ...p, name: value }))}
                                placeholder="e.g. Negombo 22ft FRP Explorer"
                                status={errors.name ? { type: 'error', message: errors.name } : undefined}
                                width="100%"
                            />
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Auto slug preview: <span className="font-mono text-[#126B9A] dark:text-sky-400">/{previewSlug(formState.name)}</span>
                            </p>
                        </div>

                        <TextInput
                            label="Unique Model Number"
                            isRequired
                            value={formState.model_number}
                            onChange={(value) => setFormState((p) => ({ ...p, model_number: value }))}
                            placeholder="e.g. BC-OD-22"
                            status={errors.model_number ? { type: 'error', message: errors.model_number } : undefined}
                            width="100%"
                        />

                        <Selector
                            label="Category"
                            isRequired
                            value={formState.boat_category_id}
                            onChange={(val) => setFormState((p) => ({ ...p, boat_category_id: val ?? '' }))}
                            placeholder="Select category..."
                            options={categories.map((cat) => ({
                                value: String(cat.id),
                                label: `${cat.name}${!cat.isActive ? ' (Inactive)' : ''}`,
                            }))}
                            status={errors.boat_category_id ? { type: 'error', message: errors.boat_category_id } : undefined}
                            width="100%"
                        />
                    </div>

                    <TextArea
                        label="Description"
                        rows={3}
                        value={formState.description}
                        onChange={(value) => setFormState((p) => ({ ...p, description: value }))}
                        placeholder="Hull profile, sea handling, and intended fishing zone..."
                        status={errors.description ? { type: 'error', message: errors.description } : undefined}
                        width="100%"
                    />

                    {/* Dimensions & Specs */}
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <NumberInput
                            label="Length"
                            size="sm"
                            step={0.01}
                            min={0.1}
                            value={formState.length === '' ? null : Number(formState.length)}
                            onChange={(val) => setFormState((p) => ({ ...p, length: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Width / Beam"
                            size="sm"
                            step={0.01}
                            min={0.1}
                            value={formState.width === '' ? null : Number(formState.width)}
                            onChange={(val) => setFormState((p) => ({ ...p, width: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Depth"
                            size="sm"
                            step={0.01}
                            min={0.1}
                            value={formState.height === '' ? null : Number(formState.height)}
                            onChange={(val) => setFormState((p) => ({ ...p, height: String(val) }))}
                            width="100%"
                        />
                        <Selector
                            label="Unit"
                            size="sm"
                            value={formState.measurement_unit}
                            onChange={(val) => setFormState((p) => ({ ...p, measurement_unit: val === 'ft' ? 'ft' : 'm' }))}
                            options={[
                                { value: 'm', label: 'Meters (m)' },
                                { value: 'ft', label: 'Feet (ft)' },
                            ]}
                            width="100%"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <TextInput
                            label="Material"
                            size="sm"
                            value={formState.material}
                            onChange={(val) => setFormState((p) => ({ ...p, material: val }))}
                            placeholder="e.g. FRP / Fiberglass"
                            width="100%"
                        />
                        <TextInput
                            label="Crew / Hold Capacity"
                            size="sm"
                            value={formState.capacity}
                            onChange={(val) => setFormState((p) => ({ ...p, capacity: val }))}
                            placeholder="e.g. 4 Crew / 1,200 kg Fish Hold"
                            width="100%"
                        />
                        <div className="sm:col-span-2">
                            <TextInput
                                label="Engine Compatibility"
                                size="sm"
                                value={formState.engine_compatibility}
                                onChange={(val) => setFormState((p) => ({ ...p, engine_compatibility: val }))}
                                placeholder="e.g. Single 40–60 HP Outboard / Inboard Diesel"
                                width="100%"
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
                                variant="secondary"
                                label="Add Row"
                                icon={<Plus className="h-3 w-3" />}
                                onClick={() => setSpecPairs((prev) => [...prev, { key: '', value: '' }])}
                            />
                        </div>
                        {specPairs.length === 0 ? (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Optional key/value technical parameters.</p>
                        ) : (
                            <div className="space-y-2">
                                {specPairs.map((pair, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                        <div className="min-w-0 flex-1">
                                            <TextInput
                                                label="Specification name"
                                                isLabelHidden
                                                size="sm"
                                                value={pair.key}
                                                placeholder="Spec name"
                                                onChange={(val) =>
                                                    setSpecPairs((prev) => prev.map((item, i) => (i === idx ? { ...item, key: val } : item)))
                                                }
                                                width="100%"
                                            />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <TextInput
                                                label="Specification value"
                                                isLabelHidden
                                                size="sm"
                                                value={pair.value}
                                                placeholder="Value"
                                                onChange={(val) =>
                                                    setSpecPairs((prev) => prev.map((item, i) => (i === idx ? { ...item, value: val } : item)))
                                                }
                                                width="100%"
                                            />
                                        </div>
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
                        <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">Thumbnail Image</span>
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
                        <FileInput
                            label="Gallery Images (Optional multiple)"
                            isOptional
                            isMultiple
                            accept="image/png,image/jpeg,image/webp"
                            value={formState.galleryFiles}
                            onChange={(files) =>
                                setFormState((p) => ({
                                    ...p,
                                    galleryFiles: Array.isArray(files) ? files : files ? [files] : [],
                                }))
                            }
                            status={errors.images ? { type: 'error', message: errors.images } : undefined}
                            width="100%"
                        />
                    )}

                    {/* Visibility & Ordering */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <NumberInput
                            label="Display Order"
                            size="sm"
                            min={0}
                            max={9999}
                            isIntegerOnly
                            value={formState.sort_order}
                            onChange={(val) => setFormState((p) => ({ ...p, sort_order: val }))}
                            width="100%"
                        />
                        <div className="space-y-2 pt-1 text-xs">
                            <CheckboxInput
                                label="Active"
                                size="sm"
                                value={formState.is_active}
                                onChange={(checked) => setFormState((p) => ({ ...p, is_active: checked }))}
                            />
                            <CheckboxInput
                                label="Published"
                                size="sm"
                                value={formState.is_published}
                                onChange={(checked) => setFormState((p) => ({ ...p, is_published: checked }))}
                            />
                            <CheckboxInput
                                label="Featured on Home"
                                size="sm"
                                value={formState.is_featured}
                                onChange={(checked) => setFormState((p) => ({ ...p, is_featured: checked }))}
                            />
                        </div>
                    </div>

                    <InputError message={errors.is_published} />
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
