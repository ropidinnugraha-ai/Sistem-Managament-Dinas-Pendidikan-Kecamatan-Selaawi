import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';

interface OfflineIndicatorProps {
  pendingCount?: number;
  onOpenSync?: () => void;
}

export function OfflineIndicator({
  pendingCount = 0,
  onOpenSync,
}: OfflineIndicatorProps) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const currentKey = `${isOnline ? 'online' : 'offline'}-${pendingCount}`;

  useEffect(() => {
    if (dismissedKey && dismissedKey !== currentKey) {
      setDismissedKey(null);
    }
  }, [currentKey, dismissedKey]);

  if (dismissedKey === currentKey) {
    return null;
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed bottom-20 left-4 md:bottom-4 md:left-4 z-50 inline-flex items-center gap-2 rounded-full bg-amber-500/95 dark:bg-amber-600/90 backdrop-blur-md pl-3 pr-2 py-1.5 text-xs font-medium text-white shadow-md border border-amber-300/50 no-print"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Offline
          {pendingCount > 0 ? ` · ${pendingCount} menunggu` : ''}
        </span>
        <button
          type="button"
          onClick={() => setDismissedKey(currentKey)}
          aria-label="Sembunyikan indikator offline"
          className="w-5 h-5 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-colors"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (pendingCount > 0 && onOpenSync) {
    return (
      <div
        role="status"
        className="fixed bottom-20 left-4 md:bottom-4 md:left-4 z-50 inline-flex items-center gap-1.5 rounded-full bg-white/92 dark:bg-[#1C2631]/92 backdrop-blur-xl pl-3 pr-1.5 py-1.5 text-xs font-medium text-[#101418] dark:text-[#F4F6F8] shadow-md border border-slate-200/90 dark:border-[#4BE3F2]/45 no-print"
      >
        <button
          type="button"
          onClick={onOpenSync}
          className="inline-flex items-center gap-1.5 text-left hover:text-[#075A66] dark:hover:text-[#4BE3F2] transition-colors cursor-pointer"
        >
          <RefreshCw
            className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0"
            aria-hidden="true"
          />
          <span>{pendingCount} belum disinkronkan · Sinkron</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissedKey(currentKey)}
          aria-label="Tutup pengingat sinkronisasi"
          className="w-5 h-5 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return null;
}
