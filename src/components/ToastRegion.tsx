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
      className="fixed bottom-24 right-4 md:bottom-5 md:right-5 z-[150] flex flex-col gap-2 pointer-events-none no-print"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === 'error';
        return (
          <div
            key={toast.id}
            className={`animate-toast-in pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border backdrop-blur-xl text-xs sm:text-sm font-medium ${
              isError
                ? 'bg-rose-600/95 dark:bg-[#261314]/95 text-white border-rose-300/50 dark:border-rose-500/60 shadow-[0_12px_32px_-8px_rgba(225,29,72,0.4)]'
                : 'bg-white/95 dark:bg-[#141923]/95 text-[#0F172A] dark:text-[#F1F5F9] border-slate-200 dark:border-[#96142B]/60 shadow-[0_12px_32px_-8px_rgba(11,14,20,0.45)]'
            }`}
          >
            {isError ? (
              <XCircle className="w-4 h-4 text-rose-200 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#7F0D20] dark:text-[#F4A6B4] shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
