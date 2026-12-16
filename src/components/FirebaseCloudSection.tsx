import { useCallback, useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  History,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  auth,
  googleProvider,
} from '../firebase';
import {
  addWorkspaceMember,
  listWorkspaceMembers,
  removeWorkspaceMember,
  type FirebaseBackupRecord,
  type WorkspaceAccessRole,
  type WorkspaceMemberRecord,
} from '../services/firestoreSync';
import type { ProfilSekolahItem } from '../types/finance';
import { normalizeSchoolKey } from '../utils/schoolMasterSync';

interface FirebaseCloudSectionProps {
  isAppAdmin?: boolean;
  firebaseEmail: string | null;
  workspaceRole: WorkspaceAccessRole;
  assignedSchool?: string | null;
  profilSekolahList?: ProfilSekolahItem[];
  cloudSyncStatus: 'synced' | 'syncing' | 'error' | 'offline';
  lastCloudSyncAt: string | null;
  localRecordCount: number;
  cloudBackups?: FirebaseBackupRecord[];
  loadingCloudBackups?: boolean;
  lastCloudBackupAt?: string | null;
  autoCloudBackupEnabled?: boolean;
  onToggleAutoCloudBackup?: (enabled: boolean) => void;
  onCreateCloudBackup?: (label?: string) => Promise<void>;
  onRestoreCloudBackup?: (backupId: string) => Promise<void>;
  onDownloadCloudBackup?: (backupId: string) => Promise<void>;
  onDeleteCloudBackup?: (backupId: string) => Promise<void>;
  onRefreshCloudBackups?: () => Promise<void>;
  onPushLocalToCloud: () => Promise<void>;
  onPullCloudToLocal: () => Promise<void>;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function FirebaseCloudSection({
  isAppAdmin = true,
  firebaseEmail,
  workspaceRole,
  assignedSchool = null,
  profilSekolahList = [],
  cloudSyncStatus,
  lastCloudSyncAt,
  localRecordCount,
  cloudBackups = [],
  loadingCloudBackups = false,
  lastCloudBackupAt = null,
  autoCloudBackupEnabled = true,
  onToggleAutoCloudBackup,
  onCreateCloudBackup,
  onRestoreCloudBackup,
  onDownloadCloudBackup,
  onDeleteCloudBackup,
  onRefreshCloudBackups,
  onPushLocalToCloud,
  onPullCloudToLocal,
  onNotify,
}: FirebaseCloudSectionProps) {
  const [busyAction, setBusyAction] = useState<
    | 'push'
    | 'pull'
    | 'member'
    | 'google'
    | 'backup-create'
    | 'backup-restore'
    | 'backup-download'
    | 'backup-delete'
    | null
  >(null);
  const [backupLabelInput, setBackupLabelInput] = useState('');
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [activeBackupItemId, setActiveBackupItemId] = useState<string | null>(null);
  const [authDomainError, setAuthDomainError] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);

