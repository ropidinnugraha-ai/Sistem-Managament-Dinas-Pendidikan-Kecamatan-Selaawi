import {
  DEFAULT_CATEGORIES,
  type ActivityLogItem,
  type ActivityModule,
  type AgendaCategory,
  type AgendaItem,
  type BupOption,
  type CategoryConfig,
  type Daftar1GuruItem,
  type Daftar1Item,
  type Daftar1SiswaItem,
  type DashboardNoteItem,
  type KepegawaianStatus,
  type MediaItem,
  type ProfilGuruItem,
  type ProfilSekolahItem,
  type ProfilTendikItem,
  type RapatItem,
  type RapatStatus,
  type SchoolItem,
  type SuratItem,
  type ThemeMode,
  type Transaction,
} from '../types/finance';
import {
  normalizeDaftar1GuruItem,
  normalizeDaftar1Item,
  normalizeDaftar1SiswaItem,
  sortDaftar1ItemsBySchool,
} from './daftar1Template';
import {
  canonicalizeSchoolName,
  cloneMasterKoranSekolah,
  sortByCanonicalSchool,
  sortSchoolItems,
} from './masterKoranSekolah';
import { sortMediaItems } from './rekapKoranStorage';

export const STORAGE_KEY = 'catatan_keuangan_v2';
export const THEME_STORAGE_KEY = 'catatan_keuangan_theme_v2';
export const CUSTOM_TITLE_STORAGE_KEY = 'catatan_keuangan_custom_title_v2';
export const CLOCK_FORMAT_STORAGE_KEY = 'catatan_keuangan_clock_format_v1';
export const CUSTOM_ICON_STORAGE_KEY = 'catatan_keuangan_custom_icon_v2';

export const DEFAULT_APP_TITLE = 'SiMa Selaawi';
export const DEFAULT_APP_ICON = '/sima-selaawi-logo.png';

export function loadCustomTitle(): string {
  try {
    return localStorage.getItem(CUSTOM_TITLE_STORAGE_KEY) || DEFAULT_APP_TITLE;
  } catch {
    return DEFAULT_APP_TITLE;
  }
}

export function saveCustomTitle(title: string): void {
  try {
    localStorage.setItem(CUSTOM_TITLE_STORAGE_KEY, title.trim());
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('app-branding-updated'));
    }
  } catch {}
}

export function loadClockFormat(): '24h' | '12h' {
  try {
    const raw = localStorage.getItem(CLOCK_FORMAT_STORAGE_KEY);
    return raw === '12h' ? '12h' : '24h';
  } catch {
    return '24h';
  }
}

export function saveClockFormat(format: '24h' | '12h'): void {
  try {
    localStorage.setItem(CLOCK_FORMAT_STORAGE_KEY, format);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('app-branding-updated'));
    }
  } catch {}
}

export function loadCustomIcon(): string {
  try {
    return localStorage.getItem(CUSTOM_ICON_STORAGE_KEY) || DEFAULT_APP_ICON;
  } catch {
    return DEFAULT_APP_ICON;
  }
}

export function saveCustomIcon(iconKey: string): void {
  try {
    localStorage.setItem(CUSTOM_ICON_STORAGE_KEY, iconKey);
  } catch {}
}

export const SURFACE_OPACITY_STORAGE_KEY = 'sima_surface_opacity_v1';
export const SURFACE_BLUR_STORAGE_KEY = 'sima_surface_blur_v1';
export const DEFAULT_SURFACE_OPACITY = 72;
export const DEFAULT_SURFACE_BLUR = 12;

function clampSurfaceNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function loadSurfaceOpacity(): number {
  try {
    const raw = localStorage.getItem(SURFACE_OPACITY_STORAGE_KEY);
    if (raw === null) return DEFAULT_SURFACE_OPACITY;
    return clampSurfaceNumber(raw, 15, 100, DEFAULT_SURFACE_OPACITY);
  } catch {
    return DEFAULT_SURFACE_OPACITY;
  }
}

export function loadSurfaceBlur(): number {
  try {
    const raw = localStorage.getItem(SURFACE_BLUR_STORAGE_KEY);
    if (raw === null) return DEFAULT_SURFACE_BLUR;
    return clampSurfaceNumber(raw, 0, 24, DEFAULT_SURFACE_BLUR);
  } catch {
    return DEFAULT_SURFACE_BLUR;
  }
}

