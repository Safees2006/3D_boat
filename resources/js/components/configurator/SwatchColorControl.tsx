import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MARINE_COLOR_SWATCHES, normalizeHexColor } from '@/config/fishing-boat-config';
import { type ColorSwatch } from '@/types/configurator';
import { Check } from 'lucide-react';
import { useEffect, useId, useState } from 'react';

interface SwatchColorControlProps {
    label: string;
    value: string;
    onChange: (hex: string) => void;
    swatches?: readonly ColorSwatch[];
    allowCustomHex?: boolean;
    compact?: boolean;
}

export function SwatchColorControl({ label, value, onChange, swatches, allowCustomHex = true, compact = false }: SwatchColorControlProps) {
    const activeSwatches = swatches && swatches.length > 0 ? swatches : MARINE_COLOR_SWATCHES;
    const inputId = useId();
    const pickerId = useId();
    const [hexInput, setHexInput] = useState(value);
    const [hexError, setHexError] = useState<string | null>(null);

    useEffect(() => {
        setHexInput(value);
        setHexError(null);
    }, [value]);

    const handleTextChange = (rawValue: string) => {
        setHexInput(rawValue);
        const normalized = normalizeHexColor(rawValue);

        if (normalized) {
            setHexError(null);
            onChange(normalized);
        } else {
            setHexError('Enter a valid 3 or 6-digit HEX code (e.g. #0284C7).');
        }
    };

    const handleBlur = () => {
        const normalized = normalizeHexColor(hexInput);
        if (normalized) {
            setHexInput(normalized);
            setHexError(null);
        } else {
            setHexInput(value);
            setHexError(null);
        }
    };

    return (
        <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
                <Label htmlFor={inputId} className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {label}
                </Label>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span className="size-3 rounded-xs border border-slate-300 dark:border-slate-600" style={{ backgroundColor: value }} />
                    {value}
                </span>
            </div>

            <div className={`grid gap-1.5 ${compact ? 'grid-cols-7' : 'grid-cols-7'}`}>
                {activeSwatches.map((swatch) => {
                    const isSelected = value.toUpperCase() === swatch.hex.toUpperCase();
                    const isLightSwatch =
                        swatch.hex.toUpperCase() === '#FFFFFF' || swatch.hex.toUpperCase() === '#F1F5F9' || swatch.hex.toUpperCase() === '#EAB308';

                    return (
                        <button
                            key={swatch.hex}
                            type="button"
                            title={`${swatch.name} (${swatch.hex})`}
                            aria-label={`${label}: ${swatch.name}`}
                            aria-pressed={isSelected}
                            onClick={() => onChange(swatch.hex)}
                            className={`relative flex aspect-square w-full items-center justify-center rounded-lg border transition hover:scale-105 focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                                isSelected
                                    ? 'border-sky-600 ring-2 ring-sky-500 ring-offset-2 dark:ring-offset-slate-900'
                                    : 'border-slate-300 dark:border-slate-700'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                        >
                            {isSelected && <Check className={`size-3.5 ${isLightSwatch ? 'text-slate-900' : 'text-white'}`} />}
                        </button>
                    );
                })}
            </div>

            {allowCustomHex ? (
                <>
                    <div className="flex items-center gap-2">
                        <label
                            htmlFor={pickerId}
                            className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-300 shadow-xs dark:border-slate-700"
                            style={{ backgroundColor: value }}
                            title={`Pick custom colour for ${label}`}
                        >
                            <input
                                id={pickerId}
                                type="color"
                                value={value}
                                onChange={(e) => onChange(e.target.value.toUpperCase())}
                                aria-label={`Custom colour picker for ${label}`}
                                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                        </label>
                        <Input
                            id={inputId}
                            type="text"
                            value={hexInput}
                            onChange={(e) => handleTextChange(e.target.value)}
                            onBlur={handleBlur}
                            placeholder="#2563EB"
                            maxLength={7}
                            className="h-9 font-mono text-xs uppercase"
                            aria-invalid={Boolean(hexError)}
                        />
                    </div>
                    {hexError && <p className="text-xs text-rose-600 dark:text-rose-400">{hexError}</p>}
                </>
            ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Approved marine colour swatches only for this part.</p>
            )}
        </div>
    );
}
