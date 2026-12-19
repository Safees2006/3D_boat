import { RangeControl } from '@/components/configurator/RangeControl';
import { SideSelectorControl } from '@/components/configurator/SideSelectorControl';
import { Button } from '@astryxdesign/core/Button';
import { setPendingLogoFile } from '@/lib/customization-client';
import { type AdminLogoOption } from '@/types/admin';
import { type AllowedLogoMimeType, type CustomLogoConfig, type LogoPreviewAsset } from '@/types/configurator';
import { AlertCircle, ImagePlus, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';

interface CustomLogoSectionProps {
    logo: CustomLogoConfig | null;
    logoPreview: LogoPreviewAsset | null;
    libraryLogos?: AdminLogoOption[];
    onSelectLibraryLogo?: (logoItem: AdminLogoOption) => void;
    onUploadLogo: (config: CustomLogoConfig, previewAsset: LogoPreviewAsset) => void;
    onUpdateLogo: (updater: (prev: CustomLogoConfig) => CustomLogoConfig, mergeKey?: string) => void;
    onRemoveLogo: () => void;
}

const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES: ReadonlySet<AllowedLogoMimeType> = new Set(['image/png', 'image/jpeg', 'image/webp']);

function formatFileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CustomLogoSection({
    logo,
    logoPreview,
    libraryLogos = [],
    onSelectLibraryLogo,
    onUploadLogo,
    onUpdateLogo,
    onRemoveLogo,
}: CustomLogoSectionProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [validationError, setValidationError] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileSelect = (file: File | undefined) => {
        if (!file) {
            return;
        }

        setValidationError(null);

        if (!ALLOWED_MIME_TYPES.has(file.type as AllowedLogoMimeType)) {
            setValidationError('Unsupported file type. Please upload a PNG, JPEG, or WebP image.');
            return;
        }

        if (file.size <= 0 || file.size > MAX_LOGO_SIZE_BYTES) {
            setValidationError('Logo file must be smaller than 5 MB.');
            return;
        }

        setIsProcessing(true);
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            setIsProcessing(false);
            if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
                URL.revokeObjectURL(objectUrl);
                setValidationError('Unable to read image dimensions.');
                return;
            }

            const previewKey = `logo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            setPendingLogoFile(previewKey, file);
            const config: CustomLogoConfig = {
                assetId: null,
                fileName: file.name,
                mimeType: file.type as AllowedLogoMimeType,
                fileSizeBytes: file.size,
                width: img.naturalWidth,
                height: img.naturalHeight,
                positionX: logo?.positionX ?? 34,
                positionY: logo?.positionY ?? 52,
                size: logo?.size ?? 45,
                rotation: logo?.rotation ?? 0,
                side: logo?.side ?? 'both',
            };

            onUploadLogo(config, {
                previewKey,
                objectUrl,
                image: img,
            });
        };

        img.onerror = () => {
            setIsProcessing(false);
            URL.revokeObjectURL(objectUrl);
            setValidationError('The selected file could not be decoded as an image.');
        };

        img.src = objectUrl;
    };

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    <ImagePlus className="size-3.5 text-sky-500" />
                    Custom Yard / Fleet Logo
                </h3>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                        handleFileSelect(e.target.files?.[0]);
                        e.target.value = '';
                    }}
                    className="sr-only"
                    id="custom-logo-upload"
                />

                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isProcessing}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-sky-500 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-950/40 dark:hover:border-sky-500 dark:hover:bg-sky-950/20"
                >
                    <div className="flex size-10 items-center justify-center rounded-full bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                        <Upload className="size-5" />
                    </div>
                    <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {isProcessing ? 'Loading logo preview...' : logo ? 'Replace Uploaded Logo' : 'Upload PNG, JPEG, or WebP Logo'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Transparent PNG supported • Max 5 MB • Local preview only</p>
                    </div>
                </button>

                {libraryLogos.length > 0 && onSelectLibraryLogo && (
                    <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                            Or Pick From Yard Logo Library
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                            {libraryLogos.map((item) => {
                                const isSelected = logo?.assetId === item.uuid;
                                return (
                                    <button
                                        key={item.uuid}
                                        type="button"
                                        onClick={() => onSelectLibraryLogo(item)}
                                        className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-center transition ${
                                            isSelected
                                                ? 'border-sky-500 bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/30'
                                                : 'border-slate-200 bg-white hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900'
                                        }`}
                                    >
                                        <img src={item.fileUrl} alt={item.name} className="h-9 w-full object-contain" />
                                        <span className="w-full truncate text-[10px] font-medium text-slate-700 dark:text-slate-300">
                                            {item.name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {validationError && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                    >
                        <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                        <span>{validationError}</span>
                    </div>
                )}
            </div>

            {logo && (
                <>
                    {/* Preview Card */}
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%),linear-gradient(-45deg,#e2e8f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e2e8f0_75%),linear-gradient(-45deg,transparent_75%,#e2e8f0_75%)] bg-[length:12px_12px] bg-[position:0_0,0_6px,6px_-6px,-6px_0] p-1 dark:border-slate-700">
                            {logoPreview ? (
                                <img src={logoPreview.objectUrl} alt={logo.fileName} className="max-h-full max-w-full object-contain" />
                            ) : (
                                <span className="text-[10px] text-slate-400">Preview</span>
                            )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{logo.fileName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {logo.width}×{logo.height}px • {formatFileSize(logo.fileSizeBytes)}
                            </p>
                            <p className="text-[10px] text-sky-600 dark:text-sky-400">
                                {logo.assetId ? 'Stored securely in private draft storage' : 'Ready to upload when saving or submitting'}
                            </p>
                        </div>
                        <Button
                            label="Remove uploaded logo"
                            tooltip="Remove uploaded logo"
                            variant="ghost"
                            size="sm"
                            isIconOnly
                            icon={<Trash2 className="size-4 text-rose-600 dark:text-rose-400" />}
                            onClick={onRemoveLogo}
                        />
                    </div>

                    {/* Transform Controls */}
                    <div className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5 dark:border-sky-900/60 dark:bg-sky-950/20">
                        <SideSelectorControl value={logo.side} onChange={(side) => onUpdateLogo((prev) => ({ ...prev, side }))} />

                        <RangeControl
                            id="logo-size"
                            label="Logo Size"
                            valueDisplay={`${logo.size}%`}
                            min={15}
                            max={95}
                            value={logo.size}
                            onChange={(size) => onUpdateLogo((prev) => ({ ...prev, size }), 'logo-size')}
                        />
                        <RangeControl
                            id="logo-x"
                            label="Horizontal Position"
                            valueDisplay={`${logo.positionX}%`}
                            min={5}
                            max={95}
                            value={logo.positionX}
                            onChange={(positionX) => onUpdateLogo((prev) => ({ ...prev, positionX }), 'logo-x')}
                        />
                        <RangeControl
                            id="logo-y"
                            label="Vertical Position"
                            valueDisplay={`${logo.positionY}%`}
                            min={10}
                            max={90}
                            value={logo.positionY}
                            onChange={(positionY) => onUpdateLogo((prev) => ({ ...prev, positionY }), 'logo-y')}
                        />
                        <RangeControl
                            id="logo-rotation"
                            label="Rotation"
                            valueDisplay={`${logo.rotation}°`}
                            min={-180}
                            max={180}
                            value={logo.rotation}
                            onChange={(rotation) => onUpdateLogo((prev) => ({ ...prev, rotation }), 'logo-rotation')}
                        />
                    </div>
                </>
            )}
        </div>
    );
}
