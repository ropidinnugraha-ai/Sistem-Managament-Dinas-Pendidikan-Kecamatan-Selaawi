import { useState } from 'react';
import { MonitorDown, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Sembunyikan tombol jika sudah berjalan sebagai aplikasi terpasang (standalone)
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void handleClick();
        }}
        title="Pasang sebagai aplikasi desktop di laptop Windows"
        aria-label="Pasang aplikasi di Windows"
        className={`inline-flex items-center gap-1.5 glass-btn-secondary rounded-xl font-semibold text-blue-700 dark:text-blue-400 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          compact
            ? 'min-h-[36px] px-2.5 sm:px-3 py-1.5 text-xs'
            : 'min-h-[40px] px-3.5 py-2 text-xs'
        }`}
      >
        <MonitorDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : ''}>Pasang Aplikasi</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl glass-btn-primary text-white flex items-center justify-center shrink-0">
                  <MonitorDown className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display font-bold text-base text-black dark:text-white"
                  >
                    {isIOS
                      ? 'Pasang di Perangkat iOS'
                      : 'Pasang di Laptop Windows'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Buka sebagai aplikasi desktop mandiri (tanpa bilah browser)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan pemasangan"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-2 list-decimal pl-5 leading-relaxed">
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.
                </li>
                <li>
                  Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah</strong> untuk memasang ikon aplikasi.
                </li>
              </ol>
            ) : (
              <ol className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-2 list-decimal pl-5 leading-relaxed">
                <li>
                  Jika Anda masih berada di mode pratinjau, buka terlebih dahulu aplikasi melalui <strong>URL aplikasi langsung</strong> di tab baru <strong>Microsoft Edge</strong> atau <strong>Google Chrome</strong> pada Windows.
                </li>
                <li>
                  Klik ikon <strong>Pasang Aplikasi (Install)</strong> di sebelah kanan bilah alamat browser, atau klik tombol <strong>Pasang Aplikasi</strong> di header.
                </li>
                <li>
                  Di Edge: buka menu <strong>⋯ &gt; Apps &gt; Install this site as an app</strong>. Aplikasi akan otomatis muncul di <strong>Start Menu</strong>, <strong>Desktop</strong>, dan dapat disematkan ke <strong>Taskbar Windows</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[40px] px-4 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