export function applySurfaceAppearance(
  opacity = loadSurfaceOpacity(),
  blur = loadSurfaceBlur()
): void {
  if (typeof document === 'undefined') return;
  const clampedOpacity = clampSurfaceNumber(opacity, 15, 100, DEFAULT_SURFACE_OPACITY);
  const clampedBlur = clampSurfaceNumber(blur, 0, 24, DEFAULT_SURFACE_BLUR);
  const alpha = clampedOpacity / 100;
  const isSolid = clampedOpacity >= 99;
  const barAlpha = isSolid ? 1 : Math.min(0.96, +(alpha + 0.08).toFixed(2));
  const dropdownAlpha = isSolid ? 1 : Math.min(0.96, +(alpha + 0.14).toFixed(2));
  const insetAlpha = isSolid ? 1 : Math.max(0.1, +(alpha * 0.85).toFixed(2));
  const inputAlpha = isSolid ? 1 : Math.min(0.96, +(alpha + 0.06).toFixed(2));
  const blurPx = isSolid ? 0 : clampedBlur;

  const root = document.documentElement;
  root.style.setProperty('--glass-alpha', (isSolid ? 1 : alpha).toFixed(2));
  root.style.setProperty('--glass-bar-alpha', barAlpha.toFixed(2));
  root.style.setProperty('--glass-dropdown-alpha', dropdownAlpha.toFixed(2));
  root.style.setProperty('--glass-inset-alpha', insetAlpha.toFixed(2));
  root.style.setProperty('--glass-input-alpha', inputAlpha.toFixed(2));
  root.style.setProperty('--glass-blur', `${blurPx}px`);
  root.style.setProperty('--glass-mobile-blur', `${Math.min(blurPx, 10)}px`);
}

export function saveSurfaceOpacity(opacity: number): number {
  const clamped = clampSurfaceNumber(opacity, 15, 100, DEFAULT_SURFACE_OPACITY);
  try {
    localStorage.setItem(SURFACE_OPACITY_STORAGE_KEY, String(clamped));
  } catch {}
  applySurfaceAppearance(clamped, loadSurfaceBlur());
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('app-surface-updated'));
  }
  return clamped;
}

export function saveSurfaceBlur(blur: number): number {
  const clamped = clampSurfaceNumber(blur, 0, 24, DEFAULT_SURFACE_BLUR);
  try {
    localStorage.setItem(SURFACE_BLUR_STORAGE_KEY, String(clamped));
  } catch {}
  applySurfaceAppearance(loadSurfaceOpacity(), clamped);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('app-surface-updated'));
  }
  return clamped;
}

export const CATEGORIES_STORAGE_KEY = 'catatan_keuangan_categories';
export const SCHOOLS_STORAGE_KEY = 'catatan_keuangan_schools';
export const MEDIA_STORAGE_KEY = 'catatan_keuangan_media';
export const SURAT_STORAGE_KEY = 'catatan_keuangan_surat';
export const DAFTAR1_STORAGE_KEY = 'catatan_keuangan_daftar1';
export const DAFTAR1_SISWA_STORAGE_KEY = 'catatan_keuangan_daftar1_siswa';
export const DAFTAR1_GURU_STORAGE_KEY = 'catatan_keuangan_daftar1_guru';
export const PROFIL_SEKOLAH_STORAGE_KEY = 'catatan_keuangan_profil_sekolah';
export const PROFIL_GURU_STORAGE_KEY = 'catatan_keuangan_profil_guru';
export const PROFIL_TENDIK_STORAGE_KEY = 'catatan_keuangan_profil_tendik';
export const AGENDA_STORAGE_KEY = 'catatan_keuangan_agenda';
export const RAPAT_STORAGE_KEY = 'catatan_keuangan_rapat';
export const ACTIVITY_LOG_STORAGE_KEY = 'catatan_keuangan_activity_log';
export const DASHBOARD_NOTES_STORAGE_KEY = 'catatan_keuangan_dashboard_notes';
const MASTER_KORAN_SEEDED_KEY = 'catatan_keuangan_master_koran_seeded_v1';
const LEGACY_KORAN_STORAGE_KEY = 'catatan_keuangan_koran';

