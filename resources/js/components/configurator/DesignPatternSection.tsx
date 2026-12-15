import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { DESIGN_PATTERNS } from '@/config/design-patterns';
import {
    type BoatPartColors,
    type BoatPartKey,
    type DesignPatternId,
    type DynamicBoatPartOption,
    type DynamicDesignPatternOption,
} from '@/types/configurator';
import { Check, Layers } from 'lucide-react';
import { useState } from 'react';

interface DesignPatternSectionProps {
    patternId: DesignPatternId;
    colors: BoatPartColors;
    supportedPatterns?: DesignPatternId[];
    dynamicPatterns?: readonly DynamicDesignPatternOption[];
    dynamicParts?: readonly DynamicBoatPartOption[];
    onSelectPattern: (patternId: DesignPatternId) => void;
    onChangePatternColor: (partKey: BoatPartKey, hex: string) => void;
}

type DesignColorSlot = 'Design_01' | 'Design_02' | 'Design_03';

const DESIGN_COLOR_SLOTS: readonly {
    key: DesignColorSlot;
    label: string;
}[] = [
    { key: 'Design_01', label: 'Primary' },
    { key: 'Design_02', label: 'Secondary' },
    { key: 'Design_03', label: 'Accent' },
];

function PatternThumbnail({
    patternId,
    hullColor,
    primaryColor,
    secondaryColor,
    accentColor,
}: {
    patternId: DesignPatternId;
    hullColor: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
}) {
    return (
        <svg
            viewBox="0 0 180 56"
            className="h-12 w-full rounded-lg border border-slate-200/80 bg-slate-900/95 dark:border-slate-700"
            aria-hidden="true"
        >
            <defs>
                <clipPath id={`hull-clip-${patternId}`}>
                    <path d="M12 16 L162 12 C169 24 152 44 128 46 L14 44 Z" />
                </clipPath>
            </defs>
            <g clipPath={`url(#hull-clip-${patternId})`}>
                <rect width="180" height="56" fill={hullColor} />
                {patternId === 'classic_stripe' && (
                    <>
                        <rect x="0" y="18" width="180" height="6" fill={primaryColor} />
                        <rect x="0" y="25" width="180" height="5" fill={secondaryColor} />
                        <rect x="0" y="31" width="180" height="5" fill={accentColor} />
                    </>
                )}
                {patternId === 'wave' && (
                    <>
                        <path d="M0 24 Q45 10 95 28 T180 18 L180 28 Q135 38 90 24 T0 34 Z" fill={secondaryColor} />
                        <path d="M0 28 Q45 14 95 32 T180 22 L180 34 Q135 46 90 30 T0 40 Z" fill={primaryColor} />
                        <path d="M0 37 Q45 25 95 40 T180 31 L180 39 Q135 49 90 37 T0 44 Z" fill={accentColor} />
                    </>
                )}
                {patternId === 'arrow' && (
                    <>
                        <polygon points="14,19 138,19 162,29 134,39 14,39 26,29" fill={primaryColor} />
                        <polygon points="20,24 132,24 148,29 130,34 20,34 28,29" fill={secondaryColor} />
                        <polygon points="40,14 146,14 156,17 44,17" fill={accentColor} />
                    </>
                )}
                {patternId === 'shark' && (
                    <>
                        <path d="M58 34 Q96 12 164 22 Q144 41 88 42 L44 45 Z" fill={primaryColor} />
                        <polygon points="94,18 109,8 114,20" fill={secondaryColor} />
                        <rect x="104" y="24" width="3" height="10" fill={accentColor} />
                        <rect x="110" y="24" width="3" height="10" fill={accentColor} />
                        <circle cx="143" cy="24" r="2.2" fill={secondaryColor} />
                    </>
                )}
                {patternId === 'multi_colour' && (
                    <>
                        <polygon points="0,14 128,14 104,31 0,31" fill={primaryColor} />
                        <polygon points="128,14 180,14 180,31 104,31" fill={secondaryColor} />
                        <rect x="0" y="31" width="180" height="11" fill={accentColor} />
                    </>
                )}
            </g>
        </svg>
    );
}

