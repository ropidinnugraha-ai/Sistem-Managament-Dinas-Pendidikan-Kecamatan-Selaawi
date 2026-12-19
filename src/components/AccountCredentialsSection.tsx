import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  User,
} from 'lucide-react';
import type { ProfilSekolahItem } from '../types/finance';
import {
  updateOwnCredentials,
  type LocalAuthAccount,
} from '../utils/authStorage';
import { markCloudPasswordUpdated } from '../utils/supabaseMultiSchool';
import { updateSupabaseAccountProfile } from '../utils/supabaseSync';

interface AccountCredentialsSectionProps {
  currentAccount: LocalAuthAccount;
  profilSekolahList?: ProfilSekolahItem[];
  onAccountUpdated: (updated: LocalAuthAccount) => void;
  onLogActivity?: (action: string, detail: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function AccountCredentialsSection({
  currentAccount,
  onAccountUpdated,
  onLogActivity,
  onNotify,
}: AccountCredentialsSectionProps) {
  const isAdmin = currentAccount.role === 'admin';
  const isSupabaseUser =
    currentAccount.authProvider === 'supabase' || currentAccount.id.startsWith('supabase:');

  // --- Own Credential Form State ---
  const [newUsername, setNewUsername] = useState(currentAccount.username);
  const [newDisplayName, setNewDisplayName] = useState(currentAccount.displayName);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingOwn, setSavingOwn] = useState(false);
  const [ownError, setOwnError] = useState<string | null>(null);

  useEffect(() => {
    setNewUsername(currentAccount.username);
    setNewDisplayName(currentAccount.displayName);
  }, [currentAccount.id, currentAccount.username, currentAccount.displayName]);

  const handleSaveOwnCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnError(null);

    if (!currentPassword) {
      setOwnError('Masukkan password Anda saat ini untuk verifikasi.');
      return;
    }

    if (isSupabaseUser) {
      if (newPassword && newPassword !== confirmPassword) {
        setOwnError('Konfirmasi password baru tidak cocok.');
        return;
      }

      setSavingOwn(true);
      try {
        const updated = await updateSupabaseAccountProfile({
          email: currentAccount.email || '',
          currentPassword,
          newPassword: newPassword || undefined,
          displayName: newDisplayName.trim(),
        });
        if (newPassword) {
          void markCloudPasswordUpdated();
        }
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        onAccountUpdated(updated);
        onLogActivity?.(
          'Perbarui Akun Cloud',
          `Akun Cloud (${updated.email || updated.username}) memperbarui profil / password`
        );
        onNotify('Profil dan password akun Cloud berhasil diperbarui.', 'success');
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal memperbarui akun Cloud.';
        setOwnError(msg);
        onNotify(msg, 'error');
      } finally {
        setSavingOwn(false);
      }
      return;
    }

    if (!newUsername.trim()) {
      setOwnError('Username baru tidak boleh kosong.');
      return;
    }
    if (!newPassword) {
      setOwnError('Password baru tidak boleh kosong.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setOwnError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSavingOwn(true);
    try {
      const updated = await updateOwnCredentials({
        accountId: currentAccount.id,
        currentPassword,
        requireCurrentPassword: true,
        newUsername: newUsername.trim(),
        newPassword,
        displayName: newDisplayName.trim(),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onAccountUpdated(updated);
      onLogActivity?.(
        'Perbarui Username & Password',
        `Akun @${updated.username} (${updated.role === 'admin' ? 'Admin' : 'Operator'}) memperbarui kredensial login`
      );
      onNotify(
        `Username (@${updated.username}) dan password berhasil diperbarui.`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memperbarui username dan password.';
      setOwnError(msg);
      onNotify(msg, 'error');
    } finally {
      setSavingOwn(false);
    }
  };

  return (
    <section
      aria-label="Pengaturan Username dan Password Login"
      className="glass-panel rounded-2xl divide-y divide-slate-200 dark:divide-[#263042] transition-colors"
    >
      {/* Header */}
      <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isSupabaseUser ? (
            <Cloud className="w-4 h-4 text-[#7F0D20] dark:text-[#F4A6B4]" aria-hidden="true" />
          ) : (
            <KeyRound className="w-4 h-4 text-[#7F0D20] dark:text-[#F4A6B4]" aria-hidden="true" />
          )}
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
            {isSupabaseUser ? 'Akun Cloud & Password Login' : 'Akun Login, Username & Password'}
          </h3>
        </div>
        <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
          <span>{isSupabaseUser ? currentAccount.email || currentAccount.username : `@${currentAccount.username}`}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-semibold text-[#5E0717] dark:text-[#F4A6B4]">
            {isSupabaseUser
              ? isAdmin
                ? 'Admin Utama · Cloud'
                : currentAccount.assignedSchool
                  ? `Portal Sekolah · ${currentAccount.assignedSchool}`
                  : 'Cloud Multi-Perangkat'
              : isAdmin
                ? 'Administrator'
                : currentAccount.assignedSchool
                  ? `Operator · ${currentAccount.assignedSchool}`
                  : 'Pengguna / Operator'}
          </span>
        </p>
      </div>

      {/* Form Ganti Username & Password Akun Sendiri */}
      <div className="px-6 py-5 space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-black dark:text-white">
            {isSupabaseUser ? 'Ubah Profil & Password Akun Cloud' : 'Ubah Username & Password Anda'}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {isSupabaseUser
              ? 'Perbarui nama tampilan dan password login Supabase untuk semua perangkat Anda.'
              : 'Perbarui username, nama tampilan, dan password login akun yang sedang aktif.'}
          </p>
        </div>

        {currentAccount.mustChangeDefaultCredentials && !isSupabaseUser && (
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <p className="leading-relaxed">
              Akun Anda masih menggunakan username/password default (<span className="font-mono font-semibold">{currentAccount.username}</span>). Segera ubah username dan password di bawah agar keamanan terjaga.
            </p>
          </div>
        )}

        {ownError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" aria-hidden="true" />
            <span>{ownError}</span>
          </div>
        )}

        <form onSubmit={handleSaveOwnCredentials} className="space-y-3.5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {isSupabaseUser ? (
              <div>
                <label
                  htmlFor="settings-cloud-email"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Email Akun Cloud
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="settings-cloud-email"
                    type="email"
                    readOnly
                    value={currentAccount.email || currentAccount.username}
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl glass-input text-xs sm:text-sm text-slate-600 dark:text-slate-300 opacity-85 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="settings-own-username"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Username Baru
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="settings-own-username"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Minimal 3 karakter"
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="settings-own-displayname"
                className="block text-xs font-semibold text-black dark:text-white mb-1.5"
              >
                Nama Tampilan Akun
              </label>
              <input
                id="settings-own-displayname"
                type="text"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="Contoh: Administrator Korwil"
                className="w-full min-h-[40px] px-3.5 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="settings-current-pw"
                className="block text-xs font-semibold text-black dark:text-white mb-1.5"
              >
                Password Saat Ini
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="settings-current-pw"
                  type={showCurrentPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Password sekarang"
                  className="w-full min-h-[40px] pl-9 pr-10 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((p) => !p)}
                  aria-label={showCurrentPw ? 'Sembunyikan password saat ini' : 'Tampilkan password saat ini'}
                  className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-400 hover:text-black dark:hover:text-white"
                >
                  {showCurrentPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-new-pw"
                className="block text-xs font-semibold text-black dark:text-white mb-1.5"
              >
                {isSupabaseUser ? 'Password Baru (Opsional)' : 'Password Baru'}
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="settings-new-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required={!isSupabaseUser}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[40px] pl-9 pr-10 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((p) => !p)}
                  aria-label={showNewPw ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                  className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-400 hover:text-black dark:hover:text-white"
                >
                  {showNewPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-confirm-pw"
                className="block text-xs font-semibold text-black dark:text-white mb-1.5"
              >
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="settings-confirm-pw"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required={!isSupabaseUser}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="w-full min-h-[40px] pl-9 pr-10 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((p) => !p)}
                  aria-label={showConfirmPw ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                  className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-400 hover:text-black dark:hover:text-white"
                >
                  {showConfirmPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingOwn}
              className="min-h-[40px] px-4 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-xs disabled:opacity-65"
            >
              {savingOwn ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {savingOwn
                  ? 'Menyimpan...'
                  : isSupabaseUser
                    ? 'Simpan Profil & Password Cloud'
                    : 'Simpan Username & Password'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
