import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  GraduationCap,
  HardDrive,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Moon,
  Shield,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import type { ThemeMode } from '../types/finance';
import {
  authenticateWithCredentials,
  hasPendingDefaultCredentials,
  type LocalAuthAccount,
} from '../utils/authStorage';
import { loadCustomIcon, loadCustomTitle } from '../utils/storage';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import {
  sendSupabasePasswordResetEmail,
  signInWithSupabaseEmail,
  signUpWithSupabaseEmail,
} from '../utils/supabaseSync';
import { BambooBackdrop } from './BambooBackdrop';

interface LoginScreenProps {
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  authLoading?: boolean;
  externalError?: string | null;
  onLoginSuccess: (account: LocalAuthAccount) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function LoginScreen({
  theme = 'dark',
  onToggleTheme,
  authLoading = false,
  externalError = null,
  onLoginSuccess,
  onNotify,
}: LoginScreenProps) {
  const customTitle = loadCustomTitle();
  const customIcon = loadCustomIcon();
  const supabaseAvailable = isSupabaseConfigured();

  const [authChannel, setAuthChannel] = useState<'cloud' | 'local'>(() =>
    supabaseAvailable ? 'cloud' : 'local'
  );
  const [cloudAction, setCloudAction] = useState<'signin' | 'signup' | 'forgot'>('signin');

  // Cloud state
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');

  // Shared / Local state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [defaultHints, setDefaultHints] = useState(() => hasPendingDefaultCredentials());

  useEffect(() => {
    setDefaultHints(hasPendingDefaultCredentials());
    const syncHints = () => setDefaultHints(hasPendingDefaultCredentials());
    window.addEventListener('auth-accounts-updated', syncHints);
    return () => window.removeEventListener('auth-accounts-updated', syncHints);
  }, [authLoading]);

  const handleChannelSwitch = (channel: 'cloud' | 'local') => {
    setAuthChannel(channel);
    setAuthError(null);
    setAuthInfo(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleCloudActionSwitch = (action: 'signin' | 'signup' | 'forgot') => {
    setCloudAction(action);
    setAuthError(null);
    setAuthInfo(null);
    setConfirmPassword('');
    if (action === 'forgot') {
      setPassword('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    if (authChannel === 'cloud' && supabaseAvailable) {
      const cleanEmail = email.trim();
      if (cloudAction === 'forgot') {
        if (!cleanEmail) {
          setAuthError('Masukkan alamat email akun Cloud yang ingin direset.');
          return;
        }
        setSubmitting(true);
        try {
          await sendSupabasePasswordResetEmail(cleanEmail);
          const msg = `Tautan atur ulang password telah dikirim ke ${cleanEmail}. Buka email Anda lalu klik tautannya.`;
          setAuthInfo(msg);
          setCloudAction('signin');
          setPassword('');
          onNotify(msg, 'success');
        } catch (err) {
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'Gagal mengirim tautan reset password.';
          setAuthError(msg);
          onNotify(msg, 'error');
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (!cleanEmail || !password) {
        setAuthError('Masukkan alamat email dan password Anda.');
        return;
      }
      if (cloudAction === 'signup') {
        if (password.length < 6) {
          setAuthError('Password minimal terdiri dari 6 karakter.');
          return;
        }
        if (password !== confirmPassword) {
          setAuthError('Konfirmasi password tidak cocok.');
          return;
        }
      }

      setSubmitting(true);
      try {
        if (cloudAction === 'signin') {
          const account = await signInWithSupabaseEmail(cleanEmail, password);
          onLoginSuccess(account);
        } else {
          const res = await signUpWithSupabaseEmail({
            email: cleanEmail,
            password,
            displayName: fullName.trim(),
          });
          if (res.account) {
            onLoginSuccess(res.account);
          } else if (res.needsEmailConfirmation) {
            const msg =
              'Akun berhasil dibuat! Silakan buka kotak masuk email Anda untuk konfirmasi sebelum masuk.';
            setAuthInfo(msg);
            setCloudAction('signin');
            setPassword('');
            setConfirmPassword('');
            onNotify(msg, 'success');
          }
        }
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memverifikasi akun cloud. Silakan coba lagi.';
        setAuthError(msg);
        onNotify(msg, 'error');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Local Offline Auth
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

  const isDefaultLogo = customIcon === '/sima-selaawi-logo.png';
  const isImageIcon =
    customIcon.startsWith('data:image/') ||
    customIcon.startsWith('http') ||
    customIcon.startsWith('/');

  const renderAppIcon = () => {
    if (isDefaultLogo) {
      return (
        <>
          <img
            src="/sima-selaawi-logo.png"
            alt="Logo SiMa Selaawi — Sistem Informasi Manajemen Sekolah Selaawi"
            className="w-full h-full object-contain dark:hidden"
          />
          <img
            src="/sima-selaawi-logo-dark.png"
            alt="Logo SiMa Selaawi — Sistem Informasi Manajemen Sekolah Selaawi"
            className="w-full h-full object-contain hidden dark:block"
          />
        </>
      );
    }
    if (isImageIcon) {
      return (
        <img
          src={customIcon}
          alt="Logo Aplikasi"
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
    authChannel === 'local' &&
    (defaultHints.adminDefaultActive || defaultHints.userDefaultActive);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 relative overflow-hidden">
      <BambooBackdrop target="login" />

      <div className="w-full flex items-center justify-end relative z-10 shrink-0 min-h-[36px]">
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Mode Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#5E0717]" aria-hidden="true" />
                <span>Mode Gelap</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="w-full max-w-md my-auto relative z-10 glass-panel rounded-2xl p-6 sm:p-8 shadow-[0_24px_56px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_56px_-14px_rgba(0,0,0,0.75)]">
        <div className="text-center mb-4">
          <div
            className={
              isDefaultLogo
                ? 'w-full max-w-[196px] sm:max-w-[224px] aspect-[3/2] flex items-center justify-center mx-auto mb-2 select-none'
                : `w-14 h-14 rounded-2xl shadow-md flex items-center justify-center mx-auto mb-3 overflow-hidden ${
                    isImageIcon
                      ? 'bg-transparent border border-slate-300/60 dark:border-white/20 p-0.5'
                      : 'bg-[#7F0D20] border border-[#F4A6B4]/30'
                  }`
            }
          >
            {renderAppIcon()}
          </div>
          {!isDefaultLogo && (
            <>
              <p className="text-xs font-semibold text-[#5E0717] dark:text-[#F4A6B4]">
                Sistem Informasi Manajemen Sekolah · Selaawi
              </p>
              <h1 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-[#F8FAFC] tracking-tight leading-snug mt-1">
                {customTitle}
              </h1>
            </>
          )}
          {isDefaultLogo && <h1 className="sr-only">{customTitle}</h1>}
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">
            {authChannel === 'cloud' && supabaseAvailable
              ? 'Masuk dengan akun Cloud Supabase agar data tersinkron otomatis antar perangkat.'
              : 'Masuk menggunakan username dan password untuk mengelola administrasi, kepegawaian, dan keuangan.'}
          </p>
        </div>

        {supabaseAvailable && !authLoading && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl glass-inset mb-5">
            <button
              type="button"
              onClick={() => handleChannelSwitch('cloud')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                authChannel === 'cloud'
                  ? 'bg-[#7F0D20] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cloud Multi-Perangkat</span>
            </button>
            <button
              type="button"
              onClick={() => handleChannelSwitch('local')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                authChannel === 'local'
                  ? 'glass-tab-active text-[#5E0717] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mode Lokal</span>
            </button>
          </div>
        )}

        {authLoading ? (
          <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-7 h-7 text-[#7F0D20] dark:text-[#F4A6B4] animate-spin" aria-hidden="true" />
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
              Menyiapkan sistem autentikasi...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {(authError || externalError) && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5"
              >
                <AlertCircle
                  className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{authError || externalError}</span>
              </div>
            )}

            {authInfo && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5"
              >
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{authInfo}</span>
              </div>
            )}

            {authChannel === 'cloud' && supabaseAvailable ? (
              <>
                {cloudAction === 'signup' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-fullname"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Nama Lengkap / Jabatan
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="login-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Contoh: Ropidin Nugraha, S.Pd"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Email Akun Cloud
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoFocus
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                      placeholder="nama@email.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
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
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {!(authChannel === 'cloud' && supabaseAvailable && cloudAction === 'forgot') && (
            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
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
                  autoComplete={
                    authChannel === 'cloud' && cloudAction === 'signup'
                      ? 'new-password'
                      : 'current-password'
                  }
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder={
                    authChannel === 'cloud' && cloudAction === 'signup'
                      ? 'Minimal 6 karakter'
                      : 'Masukkan password'
                  }
                  className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="w-10 h-10 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            )}

            {authChannel === 'cloud' && supabaseAvailable && cloudAction === 'signup' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="login-confirm-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Konfirmasi Password
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="Ulangi password"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] px-4 py-3 glass-btn-primary text-white rounded-xl text-sm font-semibold shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : authChannel === 'cloud' && cloudAction === 'signup' ? (
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? 'Memverifikasi...'
                  : authChannel === 'cloud' && cloudAction === 'forgot'
                    ? 'Kirim Link Reset Password'
                    : authChannel === 'cloud' && cloudAction === 'signup'
                      ? 'Daftar Akun Cloud'
                      : authChannel === 'cloud' && supabaseAvailable
                        ? 'Masuk & Sinkronkan Data'
                        : 'Masuk ke Sistem'}
              </span>
            </button>

            {authChannel === 'cloud' && supabaseAvailable && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    handleCloudActionSwitch(cloudAction === 'signin' ? 'signup' : 'signin')
                  }
                  className="text-slate-600 dark:text-slate-300 hover:text-[#5E0717] dark:hover:text-[#F4A6B4] transition-colors font-medium"
                >
                  {cloudAction === 'signin'
                    ? 'Belum punya akun cloud? Daftar Baru'
                    : 'Sudah punya akun cloud? Masuk di sini'}
                </button>
                {cloudAction !== 'forgot' && (
                  <button
                    type="button"
                    onClick={() => handleCloudActionSwitch('forgot')}
                    className="text-slate-600 dark:text-slate-300 hover:text-[#5E0717] dark:hover:text-[#F4A6B4] transition-colors font-medium"
                  >
                    Lupa Password?
                  </button>
                )}
              </div>
            )}

            {showDefaultHintBox && (
              <div className="pt-3 border-t border-slate-200 dark:border-[#263042] flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                <KeyRound
                  className="w-4 h-4 text-[#7F0D20] dark:text-[#F4A6B4] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-slate-800 dark:text-slate-200 font-medium">
                    Kredensial login awal (wajib diganti saat login pertama):
                  </p>
                  <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {defaultHints.adminDefaultActive && (
                      <span>
                        Admin: <span className="font-semibold text-slate-900 dark:text-white">admin</span> /{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">admin</span>
                      </span>
                    )}
                    {defaultHints.adminDefaultActive &&
                      defaultHints.userDefaultActive && (
                        <span className="mx-1.5 text-slate-400 dark:text-slate-500">·</span>
                      )}
                    {defaultHints.userDefaultActive && (
                      <span>
                        Sekolah: <span className="font-semibold text-slate-900 dark:text-white">NPSN</span> /{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">user</span>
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
        <p className="text-xs text-slate-600 dark:text-slate-400">
          © 2026 Anamsel Creative Studio. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
