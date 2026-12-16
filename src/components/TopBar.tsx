import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  ChevronDown,
  Cloud,
  CloudOff,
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
  SettingsTab,
  ThemeMode,
} from '../types/finance';
import type { LocalAuthAccount } from '../utils/authStorage';
import { loadClockFormat, loadCustomIcon, loadCustomTitle } from '../utils/storage';
import {
  ADMINISTRASI_SUBMENUS,
  KEPEGAWAIAN_SUBMENUS,
  KEUANGAN_SUBMENUS,
  NAV_ITEMS,
  SETTINGS_SUBMENUS,
} from './navItems';
import { UserProfileControl } from './UserProfileControl';

interface TopBarProps {
  theme: ThemeMode;
  activeView: ActiveView;
  administrasiTab: AdministrasiTab;
  kepegawaianTab: KepegawaianTab;
  keuanganTab: KeuanganTab;
  settingsTab?: SettingsTab;
  onNavigate: (view: ActiveView) => void;
  onSelectAdministrasiTab: (tab: AdministrasiTab) => void;
  onSelectKepegawaianTab: (tab: KepegawaianTab) => void;
  onSelectKeuanganTab: (tab: KeuanganTab) => void;
  onSelectSettingsTab?: (tab: SettingsTab) => void;
  onNavigateHome: () => void;
  onOpenMobileMenu: () => void;
  onToggleTheme: () => void;
  onLogout?: () => void;
  onOpenAccountSettings?: () => void;
  onOpenCloudSync?: () => void;
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
  currentAccount?: LocalAuthAccount | null;
  firebaseEmail?: string | null;
  firebaseDisplayName?: string | null;
  firebasePhotoUrl?: string | null;
  workspaceRole?: 'admin' | 'operator' | 'unauthorized';
  cloudWorkspaceRole?: 'admin' | 'operator' | 'unauthorized';
  assignedSchool?: string | null;
  cloudSyncStatus?: 'synced' | 'syncing' | 'error' | 'offline';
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
  settingsTab = 'pengaturan-umum',
  onNavigate,
  onSelectAdministrasiTab,
  onSelectKepegawaianTab,
  onSelectKeuanganTab,
  onSelectSettingsTab,
  onNavigateHome,
  onOpenMobileMenu,
  onToggleTheme,
  onLogout,
  onOpenAccountSettings,
  onOpenCloudSync,
  onNotify,
  currentAccount = null,
  firebaseEmail,
  firebaseDisplayName,
  firebasePhotoUrl,
  workspaceRole,
  cloudWorkspaceRole = 'unauthorized',
  assignedSchool = null,
  cloudSyncStatus,
}: TopBarProps) {
  const isAdmin = currentAccount
    ? currentAccount.role === 'admin'
    : workspaceRole === 'admin';
  const isCloudLinked = Boolean(firebaseEmail) && cloudWorkspaceRole !== 'unauthorized';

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
      const effectiveAdminTab = !isAdmin && administrasiTab === 'surat' ? 'daftar-1' : administrasiTab;
      return ADMINISTRASI_SUBMENUS.find((s) => s.id === effectiveAdminTab)?.label ?? null;
    }
    if (id === 'kepegawaian' && activeView === 'kepegawaian') {
      return KEPEGAWAIAN_SUBMENUS.find((s) => s.id === kepegawaianTab)?.label ?? null;
    }
    if (id === 'keuangan' && activeView === 'keuangan') {
      return KEUANGAN_SUBMENUS.find((s) => s.id === keuanganTab)?.label ?? null;
    }
    if (id === 'pengaturan' && activeView === 'pengaturan') {
      return SETTINGS_SUBMENUS.find((s) => s.id === settingsTab)?.label ?? null;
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
            className="lg:hidden w-9 h-9 inline-flex items-center justify-center glass-btn-secondary rounded-xl text-[#0F172A] dark:text-[#F1F5F9] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D1118] rounded-xl"
          >
            <span className="w-9 h-9 rounded-xl bg-[#EA580C] border border-[#C2410C] text-white flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              {renderAppIcon()}
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-display font-bold text-xs sm:text-sm lg:text-[15px] tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-snug truncate max-w-[380px] sm:max-w-none">
                {customTitle}
              </span>
              <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums leading-tight mt-0.5">
                {formatRealtimeDayAndTime(now, clockFormat)}
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isAdmin && onOpenCloudSync && (
            <button
              type="button"
              onClick={onOpenCloudSync}
              title={
                isCloudLinked
                  ? 'Sinkronisasi langsung ke akun Admin aktif'
                  : 'Hubungkan akun sekolah agar data langsung masuk ke akun Admin'
              }
              className={`h-9 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                isCloudLinked
                  ? 'glass-btn-secondary text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/40'
              }`}
            >
              {isCloudLinked ? (
                <Cloud
                  className={`w-3.5 h-3.5 shrink-0 ${
                    cloudSyncStatus === 'syncing' ? 'animate-pulse text-amber-500' : ''
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden md:inline whitespace-nowrap">
                {isCloudLinked
                  ? cloudSyncStatus === 'syncing'
                    ? 'Mengirim ke Admin...'
                    : 'Terkoneksi Admin'
                  : 'Sambungkan Admin'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            className="w-9 h-9 inline-flex items-center justify-center glass-btn-secondary rounded-xl text-[#0F172A] dark:text-[#F1F5F9] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
            )}
          </button>

          <UserProfileControl
            compact
            currentAccount={currentAccount}
            firebaseEmail={firebaseEmail}
            firebaseDisplayName={firebaseDisplayName}
            firebasePhotoUrl={firebasePhotoUrl}
            workspaceRole={workspaceRole}
            assignedSchool={assignedSchool}
            cloudSyncStatus={cloudSyncStatus}
            onOpenAccountSettings={onOpenAccountSettings}
            onLogout={onLogout}
            onNotify={onNotify}
          />
        </div>
      </div>

      {/* Baris 2 (Desktop >= lg): Tata Letak Menu Utama di Atas */}
      <div
        ref={navRef}
        className="hidden lg:block border-t border-slate-200 dark:border-[#263042] bg-slate-50/70 dark:bg-[#0B0E14]/90"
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
                item.id === 'keuangan' ||
                item.id === 'pengaturan';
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
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                      isActive
                        ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#171D29] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive
                          ? 'text-[#EA580C] dark:text-[#FB923C]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                    {activeSubLabel && (
                      <span className="text-[11px] font-medium text-[#C2410C]/85 dark:text-[#FB923C]/90">
                        · {activeSubLabel}
                      </span>
                    )}
                    {hasSubmenu && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                          isDropdownOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {hasSubmenu && isDropdownOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-40 min-w-[235px]">
                      <div className="glass-dropdown rounded-xl p-1.5 shadow-xl space-y-0.5">
                        {item.id === 'administrasi' &&
                          ADMINISTRASI_SUBMENUS.filter(
                            (sub) => isAdmin || sub.id !== 'surat'
                          ).map((sub) => {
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
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-[#EA580C] text-white font-semibold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2636]'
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
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-[#EA580C] text-white font-semibold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2636]'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}

                        {item.id === 'keuangan' &&
                          KEUANGAN_SUBMENUS.filter(
                            (sub) => !assignedSchool || sub.id !== 'rekap-pembayaran-koran'
                          ).map((sub) => {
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
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-[#EA580C] text-white font-semibold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2636]'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}

                        {item.id === 'pengaturan' &&
                          SETTINGS_SUBMENUS.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'pengaturan' && settingsTab === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  if (onSelectSettingsTab) {
                                    onSelectSettingsTab(sub.id);
                                  } else {
                                    onNavigate('pengaturan');
                                  }
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all ${
                                  subActive
                                    ? 'bg-[#EA580C] text-white font-semibold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2636]'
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
