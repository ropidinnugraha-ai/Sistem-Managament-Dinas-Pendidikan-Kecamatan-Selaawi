import { createPortal } from 'react-dom';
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
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="animate-backdrop-in fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-black/70 backdrop-blur-md"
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
            className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold glass-btn-danger rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1C2631]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
