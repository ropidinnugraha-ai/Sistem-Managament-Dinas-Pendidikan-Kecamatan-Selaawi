import { useRef, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  FolderSync,
  HardDrive,
  RefreshCw,
  Unlink,
  Upload,
} from 'lucide-react';
import type {
  BackupReminderIntervalDays,
  LocalStorageUsageStats,
} from '../utils/backupReminder';
import { isFileSystemAccessSupported } from '../utils/localDatabase';

interface DatabaseStorageSectionProps {
  transactionCount: number;
  schoolCount: number;
  mediaCount: number;
  totalRecordCount?: number;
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
}

export function DatabaseStorageSection({
  transactionCount,
  schoolCount,
  mediaCount,
  totalRecordCount = 0,
  boundFileName,
  lastFileSyncAt,
  lastManualBackupAt = null,
  backupReminderInterval = 7,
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
}: DatabaseStorageSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<
    'bind' | 'open' | 'sync' | 'restore' | 'cloud-push' | 'cloud-pull' | null
  >(null);
  const directFileSupported = isFileSystemAccessSupported();

  const handleBindClick = async () => {
    setBusyAction('bind');
    try {
      await onBindLocalFile();
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenClick = async () => {
    if (!onOpenLocalFile) return;
    setBusyAction('open');
    try {
      await onOpenLocalFile();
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

  const handleCloudPushClick = async () => {
    if (!onPushCloudNow) return;
    setBusyAction('cloud-push');
    try {
      await onPushCloudNow();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCloudPullClick = async () => {
    if (!onPullCloudNow) return;
    setBusyAction('cloud-pull');
    try {
      await onPullCloudNow();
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

  const usagePercent = storageUsage?.percent ?? 0;
  const usageBarClass = storageUsage?.isCritical
    ? 'bg-rose-500'
    : storageUsage?.isWarning
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  const usageTextClass = storageUsage?.isCritical
    ? 'text-rose-700 dark:text-rose-300'
    : storageUsage?.isWarning
      ? 'text-amber-700 dark:text-amber-300'
      : 'text-emerald-700 dark:text-emerald-400';

  const isCloudConnected = Boolean(supabaseConfigured && cloudUserEmail);

  return (
    <section
      aria-label="Database dan Sinkronisasi Perangkat"
      className="glass-panel rounded-2xl divide-y divide-slate-200 dark:divide-[#263042] transition-colors"
    >
      {/* Header */}
      <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
            {isCloudConnected ? (
              <Cloud className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            ) : (
              <HardDrive className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            )}
            <span>Database &amp; Sinkronisasi Multi-Perangkat</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {isCloudConnected
              ? 'Penyimpanan lokal cepat di perangkat + sinkronisasi otomatis antar perangkat via Supabase.'
              : 'Penyimpanan lokal di perangkat Anda, siap dihubungkan ke Supabase untuk sinkronisasi antar perangkat.'}
          </p>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
          {totalRecordCount > 0 ? `${totalRecordCount} total data` : `${transactionCount} transaksi`}
          <span className="mx-1.5" aria-hidden="true">·</span>
          {schoolCount} sekolah
          <span className="mx-1.5" aria-hidden="true">·</span>
          {mediaCount} media
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
            {isCloudConnected ? 'Cloud & Lokal Aktif' : 'Lokal Aktif'}
          </span>
        </p>
      </div>

      {/* Baris 0: Sinkronisasi Cloud Multi-Perangkat (Supabase) */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-black dark:text-white flex items-center gap-1.5">
            <Cloud className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
            <span>Sinkronisasi Cloud Supabase (2+ Perangkat)</span>
          </p>

          {isCloudConnected ? (
            <div className="mt-1 space-y-0.5">
              <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                <CheckCircle2
                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Tersambung sebagai{' '}
                  <span className="font-semibold text-black dark:text-white">
                    {cloudUserEmail}
                  </span>
                </span>
                {cloudSyncing ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C2410C] dark:text-[#FB923C] font-medium">
                      Menyinkronkan...
                    </span>
                  </>
                ) : lastCloudSyncAt ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Tersinkron {new Date(lastCloudSyncAt).toLocaleString('id-ID')}</span>
                  </>
                ) : null}
              </p>
              {cloudSyncError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {cloudSyncError}
                </p>
              )}
            </div>
          ) : supabaseConfigured ? (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Anda masuk menggunakan Mode Lokal. Keluar lalu masuk di tab{' '}
              <span className="font-semibold text-black dark:text-white">Cloud Multi-Perangkat</span>{' '}
              untuk mengaktifkan sinkronisasi otomatis ke laptop &amp; HP lain.
            </p>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Siap dihubungkan ke Supabase. Atur environment variable{' '}
              <span className="font-mono text-[11px] text-black dark:text-white">
                VITE_SUPABASE_URL
              </span>{' '}
              &amp;{' '}
              <span className="font-mono text-[11px] text-black dark:text-white">
                VITE_SUPABASE_ANON_KEY
              </span>{' '}
              lalu jalankan <span className="font-mono text-[11px]">supabase_schema.sql</span> di
              SQL Editor Supabase.
            </p>
          )}
        </div>

        {isCloudConnected && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            {onPushCloudNow && (
              <button
                type="button"
                onClick={() => {
                  void handleCloudPushClick();
                }}
                disabled={busyAction !== null || cloudSyncing}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
              >
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {busyAction === 'cloud-push' ? 'Mengunggah...' : 'Simpan ke Cloud'}
                </span>
              </button>
            )}
            {onPullCloudNow && (
              <button
                type="button"
                onClick={() => {
                  void handleCloudPullClick();
                }}
                disabled={busyAction !== null || cloudSyncing}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
              >
                <CloudDownload
                  className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]"
                  aria-hidden="true"
                />
                <span>
                  {busyAction === 'cloud-pull' ? 'Mengambil...' : 'Muat dari Cloud'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Baris 1: Sinkron File Internal Laptop */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-black dark:text-white">
            File Database Otomatis di Harddisk / SSD Laptop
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
                  <span>Tersimpan {new Date(lastFileSyncAt).toLocaleString('id-ID')}</span>
                </>
              )}
            </p>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {directFileSupported
                ? 'Pilih atau buat file .json di folder penyimpanan laptop agar setiap perubahan otomatis tersimpan langsung ke harddisk.'
                : 'Tersedia saat dibuka langsung di Chrome / Edge desktop. Gunakan Ekspor & Pulihkan JSON di bawah untuk menyimpan ke folder laptop.'}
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
                <span>{busyAction === 'sync' ? 'Menyimpan...' : 'Simpan ke File'}</span>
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
            <>
              <button
                type="button"
                onClick={() => {
                  void handleBindClick();
                }}
                disabled={!directFileSupported || busyAction !== null}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-45"
              >
                <FolderSync className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyAction === 'bind' ? 'Memilih...' : 'Tautkan File Baru'}</span>
              </button>
              {onOpenLocalFile && (
                <button
                  type="button"
                  onClick={() => {
                    void handleOpenClick();
                  }}
                  disabled={!directFileSupported || busyAction !== null}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-45"
                >
                  <Upload className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <span>{busyAction === 'open' ? 'Membuka...' : 'Buka File Database'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Baris 2: Cadangkan & Pulihkan Manual */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-black dark:text-white">
            Cadangan &amp; Pemulihan Manual (.json)
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Ekspor seluruh data (termasuk Rekap Keuangan tahunan) ke file laptop atau pulihkan dari file sebelumnya
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Terakhir ekspor manual:{' '}
            <span className="font-medium text-black dark:text-white">
              {lastManualBackupAt
                ? new Date(lastManualBackupAt).toLocaleString('id-ID')
                : 'Belum pernah ekspor manual'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all"
          >
            <Download className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            <span>Ekspor (.json)</span>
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
            <Upload className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            <span>{busyAction === 'restore' ? 'Memulihkan...' : 'Pulihkan (.json)'}</span>
          </button>
        </div>
      </div>

      {/* Baris 3: Pengingat Cadangan & Kapasitas Browser */}
      <div className="px-6 py-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Pengingat Cadangan</span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Tampilkan pengingat berkala agar data aman jika cache browser dibersihkan
            </p>
          </div>
          {onChangeBackupReminderInterval && (
            <select
              aria-label="Jadwal pengingat cadangan"
              value={backupReminderInterval}
              onChange={(e) =>
                onChangeBackupReminderInterval(
                  Number(e.target.value) as BackupReminderIntervalDays
                )
              }
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold glass-input rounded-xl text-black dark:text-white shrink-0 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35"
            >
              <option value={0}>Nonaktif</option>
              <option value={3}>Setiap 3 Hari</option>
              <option value={7}>Setiap 7 Hari</option>
              <option value={14}>Setiap 14 Hari</option>
              <option value={30}>Setiap 30 Hari</option>
            </select>
          )}
        </div>

        <div className="glass-inset rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-black dark:text-white inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              <span>Penyimpanan Browser</span>
            </span>
            <span className={`font-mono font-bold tabular-nums ${usageTextClass}`}>
              {storageUsage
                ? `${storageUsage.usedKb} KB / ${storageUsage.quotaKb} KB (${storageUsage.percent}%)`
                : '-'}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-slate-800/80 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${usageBarClass}`}
              style={{ width: `${Math.min(100, Math.max(2, usagePercent))}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {storageUsage?.isCritical
              ? 'Kapasitas hampir penuh. Segera ekspor cadangan JSON ke perangkat.'
              : storageUsage?.isWarning
                ? 'Penggunaan mulai tinggi. Disarankan ekspor cadangan secara berkala.'
                : 'Kapasitas penyimpanan lokal masih lega.'}
          </p>
        </div>
      </div>
    </section>
  );
}