  const [members, setMembers] = useState<WorkspaceMemberRecord[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'operator' | 'admin'>('operator');
  const [inviteSchool, setInviteSchool] = useState('');

  const isConnected = Boolean(firebaseEmail);
  const isAdmin = isAppAdmin && isConnected && workspaceRole === 'admin';
  const currentHostname =
    typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : '';
  const isExternalDeploymentHost = Boolean(
    currentHostname && currentHostname !== 'localhost' && currentHostname !== '127.0.0.1'
  );

  const schoolOptions = useCallback(() => {
    const map = new Map<string, string>();
    for (const item of profilSekolahList) {
      const cleaned = item.namaSekolah.trim();
      const key = normalizeSchoolKey(cleaned);
      if (cleaned && key && !map.has(key)) {
        map.set(key, cleaned);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [profilSekolahList])();

  const loadMembers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingMembers(true);
    try {
      const list = await listWorkspaceMembers();
      setMembers(list);
    } catch {
      // Ignore silent list errors if offline
    } finally {
      setLoadingMembers(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleConnectGoogle = async () => {
    setBusyAction('google');
    setAuthDomainError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify('Berhasil menghubungkan Google Cloud Firebase. Menyinkronkan data...', 'success');
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      let msg = 'Gagal menghubungkan akun Google Cloud.';
      if (code === 'auth/unauthorized-domain') {
        const host = currentHostname || 'domain-anda.vercel.app';
        msg = `Domain "${host}" belum diizinkan di Firebase Authentication. Tambahkan domain ini di Authorized Domains Firebase Console.`;
        setAuthDomainError(host);
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        msg = 'Jendela penghubungan Google ditutup sebelum selesai.';
      } else if (code === 'auth/popup-blocked') {
        msg = 'Popup diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.';
      } else if (err instanceof Error && err.message) {
        msg = err.message;
      }
      onNotify(msg, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyHostname = async () => {
    if (!currentHostname || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(currentHostname);
      setCopiedHost(true);
      window.setTimeout(() => setCopiedHost(false), 1800);
      onNotify(`Domain "${currentHostname}" disalin.`, 'success');
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDisconnectGoogle = async () => {
    setBusyAction('google');
    try {
      await signOut(auth);
      onNotify('Koneksi Cloud Google diputuskan. Data tetap tersimpan di perangkat.', 'success');
    } catch {
      onNotify('Gagal memutuskan koneksi Google.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePush = async () => {
    setBusyAction('push');
    try {
      await onPushLocalToCloud();
    } finally {
      setBusyAction(null);
    }
  };

  const handlePull = async () => {
    setBusyAction('pull');
    try {
      await onPullCloudToLocal();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateCloudBackup) return;
    setBusyAction('backup-create');
    try {
      await onCreateCloudBackup(backupLabelInput.trim() || undefined);
      setBackupLabelInput('');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRestoreBackup = async (backupId: string) => {
    if (!onRestoreCloudBackup) return;
    setBusyAction('backup-restore');
    setActiveBackupItemId(backupId);
    try {
      await onRestoreCloudBackup(backupId);
      setConfirmRestoreId(null);
    } finally {
      setBusyAction(null);
      setActiveBackupItemId(null);
    }
  };

  const handleDownloadBackup = async (backupId: string) => {
    if (!onDownloadCloudBackup) return;
    setBusyAction('backup-download');
    setActiveBackupItemId(backupId);
    try {
      await onDownloadCloudBackup(backupId);
    } finally {
      setBusyAction(null);
      setActiveBackupItemId(null);
    }
  };

  const handleDeleteBackup = async (backupId: string) => {
    if (!onDeleteCloudBackup) return;
    setBusyAction('backup-delete');
    setActiveBackupItemId(backupId);
    try {
      await onDeleteCloudBackup(backupId);
      if (confirmRestoreId === backupId) setConfirmRestoreId(null);
    } finally {
      setBusyAction(null);
      setActiveBackupItemId(null);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteEmail.trim().toLowerCase();
    if (!cleaned) return;
    const schoolToAssign = inviteRole === 'operator' ? inviteSchool.trim() : '';
    setBusyAction('member');
    try {
      await addWorkspaceMember(cleaned, inviteRole, schoolToAssign);
      setInviteEmail('');
      await loadMembers();
      onNotify(
        inviteRole === 'admin'
          ? `Akses Admin diberikan ke ${cleaned}.`
          : schoolToAssign
            ? `Akses Operator sekolah ${schoolToAssign} diberikan ke ${cleaned}.`
            : `Akses Operator (Semua Sekolah) diberikan ke ${cleaned}.`,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menambahkan email operator.',
        'error'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleChangeMemberSchool = async (
    member: WorkspaceMemberRecord,
    nextSchool: string
  ) => {
    if (member.role !== 'operator') return;
    const cleanedSchool = nextSchool.trim();
    if ((member.assignedSchool ?? '') === cleanedSchool) return;
    setBusyAction('member');
    try {
      await addWorkspaceMember(member.email, member.role, cleanedSchool);
      await loadMembers();
      onNotify(
        cleanedSchool
          ? `Akses ${member.email} dibatasi ke sekolah ${cleanedSchool}.`
          : `Akses ${member.email} diubah menjadi Semua Sekolah.`,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mengubah akses sekolah operator.',
        'error'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveMember = async (member: WorkspaceMemberRecord) => {
    setBusyAction('member');
    try {
      await removeWorkspaceMember(member.id);
      await loadMembers();
      onNotify(`Akses untuk ${member.email} telah dicabut.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menghapus akses operator.',
        'error'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const statusLabel = !isConnected
    ? 'Mode Lokal (Belum terhubung Google Cloud)'
    : cloudSyncStatus === 'synced'
      ? 'Tersinkron real-time'
      : cloudSyncStatus === 'syncing'
        ? 'Menyinkronkan perubahan...'
        : cloudSyncStatus === 'offline'
          ? 'Offline (antrean otomatis saat online)'
          : 'Kendala sinkronisasi';

  const statusColorClass = !isConnected
    ? 'text-slate-600 dark:text-slate-300'
    : cloudSyncStatus === 'synced'
      ? 'text-emerald-700 dark:text-emerald-400'
      : cloudSyncStatus === 'syncing'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-rose-700 dark:text-rose-400';

  return (
    <section
      aria-label="Sinkronisasi Cloud Firebase dan Akses Pengguna"
      className="glass-panel rounded-2xl divide-y divide-slate-200 dark:divide-[#263042] transition-colors"
    >
      {/* Header */}
      <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
            {isAppAdmin
              ? 'Backup & Sinkronisasi Cloud Firebase'
              : 'Backup Cloud Firebase (Akun Mandiri)'}
          </h3>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <span className={`font-semibold ${statusColorClass}`}>{statusLabel}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{FIREBASE_PROJECT_ID}</span>
        </p>
      </div>

      {/* Status Akun & Migrasi Data */}
      {!isConnected ? (
        <div className="px-6 py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-black dark:text-white flex items-center gap-2">
                <CloudOff className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span>Data saat ini tersimpan lokal di perangkat ({localRecordCount} catatan aktif)</span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isAppAdmin
                  ? 'Hubungkan akun Google Anda untuk menjadikan Firebase sebagai tempat backup otomatis, snapshot pemulihan, dan sinkronisasi antar perangkat (Vercel / Laptop).'
                  : `Hubungkan akun Google Anda untuk mencadangkan data ${assignedSchool || 'sekolah'} ke Firebase secara aman.`}
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => {
                void handleConnectGoogle();
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 glass-btn-primary text-white text-xs font-semibold rounded-xl shrink-0 disabled:opacity-60"
            >
              {busyAction === 'google' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {busyAction === 'google'
                  ? 'Menghubungkan...'
                  : isAppAdmin
                    ? 'Hubungkan Google Cloud'
                    : 'Hubungkan Google Sekolah'}
              </span>
            </button>
          </div>

          {(authDomainError || isExternalDeploymentHost) && (
            <div
              className={`rounded-xl p-3.5 border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                authDomainError
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold">
                    {authDomainError
                      ? 'Domain Deploy Belum Terdaftar di Firebase Authorized Domains'
                      : 'Pengaturan Domain Deploy (Vercel / Custom Domain)'}
                  </p>
                  <p className="opacity-90 leading-relaxed">
                    Agar login Google &amp; backup Firebase berjalan di domain{' '}
                    <span className="font-mono font-semibold">{currentHostname}</span>, pastikan domain tersebut sudah ditambahkan di{' '}
                    <span className="font-semibold">
                      Firebase Console ({FIREBASE_PROJECT_ID}) → Authentication → Settings → Authorized domains
                    </span>
                    .
                  </p>
                </div>
              </div>

              {currentHostname && (
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyHostname();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg glass-btn-secondary text-black dark:text-white text-[11px] font-semibold shrink-0 self-start sm:self-center"
                >
                  {copiedHost ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedHost ? 'Disalin' : `Salin ${currentHostname}`}</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="px-6 py-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-black dark:text-white flex items-center gap-1.5 flex-wrap">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Akun Cloud Google:</span>
                <span className="font-mono font-semibold text-[#C2410C] dark:text-[#FB923C]">
                  {firebaseEmail}
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {workspaceRole === 'admin' ? 'Administrator Cloud' : 'Akun Mandiri / Sekolah'}
                </span>
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Seluruh pencatatan data aman tersimpan dan tercadang sebagai backup di Firebase Cloud.
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {localRecordCount} catatan aktif di perangkat
                {lastCloudSyncAt && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>Sinkron terakhir: {new Date(lastCloudSyncAt).toLocaleString('id-ID')}</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  void handlePush();
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
              >
                {busyAction === 'push' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{busyAction === 'push' ? 'Mengunggah...' : 'Unggah Data ke Cloud'}</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  void handlePull();
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl transition-all disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] ${
                    busyAction === 'pull' ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>{busyAction === 'pull' ? 'Memuat...' : 'Ambil Ulang dari Cloud'}</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => {
                  void handleDisconnectGoogle();
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500/10 transition-colors disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Putuskan Google</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Backup & Pemulihan Firebase */}
      {isAdmin && onCreateCloudBackup && (
        <div className="px-6 py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-1.5">
                <Archive className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>Brankas Backup Snapshot di Firebase</span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Simpan titik cadangan utuh (Keuangan, Rekap Koran, Surat, Daftar 1, Kepegawaian, &amp; Pengaturan) di Firebase agar aman dipulihkan kapan saja dari deployment Vercel atau perangkat lain.
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                Backup snapshot terakhir:{' '}
                <span className="font-semibold text-black dark:text-white">
                  {lastCloudBackupAt
                    ? new Date(lastCloudBackupAt).toLocaleString('id-ID')
                    : cloudBackups.length > 0
                      ? new Date(cloudBackups[0].createdAtIso).toLocaleString('id-ID')
                      : 'Belum ada snapshot backup'}
                </span>
              </p>
            </div>

            {onToggleAutoCloudBackup && (
              <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Auto-Backup Harian
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoCloudBackupEnabled}
                  aria-label="Aktifkan atau nonaktifkan Auto-Backup harian ke Firebase"
                  onClick={() => onToggleAutoCloudBackup(!autoCloudBackupEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                    autoCloudBackupEnabled ? 'bg-[#EA580C]' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      autoCloudBackupEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleCreateBackup} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              maxLength={120}
              value={backupLabelInput}
              onChange={(e) => setBackupLabelInput(e.target.value)}
              placeholder="Label backup opsional (misal: Sebelum Tutup Buku Bulan Ini)..."
              className="flex-1 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 glass-btn-primary text-white text-xs font-semibold rounded-xl shrink-0 disabled:opacity-60"
            >
              {busyAction === 'backup-create' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {busyAction === 'backup-create' ? 'Mencadangkan...' : 'Cadangkan ke Firebase Sekarang'}
              </span>
            </button>
            {onRefreshCloudBackups && (
              <button
                type="button"
                disabled={busyAction !== null || loadingCloudBackups}
                onClick={() => {
                  void onRefreshCloudBackups();
                }}
                title="Muat ulang daftar backup dari Firebase"
                aria-label="Muat ulang daftar backup dari Firebase"
                className="inline-flex items-center justify-center min-h-[40px] px-3 py-2 glass-btn-secondary text-black dark:text-white rounded-xl shrink-0 disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingCloudBackups ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
          </form>

          {/* Daftar Riwayat Snapshot Backup Firebase */}
          <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#263042]">
            {loadingCloudBackups && cloudBackups.length === 0 ? (
              <div className="p-3.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Memuat riwayat backup dari Firebase...</span>
              </div>
            ) : cloudBackups.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <History className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Belum ada snapshot backup di Firebase. Klik &ldquo;Cadangkan ke Firebase Sekarang&rdquo; untuk membuat titik pemulihan pertama.
                </span>
              </div>
            ) : (
              cloudBackups.map((bkp) => {
                const isItemBusy = activeBackupItemId === bkp.id && busyAction !== null;
                const sizeKb = Math.max(1, Math.round(bkp.byteSize / 1024));
                const isConfirming = confirmRestoreId === bkp.id;

                return (
                  <div
                    key={bkp.id}
                    className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-black dark:text-white truncate">
                          {bkp.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${
                            bkp.backupType === 'auto'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'bg-[#EA580C]/15 text-[#C2410C] dark:text-[#FB923C]'
                          }`}
                        >
                          {bkp.backupType === 'auto' ? 'Auto' : 'Manual'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {bkp.sourceHost}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                        {new Date(bkp.createdAtIso).toLocaleString('id-ID')}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{bkp.totalRecords} data ({sizeKb} KB)</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>
                          Kas {bkp.summary.transactions}, Daftar 1 {bkp.summary.daftar1}, Kepegawaian{' '}
                          {bkp.summary.kepegawaian}, Rekap {bkp.summary.rekapYears} thn
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                      {isConfirming ? (
                        <>
                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 mr-1">
                            Timpa data lokal &amp; cloud?
                          </span>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => {
                              void handleConfirmRestoreBackup(bkp.id);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#EA580C] text-white text-[11px] font-semibold hover:bg-[#C2410C] transition-colors disabled:opacity-60"
                          >
                            {isItemBusy && busyAction === 'backup-restore'
                              ? 'Memulihkan...'
                              : 'Ya, Pulihkan'}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => setConfirmRestoreId(null)}
                            className="px-2.5 py-1.5 rounded-lg glass-btn-secondary text-black dark:text-white text-[11px] font-medium"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          {onRestoreCloudBackup && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => setConfirmRestoreId(bkp.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg glass-btn-secondary text-black dark:text-white text-[11px] font-semibold disabled:opacity-60"
                            >
                              <RotateCcw className="w-3 h-3 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                              <span>Pulihkan</span>
                            </button>
                          )}
                          {onDownloadCloudBackup && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => {
                                void handleDownloadBackup(bkp.id);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg glass-btn-secondary text-black dark:text-white text-[11px] font-medium disabled:opacity-60"
                              title="Unduh snapshot ini sebagai file .json"
                            >
                              {isItemBusy && busyAction === 'backup-download' ? (
                                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <Download className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>JSON</span>
                            </button>
                          )}
                          {onDeleteCloudBackup && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => {
                                void handleDeleteBackup(bkp.id);
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 transition-colors disabled:opacity-60"
                              title={`Hapus snapshot ${bkp.label}`}
                              aria-label={`Hapus snapshot ${bkp.label}`}
                            >
                              {isItemBusy && busyAction === 'backup-delete' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Manajemen Akses Operator (Admin Only) */}
      {isAdmin && (
        <div className="px-6 py-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>Kelola Akses Operator (Multi-Perangkat / Tim)</span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tambahkan alamat Gmail operator secara manual untuk memberikan akses kolaborasi ruang kerja.
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Admin Utama: {BOOTSTRAPPED_ADMIN_EMAIL}
            </span>
          </div>

          <form onSubmit={handleAddMember} className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Masukkan alamat Gmail operator (misal: operator@gmail.com)"
              className="md:col-span-5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <select
              aria-label="Peran akses"
              value={inviteRole}
              onChange={(e) => {
                const nextRole = e.target.value === 'admin' ? 'admin' : 'operator';
                setInviteRole(nextRole);
                if (nextRole === 'admin') {
                  setInviteSchool('');
                }
              }}
              className="md:col-span-2 min-h-[40px] px-3 py-2 text-xs font-semibold glass-input rounded-xl text-black dark:text-white focus:outline-none"
            >
              <option value="operator">Operator</option>
              <option value="admin">Admin</option>
            </select>
            <select
              aria-label="Pilih nama sekolah untuk operator"
              value={inviteRole === 'admin' ? '' : inviteSchool}
              disabled={inviteRole === 'admin' || busyAction === 'member'}
              onChange={(e) => setInviteSchool(e.target.value)}
              className="md:col-span-3 min-h-[40px] px-3 py-2 text-xs font-semibold glass-input rounded-xl text-black dark:text-white focus:outline-none disabled:opacity-60"
            >
              <option value="">Semua Sekolah (Akses Penuh Dinas)</option>
              {schoolOptions.map((namaSekolah) => (
                <option key={namaSekolah} value={namaSekolah}>
                  {namaSekolah}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busyAction === 'member'}
              className="md:col-span-2 min-h-[40px] px-4 py-2 glass-btn-primary text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Berikan Akses</span>
            </button>
          </form>

          {schoolOptions.length === 0 && (
            <p className="text-[11px] text-amber-700 dark:text-amber-400">
              Daftar sekolah diambil otomatis dari menu Kepegawaian → Profil Sekolah. Tambahkan profil sekolah terlebih dahulu jika pilihan nama sekolah belum muncul.
            </p>
          )}

          <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#263042]">
            {loadingMembers ? (
              <div className="p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Memuat daftar akses operator...
              </div>
            ) : members.length === 0 ? (
              <div className="p-3.5 text-xs text-slate-500 dark:text-slate-400">
                Belum ada operator tambahan. Saat ini hanya Admin utama ({BOOTSTRAPPED_ADMIN_EMAIL}) yang memiliki akses.
              </div>
            ) : (
              members.map((member) => {
                const currentSchool = member.assignedSchool ?? '';
                const hasCustomSchool =
                  Boolean(currentSchool) &&
                  !schoolOptions.some(
                    (s) => normalizeSchoolKey(s) === normalizeSchoolKey(currentSchool)
                  );

                return (
                  <div
                    key={member.id}
                    className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="font-mono font-medium text-black dark:text-white truncate">
                        {member.email}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]">
                        {member.role === 'admin' ? 'Admin' : 'Operator'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 justify-end">
                      {member.role === 'operator' ? (
                        <select
                          aria-label={`Sekolah akses untuk ${member.email}`}
                          value={currentSchool}
                          disabled={busyAction === 'member'}
                          onChange={(e) => {
                            void handleChangeMemberSchool(member, e.target.value);
                          }}
                          className="min-h-[32px] max-w-[240px] px-2.5 py-1 text-[11px] font-medium glass-input rounded-lg text-black dark:text-white focus:outline-none disabled:opacity-60"
                        >
                          <option value="">Semua Sekolah (Akses Penuh)</option>
                          {hasCustomSchool && (
                            <option value={currentSchool}>{currentSchool}</option>
                          )}
                          {schoolOptions.map((namaSekolah) => (
                            <option key={namaSekolah} value={namaSekolah}>
                              {namaSekolah}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2">
                          Akses Penuh Dinas
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={busyAction === 'member'}
                        onClick={() => {
                          void handleRemoveMember(member);
                        }}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 transition-colors"
                        title={`Cabut akses ${member.email}`}
                        aria-label={`Cabut akses ${member.email}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
