import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { SavedDesignStatusBadge } from '@/components/admin/StatusIndicator';
import AdminLayout from '@/layouts/admin-layout';
import { AdminSavedDesignRow, PaginatedPayload, SavedDesignStatusValue } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Anchor,
    Archive,
    ArchiveRestore,
    BookmarkCheck,
    Compass,
    Copy,
    Download,
    Eye,
    FileCode2,
    FileText,
    PackageCheck,
    Pencil,
    RotateCcw,
    Search,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminSavedDesignsIndexProps {
    designs: PaginatedPayload<AdminSavedDesignRow>;
    statuses: Array<{ value: string; label: string }>;
    boatModels: Array<{ id: number; name: string; modelNumber: string }>;
    customers: Array<{ id: number; fullName: string; phoneNumber: string }>;
    filters: {
        search: string;
        status: string;
        customer_id: string;
        boat_model_id: string;
        sort_by: string;
        sort_dir: string;
    };
}

export default function AdminSavedDesignsIndex({
    designs,
    statuses,
    boatModels,
    customers,
    filters,
}: AdminSavedDesignsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [customerId, setCustomerId] = useState(filters.customer_id);
    const [boatModelId, setBoatModelId] = useState(filters.boat_model_id);
    const [editingDesign, setEditingDesign] = useState<AdminSavedDesignRow | null>(null);
    const [downloadDesign, setDownloadDesign] = useState<AdminSavedDesignRow | null>(null);
    const [archivingDesign, setArchivingDesign] = useState<AdminSavedDesignRow | null>(null);
    const [isArchiving, setIsArchiving] = useState(false);

    const { data, setData, patch, processing, errors, clearErrors } = useForm<{
        title: string;
        customer_id: string;
        status: SavedDesignStatusValue;
        notes: string;
    }>({
        title: '',
        customer_id: '',
        status: 'approved',
        notes: '',
    });

    const applyFilters = (e?: FormEvent) => {
        e?.preventDefault();
        router.get(
            '/admin/saved-designs',
            {
                search: search || undefined,
                status: status || undefined,
                customer_id: customerId || undefined,
                boat_model_id: boatModelId || undefined,
            },
            { preserveState: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('');
        setCustomerId('');
        setBoatModelId('');
        router.get('/admin/saved-designs');
    };

    const openEditDrawer = (design: AdminSavedDesignRow) => {
        clearErrors();
        setEditingDesign(design);
        setData({
            title: design.title,
            customer_id: design.customerId ? String(design.customerId) : '',
            status: design.status,
            notes: '',
        });
    };

    const handleUpdateDesign = (e: FormEvent) => {
        e.preventDefault();
        if (!editingDesign) return;
        patch(`/admin/saved-designs/${editingDesign.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingDesign(null),
        });
    };

    const handleArchiveOrRestore = () => {
        if (!archivingDesign) return;
        setIsArchiving(true);
        const endpoint =
            archivingDesign.status === 'archived'
                ? `/admin/saved-designs/${archivingDesign.id}/restore`
                : `/admin/saved-designs/${archivingDesign.id}/archive`;

        router.post(
            endpoint,
            {},
            {
                preserveScroll: true,
                onSuccess: () => setArchivingDesign(null),
                onFinish: () => setIsArchiving(false),
            },
        );
    };

    return (
        <AdminLayout
            title="Saved Designs"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Saved Designs', href: '/admin/saved-designs' },
            ]}
        >
            <Head title="Saved Designs — BoatCraft" />

            <div className="space-y-5">
                <PageHeader
                    title="Saved Boat Designs"
                    description="Manage saved customer boat customizations, open designs in the 3D Studio, duplicate options, export files, or create yard orders."
                    actions={
                        <Button
                            label="New Customization"
                            size="sm"
                            variant="primary"
                            icon={<Compass className="h-4 w-4" />}
                            onClick={() => router.visit('/admin/studio?fresh=1')}
                        />
                    }
                />

                <Card padding={4} elevation="low">
                    <form onSubmit={applyFilters} className="grid gap-3 md:grid-cols-12">
                        <div className="md:col-span-4">
                            <TextInput
                                label="Search"
                                isLabelHidden
                                startIcon={<Search className="h-3.5 w-3.5" />}
                                size="sm"
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Search DES reference, customer, boat name..."
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Selector
                                label="Status"
                                isLabelHidden
                                size="sm"
                                value={status || '__all__'}
                                onChange={(v) => setStatus(!v || v === '__all__' ? '' : v)}
                                options={[{ value: '__all__', label: 'Active Designs' }, ...statuses]}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <Selector
                                label="Customer"
                                isLabelHidden
                                hasSearch
                                size="sm"
                                value={customerId || '__all__'}
                                onChange={(v) => setCustomerId(!v || v === '__all__' ? '' : v)}
                                options={[
                                    { value: '__all__', label: 'All Customers' },
                                    ...customers.map((c) => ({ value: String(c.id), label: `${c.fullName} (${c.phoneNumber})` })),
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <Selector
                                label="Boat Model"
                                isLabelHidden
                                size="sm"
                                value={boatModelId || '__all__'}
                                onChange={(v) => setBoatModelId(!v || v === '__all__' ? '' : v)}
                                options={[
                                    { value: '__all__', label: 'All Boats' },
                                    ...boatModels.map((b) => ({ value: String(b.id), label: `${b.name} (${b.modelNumber})` })),
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="flex items-center gap-2 md:col-span-12">
                            <Button label="Apply Filters" type="submit" size="sm" variant="primary" />
                            <Button label="Reset" size="sm" variant="secondary" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={resetFilters} />
                        </div>
                    </form>
                </Card>

                <Card padding={0} elevation="low">
                    {designs.data.length === 0 ? (
                        <EmptyState
                            icon={BookmarkCheck}
                            title="No saved designs found"
                            description="Start a New Customization session in the 3D Studio to save an approved boat design."
                        />
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                        <tr>
                                            <th className="px-4 py-3">Design &amp; Thumbnail</th>
                                            <th className="px-4 py-3">Customer</th>
                                            <th className="px-4 py-3">Boat Model</th>
                                            <th className="px-4 py-3">Dates</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {designs.data.map((design) => (
                                            <tr key={design.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <div className="h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                                            {design.thumbnailUrl ? (
                                                                <img
                                                                    src={design.thumbnailUrl}
                                                                    alt={design.referenceNumber}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            ) : (
                                                                <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                                    <Anchor className="h-4 w-4" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <Link
                                                                href={`/admin/saved-designs/${design.id}`}
                                                                className="font-mono text-xs font-bold text-[#126B9A] hover:underline dark:text-sky-300"
                                                            >
                                                                {design.referenceNumber}
                                                            </Link>
                                                            <p className="max-w-[200px] truncate text-xs font-semibold text-slate-900 dark:text-white">
                                                                {design.title}
                                                            </p>
                                                            {design.boatName && (
                                                                <p className="text-[11px] text-slate-500">Boat Name: “{design.boatName}”</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <p className="font-medium text-slate-900 dark:text-white">{design.customerName}</p>
                                                    {design.customerPhone && <p className="text-[11px] text-slate-500">{design.customerPhone}</p>}
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <p className="font-medium text-slate-800 dark:text-slate-200">{design.boatModelName}</p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {design.boatModelNumber} · GLB v{design.modelVersion}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3 text-[11px] whitespace-nowrap text-slate-500 dark:text-slate-400">
                                                    <div>Created: {design.createdAt ? new Date(design.createdAt).toLocaleDateString() : '—'}</div>
                                                    <div>Updated: {design.updatedAt ? new Date(design.updatedAt).toLocaleDateString() : '—'}</div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <SavedDesignStatusBadge status={design.status} label={design.statusLabel} />
                                                    {design.ordersCount > 0 && (
                                                        <p className="mt-1 text-[10px] font-medium text-slate-500">{design.ordersCount} order(s)</p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex flex-wrap items-center justify-end gap-1">
                                                        <Button
                                                            label="View"
                                                            size="sm"
                                                            variant="secondary"
                                                            icon={<Eye className="h-3.5 w-3.5" />}
                                                            onClick={() => router.visit(`/admin/saved-designs/${design.id}`)}
                                                        />
                                                        <Button
                                                            label="Studio"
                                                            size="sm"
                                                            variant="primary"
                                                            icon={<Compass className="h-3.5 w-3.5" />}
                                                            onClick={() => router.visit(`/admin/studio?design=${design.id}`)}
                                                        />
                                                        <Button
                                                            label="Edit"
                                                            size="sm"
                                                            variant="ghost"
                                                            isIconOnly
                                                            tooltip="Edit Design Metadata"
                                                            icon={<Pencil className="h-3.5 w-3.5" />}
                                                            onClick={() => openEditDrawer(design)}
                                                        />
                                                        <Button
                                                            label="Duplicate"
                                                            size="sm"
                                                            variant="ghost"
                                                            isIconOnly
                                                            tooltip="Duplicate Design"
                                                            icon={<Copy className="h-3.5 w-3.5" />}
                                                            onClick={() => router.post(`/admin/saved-designs/${design.id}/duplicate`)}
                                                        />
                                                        <Button
                                                            label="Download"
                                                            size="sm"
                                                            variant="ghost"
                                                            isIconOnly
                                                            tooltip="Download PDF / JSON / ZIP"
                                                            icon={<Download className="h-3.5 w-3.5" />}
                                                            onClick={() => setDownloadDesign(design)}
                                                        />
                                                        {design.status !== 'archived' && (
                                                            <Button
                                                                label="Order"
                                                                size="sm"
                                                                variant="secondary"
                                                                icon={<PackageCheck className="h-3.5 w-3.5" />}
                                                                onClick={() => router.visit(`/admin/orders/create?design=${design.id}`)}
                                                            />
                                                        )}
                                                        <Button
                                                            label={design.status === 'archived' ? 'Restore' : 'Archive'}
                                                            size="sm"
                                                            variant="ghost"
                                                            isIconOnly
                                                            tooltip={design.status === 'archived' ? 'Restore Design' : 'Archive Design'}
                                                            icon={
                                                                design.status === 'archived' ? (
                                                                    <ArchiveRestore className="h-3.5 w-3.5 text-emerald-600" />
                                                                ) : (
                                                                    <Archive className="h-3.5 w-3.5 text-amber-600" />
                                                                )
                                                            }
                                                            onClick={() => setArchivingDesign(design)}
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <AdminPagination
                                currentPage={designs.current_page}
                                lastPage={designs.last_page}
                                total={designs.total}
                                from={designs.from}
                                to={designs.to}
                                links={designs.links}
                            />
                        </>
                    )}
                </Card>
            </div>

            {/* Edit Metadata Drawer */}
            <RightDrawer
                open={editingDesign !== null}
                onClose={() => setEditingDesign(null)}
                title={`Edit ${editingDesign?.referenceNumber ?? 'Design'}`}
                subtitle="Updates design title, customer assignment, status, and notes without touching other saved designs or confirmed orders."
                isSubmitting={processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : 'Save Metadata'}
                            type="submit"
                            form="admin-saved-design-edit-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="admin-saved-design-edit-form" onSubmit={handleUpdateDesign} className="space-y-4">
                    <TextInput
                        label="Design Title"
                        isRequired
                        value={data.title}
                        onChange={(v) => setData('title', v)}
                        status={errors.title ? { type: 'error', message: errors.title } : undefined}
                        width="100%"
                    />
                    <Selector
                        label="Customer"
                        value={data.customer_id || '__none__'}
                        onChange={(v) => setData('customer_id', !v || v === '__none__' ? '' : v)}
                        options={[
                            { value: '__none__', label: 'Walk-in / Unassigned' },
                            ...customers.map((c) => ({ value: String(c.id), label: `${c.fullName} · ${c.phoneNumber}` })),
                        ]}
                        width="100%"
                    />
                    <Selector
                        label="Status"
                        value={data.status}
                        onChange={(v) => v && setData('status', v as SavedDesignStatusValue)}
                        options={statuses}
                        width="100%"
                    />
                    <TextArea
                        label="Notes"
                        rows={4}
                        isOptional
                        value={data.notes}
                        onChange={(v) => setData('notes', v)}
                        width="100%"
                    />
                </form>
            </RightDrawer>

            {/* Quick Download Drawer */}
            <RightDrawer
                open={downloadDesign !== null}
                onClose={() => setDownloadDesign(null)}
                title={`Download ${downloadDesign?.referenceNumber ?? 'Design'}`}
                subtitle="Download design deliverables or open in the 3D Studio to export a live GLB & 6-angle high-res captures."
                footer={({ requestClose }) => <Button label="Close" variant="secondary" onClick={requestClose} />}
            >
                {downloadDesign && (
                    <div className="space-y-3">
                        <a href={`/admin/saved-designs/${downloadDesign.id}/export/pdf`} className="block">
                            <Button
                                label="Download Specification PDF"
                                variant="primary"
                                icon={<FileText className="h-4 w-4" />}
                                width="100%"
                            />
                        </a>
                        <a href={`/admin/saved-designs/${downloadDesign.id}/export/zip`} className="block">
                            <Button
                                label="Download Design ZIP Package"
                                variant="secondary"
                                icon={<Download className="h-4 w-4" />}
                                width="100%"
                            />
                        </a>
                        <a href={`/admin/saved-designs/${downloadDesign.id}/export/json`} className="block">
                            <Button
                                label="Download JSON Configuration"
                                variant="secondary"
                                icon={<FileCode2 className="h-4 w-4" />}
                                width="100%"
                            />
                        </a>
                        <Button
                            label="Open in Studio (PNG / JPG / Customized GLB)"
                            variant="secondary"
                            icon={<Compass className="h-4 w-4" />}
                            onClick={() => router.visit(`/admin/studio?design=${downloadDesign.id}`)}
                            width="100%"
                        />
                    </div>
                )}
            </RightDrawer>

            <ConfirmActionDialog
                open={archivingDesign !== null}
                onOpenChange={(open) => {
                    if (!open && !isArchiving) setArchivingDesign(null);
                }}
                onConfirm={handleArchiveOrRestore}
                title={archivingDesign?.status === 'archived' ? 'Restore Saved Design' : 'Archive Saved Design'}
                description={
                    archivingDesign?.status === 'archived'
                        ? `Restore ${archivingDesign?.referenceNumber} back to active Saved Designs?`
                        : `Archive ${archivingDesign?.referenceNumber}? Archived designs remain stored safely without deleting any historical records or orders.`
                }
                confirmLabel={archivingDesign?.status === 'archived' ? 'Restore Design' : 'Archive Design'}
                reasonLabel=""
                processing={isArchiving}
                variant={archivingDesign?.status === 'archived' ? 'primary' : 'warning'}
            />
        </AdminLayout>
    );
}
