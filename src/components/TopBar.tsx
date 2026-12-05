import { useEffect, useState } from 'react';
import { Award, BookOpen, Building2, GraduationCap, Landmark, Menu, Moon, Shield, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/finance';
import { PWAInstallButton } from './PWAInstallButton';
import { loadClockFormat, loadCustomIcon, loadCustomTitle } from '../utils/storage';

interface TopBarProps {
  theme: ThemeMode;
  onNavigateHome: () => void;
  onOpenMobileMenu: () => void;
  onToggleTheme: () => void;
}

function formatRealtimeDayAndTime(date: Date, format: '24h' | '12h'): string {
  const dayAndDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const pad = (value: number) => String(value).padStart(2, '0');

  let timeStr = '';
  if (format === '12h') {
    let hours = date.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    timeStr = `${pad(hours)}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${ampm}`;
  } else {
    timeStr = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  return `${dayAndDate} · ${timeStr}`;
}

export function TopBar({
  theme,
  onNavigateHome,
  onOpenMobileMenu,
  onToggleTheme,
}: TopBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [customTitle, setCustomTitle] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [customIcon, setCustomIcon] = useState(() => loadCustomIcon());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    const handleStorage = () => {
      setCustomTitle(loadCustomTitle());
      setClockFormat(loadClockFormat());
      setCustomIcon(loadCustomIcon());
    };
    window.addEventListener('storage', handleStorage);
    const intervalCheck = window.setInterval(handleStorage, 1000);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(intervalCheck);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const renderAppIcon = () => {
    if (customIcon.startsWith('data:image/') || customIcon.startsWith('http')) {
      return (
        <img
          src={customIcon}
          alt="Icon Aplikasi"
          className="w-full h-full object-cover rounded-xl"
        />
      );
    }
    const props = { className: 'w-4 h-4', 'aria-hidden': true };
    switch (customIcon) {
      case 'graduation':
        return <GraduationCap {...props} />;
      case 'award':
        return <Award {...props} />;
      case 'shield':
        return <Shield {...props} />;
      case 'book':
        return <BookOpen {...props} />;
      case 'landmark':
        return <Landmark {...props} />;
      default:
        return <Building2 {...props} />;
    }
  };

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
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45),inset_0_1px_0_rgba(255,255,255,0.4)] text-white flex items-center justify-center shrink-0 overflow-hidden">
              {renderAppIcon()}
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-display font-bold text-xs sm:text-sm lg:text-base tracking-tight text-black dark:text-white leading-snug truncate max-w-[420px] sm:max-w-none">
                {customTitle}
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums leading-tight mt-0.5">
                {formatRealtimeDayAndTime(now, clockFormat)}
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
