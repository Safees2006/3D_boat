import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { RightDrawer } from '@/components/admin/RightDrawer';
import AdminLayout from '@/layouts/admin-layout';
import { AdminLogoRow, PaginatedPayload } from '@/types/admin';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, router, useForm } from '@inertiajs/react';
import { Image, Pencil, Plus, Power, RotateCcw, Search, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminLogosIndexProps {
    logos: PaginatedPayload<AdminLogoRow>;
    filters: {
        search: string;
        scope: string;
        status: string;
    };
}

export default function AdminLogosIndex({ logos, filters }: AdminLogosIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [scope, setScope] = useState(filters.scope);
    const [status, setStatus] = useState(filters.status);
    const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null);
    const [editingLogo, setEditingLogo] = useState<AdminLogoRow | null>(null);
    const [deletingLogo, setDeletingLogo] = useState<AdminLogoRow | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const { data, setData, post, patch, processing, errors, clearErrors, reset } = useForm<{
        display_name: string;
        image: File | null;
        is_library_logo: boolean;
        is_active: boolean;
    }>({
        display_name: '',
        image: null,
        is_library_logo: true,
        is_active: true,
    });

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = { search, scope, status, ...overrides };
        router.get(
            '/admin/logos',
            {
                search: merged.search || undefined,
                scope: merged.scope || undefined,
                status: merged.status || undefined,
            },
            { preserveState: true },
        );
    };

    const openCreateDrawer = () => {
        clearErrors();
        reset();
        setData({ display_name: '', image: null, is_library_logo: true, is_active: true });
        setEditingLogo(null);
        setDrawerMode('create');
    };

    const openEditDrawer = (logo: AdminLogoRow) => {
        clearErrors();
        setEditingLogo(logo);
        setData({
            display_name: logo.displayName,
            image: null,
            is_library_logo: logo.isLibraryLogo,
            is_active: logo.isActive,
        });
        setDrawerMode('edit');
    };

    const closeDrawer = () => {
        setDrawerMode(null);
        setEditingLogo(null);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (drawerMode === 'create') {
            post('/admin/logos', {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: closeDrawer,
            });
            return;
        }
        if (drawerMode === 'edit' && editingLogo) {
            patch(`/admin/logos/${editingLogo.id}`, {
                preserveScroll: true,
                onSuccess: closeDrawer,
            });
        }
    };

    const handleToggleStatus = (logo: AdminLogoRow) => {
        router.patch(
            `/admin/logos/${logo.id}/status`,
            { is_active: !logo.isActive },
            { preserveScroll: true },
        );
    };

    const handleDelete = () => {
        if (!deletingLogo) return;
        setIsDeleting(true);
        router.delete(`/admin/logos/${deletingLogo.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeletingLogo(null),
            onFinish: () => setIsDeleting(false),
        });
    };

    const isDirty =
        drawerMode === 'create'
            ? Boolean(data.display_name || data.image)
            : drawerMode === 'edit' && editingLogo !== null
              ? data.display_name !== editingLogo.displayName ||
                data.is_library_logo !== editingLogo.isLibraryLogo ||
                data.is_active !== editingLogo.isActive
              : false;

    return (
        <AdminLayout
            title="Logos"
            breadcrumbs={[
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Logos', href: '/admin/logos' },
            ]}
        >
            <Head title="Logos — BoatCraft Admin" />

            <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        Manage reusable boat yard logos and inspect custom logos uploaded during customization sessions.
                    </p>
                    <Button label="Upload Logo" size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={openCreateDrawer} />
                </div>

                <Card padding={4} elevation="low">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            runQuery();
                        }}
                        className="flex flex-col gap-3 sm:flex-row sm:items-end"
                    >
                        <div className="flex-1">
                            <TextInput
                                label="Search Logos"
                                startIcon={<Search className="h-4 w-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Search logo name or design ref..."
                                width="100%"
                            />
                        </div>
                        <div className="w-full sm:w-44">
                            <Selector
                                label="Source"
                                value={scope || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setScope(next);
                                    runQuery({ scope: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Logos' },
                                    { value: 'library', label: 'Studio Library' },
                                    { value: 'design_uploads', label: 'Session Uploads' },
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="w-full sm:w-40">
                            <Selector
                                label="Status"
                                value={status || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setStatus(next);
                                    runQuery({ status: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Statuses' },
                                    { value: 'active', label: 'Active' },
                                    { value: 'inactive', label: 'Inactive' },
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <Button label="Filter" type="submit" size="sm" variant="primary" />
                            <Button
                                label="Clear"
                                size="sm"
                                variant="secondary"
                                icon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={() => {
                                    setSearch('');
                                    setScope('');
                                    setStatus('');
                                    router.get('/admin/logos');
                                }}
                            />
                        </div>
                    </form>
                </Card>

                <Card padding={0} elevation="low">
                    {logos.data.length === 0 ? (
                        <EmptyState
                            icon={Image}
                            title="No logos uploaded"
                            description="Upload transparent PNG, JPEG, or WebP logos to make them selectable inside the Customization Studio."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Logo Preview</th>
                                        <th className="px-4 py-3">Name &amp; UUID</th>
                                        <th className="px-4 py-3">Dimensions</th>
                                        <th className="px-4 py-3">Source</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {logos.data.map((logo) => (
                                        <tr key={logo.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="flex h-12 w-16 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                                                    <img src={logo.fileUrl} alt={logo.displayName} className="max-h-full max-w-full object-contain" />
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900 dark:text-white">{logo.displayName}</p>
                                                <p className="font-mono text-[11px] text-slate-500">{logo.uuid}</p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                {logo.width && logo.height ? `${logo.width} × ${logo.height}px` : '—'} ·{' '}
                                                {Math.round(logo.fileSize / 1024)} KB
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                {logo.isLibraryLogo ? (
                                                    <Badge variant="info" label="Studio Library" />
                                                ) : (
                                                    <Badge variant="neutral" label={logo.draftReference ?? 'Session Upload'} />
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge variant={logo.isActive ? 'success' : 'neutral'} label={logo.isActive ? 'Active' : 'Inactive'} />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Button
                                                        label="Edit"
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Pencil className="h-3.5 w-3.5" />}
                                                        onClick={() => openEditDrawer(logo)}
                                                    />
                                                    <Button
                                                        label={logo.isActive ? 'Disable' : 'Enable'}
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Power className="h-3.5 w-3.5" />}
                                                        onClick={() => handleToggleStatus(logo)}
                                                    />
                                                    <Button
                                                        label="Delete"
                                                        size="sm"
                                                        variant="ghost"
                                                        isIconOnly
                                                        icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                                                        onClick={() => setDeletingLogo(logo)}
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
                        currentPage={logos.current_page}
                        lastPage={logos.last_page}
                        total={logos.total}
                        from={logos.from}
                        to={logos.to}
                        links={logos.links}
                    />
                </Card>
            </div>

            <RightDrawer
                open={drawerMode !== null}
                onClose={closeDrawer}
                title={drawerMode === 'create' ? 'Upload Boat Yard Logo' : 'Edit Logo Details'}
                subtitle="Logos can be picked directly inside the 3D Boat Customization Studio."
                isDirty={isDirty}
                isSubmitting={processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : drawerMode === 'create' ? 'Upload Logo' : 'Save Changes'}
                            type="submit"
                            form="admin-logo-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="admin-logo-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <TextInput
                        label="Logo Display Name"
                        isRequired={drawerMode === 'edit'}
                        isOptional={drawerMode === 'create'}
                        value={data.display_name}
                        onChange={(v) => setData('display_name', v)}
                        status={errors.display_name ? { type: 'error', message: errors.display_name } : undefined}
                        placeholder="e.g. Negombo Fishery Guild Crest"
                        width="100%"
                    />

                    {drawerMode === 'create' && (
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Logo File (PNG / JPEG / WebP) <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(e) => setData('image', e.target.files?.[0] ?? null)}
                                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-sky-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            />
                            {errors.image && <p className="mt-1 text-xs text-rose-600">{errors.image}</p>}
                        </div>
                    )}

                    {drawerMode === 'edit' && (
                        <CheckboxInput
                            label="Show in Studio Logo Library"
                            value={data.is_library_logo}
                            onChange={(checked: boolean) => setData('is_library_logo', checked)}
                        />
                    )}

                    <CheckboxInput
                        label="Active"
                        value={data.is_active}
                        onChange={(checked: boolean) => setData('is_active', checked)}
                    />
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingLogo !== null}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) setDeletingLogo(null);
                }}
                onConfirm={handleDelete}
                title="Delete Logo"
                description={`Remove "${deletingLogo?.displayName ?? ''}"? Logos used by saved designs or confirmed orders are protected.`}
                confirmLabel="Delete Logo"
                reasonLabel=""
                processing={isDeleting}
                variant="danger"
            />
        </AdminLayout>
    );
}
