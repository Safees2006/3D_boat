import { RangeControl } from '@/components/configurator/RangeControl';
import { SideSelectorControl } from '@/components/configurator/SideSelectorControl';
import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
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
                <TextInput
                    label="Boat Name (English / தமிழ் / සිංහල)"
                    startIcon={<Type className="size-3.5 text-sky-500" />}
                    hasClear
                    value={value.text}
                    onChange={(nextText) => onChange((prev) => ({ ...prev, text: nextText.slice(0, 32) }), 'boat-name-text')}
                    placeholder="Enter boat name (e.g. Samudra / சமுத்திரா / සමුද්‍ර)"
                    width="100%"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">Quick try:</span>
                    {MULTILINGUAL_SAMPLES.map((sample) => (
                        <Button
                            key={sample.label}
                            label={sample.label}
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                                onChange((prev) => ({
                                    ...prev,
                                    text: sample.text,
                                    fontFamily: sample.font,
                                }))
                            }
                        />
                    ))}
                </div>
            </div>

            {/* Font Family & Weight */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <Selector
                    label="Font Family"
                    size="sm"
                    value={value.fontFamily}
                    onChange={(val) =>
                        val &&
                        onChange((prev) => ({
                            ...prev,
                            fontFamily: val as BoatNameFontKey,
                        }))
                    }
                    options={BOAT_NAME_FONT_OPTIONS.map((font) => ({ value: font.key, label: font.label }))}
                    width="100%"
                />

                <Selector
                    label="Font Weight"
                    size="sm"
                    value={value.fontWeight}
                    onChange={(val) =>
                        val &&
                        onChange((prev) => ({
                            ...prev,
                            fontWeight: val as BoatNameFontWeight,
                        }))
                    }
                    options={BOAT_NAME_WEIGHT_OPTIONS.map((weight) => ({ value: weight.value, label: weight.label }))}
                    width="100%"
                />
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
