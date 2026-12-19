import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Ya, Hapus',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 dark:bg-black/60 backdrop-blur-md"
    >
      <div className="animate-modal-in glass-panel rounded-2xl max-w-sm w-full p-6">
        <div className="w-10 h-10 rounded-xl bg-rose-500/12 dark:bg-rose-500/18 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3
          id="confirm-dialog-title"
          className="font-display font-bold text-base text-black dark:text-white"
        >
          {title}
        </h3>
        <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
          {message}
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium text-black dark:text-white glass-btn-secondary rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 border border-rose-400/50 shadow-[0_8px_20px_-6px_rgba(225,29,72,0.5),inset_0_1px_0_rgba(255,255,255,0.3)] rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
