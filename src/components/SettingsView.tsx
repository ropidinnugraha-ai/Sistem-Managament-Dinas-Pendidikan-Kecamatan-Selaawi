import { CheckCircle2, Moon, Smartphone, Sun, Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { ThemeMode } from '../types/finance';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from '../utils/excelImport';
import { DatabaseStorageSection } from './DatabaseStorageSection';
import { ExcelImportSection } from './ExcelImportSection';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  theme: ThemeMode;
  schoolCount: number;
  mediaCount: number;
  onThemeChange: (theme: ThemeMode) => void;
  transactionCount: number;
  boundFileName: string | null;
  lastFileSyncAt: string | null;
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
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function SettingsView({
  theme,
  schoolCount,
  mediaCount,
  onThemeChange,
  transactionCount,
  boundFileName,
  lastFileSyncAt,
  onBindLocalFile,
  onSyncNow,
  onUnbindLocalFile,
  onExportBackup,
  onRestoreBackup,
  excelCounts,
  onImportExcelComplete,
  onNavigateAfterImport,
  onNotify,
}: SettingsViewProps) {
  const { isInstalled } = usePWAInstall();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [swReady, setSwReady] = useState(false);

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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Tampilan Aplikasi */}
      <section
        aria-label="Pengaturan Tema Tampilan"
        className="lg:col-span-12 glass-panel rounded-2xl p-6 transition-colors"
      >
        <div className="mb-5">
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Tampilan Aplikasi
          </h2>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1">
            Pilih mode warna layar sesuai kenyamanan Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => onThemeChange('light')}
            className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              theme === 'light'
                ? 'border-blue-500/70 bg-blue-500/12 dark:bg-blue-500/20 ring-1 ring-blue-500/60 backdrop-blur-md'
                : 'glass-inset hover:bg-white/65 dark:hover:bg-white/10'
            }`}
          >
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                theme === 'light'
                  ? 'glass-btn-primary text-white'
                  : 'glass-inset text-slate-700 dark:text-slate-200'
              }`}
            >
              <Sun className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold text-sm text-black dark:text-white">
                  Mode Terang
                </span>
                {theme === 'light' && (
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                    Aktif
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                Latar putih dengan teks hitam.
              </p>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => onThemeChange('dark')}
            className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              theme === 'dark'
                ? 'border-blue-400/70 bg-blue-500/18 ring-1 ring-blue-400/60 backdrop-blur-md'
                : 'glass-inset hover:bg-white/65 dark:hover:bg-white/10'
            }`}
          >
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                theme === 'dark'
                  ? 'glass-btn-primary text-white'
                  : 'glass-inset text-slate-700 dark:text-slate-200'
              }`}
            >
              <Moon className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold text-sm text-black dark:text-white">
                  Mode Gelap
                </span>
                {theme === 'dark' && (
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Aktif
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                Latar gelap dengan teks putih.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Status WebApp & Pemasangan (PWA) */}
      <section
        aria-label="Aplikasi WebApp dan Mode Offline"
        className="lg:col-span-12 glass-panel rounded-2xl p-6 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-xl glass-btn-primary text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
                Aplikasi WebApp &amp; Dukungan Offline
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                Pasang aplikasi ke layar utama ponsel atau desktop agar berjalan mandiri tanpa bilah browser.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-3 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      isInstalled || swReady
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {isInstalled
                      ? 'Berjalan sebagai WebApp Terpasang'
                      : swReady
                        ? 'Service Worker Offline Aktif'
                        : 'Siap Dipasang sebagai WebApp'}
                  </span>
                </span>
                <span className="text-slate-400">·</span>
                <span className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  {isOnline ? (
                    <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <span>{isOnline ? 'Terhubung ke Jaringan' : 'Mode Offline'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </section>

      <ExcelImportSection
        counts={excelCounts}
        onImportComplete={onImportExcelComplete}
        onNavigateToTarget={onNavigateAfterImport}
        onNotify={onNotify}
      />

      <DatabaseStorageSection
        transactionCount={transactionCount}
        schoolCount={schoolCount}
        mediaCount={mediaCount}
        boundFileName={boundFileName}
        lastFileSyncAt={lastFileSyncAt}
        onBindLocalFile={onBindLocalFile}
        onSyncNow={onSyncNow}
        onUnbindLocalFile={onUnbindLocalFile}
        onExportBackup={onExportBackup}
        onRestoreBackup={onRestoreBackup}
      />
    </div>
  );
}
