import { CheckCircle2, X, XCircle } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'success' | 'error';
}

interface ToastRegionProps {
  toasts: ToastItem[];
  onDismiss?: (id: string) => void;
}

export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  if (toasts.length === 0) return null;

  const visibleToasts = toasts.slice(-2);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[4.5rem] left-1/2 -translate-x-1/2 z-[150] flex flex-col items-center gap-1.5 w-[min(calc(100vw-1.5rem),28rem)] pointer-events-none no-print"
    >
      {visibleToasts.map((toast) => {
        const isError = toast.variant === 'error';
        return (
          <div
            key={toast.id}
            className={`animate-toast-in pointer-events-auto inline-flex items-center gap-2 max-w-full px-3.5 py-2 rounded-full border backdrop-blur-xl text-xs font-medium shadow-md transition-all ${
              isError
                ? 'bg-rose-600/95 dark:bg-[#381722]/95 text-white dark:text-[#FECDD3] border-rose-300/60 dark:border-[#FB7185]/70'
                : 'bg-white/92 dark:bg-[#1C2631]/92 text-[#101418] dark:text-[#F4F6F8] border-slate-200/90 dark:border-[#4BE3F2]/45'
            }`}
          >
            {isError ? (
              <XCircle
                className="w-3.5 h-3.5 text-rose-100 dark:text-[#FB7185] shrink-0"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="leading-snug truncate">{toast.message}</span>
            {onDismiss && (
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Tutup notifikasi"
                className={`ml-0.5 -mr-1 w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                  isError
                    ? 'text-white/80 hover:text-white hover:bg-white/15'
                    : 'text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10'
                }`}
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
