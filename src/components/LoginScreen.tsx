import { useState } from 'react';
import { Lock, Phone, ShieldCheck, User } from 'lucide-react';
import { loadAuthConfig, saveAuthConfig, setUserLoggedIn } from '../utils/authStorage';
import { loadCustomIcon, loadCustomTitle } from '../utils/storage';
import { Building2, GraduationCap, Award, BookOpen, Landmark, Shield } from 'lucide-react';
import { BambooBackdrop } from './BambooBackdrop';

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
    <div className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 relative overflow-hidden">
      <BambooBackdrop forceDark target="login" />

      {/* Spacer for vertical balance */}
      <div className="w-full h-1 shrink-0 pointer-events-none" aria-hidden="true" />

      <div className="w-full max-w-md my-auto relative z-10 rounded-2xl p-6 sm:p-7 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.9)] border-[1.5px] border-[#E05A2B]/80 bg-[#121721]/95 backdrop-blur-md">
        {/* Reference-style top alert/system header bar */}
        <div className="mb-6 rounded-xl bg-[#261314] border border-[#E05A2B]/75 px-3.5 py-2 flex items-center justify-center gap-2 text-[#FED7AA]">
          <ShieldCheck className="w-4 h-4 text-[#FB923C] shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider truncate">
            PORTAL SISTEM · DISDIK SELAAWI
          </span>
        </div>

        <div className="text-center mb-7">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F97316] to-[#C2410C] shadow-[0_8px_24px_-6px_rgba(224,90,43,0.65)] border border-[#FB923C]/50 flex items-center justify-center mx-auto mb-4 overflow-hidden">
            {renderAppIcon()}
          </div>
          <h1 className="font-display font-bold text-base sm:text-lg text-[#F8FAFC] tracking-tight leading-snug">
            {customTitle}
          </h1>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#FBBF24] mt-1.5">
            OTENTIKASI AKSES ADMINISTRATOR
          </p>
        </div>

        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#FB923C]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username (default: admin)"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl bg-[#0D1118] border border-[#2A3346] text-[#F1F5F9] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]/35 focus:border-[#F97316]"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#FB923C]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password (default: admin)"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl bg-[#0D1118] border border-[#2A3346] text-[#F1F5F9] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#F97316]/35 focus:border-[#F97316]"
              />
            </div>
            <div className="flex justify-end mt-1.5">
              <button
                type="button"
                onClick={() => {
                  setGeneratedResetPass(null);
                  setForgotInput('');
                  setShowForgotModal(true);
                }}
                className="font-mono text-xs text-[#FBBF24] hover:text-[#FDE68A] hover:underline"
              >
                Lupa Password?
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-3 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-mono font-bold uppercase tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Masuk Sistem</span>
          </button>
        </form>
      </div>

      {/* Footer Copyright */}
      <footer className="relative z-10 pt-3 pb-1 text-center">
        <p className="font-mono text-xs text-slate-400 tracking-wide">
          © 2026 Anamsel Creative Studio. All rights reserved.
        </p>
      </footer>

      {showForgotModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowForgotModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090D]/85 backdrop-blur-md p-4 overflow-y-auto"
        >
          <div className="w-full max-w-md rounded-2xl p-6 bg-[#121721] border border-[#E05A2B]/65 shadow-2xl">
            <h3 className="font-display font-bold text-base text-white mb-1">
              Reset Password
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Masukkan Nomor HP atau Email terdaftar untuk menggenerate password baru secara otomatis.
            </p>

            <form onSubmit={handleGenerateReset} className="space-y-4">
              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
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
                <div className="p-3.5 rounded-xl bg-[#261314] border border-[#E05A2B]/60 text-[#FED7AA] text-xs space-y-1">
                  <p className="font-semibold text-[#FBBF24]">Password Baru Berhasil Digenerate:</p>
                  <p className="font-mono font-bold text-sm text-white select-all">{generatedResetPass}</p>
                  <p className="text-[11px] opacity-80">Gunakan password di atas untuk masuk ke sistem.</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="px-4 py-2 glass-btn-secondary rounded-xl text-xs font-mono font-medium text-white cursor-pointer"
                >
                  Tutup
                </button>
                {!generatedResetPass && (
                  <button
                    type="submit"
                    className="px-4 py-2 glass-btn-primary text-white rounded-xl text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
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
