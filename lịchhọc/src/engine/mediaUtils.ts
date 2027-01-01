import type { EffectiveColorMode, WallpaperByMode, WallpaperConfig } from '../types/schedule';

export const WALLPAPER_STORAGE_KEY = 'lichhoc_wallpaper_v1';
export const MAX_WALLPAPER_DATA_URL_BYTES = 2_400_000; // ~1.8 MB binary / ~2.4 MB base64 cap for JSON portability
export const MAX_WALLPAPER_BLOB_BYTES = 2_000_000; // ~2 MB binary cap in IndexedDB
export const MAX_STICKER_DATA_URL_BYTES = 140_000; // ~100 KB binary cap for a single 96x96 sticker
export const MAX_STICKER_BLOB_BYTES = 100_000; // ~100 KB binary cap in IndexedDB
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Default built-in wallpapers from /public/assets/aistudio/
export const DEFAULT_LIGHT_WALLPAPER = '/assets/aistudio/image_79829052.png';
export const DEFAULT_DARK_WALLPAPER = '/assets/aistudio/image_75ba58cd.png';
export const FLORAL_PASTEL_WALLPAPER = '/assets/aistudio/image_573e9cee.png';

export const DEFAULT_WALLPAPER_BY_MODE: WallpaperByMode = {
  light: DEFAULT_LIGHT_WALLPAPER,
  dark: DEFAULT_DARK_WALLPAPER,
};

export interface BuiltInWallpaperOption {
  id: 'math-light' | 'math-dark' | 'floral-pastel';
  label: string;
  src: string;
  recommendedMode: EffectiveColorMode;
}

export const BUILT_IN_WALLPAPERS: BuiltInWallpaperOption[] = [
  {
    id: 'math-light',
    label: 'Toán Sáng',
    src: DEFAULT_LIGHT_WALLPAPER,
    recommendedMode: 'light',
  },
  {
    id: 'math-dark',
    label: 'Toán Đêm',
    src: DEFAULT_DARK_WALLPAPER,
    recommendedMode: 'dark',
  },
  {
    id: 'floral-pastel',
    label: 'Hoa Pastel',
    src: FLORAL_PASTEL_WALLPAPER,
    recommendedMode: 'light',
  },
];

export const MIN_OVERLAY_STRENGTH = 0.45;
export const MAX_OVERLAY_STRENGTH = 0.85;
export const DEFAULT_OVERLAY_STRENGTH = 0.55;

export function clampOverlayStrength(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_OVERLAY_STRENGTH;
  return (
    Math.round(
      Math.max(MIN_OVERLAY_STRENGTH, Math.min(MAX_OVERLAY_STRENGTH, value)) * 100
    ) / 100
  );
}

export function isBuiltInWallpaperSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  return BUILT_IN_WALLPAPERS.some((w) => w.src === src);
}

export function isWallpaperBlobRef(src: unknown): src is string {
  return (
    typeof src === 'string' &&
    (src === 'wallpaper' || src === 'wallpaper:light' || src === 'wallpaper:dark')
  );
}

/**
 * Sample an image on a 48x48 offscreen canvas to estimate brightness and visual detail,
 * then return a balanced overlayStrength between 0.45 and 0.85 for the target mode.
 */
export function analyzeImageAndSuggestOverlay(
  src: string,
  mode: EffectiveColorMode
): Promise<{ ok: boolean; overlayStrength: number; luminance: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            ok: false,
            overlayStrength: mode === 'dark' ? 0.68 : 0.58,
            luminance: 0.5,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        const count = size * size;
        let sumLum = 0;
        let sumLumSq = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] / 255;
          const g = data[i + 1] / 255;
          const b = data[i + 2] / 255;
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sumLum += lum;
          sumLumSq += lum * lum;
        }
        const meanLum = sumLum / count;
        const variance = Math.max(0, sumLumSq / count - meanLum * meanLum);
        const stdDev = Math.sqrt(variance);

        const detailBoost = Math.min(0.12, stdDev * 0.45);
        const suggested =
          mode === 'dark'
            ? 0.46 + meanLum * 0.34 + detailBoost
            : 0.46 + (1 - meanLum) * 0.34 + detailBoost;

        resolve({
          ok: true,
          overlayStrength: clampOverlayStrength(suggested),
          luminance: Math.round(meanLum * 100) / 100,
        });
      } catch {
        resolve({
          ok: false,
          overlayStrength: mode === 'dark' ? 0.68 : 0.58,
          luminance: 0.5,
        });
      }
    };
    img.onerror = () => {
      resolve({
        ok: false,
        overlayStrength: mode === 'dark' ? 0.68 : 0.58,
        luminance: 0.5,
      });
    };
    img.src = src;
  });
}

