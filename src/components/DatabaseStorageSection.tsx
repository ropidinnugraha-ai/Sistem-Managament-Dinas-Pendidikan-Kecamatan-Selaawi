import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FolderSync,
  HardDrive,
  RefreshCw,
  Unlink,
  Upload,
} from 'lucide-react';
import { isFileSystemAccessSupported } from '../utils/localDatabase';

interface DatabaseStorageSectionProps {
  transactionCount: number;
  schoolCount: number;
  mediaCount: number;
  boundFileName: string | null;
  lastFileSyncAt: string | null;
  onBindLocalFile: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onUnbindLocalFile: () => Promise<void>;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => Promise<void>;
}

export function DatabaseStorageSection({
  transactionCount,
  schoolCount,
  mediaCount,
  boundFileName,
  lastFileSyncAt,
  onBindLocalFile,
  onSyncNow,
  onUnbindLocalFile,
  onExportBackup,
  onRestoreBackup,
}: DatabaseStorageSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<'bind' | 'sync' | 'restore' | null>(null);
  const directFileSupported = isFileSystemAccessSupported();

  const handleBindClick = async () => {
    setBusyAction('bind');
    try {
      await onBindLocalFile();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncClick = async () => {
    setBusyAction('sync');
    try {
      await onSyncNow();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusyAction('restore');
    try {
      await onRestoreBackup(file);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      aria-label="Database Lokal dan Penyimpanan Laptop"
      className="lg:col-span-12 glass-panel rounded-2xl p-6 transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-white/50 dark:border-white/10">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl glass-btn-primary text-white flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
              Database Lokal &amp; Penyimpanan Laptop
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              {transactionCount} transaksi &bull; {schoolCount} sekolah &bull; {mediaCount} media tersimpan offline di perangkat ini
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-inset rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 self-start sm:self-center">
          <Database className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Database Offline Aktif</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Tautkan File Database di Penyimpanan Internal Laptop */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <FolderSync className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              Simpan Otomatis ke File Laptop
            </h3>
          </div>

          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            Pilih lokasi folder di penyimpanan internal laptop Windows Anda (misalnya Documents atau Drive D) untuk menyimpan salinan database secara otomatis setiap kali ada transaksi baru.
          </p>

          {boundFileName ? (
            <div className="glass-inset rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-black dark:text-white truncate">
                      {boundFileName}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {lastFileSyncAt
                        ? `Terakhir tersinkron: ${new Date(lastFileSyncAt).toLocaleString('id-ID')}`
                        : 'Siap disinkronkan ke file laptop'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleSyncClick();
                  }}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{busyAction === 'sync' ? 'Menyimpan...' : 'Sinkronkan Sekarang'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void onUnbindLocalFile();
                  }}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-rose-700 dark:text-rose-400 text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
                >
                  <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lepas Tautan</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  void handleBindClick();
                }}
                disabled={!directFileSupported || busyAction !== null}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-50"
              >
                <FolderSync className="w-4 h-4" aria-hidden="true" />
                <span>
                  {busyAction === 'bind'
                    ? 'Memilih File...'
                    : 'Pilih / Buat File Database di Laptop'}
                </span>
              </button>

              {!directFileSupported && (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  Fitur tautan file otomatis tersedia saat aplikasi dijalankan langsung di aplikasi desktop Windows (Edge / Chrome). Di mode pratinjau, gunakan tombol Cadangkan &amp; Pulihkan di samping.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Kolom Kanan: Cadangkan & Pulihkan Manual */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              Cadangkan &amp; Pulihkan Database (.json)
            </h3>
          </div>

          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            Unduh salinan lengkap seluruh catatan kas, data sekolah, media, dan kategori ke file lokal di laptop Anda, atau pulihkan kembali dari file cadangan kapan saja tanpa koneksi internet.
          </p>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-sm font-semibold rounded-xl transition-all"
            >
              <Download className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Cadangkan (.json)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                void handleRestoreChange(e);
              }}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busyAction === 'restore'}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-60"
            >
              <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{busyAction === 'restore' ? 'Memulihkan...' : 'Pulihkan (.json)'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
