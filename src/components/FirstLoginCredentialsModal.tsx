import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  User,
} from 'lucide-react';
import {
  updateOwnCredentials,
  type LocalAuthAccount,
} from '../utils/authStorage';

interface FirstLoginCredentialsModalProps {
  open: boolean;
  account: LocalAuthAccount;
  onUpdated: (updatedAccount: LocalAuthAccount) => void;
  onDismissForNow: () => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function FirstLoginCredentialsModal({
  open,
  account,
  onUpdated,
  onDismissForNow,
  onNotify,
}: FirstLoginCredentialsModalProps) {
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!newUsername.trim()) {
      setErrorMsg('Username baru wajib diisi.');
      return;
    }
    if (!newPassword) {
      setErrorMsg('Password baru wajib diisi.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateOwnCredentials({
        accountId: account.id,
        requireCurrentPassword: false,
        newUsername: newUsername.trim(),
        newPassword,
      });
      onUpdated(updated);
      onNotify(
        `Username (@${updated.username}) dan password baru berhasil disimpan!`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memperbarui username dan password.';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-login-cred-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 dark:bg-black/80 backdrop-blur-md overflow-y-auto"
    >
      <div className="animate-modal-in relative glass-panel rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl my-8">
        <div className="flex items-start gap-3 pb-4 border-b border-slate-200 dark:border-[#4B6073]">
          <div className="w-10 h-10 rounded-xl bg-[#0A7B8A] dark:bg-[#143640] text-white dark:text-[#4BE3F2] border border-[#075A66] dark:border-[#4BE3F2] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3
              id="first-login-cred-title"
              className="font-display font-bold text-base sm:text-lg text-black dark:text-white leading-snug"
            >
              Ganti Username &amp; Password Default
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Login pertama menggunakan akun bawaan{' '}
              <span className="font-mono font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                @{account.username}
              </span>{' '}
              ({account.role === 'admin' ? 'Administrator' : 'Pengguna / Operator'}).
            </p>
          </div>
        </div>

        <div className="mt-4 p-3 rounded-xl border border-amber-500/35 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <p className="leading-relaxed">
            Demi keamanan data sekolah dan instansi, silakan buat <strong>username</strong> dan{' '}
            <strong>password baru</strong> pengganti kredensial default sebelum melanjutkan.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="first-login-username"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Username Baru <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User
                className="w-3.5 h-3.5 text-slate-400 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="first-login-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder={`Contoh: ${account.role === 'admin' ? 'admin_selaawi' : 'operator_sdn1'}`}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Minimal 3 karakter (huruf, angka, titik, _ atau -), tidak boleh sama dengan "{account.username}".
            </p>
          </div>

          <div>
            <label
              htmlFor="first-login-password"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Password Baru <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock
                className="w-3.5 h-3.5 text-slate-400 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="first-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full min-h-[40px] pl-9 pr-10 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-300 hover:text-black dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="first-login-confirm"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Konfirmasi Password Baru <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Lock
                className="w-3.5 h-3.5 text-slate-400 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="first-login-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang password baru"
                className="w-full min-h-[40px] pl-9 pr-10 rounded-xl glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                className="w-9 h-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-400 hover:text-black dark:hover:text-white"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onDismissForNow}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium glass-btn-secondary text-slate-700 dark:text-slate-300"
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold glass-btn-primary inline-flex items-center justify-center gap-2 shadow-xs disabled:opacity-65"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{saving ? 'Menyimpan...' : 'Simpan Username & Password'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
