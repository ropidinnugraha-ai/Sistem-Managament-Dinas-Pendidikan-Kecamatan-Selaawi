import { useCallback, useEffect, useMemo, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  CloudUpload,
  Loader2,
  LogOut,
  RefreshCw,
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
  type WorkspaceAccessRole,
  type WorkspaceMemberRecord,
} from '../services/firestoreSync';
import type { ProfilSekolahItem } from '../types/finance';
import { normalizeSchoolKey } from '../utils/schoolMasterSync';

interface FirebaseCloudSectionProps {
  firebaseEmail: string | null;
  workspaceRole: WorkspaceAccessRole;
  assignedSchool?: string | null;
  profilSekolahList?: ProfilSekolahItem[];
  cloudSyncStatus: 'synced' | 'syncing' | 'error' | 'offline';
  lastCloudSyncAt: string | null;
  localRecordCount: number;
  onPushLocalToCloud: () => Promise<void>;
  onPullCloudToLocal: () => Promise<void>;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function FirebaseCloudSection({
  firebaseEmail,
  workspaceRole,
  assignedSchool = null,
  profilSekolahList = [],
  cloudSyncStatus,
  lastCloudSyncAt,
  localRecordCount,
  onPushLocalToCloud,
  onPullCloudToLocal,
  onNotify,
}: FirebaseCloudSectionProps) {
  const [busyAction, setBusyAction] = useState<'push' | 'pull' | 'member' | 'google' | null>(null);
  const [members, setMembers] = useState<WorkspaceMemberRecord[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'operator' | 'admin'>('operator');
  const [inviteSchool, setInviteSchool] = useState('');

  const isConnected = Boolean(firebaseEmail);
  const isAdmin = isConnected && workspaceRole === 'admin';

  const schoolOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of profilSekolahList) {
      const cleaned = item.namaSekolah.trim();
      const key = normalizeSchoolKey(cleaned);
      if (cleaned && key && !map.has(key)) {
        map.set(key, cleaned);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [profilSekolahList]);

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
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify('Berhasil menghubungkan Google Cloud Firebase. Menyinkronkan data...', 'success');
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      let msg = 'Gagal menghubungkan akun Google Cloud.';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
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
            Sinkronisasi Cloud Firebase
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
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium text-black dark:text-white flex items-center gap-2">
              <CloudOff className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
              <span>Data saat ini tersimpan lokal di perangkat ({localRecordCount} catatan aktif)</span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Opsional: hubungkan akun Google Anda untuk mengaktifkan sinkronisasi Cloud Firestore real-time antar perangkat.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => {
              void handleConnectGoogle();
            }}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-xs font-semibold rounded-xl shrink-0 disabled:opacity-60"
          >
            {busyAction === 'google' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
            )}
            <span>{busyAction === 'google' ? 'Menghubungkan...' : 'Hubungkan Google Cloud'}</span>
          </button>
        </div>
      ) : (
        <div className="px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium text-black dark:text-white flex items-center gap-1.5 flex-wrap">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Akun Cloud Google:</span>
              <span className="font-mono font-semibold text-[#C2410C] dark:text-[#FB923C]">
                {firebaseEmail}
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {workspaceRole === 'admin'
                  ? 'Administrator Cloud'
                  : workspaceRole === 'unauthorized'
                    ? 'Email Google Belum Terdaftar di Workspace'
                    : assignedSchool
                      ? `Operator · ${assignedSchool}`
                      : 'Operator'}
              </span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {assignedSchool && workspaceRole !== 'admin'
                ? `Akun ini dibatasi hanya menampilkan dan menyinkronkan data milik ${assignedSchool}. Data sekolah lain dan transaksi umum dinas tidak ditampilkan.`
                : 'Seluruh pencatatan Keuangan, Rekap Koran, Surat, Daftar 1, dan Kepegawaian otomatis tersinkron di setiap perangkat yang terhubung.'}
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
            {workspaceRole !== 'unauthorized' && (
              <>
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
                  <span>{busyAction === 'push' ? 'Mengunggah...' : 'Unggah Data Lokal ke Cloud'}</span>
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
              </>
            )}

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
      )}

      {/* Manajemen Akses Operator (Admin Only) */}
      {isAdmin && (
        <div className="px-6 py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>Kelola Akses Operator (Multi-Perangkat / Tim)</span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tambahkan alamat Gmail operator dan pilih nama sekolah dari Profil Sekolah. Beberapa Gmail dapat dipilih ke sekolah yang sama, dan operator hanya melihat data sekolahnya saja.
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
