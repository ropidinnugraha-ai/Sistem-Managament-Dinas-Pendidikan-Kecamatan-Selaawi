import { createPortal } from 'react-dom';
import { AlertCircle, Loader2, RefreshCw, Wifi, X } from 'lucide-react';
import type { QueuedSchoolRequest } from '../utils/offlineSyncQueue';

interface OfflineSyncModalProps {
  open: boolean;
  accountLabel: string;
  isAdminMode: boolean;
  pendingCount: number;
  queuedRequests: QueuedSchoolRequest[];
  syncing: boolean;
  error: string | null;
  onSyncNow: () => void;
  onLater: () => void;
}

const ENTITY_LABELS: Record<QueuedSchoolRequest['entityType'], string> = {
  profil_sekolah: 'Profil Sekolah',
  profil_guru: 'Profil Guru',
  profil_tendik: 'Profil Tendik',
  daftar1_siswa: 'Daftar 1 Siswa',
  daftar1_guru: 'Daftar 1 Guru',
  daftar1_tendik: 'Daftar 1 Tendik',
};

const ACTION_LABELS: Record<QueuedSchoolRequest['action'], string> = {
  create: 'Tambah',
  update: 'Ubah',
  delete: 'Hapus',
};

export function OfflineSyncModal({
  open,
  accountLabel,
  isAdminMode,
  pendingCount,
  queuedRequests,
  syncing,
  error,
  onSyncNow,
  onLater,
}: OfflineSyncModalProps) {
  if (!open || typeof document === 'undefined') return null;

  const previewItems = queuedRequests.slice(0, 4);
  const remainingCount = Math.max(0, queuedRequests.length - previewItems.length);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-sync-modal-title"
      className="animate-backdrop-in fixed inset-0 z-[115] flex items-center justify-center p-4 bg-slate-950/60 dark:bg-black/75 backdrop-blur-md"
    >
      <div className="animate-modal-in relative w-full max-w-md glass-panel rounded-2xl p-6 shadow-2xl space-y-4">
        <button
          type="button"
          onClick={onLater}
          disabled={syncing}
          aria-label="Tutup pop up sinkronisasi"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-50"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Wifi className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2
              id="offline-sync-modal-title"
              className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug"
            >
              Koneksi Internet Kembali Terhubung
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Terdapat data terbaru yang disimpan saat offline pada akun{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {accountLabel}
              </span>
              . Sinkronkan sekarang agar data terbaru tersimpan online.
            </p>
          </div>
        </div>

        <div className="rounded-xl glass-inset p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {isAdminMode ? 'Perubahan belum tersinkron' : 'Pengajuan menunggu dikirim'}
            </span>
            <span className="font-mono font-bold text-[#7F0D20] dark:text-[#F4A6B4] tabular-nums">
              {pendingCount} {isAdminMode ? 'perubahan' : 'pengajuan'}
            </span>
          </div>

          {!isAdminMode && previewItems.length > 0 && (
            <ul className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-white/10">
              {previewItems.map((item) => (
                <li
                  key={item.queueId}
                  className="text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2"
                >
                  <span className="truncate">
                    <span className="font-semibold">
                      {ACTION_LABELS[item.action]} {ENTITY_LABELS[item.entityType]}
                    </span>
                    {item.targetLabel ? ` · ${item.targetLabel}` : ''}
                  </span>
                </li>
              ))}
              {remainingCount > 0 && (
                <li className="text-[11px] text-slate-500 dark:text-slate-400">
                  +{remainingCount} pengajuan lainnya
                </li>
              )}
            </ul>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
          >
            <AlertCircle
              className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onLater}
            disabled={syncing}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium glass-btn-secondary text-slate-800 dark:text-white disabled:opacity-50"
          >
            Nanti
          </button>
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncing}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold glass-btn-primary text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-65"
          >
            {syncing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{syncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
