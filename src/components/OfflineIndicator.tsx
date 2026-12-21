import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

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

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed bottom-24 left-4 md:bottom-4 md:left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500/95 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-amber-300/50 no-print"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Mode Offline — Data tersimpan di perangkat
          {pendingCount > 0 ? ` (${pendingCount} menunggu sinkron)` : ''}.
        </span>
      </div>
    );
  }

  if (pendingCount > 0 && onOpenSync) {
    return (
      <button
        type="button"
        onClick={onOpenSync}
        className="fixed bottom-24 left-4 md:bottom-4 md:left-4 z-50 flex items-center gap-2 rounded-xl glass-btn-primary px-3.5 py-2 text-xs font-semibold text-[#0B0F12] shadow-lg cursor-pointer no-print"
      >
        <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{pendingCount} data belum disinkronkan · Sinkronkan</span>
      </button>
    );
  }

  return null;
}
