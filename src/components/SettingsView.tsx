import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/finance';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from '../utils/excelImport';
import { DatabaseStorageSection } from './DatabaseStorageSection';
import { ExcelImportSection } from './ExcelImportSection';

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
