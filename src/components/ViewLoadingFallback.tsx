import { Loader2 } from 'lucide-react';

export function ViewLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="glass-panel rounded-2xl p-8 sm:p-10 flex flex-col items-center justify-center gap-3 text-center min-h-[240px]"
    >
      <Loader2
        className="w-6 h-6 text-[#0A7B8A] dark:text-[#4BE3F2] animate-spin"
        aria-hidden="true"
      />
      <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
        Memuat halaman...
      </p>
    </div>
  );
}
