import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { PageHeader } from '@/components/admin/PageHeader';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextInput } from '@astryxdesign/core/TextInput';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatCategoryOption, AdminBoatModelDetail } from '@/types/admin';
import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    Box,
    CheckCircle2,
    ExternalLink,
    Globe,
    ImagePlus,
    Power,
    Ship,
    Sliders,
    Star,
    Trash2,
} from 'lucide-react';
import { FormEvent, useState } from 'react';

interface PublishChecklistItem {
    key: string;
    label: string;
    passed: boolean;
    message: string | null;
}

interface AdminBoatModelShowProps {
    boat: AdminBoatModelDetail;
    categories: AdminBoatCategoryOption[];
    publishChecklist?: {
        is_ready: boolean;
        checks: PublishChecklistItem[];
    };
}

export default function AdminBoatModelShow({ boat, publishChecklist }: AdminBoatModelShowProps) {
    const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
    const [altText, setAltText] = useState('');
    const [uploadingGallery, setUploadingGallery] = useState(false);
    const [galleryErrors, setGalleryErrors] = useState<Record<string, string>>({});
    const [publishError, setPublishError] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const handleUploadImages = (e: FormEvent) => {
        e.preventDefault();
        if (galleryFiles.length === 0) return;

        const payload = new FormData();
        galleryFiles.forEach((f) => payload.append('images[]', f));
        if (altText.trim()) payload.append('alt_text', altText.trim());

        router.post(`/admin/boat-models/${boat.id}/images`, payload, {
            preserveScroll: true,
            onStart: () => {
                setUploadingGallery(true);
                setGalleryErrors({});
            },
            onError: (errs) => setGalleryErrors(errs),
            onSuccess: () => {
                setGalleryFiles([]);
                setAltText('');
            },
            onFinish: () => setUploadingGallery(false),
        });
    };

    const handleMoveImage = (index: number, direction: -1 | 1) => {
        const nextIndex = index + direction;
        if (nextIndex < 0 || nextIndex >= boat.images.length) return;

        const reordered = [...boat.images];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(nextIndex, 0, moved);

        router.patch(`/admin/boat-models/${boat.id}/images/reorder`, { image_ids: reordered.map((img) => img.id) }, { preserveScroll: true });
    };

    const handleSetPrimary = (imageId: number) => {
        router.patch(
            `/admin/boat-models/${boat.id}/images/reorder`,
            {
                image_ids: boat.images.map((img) => img.id),
                primary_image_id: imageId,
            },
            { preserveScroll: true },
        );
    };

    const handleDeleteImage = (imageId: number) => {
        router.delete(`/admin/boat-models/${boat.id}/images/${imageId}`, { preserveScroll: true });
    };

    const handleDeleteBoat = () => {
        setDeleteError(null);
        router.delete(`/admin/boat-models/${boat.id}`, {
            onError: (errs) => setDeleteError(errs.boat_model ?? 'Cannot delete this boat model.'),
        });
    };

    return (
        <AdminLayout
            title={boat.name}
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Models', href: '/admin/boat-models' },
                { title: boat.modelNumber, href: `/admin/boat-models/${boat.id}` },
            ]}
        >
            <Head title={`${boat.name} — BoatCraft Admin`} />

            <div className="space-y-6">
                <PageHeader
                    title={`${boat.name} (${boat.modelNumber})`}
                    description={`Category: ${boat.category?.name ?? 'Uncategorized'} · Slug: /${boat.slug}`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                label="Back to List"
                                size="sm"
                                variant="secondary"
                                icon={<ArrowLeft className="h-3.5 w-3.5" />}
                                onClick={() => router.visit('/admin/boat-models')}
                            />
                            {boat.isActive && boat.isPublished && (
                                <Button
                                    label="Customer Page"
                                    href={`/boats/${boat.slug}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    size="sm"
                                    variant="secondary"
                                    icon={<ExternalLink className="h-3.5 w-3.5" />}
                                />
                            )}
                            <Button
                                label={boat.isPublished ? 'Unpublish' : 'Publish'}
                                size="sm"
                                variant="secondary"
                                icon={<Globe className="h-3.5 w-3.5" />}
                                onClick={() => {
                                    setPublishError(null);
                                    router.patch(
                                        `/admin/boat-models/${boat.id}/publish`,
                                        { is_published: !boat.isPublished },
                                        {
                                            preserveScroll: true,
                                            onError: (errs) =>
                                                setPublishError(
                                                    errs.is_published ?? 'Boat model does not satisfy publishing checklist requirements.',
                                                ),
                                        },
                                    );
                                }}
                            />
                            <Button
                                label={boat.isActive ? 'Deactivate' : 'Activate'}
                                size="sm"
                                variant="secondary"
                                icon={<Power className="h-3.5 w-3.5" />}
                                onClick={() => router.patch(`/admin/boat-models/${boat.id}/status`, { is_active: !boat.isActive })}
                            />
                            <Button
                                label="Delete"
                                size="sm"
                                variant="destructive"
                                icon={<Trash2 className="h-3.5 w-3.5" />}
                                onClick={() => {
                                    setDeleteError(null);
                                    setDeleteOpen(true);
                                }}
                            />
                        </div>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Specifications & Overview */}
                    <div className="min-w-0 space-y-6 lg:col-span-5">
                        <Card width="100%" padding={5} elevation="low">
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Vessel Specifications</h3>
                                <div className="flex gap-1.5">
                                    <Badge
                                        variant={boat.isPublished ? 'success' : 'warning'}
                                        icon={<StatusDot variant={boat.isPublished ? 'success' : 'warning'} label={boat.isPublished ? 'Published' : 'Draft'} />}
                                        label={boat.isPublished ? 'Published' : 'Draft'}
                                    />
                                    {!boat.isActive && <Badge variant="neutral" label="Inactive" />}
                                </div>
                            </div>

                            {boat.thumbnailUrl ? (
                                <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                                    <img src={boat.thumbnailUrl} alt={boat.name} className="h-48 w-full object-cover" />
                                </div>
                            ) : (
                                <div className="mb-4 flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                                    <Ship className="h-8 w-8" />
                                </div>
                            )}

                            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                {boat.description || 'No hull description entered yet.'}
                            </p>

                            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                                {boat.length !== null && (
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">Length</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">
                                            {boat.length} {boat.measurementUnit}
                                        </dd>
                                    </div>
                                )}
                                {boat.width !== null && (
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">Width / Beam</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">
                                            {boat.width} {boat.measurementUnit}
                                        </dd>
                                    </div>
                                )}
                                {boat.height !== null && (
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">Depth</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">
                                            {boat.height} {boat.measurementUnit}
                                        </dd>
                                    </div>
                                )}
                                {boat.material && (
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">Material</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{boat.material}</dd>
                                    </div>
                                )}
                                {boat.capacity && (
                                    <div>
                                        <dt className="text-slate-500 dark:text-slate-400">Capacity</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{boat.capacity}</dd>
                                    </div>
                                )}
                                {boat.engineCompatibility && (
                                    <div className="col-span-2">
                                        <dt className="text-slate-500 dark:text-slate-400">Engine Compatibility</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{boat.engineCompatibility}</dd>
                                    </div>
                                )}
                            </dl>

                            {boat.specifications && Object.keys(boat.specifications).length > 0 && (
                                <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                                    <h4 className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">Additional Specifications</h4>
                                    <dl className="mt-2 space-y-1.5 text-xs">
                                        {Object.entries(boat.specifications).map(([k, v]) => (
                                            <div key={k} className="flex justify-between gap-4">
                                                <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                                                <dd className="font-medium text-slate-900 dark:text-white">{String(v)}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </div>
                            )}
                        </Card>

                        {/* Configuration & 3D Summary */}
                        <Card padding={5} elevation="low">
                            <div className="flex items-center gap-2">
                                <Box className="h-4 w-4 text-[#0891B2]" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">3D Asset & Configuration</h3>
                            </div>
                            <dl className="mt-3 space-y-2 text-xs">
                                <div className="flex justify-between">
                                    <dt className="text-slate-500 dark:text-slate-400">Active 3D Asset Version</dt>
                                    <dd className="font-mono font-semibold text-[#126B9A] dark:text-sky-400">
                                        {boat.activeAsset ? `v${boat.activeAsset.assetVersion}` : 'Not assigned'}
                                    </dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500 dark:text-slate-400">Total Uploaded 3D Versions</dt>
                                    <dd className="font-semibold text-slate-900 dark:text-white">{boat.assetsCount}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500 dark:text-slate-400">Customer Requests</dt>
                                    <dd className="font-semibold text-slate-900 dark:text-white">{boat.customizationRequestsCount}</dd>
                                </div>
                            </dl>
                            {boat.activeAsset && (
                                <div className="mt-4">
                                    <Button
                                        label="Configure Default Design"
                                        size="sm"
                                        variant="secondary"
                                        width="100%"
                                        icon={<Sliders className="h-3.5 w-3.5" />}
                                        onClick={() => router.visit(`/admin/default-configurations/${boat.activeAsset!.id}`)}
                                    />
                                </div>
                            )}
                        </Card>

                        {/* Phase 07.9 Publish Readiness Checklist */}
                        {publishChecklist && (
                            <Card padding={5} elevation="low">
                                <div className="mb-3 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        {publishChecklist.is_ready ? (
                                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                        ) : (
                                            <AlertTriangle className="h-4 w-4 text-amber-500" />
                                        )}
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Publish Readiness</h3>
                                    </div>
                                    <span
                                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                            publishChecklist.is_ready
                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                        }`}
                                    >
                                        {publishChecklist.is_ready ? 'Ready' : 'Action Needed'}
                                    </span>
                                </div>

                                {publishError && (
                                    <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
                                        {publishError}
                                    </div>
                                )}

                                <ul className="space-y-2 text-xs">
                                    {publishChecklist.checks.map((check) => (
                                        <li
                                            key={check.key}
                                            className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/50"
                                        >
                                            <div className="flex items-center gap-2">
                                                {check.passed ? (
                                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                ) : (
                                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                                                )}
                                                <span
                                                    className={
                                                        check.passed
                                                            ? 'font-medium text-slate-800 dark:text-slate-200'
                                                            : 'font-semibold text-amber-800 dark:text-amber-300'
                                                    }
                                                >
                                                    {check.label}
                                                </span>
                                            </div>
                                            {!check.passed && check.message && (
                                                <p className="mt-1 pl-5 text-[11px] text-slate-600 dark:text-slate-400">{check.message}</p>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        )}
                    </div>

                    {/* Multi-Image Gallery Management */}
                    <div className="min-w-0 space-y-6 lg:col-span-7">
                        <Card width="100%" padding={5} elevation="low">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Boat Gallery Images ({boat.images.length})</h3>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                Upload multiple photos, set the primary gallery image, adjust display order, or remove unused images.
                            </p>

                            <form
                                onSubmit={handleUploadImages}
                                className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60"
                            >
                                <div className="sm:col-span-6">
                                    <FileInput
                                        label="Add Images (PNG, JPG, WebP)"
                                        isMultiple
                                        accept="image/png,image/jpeg,image/webp"
                                        value={galleryFiles}
                                        onChange={(files) => setGalleryFiles(Array.isArray(files) ? files : files ? [files] : [])}
                                        status={
                                            galleryErrors.images || galleryErrors['images.0']
                                                ? { type: 'error', message: galleryErrors.images || galleryErrors['images.0'] }
                                                : undefined
                                        }
                                        width="100%"
                                    />
                                </div>
                                <div className="sm:col-span-4">
                                    <TextInput
                                        label="Alt Text (Optional)"
                                        size="sm"
                                        value={altText}
                                        onChange={setAltText}
                                        placeholder={boat.name}
                                        width="100%"
                                    />
                                </div>
                                <div className="flex items-end sm:col-span-2">
                                    <Button
                                        label="Upload"
                                        type="submit"
                                        size="sm"
                                        variant="primary"
                                        width="100%"
                                        isLoading={uploadingGallery}
                                        isDisabled={galleryFiles.length === 0}
                                        icon={<ImagePlus className="h-3.5 w-3.5" />}
                                    />
                                </div>
                            </form>

                            {boat.images.length === 0 ? (
                                <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                                    No gallery images uploaded for this boat model yet.
                                </p>
                            ) : (
                                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                    {boat.images.map((img, index) => (
                                        <div
                                            key={img.id}
                                            className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
                                        >
                                            <div className="relative h-40 bg-slate-100 dark:bg-slate-800">
                                                <img src={img.imageUrl} alt={img.altText ?? boat.name} className="h-full w-full object-cover" />
                                                {img.isPrimary && (
                                                    <div className="absolute top-2 left-2">
                                                        <Badge variant="warning" icon={<Star className="h-3 w-3" />} label="Primary" />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between gap-2 p-3 text-xs">
                                                <span className="text-slate-500 dark:text-slate-400">Order #{img.sortOrder}</span>
                                                <div className="flex items-center gap-1">
                                                    {!img.isPrimary && (
                                                        <Button
                                                            label="Set Primary"
                                                            size="sm"
                                                            variant="secondary"
                                                            onClick={() => handleSetPrimary(img.id)}
                                                        />
                                                    )}
                                                    <Button
                                                        label="Move up"
                                                        tooltip="Move up"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        isDisabled={index === 0}
                                                        icon={<ArrowUp className="h-3.5 w-3.5" />}
                                                        onClick={() => handleMoveImage(index, -1)}
                                                    />
                                                    <Button
                                                        label="Move down"
                                                        tooltip="Move down"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        isDisabled={index === boat.images.length - 1}
                                                        icon={<ArrowDown className="h-3.5 w-3.5" />}
                                                        onClick={() => handleMoveImage(index, 1)}
                                                    />
                                                    <Button
                                                        label="Remove image"
                                                        tooltip="Remove image"
                                                        size="sm"
                                                        variant="destructive"
                                                        isIconOnly
                                                        icon={<Trash2 className="h-3.5 w-3.5" />}
                                                        onClick={() => handleDeleteImage(img.id)}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </div>
                </div>
            </div>

            <ConfirmActionDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title={`Delete "${boat.name}"?`}
                description={
                    deleteError
                        ? deleteError
                        : boat.customizationRequestsCount > 0 || boat.customizationDraftsCount > 0
                          ? `Referenced by ${boat.customizationRequestsCount} request(s) and ${boat.customizationDraftsCount} draft(s). Cannot delete.`
                          : 'This permanently removes the boat model and its uploaded images.'
                }
                confirmLabel="Delete Boat Model"
                variant="danger"
                onConfirm={handleDeleteBoat}
            />
        </AdminLayout>
    );
}
