import { getCanvasFontFamily } from '@/config/design-patterns';
import { buildStickerSvgDataUrl, getStickerById } from '@/config/sticker-catalog';
import { type BoatNameConfig, type CustomLogoConfig, type DesignPatternId, type PlacedStickerConfig } from '@/types/configurator';
import * as THREE from 'three';

export type HullSide = 'left' | 'right';

export const HULL_CANVAS_WIDTH = 2048;
export const HULL_CANVAS_HEIGHT = 512;

/**
 * Physical hull aspect ratio is ~5.30m length by ~0.66m curved arc height (~8:1).
 * With a 2048x512 canvas (4:1), scaling X by 0.5 during drawing keeps fonts,
 * stickers, and uploaded logos 1:1 proportional in 3D space.
 */
const HULL_ASPECT_CORRECTION_X = 0.5;

const stickerImageCache = new Map<string, Promise<HTMLImageElement>>();

export function getCachedStickerImage(stickerId: string, color: string, customImageUrl?: string | null): Promise<HTMLImageElement | null> {
    const item = getStickerById(stickerId);
    const sourceUrl = customImageUrl || (item ? buildStickerSvgDataUrl(item, color) : null);
    if (!sourceUrl) {
        return Promise.resolve(null);
    }

    const cacheKey = `${stickerId}:${color.toUpperCase()}:${customImageUrl ?? ''}`;
    const existing = stickerImageCache.get(cacheKey);
    if (existing) {
        return existing;
    }

    const promise = new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = (err) => {
            stickerImageCache.delete(cacheKey);
            reject(err);
        };
        img.src = sourceUrl;
    });

    stickerImageCache.set(cacheKey, promise);
    return promise;
}

/**
 * Computes sheerline-normalized curved UVs in boat root space, even when mesh
 * nodes carry rotation/scale transforms or Port/Starboard use opposite Z signs.
 *
 * `outwardZSign`: +1 if the exterior face lies on +Z, -1 if it lies on -Z.
 */
export function applyCurvedHullUVs(
    geometry: THREE.BufferGeometry,
    meshToRootMatrix: THREE.Matrix4 = new THREE.Matrix4(),
    outwardZSign = 1,
): void {
    const position = geometry.getAttribute('position');
    if (!position) {
        return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    const slices = new Map<number, { minY: number; maxY: number }>();
    const transformed = new Float32Array(position.count * 3);
    const tmp = new THREE.Vector3();

    for (let i = 0; i < position.count; i += 1) {
        tmp.fromBufferAttribute(position, i).applyMatrix4(meshToRootMatrix);
        transformed[i * 3] = tmp.x;
        transformed[i * 3 + 1] = tmp.y;
        transformed[i * 3 + 2] = tmp.z;

        minX = Math.min(minX, tmp.x);
        maxX = Math.max(maxX, tmp.x);

        const bucket = Math.round(tmp.x * 1000);
        const existing = slices.get(bucket);
        if (existing) {
            existing.minY = Math.min(existing.minY, tmp.y);
            existing.maxY = Math.max(existing.maxY, tmp.y);
        } else {
            slices.set(bucket, { minY: tmp.y, maxY: tmp.y });
        }
    }

    const spanX = Math.max(maxX - minX, 0.001);
    const uvs = new Float32Array(position.count * 2);

    for (let i = 0; i < position.count; i += 1) {
        const bx = transformed[i * 3];
        const by = transformed[i * 3 + 1];
        const bucket = Math.round(bx * 1000);
        const slice = slices.get(bucket);

        const uLinear = (bx - minX) / spanX;
        const u = outwardZSign >= 0 ? uLinear : 1 - uLinear;

        const minY = slice?.minY ?? by;
        const maxY = slice?.maxY ?? by;
        const spanY = Math.max(maxY - minY, 0.001);
        const v = THREE.MathUtils.clamp((by - minY) / spanY, 0, 1);

        uvs[i * 2] = u;
        uvs[i * 2 + 1] = v;
    }

    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (!geometry.getAttribute('normal')) {
        geometry.computeVertexNormals();
    }
}

/**
 * Clones a curved hull mesh geometry and displaces vertices strictly outward
 * away from the boat centerline in boat root space, eliminating clipping and
 * z-fighting even on transformed or mirrored-Z nodes.
 */
export function createCurvedOverlayGeometry(
    sourceGeometry: THREE.BufferGeometry,
    meshToRootMatrix: THREE.Matrix4 = new THREE.Matrix4(),
    outwardZSign = 1,
    offsetMeters = 0.009,
): THREE.BufferGeometry {
    const overlayGeometry = sourceGeometry.clone();
    if (!overlayGeometry.getAttribute('normal')) {
        overlayGeometry.computeVertexNormals();
    }

    const position = overlayGeometry.getAttribute('position');
    const normal = overlayGeometry.getAttribute('normal');

    if (position && normal) {
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(meshToRootMatrix);
        const tmpNormal = new THREE.Vector3();
        let normalZSum = 0;
        for (let i = 0; i < normal.count; i += 1) {
            tmpNormal.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix);
            normalZSum += tmpNormal.z;
        }

        const direction = normalZSum * outwardZSign >= 0 ? offsetMeters : -offsetMeters;

        for (let i = 0; i < position.count; i += 1) {
            position.setXYZ(
                i,
                position.getX(i) + normal.getX(i) * direction,
                position.getY(i) + normal.getY(i) * direction,
                position.getZ(i) + normal.getZ(i) * direction,
            );
        }

        position.needsUpdate = true;
    }

    overlayGeometry.computeBoundingBox();
    overlayGeometry.computeBoundingSphere();

    return overlayGeometry;
}

