import { EmptyState } from '@/components/admin/EmptyState';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { OrderStatusBadge, SavedDesignStatusBadge, StatusIndicator } from '@/components/admin/StatusIndicator';
import AdminLayout from '@/layouts/admin-layout';
import { OrderStatusValue, RequestStatusValue, SavedDesignStatusValue } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Anchor, ArrowLeft, BookmarkCheck, Compass, Eye, Mail, MapPin, PackageCheck, Pencil, Phone, StickyNote } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface CustomerDetailProps {
    customer: {
        id: number;
        fullName: string;
        phoneNumber: string;
        email: string | null;
        address: string | null;
        notes: string | null;
        linkedAccountEmail: string | null;
        createdAt: string | null;
        updatedAt: string | null;
    };
    savedDesigns: Array<{
        id: number;
        referenceNumber: string;
        title: string;
        status: SavedDesignStatusValue;
        statusLabel: string;
        boatModelName: string;
        boatModelNumber: string;
        boatName: string;
        modelVersion: string;
        previewUrl: string | null;
        ordersCount: number;
        updatedAt: string | null;
    }>;
    orders: Array<{
        id: number;
        orderNumber: string;
        designReference: string | null;
        boatModelName: string;
        boatName: string;
        status: OrderStatusValue;
        statusLabel: string;
        currency: string;
        grandTotal: string;
        advancePayment: string;
        remainingBalance: string;
        orderDate: string | null;
        estimatedCompletionDate: string | null;
    }>;
    requests: Array<{
        id: number;
        referenceNumber: string;
        status: RequestStatusValue;
        statusLabel: string;
        boatModelName: string;
        boatModelNumber: string;
        boatName: string;
        designPattern: string;
        hullMainColor: string;
        customerSnapshot: Record<string, string | null>;
        assignedReviewer: string | null;
        previewUrl: string | null;
        submittedAt: string | null;
    }>;
}

