import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ProfilSekolahItem } from '../types/finance';
import {
  adminResetAccountPassword,
  createManagedAccount,
  deleteManagedAccount,
  listAuthAccounts,
  updateManagedAccountScope,
  updateOwnCredentials,
  type AppUserRole,
  type LocalAuthAccount,
} from '../utils/authStorage';
import { normalizeSchoolKey } from '../utils/schoolMasterSync';

interface AccountCredentialsSectionProps {
  currentAccount: LocalAuthAccount;
  profilSekolahList?: ProfilSekolahItem[];
  onAccountUpdated: (updated: LocalAuthAccount) => void;
  onLogActivity?: (action: string, detail: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function AccountCredentialsSection({
  currentAccount,
  profilSekolahList = [],
  onAccountUpdated,
  onLogActivity,
  onNotify,
}: AccountCredentialsSectionProps) {
  const isAdmin = currentAccount.role === 'admin';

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

  // --- Admin Account Management State ---
  const [accounts, setAccounts] = useState<LocalAuthAccount[]>(() => listAuthAccounts());
  const [addDisplayName, setAddDisplayName] = useState('');
  const [addUsername, setAddUsername] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addRole, setAddRole] = useState<AppUserRole>('operator');
  const [addSchool, setAddSchool] = useState('');
  const [addRequireFirstChange, setAddRequireFirstChange] = useState(true);
  const [creatingAccount, setCreatingAccount] = useState(false);

  const [resettingAccountId, setResettingAccountId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetRequireChange, setResetRequireChange] = useState(true);

  const refreshAccounts = useCallback(() => {
    setAccounts(listAuthAccounts());
  }, []);

  useEffect(() => {
    refreshAccounts();
    window.addEventListener('auth-accounts-updated', refreshAccounts);
    return () => window.removeEventListener('auth-accounts-updated', refreshAccounts);
  }, [refreshAccounts]);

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

  const handleSaveOwnCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnError(null);

    if (!currentPassword) {
      setOwnError('Masukkan password Anda saat ini untuk verifikasi.');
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
      refreshAccounts();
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

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAccount(true);
    try {
      const created = await createManagedAccount({
        username: addUsername,
        password: addPassword,
        displayName: addDisplayName || addUsername,
        role: addRole,
        assignedSchool: addRole === 'operator' ? addSchool : '',
        requireChangeOnFirstLogin: addRequireFirstChange,
      });
      setAddDisplayName('');
      setAddUsername('');
      setAddPassword('');
      setAddSchool('');
      refreshAccounts();
      onLogActivity?.(
        'Tambah Akun Login',
        `Akun @${created.username} (${created.role === 'admin' ? 'Admin' : created.assignedSchool || 'Operator'}) ditambahkan`
      );
      onNotify(`Akun @${created.username} berhasil ditambahkan.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menambahkan akun baru.',
        'error'
      );
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleChangeAccountSchool = (acc: LocalAuthAccount, nextSchool: string) => {
    try {
      const updated = updateManagedAccountScope(acc.id, acc.role, nextSchool);
      refreshAccounts();
      if (updated.id === currentAccount.id) {
        onAccountUpdated(updated);
      }
      onNotify(
        nextSchool
          ? `Akses @${acc.username} dibatasi ke sekolah ${nextSchool}.`
          : `Akses @${acc.username} diubah menjadi Semua Sekolah.`,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memperbarui sekolah akun.',
        'error'
      );
    }
  };

  const handleAdminResetPassword = async (acc: LocalAuthAccount) => {
    if (!resetPasswordValue) {
      onNotify('Masukkan password baru terlebih dahulu.', 'error');
      return;
    }
    try {
      await adminResetAccountPassword(acc.id, resetPasswordValue, resetRequireChange);
      setResettingAccountId(null);
      setResetPasswordValue('');
      refreshAccounts();
      onLogActivity?.(
        'Reset Password Akun',
        `Admin mereset password untuk akun @${acc.username}`
      );
      onNotify(`Password untuk @${acc.username} berhasil diperbarui.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mereset password akun.',
        'error'
      );
    }
  };

  const handleDeleteAccount = (acc: LocalAuthAccount) => {
    try {
      deleteManagedAccount(acc.id, currentAccount.id);
      refreshAccounts();
      onLogActivity?.('Hapus Akun Login', `Akun @${acc.username} dihapus`);
      onNotify(`Akun @${acc.username} berhasil dihapus.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menghapus akun pengguna.',
        'error'
      );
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
          <KeyRound className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
            Akun Login, Username &amp; Password
          </h3>
        </div>
        <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
          <span>@{currentAccount.username}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-semibold text-[#C2410C] dark:text-[#FB923C]">
            {isAdmin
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
            Ubah Username &amp; Password Anda
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Perbarui username, nama tampilan, dan password login akun yang sedang aktif.
          </p>
        </div>

        {currentAccount.mustChangeDefaultCredentials && (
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
                Password Baru
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="settings-new-pw"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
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
                  required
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
              <span>{savingOwn ? 'Menyimpan...' : 'Simpan Username & Password'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Kelola Daftar Akun Pengguna (Khusus Admin) */}
      {isAdmin && (
        <div className="px-6 py-5 space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-black dark:text-white flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span>Kelola Akun Login Pengguna &amp; Sekolah</span>
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Buat akun username &amp; password untuk operator atau admin lain, atur pembatasan per sekolah dari Profil Sekolah, atau reset password akun pengguna.
            </p>
          </div>

          <form onSubmit={handleCreateAccount} className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
              <input
                type="text"
                required
                value={addDisplayName}
                onChange={(e) => setAddDisplayName(e.target.value)}
                placeholder="Nama tampilan (misal: Operator SDN 1)"
                className="md:col-span-3 min-h-[40px] px-3 py-2 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <input
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={addUsername}
                onChange={(e) => setAddUsername(e.target.value)}
                placeholder="Username"
                className="md:col-span-2 min-h-[40px] px-3 py-2 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <input
                type="password"
                required
                value={addPassword}
                onChange={(e) => setAddPassword(e.target.value)}
                placeholder="Password (min. 6)"
                className="md:col-span-2 min-h-[40px] px-3 py-2 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <select
                aria-label="Peran akun"
                value={addRole}
                onChange={(e) => {
                  const next = e.target.value === 'admin' ? 'admin' : 'operator';
                  setAddRole(next);
                  if (next === 'admin') setAddSchool('');
                }}
                className="md:col-span-2 min-h-[40px] px-2.5 py-2 text-xs font-semibold glass-input rounded-xl text-black dark:text-white focus:outline-none"
              >
                <option value="operator">Pengguna / Operator</option>
                <option value="admin">Admin</option>
              </select>
              <select
                aria-label="Batasan sekolah akun baru"
                value={addRole === 'admin' ? '' : addSchool}
                disabled={addRole === 'admin'}
                onChange={(e) => setAddSchool(e.target.value)}
                className="md:col-span-3 min-h-[40px] px-2.5 py-2 text-xs font-semibold glass-input rounded-xl text-black dark:text-white focus:outline-none disabled:opacity-60"
              >
                <option value="">Semua Sekolah (Akses Penuh)</option>
                {schoolOptions.map((namaSekolah) => (
                  <option key={namaSekolah} value={namaSekolah}>
                    {namaSekolah}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addRequireFirstChange}
                  onChange={(e) => setAddRequireFirstChange(e.target.checked)}
                  className="rounded accent-[#EA580C]"
                />
                <span>Tampilkan popup ganti username &amp; password saat login pertama akun ini</span>
              </label>

              <button
                type="submit"
                disabled={creatingAccount}
                className="min-h-[38px] px-4 py-1.5 glass-btn-primary text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{creatingAccount ? 'Menambahkan...' : 'Tambah Akun'}</span>
              </button>
            </div>
          </form>

          <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#263042]">
            {accounts.map((acc) => {
              const isSelf = acc.id === currentAccount.id;
              const currentSchool = acc.assignedSchool ?? '';
              const hasCustomSchool =
                Boolean(currentSchool) &&
                !schoolOptions.some(
                  (s) => normalizeSchoolKey(s) === normalizeSchoolKey(currentSchool)
                );

              return (
                <div key={acc.id} className="px-4 py-3 space-y-2.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0 flex items-center gap-2 flex-wrap">
                      <ShieldCheck
                        className={`w-3.5 h-3.5 shrink-0 ${
                          acc.role === 'admin'
                            ? 'text-[#EA580C] dark:text-[#FB923C]'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-black dark:text-white truncate">
                        {acc.displayName}
                      </span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        @{acc.username}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-semibold text-[#C2410C] dark:text-[#FB923C]">
                        {acc.role === 'admin' ? 'Admin' : 'Operator'}
                      </span>
                      {acc.mustChangeDefaultCredentials && (
                        <>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            Perlu ganti default
                          </span>
                        </>
                      )}
                      {isSelf && (
                        <>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            Sedang aktif
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 justify-end">
                      {acc.role === 'operator' ? (
                        <select
                          aria-label={`Sekolah untuk @${acc.username}`}
                          value={currentSchool}
                          onChange={(e) => handleChangeAccountSchool(acc, e.target.value)}
                          className="min-h-[32px] max-w-[230px] px-2.5 py-1 text-[11px] font-medium glass-input rounded-lg text-black dark:text-white focus:outline-none"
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
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 px-1.5">
                          Akses Penuh
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (resettingAccountId === acc.id) {
                            setResettingAccountId(null);
                            setResetPasswordValue('');
                          } else {
                            setResettingAccountId(acc.id);
                            setResetPasswordValue('');
                            setResetRequireChange(true);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg glass-btn-secondary text-black dark:text-white inline-flex items-center gap-1 text-[11px] font-medium"
                        title={`Reset password @${acc.username}`}
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset Password</span>
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount(acc)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 transition-colors"
                          title={`Hapus akun @${acc.username}`}
                          aria-label={`Hapus akun @${acc.username}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {resettingAccountId === acc.id && (
                    <div className="pt-2.5 border-t border-slate-200 dark:border-[#263042] flex flex-col sm:flex-row sm:items-center gap-2">
                      <input
                        type="password"
                        value={resetPasswordValue}
                        onChange={(e) => setResetPasswordValue(e.target.value)}
                        placeholder={`Password baru untuk @${acc.username} (min. 6)`}
                        className="flex-1 min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white focus:outline-none"
                      />
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                        <input
                          type="checkbox"
                          checked={resetRequireChange}
                          onChange={(e) => setResetRequireChange(e.target.checked)}
                          className="rounded accent-[#EA580C]"
                        />
                        <span>Minta ganti saat login</span>
                      </label>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void handleAdminResetPassword(acc);
                          }}
                          className="min-h-[34px] px-3 py-1 glass-btn-primary text-white rounded-lg text-[11px] font-semibold"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResettingAccountId(null);
                            setResetPasswordValue('');
                          }}
                          className="min-h-[34px] px-2.5 py-1 glass-btn-secondary text-slate-700 dark:text-slate-300 rounded-lg text-[11px]"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
