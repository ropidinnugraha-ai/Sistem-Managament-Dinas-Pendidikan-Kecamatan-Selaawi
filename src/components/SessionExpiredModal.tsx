import { createPortal } from 'react-dom';
import { Clock, LogIn, X } from 'lucide-react';

interface SessionExpiredModalProps {
  open: boolean;
  onClose: () => void;
}

export function SessionExpiredModal({ open, onClose }: SessionExpiredModalProps) {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="animate-backdrop-in fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
    >
      <div className="animate-modal-in relative w-full max-w-sm glass-panel rounded-2xl p-6 shadow-[0_24px_56px_-14px_rgba(15,23,42,0.45)] dark:shadow-[0_24px_56px_-14px_rgba(0,0,0,0.85)] border border-rose-500/30 dark:border-rose-400/25 text-center space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
        <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <Clock className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2
            id="session-expired-title"
            className="font-display font-bold text-lg text-slate-900 dark:text-white"
          >
            Sesi Telah Berakhir
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Aplikasi tidak dioperasikan selama lebih dari 2 jam. Demi keamanan
            data, silakan masuk kembali ke akun Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] px-4 py-2.5 glass-btn-primary rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Halaman Login</span>
        </button>
      </div>
    </div>,
    document.body
  );
}
