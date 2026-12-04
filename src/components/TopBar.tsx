import { useEffect, useState } from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  theme: ThemeMode;
  onNavigateHome: () => void;
  onOpenMobileMenu: () => void;
  onToggleTheme: () => void;
}

function formatRealtimeDayAndTime(date: Date): string {
  const dayAndDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const pad = (value: number) => String(value).padStart(2, '0');
  const timeStr = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return `${dayAndDate} · ${timeStr}`;
}

export function TopBar({
  theme,
  onNavigateHome,
  onOpenMobileMenu,
  onToggleTheme,
}: TopBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-30 glass-bar no-print transition-colors">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex items-center justify-between gap-3 sm:gap-6">
        {/* Kiri: Tombol Menu Seluler + Identitas Aplikasi & Waktu Realtime */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden w-9 h-9 inline-flex items-center justify-center glass-btn-secondary rounded-xl text-black dark:text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 rounded-xl"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45),inset_0_1px_0_rgba(255,255,255,0.4)] text-white flex items-center justify-center shrink-0">
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 7v14M21 7v14M6 11h2m-2 4h2m8-4h2m-2 4h2M12 3l9 4H3l9-4Z" />
              </svg>
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-display font-bold text-xs sm:text-sm lg:text-base tracking-tight text-black dark:text-white leading-snug">
                Sistem Management Dinas Pendidikan Kecamatan Selaawi
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums leading-tight mt-0.5">
                {formatRealtimeDayAndTime(now)}
              </span>
            </span>
          </button>
        </div>

        {/* Kanan: Tombol Ganti Tema & Pasang Aplikasi */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            className="w-9 h-9 inline-flex items-center justify-center glass-btn-secondary rounded-xl text-black dark:text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
          </button>

          <PWAInstallButton compact />
        </div>
      </div>
    </header>
  );
}
