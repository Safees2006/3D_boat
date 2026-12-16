import { Slider } from '@astryxdesign/core/Slider';

interface RangeControlProps {
    id?: string;
    label: string;
    valueDisplay: string;
    min: number;
    max: number;
    value: number;
    onChange: (value: number) => void;
}

export function RangeControl({ label, valueDisplay, min, max, value, onChange }: RangeControlProps) {
    return (
        <Slider
            label={label}
            min={min}
            max={max}
            value={value}
            onChange={(nextValue: number | [number, number]) => {
                if (typeof nextValue === 'number') {
                    onChange(nextValue);
                }
            }}
            valueDisplay="text"
            formatValue={() => valueDisplay}
            width="100%"
        />
    );
}