export interface PatternTextureOptions {
    side: HullSide;
    patternId: DesignPatternId;
    hullColor: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    isNegativeZSide?: boolean;
    maskImage?: HTMLImageElement | null;
}

export function renderHullPatternTexture(options: PatternTextureOptions): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = HULL_CANVAS_WIDTH;
    canvas.height = HULL_CANVAS_HEIGHT;

    const ctx = canvas.getContext('2d');
    if (ctx) {
        const w = canvas.width;
        const h = canvas.height;

        ctx.fillStyle = options.hullColor;
        ctx.fillRect(0, 0, w, h);

        if (options.patternId !== 'plain' && options.patternId !== 'classic_stripe') {
            ctx.save();
            const flipHorizontally = options.isNegativeZSide ?? options.side === 'right';
            if (flipHorizontally) {
                // Canonical pattern coordinates: x=0 is Stern, x=w is Bow.
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
            }

            if (options.maskImage && options.maskImage.naturalWidth > 0) {
                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = w;
                maskCanvas.height = h;
                const maskCtx = maskCanvas.getContext('2d');
                if (maskCtx) {
                    maskCtx.drawImage(options.maskImage, 0, 0, w, h);
                    maskCtx.globalCompositeOperation = 'source-in';
                    maskCtx.fillStyle = options.primaryColor;
                    maskCtx.fillRect(0, 0, w, h);
                    ctx.drawImage(maskCanvas, 0, 0);
                }
            } else {
                drawPatternArtwork(ctx, w, h, options);
            }
            ctx.restore();
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;

    return texture;
}

function drawPatternArtwork(ctx: CanvasRenderingContext2D, w: number, h: number, options: PatternTextureOptions): void {
    const { patternId, primaryColor, secondaryColor, accentColor } = options;

    switch (patternId) {
        case 'wave': {
            ctx.fillStyle = primaryColor;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.62);
            ctx.bezierCurveTo(w * 0.25, h * 0.34, w * 0.55, h * 0.84, w, h * 0.36);
            ctx.lineTo(w, h * 0.56);
            ctx.bezierCurveTo(w * 0.6, h * 0.98, w * 0.26, h * 0.54, 0, h * 0.79);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = secondaryColor;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.5);
            ctx.bezierCurveTo(w * 0.28, h * 0.24, w * 0.56, h * 0.72, w, h * 0.27);
            ctx.lineTo(w, h * 0.36);
            ctx.bezierCurveTo(w * 0.55, h * 0.84, w * 0.25, h * 0.34, 0, h * 0.62);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = accentColor;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.79);
            ctx.bezierCurveTo(w * 0.26, h * 0.54, w * 0.6, h * 0.98, w, h * 0.56);
            ctx.lineTo(w, h * 0.64);
            ctx.bezierCurveTo(w * 0.62, h * 1.02, w * 0.28, h * 0.62, 0, h * 0.86);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'arrow': {
            ctx.fillStyle = primaryColor;
            ctx.beginPath();
            ctx.moveTo(w * 0.08, h * 0.34);
            ctx.lineTo(w * 0.82, h * 0.34);
            ctx.lineTo(w * 0.96, h * 0.52);
            ctx.lineTo(w * 0.78, h * 0.7);
            ctx.lineTo(w * 0.08, h * 0.7);
            ctx.lineTo(w * 0.16, h * 0.52);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = secondaryColor;
            ctx.beginPath();
            ctx.moveTo(w * 0.12, h * 0.42);
            ctx.lineTo(w * 0.78, h * 0.42);
            ctx.lineTo(w * 0.88, h * 0.52);
            ctx.lineTo(w * 0.76, h * 0.62);
            ctx.lineTo(w * 0.12, h * 0.62);
            ctx.lineTo(w * 0.18, h * 0.52);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = accentColor;
            ctx.beginPath();
            ctx.moveTo(w * 0.24, h * 0.26);
            ctx.lineTo(w * 0.86, h * 0.26);
            ctx.lineTo(w * 0.94, h * 0.32);
            ctx.lineTo(w * 0.28, h * 0.32);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(w * 0.24, h * 0.72);
            ctx.lineTo(w * 0.82, h * 0.72);
            ctx.lineTo(w * 0.76, h * 0.78);
            ctx.lineTo(w * 0.2, h * 0.78);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'shark': {
            // Bold predator sweep from midship toward bow
            ctx.fillStyle = primaryColor;
            ctx.beginPath();
            ctx.moveTo(w * 0.34, h * 0.64);
            ctx.quadraticCurveTo(w * 0.58, h * 0.22, w * 0.97, h * 0.38);
            ctx.quadraticCurveTo(w * 0.84, h * 0.76, w * 0.52, h * 0.78);
            ctx.lineTo(w * 0.26, h * 0.86);
            ctx.closePath();
            ctx.fill();

            // Upper dorsal fin slash
            ctx.fillStyle = secondaryColor;
            ctx.beginPath();
            ctx.moveTo(w * 0.54, h * 0.32);
            ctx.lineTo(w * 0.64, h * 0.14);
            ctx.lineTo(w * 0.68, h * 0.34);
            ctx.closePath();
            ctx.fill();

            // Gill slits
            ctx.fillStyle = accentColor;
            for (let g = 0; g < 3; g += 1) {
                const gx = w * (0.58 + g * 0.032);
                ctx.beginPath();
                ctx.moveTo(gx, h * 0.44);
                ctx.lineTo(gx + w * 0.013, h * 0.44);
                ctx.lineTo(gx - w * 0.006, h * 0.64);
                ctx.lineTo(gx - w * 0.019, h * 0.64);
                ctx.closePath();
                ctx.fill();
            }

            // Bow eye
            ctx.fillStyle = secondaryColor;
            ctx.beginPath();
            ctx.ellipse(w * 0.84, h * 0.42, w * 0.012, h * 0.04, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = accentColor;
            ctx.beginPath();
            ctx.ellipse(w * 0.843, h * 0.42, w * 0.005, h * 0.02, 0, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'multi_colour': {
            ctx.fillStyle = primaryColor;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.22);
            ctx.lineTo(w * 0.72, h * 0.22);
            ctx.lineTo(w * 0.58, h * 0.56);
            ctx.lineTo(0, h * 0.56);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = secondaryColor;
            ctx.beginPath();
            ctx.moveTo(w * 0.72, h * 0.22);
            ctx.lineTo(w, h * 0.22);
            ctx.lineTo(w, h * 0.56);
            ctx.lineTo(w * 0.58, h * 0.56);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = accentColor;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.56);
            ctx.lineTo(w, h * 0.56);
            ctx.lineTo(w, h * 0.76);
            ctx.lineTo(0, h * 0.76);
            ctx.closePath();
            ctx.fill();
            break;
        }
        default:
            break;
    }
}

export interface HullGraphicsTextureOptions {
    side: HullSide;
    boatName: BoatNameConfig;
    stickers: readonly PlacedStickerConfig[];
    stickerImages: ReadonlyMap<string, HTMLImageElement>;
    customLogo: CustomLogoConfig | null;
    customLogoImage: HTMLImageElement | null;
    isNegativeZSide?: boolean;
}

export function renderHullGraphicsTexture(options: HullGraphicsTextureOptions): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = HULL_CANVAS_WIDTH;
    canvas.height = HULL_CANVAS_HEIGHT;

    const ctx = canvas.getContext('2d');
    if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const flipU = options.isNegativeZSide ?? options.side === 'right';
        const toCanvasX = (percentX: number): number => {
            const clamped = THREE.MathUtils.clamp(percentX, 0, 100);
            const u = flipU ? 1 - clamped / 100 : clamped / 100;
            return u * w;
        };

        const toCanvasY = (percentY: number): number => {
            const clamped = THREE.MathUtils.clamp(percentY, 0, 100);
            return ((100 - clamped) / 100) * h;
        };

        // 1. Render Stickers belonging to this side
        for (const sticker of options.stickers) {
            if (sticker.side !== 'both' && sticker.side !== options.side) {
                continue;
            }

            const cacheKey = `${sticker.stickerId}:${sticker.color.toUpperCase()}:${sticker.imageUrl ?? ''}`;
            const img = options.stickerImages.get(cacheKey) ?? options.stickerImages.get(`${sticker.stickerId}:${sticker.color.toUpperCase()}`);
            if (!img) {
                continue;
            }

            const cx = toCanvasX(sticker.positionX);
            const cy = toCanvasY(sticker.positionY);
            const pixelHeight = (sticker.size / 100) * (h * 0.72);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(HULL_ASPECT_CORRECTION_X, 1);
            ctx.rotate((sticker.rotation * Math.PI) / 180);
            ctx.drawImage(img, -pixelHeight / 2, -pixelHeight / 2, pixelHeight, pixelHeight);
            ctx.restore();
        }

        // 2. Render Custom Uploaded Logo belonging to this side
        if (options.customLogo && options.customLogoImage && (options.customLogo.side === 'both' || options.customLogo.side === options.side)) {
            const logo = options.customLogo;
            const img = options.customLogoImage;
            const cx = toCanvasX(logo.positionX);
            const cy = toCanvasY(logo.positionY);
            const targetHeight = (logo.size / 100) * (h * 0.75);
            const ratio = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
            const drawWidth = targetHeight * ratio;
            const drawHeight = targetHeight;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(HULL_ASPECT_CORRECTION_X, 1);
            ctx.rotate((logo.rotation * Math.PI) / 180);
            ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
            ctx.restore();
        }

        // 3. Render Boat Name (English, Tamil, Sinhala Unicode) belonging to this side
        const trimmedName = options.boatName.text.trim();
        if (trimmedName.length > 0 && (options.boatName.side === 'both' || options.boatName.side === options.side)) {
            const { boatName } = options;
            const cx = toCanvasX(boatName.positionX);
            const cy = toCanvasY(boatName.positionY);
            const fontPx = Math.round(boatName.fontSize * 3.1);
            const fontFamily = getCanvasFontFamily(boatName.fontFamily);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(HULL_ASPECT_CORRECTION_X, 1);
            ctx.rotate((boatName.rotation * Math.PI) / 180);

            ctx.font = `${boatName.fontWeight} ${fontPx}px ${fontFamily}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.miterLimit = 2;

            ctx.lineWidth = Math.max(4, Math.round(fontPx * 0.1));
            ctx.strokeStyle = boatName.outlineColor;
            ctx.strokeText(trimmedName, 0, 0);

            ctx.fillStyle = boatName.color;
            ctx.fillText(trimmedName, 0, 0);
            ctx.restore();
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;

    return texture;
}

export interface NativeFrpHullTextureOptions {
    side: HullSide;
    /** Base PNG/ImageBitmap from the active KHR variant when hull colour is not overridden. */
    baseVariantImage?: CanvasImageSource | null;
    /** Neutral or overridden solid hull colour when Plain Boat or custom colour is active. */
    solidHullColor: string;
    patternId: DesignPatternId;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    maskImage?: HTMLImageElement | null;
    boatName: BoatNameConfig;
    stickers: readonly PlacedStickerConfig[];
    stickerImages: ReadonlyMap<string, HTMLImageElement>;
    customLogo: CustomLogoConfig | null;
    customLogoImage: HTMLImageElement | null;
}

/**
 * Composes an sRGB `CanvasTexture` (`flipY = false`) directly matching the native
 * glTF `TEXCOORD_0` layout on `FRP_Fishing_Boat(1).glb` (`Outer shell / port` & `starboard`):
 * - `u` = 0 (Stern) -> 1 (Bow) on both Port (`-Z`) and Starboard (`+Z`)
 * - `v` = 0 (Sheerline top) -> 1 (Keel edge bottom)
 * - Port text/stickers/logos flip locally around their anchor (`scale(-aspect, 1)`) so they read
 *   upright Left-to-Right from Port (`-Z`) viewing angles without mirroring.
 */
export function renderNativeFrpHullTexture(options: NativeFrpHullTextureOptions): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = HULL_CANVAS_WIDTH;
    canvas.height = HULL_CANVAS_HEIGHT;

    const ctx = canvas.getContext('2d');
    if (ctx) {
        const w = canvas.width;
        const h = canvas.height;

        const hasDrawableBase =
            options.baseVariantImage &&
            (('naturalWidth' in options.baseVariantImage && options.baseVariantImage.naturalWidth > 0) ||
                ('width' in options.baseVariantImage && Number(options.baseVariantImage.width) > 0));

        if (hasDrawableBase && options.baseVariantImage) {
            ctx.drawImage(options.baseVariantImage, 0, 0, w, h);
        } else {
            ctx.fillStyle = options.solidHullColor;
            ctx.fillRect(0, 0, w, h);
        }

        // 1. Design Pattern overlay (restricted to topside v = 0..0.82 above keel bevel)
        if (options.patternId !== 'plain') {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, w, h * 0.84);
            ctx.clip();

            if (options.patternId === 'classic_stripe') {
                // Triple marine waterline stripe from stern to bow
                ctx.fillStyle = options.primaryColor;
                ctx.fillRect(0, h * 0.24, w, h * 0.085);
                ctx.fillStyle = options.secondaryColor;
                ctx.fillRect(0, h * 0.325, w, h * 0.045);
                ctx.fillStyle = options.accentColor;
                ctx.fillRect(0, h * 0.37, w, h * 0.04);
            } else if (options.maskImage && options.maskImage.naturalWidth > 0) {
                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = w;
                maskCanvas.height = h;
                const maskCtx = maskCanvas.getContext('2d');
                if (maskCtx) {
                    maskCtx.drawImage(options.maskImage, 0, 0, w, h);
                    maskCtx.globalCompositeOperation = 'source-in';
                    maskCtx.fillStyle = options.primaryColor;
                    maskCtx.fillRect(0, 0, w, h);
                    ctx.drawImage(maskCanvas, 0, 0);
                }
            } else {
                drawPatternArtwork(ctx, w, h * 0.84, {
                    side: options.side,
                    patternId: options.patternId,
                    hullColor: options.solidHullColor,
                    primaryColor: options.primaryColor,
                    secondaryColor: options.secondaryColor,
                    accentColor: options.accentColor,
                });
            }
            ctx.restore();
        }

        // 2. Coordinate helpers in glTF flipY=false UV space (top=0 sheer, bottom=h*0.76 waterline)
        const isPort = options.side === 'left';
        const toCanvasX = (percentX: number): number => {
            const clamped = THREE.MathUtils.clamp(percentX, 5, 95);
            // u = 0 (Stern) -> u = 1 (Bow); Port looks right-to-left, so 0%=left(Bow) on Port -> 1 - x/100
            const u = isPort ? 1 - clamped / 100 : clamped / 100;
            return u * w;
        };
        const toCanvasY = (percentY: number): number => {
            const clamped = THREE.MathUtils.clamp(percentY, 8, 92);
            // percentY=100 is top sheer (y=0.08*h), percentY=0 is lower topside (y=0.72*h)
            return h * (0.08 + ((100 - clamped) / 100) * 0.64);
        };
        const localAspectScaleX = isPort ? -HULL_ASPECT_CORRECTION_X : HULL_ASPECT_CORRECTION_X;

        // 3. Stickers
        for (const sticker of options.stickers) {
            if (sticker.side !== 'both' && sticker.side !== options.side) {
                continue;
            }
            const cacheKey = `${sticker.stickerId}:${sticker.color.toUpperCase()}:${sticker.imageUrl ?? ''}`;
            const img = options.stickerImages.get(cacheKey) ?? options.stickerImages.get(`${sticker.stickerId}:${sticker.color.toUpperCase()}`);
            if (!img) {
                continue;
            }

            const cx = toCanvasX(sticker.positionX);
            const cy = toCanvasY(sticker.positionY);
            const pixelHeight = (sticker.size / 100) * (h * 0.56);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(localAspectScaleX, 1);
            ctx.rotate((sticker.rotation * Math.PI) / 180);
            ctx.drawImage(img, -pixelHeight / 2, -pixelHeight / 2, pixelHeight, pixelHeight);
            ctx.restore();
        }

        // 4. Custom Logo
        if (options.customLogo && options.customLogoImage && (options.customLogo.side === 'both' || options.customLogo.side === options.side)) {
            const logo = options.customLogo;
            const img = options.customLogoImage;
            const cx = toCanvasX(logo.positionX);
            const cy = toCanvasY(logo.positionY);
            const targetHeight = (logo.size / 100) * (h * 0.58);
            const ratio = img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
            const drawWidth = targetHeight * ratio;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(localAspectScaleX, 1);
            ctx.rotate((logo.rotation * Math.PI) / 180);
            ctx.drawImage(img, -drawWidth / 2, -targetHeight / 2, drawWidth, targetHeight);
            ctx.restore();
        }

        // 5. Multilingual Boat Name
        const trimmedName = options.boatName.text.trim();
        if (trimmedName.length > 0 && (options.boatName.side === 'both' || options.boatName.side === options.side)) {
            const { boatName } = options;
            const cx = toCanvasX(boatName.positionX);
            const cy = toCanvasY(boatName.positionY);
            const fontPx = Math.round(boatName.fontSize * 2.75);
            const fontFamily = getCanvasFontFamily(boatName.fontFamily);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(localAspectScaleX, 1);
            ctx.rotate((boatName.rotation * Math.PI) / 180);

            ctx.font = `${boatName.fontWeight} ${fontPx}px ${fontFamily}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.miterLimit = 2;

            ctx.lineWidth = Math.max(4, Math.round(fontPx * 0.1));
            ctx.strokeStyle = boatName.outlineColor;
            ctx.strokeText(trimmedName, 0, 0);

            ctx.fillStyle = boatName.color;
            ctx.fillText(trimmedName, 0, 0);
            ctx.restore();
        }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;

    return texture;
}
