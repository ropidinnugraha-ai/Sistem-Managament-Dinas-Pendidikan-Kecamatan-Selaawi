import { useEffect, useState } from 'react';
import { MonitorDown, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  // Sembunyikan tombol jika sudah berjalan sebagai aplikasi WebApp terpasang (standalone)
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

  const titleText =
    platform === 'ios'
      ? 'Pasang WebApp di iPhone / iPad'
      : platform === 'android'
        ? 'Pasang WebApp di Android'
        : 'Pasang sebagai Aplikasi WebApp (Desktop / Ponsel)';

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void handleClick();
        }}
        title={titleText}
        aria-label="Pasang Aplikasi WebApp"
        className={`inline-flex items-center gap-1.5 glass-btn-secondary rounded-xl font-semibold text-[#C2410C] dark:text-[#FB923C] transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] ${
          compact
            ? 'min-h-[36px] px-2.5 sm:px-3 py-1.5 text-xs'
            : 'min-h-[40px] px-4 py-2 text-xs sm:text-sm'
        }`}
      >
        {platform === 'desktop' ? (
          <MonitorDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className={compact ? 'hidden sm:inline' : ''}>Pasang WebApp</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080C]/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl glass-btn-primary text-white flex items-center justify-center shrink-0">
                  {platform === 'desktop' ? (
                    <MonitorDown className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Smartphone className="w-4 h-4" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display font-bold text-base text-black dark:text-white"
                  >
                    {platform === 'ios'
                      ? 'Pasang WebApp di iPhone / iPad'
                      : platform === 'android'
                        ? 'Pasang WebApp di Android'
                        : 'Pasang WebApp di Komputer / Laptop'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Jalankan seperti aplikasi mandiri dengan dukungan akses offline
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

            {platform === 'ios' ? (
              <ol className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-2 list-decimal pl-5 leading-relaxed">
                <li>
                  Buka aplikasi ini langsung melalui browser <strong>Safari</strong>.
                </li>
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah navigasi Safari.
                </li>
                <li>
                  Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong> lalu ketuk <strong>Tambah</strong>.
                </li>
              </ol>
            ) : platform === 'android' ? (
              <ol className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-2 list-decimal pl-5 leading-relaxed">
                <li>
                  Buka URL aplikasi melalui <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> di Android.
                </li>
                <li>
                  Ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas browser.
                </li>
                <li>
                  Pilih <strong>Instal aplikasi (Install app)</strong> atau <strong>Tambahkan ke layar utama</strong> untuk memasang ikon WebApp.
                </li>
              </ol>
            ) : (
              <ol className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-2 list-decimal pl-5 leading-relaxed">
                <li>
                  Buka aplikasi melalui tab langsung di <strong>Google Chrome</strong> atau <strong>Microsoft Edge</strong> (bukan di dalam jendela pratinjau).
                </li>
                <li>
                  Klik ikon <strong>Instal / Pasang Aplikasi</strong> di sebelah kanan bilah alamat URL browser.
                </li>
                <li>
                  Di Edge: buka menu <strong>⋯ &gt; Apps &gt; Install this site as an app</strong>. Aplikasi akan otomatis muncul di Start Menu, Desktop, atau Dock.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[40px] px-4 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