export interface ImageCompressResult {
  ok: boolean;
  dataUrl?: string;
  blob?: Blob;
  mime?: string;
  sizeKB?: number;
  error?: string;
}

export interface BlobCompressResult {
  ok: boolean;
  blob?: Blob;
  mime?: string;
  sizeKB?: number;
  error?: string;
}

export function isSafeImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(value.trim());
}

export function isSafeImageSrc(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed: string = value.trim();
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  // Allow same-origin ObjectURLs produced by URL.createObjectURL(blob)
  if (trimmed.startsWith('blob:')) {
    if (typeof window === 'undefined') return true;
    return trimmed.startsWith(`blob:${window.location.origin}/`) || trimmed.startsWith('blob:null/');
  }
  return false;
}

export function clampWallpaperOpacity(opacity: number): number {
  if (!Number.isFinite(opacity)) return 14;
  return Math.max(5, Math.min(25, Math.round(opacity)));
}

export function clampWallpaperBlur(blur: number): number {
  if (!Number.isFinite(blur)) return 2;
  return Math.max(0, Math.min(6, Math.round(blur)));
}

export function estimateBytes(text: string): number {
  return text.length;
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const domErr = err as { name?: string; code?: number };
  return (
    domErr.name === 'QuotaExceededError' ||
    domErr.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    domErr.code === 22 ||
    domErr.code === 1014
  );
}

export function formatStorageErrorMessage(err: unknown, context = 'dữ liệu'): string {
  if (isQuotaExceededError(err)) {
    return `Bộ nhớ trình duyệt đã đầy khi lưu ${context}. Vui lòng xóa bớt ảnh nền/sticker hoặc chọn ảnh nhẹ hơn.`;
  }
  if (err instanceof DOMException && err.name === 'InvalidStateError') {
    return `Trình duyệt đang hạn chế bộ nhớ cục bộ (ví dụ chế độ ẩn danh). Không thể lưu ${context}.`;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return `Không thể lưu ${context} vào bộ nhớ trình duyệt.`;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể chuyển đổi dữ liệu ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh.'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  if (!isSafeImageDataUrl(dataUrl)) return null;
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64$/i);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeMatch[1].toLowerCase();
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể giải mã tệp ảnh này.'));
    };
    img.src = objectUrl;
  });
}

function drawToCanvas(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  preserveAlpha: boolean
): HTMLCanvasElement {
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;
  if (targetW <= 0 || targetH <= 0) {
    targetW = maxWidth;
    targetH = maxHeight;
  }

  const ratio = Math.min(1, maxWidth / targetW, maxHeight / targetH);
  targetW = Math.max(1, Math.round(targetW * ratio));
  targetH = Math.max(1, Math.round(targetH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ nén ảnh.');
  }

  if (!preserveAlpha) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
      return;
    }
    try {
      const dataUrl = canvas.toDataURL(mime, quality);
      resolve(dataUrlToBlob(dataUrl));
    } catch {
      resolve(null);
    }
  });
}

export async function compressWallpaperToBlob(file: File): Promise<BlobCompressResult> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return {
      ok: false,
      error: 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.',
    };
  }
  if (file.size > 15 * 1024 * 1024) {
    return {
      ok: false,
      error: 'Ảnh quá lớn (> 15 MB). Vui lòng chọn ảnh nhẹ hơn.',
    };
  }

  try {
    const img = await loadImageElement(file);
    // Progressive downscale attempts to keep wallpapers crisp and compact in IndexedDB
    const attempts: Array<{ maxW: number; maxH: number; quality: number; mime: string }> = [
      { maxW: 1600, maxH: 1080, quality: 0.8, mime: 'image/webp' },
      { maxW: 1366, maxH: 900, quality: 0.72, mime: 'image/webp' },
      { maxW: 1200, maxH: 800, quality: 0.68, mime: 'image/jpeg' },
      { maxW: 960, maxH: 640, quality: 0.6, mime: 'image/jpeg' },
    ];

    for (const step of attempts) {
      const canvas = drawToCanvas(img, step.maxW, step.maxH, step.mime === 'image/webp');
      const blob = await canvasToBlob(canvas, step.mime, step.quality);
      if (blob && blob.size > 0 && blob.size <= MAX_WALLPAPER_BLOB_BYTES) {
        return {
          ok: true,
          blob,
          mime: blob.type || step.mime,
          sizeKB: Math.max(1, Math.round(blob.size / 1024)),
        };
      }
    }

    return {
      ok: false,
      error: 'Ảnh sau khi nén vẫn vượt giới hạn bộ nhớ trình duyệt. Vui lòng chọn ảnh khác nhỏ hơn.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể xử lý ảnh nền.',
    };
  }
}