function cloneDefaults(): CategoryConfig {
  return {
    masuk: [...DEFAULT_CATEGORIES.masuk],
    keluar: [...DEFAULT_CATEGORIES.keluar],
  };
}

export function loadTransactions(): Transaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .filter(
        (candidate) =>
          typeof candidate.id === 'string' &&
          typeof candidate.tanggal === 'string' &&
          (candidate.jenis === 'masuk' || candidate.jenis === 'keluar') &&
          typeof candidate.kategori === 'string' &&
          typeof candidate.keterangan === 'string' &&
          typeof candidate.nominal === 'number' &&
          Number.isFinite(candidate.nominal)
      )
      .map((candidate) => {
        const rawMedia =
          typeof candidate.media === 'string'
            ? candidate.media
            : typeof candidate.koran === 'string'
              ? candidate.koran
              : undefined;
        const rawMonthKeys = candidate.selectedMonthKeys;
        const selectedMonthKeys =
          Array.isArray(rawMonthKeys) && rawMonthKeys.every((k) => typeof k === 'string' && /^\d{4}-\d{2}$/.test(k))
            ? (rawMonthKeys as string[])
            : undefined;

        return {
          id: candidate.id as string,
          tanggal: candidate.tanggal as string,
          jenis: candidate.jenis as 'masuk' | 'keluar',
          kategori: candidate.kategori as string,
          sekolah:
            typeof candidate.sekolah === 'string' && candidate.sekolah.trim().length > 0
              ? canonicalizeSchoolName(candidate.sekolah)
              : undefined,
          media:
            rawMedia && rawMedia.trim().length > 0 ? rawMedia.trim() : undefined,
          keterangan: candidate.keterangan as string,
          nominal: candidate.nominal as number,
          selectedMonthKeys,
        };
      });
  } catch {
    return [];
  }
}

