import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FolderSync,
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
      className="glass-panel rounded-2xl divide-y divide-black/[0.06] dark:divide-white/10 transition-colors"
    >
      {/* Header */}
      <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
          Penyimpanan &amp; Cadangan
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          {transactionCount} transaksi
          <span className="mx-1.5" aria-hidden="true">·</span>
          {schoolCount} sekolah
          <span className="mx-1.5" aria-hidden="true">·</span>
          {mediaCount} media
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-medium">Offline aktif</span>
        </p>
      </div>

      {/* Baris 1: Sinkron File Lokal */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-black dark:text-white">
            Sinkronisasi File Perangkat
          </p>
          {boundFileName ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <CheckCircle2
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span className="font-medium text-black dark:text-white">{boundFileName}</span>
              {lastFileSyncAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(lastFileSyncAt).toLocaleString('id-ID')}</span>
                </>
              )}
            </p>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {directFileSupported
                ? 'Simpan salinan database otomatis ke file di penyimpanan laptop Anda.'
                : 'Tersedia saat dibuka langsung di Chrome / Edge desktop. Gunakan ekspor JSON di bawah untuk cadangan manual.'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
          {boundFileName ? (
            <>
              <button
                type="button"
                onClick={() => {
                  void handleSyncClick();
                }}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyAction === 'sync' ? 'Menyimpan...' : 'Sinkronkan'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void onUnbindLocalFile();
                }}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-rose-700 dark:text-rose-400 text-xs font-medium rounded-xl transition-all disabled:opacity-60"
              >
                <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lepas</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                void handleBindClick();
              }}
              disabled={!directFileSupported || busyAction !== null}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-45"
            >
              <FolderSync className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>{busyAction === 'bind' ? 'Memilih...' : 'Tautkan File'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Baris 2: Cadangkan & Pulihkan Manual */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-black dark:text-white">
            Cadangan Manual (.json)
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Ekspor seluruh data ke file cadangan atau pulihkan dari file sebelumnya
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all"
          >
            <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Ekspor</span>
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
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{busyAction === 'restore' ? 'Memulihkan...' : 'Pulihkan'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