export async function compressStickerToBlob(file: File): Promise<BlobCompressResult> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return {
      ok: false,
      error: 'Chỉ hỗ trợ sticker định dạng PNG, WebP hoặc JPG.',
    };
  }
  if (file.size > 8 * 1024 * 1024) {
    return {
      ok: false,
      error: 'Tệp sticker quá lớn (> 8 MB). Vui lòng chọn ảnh nhỏ hơn.',
    };
  }

  try {
    const img = await loadImageElement(file);
    // Keep sticker crisp inside 96x96px with full alpha transparency preserved
    const canvas = drawToCanvas(img, 96, 96, true);
    let blob = await canvasToBlob(canvas, 'image/png');

    // Fall back to transparent WebP if PNG is unusually heavy
    if (!blob || blob.size > 40_000) {
      const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.85);
      if (webpBlob && (!blob || webpBlob.size < blob.size)) {
        blob = webpBlob;
      }
    }

    // Final compact fallback (72x72) if still too large
    if (!blob || blob.size > MAX_STICKER_BLOB_BYTES) {
      const smallCanvas = drawToCanvas(img, 72, 72, true);
      const smallBlob = await canvasToBlob(smallCanvas, 'image/webp', 0.8);
      if (smallBlob) {
        blob = smallBlob;
      }
    }

    if (!blob || blob.size === 0 || blob.size > MAX_STICKER_BLOB_BYTES) {
      return {
        ok: false,
        error: 'Sticker sau khi nén vẫn vượt dung lượng cho phép (~100 KB). Vui lòng chọn ảnh đơn giản hơn.',
      };
    }

    return {
      ok: true,
      blob,
      mime: blob.type || 'image/webp',
      sizeKB: Math.max(1, Math.round(blob.size / 1024)),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể xử lý ảnh sticker.',
    };
  }
}

export async function compressWallpaperFile(file: File): Promise<ImageCompressResult> {
  const result = await compressWallpaperToBlob(file);
  if (!result.ok || !result.blob) {
    return { ok: false, error: result.error };
  }
  try {
    const dataUrl = await blobToDataUrl(result.blob);
    return {
      ok: true,
      blob: result.blob,
      mime: result.mime,
      dataUrl,
      sizeKB: result.sizeKB,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể xử lý ảnh nền.',
    };
  }
}

export async function compressStickerFile(file: File): Promise<ImageCompressResult> {
  const result = await compressStickerToBlob(file);
  if (!result.ok || !result.blob) {
    return { ok: false, error: result.error };
  }
  try {
    const dataUrl = await blobToDataUrl(result.blob);
    return {
      ok: true,
      blob: result.blob,
      mime: result.mime,
      dataUrl,
      sizeKB: result.sizeKB,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể xử lý ảnh sticker.',
    };
  }
}

export function loadWallpaperConfig(): WallpaperConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WALLPAPER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WallpaperConfig>;
    if (!parsed || !isSafeImageDataUrl(parsed.dataUrl)) return null;
    return {
      dataUrl: parsed.dataUrl,
      opacity: clampWallpaperOpacity(parsed.opacity ?? 14),
      blur: clampWallpaperBlur(parsed.blur ?? 2),
    };
  } catch {
    return null;
  }
}

export function saveWallpaperConfig(
  config: WallpaperConfig | null
): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    if (!config) {
      window.localStorage.removeItem(WALLPAPER_STORAGE_KEY);
      return { ok: true };
    }
    const clean: WallpaperConfig = {
      dataUrl: config.dataUrl,
      opacity: clampWallpaperOpacity(config.opacity),
      blur: clampWallpaperBlur(config.blur),
    };
    window.localStorage.setItem(WALLPAPER_STORAGE_KEY, JSON.stringify(clean));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatStorageErrorMessage(err, 'ảnh nền'),
    };
  }
}
