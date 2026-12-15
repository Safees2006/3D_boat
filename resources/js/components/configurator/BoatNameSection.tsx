import { RangeControl } from '@/components/configurator/RangeControl';
import { SideSelectorControl } from '@/components/configurator/SideSelectorControl';
import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BOAT_NAME_FONT_OPTIONS, BOAT_NAME_WEIGHT_OPTIONS } from '@/config/design-patterns';
import { type BoatNameConfig, type BoatNameFontKey, type BoatNameFontWeight } from '@/types/configurator';
import { Type } from 'lucide-react';

interface BoatNameSectionProps {
    value: BoatNameConfig;
    onChange: (updater: (prev: BoatNameConfig) => BoatNameConfig, mergeKey?: string) => void;
}

const MULTILINGUAL_SAMPLES = [
    { label: 'English', text: 'OCEAN STAR', font: 'sans' as BoatNameFontKey },
    {
        label: 'தமிழ்',
        text: 'சமுத்திர ராணி',
        font: 'tamil' as BoatNameFontKey,
    },
    {
        label: 'සිංහල',
        text: 'සමුද්‍ර කුමාරි',
        font: 'sinhala' as BoatNameFontKey,
    },
] as const;

export function BoatNameSection({ value, onChange }: BoatNameSectionProps) {
    return (
        <div className="space-y-4">
            {/* Boat Name Input & Quick Multilingual Samples */}
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="boat-name-input" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Type className="size-3.5 text-sky-500" />
                        Boat Name (English / தமிழ் / සිංහල)
                    </Label>
                    {value.text.length > 0 && (
                        <button
                            type="button"
                            onClick={() => onChange((prev) => ({ ...prev, text: '' }))}
                            className="text-[11px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                        >
                            Clear text
                        </button>
                    )}
                </div>

                <Input
                    id="boat-name-input"
                    type="text"
                    maxLength={32}
                    value={value.text}
                    onChange={(e) => {
                        const nextText = e.target.value;
                        onChange((prev) => ({ ...prev, text: nextText }), 'boat-name-text');
                    }}
                    placeholder="Enter boat name (e.g. Samudra / சமுத்திரா / සමුද්‍ර)"
                    className="text-sm"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">Quick try:</span>
                    {MULTILINGUAL_SAMPLES.map((sample) => (
                        <button
                            key={sample.label}
                            type="button"
                            onClick={() =>
                                onChange((prev) => ({
                                    ...prev,
                                    text: sample.text,
                                    fontFamily: sample.font,
                                }))
                            }
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500"
                        >
                            {sample.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Font Family & Weight */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor="boat-name-font" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Font Family
                    </Label>
                    <select
                        id="boat-name-font"
                        value={value.fontFamily}
                        onChange={(e) =>
                            onChange((prev) => ({
                                ...prev,
                                fontFamily: e.target.value as BoatNameFontKey,
                            }))
                        }
                        className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 shadow-xs focus:border-sky-500 focus:ring-1 focus:ring-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                        {BOAT_NAME_FONT_OPTIONS.map((font) => (
                            <option key={font.key} value={font.key}>
                                {font.label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="boat-name-weight" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Font Weight
                    </Label>
                    <select
                        id="boat-name-weight"
                        value={value.fontWeight}
                        onChange={(e) =>
                            onChange((prev) => ({
                                ...prev,
                                fontWeight: e.target.value as BoatNameFontWeight,
                            }))
                        }
                        className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 shadow-xs focus:border-sky-500 focus:ring-1 focus:ring-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                        {BOAT_NAME_WEIGHT_OPTIONS.map((weight) => (
                            <option key={weight.value} value={weight.value}>
                                {weight.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Side Placement */}
            <SideSelectorControl value={value.side} onChange={(side) => onChange((prev) => ({ ...prev, side }))} />

            {/* Sliders: Size, X/Y Position, Rotation */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <RangeControl
                    id="boat-name-size"
                    label="Font Size"
                    valueDisplay={`${value.fontSize}px`}
                    min={18}
                    max={72}
                    value={value.fontSize}
                    onChange={(fontSize) => onChange((prev) => ({ ...prev, fontSize }), 'boat-name-size')}
                />
                <RangeControl
                    id="boat-name-x"
                    label="Horizontal Position (Stern ↔ Bow)"
                    valueDisplay={`${value.positionX}%`}
                    min={10}
                    max={90}
                    value={value.positionX}
                    onChange={(positionX) => onChange((prev) => ({ ...prev, positionX }), 'boat-name-x')}
                />
                <RangeControl
                    id="boat-name-y"
                    label="Vertical Position (Chine ↔ Gunwale)"
                    valueDisplay={`${value.positionY}%`}
                    min={15}
                    max={85}
                    value={value.positionY}
                    onChange={(positionY) => onChange((prev) => ({ ...prev, positionY }), 'boat-name-y')}
                />
                <RangeControl
                    id="boat-name-rotation"
                    label="Rotation"
                    valueDisplay={`${value.rotation}°`}
                    min={-45}
                    max={45}
                    value={value.rotation}
                    onChange={(rotation) => onChange((prev) => ({ ...prev, rotation }), 'boat-name-rotation')}
                />
            </div>

            {/* Text & Outline Colours */}
            <div className="space-y-4 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5 dark:border-sky-900/60 dark:bg-sky-950/20">
                <SwatchColorControl label="Text Colour" value={value.color} onChange={(color) => onChange((prev) => ({ ...prev, color }))} compact />
                <SwatchColorControl
                    label="Text Outline Colour"
                    value={value.outlineColor}
                    onChange={(outlineColor) => onChange((prev) => ({ ...prev, outlineColor }))}
                    compact
                />
            </div>
        </div>
    );
}
