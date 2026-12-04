import { CheckCircle2, XCircle } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  variant: 'success' | 'error';
}

interface ToastRegionProps {
  toasts: ToastItem[];
}

export function ToastRegion({ toasts }: ToastRegionProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none no-print"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border backdrop-blur-xl text-xs sm:text-sm font-medium ${
              isError
                ? 'bg-rose-600/85 dark:bg-rose-900/85 text-white border-rose-300/50 dark:border-rose-400/30 shadow-[0_12px_32px_-8px_rgba(225,29,72,0.4)]'
                : 'bg-white/85 dark:bg-slate-900/85 text-black dark:text-white border-white/90 dark:border-white/15 shadow-[0_12px_32px_-8px_rgba(30,58,138,0.22)]'
            }`}
          >
            {isError ? (
              <XCircle className="w-4 h-4 text-rose-100 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
