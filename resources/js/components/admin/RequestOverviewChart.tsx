import { EmptyState } from '@/components/admin/EmptyState';
import { ChartSkeleton } from '@/components/admin/LoadingSkeleton';
import { BarChart3 } from 'lucide-react';
import { useState } from 'react';

export interface MonthlySeriesItem {
    month: string;
    label: string;
    count: number;
}

interface RequestOverviewChartProps {
    data: MonthlySeriesItem[];
    loading?: boolean;
}

export function RequestOverviewChart({ data, loading = false }: RequestOverviewChartProps) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    if (loading) {
        return <ChartSkeleton />;
    }

    if (data.length === 0) {
        return (
            <EmptyState
                icon={BarChart3}
                title="No Monthly Request Data"
                description="Customization request volume over time will display once requests fall within the selected date range."
            />
        );
    }

    const width = 560;
    const height = 225;
    const padLeft = 40;
    const padRight = 24;
    const padTop = 26;
    const padBottom = 34;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;
    const maxCount = Math.max(1, ...data.map((d) => d.count));

    const points = data.map((item, idx) => {
        const x = data.length === 1 ? padLeft + plotWidth / 2 : padLeft + (idx / (data.length - 1)) * plotWidth;
        const y = padTop + plotHeight - (item.count / maxCount) * plotHeight;
        return { ...item, x, y, idx };
    });

    const linePath = points.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
    const baselineY = padTop + plotHeight;
    const areaPath =
        points.length === 1
            ? `M ${points[0].x - 24} ${baselineY} L ${points[0].x} ${points[0].y} L ${points[0].x + 24} ${baselineY} Z`
            : `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`;

    const activePoint = hoveredIndex !== null ? points[hoveredIndex] : null;

    return (
        <div className="relative w-full">
            <div className="w-full overflow-x-auto">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="h-56 w-full min-w-[340px]"
                    role="img"
                    aria-label="Monthly customization requests area chart"
                    onMouseLeave={() => setHoveredIndex(null)}
                >
                    <defs>
                        <linearGradient id="boatcraftAreaFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0891B2" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#0891B2" stopOpacity="0.01" />
                        </linearGradient>
                    </defs>

                    {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                        const y = padTop + plotHeight * (1 - tick);
                        const tickValue = Math.round(maxCount * tick);
                        return (
                            <g key={tick}>
                                <line
                                    x1={padLeft}
                                    y1={y}
                                    x2={width - padRight}
                                    y2={y}
                                    className="stroke-slate-200 dark:stroke-slate-700/70"
                                    strokeDasharray="3 3"
                                />
                                <text
                                    x={padLeft - 8}
                                    y={y + 3.5}
                                    textAnchor="end"
                                    className="fill-slate-400 text-[10px] dark:fill-slate-500"
                                >
                                    {tickValue}
                                </text>
                            </g>
                        );
                    })}

                    <path d={areaPath} fill="url(#boatcraftAreaFill)" />
                    <path
                        d={linePath}
                        fill="none"
                        stroke="#0891B2"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />

                    {activePoint && (
                        <line
                            x1={activePoint.x}
                            y1={padTop}
                            x2={activePoint.x}
                            y2={baselineY}
                            className="stroke-[#126B9A]/40 dark:stroke-sky-400/40"
                            strokeDasharray="3 3"
                        />
                    )}

                    {points.map((pt) => {
                        const isHovered = hoveredIndex === pt.idx;
                        return (
                            <g
                                key={pt.month}
                                className="cursor-pointer"
                                onMouseEnter={() => setHoveredIndex(pt.idx)}
                                onFocus={() => setHoveredIndex(pt.idx)}
                                tabIndex={0}
                                aria-label={`${pt.label}: ${pt.count} requests`}
                            >
                                {/* Larger invisible hit target for easy hover */}
                                <circle cx={pt.x} cy={pt.y} r={16} fill="transparent" />
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isHovered ? 5.5 : 3.5}
                                    className="fill-white stroke-[#0891B2] transition-all dark:fill-slate-900"
                                    strokeWidth={isHovered ? 3 : 2}
                                />
                                <text
                                    x={pt.x}
                                    y={height - 10}
                                    textAnchor="middle"
                                    className={`text-[10px] font-medium ${
                                        isHovered
                                            ? 'fill-[#092D40] font-semibold dark:fill-sky-300'
                                            : 'fill-slate-500 dark:fill-slate-400'
                                    }`}
                                >
                                    {pt.label}
                                </text>
                            </g>
                        );
                    })}

                    {activePoint && (
                        <g
                            transform={`translate(${Math.min(width - 122, Math.max(padLeft, activePoint.x - 54))}, ${Math.max(4, activePoint.y - 44)})`}
                            className="pointer-events-none"
                        >
                            <rect
                                width="108"
                                height="34"
                                rx="7"
                                className="fill-[#092D40] stroke-white/15 dark:fill-slate-800"
                            />
                            <text x="54" y="14" textAnchor="middle" className="fill-sky-200 text-[9.5px] font-medium">
                                {activePoint.label}
                            </text>
                            <text x="54" y="27" textAnchor="middle" className="fill-white text-[11px] font-bold">
                                {activePoint.count} {activePoint.count === 1 ? 'request' : 'requests'}
                            </text>
                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
}