export function saveTransactions(items: Transaction[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function getThemeStorageKey(accountId?: string | null): string {
  const cleaned = typeof accountId === 'string' ? accountId.trim() : '';
  return cleaned ? `${THEME_STORAGE_KEY}_acc_${cleaned}` : THEME_STORAGE_KEY;
}

export function loadTheme(accountId?: string | null): ThemeMode {
  try {
    if (accountId && accountId.trim()) {
      const accountRaw = localStorage.getItem(getThemeStorageKey(accountId));
      if (accountRaw === 'light' || accountRaw === 'dark') {
        return accountRaw;
      }
    }
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode, accountId?: string | null): void {
  try {
    localStorage.setItem(getThemeStorageKey(accountId), theme);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function sanitizeStringList(rawList: unknown, fallback: string[]): string[] {
  if (!Array.isArray(rawList)) return [...fallback];
  const valid = rawList
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
  return valid.length > 0 ? valid : [...fallback];
}

export function loadCategories(): CategoryConfig {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!raw) return cloneDefaults();
    const parsed: unknown = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      const legacyItems = sanitizeStringList(parsed, []);
      if (legacyItems.length === 0) return cloneDefaults();
      const defaultMasukSet = new Set(DEFAULT_CATEGORIES.masuk);
      const defaultKeluarSet = new Set(DEFAULT_CATEGORIES.keluar);

      const masuk = legacyItems.filter(
        (item) => defaultMasukSet.has(item) || !defaultKeluarSet.has(item)
      );
      const keluar = legacyItems.filter(
        (item) => defaultKeluarSet.has(item) || !defaultMasukSet.has(item)
      );

      return {
        masuk: masuk.length > 0 ? masuk : [...DEFAULT_CATEGORIES.masuk],
        keluar: keluar.length > 0 ? keluar : [...DEFAULT_CATEGORIES.keluar],
      };
    }

    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      return {
        masuk: sanitizeStringList(obj.masuk, DEFAULT_CATEGORIES.masuk),
        keluar: sanitizeStringList(obj.keluar, DEFAULT_CATEGORIES.keluar),
      };
    }

    return cloneDefaults();
  } catch {
    return cloneDefaults();
  }
}

export function saveCategories(categories: CategoryConfig): void {
  try {
    localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSchools(): SchoolItem[] {
  try {
    const raw = localStorage.getItem(SCHOOLS_STORAGE_KEY);
    if (!raw) {
      const seeded = cloneMasterKoranSekolah();
      saveSchools(seeded);
      localStorage.setItem(MASTER_KORAN_SEEDED_KEY, '1');
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: SchoolItem[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim().length > 0) {
        result.push({ nama: item.trim(), nominal: 0 });
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (
          typeof obj.nama === 'string' &&
          obj.nama.trim().length > 0 &&
          typeof obj.nominal === 'number' &&
          Number.isFinite(obj.nominal) &&
          obj.nominal >= 0
        ) {
          result.push({ nama: obj.nama.trim(), nominal: obj.nominal });
        }
      }
    }
    if (result.length === 0 && localStorage.getItem(MASTER_KORAN_SEEDED_KEY) !== '1') {
      const seeded = cloneMasterKoranSekolah();
      saveSchools(seeded);
      localStorage.setItem(MASTER_KORAN_SEEDED_KEY, '1');
      return seeded;
    }
    return sortSchoolItems(result);
  } catch {
    return [];
  }
}

export function saveSchools(schools: SchoolItem[]): void {
  try {
    localStorage.setItem(SCHOOLS_STORAGE_KEY, JSON.stringify(sortSchoolItems(schools)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadMedia(): MediaItem[] {
  try {
    const currentRaw = localStorage.getItem(MEDIA_STORAGE_KEY);
    const legacyRaw = currentRaw === null ? localStorage.getItem(LEGACY_KORAN_STORAGE_KEY) : null;
    const raw = currentRaw ?? legacyRaw;
    if (localStorage.getItem('catatan_keuangan_profil_sekolah_v1') !== null) {
      localStorage.removeItem('catatan_keuangan_profil_sekolah_v1');
    }
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized = sortMediaItems(
      parsed
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .filter(
          (item) =>
            typeof item.nama === 'string' &&
            item.nama.trim().length > 0 &&
            typeof item.nominal === 'number' &&
            Number.isFinite(item.nominal) &&
            item.nominal > 0
        )
        .map((item) => ({
          nama: (item.nama as string).trim(),
          nominal: item.nominal as number,
        }))
    );
    if (legacyRaw !== null && currentRaw === null) {
      localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(normalized));
      localStorage.removeItem(LEGACY_KORAN_STORAGE_KEY);
    } else if (currentRaw !== null && localStorage.getItem(LEGACY_KORAN_STORAGE_KEY) !== null) {
      localStorage.removeItem(LEGACY_KORAN_STORAGE_KEY);
    }
    return normalized;
  } catch {
    return [];
  }
}

export function saveMedia(items: MediaItem[]): void {
  try {
    localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(sortMediaItems(items)));
    localStorage.removeItem(LEGACY_KORAN_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSuratList(): SuratItem[] {
  try {
    const raw = localStorage.getItem(SURAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .filter(
        (item) =>
          typeof item.id === 'string' &&
          typeof item.nomorSurat === 'string' &&
          typeof item.tanggal === 'string' &&
          (item.jenis === 'keluar' || item.jenis === 'masuk') &&
          typeof item.tujuanPengirim === 'string' &&
          typeof item.perihal === 'string'
      )
      .map((item) => ({
        id: item.id as string,
        nomorSurat: item.nomorSurat as string,
        tanggal: item.tanggal as string,
        jenis: item.jenis as 'keluar' | 'masuk',
        tujuanPengirim: item.tujuanPengirim as string,
        perihal: item.perihal as string,
        lampiran: typeof item.lampiran === 'string' ? item.lampiran : '',
        isiRingkas: typeof item.isiRingkas === 'string' ? item.isiRingkas : '',
        ...(typeof item.schoolName === 'string' && item.schoolName.trim()
          ? { schoolName: item.schoolName.trim() }
          : {}),
      }));
  } catch {
    return [];
  }
}

export function saveSuratList(items: SuratItem[]): void {
  try {
    localStorage.setItem(SURAT_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const VALID_RAPAT_STATUSES = new Set<RapatStatus>(['terjadwal', 'selesai', 'dibatalkan']);

export function normalizeRapatItem(raw: unknown): RapatItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.tanggal !== 'string' ||
    typeof obj.judul !== 'string' ||
    obj.judul.trim().length === 0
  ) {
    return null;
  }
  const status: RapatStatus =
    typeof obj.status === 'string' && VALID_RAPAT_STATUSES.has(obj.status as RapatStatus)
      ? (obj.status as RapatStatus)
      : 'terjadwal';
  return {
    id: obj.id,
    tanggal: obj.tanggal.trim(),
    waktuMulai: typeof obj.waktuMulai === 'string' ? obj.waktuMulai.trim() : '',
    waktuSelesai: typeof obj.waktuSelesai === 'string' ? obj.waktuSelesai.trim() : '',
    judul: obj.judul.trim(),
    tempat: typeof obj.tempat === 'string' ? obj.tempat.trim() : '',
    linkDrive: typeof obj.linkDrive === 'string' ? obj.linkDrive.trim() : '',
    ...(typeof obj.pimpinan === 'string' && obj.pimpinan.trim()
      ? { pimpinan: obj.pimpinan.trim() }
      : {}),
    ...(typeof obj.notulis === 'string' && obj.notulis.trim()
      ? { notulis: obj.notulis.trim() }
      : {}),
    ...(typeof obj.peserta === 'string' && obj.peserta.trim()
      ? { peserta: obj.peserta.trim() }
      : {}),
    ...(typeof obj.agenda === 'string' && obj.agenda.trim()
      ? { agenda: obj.agenda.trim() }
      : {}),
    ...(typeof obj.notulen === 'string' && obj.notulen.trim()
      ? { notulen: obj.notulen.trim() }
      : {}),
    ...(typeof obj.tindakLanjut === 'string' && obj.tindakLanjut.trim()
      ? { tindakLanjut: obj.tindakLanjut.trim() }
      : {}),
    status,
    ...(typeof obj.schoolName === 'string' && obj.schoolName.trim()
      ? { schoolName: obj.schoolName.trim() }
      : {}),
  };
}

export function loadRapatList(): RapatItem[] {
  try {
    const raw = localStorage.getItem(RAPAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeRapatItem(item))
      .filter((item): item is RapatItem => item !== null);
  } catch {
    return [];
  }
}

export function saveRapatList(items: RapatItem[]): void {
  try {
    localStorage.setItem(RAPAT_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadDaftar1List(): Daftar1Item[] {
  try {
    const raw = localStorage.getItem(DAFTAR1_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortDaftar1ItemsBySchool(
      parsed
        .map((item) => normalizeDaftar1Item(item))
        .filter((item): item is Daftar1Item => item !== null)
    );
  } catch {
    return [];
  }
}

export function saveDaftar1List(items: Daftar1Item[]): void {
  try {
    localStorage.setItem(
      DAFTAR1_STORAGE_KEY,
      JSON.stringify(sortDaftar1ItemsBySchool(items))
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadDaftar1SiswaList(): Daftar1SiswaItem[] {
  try {
    const raw = localStorage.getItem(DAFTAR1_SISWA_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortDaftar1ItemsBySchool(
      parsed
        .map((item) => normalizeDaftar1SiswaItem(item))
        .filter((item): item is Daftar1SiswaItem => item !== null)
    );
  } catch {
    return [];
  }
}

export function saveDaftar1SiswaList(items: Daftar1SiswaItem[]): void {
  try {
    localStorage.setItem(
      DAFTAR1_SISWA_STORAGE_KEY,
      JSON.stringify(sortDaftar1ItemsBySchool(items))
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadDaftar1GuruList(): Daftar1GuruItem[] {
  try {
    const raw = localStorage.getItem(DAFTAR1_GURU_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortDaftar1ItemsBySchool(
      parsed
        .map((item) => normalizeDaftar1GuruItem(item))
        .filter((item): item is Daftar1GuruItem => item !== null)
    );
  } catch {
    return [];
  }
}

export function saveDaftar1GuruList(items: Daftar1GuruItem[]): void {
  try {
    localStorage.setItem(
      DAFTAR1_GURU_STORAGE_KEY,
      JSON.stringify(sortDaftar1ItemsBySchool(items))
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const VALID_AGENDA_CATEGORIES = new Set<AgendaCategory>([
  'Administrasi',
  'Keuangan',
  'Rapat',
  'Lainnya',
]);

export function normalizeAgendaItem(raw: unknown): AgendaItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.tanggal !== 'string' ||
    typeof obj.judul !== 'string' ||
    obj.judul.trim().length === 0
  ) {
    return null;
  }
  const kategori: AgendaCategory =
    typeof obj.kategori === 'string' &&
    VALID_AGENDA_CATEGORIES.has(obj.kategori as AgendaCategory)
      ? (obj.kategori as AgendaCategory)
      : 'Administrasi';
  return {
    id: obj.id,
    tanggal: obj.tanggal,
    waktu: typeof obj.waktu === 'string' ? obj.waktu.trim() : '',
    judul: obj.judul.trim(),
    kategori,
    catatan: typeof obj.catatan === 'string' ? obj.catatan.trim() : '',
    selesai: Boolean(obj.selesai),
    ...(typeof obj.schoolName === 'string' && obj.schoolName.trim()
      ? { schoolName: obj.schoolName.trim() }
      : {}),
    createdAt:
      typeof obj.createdAt === 'string' && obj.createdAt
        ? obj.createdAt
        : new Date().toISOString(),
  };
}

export function loadAgendaList(): AgendaItem[] {
  try {
    const raw = localStorage.getItem(AGENDA_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeAgendaItem(item))
      .filter((item): item is AgendaItem => item !== null);
  } catch {
    return [];
  }
}

export function saveAgendaList(items: AgendaItem[]): void {
  try {
    localStorage.setItem(AGENDA_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const VALID_ACTIVITY_MODULES = new Set<ActivityModule>([
  'keuangan',
  'surat',
  'daftar-1',
  'rapat',
  'kepegawaian',
  'agenda',
  'pengaturan',
]);

export function normalizeActivityLogItem(raw: unknown): ActivityLogItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.timestamp !== 'string' ||
    typeof obj.action !== 'string'
  ) {
    return null;
  }
  const module: ActivityModule =
    typeof obj.module === 'string' &&
    VALID_ACTIVITY_MODULES.has(obj.module as ActivityModule)
      ? (obj.module as ActivityModule)
      : 'keuangan';
  const dataType =
    typeof obj.dataType === 'string' && obj.dataType.trim().length > 0
      ? obj.dataType.trim()
      : undefined;
  const inputDate =
    typeof obj.inputDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.inputDate.trim())
      ? obj.inputDate.trim()
      : undefined;
  return {
    id: obj.id,
    timestamp: obj.timestamp,
    module,
    dataType,
    inputDate,
    action: obj.action.trim(),
    detail: typeof obj.detail === 'string' ? obj.detail.trim() : '',
    ...(typeof obj.schoolName === 'string' && obj.schoolName.trim()
      ? { schoolName: obj.schoolName.trim() }
      : {}),
  };
}

export function loadActivityLogs(): ActivityLogItem[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeActivityLogItem(item))
      .filter((item): item is ActivityLogItem => item !== null);
  } catch {
    return [];
  }
}

export function saveActivityLogs(items: ActivityLogItem[]): void {
  try {
    localStorage.setItem(ACTIVITY_LOG_STORAGE_KEY, JSON.stringify(items.slice(0, 80)));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function normalizeDashboardNoteItem(raw: unknown): DashboardNoteItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.isi !== 'string') {
    return null;
  }
  const isi = obj.isi.trim();
  if (!isi) return null;
  const nowIso = new Date().toISOString();
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : nowIso;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : createdAt;
  return {
    id: obj.id,
    judul: typeof obj.judul === 'string' ? obj.judul.trim() : '',
    isi,
    pinned: Boolean(obj.pinned),
    ...(typeof obj.schoolName === 'string' && obj.schoolName.trim()
      ? { schoolName: obj.schoolName.trim() }
      : {}),
    createdAt,
    updatedAt,
  };
}

export function loadDashboardNotes(): DashboardNoteItem[] {
  try {
    const raw = localStorage.getItem(DASHBOARD_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeDashboardNoteItem(item))
      .filter((item): item is DashboardNoteItem => item !== null);
  } catch {
    return [];
  }
}

export function saveDashboardNotes(items: DashboardNoteItem[]): void {
  try {
    localStorage.setItem(DASHBOARD_NOTES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function normalizeOptionalIsoDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : undefined;
}

function normalizeOptionalBup(raw: unknown): BupOption | undefined {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (num === 58 || num === 60 || num === 65) return num;
  return undefined;
}

function normalizeOptionalInt(raw: unknown, maxVal = 60): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.min(maxVal, Math.floor(num));
}

export function normalizeProfilSekolahItem(raw: unknown): ProfilSekolahItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.namaSekolah !== 'string' ||
    obj.namaSekolah.trim().length === 0
  ) {
    return null;
  }
  const rawStatus = typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : '';
  const status: 'Negeri' | 'Swasta' =
    rawStatus === 'swasta' || rawStatus === 's' ? 'Swasta' : 'Negeri';
  return {
    id: obj.id,
    namaSekolah: canonicalizeSchoolName(obj.namaSekolah),
    npsn: typeof obj.npsn === 'string' ? obj.npsn.trim() : '',
    status,
    namaKepalaSekolah:
      typeof obj.namaKepalaSekolah === 'string' ? obj.namaKepalaSekolah.trim() : '',
    nipKepalaSekolah:
      typeof obj.nipKepalaSekolah === 'string' ? obj.nipKepalaSekolah.trim() : '',
    statusKepalaSekolah:
      typeof obj.statusKepalaSekolah === 'string'
        ? obj.statusKepalaSekolah.trim()
        : '',
    golonganJabatan:
      typeof obj.golonganJabatan === 'string' ? obj.golonganJabatan.trim() : '',
    gugus: typeof obj.gugus === 'string' ? obj.gugus.trim() : '',
    namaPengawas:
      typeof obj.namaPengawas === 'string' ? obj.namaPengawas.trim() : '',
    nipPengawas:
      typeof obj.nipPengawas === 'string' ? obj.nipPengawas.trim() : '',
    alamat: typeof obj.alamat === 'string' ? obj.alamat.trim() : '',
    kepsekTanggalLahir: normalizeOptionalIsoDate(obj.kepsekTanggalLahir),
    kepsekBup: normalizeOptionalBup(obj.kepsekBup),
    kepsekTmtCpns: normalizeOptionalIsoDate(obj.kepsekTmtCpns),
    kepsekTmtPns: normalizeOptionalIsoDate(obj.kepsekTmtPns),
    kepsekTmtGolongan: normalizeOptionalIsoDate(obj.kepsekTmtGolongan),
    kepsekMkgSkTahun: normalizeOptionalInt(obj.kepsekMkgSkTahun, 50),
    kepsekMkgSkBulan: normalizeOptionalInt(obj.kepsekMkgSkBulan, 11),
    kepsekPmkTahun: normalizeOptionalInt(obj.kepsekPmkTahun, 40),
    kepsekPmkBulan: normalizeOptionalInt(obj.kepsekPmkBulan, 11),
  };
}

export function loadProfilSekolahList(): ProfilSekolahItem[] {
  try {
    const raw = localStorage.getItem(PROFIL_SEKOLAH_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortByCanonicalSchool(
      parsed
        .map((item) => normalizeProfilSekolahItem(item))
        .filter((item): item is ProfilSekolahItem => item !== null),
      (item) => item.namaSekolah
    );
  } catch {
    return [];
  }
}

export function saveProfilSekolahList(items: ProfilSekolahItem[]): void {
  try {
    localStorage.setItem(
      PROFIL_SEKOLAH_STORAGE_KEY,
      JSON.stringify(sortByCanonicalSchool(items, (item) => item.namaSekolah))
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function normalizeKepegawaianStatus(raw: unknown): KepegawaianStatus {
  if (typeof raw === 'string' && raw.trim().toLowerCase() === 'non asn') {
    return 'Non ASN';
  }
  return 'ASN';
}

export function normalizeProfilGuruItem(raw: unknown): ProfilGuruItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.nama !== 'string' ||
    obj.nama.trim().length === 0
  ) {
    return null;
  }
  return {
    id: obj.id,
    nama: obj.nama.trim(),
    nip: typeof obj.nip === 'string' ? obj.nip.trim() : '',
    asalSekolah:
      typeof obj.asalSekolah === 'string' && obj.asalSekolah.trim()
        ? canonicalizeSchoolName(obj.asalSekolah)
        : undefined,
    tempatTanggalLahir:
      typeof obj.tempatTanggalLahir === 'string' ? obj.tempatTanggalLahir.trim() : '',
    status: normalizeKepegawaianStatus(obj.status),
    agama: typeof obj.agama === 'string' && obj.agama.trim() ? obj.agama.trim() : 'Islam',
    jenisPtk:
      typeof obj.jenisPtk === 'string' && obj.jenisPtk.trim()
        ? obj.jenisPtk.trim()
        : 'Guru Kelas',
    pendidikanTerakhir:
      typeof obj.pendidikanTerakhir === 'string' && obj.pendidikanTerakhir.trim()
        ? obj.pendidikanTerakhir.trim()
        : 'D4 / S1',
    tahunSertifikasi:
      typeof obj.tahunSertifikasi === 'string' ? obj.tahunSertifikasi.trim() : '',
    tanggalLahir: normalizeOptionalIsoDate(obj.tanggalLahir),
    bup: normalizeOptionalBup(obj.bup),
    tmtCpns: normalizeOptionalIsoDate(obj.tmtCpns),
    tmtPns: normalizeOptionalIsoDate(obj.tmtPns),
    golongan: typeof obj.golongan === 'string' ? obj.golongan.trim() : undefined,
    tmtGolonganTerakhir: normalizeOptionalIsoDate(obj.tmtGolonganTerakhir),
    mkgSkTahun: normalizeOptionalInt(obj.mkgSkTahun, 50),
    mkgSkBulan: normalizeOptionalInt(obj.mkgSkBulan, 11),
    pmkTahun: normalizeOptionalInt(obj.pmkTahun, 40),
    pmkBulan: normalizeOptionalInt(obj.pmkBulan, 11),
  };
}

export function loadProfilGuruList(): ProfilGuruItem[] {
  try {
    const raw = localStorage.getItem(PROFIL_GURU_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeProfilGuruItem(item))
      .filter((item): item is ProfilGuruItem => item !== null);
  } catch {
    return [];
  }
}

export function saveProfilGuruList(items: ProfilGuruItem[]): void {
  try {
    localStorage.setItem(PROFIL_GURU_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function normalizeProfilTendikItem(raw: unknown): ProfilTendikItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.nama !== 'string' ||
    obj.nama.trim().length === 0
  ) {
    return null;
  }
  return {
    id: obj.id,
    nama: obj.nama.trim(),
    nip: typeof obj.nip === 'string' ? obj.nip.trim() : '',
    asalSekolah:
      typeof obj.asalSekolah === 'string' && obj.asalSekolah.trim()
        ? canonicalizeSchoolName(obj.asalSekolah)
        : undefined,
    tempatTanggalLahir:
      typeof obj.tempatTanggalLahir === 'string' ? obj.tempatTanggalLahir.trim() : '',
    status: normalizeKepegawaianStatus(obj.status),
    agama: typeof obj.agama === 'string' && obj.agama.trim() ? obj.agama.trim() : 'Islam',
    jenisPtk:
      typeof obj.jenisPtk === 'string' && obj.jenisPtk.trim()
        ? obj.jenisPtk.trim()
        : 'Tenaga Administrasi',
    pendidikanTerakhir:
      typeof obj.pendidikanTerakhir === 'string' && obj.pendidikanTerakhir.trim()
        ? obj.pendidikanTerakhir.trim()
        : 'SMA / Sederajat',
    tanggalLahir: normalizeOptionalIsoDate(obj.tanggalLahir),
    bup: normalizeOptionalBup(obj.bup),
    tmtCpns: normalizeOptionalIsoDate(obj.tmtCpns),
    tmtPns: normalizeOptionalIsoDate(obj.tmtPns),
    golongan: typeof obj.golongan === 'string' ? obj.golongan.trim() : undefined,
    tmtGolonganTerakhir: normalizeOptionalIsoDate(obj.tmtGolonganTerakhir),
    mkgSkTahun: normalizeOptionalInt(obj.mkgSkTahun, 50),
    mkgSkBulan: normalizeOptionalInt(obj.mkgSkBulan, 11),
    pmkTahun: normalizeOptionalInt(obj.pmkTahun, 40),
    pmkBulan: normalizeOptionalInt(obj.pmkBulan, 11),
  };
}

export function loadProfilTendikList(): ProfilTendikItem[] {
  try {
    const raw = localStorage.getItem(PROFIL_TENDIK_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeProfilTendikItem(item))
      .filter((item): item is ProfilTendikItem => item !== null);
  } catch {
    return [];
  }
}

export function saveProfilTendikList(items: ProfilTendikItem[]): void {
  try {
    localStorage.setItem(PROFIL_TENDIK_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

