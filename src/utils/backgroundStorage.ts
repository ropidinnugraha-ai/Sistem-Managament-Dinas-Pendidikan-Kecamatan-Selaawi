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
export const DEFAULT_LOGIN_BACKGROUND_URL =
  '/assets/aistudio/Building_with_emblem_and_flag_banner_ba2eeda2.png';
export const DEFAULT_LOGIN_BACKGROUND_OPACITY = 40;

const IDB_NAME = 'CatatanKeuanganSelaawiDB';
const IDB_VERSION = 1;
const IDB_META_STORE = 'meta';
const IDB_BG_KEY = 'background_settings_v1';

let memoryBackgroundSettings: AppBackgroundSettings | null = null;
let bgHydrationStarted = false;

export function createDefaultLayerConfig(target: BackgroundTarget): BackgroundLayerConfig {
  return {
    imageDataUrl: target === 'login' ? DEFAULT_LOGIN_BACKGROUND_URL : '',
    fitMode: 'cover',
    zoom: 100,
    offsetX: 0,
    offsetY: 0,
    opacity: target === 'login' ? DEFAULT_LOGIN_BACKGROUND_OPACITY : 45,
  };
}

function createDefaultBackgroundSettings(): AppBackgroundSettings {
  return {
    page: createDefaultLayerConfig('page'),
    login: createDefaultLayerConfig('login'),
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
  const rawImageUrl =
    typeof obj.imageDataUrl === 'string' &&
    (obj.imageDataUrl.startsWith('data:image/') ||
      obj.imageDataUrl.startsWith('http') ||
      obj.imageDataUrl.startsWith('/'))
      ? obj.imageDataUrl
      : '';
  const imageDataUrl = rawImageUrl || def.imageDataUrl;
  const opacity =
    target === 'login' && !rawImageUrl
      ? def.opacity
      : clamp(obj.opacity, 5, 100, def.opacity);
  return {
    imageDataUrl,
    fitMode: obj.fitMode === 'contain' ? 'contain' : 'cover',
    zoom: clamp(obj.zoom, 50, 250, def.zoom),
    offsetX: clamp(obj.offsetX, -50, 50, def.offsetX),
    offsetY: clamp(obj.offsetY, -50, 50, def.offsetY),
    opacity,
  };
}

function normalizeBackgroundSettings(raw: unknown): AppBackgroundSettings {
  if (!raw || typeof raw !== 'object') {
    return createDefaultBackgroundSettings();
  }
  const parsed = raw as Record<string, unknown>;
  return {
    page: normalizeLayerConfig(parsed.page, 'page'),
    login: normalizeLayerConfig(parsed.login, 'login'),
  };
}

function openBgDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('transactions')) {
        const txStore = db.createObjectStore('transactions', { keyPath: 'id' });
        txStore.createIndex('tanggal', 'tanggal', { unique: false });
      }
      if (!db.objectStoreNames.contains('schools')) {
        db.createObjectStore('schools', { keyPath: 'nama' });
      }
      if (!db.objectStoreNames.contains('media')) {
        db.createObjectStore('media', { keyPath: 'nama' });
      }
      if (!db.objectStoreNames.contains(IDB_META_STORE)) {
        db.createObjectStore(IDB_META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB.'));
  });
}

async function readBgFromIndexedDB(): Promise<AppBackgroundSettings | null> {
  const db = await openBgDatabase();
  try {
    return await new Promise<AppBackgroundSettings | null>((resolve, reject) => {
      const tx = db.transaction(IDB_META_STORE, 'readonly');
      const req = tx.objectStore(IDB_META_STORE).get(IDB_BG_KEY);
      req.onsuccess = () => {
        const entry = req.result as { key: string; value?: unknown } | undefined;
        resolve(entry && entry.value ? normalizeBackgroundSettings(entry.value) : null);
      };
      req.onerror = () => reject(req.error ?? new Error('Gagal membaca background dari IndexedDB.'));
    });
  } finally {
    db.close();
  }
}

async function writeBgToIndexedDB(settings: AppBackgroundSettings): Promise<void> {
  const db = await openBgDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_META_STORE, 'readwrite');
      tx.objectStore(IDB_META_STORE).put({ key: IDB_BG_KEY, value: settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan background ke IndexedDB.'));
      tx.onabort = () => reject(tx.error ?? new Error('Transaksi background dibatalkan.'));
    });
  } finally {
    db.close();
  }
}

function dispatchBgUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(BACKGROUND_UPDATED_EVENT));
  }
}

function readLegacyLocalStorageBg(): AppBackgroundSettings | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(BACKGROUND_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return normalizeBackgroundSettings(parsed);
  } catch {
    return null;
  }
}

function ensureBackgroundHydration(): void {
  if (bgHydrationStarted || typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return;
  }
  bgHydrationStarted = true;

  void (async () => {
    try {
      const fromIdb = await readBgFromIndexedDB();
      if (fromIdb) {
        memoryBackgroundSettings = fromIdb;
        try {
          localStorage.removeItem(BACKGROUND_SETTINGS_STORAGE_KEY);
        } catch {
          // Ignore cleanup errors
        }
        dispatchBgUpdated();
        return;
      }

      const legacy = readLegacyLocalStorageBg();
      if (legacy) {
        memoryBackgroundSettings = legacy;
        await writeBgToIndexedDB(legacy);
        try {
          localStorage.removeItem(BACKGROUND_SETTINGS_STORAGE_KEY);
        } catch {
          // Ignore cleanup errors
        }
        dispatchBgUpdated();
      }
    } catch {
      // Keep localStorage fallback intact if IndexedDB fails
    }
  })();
}

export function loadBackgroundSettings(): AppBackgroundSettings {
  ensureBackgroundHydration();
  if (memoryBackgroundSettings) {
    return memoryBackgroundSettings;
  }
  const legacy = readLegacyLocalStorageBg();
  if (legacy) {
    memoryBackgroundSettings = legacy;
    return legacy;
  }
  return createDefaultBackgroundSettings();
}

export function saveBackgroundSettings(settings: AppBackgroundSettings): boolean {
  const normalized = normalizeBackgroundSettings(settings);
  memoryBackgroundSettings = normalized;
  dispatchBgUpdated();

  if (typeof indexedDB !== 'undefined') {
    void writeBgToIndexedDB(normalized)
      .then(() => {
        try {
          localStorage.removeItem(BACKGROUND_SETTINGS_STORAGE_KEY);
        } catch {
          // Ignore cleanup errors
        }
      })
      .catch(() => {
        try {
          localStorage.setItem(BACKGROUND_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
        } catch {
          // Ignore quota error
        }
      });
    return true;
  }

  try {
    localStorage.setItem(BACKGROUND_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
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
