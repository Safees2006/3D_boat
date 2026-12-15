import { RightDrawer } from '@/components/admin/RightDrawer';
import { RequestStatusBadge } from '@/components/admin/StatusBadge';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { RequestStatusValue } from '@/types/admin';
import { Head, Link, useForm } from '@inertiajs/react';
import { Anchor, ArrowLeft, Eye, Mail, MapPin, Pencil, Phone } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface CustomerDetailProps {
    customer: {
        id: number;
        fullName: string;
        phoneNumber: string;
        email: string | null;
        address: string | null;
        linkedAccountEmail: string | null;
        createdAt: string | null;
        updatedAt: string | null;
    };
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

export default function AdminCustomerShow({ customer, requests }: CustomerDetailProps) {
    const canEdit = true;
    const [drawerOpen, setDrawerOpen] = useState(false);

    const { data, setData, patch, processing, errors } = useForm({
        full_name: customer.fullName,
        phone_number: customer.phoneNumber,
        email: customer.email ?? '',
        address: customer.address ?? '',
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
                { title: 'Admin', href: '/admin/dashboard' },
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

                    {canEdit && (
                        <Button size="sm" variant="outline" onClick={() => setDrawerOpen(true)}>
                            <Pencil className="mr-1.5 h-3.5 w-3.5" />
                            Edit Contact Details
                        </Button>
                    )}
                </div>

                {/* Contact Card */}
                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div>
                            <span className="text-xs font-semibold tracking-wide text-[#0891B2] uppercase">Customer #{customer.id}</span>
                            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{customer.fullName}</h2>
                            {customer.linkedAccountEmail && (
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                    Linked Registered Account: {customer.linkedAccountEmail}
                                </p>
                            )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                            Created {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'}
                        </div>
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3 dark:border-slate-800">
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
                    </div>
                </section>

                {/* Associated Requests */}
                <section className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Submitted Customization Requests ({requests.length})</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Historical boat configurations and point-in-time contact snapshots submitted by this customer.
                        </p>
                    </div>

                    {requests.length === 0 ? (
                        <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                            No submitted customization requests associated with this customer yet.
                        </div>
                    ) : (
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
                                                <RequestStatusBadge status={req.status} label={req.statusLabel} />
                                            </div>
                                            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                                                {req.boatModelName} {req.boatModelNumber ? `(${req.boatModelNumber})` : ''}
                                            </p>
                                            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span
                                                        className="inline-block h-3 w-3 rounded-full border border-slate-300"
                                                        style={{ backgroundColor: req.hullMainColor }}
                                                    />
                                                    Pattern: {req.designPattern}
                                                </span>
                                                {req.boatName && <span>Boat Name: “{req.boatName}”</span>}
                                                <span>Submitted {req.submittedAt ? new Date(req.submittedAt).toLocaleString() : '—'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <Link
                                        href={`/admin/customization-requests/${req.referenceNumber}`}
                                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#092D40] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                    >
                                        <Eye className="h-3.5 w-3.5" />
                                        Inspect 3D Request
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title="Edit Customer Contact Profile"
                subtitle="Changes update the customer profile only; past request snapshots stay immutable."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="detail-cust-name">Full Name</Label>
                        <Input
                            id="detail-cust-name"
                            value={data.full_name}
                            onChange={(e) => setData('full_name', e.target.value)}
                            required
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={errors.full_name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="detail-cust-phone">Phone Number</Label>
                        <Input
                            id="detail-cust-phone"
                            value={data.phone_number}
                            onChange={(e) => setData('phone_number', e.target.value)}
                            required
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={errors.phone_number} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="detail-cust-email">Email Address</Label>
                        <Input
                            id="detail-cust-email"
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="detail-cust-address">Address</Label>
                        <textarea
                            id="detail-cust-address"
                            rows={3}
                            value={data.address}
                            onChange={(e) => setData('address', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <InputError message={errors.address} />
                    </div>

                    <div className="flex justify-end gap-2 pt-3">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)} disabled={processing}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {processing ? 'Saving...' : 'Save Contact Details'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>
        </AdminLayout>
    );
}