export default function AdminCustomerShow({ customer, savedDesigns, orders, requests }: CustomerDetailProps) {
    const [drawerOpen, setDrawerOpen] = useState(false);

    const { data, setData, patch, processing, errors } = useForm({
        full_name: customer.fullName,
        phone_number: customer.phoneNumber,
        email: customer.email ?? '',
        address: customer.address ?? '',
        notes: customer.notes ?? '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        patch(`/admin/customers/${customer.id}`, {
            preserveScroll: true,
            onSuccess: () => setDrawerOpen(false),
        });
    };

    return (
        <AdminLayout
            title={customer.fullName}
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Customers', href: '/admin/customers' },
                { title: `#${customer.id}`, href: `/admin/customers/${customer.id}` },
            ]}
        >
            <Head title={`${customer.fullName} — Customer Details`} />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/admin/customers"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#126B9A] dark:text-slate-300 dark:hover:text-sky-300"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Customers
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            label="New Customization"
                            size="sm"
                            variant="primary"
                            icon={<Compass className="h-3.5 w-3.5" />}
                            onClick={() => router.visit(`/admin/studio?customer=${customer.id}&fresh=1`)}
                        />
                        <Button
                            label="Edit Customer"
                            size="sm"
                            variant="secondary"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => setDrawerOpen(true)}
                        />
                    </div>
                </div>

                {/* Contact Card */}
                <Card padding={6} elevation="low">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div>
                            <span className="text-xs font-semibold tracking-wide text-[#0891B2] uppercase">Customer #{customer.id}</span>
                            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{customer.fullName}</h2>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                            Created {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'}
                        </div>
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
                        <div className="flex items-start gap-2.5">
                            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#0891B2]" />
                            <div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Phone Number</p>
                                <p className="font-medium text-slate-900 dark:text-white">{customer.phoneNumber}</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0891B2]" />
                            <div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Email Address</p>
                                <p className="font-medium text-slate-900 dark:text-white">{customer.email ?? 'Not provided'}</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0891B2]" />
                            <div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Address</p>
                                <p className="font-medium text-slate-900 dark:text-white">{customer.address ?? 'Not provided'}</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-[#0891B2]" />
                            <div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Notes</p>
                                <p className="font-medium text-slate-900 dark:text-white">{customer.notes ?? 'No notes'}</p>
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Saved Designs History */}
                <Card padding={0} elevation="low">
                    <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Saved Design History ({savedDesigns.length})</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Boat customization sessions saved for this customer.
                        </p>
                    </div>

                    {savedDesigns.length === 0 ? (
                        <EmptyState
                            icon={BookmarkCheck}
                            title="No saved designs yet"
                            description="Start a customization session in the 3D Studio to save a boat design for this customer."
                            isCompact
                        />
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {savedDesigns.map((design) => (
                                <div key={design.id} className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
                                    <div className="flex items-center gap-4">
                                        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                            {design.previewUrl ? (
                                                <img src={design.previewUrl} alt={design.referenceNumber} className="h-full w-full object-cover" />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                    <Anchor className="h-5 w-5" />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/admin/saved-designs/${design.id}`}
                                                    className="font-mono text-xs font-bold text-[#092D40] hover:underline dark:text-sky-300"
                                                >
                                                    {design.referenceNumber}
                                                </Link>
                                                <SavedDesignStatusBadge status={design.status} label={design.statusLabel} />
                                                <span className="text-[11px] text-slate-500">Asset v{design.modelVersion}</span>
                                            </div>
                                            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                                                {design.title} — {design.boatModelName}
                                            </p>
                                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                                {design.boatName ? `Boat Name: “${design.boatName}” · ` : ''}
                                                Updated {design.updatedAt ? new Date(design.updatedAt).toLocaleString() : '—'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            label="View"
                                            size="sm"
                                            variant="secondary"
                                            icon={<Eye className="h-3.5 w-3.5" />}
                                            onClick={() => router.visit(`/admin/saved-designs/${design.id}`)}
                                        />
                                        <Button
                                            label="Open in Studio"
                                            size="sm"
                                            variant="primary"
                                            icon={<Compass className="h-3.5 w-3.5" />}
                                            onClick={() => router.visit(`/admin/studio?design=${design.id}`)}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Card>

                {/* Order History */}
                <Card padding={0} elevation="low">
                    <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Order History ({orders.length})</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Confirmed boat manufacturing orders with immutable approved design snapshots.</p>
                    </div>

                    {orders.length === 0 ? (
                        <EmptyState
                            icon={PackageCheck}
                            title="No orders placed yet"
                            description="Confirmed orders created from approved saved designs will appear here."
                            isCompact
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Order Ref</th>
                                        <th className="px-4 py-3">Design Ref</th>
                                        <th className="px-4 py-3">Boat Model</th>
                                        <th className="px-4 py-3">Price</th>
                                        <th className="px-4 py-3">Advance</th>
                                        <th className="px-4 py-3">Balance</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {orders.map((order) => (
                                        <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3 font-mono font-semibold text-[#126B9A] dark:text-sky-300">{order.orderNumber}</td>
                                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">{order.designReference ?? '—'}</td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-slate-900 dark:text-white">{order.boatModelName}</p>
                                                {order.boatName && <p className="text-[11px] text-slate-500">“{order.boatName}”</p>}
                                            </td>
                                            <td className="px-4 py-3 font-semibold tabular-nums">
                                                {order.currency} {Number(order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-4 py-3 tabular-nums text-emerald-700 dark:text-emerald-300">
                                                {order.currency} {Number(order.advancePayment).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-4 py-3 font-semibold tabular-nums">
                                                {order.currency} {Number(order.remainingBalance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-4 py-3">
                                                <OrderStatusBadge status={order.status} label={order.statusLabel} />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button
                                                    label="Open"
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() => router.visit(`/admin/orders/${order.id}`)}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>

                {/* Preserved Legacy Request Records */}
                {requests.length > 0 && (
                    <Card padding={0} elevation="low">
                        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Historical Customization Requests ({requests.length})</h3>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {requests.map((req) => (
                                <div key={req.id} className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
                                    <div className="flex items-center gap-4">
                                        <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                            {req.previewUrl ? (
                                                <img src={req.previewUrl} alt={req.referenceNumber} className="h-full w-full object-cover" />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                    <Anchor className="h-5 w-5" />
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs font-bold text-[#092D40] dark:text-sky-300">
                                                    {req.referenceNumber}
                                                </span>
                                                <StatusIndicator status={req.status} label={req.statusLabel} />
                                            </div>
                                            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                                                {req.boatModelName} {req.boatModelNumber ? `(${req.boatModelNumber})` : ''}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        label="Inspect Historical Request"
                                        size="sm"
                                        variant="secondary"
                                        icon={<Eye className="h-3.5 w-3.5" />}
                                        onClick={() => router.visit(`/admin/customization-requests/${req.referenceNumber}`)}
                                    />
                                </div>
                            ))}
                        </div>
                    </Card>
                )}
            </div>

            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title="Edit Customer Contact Profile"
                subtitle="Changes update the customer profile only; confirmed order snapshots stay immutable."
                isDirty={
                    drawerOpen &&
                    (data.full_name !== customer.fullName ||
                        data.phone_number !== customer.phoneNumber ||
                        data.email !== (customer.email ?? '') ||
                        data.address !== (customer.address ?? '') ||
                        data.notes !== (customer.notes ?? ''))
                }
                isSubmitting={processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : 'Save Contact Details'}
                            type="submit"
                            form="admin-customer-show-edit-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="admin-customer-show-edit-form" onSubmit={handleSubmit} className="space-y-4">
                    <TextInput
                        label="Full Name"
                        isRequired
                        value={data.full_name}
                        onChange={(value) => setData('full_name', value)}
                        status={errors.full_name ? { type: 'error', message: errors.full_name } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Phone Number"
                        type="tel"
                        isRequired
                        value={data.phone_number}
                        onChange={(value) => setData('phone_number', value)}
                        status={errors.phone_number ? { type: 'error', message: errors.phone_number } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Email Address"
                        type="email"
                        isOptional
                        value={data.email}
                        onChange={(value) => setData('email', value)}
                        status={errors.email ? { type: 'error', message: errors.email } : undefined}
                        width="100%"
                    />

                    <TextArea
                        label="Address"
                        rows={3}
                        isOptional
                        value={data.address}
                        onChange={(value) => setData('address', value)}
                        status={errors.address ? { type: 'error', message: errors.address } : undefined}
                        width="100%"
                    />

                    <TextArea
                        label="Notes"
                        rows={3}
                        isOptional
                        value={data.notes}
                        onChange={(value) => setData('notes', value)}
                        status={errors.notes ? { type: 'error', message: errors.notes } : undefined}
                        width="100%"
                    />
                </form>
            </RightDrawer>
        </AdminLayout>
    );
}
