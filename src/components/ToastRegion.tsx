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
                ? 'bg-rose-600/95 dark:bg-[#381722]/96 text-white dark:text-[#FECDD3] border-rose-300/50 dark:border-[#FB7185] shadow-[0_12px_32px_-8px_rgba(225,29,72,0.45)]'
                : 'bg-white/95 dark:bg-[#1C2631]/96 text-[#101418] dark:text-[#F4F6F8] border-slate-300 dark:border-[#4BE3F2] shadow-[0_12px_32px_-8px_rgba(11,14,20,0.55)]'
            }`}
          >
            {isError ? (
              <XCircle className="w-4 h-4 text-rose-200 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
