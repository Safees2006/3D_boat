import { type BoatModelCardData } from '@/types/catalogue';
import { Link } from '@inertiajs/react';
import { ArrowRight, Compass, Layers, Ruler } from 'lucide-react';

interface BoatCardProps {
    boat: BoatModelCardData;
}

export function BoatCard({ boat }: BoatCardProps) {
    const { length, width, unit } = boat.dimensions;
    const hasDimensions = length !== null || width !== null;

    return (
        <article className="group bg-marine-white flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
            {/* Static Optimized Thumbnail (never loads 3D GLB on cards) */}
            <Link
                href={`/boats/${boat.slug}`}
                className="focus-visible:outline-marine-teal relative aspect-[4/3] w-full overflow-hidden bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
                {boat.thumbnailUrl ? (
                    <img
                        src={boat.thumbnailUrl}
                        alt={`${boat.name} (${boat.modelNumber})`}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                ) : (
                    <div className="from-marine-navy to-marine-ocean flex h-full w-full items-center justify-center bg-gradient-to-br text-sm font-medium text-white/80">
                        {boat.modelNumber}
                    </div>
                )}

                {boat.category && (
                    <span className="bg-marine-navy/85 absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
                        {boat.category.name}
                    </span>
                )}
            </Link>

            <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-marine-teal font-mono text-xs font-semibold tracking-wide uppercase">{boat.modelNumber}</span>
                        {boat.has3dModel && (
                            <span className="text-marine-ocean rounded-md bg-cyan-50 px-2 py-0.5 text-[11px] font-medium">3D Ready</span>
                        )}
                    </div>

                    <h3 className="text-marine-navy text-lg font-semibold tracking-tight">
                        <Link
                            href={`/boats/${boat.slug}`}
                            className="hover:text-marine-ocean focus-visible:outline-marine-teal focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            {boat.name}
                        </Link>
                    </h3>

                    {boat.description && <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{boat.description}</p>}

                    {/* Verified Specifications Only */}
                    <dl className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-600">
                        {hasDimensions && (
                            <div className="inline-flex items-center gap-1.5">
                                <Ruler className="text-marine-teal size-3.5" />
                                <dd>
                                    {length !== null ? `${length.toFixed(2)}${unit} L` : ''}
                                    {length !== null && width !== null ? ' × ' : ''}
                                    {width !== null ? `${width.toFixed(2)}${unit} W` : ''}
                                </dd>
                            </div>
                        )}
                        {boat.material && (
                            <div className="inline-flex items-center gap-1.5">
                                <Layers className="text-marine-teal size-3.5" />
                                <dd>{boat.material}</dd>
                            </div>
                        )}
                    </dl>
                </div>

                <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
                    <Link
                        href={`/boats/${boat.slug}`}
                        className="text-marine-navy hover:border-marine-ocean hover:bg-marine-surface focus-visible:outline-marine-teal inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                        View Details
                        <ArrowRight className="size-3.5" />
                    </Link>

                    <Link
                        href={`/boats/${boat.slug}/customize`}
                        className="bg-marine-ocean hover:bg-marine-navy focus-visible:outline-marine-teal inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                        <Compass className="size-3.5" />
                        Customize Boat
                    </Link>
                </div>
            </div>
        </article>
    );
}
