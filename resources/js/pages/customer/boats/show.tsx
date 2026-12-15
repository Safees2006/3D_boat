import { BoatCard } from '@/components/customer/BoatCard';
import { CustomerLayout } from '@/layouts/customer-layout';
import { type BoatModelCardData, type BoatModelDetailData } from '@/types/catalogue';
import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Compass, Layers, Palette, Ruler, Sparkles } from 'lucide-react';
import { useState } from 'react';

interface BoatDetailsPageProps {
    boat: BoatModelDetailData;
    relatedBoats: BoatModelCardData[];
}

export default function BoatDetailsPage({ boat, relatedBoats }: BoatDetailsPageProps) {
    const galleryImages =
        boat.images.length > 0
            ? boat.images
            : boat.thumbnailUrl
              ? [
                    {
                        id: 0,
                        imageUrl: boat.thumbnailUrl,
                        altText: `${boat.name} (${boat.modelNumber})`,
                        isPrimary: true,
                    },
                ]
              : [];

    const [selectedImageIndex, setSelectedImageIndex] = useState(0);
    const activeImage = galleryImages[selectedImageIndex] ?? galleryImages[0];

    const { length, width, height, unit } = boat.dimensions;
    const specEntries = boat.specifications ? Object.entries(boat.specifications).filter(([, value]) => value !== null && value !== '') : [];

    const hasValid3dAsset = Boolean(boat.activeAsset?.hasGlb);

    return (
        <CustomerLayout customizeHref={`/boats/${boat.slug}/customize`}>
            <Head title={`${boat.name} (${boat.modelNumber})`} />

            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                {/* Breadcrumb / Back */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/boats"
                        className="text-marine-ocean hover:text-marine-navy inline-flex items-center gap-1.5 text-sm font-medium transition"
                    >
                        <ArrowLeft className="size-4" />
                        Back to Boat Catalogue
                    </Link>

                    {boat.category && (
                        <span className="bg-marine-navy/10 text-marine-navy rounded-full px-3 py-1 text-xs font-semibold">{boat.category.name}</span>
                    )}
                </div>

                {/* Main Split Detail Layout */}
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                    {/* Image Gallery */}
                    <div className="space-y-3 lg:col-span-7">
                        <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            {activeImage?.imageUrl ? (
                                <img src={activeImage.imageUrl} alt={activeImage.altText} className="h-full w-full object-cover" />
                            ) : (
                                <div className="from-marine-navy to-marine-ocean flex h-full w-full items-center justify-center bg-gradient-to-br text-lg font-semibold text-white">
                                    {boat.name}
                                </div>
                            )}
                        </div>

                        {galleryImages.length > 1 && (
                            <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
                                {galleryImages.map((image, idx) => {
                                    const isSelected = idx === selectedImageIndex;
                                    return (
                                        <button
                                            key={image.id}
                                            type="button"
                                            onClick={() => setSelectedImageIndex(idx)}
                                            aria-label={`View image ${idx + 1}: ${image.altText}`}
                                            aria-pressed={isSelected}
                                            className={`aspect-[4/3] overflow-hidden rounded-xl border-2 bg-white transition ${
                                                isSelected
                                                    ? 'border-marine-teal ring-marine-teal/30 ring-2'
                                                    : 'border-slate-200 opacity-80 hover:opacity-100'
                                            }`}
                                        >
                                            {image.imageUrl && (
                                                <img src={image.imageUrl} alt={image.altText} loading="lazy" className="h-full w-full object-cover" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Details & Actions */}
                    <div className="space-y-6 lg:col-span-5">
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                            <div className="space-y-2">
                                <span className="text-marine-teal font-mono text-xs font-semibold tracking-wider uppercase">
                                    Model {boat.modelNumber}
                                </span>
                                <h1 className="text-marine-navy text-2xl font-bold tracking-tight sm:text-3xl">{boat.name}</h1>
                                {boat.description && <p className="pt-1 text-sm leading-relaxed text-slate-600">{boat.description}</p>}
                            </div>

                            {/* Verified Specifications */}
                            <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                                <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    <Ruler className="text-marine-teal size-4" />
                                    Verified Technical Specifications
                                </h2>

                                <dl className="grid grid-cols-2 gap-3 text-sm">
                                    {length !== null && <SpecItem label="Length" value={`${length.toFixed(2)} ${unit}`} />}
                                    {width !== null && <SpecItem label="Width / Beam" value={`${width.toFixed(2)} ${unit}`} />}
                                    {height !== null && <SpecItem label="Height / Depth" value={`${height.toFixed(2)} ${unit}`} />}
                                    {boat.material && <SpecItem label="Material" value={boat.material} />}
                                    {specEntries.map(([key, val]) => (
                                        <SpecItem key={key} label={key} value={String(val)} />
                                    ))}
                                </dl>
                            </div>

                            {/* Customization Options Summary */}
                            {boat.activeAsset && (
                                <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                                    <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                        <Palette className="text-marine-teal size-4" />
                                        Available 3D Customization
                                    </h2>

                                    <ul className="space-y-2 text-xs text-slate-700">
                                        {boat.activeAsset.partsCount > 0 && (
                                            <li className="flex items-center gap-2">
                                                <CheckCircle2 className="text-marine-teal size-4 shrink-0" />
                                                <span>{boat.activeAsset.partsCount} customizable hull, interior &amp; trim colour zones</span>
                                            </li>
                                        )}
                                        {boat.activeAsset.supportedPatterns.length > 0 && (
                                            <li className="flex items-center gap-2">
                                                <Layers className="text-marine-teal size-4 shrink-0" />
                                                <span>{boat.activeAsset.supportedPatterns.length} hull design pattern templates</span>
                                            </li>
                                        )}
                                        <li className="flex items-center gap-2">
                                            <Sparkles className="text-marine-teal size-4 shrink-0" />
                                            <span>Multilingual boat name, marine stickers &amp; custom logo preview</span>
                                        </li>
                                    </ul>
                                </div>
                            )}

                            {/* Primary Action */}
                            <div className="mt-6 border-t border-slate-100 pt-5">
                                {hasValid3dAsset ? (
                                    <Link
                                        href={`/boats/${boat.slug}/customize`}
                                        className="bg-marine-accent focus-visible:outline-marine-navy inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2"
                                    >
                                        <Compass className="size-4" />
                                        Customize This Boat in 3D
                                    </Link>
                                ) : (
                                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                                        <span>
                                            Interactive 3D customization is currently unavailable for this model because no active 3D GLB asset is
                                            attached yet.
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Related Boat Models */}
                {relatedBoats.length > 0 && (
                    <section className="mt-16 border-t border-slate-200 pt-12">
                        <div className="mb-6 flex items-center justify-between">
                            <h2 className="text-marine-navy text-xl font-bold tracking-tight sm:text-2xl">Related Boat Models</h2>
                            <Link href="/boats" className="text-marine-ocean hover:text-marine-navy text-sm font-semibold">
                                Browse all
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {relatedBoats.map((related) => (
                                <BoatCard key={related.id} boat={related} />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </CustomerLayout>
    );
}

function SpecItem({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-marine-surface rounded-xl px-3 py-2.5">
            <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
            <dd className="text-marine-navy mt-0.5 font-semibold">{value}</dd>
        </div>
    );
}
