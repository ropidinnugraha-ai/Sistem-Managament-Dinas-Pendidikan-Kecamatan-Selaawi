import { useState } from 'react';
import { Fingerprint, KeyRound, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { loadAuthConfig, saveAuthConfig, setUserLoggedIn } from '../utils/authStorage';
import { loadCustomIcon, loadCustomTitle } from '../utils/storage';
import { Building2, GraduationCap, Award, BookOpen, Landmark, Shield } from 'lucide-react';
import { verifyDeviceBiometric } from '../utils/biometricAuth';

interface LoginScreenProps {
  onLoginSuccess: () => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function LoginScreen({ onLoginSuccess, onNotify }: LoginScreenProps) {
  const auth = loadAuthConfig();
  const customTitle = loadCustomTitle();
  const customIcon = loadCustomIcon();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotInput, setForgotInput] = useState('');
  const [generatedResetPass, setGeneratedResetPass] = useState<string | null>(null);
  const [isScanningFingerprint, setIsScanningFingerprint] = useState(false);
  const [scanStatus, setScanStatus] = useState<string>('Menghubungkan ke sensor...');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() === auth.username && password === auth.passwordHash) {
      setUserLoggedIn(true);
      onNotify('Login berhasil. Selamat datang!', 'success');
      onLoginSuccess();
    } else {
      onNotify('Username atau password salah (default: admin / admin).', 'error');
    }
  };

  const handleFingerprintLogin = async () => {
    if (!auth.hasFingerprint) {
      onNotify('Sidik jari (fingerprint) belum didaftarkan di menu Pengaturan.', 'error');
      return;
    }

    setIsScanningFingerprint(true);
    setScanStatus('Tempelkan jari Anda pada sensor sidik jari perangkat...');

    try {
      const res = await verifyDeviceBiometric();
      if (res.success) {
        setScanStatus('Sidik jari terverifikasi! Membuka sistem...');
        setTimeout(() => {
          setIsScanningFingerprint(false);
          setUserLoggedIn(true);
          onNotify(res.message, 'success');
          onLoginSuccess();
        }, 500);
      } else {
        setIsScanningFingerprint(false);
        onNotify(res.message, 'error');
      }
    } catch {
      setIsScanningFingerprint(false);
      onNotify('Pemindaian sidik jari dibatalkan atau gagal.', 'error');
    }
  };

  const handleGenerateReset = (e: React.FormEvent) => {
    e.preventDefault();
    const query = forgotInput.trim().toLowerCase();
    if (!query) {
      onNotify('Masukkan nomor HP atau email yang terdaftar.', 'error');
      return;
    }
    if (query === auth.hp.toLowerCase() || query === auth.email.toLowerCase()) {
      const newPass = `slw@${Math.floor(1000 + Math.random() * 9000)}`;
      setGeneratedResetPass(newPass);
      // Automatically update password
      saveAuthConfig({
        ...auth,
        passwordHash: newPass,
      });
      onNotify('Password baru berhasil digenerate!', 'success');
    } else {
      onNotify('Nomor HP atau Email tidak ditemukan di sistem.', 'error');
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

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 bg-slate-950 relative overflow-hidden">
      {/* Decorative background gradients */}
      <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-blue-600/20 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-0 -right-40 w-[600px] h-[600px] rounded-full bg-indigo-600/18 blur-[140px] pointer-events-none" />

      {/* Spacer for vertical balance */}
      <div className="w-full h-1 shrink-0 pointer-events-none" aria-hidden="true" />

      <div className="w-full max-w-md my-auto relative z-10 glass-panel rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/10 bg-slate-900/85 backdrop-blur-xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg flex items-center justify-center mx-auto mb-4 overflow-hidden">
            {renderAppIcon()}
          </div>
          <h1 className="font-display font-bold text-lg sm:text-xl text-white tracking-tight leading-snug">
            {customTitle}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Silakan login untuk mengakses sistem manajemen
          </p>
        </div>

        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username (default: admin)"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm glass-input rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setGeneratedResetPass(null);
                  setForgotInput('');
                  setShowForgotModal(true);
                }}
                className="text-xs text-blue-400 hover:underline"
              >
                Lupa Password?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password (default: admin)"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm glass-input rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-3 glass-btn-primary text-white rounded-xl text-sm font-semibold shadow-md flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Masuk Sistem</span>
          </button>
        </form>

        {auth.hasFingerprint && (
          <div className="mt-5 pt-5 border-t border-white/10 text-center">
            <p className="text-xs text-slate-400 mb-3">Atau masuk cepat dengan biometrik</p>
            <button
              type="button"
              onClick={handleFingerprintLogin}
              className="w-full min-h-[44px] px-4 py-2.5 glass-btn-secondary rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2.5 hover:bg-white/10 transition-colors"
            >
              <Fingerprint className="w-5 h-5 text-blue-400" />
              <span>Login dengan Fingerprint (Sidik Jari)</span>
            </button>
          </div>
        )}
      </div>

      {/* Footer Copyright */}
      <footer className="relative z-10 pt-3 pb-1 text-center">
        <p className="text-xs sm:text-[13px] text-slate-400 font-medium tracking-wide">
          @Copyright Ropidin Nugraha S
        </p>
      </footer>

      {/* Biometric Scanning Overlay Dialog */}
      {isScanningFingerprint && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-in fade-in duration-200"
        >
          <div className="w-full max-w-sm glass-panel rounded-3xl p-6 sm:p-7 bg-slate-900/90 border border-white/15 shadow-2xl text-center space-y-4">
            <div className="relative mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500/20 to-indigo-600/20 border border-blue-500/40 flex items-center justify-center">
              <span className="absolute inset-0 rounded-2xl bg-blue-500/20 animate-ping opacity-75" />
              <Fingerprint className="w-10 h-10 text-blue-400 relative z-10 animate-pulse" />
            </div>

            <div>
              <h3 className="font-display font-bold text-base sm:text-lg text-white">
                Memindai Sidik Jari
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {scanStatus}
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-200">
              Gunakan sensor sidik jari perangkat (Touch ID, Windows Hello, atau sensor fingerprint HP/laptop)
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsScanningFingerprint(false)}
                className="w-full py-2 px-4 rounded-xl glass-btn-secondary text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {showForgotModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForgotModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 overflow-y-auto"
        >
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 bg-slate-900 border border-white/10 shadow-2xl">
            <h3 className="font-display font-bold text-base text-white mb-1">
              Reset Password
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Masukkan Nomor HP atau Email terdaftar untuk menggenerate password baru secara otomatis.
            </p>

            <form onSubmit={handleGenerateReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nomor HP atau Email
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={forgotInput}
                    onChange={(e) => setForgotInput(e.target.value)}
                    placeholder="081234... atau email@domain.com"
                    className="w-full min-h-[40px] pl-10 pr-3 py-2 text-sm glass-input rounded-xl text-white placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              </div>

              {generatedResetPass && (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs space-y-1">
                  <p className="font-semibold">Password Baru Berhasil Digenerate:</p>
                  <p className="font-mono font-bold text-sm select-all">{generatedResetPass}</p>
                  <p className="text-[11px] opacity-80">Gunakan password di atas untuk masuk ke sistem.</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="px-4 py-2 glass-btn-secondary rounded-xl text-xs font-medium text-white"
                >
                  Tutup
                </button>
                {!generatedResetPass && (
                  <button
                    type="submit"
                    className="px-4 py-2 glass-btn-primary text-white rounded-xl text-xs font-semibold"
                  >
                    Generate Password
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
