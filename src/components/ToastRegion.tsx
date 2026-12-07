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
                ? 'bg-rose-600/90 dark:bg-rose-900/90 text-white border-rose-300/50 dark:border-rose-400/30 shadow-[0_12px_32px_-8px_rgba(225,29,72,0.4)]'
                : 'bg-[#FCFCF8]/92 dark:bg-[#101E17]/92 text-[#18261E] dark:text-[#ECF4EF] border-[#C3D4BD]/85 dark:border-emerald-400/20 shadow-[0_12px_32px_-8px_rgba(27,67,50,0.2)]'
            }`}
          >
            {isError ? (
              <XCircle className="w-4 h-4 text-rose-100 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] dark:text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
