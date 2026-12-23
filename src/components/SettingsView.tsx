import {
  Award,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  HardDrive,
  Image,
  KeyRound,
  Landmark,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Sun,
  Trash2,
  Upload,
  Wallpaper,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import type { ProfilSekolahItem, SettingsTab, ThemeMode } from '../types/finance';
export type WorkspaceAccessRole = 'admin' | 'operator' | 'unauthorized';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from '../utils/excelImport';
import { processImageFile } from '../utils/authStorage';
import {
  DEFAULT_LOGIN_BACKGROUND_URL,
  createDefaultLayerConfig,
  loadBackgroundSettings,
  processBackgroundImageFile,
  saveBackgroundSettings,
  type AppBackgroundSettings,
  type BackgroundFitMode,
  type BackgroundLayerConfig,
  type BackgroundTarget,
} from '../utils/backgroundStorage';
import {
  DEFAULT_APP_ICON,
  DEFAULT_SURFACE_BLUR,
  DEFAULT_SURFACE_OPACITY,
  loadClockFormat,
  loadCustomIcon,
  loadCustomTitle,
  loadSurfaceBlur,
  loadSurfaceOpacity,
  saveClockFormat,
  saveCustomIcon,
  saveCustomTitle,
  saveSurfaceBlur,
  saveSurfaceOpacity,
} from '../utils/storage';
import type {
  BackupReminderIntervalDays,
  LocalStorageUsageStats,
} from '../utils/backupReminder';
import type { GuideTargetRoute } from '../utils/userGuideRegistry';
import type { LocalAuthAccount } from '../utils/authStorage';
import { AccountCredentialsSection } from './AccountCredentialsSection';
import { CloudSchoolAccessSection } from './CloudSchoolAccessSection';
import { DatabaseStorageSection } from './DatabaseStorageSection';
import { ExcelImportSection } from './ExcelImportSection';
import { SETTINGS_SUBMENUS } from './navItems';
import { PWAInstallButton } from './PWAInstallButton';
import { SettingsGuidePanel } from './SettingsGuidePanel';
import { SlidingPillBackdrop } from './SlidingPill';

interface SettingsViewProps {
  theme: ThemeMode;
  schoolCount: number;
  mediaCount: number;
  onThemeChange: (theme: ThemeMode) => void;
  transactionCount: number;
  boundFileName: string | null;
  lastFileSyncAt: string | null;
  lastManualBackupAt?: string | null;
  backupReminderInterval?: BackupReminderIntervalDays;
  onChangeBackupReminderInterval?: (days: BackupReminderIntervalDays) => void;
  storageUsage?: LocalStorageUsageStats;
  onBindLocalFile: () => Promise<void>;
  onOpenLocalFile?: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onUnbindLocalFile: () => Promise<void>;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => Promise<void>;
  supabaseConfigured?: boolean;
  cloudUserEmail?: string | null;
  cloudSyncing?: boolean;
  lastCloudSyncAt?: string | null;
  cloudSyncError?: string | null;
  onPushCloudNow?: () => Promise<void>;
  onPullCloudNow?: () => Promise<void>;
  excelCounts: {
    dashboardAgenda: number;
    administrasiSurat: number;
    daftar1Siswa: number;
    daftar1Guru: number;
    daftar1Tendik: number;
    profilSekolah: number;
    profilGuru: number;
    profilTendik: number;
    masaPensiun: number;
    keuanganRincian: number;
    keuanganPenerimaanSd: number;
    keuanganPembayaranKoran: number;
  };
  onImportExcelComplete: (
    result: ExcelImportResult,
    mode: ExcelImportMode
  ) => { added: number; updated: number; total: number };
  onNavigateAfterImport: (target: ExcelImportTarget) => void;
  activeTab?: SettingsTab;
  onTabChange?: (tab: SettingsTab) => void;
  onNavigateGuideRoute?: (route: GuideTargetRoute) => void;
  workspaceRole?: WorkspaceAccessRole;
  assignedSchool?: string | null;
  isCloudAdmin?: boolean;
  isCloudSchoolOperator?: boolean;
  cloudSchemaMissing?: boolean;
  onPublishKepegawaianToCloud?: () => Promise<void>;
  onPreviewSchool?: (schoolName: string) => void;
  profilSekolahList?: ProfilSekolahItem[];
  totalPersistedRecords?: number;
  currentAccount?: LocalAuthAccount | null;
  onAccountUpdated?: (updated: LocalAuthAccount) => void;
  onLogAccountActivity?: (action: string, detail: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const ICON_OPTIONS = [
  { id: 'building', label: 'Gedung / Kantor' },
  { id: 'graduation', label: 'Toga / Pendidikan' },
  { id: 'award', label: 'Penghargaan / Lencana' },
  { id: 'shield', label: 'Perisai Keamanan' },
  { id: 'book', label: 'Buku / Catatan' },
  { id: 'landmark', label: 'Gedung Resmi / Pemerintahan' },
];

const SURFACE_PRESETS = [
  { label: 'Bening', opacity: 42, blur: 14 },
  { label: 'Kaca', opacity: DEFAULT_SURFACE_OPACITY, blur: DEFAULT_SURFACE_BLUR },
  { label: 'Semi', opacity: 88, blur: 8 },
  { label: 'Solid', opacity: 100, blur: 0 },
] as const;

export function SettingsView({
  theme,
  schoolCount,
  mediaCount,
  onThemeChange,
  transactionCount,
  boundFileName,
  lastFileSyncAt,
  lastManualBackupAt,
  backupReminderInterval,
  onChangeBackupReminderInterval,
  storageUsage,
  onBindLocalFile,
  onOpenLocalFile,
  onSyncNow,
  onUnbindLocalFile,
  onExportBackup,
  onRestoreBackup,
  supabaseConfigured = false,
  cloudUserEmail = null,
  cloudSyncing = false,
  lastCloudSyncAt = null,
  cloudSyncError = null,
  onPushCloudNow,
  onPullCloudNow,
  excelCounts,
  onImportExcelComplete,
  onNavigateAfterImport,
  activeTab = 'pengaturan-umum',
  onTabChange,
  onNavigateGuideRoute,
  workspaceRole = 'operator',
  assignedSchool = null,
  isCloudAdmin = false,
  isCloudSchoolOperator = false,
  cloudSchemaMissing = false,
  onPublishKepegawaianToCloud,
  onPreviewSchool,
  profilSekolahList = [],
  totalPersistedRecords = 0,
  currentAccount = null,
  onAccountUpdated,
  onLogAccountActivity,
  onNotify,
}: SettingsViewProps) {
  const isAdmin = workspaceRole
    ? workspaceRole === 'admin'
    : Boolean(currentAccount?.role === 'admin');

  const [internalTab, setInternalTab] = useState<SettingsTab>('pengaturan-umum');
  const currentTab = onTabChange ? activeTab : internalTab;
  const handleSelectTab = (tab: SettingsTab) => {
    if (onTabChange) {
      onTabChange(tab);
    } else {
      setInternalTab(tab);
    }
  };

  type SystemCategoryId = 'akun' | 'tampilan' | 'database' | 'impor' | 'semua';

  const hasAccountPanel = Boolean(
    (currentAccount && onAccountUpdated) || (supabaseConfigured && isCloudAdmin)
  );
  const hasDatabasePanel = !isCloudSchoolOperator;
  const hasImportPanel = isAdmin;

  const systemCategories = useMemo(() => {
    const items: {
      id: SystemCategoryId;
      label: string;
      description: string;
      icon: typeof KeyRound;
    }[] = [];

    if (hasAccountPanel) {
      items.push({
        id: 'akun',
        label: 'Akun & Akses',
        description:
          supabaseConfigured && isCloudAdmin
            ? 'Kelola akun login, password Cloud, dan akses 29 sekolah'
            : 'Kelola profil akun, username, dan password login Anda',
        icon: KeyRound,
      });
    }

    items.push({
      id: 'tampilan',
      label: 'Tampilan & Identitas',
      description:
        'Atur mode terang/gelap, transparansi tampilan, format jam, aplikasi WebApp, nama headbar, logo, dan latar belakang',
      icon: Wallpaper,
    });

    if (hasDatabasePanel) {
      items.push({
        id: 'database',
        label: 'Database & Cadangan',
        description:
          'Sinkronisasi Cloud Supabase, file database harddisk (.json), cadangan manual, dan kapasitas browser',
        icon: HardDrive,
      });
    }

    if (hasImportPanel) {
      items.push({
        id: 'impor',
        label: 'Impor Excel',
        description:
          'Unggah data massal (.xlsx, .xls, .csv) langsung terhubung ke Dashboard, Administrasi, Kepegawaian, dan Keuangan',
        icon: FileSpreadsheet,
      });
    }

    items.push({
      id: 'semua',
      label: 'Semua',
      description: 'Tampilkan seluruh kategori pengaturan sistem secara berurutan',
      icon: LayoutGrid,
    });

    return items;
  }, [hasAccountPanel, hasDatabasePanel, hasImportPanel, supabaseConfigured, isCloudAdmin]);

  const [selectedCategory, setSelectedCategory] = useState<SystemCategoryId>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.sessionStorage.getItem('settings_system_category');
      if (
        saved === 'akun' ||
        saved === 'tampilan' ||
        saved === 'database' ||
        saved === 'impor' ||
        saved === 'semua'
      ) {
        return saved;
      }
    }
    return hasAccountPanel ? 'akun' : 'tampilan';
  });

  const activeCategory: SystemCategoryId = systemCategories.some(
    (cat) => cat.id === selectedCategory
  )
    ? selectedCategory
    : systemCategories[0]?.id ?? 'tampilan';

  const handleSelectCategory = (catId: SystemCategoryId) => {
    setSelectedCategory(catId);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('settings_system_category', catId);
      } catch {
        // Abaikan jika sessionStorage tidak tersedia
      }
    }
  };

  const activeCategoryMeta =
    systemCategories.find((c) => c.id === activeCategory) ?? systemCategories[0];

  const { isInstalled } = usePWAInstall();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [swReady, setSwReady] = useState(false);

  const [titleInput, setTitleInput] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [surfaceOpacity, setSurfaceOpacity] = useState<number>(() => loadSurfaceOpacity());
  const [surfaceBlur, setSurfaceBlur] = useState<number>(() => loadSurfaceBlur());
  const [selectedIcon, setSelectedIcon] = useState(() => loadCustomIcon());
  const iconFileInputRef = useRef<HTMLInputElement | null>(null);

  // --- Background Halaman & Layar Login State ---
  const [bgSettings, setBgSettings] = useState<AppBackgroundSettings>(() =>
    loadBackgroundSettings()
  );
  const [bgTarget, setBgTarget] = useState<BackgroundTarget>('page');
  const [showSampleOverlay, setShowSampleOverlay] = useState(true);
  const [isUploadingBg, setIsUploadingBg] = useState(false);
  const [isDraggingBg, setIsDraggingBg] = useState(false);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const bgPreviewBoxRef = useRef<HTMLDivElement | null>(null);
  const bgSaveTimerRef = useRef<number | null>(null);
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  } | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    const syncSurfaceState = () => {
      setSurfaceOpacity(loadSurfaceOpacity());
      setSurfaceBlur(loadSurfaceBlur());
    };
    window.addEventListener('app-surface-updated', syncSurfaceState);
    window.addEventListener('storage', syncSurfaceState);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('app-surface-updated', syncSurfaceState);
      window.removeEventListener('storage', syncSurfaceState);
    };
  }, []);

  const handleSaveTitle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleInput.trim();
    if (!trimmed) {
      onNotify('Nama Headbar tidak boleh kosong.', 'error');
      return;
    }
    saveCustomTitle(trimmed);
    onNotify('Nama Headbar dan layar utama berhasil diperbarui.', 'success');
  };

  const handleClockChange = (format: '24h' | '12h') => {
    setClockFormat(format);
    saveClockFormat(format);
    onNotify(`Format jam berhasil diubah ke ${format === '12h' ? '12 Jam (AM/PM)' : '24 Jam'}.`, 'success');
  };

  const applySurfacePreset = (opacity: number, blur: number, label: string) => {
    const savedOpacity = saveSurfaceOpacity(opacity);
    const savedBlur = saveSurfaceBlur(blur);
    setSurfaceOpacity(savedOpacity);
    setSurfaceBlur(savedBlur);
    onNotify(`Gaya transparansi "${label}" diterapkan ke seluruh WebApp.`, 'success');
  };

  const handleSurfaceOpacityChange = (value: number) => {
    const saved = saveSurfaceOpacity(value);
    setSurfaceOpacity(saved);
  };

  const handleSurfaceBlurChange = (value: number) => {
    const saved = saveSurfaceBlur(value);
    setSurfaceBlur(saved);
  };

  const handleResetSurface = () => {
    const savedOpacity = saveSurfaceOpacity(DEFAULT_SURFACE_OPACITY);
    const savedBlur = saveSurfaceBlur(DEFAULT_SURFACE_BLUR);
    setSurfaceOpacity(savedOpacity);
    setSurfaceBlur(savedBlur);
    onNotify('Transparansi tampilan dikembalikan ke setelan standar kaca.', 'success');
  };

  const handleIconChange = (iconKey: string) => {
    setSelectedIcon(iconKey);
    saveCustomIcon(iconKey);
    onNotify('Icon Headbar & layar login berhasil diperbarui.', 'success');
  };

  const handleUploadIconFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await processImageFile(file, 256);
      setSelectedIcon(dataUrl);
      saveCustomIcon(dataUrl);
      onNotify('Foto icon Headbar & Layar Login dari perangkat berhasil diunggah dan disimpan!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      onNotify(msg, 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  // --- Background Handlers ---
  useEffect(() => {
    return () => {
      if (bgSaveTimerRef.current !== null) {
        window.clearTimeout(bgSaveTimerRef.current);
      }
    };
  }, []);

  const persistBgSettings = (next: AppBackgroundSettings, showQuotaError = true) => {
    const ok = saveBackgroundSettings(next);
    if (!ok && showQuotaError) {
      onNotify(
        'Ukuran foto terlalu besar untuk penyimpanan browser. Gunakan foto beresolusi lebih kecil.',
        'error'
      );
    }
    return ok;
  };

  const schedulePersistBg = (next: AppBackgroundSettings) => {
    if (bgSaveTimerRef.current !== null) {
      window.clearTimeout(bgSaveTimerRef.current);
    }
    bgSaveTimerRef.current = window.setTimeout(() => {
      persistBgSettings(next, false);
    }, 120);
  };

  const updateActiveBgLayer = (
    patch: Partial<BackgroundLayerConfig>,
    immediateSave = false
  ) => {
    setBgSettings((prev) => {
      const next: AppBackgroundSettings = {
        ...prev,
        [bgTarget]: {
          ...prev[bgTarget],
          ...patch,
        },
      };
      if (immediateSave) {
        if (bgSaveTimerRef.current !== null) {
          window.clearTimeout(bgSaveTimerRef.current);
        }
        persistBgSettings(next);
      } else {
        schedulePersistBg(next);
      }
      return next;
    });
  };

  const handleUploadBgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingBg(true);
    try {
      const dataUrl = await processBackgroundImageFile(file);
      const nextLayer: BackgroundLayerConfig = {
        ...bgSettings[bgTarget],
        imageDataUrl: dataUrl,
        zoom: 100,
        offsetX: 0,
        offsetY: 0,
      };
      const nextSettings: AppBackgroundSettings = {
        ...bgSettings,
        [bgTarget]: nextLayer,
      };
      if (persistBgSettings(nextSettings)) {
        setBgSettings(nextSettings);
        onNotify(
          `Background ${bgTarget === 'page' ? 'Halaman' : 'Layar Login'} berhasil diunggah dan diterapkan!`,
          'success'
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto background.';
      onNotify(msg, 'error');
    } finally {
      setIsUploadingBg(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveBgExplicit = () => {
    if (bgSaveTimerRef.current !== null) {
      window.clearTimeout(bgSaveTimerRef.current);
    }
    if (persistBgSettings(bgSettings)) {
      onNotify(
        `Pengaturan background ${bgTarget === 'page' ? 'Halaman' : 'Layar Login'} berhasil disimpan.`,
        'success'
      );
    }
  };

  const handleApplyBgToBoth = () => {
    const active = bgSettings[bgTarget];
    const nextSettings: AppBackgroundSettings = {
      page: { ...active },
      login: { ...active },
    };
    if (persistBgSettings(nextSettings)) {
      setBgSettings(nextSettings);
      onNotify(
        'Pengaturan background berhasil diterapkan untuk Halaman dan Layar Login sekaligus.',
        'success'
      );
    }
  };

  const handleResetBgPosition = () => {
    updateActiveBgLayer({ zoom: 100, offsetX: 0, offsetY: 0 }, true);
    onNotify('Posisi dan ukuran foto background dikembalikan ke tengah (100%).', 'success');
  };

  const handleResetBgDefault = () => {
    const nextSettings: AppBackgroundSettings = {
      ...bgSettings,
      [bgTarget]: createDefaultLayerConfig(bgTarget),
    };
    if (persistBgSettings(nextSettings)) {
      setBgSettings(nextSettings);
      onNotify(
        bgTarget === 'login'
          ? 'Background Layar Login dikembalikan ke foto gedung bawaan.'
          : 'Background Halaman dikembalikan ke tema bawaan Obsidian & Ember.',
        'success'
      );
    }
  };

  const handleBgPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const activeLayer = bgSettings[bgTarget];
    if (!activeLayer.imageDataUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: activeLayer.offsetX,
      origOffsetY: activeLayer.offsetY,
    };
    setIsDraggingBg(true);
  };

  const handleBgPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    const box = bgPreviewBoxRef.current;
    if (!origin || origin.pointerId !== e.pointerId || !box) return;

    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const deltaXPct = ((e.clientX - origin.startX) / rect.width) * 100;
    const deltaYPct = ((e.clientY - origin.startY) / rect.height) * 100;

    const nextOffsetX = Math.max(-50, Math.min(50, Math.round(origin.origOffsetX + deltaXPct)));
    const nextOffsetY = Math.max(-50, Math.min(50, Math.round(origin.origOffsetY + deltaYPct)));

    updateActiveBgLayer({ offsetX: nextOffsetX, offsetY: nextOffsetY }, false);
  };

  const handleBgPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current && dragOriginRef.current.pointerId === e.pointerId) {
      dragOriginRef.current = null;
      setIsDraggingBg(false);
      persistBgSettings(bgSettings, false);
    }
  };

  const activeBg = bgSettings[bgTarget];
  const isLoginPreviewDark = bgTarget === 'login' || theme === 'dark';

  const appStatusLabel = isInstalled
    ? 'Terpasang sebagai WebApp'
    : swReady
      ? 'Siap offline'
      : 'Siap dipasang';

  const tabSlideClass = useDirectionalSlide(
    currentTab,
    ['pengaturan-umum', 'panduan-bantuan'] as const,
    'subtab'
  );
  const categorySlideClass = useDirectionalSlide(
    activeCategory,
    ['akun', 'tampilan', 'database', 'impor', 'semua'] as const,
    'subtab'
  );

  const isTampilanVisible =
    currentTab === 'pengaturan-umum' &&
    (activeCategory === 'tampilan' || activeCategory === 'semua');

  const activePresetLabel =
    SURFACE_PRESETS.find((preset) =>
      preset.opacity >= 99
        ? surfaceOpacity >= 99
        : Math.abs(surfaceOpacity - preset.opacity) <= 3 &&
          Math.abs(surfaceBlur - preset.blur) <= 2
    )?.label ?? null;

  const activeBuiltInIcon =
    selectedIcon === DEFAULT_APP_ICON || ICON_OPTIONS.some((opt) => opt.id === selectedIcon)
      ? selectedIcon
      : null;

  const settingsTabPill = useSlidingPill<SettingsTab>(currentTab);
  const settingsCatPill = useSlidingPill<SystemCategoryId>(
    currentTab === 'pengaturan-umum' ? activeCategory : null,
    [currentTab, systemCategories.length]
  );
  const clockPill = useSlidingPill<'24h' | '12h'>(
    isTampilanVisible ? clockFormat : null,
    [isTampilanVisible]
  );
  const surfacePresetPill = useSlidingPill<string>(
    isTampilanVisible ? activePresetLabel : null,
    [isTampilanVisible]
  );
  const iconPill = useSlidingPill<string>(
    isTampilanVisible ? activeBuiltInIcon : null,
    [isTampilanVisible]
  );
  const bgTargetPill = useSlidingPill<BackgroundTarget>(
    isTampilanVisible ? bgTarget : null,
    [isTampilanVisible]
  );
  const bgFitPill = useSlidingPill<BackgroundFitMode>(
    isTampilanVisible ? activeBg.fitMode : null,
    [isTampilanVisible, bgTarget, Boolean(activeBg.imageDataUrl)]
  );

  return (
    <div className="space-y-6">
      {/* Header & Submenu Pengaturan */}
      <header className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Pengaturan
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {currentTab === 'panduan-bantuan'
              ? 'Buku Panduan penggunaan lengkap, FAQ, dan pembaruan fitur otomatis'
              : 'Kelola akun, akses sekolah, database, tampilan aplikasi, dan impor data'}
          </p>
        </div>

        <div
          ref={settingsTabPill.containerRef}
          className="relative inline-flex items-center p-1 glass-inset rounded-xl self-start lg:self-center no-print shrink-0"
        >
          <SlidingPillBackdrop pillStyle={settingsTabPill.pillStyle} roundedClass="rounded-lg" />
          {SETTINGS_SUBMENUS.map((sub) => {
            const SubIcon = sub.icon ?? Settings;
            const isActive = currentTab === sub.id;
            return (
              <button
                key={sub.id}
                ref={settingsTabPill.setItemRef(sub.id)}
                type="button"
                onClick={() => handleSelectTab(sub.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-200 active:scale-[0.96] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  isActive
                    ? `${settingsTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{sub.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div key={currentTab} className={tabSlideClass}>
      {currentTab === 'panduan-bantuan' ? (
        <SettingsGuidePanel
          onNavigateRoute={(route) => {
            if (onNavigateGuideRoute) {
              onNavigateGuideRoute(route);
            } else if (route.view === 'pengaturan') {
              handleSelectTab(route.tab);
            }
          }}
          onNotify={onNotify}
        />
      ) : (
        <div className="space-y-6">
          {/* Bar Navigasi Kategori Pengaturan Sistem */}
          <nav
            aria-label="Kategori Pengaturan Sistem"
            className="glass-panel rounded-2xl p-3 sm:p-4 space-y-2.5"
          >
            <div
              ref={settingsCatPill.containerRef}
              role="tablist"
              aria-label="Pilih kategori pengaturan"
              className="relative flex items-center gap-1.5 p-1 glass-inset rounded-xl overflow-x-auto no-native-scrollbar"
            >
              <SlidingPillBackdrop pillStyle={settingsCatPill.pillStyle} roundedClass="rounded-lg" />
              {systemCategories.map((cat) => {
                const CatIcon = cat.icon;
                const isSelected = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    ref={settingsCatPill.setItemRef(cat.id)}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`relative z-10 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-[0.96] inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      isSelected
                        ? `${settingsCatPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                        : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <CatIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {activeCategoryMeta && (
              <p className="px-1 text-xs text-slate-600 dark:text-slate-400">
                <span className="font-semibold text-black dark:text-white">
                  {activeCategoryMeta.label}
                </span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{activeCategoryMeta.description}</span>
              </p>
            )}
          </nav>

          <div key={activeCategory} className={`${categorySlideClass} space-y-6`}>
          {/* KATEGORI 1: AKUN & AKSES */}
          {hasAccountPanel && (activeCategory === 'akun' || activeCategory === 'semua') && (
            <div className="space-y-5">
              {activeCategory === 'semua' && (
                <div className="px-1 flex items-center justify-between border-b border-slate-200 dark:border-[#4B6073] pb-2">
                  <h3 className="font-display font-semibold text-sm text-black dark:text-white">
                    01. Akun &amp; Akses Sekolah
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Kredensial &amp; otorisasi pengguna
                  </span>
                </div>
              )}

              {currentAccount && onAccountUpdated && (
                <AccountCredentialsSection
                  currentAccount={currentAccount}
                  profilSekolahList={profilSekolahList}
                  onAccountUpdated={onAccountUpdated}
                  onLogActivity={onLogAccountActivity}
                  onNotify={onNotify}
                />
              )}

              {supabaseConfigured && isCloudAdmin && (
                <CloudSchoolAccessSection
                  currentAdminEmail={cloudUserEmail}
                  schemaMissing={cloudSchemaMissing}
                  onPublishKepegawaianToCloud={onPublishKepegawaianToCloud}
                  onPreviewSchool={onPreviewSchool}
                  onNotify={onNotify}
                />
              )}
            </div>
          )}

          {/* KATEGORI 2: TAMPILAN & IDENTITAS */}
          {(activeCategory === 'tampilan' || activeCategory === 'semua') && (
            <div className="space-y-5">
              {activeCategory === 'semua' && (
                <div className="px-1 flex items-center justify-between border-b border-slate-200 dark:border-[#4B6073] pb-2">
                  <h3 className="font-display font-semibold text-sm text-black dark:text-white">
                    {hasAccountPanel ? '02.' : '01.'} Tampilan, Identitas &amp; Aplikasi
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Tema, jam, logo, dan latar belakang
                  </span>
                </div>
              )}

              {/* Sub-panel A & B: Grid 2 Kolom di Desktop */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
              {/* Sub-panel A: Preferensi Antarmuka & Aplikasi */}
              <div className="glass-panel rounded-2xl divide-y divide-slate-200 dark:divide-[#4B6073] transition-colors">
                <div className="p-4 sm:px-6 sm:py-4">
                  <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                    <span>Preferensi Antarmuka &amp; Aplikasi</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Sesuaikan mode warna layar, format penunjuk waktu, dan status pemasangan aplikasi offline
                  </p>
                </div>

                {/* Tampilan Aplikasi (Tema) */}
                <section
                  aria-label="Pengaturan Tema Tampilan"
                  className="p-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-black dark:text-white">
                      Mode Warna Tampilan
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {theme === 'dark'
                        ? 'Mode gelap Obsidian & Ember sedang aktif.'
                        : 'Mode terang sedang aktif dengan kontras tinggi dan bersih.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 self-start sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => onThemeChange('light')}
                      className={`inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        theme === 'light'
                          ? 'text-black dark:text-white font-semibold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Terang</span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={theme === 'dark'}
                      aria-label={
                        theme === 'dark'
                          ? 'Geser untuk mengaktifkan Mode Terang'
                          : 'Geser untuk mengaktifkan Mode Gelap'
                      }
                      onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
                      className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0E1318] border-2 ${
                        theme === 'dark'
                          ? 'bg-[#4BE3F2] border-[#9FF3FC] shadow-[0_2px_0_#040608]'
                          : 'bg-[#4CE0EE] border-[#111418] shadow-[0_2px_0_#111418]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-flex h-6 w-6 transform items-center justify-center rounded-full bg-white border-2 border-[#111418] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                          theme === 'dark' ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      >
                        {theme === 'dark' ? (
                          <Moon className="w-3 h-3 text-[#111418]" />
                        ) : (
                          <Sun className="w-3 h-3 text-amber-500" />
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onThemeChange('dark')}
                      className={`inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        theme === 'dark'
                          ? 'text-[#0A7B8A] dark:text-[#4BE3F2] font-semibold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gelap</span>
                    </button>
                  </div>
                </section>

                {/* Format Jam (12 Jam AM/PM atau 24 Jam) */}
                <section
                  aria-label="Format Jam Realtime"
                  className="p-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                      <span>Format Jam Realtime</span>
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Pilih tampilan penunjuk waktu di bilah atas antara format 24 Jam atau 12 Jam (AM/PM)
                    </p>
                  </div>

                  <div
                    ref={clockPill.containerRef}
                    className="relative inline-flex items-center p-1 glass-inset rounded-xl shrink-0 self-start sm:self-center"
                  >
                    <SlidingPillBackdrop pillStyle={clockPill.pillStyle} roundedClass="rounded-lg" />
                    <button
                      ref={clockPill.setItemRef('24h')}
                      type="button"
                      onClick={() => handleClockChange('24h')}
                      className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-200 active:scale-[0.96] whitespace-nowrap shrink-0 ${
                        clockFormat === '24h'
                          ? `${clockPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      24 Jam
                    </button>
                    <button
                      ref={clockPill.setItemRef('12h')}
                      type="button"
                      onClick={() => handleClockChange('12h')}
                      className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-200 active:scale-[0.96] whitespace-nowrap shrink-0 ${
                        clockFormat === '12h'
                          ? `${clockPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      12 Jam (AM/PM)
                    </button>
                  </div>
                </section>

                {/* Transparansi Kartu & Tampilan WebApp */}
                <section
                  aria-label="Transparansi Kartu dan Tampilan WebApp"
                  className="p-4 sm:px-6 sm:py-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-black dark:text-white inline-flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                        <span>Transparansi Tampilan WebApp</span>
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Atur kejernihan dan efek kaca buram untuk semua kartu, bilah menu, modal, dan input di seluruh aplikasi.
                      </p>
                    </div>

                    {(surfaceOpacity !== DEFAULT_SURFACE_OPACITY || surfaceBlur !== DEFAULT_SURFACE_BLUR) && (
                      <button
                        type="button"
                        onClick={handleResetSurface}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-secondary text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 self-start sm:self-center"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset Standar</span>
                      </button>
                    )}
                  </div>

                  <div
                    ref={surfacePresetPill.containerRef}
                    className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
                  >
                    <SlidingPillBackdrop pillStyle={surfacePresetPill.pillStyle} roundedClass="rounded-lg" />
                    {SURFACE_PRESETS.map((preset) => {
                      const isPresetActive = activePresetLabel === preset.label;
                      return (
                        <button
                          key={preset.label}
                          ref={surfacePresetPill.setItemRef(preset.label)}
                          type="button"
                          onClick={() => applySurfacePreset(preset.opacity, preset.blur, preset.label)}
                          className={`relative z-10 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-[0.96] whitespace-nowrap shrink-0 ${
                            isPresetActive
                              ? `${surfacePresetPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                              : 'text-slate-700 dark:text-slate-200 hover:text-black dark:hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="glass-inset rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor="surface-opacity-slider"
                          className="font-semibold text-slate-800 dark:text-slate-200"
                        >
                          Kepadatan Kartu (Opasitas)
                        </label>
                        <span className="font-mono font-bold tabular-nums text-[#075A66] dark:text-[#4BE3F2]">
                          {surfaceOpacity}%
                        </span>
                      </div>
                      <input
                        id="surface-opacity-slider"
                        type="range"
                        min={15}
                        max={100}
                        step={1}
                        value={surfaceOpacity}
                        onChange={(e) => handleSurfaceOpacityChange(Number(e.target.value))}
                        className="w-full accent-[#0A7B8A] dark:accent-[#4BE3F2] cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Sangat Transparan</span>
                        <span>Penuh (Solid)</span>
                      </div>
                    </div>

                    <div className="glass-inset rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label
                          htmlFor="surface-blur-slider"
                          className="font-semibold text-slate-800 dark:text-slate-200"
                        >
                          Efek Buram Kaca (Blur)
                        </label>
                        <span className="font-mono font-bold tabular-nums text-[#075A66] dark:text-[#4BE3F2]">
                          {surfaceOpacity >= 99 ? '0 px (Solid)' : `${surfaceBlur} px`}
                        </span>
                      </div>
                      <input
                        id="surface-blur-slider"
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        disabled={surfaceOpacity >= 99}
                        value={surfaceOpacity >= 99 ? 0 : surfaceBlur}
                        onChange={(e) => handleSurfaceBlurChange(Number(e.target.value))}
                        className="w-full accent-[#0A7B8A] dark:accent-[#4BE3F2] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      />
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Bening Tajam</span>
                        <span>Kabut Lembut</span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Status WebApp & Pemasangan */}
                <section
                  aria-label="Aplikasi WebApp dan Mode Offline"
                  className="p-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-black dark:text-white">
                      Aplikasi WebApp &amp; Mode Offline
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {appStatusLabel}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className={isOnline ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                        {isOnline ? 'Terhubung ke jaringan' : 'Mode offline'}
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 self-start sm:self-center">
                    <PWAInstallButton />
                  </div>
                </section>
              </div>

              {/* Sub-panel B: Identitas Instansi & Logo */}
              <div className="glass-panel rounded-2xl divide-y divide-slate-200 dark:divide-[#4B6073] transition-colors">
                <div className="p-4 sm:px-6 sm:py-4">
                  <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                    <span>Identitas Instansi &amp; Logo</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Ubah nama instansi serta ikon atau logo yang tampil di Headbar dan layar masuk
                  </p>
                </div>

                {/* Rubah Nama di Headbar & Login */}
                <section aria-label="Ubah Nama Aplikasi" className="p-4 sm:px-6 sm:py-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                        <Edit3 className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                        <span>Nama Headbar &amp; Halaman Utama</span>
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Sesuaikan nama instansi atau judul sistem yang tampil di bilah atas (Headbar) dan layar utama
                      </p>
                    </div>
                  </div>

          <form onSubmit={handleSaveTitle} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              required
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Contoh: SiMa Selaawi"
              className="flex-1 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold shrink-0 shadow-sm"
            >
              Simpan Nama
            </button>
          </form>
        </section>

        {/* Ganti Icon di Headbar & Layar Utama (Dukungan Upload Foto JPG/JPEG/PNG) */}
        <section aria-label="Ganti Icon Aplikasi" className="p-4 sm:px-6 sm:py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
                <Image className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Icon Headbar &amp; Layar Utama</span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Pilih simbol ikon resmi atau upload foto/logo dari penyimpanan internal (format JPG, JPEG, PNG)
              </p>
            </div>

            {/* Hidden file input */}
            <input
              ref={iconFileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleUploadIconFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => iconFileInputRef.current?.click()}
              className="min-h-[38px] px-3.5 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 self-start sm:self-center shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload Foto (JPG, JPEG, PNG)</span>
            </button>
          </div>

          {/* Jika icon saat ini berupa gambar (logo resmi SiMa Selaawi atau foto kustom upload) */}
          {selectedIcon && (selectedIcon.startsWith('data:image/') || selectedIcon.startsWith('http') || selectedIcon.startsWith('/')) && (
            <div className="p-3.5 rounded-2xl bg-[#0A7B8A]/10 dark:bg-[#143640]/80 border border-[#0A7B8A]/35 dark:border-[#4BE3F2]/45 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={
                    selectedIcon === DEFAULT_APP_ICON
                      ? 'h-11 sm:h-12 aspect-[3/2] flex items-center justify-center shrink-0'
                      : 'w-12 h-12 rounded-xl overflow-hidden bg-transparent border border-[#0A7B8A]/45 dark:border-[#4BE3F2]/55 p-0.5 shadow-xs shrink-0'
                  }
                >
                  {selectedIcon === DEFAULT_APP_ICON ? (
                    <>
                      <img
                        src="/sima-selaawi-logo.png"
                        alt="Logo SiMa Selaawi"
                        className="w-full h-full object-contain dark:hidden"
                      />
                      <img
                        src="/sima-selaawi-logo-dark.png"
                        alt="Logo SiMa Selaawi"
                        className="w-full h-full object-contain hidden dark:block"
                      />
                    </>
                  ) : (
                    <img
                      src={selectedIcon}
                      alt="Foto Kustom Terpilih"
                      className="w-full h-full object-contain rounded-lg"
                    />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <p className="text-xs sm:text-sm font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                      {selectedIcon === DEFAULT_APP_ICON
                        ? 'Logo Resmi SiMa Selaawi Aktif'
                        : 'Foto Kustom Aktif'}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {selectedIcon === DEFAULT_APP_ICON
                      ? 'Logo resmi digunakan pada Headbar, Layar Login, dan ikon aplikasi terpasang (Windows/Android)'
                      : 'Foto dari penyimpanan lokal sedang diterapkan pada Headbar dan Layar Login'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => iconFileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold glass-btn-secondary text-black dark:text-white"
                >
                  Ganti Foto
                </button>
                {selectedIcon !== DEFAULT_APP_ICON && (
                  <button
                    type="button"
                    onClick={() => handleIconChange(DEFAULT_APP_ICON)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 transition-colors"
                    title="Kembalikan ke logo SiMa Selaawi"
                    aria-label="Kembalikan ke logo SiMa Selaawi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              Atau pilih ikon bawaan:
            </p>
            <div
              ref={iconPill.containerRef}
              className="relative grid grid-cols-2 sm:grid-cols-4 gap-2.5"
            >
              <SlidingPillBackdrop pillStyle={iconPill.pillStyle} roundedClass="rounded-xl" />
              <button
                ref={iconPill.setItemRef(DEFAULT_APP_ICON)}
                type="button"
                onClick={() => handleIconChange(DEFAULT_APP_ICON)}
                className={`relative z-10 p-3 rounded-xl border text-left transition-all duration-200 active:scale-[0.96] flex flex-col items-center justify-center gap-2 ${
                  selectedIcon === DEFAULT_APP_ICON
                    ? `${iconPill.pillStyle.visible ? 'border-transparent bg-transparent' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                    : 'glass-btn-secondary text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="h-7 sm:h-8 aspect-[3/2] flex items-center justify-center overflow-hidden">
                  <img
                    src="/sima-selaawi-logo.png"
                    alt="Logo SiMa Selaawi"
                    className="w-full h-full object-contain dark:hidden"
                  />
                  <img
                    src="/sima-selaawi-logo-dark.png"
                    alt="Logo SiMa Selaawi"
                    className="w-full h-full object-contain hidden dark:block"
                  />
                </span>
                <span className="text-[11px] text-center truncate w-full">
                  SiMa Selaawi
                </span>
              </button>
              {ICON_OPTIONS.map((opt) => {
                const isSelected = selectedIcon === opt.id;
                return (
                  <button
                    key={opt.id}
                    ref={iconPill.setItemRef(opt.id)}
                    type="button"
                    onClick={() => handleIconChange(opt.id)}
                    className={`relative z-10 p-3 rounded-xl border text-left transition-all duration-200 active:scale-[0.96] flex flex-col items-center justify-center gap-2 ${
                      isSelected
                        ? `${iconPill.pillStyle.visible ? 'border-transparent bg-transparent' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                        : 'glass-btn-secondary text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#111418] text-[#4CE0EE] dark:bg-[#0B0F13] dark:text-[#4BE3F2]'
                          : 'glass-inset'
                      }`}
                    >
                      {opt.id === 'graduation' ? (
                        <GraduationCap className="w-4 h-4" />
                      ) : opt.id === 'award' ? (
                        <Award className="w-4 h-4" />
                      ) : opt.id === 'shield' ? (
                        <Shield className="w-4 h-4" />
                      ) : opt.id === 'book' ? (
                        <BookOpen className="w-4 h-4" />
                      ) : opt.id === 'landmark' ? (
                        <Landmark className="w-4 h-4" />
                      ) : (
                        <Building2 className="w-4 h-4" />
                      )}
                    </span>
                    <span className="text-[11px] text-center truncate w-full">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
              </div>
              </div>

              {/* Sub-panel C: Studio Background Halaman & Layar Login */}
              <section
                aria-label="Background Halaman dan Layar Login"
                className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-5 space-y-5 transition-colors"
              >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                <Wallpaper className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Background Halaman &amp; Layar Login</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Unggah foto latar belakang (JPG, JPEG, PNG), lalu atur posisi, zoom, penyesuaian, dan transparansinya
              </p>
            </div>

            {/* Pemilih Target Background */}
            <div
              ref={bgTargetPill.containerRef}
              className="relative inline-flex items-center p-1 glass-inset rounded-xl shrink-0 self-start sm:self-center"
            >
              <SlidingPillBackdrop pillStyle={bgTargetPill.pillStyle} roundedClass="rounded-lg" />
              <button
                ref={bgTargetPill.setItemRef('page')}
                type="button"
                onClick={() => setBgTarget('page')}
                className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-200 active:scale-[0.96] ${
                  bgTarget === 'page'
                    ? `${bgTargetPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                Background Halaman
              </button>
              <button
                ref={bgTargetPill.setItemRef('login')}
                type="button"
                onClick={() => setBgTarget('login')}
                className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-200 active:scale-[0.96] ${
                  bgTarget === 'login'
                    ? `${bgTargetPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                Background Layar Login
              </button>
            </div>
          </div>

          <input
            ref={bgFileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={handleUploadBgFile}
            className="hidden"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Kolom Pratinjau Interaktif (Drag to Pan) */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                  <span>
                    Pratinjau {bgTarget === 'page' ? 'Halaman Utama' : 'Layar Login'}
                    {activeBg.imageDataUrl ? ' (Klik & geser foto untuk memposisikan)' : ''}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => setShowSampleOverlay((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold glass-btn-secondary text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  <span>{showSampleOverlay ? 'Sembunyikan Kartu' : 'Tampilkan Kartu'}</span>
                </button>
              </div>

              <div
                ref={bgPreviewBoxRef}
                onPointerDown={handleBgPointerDown}
                onPointerMove={handleBgPointerMove}
                onPointerUp={handleBgPointerUp}
                onPointerCancel={handleBgPointerUp}
                className={`relative aspect-video w-full rounded-2xl overflow-hidden border border-slate-300 dark:border-[#566E83] shadow-inner select-none touch-none ${
                  isLoginPreviewDark ? 'bg-[#0E1216]' : 'bg-[#ECEDEF]'
                } ${
                  activeBg.imageDataUrl
                    ? isDraggingBg
                      ? 'cursor-grabbing'
                      : 'cursor-grab'
                    : 'cursor-default'
                }`}
              >
                {/* Aura lembut dasar */}
                <div
                  className={`pointer-events-none absolute -top-12 -left-10 w-48 h-48 rounded-full blur-2xl ${
                    isLoginPreviewDark ? 'bg-[#0E95A7]/20' : 'bg-[#5BE6F4]/40'
                  }`}
                />
                <div
                  className={`pointer-events-none absolute -bottom-12 -right-10 w-48 h-48 rounded-full blur-2xl ${
                    isLoginPreviewDark ? 'bg-[#6366F1]/15' : 'bg-[#C7D2FE]/40'
                  }`}
                />

                {activeBg.imageDataUrl ? (
                  <img
                    src={activeBg.imageDataUrl}
                    alt={`Pratinjau background ${bgTarget === 'page' ? 'halaman' : 'layar login'}`}
                    draggable={false}
                    className={`pointer-events-none absolute inset-0 w-full h-full ${
                      activeBg.fitMode === 'contain' ? 'object-contain' : 'object-cover'
                    } ${
                      bgTarget === 'login' && activeBg.imageDataUrl === DEFAULT_LOGIN_BACKGROUND_URL
                        ? 'object-[50%_70%]'
                        : 'object-center'
                    }`}
                    style={{
                      opacity: activeBg.opacity / 100,
                      transform: `translate(${activeBg.offsetX}%, ${activeBg.offsetY}%) scale(${activeBg.zoom / 100})`,
                      transformOrigin: 'center center',
                    }}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-11 h-11 rounded-2xl glass-inset flex items-center justify-center mb-2.5 text-[#0A7B8A] dark:text-[#4BE3F2]">
                      <Wallpaper className="w-5 h-5" />
                    </div>
                    <p
                      className={`text-xs sm:text-sm font-semibold ${
                        isLoginPreviewDark ? 'text-white' : 'text-[#101418]'
                      }`}
                    >
                      Menggunakan Latar Bawaan Obsidian &amp; Ember
                    </p>
                    <p
                      className={`text-[11px] mt-1 max-w-xs ${
                        isLoginPreviewDark ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      Klik tombol Upload Foto untuk mengganti dengan gambar JPG, JPEG, atau PNG
                    </p>
                  </div>
                )}

                {/* Simulasi Kartu di atas Background */}
                {showSampleOverlay && activeBg.imageDataUrl && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                    {bgTarget === 'login' ? (
                      <div className="w-44 rounded-2xl bg-[#12181D]/62 backdrop-blur-xl border border-white/15 p-3 shadow-lg text-center space-y-2">
                        <div className="w-7 h-7 rounded-lg bg-[#0A7B8A] mx-auto" />
                        <div className="h-2 w-24 rounded-full bg-white/80 mx-auto" />
                        <div className="h-5 rounded-lg bg-white/10 border border-white/10" />
                        <div className="h-5 rounded-lg bg-[#0A7B8A]/90" />
                      </div>
                    ) : (
                      <div className="w-64 rounded-2xl glass-panel p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="h-2.5 w-24 rounded-full bg-[#0A7B8A]/80 dark:bg-[#4BE3F2]/85" />
                          <div className="h-2.5 w-10 rounded-full bg-slate-400/50" />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <div className="h-8 rounded-lg bg-[#0A7B8A]/15 border border-[#0A7B8A]/30" />
                          <div className="h-8 rounded-lg bg-[#F2B880]/15 border border-[#F2B880]/30" />
                          <div className="h-8 rounded-lg bg-[#43E2F2]/15 border border-[#43E2F2]/30" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Badge Status Ringkas */}
                {activeBg.imageDataUrl && (
                  <div className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-sm text-[10px] font-medium text-white flex items-center gap-2">
                    <span>Zoom {activeBg.zoom}%</span>
                    <span>·</span>
                    <span>Transparansi {activeBg.opacity}%</span>
                    <span>·</span>
                    <span>
                      Posisi ({activeBg.offsetX}%, {activeBg.offsetY}%)
                    </span>
                  </div>
                )}
              </div>

              {/* Tombol Upload & Hapus */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isUploadingBg}
                  onClick={() => bgFileInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-xs disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isUploadingBg
                      ? 'Memproses Foto...'
                      : activeBg.imageDataUrl
                        ? 'Ganti Foto (JPG, JPEG, PNG)'
                        : 'Upload Foto (JPG, JPEG, PNG)'}
                  </span>
                </button>

                {activeBg.imageDataUrl &&
                  !(
                    bgTarget === 'login' &&
                    activeBg.imageDataUrl === DEFAULT_LOGIN_BACKGROUND_URL &&
                    activeBg.opacity === 40 &&
                    activeBg.zoom === 100 &&
                    activeBg.offsetX === 0 &&
                    activeBg.offsetY === 0 &&
                    activeBg.fitMode === 'cover'
                  ) && (
                    <button
                      type="button"
                      onClick={handleResetBgDefault}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {bgTarget === 'login'
                          ? 'Kembalikan ke Foto Bawaan'
                          : 'Hapus & Pakai Default Obsidian'}
                      </span>
                    </button>
                  )}
              </div>
            </div>

            {/* Kolom Kontrol Penyesuaian, Zoom, Posisi & Transparansi */}
            <div className="lg:col-span-5 glass-inset rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                  <span>Penyesuaian Foto</span>
                </span>
                {activeBg.imageDataUrl && (
                  <button
                    type="button"
                    onClick={handleResetBgPosition}
                    className="text-[11px] font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Pusatkan</span>
                  </button>
                )}
              </div>

              {/* Mode Menyesuaikan (Cover / Contain) */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Mode Penyesuaian Layar
                </label>
                <div ref={bgFitPill.containerRef} className="relative grid grid-cols-2 gap-2">
                  <SlidingPillBackdrop
                    pillStyle={bgFitPill.pillStyle}
                    roundedClass="rounded-xl"
                    pillClassName={activeBg.imageDataUrl ? 'glass-tab-active' : 'glass-tab-active opacity-45'}
                  />
                  {(
                    [
                      { id: 'cover', label: 'Penuhi Layar', icon: Maximize2 },
                      { id: 'contain', label: 'Sesuaikan Utuh', icon: Minimize2 },
                    ] as const
                  ).map(({ id, label, icon: ModeIcon }) => {
                    const selected = activeBg.fitMode === id;
                    return (
                      <button
                        key={id}
                        ref={bgFitPill.setItemRef(id)}
                        type="button"
                        disabled={!activeBg.imageDataUrl}
                        onClick={() => updateActiveBgLayer({ fitMode: id as BackgroundFitMode }, true)}
                        className={`relative z-10 px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-[0.96] disabled:opacity-45 ${
                          selected
                            ? `${bgFitPill.pillStyle.visible ? 'border-transparent bg-transparent' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                            : 'glass-btn-secondary text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <ModeIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Zoom (Memperbesar & Mengecilkan Foto) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor="bg-zoom-slider"
                    className="font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Ukuran / Zoom Foto
                  </label>
                  <span className="font-semibold tabular-nums text-[#075A66] dark:text-[#4BE3F2]">
                    {activeBg.zoom}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!activeBg.imageDataUrl || activeBg.zoom <= 50}
                    onClick={() =>
                      updateActiveBgLayer(
                        { zoom: Math.max(50, activeBg.zoom - 10) },
                        true
                      )
                    }
                    className="p-1.5 rounded-lg glass-btn-secondary text-slate-700 dark:text-slate-200 disabled:opacity-40"
                    title="Perkecil foto"
                    aria-label="Perkecil foto"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <input
                    id="bg-zoom-slider"
                    type="range"
                    min={50}
                    max={250}
                    step={1}
                    disabled={!activeBg.imageDataUrl}
                    value={activeBg.zoom}
                    onChange={(e) =>
                      updateActiveBgLayer({ zoom: Number(e.target.value) }, false)
                    }
                    className="flex-1 accent-[#0A7B8A] cursor-pointer disabled:opacity-45"
                  />
                  <button
                    type="button"
                    disabled={!activeBg.imageDataUrl || activeBg.zoom >= 250}
                    onClick={() =>
                      updateActiveBgLayer(
                        { zoom: Math.min(250, activeBg.zoom + 10) },
                        true
                      )
                    }
                    className="p-1.5 rounded-lg glass-btn-secondary text-slate-700 dark:text-slate-200 disabled:opacity-40"
                    title="Perbesar foto"
                    aria-label="Perbesar foto"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Transparansi Foto */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor="bg-opacity-slider"
                    className="font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Transparansi Foto
                  </label>
                  <span className="font-semibold tabular-nums text-[#075A66] dark:text-[#4BE3F2]">
                    {activeBg.opacity}%
                  </span>
                </div>
                <input
                  id="bg-opacity-slider"
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  disabled={!activeBg.imageDataUrl}
                  value={activeBg.opacity}
                  onChange={(e) =>
                    updateActiveBgLayer({ opacity: Number(e.target.value) }, false)
                  }
                  className="w-full accent-[#0A7B8A] cursor-pointer disabled:opacity-45"
                />
              </div>

              {/* Geser Posisi Horizontal & Vertikal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 pt-1 border-t border-slate-200 dark:border-[#4B6073]">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="bg-offset-x"
                      className="font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Geser Kiri / Kanan
                    </label>
                    <span className="font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {activeBg.offsetX > 0 ? `+${activeBg.offsetX}%` : `${activeBg.offsetX}%`}
                    </span>
                  </div>
                  <input
                    id="bg-offset-x"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    disabled={!activeBg.imageDataUrl}
                    value={activeBg.offsetX}
                    onChange={(e) =>
                      updateActiveBgLayer({ offsetX: Number(e.target.value) }, false)
                    }
                    className="w-full accent-[#0A7B8A] cursor-pointer disabled:opacity-45"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="bg-offset-y"
                      className="font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Geser Atas / Bawah
                    </label>
                    <span className="font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {activeBg.offsetY > 0 ? `+${activeBg.offsetY}%` : `${activeBg.offsetY}%`}
                    </span>
                  </div>
                  <input
                    id="bg-offset-y"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    disabled={!activeBg.imageDataUrl}
                    value={activeBg.offsetY}
                    onChange={(e) =>
                      updateActiveBgLayer({ offsetY: Number(e.target.value) }, false)
                    }
                    className="w-full accent-[#0A7B8A] cursor-pointer disabled:opacity-45"
                  />
                </div>
              </div>

              {/* Tombol Simpan & Terapkan */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
                <button
                  type="button"
                  disabled={!activeBg.imageDataUrl}
                  onClick={handleApplyBgToBoth}
                  className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold glass-btn-secondary text-black dark:text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Terapkan ke Keduanya</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveBgExplicit}
                  className="min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-semibold glass-btn-primary inline-flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Simpan</span>
                </button>
              </div>
            </div>
          </div>
              </section>
            </div>
          )}

          {/* KATEGORI 3: DATABASE & CADANGAN */}
          {hasDatabasePanel && (activeCategory === 'database' || activeCategory === 'semua') && (
            <div className="space-y-5">
              {activeCategory === 'semua' && (
                <div className="px-1 flex items-center justify-between border-b border-slate-200 dark:border-[#4B6073] pb-2">
                  <h3 className="font-display font-semibold text-sm text-black dark:text-white">
                    {hasAccountPanel ? '03.' : '02.'} Database &amp; Cadangan
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Cloud, file harddisk, dan cadangan manual
                  </span>
                </div>
              )}

              <DatabaseStorageSection
                transactionCount={transactionCount}
                schoolCount={schoolCount}
                mediaCount={mediaCount}
                totalRecordCount={totalPersistedRecords}
                boundFileName={boundFileName}
                lastFileSyncAt={lastFileSyncAt}
                lastManualBackupAt={lastManualBackupAt}
                backupReminderInterval={backupReminderInterval}
                onChangeBackupReminderInterval={onChangeBackupReminderInterval}
                storageUsage={storageUsage}
                onBindLocalFile={onBindLocalFile}
                onOpenLocalFile={onOpenLocalFile}
                onSyncNow={onSyncNow}
                onUnbindLocalFile={onUnbindLocalFile}
                onExportBackup={onExportBackup}
                onRestoreBackup={onRestoreBackup}
                supabaseConfigured={supabaseConfigured}
                cloudUserEmail={cloudUserEmail}
                cloudSyncing={cloudSyncing}
                lastCloudSyncAt={lastCloudSyncAt}
                cloudSyncError={cloudSyncError}
                onPushCloudNow={onPushCloudNow}
                onPullCloudNow={onPullCloudNow}
              />
            </div>
          )}

          {/* KATEGORI 4: IMPOR DATA EXCEL */}
          {hasImportPanel && (activeCategory === 'impor' || activeCategory === 'semua') && (
            <div className="space-y-5">
              {activeCategory === 'semua' && (
                <div className="px-1 flex items-center justify-between border-b border-slate-200 dark:border-[#4B6073] pb-2">
                  <h3 className="font-display font-semibold text-sm text-black dark:text-white">
                    {hasAccountPanel && hasDatabasePanel
                      ? '04.'
                      : hasAccountPanel || hasDatabasePanel
                        ? '03.'
                        : '02.'}{' '}
                    Impor Data Format Excel
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Impor massal terhubung ke menu
                  </span>
                </div>
              )}

              <ExcelImportSection
                assignedSchool={assignedSchool}
                counts={excelCounts}
                onImportComplete={onImportExcelComplete}
                onNavigateToTarget={onNavigateAfterImport}
                onNotify={onNotify}
              />
            </div>
          )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
