import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  LogIn,
  Shield,
  User,
} from 'lucide-react';
import {
  authenticateWithCredentials,
  hasPendingDefaultCredentials,
  type LocalAuthAccount,
} from '../utils/authStorage';
import { loadCustomIcon, loadCustomTitle } from '../utils/storage';
import { BambooBackdrop } from './BambooBackdrop';

interface LoginScreenProps {
  authLoading?: boolean;
  onLoginSuccess: (account: LocalAuthAccount) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function LoginScreen({
  authLoading = false,
  onLoginSuccess,
  onNotify,
}: LoginScreenProps) {
  const customTitle = loadCustomTitle();
  const customIcon = loadCustomIcon();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [defaultHints, setDefaultHints] = useState(() => hasPendingDefaultCredentials());

  useEffect(() => {
    setDefaultHints(hasPendingDefaultCredentials());
    const syncHints = () => setDefaultHints(hasPendingDefaultCredentials());
    window.addEventListener('auth-accounts-updated', syncHints);
    return () => window.removeEventListener('auth-accounts-updated', syncHints);
  }, [authLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const cleanedUser = username.trim();
    if (!cleanedUser || !password) {
      const msg = 'Masukkan username dan password Anda.';
      setAuthError(msg);
      return;
    }

    setSubmitting(true);
    try {
      const account = await authenticateWithCredentials(cleanedUser, password);
      if (!account) {
        const msg = 'Username atau password tidak sesuai. Silakan periksa kembali.';
        setAuthError(msg);
        onNotify(msg, 'error');
        return;
      }

      onLoginSuccess(account);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal memverifikasi login. Silakan coba lagi.';
      setAuthError(msg);
      onNotify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderAppIcon = () => {
    if (customIcon.startsWith('data:image/') || customIcon.startsWith('http')) {
      return (
        <img
          src={customIcon}
          alt="Icon Aplikasi"
          className="w-full h-full object-cover rounded-2xl"
        />
      );
    }
    const props = { className: 'w-8 h-8 text-white', 'aria-hidden': true };
    switch (customIcon) {
      case 'graduation':
        return <GraduationCap {...props} />;
      case 'award':
        return <Award {...props} />;
      case 'shield':
        return <Shield {...props} />;
      case 'book':
        return <BookOpen {...props} />;
      case 'landmark':
        return <Landmark {...props} />;
      default:
        return <Building2 {...props} />;
    }
  };

  const showDefaultHintBox =
    defaultHints.adminDefaultActive || defaultHints.userDefaultActive;

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 relative overflow-hidden">
      <BambooBackdrop forceDark target="login" />

      <div className="w-full h-1 shrink-0 pointer-events-none" aria-hidden="true" />

      <div className="w-full max-w-md my-auto relative z-10 rounded-2xl p-6 sm:p-8 shadow-2xl border border-[#263042] bg-[#121721]/95 backdrop-blur-md">
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[#EA580C] border border-[#FB923C]/30 shadow-md flex items-center justify-center mx-auto mb-4 overflow-hidden">
            {renderAppIcon()}
          </div>
          <p className="text-xs font-medium text-[#FB923C]">
            Portal Administrasi · Disdik Kecamatan Selaawi
          </p>
          <h1 className="font-display font-bold text-lg sm:text-xl text-[#F8FAFC] tracking-tight leading-snug mt-1">
            {customTitle}
          </h1>
          <p className="text-xs text-slate-400 mt-1.5">
            Masuk menggunakan username dan password untuk mengelola administrasi, kepegawaian, dan keuangan.
          </p>
        </div>

        {authLoading ? (
          <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-7 h-7 text-[#FB923C] animate-spin" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-slate-200">
              Menyiapkan sistem autentikasi...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200 flex items-start gap-2.5"
              >
                <AlertCircle
                  className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{authError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-200"
              >
                Username
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="Masukkan username atau NPSN sekolah"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#0B0E14]/90 border border-[#263042] focus:border-[#FB923C] text-sm text-white placeholder:text-slate-500 focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-200"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="Masukkan password"
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl bg-[#0B0E14]/90 border border-[#263042] focus:border-[#FB923C] text-sm text-white placeholder:text-slate-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="w-10 h-10 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-400 hover:text-white transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] px-4 py-3 glass-btn-primary text-white rounded-xl text-sm font-semibold shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
            </button>

            {showDefaultHintBox && (
              <div className="pt-3 border-t border-[#263042] flex items-start gap-2.5 text-[11px] text-slate-400 leading-relaxed">
                <KeyRound
                  className="w-4 h-4 text-[#FB923C] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-slate-300 font-medium">
                    Kredensial login awal (wajib diganti saat login pertama):
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {defaultHints.adminDefaultActive && (
                      <span>
                        Admin: <span className="text-white">admin</span> /{' '}
                        <span className="text-white">admin</span>
                      </span>
                    )}
                    {defaultHints.adminDefaultActive &&
                      defaultHints.userDefaultActive && (
                        <span className="mx-1.5 text-slate-600">·</span>
                      )}
                    {defaultHints.userDefaultActive && (
                      <span>
                        Sekolah: <span className="text-white">NPSN</span> /{' '}
                        <span className="text-white">user</span>
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}
          </form>
        )}
      </div>

      <footer className="relative z-10 pt-3 pb-1 text-center">
        <p className="text-xs text-slate-500">
          © 2026 Anamsel Creative Studio. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
