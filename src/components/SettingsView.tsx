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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-xl glass-btn-primary text-white flex items-center justify-center shrink-0">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Sun className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
                Tampilan Aplikasi
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                {theme === 'dark'
                  ? 'Mode Gelap aktif — latar gelap dengan teks putih.'
                  : 'Mode Terang aktif — latar putih dengan teks hitam.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center glass-inset px-3.5 py-2 rounded-xl">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                theme === 'light'
                  ? 'text-blue-700 dark:text-blue-300'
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
              className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
                theme === 'dark'
                  ? 'bg-blue-600 shadow-inner'
                  : 'bg-slate-300 dark:bg-slate-600 shadow-inner'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow-md transition-transform duration-200 ease-out ${
                  theme === 'dark' ? 'translate-x-8' : 'translate-x-0'
                }`}
              >
                {theme === 'dark' ? (
                  <Moon className="w-3.5 h-3.5 text-blue-600" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                theme === 'dark'
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gelap</span>
            </button>
          </div>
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
