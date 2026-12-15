import { CustomerLayout } from '@/layouts/customer-layout';
import { type BoatConfigurationPayload } from '@/types/configurator';
import { Head, Link } from '@inertiajs/react';
import { Bookmark, CheckCircle2, Download, Home, Layers, Paintbrush } from 'lucide-react';

interface RequestSummaryProps {
    requestSummary: {
        id: number;
        referenceNumber: string;
        status: string;
        statusLabel: string;
        submittedAt: string;
        modelVersion: string;
        schemaVersion: number;
        boatSnapshot: {
            name: string;
            model_number: string;
            slug: string;
            category?: string | null;
        };
        customerSnapshot: {
            full_name: string;
            phone_number: string;
            email?: string | null;
            address?: string | null;
        };
        configuration: BoatConfigurationPayload;
        additionalRequirements?: string | null;
        previews: {
            uuid: string;
            angle: string;
            url: string;
        }[];
        logoUrl?: string | null;
        pdfDownloadUrl: string;
    };
}

export default function CustomizationRequestConfirmationPage({ requestSummary }: RequestSummaryProps) {
    const primaryPreview = requestSummary.previews.find((p) => p.angle === 'perspective') ?? requestSummary.previews[0] ?? null;

    const customBoatName = requestSummary.configuration?.boatName?.text?.trim() || null;

    return (
        <CustomerLayout>
            <Head title={`Request ${requestSummary.referenceNumber} Submitted`} />

            <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
                {/* Success Confirmation Banner */}
                <section className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
                    <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                        <div className="flex items-start gap-4">
                            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                                <CheckCircle2 className="size-7" />
                            </div>
                            <div className="space-y-1">
                                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                    Status: {requestSummary.statusLabel}
                                </span>
                                <h1 className="text-marine-navy text-2xl font-bold tracking-tight sm:text-3xl">Request Submitted Successfully</h1>
                                <p className="text-sm text-slate-600">
                                    Your boat customization request has been recorded for review by the BoatCraft administration team.
                                </p>
                            </div>
                        </div>

                        <div className="bg-marine-navy w-full rounded-2xl px-5 py-3.5 text-white md:w-auto">
                            <span className="block text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">Reference Number</span>
                            <span className="font-mono text-xl font-bold tracking-wide">{requestSummary.referenceNumber}</span>
                        </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
                        <a
                            href={requestSummary.pdfDownloadUrl}
                            className="bg-marine-accent inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400"
                        >
                            <Download className="size-4" />
                            Download Request Summary (PDF)
                        </a>

                        <Link
                            href="/saved-designs"
                            className="text-marine-navy inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50"
                        >
                            <Bookmark className="size-4" />
                            Saved Designs
                        </Link>

                        <Link
                            href="/"
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <Home className="size-4" />
                            Back to Home
                        </Link>
                    </div>
                </section>

                {/* Preview & Summary Details */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Customized Preview Image */}
                    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
                        <h2 className="text-marine-navy text-sm font-bold">Customized 3D Preview</h2>
                        {primaryPreview ? (
                            <img
                                src={primaryPreview.url}
                                alt={`Customized ${requestSummary.boatSnapshot.name} preview`}
                                className="aspect-[16/10] w-full rounded-xl border border-slate-200 bg-slate-950 object-cover"
                            />
                        ) : (
                            <div className="bg-marine-surface flex aspect-[16/10] items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
                                No 3D preview image was attached.
                            </div>
                        )}

                        {requestSummary.previews.length > 1 && (
                            <div className="grid grid-cols-3 gap-2.5">
                                {requestSummary.previews.map((preview) => (
                                    <div key={preview.uuid} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
                                        <img src={preview.url} alt={`${preview.angle} view`} className="aspect-[16/10] w-full object-cover" />
                                        <span className="block bg-white px-2 py-1 text-center text-[10px] font-semibold text-slate-600 uppercase">
                                            {preview.angle}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Request Metadata & Configuration */}
                    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
                        <div className="space-y-2">
                            <h2 className="text-marine-navy text-sm font-bold">Request Information</h2>
                            <dl className="space-y-2 text-xs">
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Boat Model</dt>
                                    <dd className="text-marine-navy font-semibold">{requestSummary.boatSnapshot.name}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Model Number</dt>
                                    <dd className="text-marine-ocean font-mono font-semibold">{requestSummary.boatSnapshot.model_number}</dd>
                                </div>
                                {customBoatName && (
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-slate-500">Boat Name</dt>
                                        <dd className="text-marine-navy font-semibold">{customBoatName}</dd>
                                    </div>
                                )}
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Submission Date</dt>
                                    <dd className="font-medium text-slate-700">{new Date(requestSummary.submittedAt).toLocaleString()}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Status</dt>
                                    <dd className="font-semibold text-emerald-700">{requestSummary.statusLabel}</dd>
                                </div>
                            </dl>
                        </div>

                        <div className="border-t border-slate-100 pt-4">
                            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600 uppercase">
                                <Layers className="text-marine-teal size-3.5" />
                                Pattern &amp; Colours
                            </h3>
                            <p className="mb-2 text-xs text-slate-700">
                                Pattern:{' '}
                                <strong className="capitalize">{requestSummary.configuration.designPattern.patternId.replace('_', ' ')}</strong>
                            </p>
                            <div className="grid grid-cols-2 gap-1.5">
                                {Object.entries(requestSummary.configuration.colors).map(([part, hex]) => (
                                    <div key={part} className="bg-marine-surface flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px]">
                                        <Paintbrush className="hidden" />
                                        <span className="size-3 shrink-0 rounded-xs border border-slate-300" style={{ backgroundColor: hex }} />
                                        <span className="truncate font-medium text-slate-700">{part.replace('_', ' ')}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {requestSummary.logoUrl && (
                            <div className="border-t border-slate-100 pt-4">
                                <h3 className="mb-2 text-xs font-semibold text-slate-600 uppercase">Uploaded Logo</h3>
                                <img
                                    src={requestSummary.logoUrl}
                                    alt="Uploaded custom logo"
                                    className="h-14 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1.5"
                                />
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </CustomerLayout>
    );
}