export function DesignPatternSection({
    patternId,
    colors,
    supportedPatterns,
    dynamicPatterns,
    dynamicParts,
    onSelectPattern,
    onChangePatternColor,
}: DesignPatternSectionProps) {
    const [activeSlot, setActiveSlot] = useState<DesignColorSlot>('Design_01');
    const availablePatterns =
        dynamicPatterns && dynamicPatterns.length > 0
            ? dynamicPatterns.map((dp) => {
                  const builtIn = DESIGN_PATTERNS.find((b) => b.id === dp.code);
                  return {
                      id: dp.code,
                      name: dp.name,
                      description: dp.description || builtIn?.description || 'Custom hull design pattern.',
                      usesMeshStripes: builtIn?.usesMeshStripes ?? dp.code !== 'plain',
                      previewImageUrl: dp.preview_image_url ?? null,
                  };
              })
            : (supportedPatterns && supportedPatterns.length > 0
                  ? DESIGN_PATTERNS.filter((p) => supportedPatterns.includes(p.id))
                  : DESIGN_PATTERNS
              ).map((p) => ({ ...p, previewImageUrl: null as string | null }));

    const selectedPattern = availablePatterns.find((p) => p.id === patternId) ?? availablePatterns[0] ?? DESIGN_PATTERNS[0];
    const activeSlotPart = dynamicParts?.find((p) => p.key === activeSlot);

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                        <Layers className="size-3.5 text-sky-500" />
                        Hull Design Templates
                    </h3>
                    <span className="text-[11px] text-slate-400">{availablePatterns.length} styles</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                    {availablePatterns.map((pattern) => {
                        const isSelected = pattern.id === patternId;
                        return (
                            <button
                                key={pattern.id}
                                type="button"
                                onClick={() => onSelectPattern(pattern.id)}
                                aria-pressed={isSelected}
                                className={`group relative flex flex-col gap-2 rounded-xl border p-2.5 text-left transition ${
                                    isSelected
                                        ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500/40 dark:border-sky-500 dark:bg-sky-950/35'
                                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                                }`}
                            >
                                {pattern.previewImageUrl ? (
                                    <img
                                        src={pattern.previewImageUrl}
                                        alt={pattern.name}
                                        className="h-12 w-full rounded-lg border border-slate-200/80 object-cover dark:border-slate-700"
                                    />
                                ) : (
                                    <PatternThumbnail
                                        patternId={pattern.id}
                                        hullColor={colors.Hull_Main}
                                        primaryColor={colors.Design_01}
                                        secondaryColor={colors.Design_02}
                                        accentColor={colors.Design_03}
                                    />
                                )}
                                <div className="flex items-center justify-between gap-1">
                                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">{pattern.name}</span>
                                    {isSelected && (
                                        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-sky-500 text-white">
                                            <Check className="size-2.5" />
                                        </span>
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{selectedPattern.description}</p>
            </div>

            {patternId !== 'plain' && (
                <div className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5 dark:border-sky-900/60 dark:bg-sky-950/20">
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/80 p-1 dark:bg-slate-900">
                        {DESIGN_COLOR_SLOTS.map((slot) => {
                            const isActive = activeSlot === slot.key;
                            return (
                                <button
                                    key={slot.key}
                                    type="button"
                                    onClick={() => setActiveSlot(slot.key)}
                                    aria-pressed={isActive}
                                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                                        isActive
                                            ? 'bg-sky-600 text-white shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                                    }`}
                                >
                                    <span
                                        className="size-3 rounded-xs border border-black/20"
                                        style={{
                                            backgroundColor: colors[slot.key],
                                        }}
                                    />
                                    {slot.label}
                                </button>
                            );
                        })}
                    </div>

                    <SwatchColorControl
                        label={`${DESIGN_COLOR_SLOTS.find((s) => s.key === activeSlot)?.label} Design Colour`}
                        value={colors[activeSlot]}
                        swatches={activeSlotPart?.allowedColors}
                        allowCustomHex={activeSlotPart?.allowCustomHex ?? true}
                        onChange={(hex) => onChangePatternColor(activeSlot, hex)}
                        compact
                    />
                </div>
            )}
        </div>
    );
}
