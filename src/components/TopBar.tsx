import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  ChevronDown,
  GraduationCap,
  Landmark,
  Menu,
  Moon,
  Shield,
  Sun,
} from 'lucide-react';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
  ThemeMode,
} from '../types/finance';
import { loadClockFormat, loadCustomIcon, loadCustomTitle } from '../utils/storage';
import {
  ADMINISTRASI_SUBMENUS,
  KEPEGAWAIAN_SUBMENUS,
  KEUANGAN_SUBMENUS,
  NAV_ITEMS,
} from './navItems';
import { UserProfileControl } from './UserProfileControl';

interface TopBarProps {
  theme: ThemeMode;
  activeView: ActiveView;
  administrasiTab: AdministrasiTab;
  kepegawaianTab: KepegawaianTab;
  keuanganTab: KeuanganTab;
  onNavigate: (view: ActiveView) => void;
  onSelectAdministrasiTab: (tab: AdministrasiTab) => void;
  onSelectKepegawaianTab: (tab: KepegawaianTab) => void;
  onSelectKeuanganTab: (tab: KeuanganTab) => void;
  onNavigateHome: () => void;
  onOpenMobileMenu: () => void;
  onToggleTheme: () => void;
  onLogout?: () => void;
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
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
  activeView,
  administrasiTab,
  kepegawaianTab,
  keuanganTab,
  onNavigate,
  onSelectAdministrasiTab,
  onSelectKepegawaianTab,
  onSelectKeuanganTab,
  onNavigateHome,
  onOpenMobileMenu,
  onToggleTheme,
  onLogout,
  onNotify,
}: TopBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [customTitle, setCustomTitle] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [customIcon, setCustomIcon] = useState(() => loadCustomIcon());
  const [openDropdown, setOpenDropdown] = useState<ActiveView | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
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

  const getActiveSubLabel = (id: ActiveView): string | null => {
    if (id === 'administrasi' && activeView === 'administrasi') {
      return ADMINISTRASI_SUBMENUS.find((s) => s.id === administrasiTab)?.label ?? null;
    }
    if (id === 'kepegawaian' && activeView === 'kepegawaian') {
      return KEPEGAWAIAN_SUBMENUS.find((s) => s.id === kepegawaianTab)?.label ?? null;
    }
    if (id === 'keuangan' && activeView === 'keuangan') {
      return KEUANGAN_SUBMENUS.find((s) => s.id === keuanganTab)?.label ?? null;
    }
    return null;
  };

  return (
    <header className="sticky top-0 z-30 glass-bar no-print transition-colors">
      {/* Baris 1: Identitas, Waktu Realtime, Tema, PWA, Profil & Logout */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 min-h-14 py-2 flex items-center justify-between gap-3 sm:gap-5">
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
              <span className="font-display font-bold text-xs sm:text-sm lg:text-base tracking-tight text-black dark:text-white leading-snug truncate max-w-[380px] sm:max-w-none">
                {customTitle}
              </span>
              <span className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums leading-tight mt-0.5">
                {formatRealtimeDayAndTime(now, clockFormat)}
              </span>
            </span>
          </button>
        </div>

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

          <UserProfileControl compact onLogout={onLogout} onNotify={onNotify} />
        </div>
      </div>

      {/* Baris 2 (Desktop >= lg): Tata Letak Menu Utama di Atas */}
      <div
        ref={navRef}
        className="hidden lg:block border-t border-white/50 dark:border-white/10 bg-white/30 dark:bg-slate-950/25"
      >
        <nav
          aria-label="Menu Utama Atas"
          className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              const hasSubmenu =
                item.id === 'administrasi' ||
                item.id === 'kepegawaian' ||
                item.id === 'keuangan';
              const isDropdownOpen = openDropdown === item.id;
              const activeSubLabel = getActiveSubLabel(item.id);

              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => {
                    if (hasSubmenu) setOpenDropdown(item.id);
                  }}
                  onMouseLeave={() => {
                    if (hasSubmenu) setOpenDropdown((prev) => (prev === item.id ? null : prev));
                  }}
                >
                  <button
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    aria-expanded={hasSubmenu ? isDropdownOpen : undefined}
                    onClick={() => {
                      if (hasSubmenu) {
                        onNavigate(item.id);
                        setOpenDropdown((prev) => (prev === item.id ? null : item.id));
                      } else {
                        setOpenDropdown(null);
                        onNavigate(item.id);
                      }
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isActive
                        ? 'glass-tab-active text-blue-700 dark:text-blue-300 shadow-xs'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/[0.07] hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'glass-inset text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span>{item.label}</span>
                    {activeSubLabel && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-blue-500/12 text-blue-700 dark:text-blue-300">
                        {activeSubLabel}
                      </span>
                    )}
                    {hasSubmenu && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform duration-150 ${
                          isDropdownOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {hasSubmenu && isDropdownOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-40 min-w-[230px]">
                      <div className="glass-dropdown rounded-2xl p-1.5 shadow-xl border border-white/60 dark:border-white/15 space-y-0.5">
                        {item.id === 'administrasi' &&
                          ADMINISTRASI_SUBMENUS.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'administrasi' && administrasiTab === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onSelectAdministrasiTab(sub.id);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}

                        {item.id === 'kepegawaian' &&
                          KEPEGAWAIAN_SUBMENUS.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'kepegawaian' && kepegawaianTab === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onSelectKepegawaianTab(sub.id);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}

                        {item.id === 'keuangan' &&
                          KEUANGAN_SUBMENUS.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'keuangan' && keuanganTab === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onSelectKeuanganTab(sub.id);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/10'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}
