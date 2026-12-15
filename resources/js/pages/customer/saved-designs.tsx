import { Button } from '@/components/ui/button';
import { CustomerLayout } from '@/layouts/customer-layout';
import { ApiRequestError, deleteCustomizationDraft } from '@/lib/customization-client';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Bookmark, CheckCircle2, Compass, FileCheck2, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface SavedDraftSummary {
    id: number;
    title: string | null;
    modelVersion: string;
    updatedAt: string | null;
    expiresAt: string | null;
    boatModel: {
        name: string;
        slug: string;
        modelNumber: string;
        thumbnailUrl: string | null;
        isAvailable: boolean;
    } | null;
    assetAvailable: boolean;
    patternId: string;
    boatNameText: string;
    hullColor: string;
}

interface SubmittedRequestSummary {
    id: number;
    referenceNumber: string;
    status: string;
    statusLabel: string;
    submittedAt: string;
    boatName: string;
    modelNumber: string;
    customBoatName: string;
}

interface SavedDesignsPageProps {
    drafts: SavedDraftSummary[];
    submittedRequests: SubmittedRequestSummary[];
}

export default function SavedDesignsPage({ drafts, submittedRequests }: SavedDesignsPageProps) {
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const handleDeleteDraft = async (draftId: number) => {
        setErrorMessage(null);
        setDeletingId(draftId);

        try {
            await deleteCustomizationDraft(draftId);
            router.reload({ only: ['drafts'] });
        } catch (error) {
            setErrorMessage(error instanceof ApiRequestError ? error.message : 'Unable to delete saved draft.');
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <CustomerLayout>
            <Head title="Saved Designs & Requests" />

            <section className="bg-marine-navy border-b border-slate-200 py-12 text-white">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                        <Bookmark className="size-3.5" />
                        Your Workspace
                    </span>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight">Saved Designs &amp; Submitted Requests</h1>
                    <p className="mt-1.5 max-w-2xl text-sm text-slate-200">
                        Restore an incomplete boat customization draft to continue editing in 3D, or view confirmation summaries for your submitted
                        requests.
                    </p>
                </div>
            </section>

            <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
                {errorMessage && (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {errorMessage}
                    </div>
                )}

                {/* Saved Drafts */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-marine-navy text-xl font-bold">Saved Customization Drafts ({drafts.length})</h2>
                        <Link href="/boats" className="text-marine-ocean hover:text-marine-navy text-sm font-semibold">
                            + New Customization
                        </Link>
                    </div>

                    {drafts.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                            <p className="text-sm text-slate-600">You have no saved boat customization drafts yet.</p>
                            <Link
                                href="/boats"
                                className="bg-marine-ocean hover:bg-marine-navy mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                            >
                                <Compass className="size-4" />
                                Explore Boats to Customize
                            </Link>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                            {drafts.map((draft) => {
                                const canRestore = Boolean(draft.boatModel?.isAvailable) && draft.assetAvailable;

                                return (
                                    <article
                                        key={draft.id}
                                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-marine-teal inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
                                                    <span
                                                        className="size-3.5 rounded-full border border-slate-300"
                                                        style={{
                                                            backgroundColor: draft.hullColor,
                                                        }}
                                                    />
                                                    Draft #{draft.id}
                                                </span>
                                                <span className="font-mono text-[11px] text-slate-400">{draft.modelVersion}</span>
                                            </div>

                                            <div>
                                                <h3 className="text-marine-navy text-base font-bold">
                                                    {draft.title || draft.boatModel?.name || 'Saved Design'}
                                                </h3>
                                                {draft.boatModel && (
                                                    <p className="text-xs text-slate-500">
                                                        {draft.boatModel.name} ({draft.boatModel.modelNumber})
                                                    </p>
                                                )}
                                            </div>

                                            <div className="bg-marine-surface space-y-1 rounded-xl p-3 text-xs text-slate-600">
                                                <p>
                                                    Pattern:{' '}
                                                    <strong className="text-marine-navy capitalize">{draft.patternId.replace('_', ' ')}</strong>
                                                </p>
                                                {draft.boatNameText && (
                                                    <p>
                                                        Boat Name: <strong className="text-marine-navy">{draft.boatNameText}</strong>
                                                    </p>
                                                )}
                                                {draft.updatedAt && (
                                                    <p className="text-[11px] text-slate-500">Saved {new Date(draft.updatedAt).toLocaleString()}</p>
                                                )}
                                            </div>

                                            {!canRestore && (
                                                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                                                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                                                    <span>This boat model or 3D asset version is no longer available.</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                                            {canRestore && draft.boatModel ? (
                                                <Link
                                                    href={`/boats/${draft.boatModel.slug}/customize?draft=${draft.id}`}
                                                    className="bg-marine-ocean hover:bg-marine-navy inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                                                >
                                                    <Compass className="size-3.5" />
                                                    Restore Design
                                                </Link>
                                            ) : (
                                                <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-400">
                                                    Unavailable
                                                </span>
                                            )}

                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={deletingId === draft.id}
                                                onClick={() => handleDeleteDraft(draft.id)}
                                                aria-label={`Delete draft ${draft.id}`}
                                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Submitted Requests */}
                <section className="space-y-4">
                    <h2 className="text-marine-navy text-xl font-bold">Submitted Customization Requests ({submittedRequests.length})</h2>

                    {submittedRequests.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                            Submitted customization requests from this account or browser session will appear here.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {submittedRequests.map((req) => (
                                <div
                                    key={req.id}
                                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-marine-navy font-mono text-sm font-bold">{req.referenceNumber}</span>
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                                <CheckCircle2 className="size-3" />
                                                {req.statusLabel}
                                            </span>
                                        </div>
                                        <p className="text-sm font-medium text-slate-800">
                                            {req.boatName} {req.modelNumber ? `(${req.modelNumber})` : ''}
                                        </p>
                                        {req.customBoatName && (
                                            <p className="text-xs text-slate-600">
                                                Boat Name: <strong>{req.customBoatName}</strong>
                                            </p>
                                        )}
                                        <p className="text-[11px] text-slate-500">Submitted {new Date(req.submittedAt).toLocaleString()}</p>
                                    </div>

                                    <Link
                                        href={`/customization-requests/${req.referenceNumber}/confirmation`}
                                        className="bg-marine-navy hover:bg-marine-ocean inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                                    >
                                        <FileCheck2 className="size-3.5" />
                                        View Summary
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </CustomerLayout>
    );
}
