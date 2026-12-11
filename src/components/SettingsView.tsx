import {
  Award,
  BookOpen,
  Building2,
  Check,
  Clock,
  Copy,
  Edit3,
  Eye,
  GraduationCap,
  Image,
  KeyRound,
  Landmark,
  Mail,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Phone,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Sun,
  Trash2,
  Upload,
  User,
  Wallpaper,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { SettingsTab, ThemeMode } from '../types/finance';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from '../utils/excelImport';
import { loadAuthConfig, processImageFile, saveAuthConfig } from '../utils/authStorage';
import {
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
  loadClockFormat,
  loadCustomIcon,
  loadCustomTitle,
  saveClockFormat,
  saveCustomIcon,
  saveCustomTitle,
} from '../utils/storage';
import type {
  BackupReminderIntervalDays,
  LocalStorageUsageStats,
} from '../utils/backupReminder';
import type { GuideTargetRoute } from '../utils/userGuideRegistry';
import { DatabaseStorageSection } from './DatabaseStorageSection';
import { ExcelImportSection } from './ExcelImportSection';
import { SETTINGS_SUBMENUS } from './navItems';
import { PWAInstallButton } from './PWAInstallButton';
import { SettingsGuidePanel } from './SettingsGuidePanel';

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
  onSyncNow: () => Promise<void>;
  onUnbindLocalFile: () => Promise<void>;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => Promise<void>;
  excelCounts: {
    daftar1Siswa: number;
    daftar1Guru: number;
    daftar1Tendik: number;
    profilSekolah: number;
    profilGuru: number;
    profilTendik: number;
  };
  onImportExcelComplete: (
    result: ExcelImportResult,
    mode: ExcelImportMode
  ) => { added: number; updated: number; total: number };
  onNavigateAfterImport: (target: ExcelImportTarget) => void;
  activeTab?: SettingsTab;
  onTabChange?: (tab: SettingsTab) => void;
  onNavigateGuideRoute?: (route: GuideTargetRoute) => void;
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
  onSyncNow,
  onUnbindLocalFile,
  onExportBackup,
  onRestoreBackup,
  excelCounts,
  onImportExcelComplete,
  onNavigateAfterImport,
  activeTab = 'pengaturan-umum',
  onTabChange,
  onNavigateGuideRoute,
  onNotify,
}: SettingsViewProps) {
  const [internalTab, setInternalTab] = useState<SettingsTab>('pengaturan-umum');
  const currentTab = onTabChange ? activeTab : internalTab;
  const handleSelectTab = (tab: SettingsTab) => {
    if (onTabChange) {
      onTabChange(tab);
    } else {
      setInternalTab(tab);
    }
  };

  const { isInstalled } = usePWAInstall();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [swReady, setSwReady] = useState(false);

  const [titleInput, setTitleInput] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [selectedIcon, setSelectedIcon] = useState(() => loadCustomIcon());
  const iconFileInputRef = useRef<HTMLInputElement | null>(null);

  // --- Auth & Credentials Settings State ---
  const [authConfig, setAuthConfig] = useState(() => loadAuthConfig());
  const [newUsername, setNewUsername] = useState(authConfig.username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [hpInput, setHpInput] = useState(authConfig.hp);
  const [emailInput, setEmailInput] = useState(authConfig.email);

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

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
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

  const handleUpdateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) {
      onNotify('Username tidak boleh kosong.', 'error');
      return;
    }

    let updatedPass = authConfig.passwordHash;
    if (newPassword.trim()) {
      if (currentPassword !== authConfig.passwordHash) {
        onNotify('Password saat ini salah. Masukkan password yang benar untuk mengubah password.', 'error');
        return;
      }
      updatedPass = newPassword.trim();
    }

    const updated = {
      ...authConfig,
      username: newUsername.trim(),
      passwordHash: updatedPass,
      hp: hpInput.trim(),
      email: emailInput.trim(),
    };
    saveAuthConfig(updated);
    setAuthConfig(updated);
    setCurrentPassword('');
    setNewPassword('');
    onNotify('Informasi akun (username, password, nomor HP & email) berhasil diperbarui!', 'success');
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
        `Background ${bgTarget === 'page' ? 'Halaman' : 'Layar Login'} dikembalikan ke tema bawaan Obsidian & Ember.`,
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

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header & Submenu Pengaturan */}
      <header className="px-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight text-black dark:text-white">
            Pengaturan
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {currentTab === 'panduan-bantuan'
              ? 'Buku Panduan penggunaan lengkap, FAQ, dan pembaruan fitur otomatis'
              : 'Preferensi tampilan, akun login, nama headbar, icon, format jam, dan data lokal'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 glass-inset rounded-xl self-start sm:self-center no-print">
          {SETTINGS_SUBMENUS.map((sub) => {
            const SubIcon = sub.icon ?? Settings;
            const isActive = currentTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSelectTab(sub.id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                  isActive
                    ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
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
        <>
          {/* Panel Preferensi Kustomisasi */}
          <div className="glass-panel rounded-2xl divide-y divide-black/[0.06] dark:divide-white/10 transition-colors">
        {/* Akun Login (Username, Password, HP, Email) */}
        <section aria-label="Pengaturan Akun & Login" className="px-6 py-5 space-y-4">
          <div>
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span>Akun Login &amp; Keamanan</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Kelola username, password, serta nomor HP dan email untuk pemulihan akun
            </p>
          </div>

          <form onSubmit={handleUpdateAccount} className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Username Login
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Nomor HP (untuk Reset Password)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={hpInput}
                  onChange={(e) => setHpInput(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Email (untuk Reset Password)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@selaawi.go.id"
                  className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Password Saat Ini (Diperlukan jika ubah password)
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Kosongkan jika tidak mengubah password"
                className="w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Password Baru
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kosongkan jika tetap menggunakan password lama"
                className="w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2 flex justify-end pt-3">
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm"
              >
                Simpan Perubahan Akun
              </button>
            </div>
          </form>
        </section>

        {/* Rubah Nama di Headbar & Login */}
        <section aria-label="Ubah Nama Aplikasi" className="px-6 py-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>Nama Headbar &amp; Halaman Utama</span>
              </h3>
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
              placeholder="Contoh: Sistem Management Dinas Pendidikan Kecamatan Selaawi"
              className="flex-1 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold shrink-0 shadow-sm"
            >
              Simpan Nama
            </button>
          </form>
        </section>

        {/* Ganti Icon di Headbar & Layar Utama (Dukungan Upload Foto JPG/JPEG/PNG) */}
        <section aria-label="Ganti Icon Aplikasi" className="px-6 py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                <Image className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Icon Headbar &amp; Layar Utama</span>
              </h3>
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
              className="min-h-[38px] px-3.5 py-2 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 self-start sm:self-center shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload Foto (JPG, JPEG, PNG)</span>
            </button>
          </div>

          {/* Jika icon saat ini berupa foto kustom hasil upload */}
          {selectedIcon && (selectedIcon.startsWith('data:image/') || selectedIcon.startsWith('http')) && (
            <div className="p-3.5 rounded-2xl bg-[#EA580C]/10 border border-[#EA580C]/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden glass-inset border border-[#EA580C]/45 shadow-xs shrink-0">
                  <img
                    src={selectedIcon}
                    alt="Foto Kustom Terpilih"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <p className="text-xs sm:text-sm font-semibold text-[#C2410C] dark:text-[#FB923C]">
                      Foto Kustom Aktif
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    Foto dari penyimpanan lokal sedang diterapkan pada Headbar dan Layar Login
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
                <button
                  type="button"
                  onClick={() => handleIconChange('building')}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 transition-colors"
                  title="Kembalikan ke ikon bawaan"
                  aria-label="Kembalikan ke ikon bawaan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              Atau pilih ikon bawaan:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {ICON_OPTIONS.map((opt) => {
                const isSelected = selectedIcon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleIconChange(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col items-center justify-center gap-2 ${
                      isSelected
                        ? 'bg-[#EA580C]/15 border-[#EA580C] text-[#C2410C] dark:text-[#FB923C] font-semibold shadow-xs'
                        : 'border-slate-200 dark:border-slate-700/70 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg glass-inset flex items-center justify-center">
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

        {/* Ganti Background Halaman & Layar Login */}
        <section aria-label="Background Halaman dan Layar Login" className="px-6 py-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                <Wallpaper className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>Background Halaman &amp; Layar Login</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Unggah foto latar belakang (JPG, JPEG, PNG), lalu atur posisi, zoom, penyesuaian, dan transparansinya
              </p>
            </div>

            {/* Pemilih Target Background */}
            <div className="inline-flex items-center p-1 glass-inset rounded-xl shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setBgTarget('page')}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                  bgTarget === 'page'
                    ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                Background Halaman
              </button>
              <button
                type="button"
                onClick={() => setBgTarget('login')}
                className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                  bgTarget === 'login'
                    ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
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
                  <Move className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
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
                className={`relative aspect-video w-full rounded-2xl overflow-hidden border border-slate-300 dark:border-[#2A3346] shadow-inner select-none touch-none ${
                  isLoginPreviewDark ? 'bg-[#0B0E14]' : 'bg-[#F3F5F8]'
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
                    isLoginPreviewDark ? 'bg-[#E05A2B]/20' : 'bg-[#FDBA74]/40'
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
                    }`}
                    style={{
                      opacity: activeBg.opacity / 100,
                      transform: `translate(${activeBg.offsetX}%, ${activeBg.offsetY}%) scale(${activeBg.zoom / 100})`,
                      transformOrigin: 'center center',
                    }}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-11 h-11 rounded-2xl glass-inset flex items-center justify-center mb-2.5 text-[#EA580C] dark:text-[#FB923C]">
                      <Wallpaper className="w-5 h-5" />
                    </div>
                    <p
                      className={`text-xs sm:text-sm font-semibold ${
                        isLoginPreviewDark ? 'text-white' : 'text-[#0F172A]'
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
                      <div className="w-44 rounded-2xl bg-[#121721]/90 backdrop-blur-md border border-[#E05A2B]/60 p-3 shadow-lg text-center space-y-2">
                        <div className="w-7 h-7 rounded-lg bg-[#EA580C] mx-auto" />
                        <div className="h-2 w-24 rounded-full bg-white/80 mx-auto" />
                        <div className="h-5 rounded-lg bg-white/10 border border-white/10" />
                        <div className="h-5 rounded-lg bg-[#EA580C]/90" />
                      </div>
                    ) : (
                      <div className="w-64 rounded-2xl bg-white/85 dark:bg-[#141923]/90 backdrop-blur-md border border-slate-300 dark:border-[#2A3346] p-3 shadow-lg space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="h-2.5 w-24 rounded-full bg-[#EA580C]/80 dark:bg-[#FB923C]/85" />
                          <div className="h-2.5 w-10 rounded-full bg-slate-400/50" />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <div className="h-8 rounded-lg bg-[#EA580C]/15 border border-[#EA580C]/30" />
                          <div className="h-8 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30" />
                          <div className="h-8 rounded-lg bg-[#8B5CF6]/15 border border-[#8B5CF6]/30" />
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
                  className="min-h-[38px] px-3.5 py-2 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shadow-xs disabled:opacity-60"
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

                {activeBg.imageDataUrl && (
                  <button
                    type="button"
                    onClick={handleResetBgDefault}
                    className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus &amp; Pakai Default Obsidian</span>
                  </button>
                )}
              </div>
            </div>

            {/* Kolom Kontrol Penyesuaian, Zoom, Posisi & Transparansi */}
            <div className="lg:col-span-5 glass-inset rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <span>Penyesuaian Foto</span>
                </span>
                {activeBg.imageDataUrl && (
                  <button
                    type="button"
                    onClick={handleResetBgPosition}
                    className="text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline inline-flex items-center gap-1"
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
                <div className="grid grid-cols-2 gap-2">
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
                        type="button"
                        disabled={!activeBg.imageDataUrl}
                        onClick={() => updateActiveBgLayer({ fitMode: id as BackgroundFitMode }, true)}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all disabled:opacity-45 ${
                          selected
                            ? 'bg-[#EA580C]/15 border-[#EA580C] text-[#C2410C] dark:text-[#FB923C]'
                            : 'border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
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
                  <span className="font-semibold tabular-nums text-[#C2410C] dark:text-[#FB923C]">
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
                    className="flex-1 accent-[#EA580C] cursor-pointer disabled:opacity-45"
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
                  <span className="font-semibold tabular-nums text-[#C2410C] dark:text-[#FB923C]">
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
                  className="w-full accent-[#EA580C] cursor-pointer disabled:opacity-45"
                />
              </div>

              {/* Geser Posisi Horizontal & Vertikal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 pt-1 border-t border-slate-200 dark:border-white/10">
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
                    className="w-full accent-[#EA580C] cursor-pointer disabled:opacity-45"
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
                    className="w-full accent-[#EA580C] cursor-pointer disabled:opacity-45"
                  />
                </div>
              </div>

              {/* Tombol Simpan & Terapkan */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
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
                  className="min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-semibold glass-btn-primary text-white inline-flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Simpan</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Format Jam (12 Jam AM/PM atau 24 Jam) */}
        <section aria-label="Format Jam Realtime" className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span>Format Jam Realtime</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Pilih tampilan penunjuk waktu di bilah atas antara format 24 Jam atau 12 Jam (AM/PM)
            </p>
          </div>

          <div className="inline-flex items-center p-1 glass-inset rounded-xl shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => handleClockChange('24h')}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                clockFormat === '24h'
                  ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              24 Jam
            </button>
            <button
              type="button"
              onClick={() => handleClockChange('12h')}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors ${
                clockFormat === '12h'
                  ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              12 Jam (AM/PM)
            </button>
          </div>
        </section>

        {/* Tampilan Aplikasi (Tema) */}
        <section
          aria-label="Pengaturan Tema Tampilan"
          className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              Tampilan Aplikasi
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {theme === 'dark'
                ? 'Mode gelap Obsidian & Ember aktif sesuai desain referensi.'
                : 'Mode terang aktif dengan kontras tinggi dan bersih.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center shrink-0">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              className={`inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium transition-colors ${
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
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D1017] ${
                theme === 'dark'
                  ? 'bg-[#EA580C]'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
                  theme === 'dark' ? 'translate-x-6' : 'translate-x-0'
                }`}
              >
                {theme === 'dark' ? (
                  <Moon className="w-3 h-3 text-[#EA580C]" />
                ) : (
                  <Sun className="w-3 h-3 text-amber-500" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium transition-colors ${
                theme === 'dark'
                  ? 'text-[#EA580C] dark:text-[#FB923C] font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gelap</span>
            </button>
          </div>
        </section>

        {/* Status WebApp & Pemasangan */}
        <section
          aria-label="Aplikasi WebApp dan Mode Offline"
          className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              Aplikasi WebApp
            </h3>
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

      {/* Impor Data Excel */}
      <ExcelImportSection
        counts={excelCounts}
        onImportComplete={onImportExcelComplete}
        onNavigateToTarget={onNavigateAfterImport}
        onNotify={onNotify}
      />

      {/* Penyimpanan & Cadangan */}
      <DatabaseStorageSection
        transactionCount={transactionCount}
        schoolCount={schoolCount}
        mediaCount={mediaCount}
        boundFileName={boundFileName}
        lastFileSyncAt={lastFileSyncAt}
        lastManualBackupAt={lastManualBackupAt}
        backupReminderInterval={backupReminderInterval}
        onChangeBackupReminderInterval={onChangeBackupReminderInterval}
        storageUsage={storageUsage}
        onBindLocalFile={onBindLocalFile}
        onSyncNow={onSyncNow}
        onUnbindLocalFile={onUnbindLocalFile}
        onExportBackup={onExportBackup}
        onRestoreBackup={onRestoreBackup}
      />
        </>
      )}
    </div>
  );
}
