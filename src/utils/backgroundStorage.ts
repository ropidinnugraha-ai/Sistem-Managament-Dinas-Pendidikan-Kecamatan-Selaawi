export type BackgroundFitMode = 'cover' | 'contain';
export type BackgroundTarget = 'page' | 'login';

export interface BackgroundLayerConfig {
  imageDataUrl: string;
  fitMode: BackgroundFitMode;
  zoom: number; // 50 - 250 (%)
  offsetX: number; // -50 - 50 (%)
  offsetY: number; // -50 - 50 (%)
  opacity: number; // 5 - 100 (%)
}

export interface AppBackgroundSettings {
  page: BackgroundLayerConfig;
  login: BackgroundLayerConfig;
}

export const BACKGROUND_SETTINGS_STORAGE_KEY = 'catatan_keuangan_backgrounds_v1';
export const BACKGROUND_UPDATED_EVENT = 'background-settings-updated';

export function createDefaultLayerConfig(target: BackgroundTarget): BackgroundLayerConfig {
  return {
    imageDataUrl: '',
    fitMode: 'cover',
    zoom: 100,
    offsetX: 0,
    offsetY: 0,
    opacity: target === 'login' ? 55 : 45,
  };
}

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function normalizeLayerConfig(
  raw: unknown,
  target: BackgroundTarget
): BackgroundLayerConfig {
  const def = createDefaultLayerConfig(target);
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const imageDataUrl =
    typeof obj.imageDataUrl === 'string' &&
    (obj.imageDataUrl.startsWith('data:image/') || obj.imageDataUrl.startsWith('http'))
      ? obj.imageDataUrl
      : '';
  return {
    imageDataUrl,
    fitMode: obj.fitMode === 'contain' ? 'contain' : 'cover',
    zoom: clamp(obj.zoom, 50, 250, def.zoom),
    offsetX: clamp(obj.offsetX, -50, 50, def.offsetX),
    offsetY: clamp(obj.offsetY, -50, 50, def.offsetY),
    opacity: clamp(obj.opacity, 5, 100, def.opacity),
  };
}

export function loadBackgroundSettings(): AppBackgroundSettings {
  try {
    const raw = localStorage.getItem(BACKGROUND_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        page: createDefaultLayerConfig('page'),
        login: createDefaultLayerConfig('login'),
      };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') {
      return {
        page: createDefaultLayerConfig('page'),
        login: createDefaultLayerConfig('login'),
      };
    }
    return {
      page: normalizeLayerConfig(parsed.page, 'page'),
      login: normalizeLayerConfig(parsed.login, 'login'),
    };
  } catch {
    return {
      page: createDefaultLayerConfig('page'),
      login: createDefaultLayerConfig('login'),
    };
  }
}

export function saveBackgroundSettings(settings: AppBackgroundSettings): boolean {
  try {
    localStorage.setItem(BACKGROUND_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(BACKGROUND_UPDATED_EVENT));
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates and optimizes JPG, JPEG, or PNG image files for page/login backgrounds
 * while keeping payload size safe for localStorage persistence.
 */
export function processBackgroundImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const validMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    const nameLower = file.name.toLowerCase();
    const isValidFormat =
      validMimeTypes.includes(file.type.toLowerCase()) ||
      nameLower.endsWith('.jpg') ||
      nameLower.endsWith('.jpeg') ||
      nameLower.endsWith('.png');

    if (!isValidFormat) {
      reject(
        new Error('Format file tidak didukung. Harap gunakan format JPG, JPEG, atau PNG.')
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const encodeWithBounds = (maxDim: number, mime: 'image/png' | 'image/jpeg', quality: number) => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width >= height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height > width && height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }

          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL(mime, quality);
        };

        const isPng =
          file.type.toLowerCase() === 'image/png' || nameLower.endsWith('.png');

        let dataUrl = encodeWithBounds(1440, isPng ? 'image/png' : 'image/jpeg', 0.84);
        if (!dataUrl) {
          resolve(e.target?.result as string);
          return;
        }

        // If a large PNG produces > 950KB base64, step down dimension/use JPEG to avoid quota errors
        if (dataUrl.length > 950_000) {
          const compressed = encodeWithBounds(1280, 'image/jpeg', 0.82);
          if (compressed && compressed.length < dataUrl.length) {
            dataUrl = compressed;
          }
        }
        if (dataUrl.length > 950_000) {
          const smaller = encodeWithBounds(1024, 'image/jpeg', 0.76);
          if (smaller) dataUrl = smaller;
        }

        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar dari perangkat.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar dari penyimpanan lokal.'));
    reader.readAsDataURL(file);
  });
}
