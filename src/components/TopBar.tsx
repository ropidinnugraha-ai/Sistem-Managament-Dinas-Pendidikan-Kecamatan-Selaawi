import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { SchoolPreviewControl } from './SchoolPreviewControl';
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
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
  currentAccount?: LocalAuthAccount | null;
  workspaceRole?: 'admin' | 'operator' | 'unauthorized';
  assignedSchool?: string | null;
  isCloudSchoolOperator?: boolean;
  showApprovalTab?: boolean;
  pendingApprovalCount?: number;
  canPreviewSchool?: boolean;
  previewSchool?: string | null;
  availableSchoolNames?: string[];
  onStartPreviewSchool?: (schoolName: string) => void;
  onExitPreviewSchool?: () => void;
}

function formatRealtimeClockParts(
  date: Date,
  format: '24h' | '12h'
): { dateFull: string; dateShort: string; timeStr: string } {
  const dateFull = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const dateShort = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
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

  return { dateFull, dateShort, timeStr };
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
  onNotify,
  currentAccount = null,
  workspaceRole,
  assignedSchool = null,
  isCloudSchoolOperator = false,
  showApprovalTab = false,
  pendingApprovalCount = 0,
  canPreviewSchool = false,
  previewSchool = null,
  availableSchoolNames = [],
  onStartPreviewSchool,
  onExitPreviewSchool,
}: TopBarProps) {
  const isAdmin = workspaceRole
    ? workspaceRole === 'admin'
    : Boolean(currentAccount?.role === 'admin');

  const visibleNavItems = isCloudSchoolOperator
    ? NAV_ITEMS.filter(
        (item) =>
          item.id === 'dashboard' ||
          item.id === 'administrasi' ||
          item.id === 'kepegawaian' ||
          item.id === 'pengaturan'
      )
    : NAV_ITEMS;

  const visibleKepegawaianSubmenus = KEPEGAWAIAN_SUBMENUS.filter(
    (sub) => showApprovalTab || sub.id !== 'persetujuan-data'
  ).map((sub) =>
    sub.id === 'persetujuan-data' && !isAdmin
      ? { ...sub, label: 'Status Pengajuan' }
      : sub
  );

  const [now, setNow] = useState<Date>(() => new Date());
  const [customTitle, setCustomTitle] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [customIcon, setCustomIcon] = useState(() => loadCustomIcon());
  const [openDropdown, setOpenDropdown] = useState<ActiveView | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const navListRef = useRef<HTMLDivElement | null>(null);
  const navButtonRefs = useRef<Partial<Record<ActiveView, HTMLButtonElement | null>>>({});
  const dropdownCloseTimerRef = useRef<number | null>(null);
  const hasMeasuredPillRef = useRef(false);
  const [pillStyle, setPillStyle] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    visible: boolean;
    animate: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, visible: false, animate: false });

  const updatePillIndicator = useCallback(() => {
    const container = navListRef.current;
    const activeBtn = navButtonRefs.current[activeView];
    if (!container || !activeBtn) {
      setPillStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (btnRect.width === 0 || btnRect.height === 0) return;

    const nextLeft = Math.round((btnRect.left - containerRect.left) * 10) / 10;
    const nextTop = Math.round((btnRect.top - containerRect.top) * 10) / 10;
    const nextWidth = Math.round(btnRect.width * 10) / 10;
    const nextHeight = Math.round(btnRect.height * 10) / 10;
    const shouldAnimate = hasMeasuredPillRef.current;
    hasMeasuredPillRef.current = true;

    setPillStyle((prev) => {
      if (
        prev.visible &&
        prev.left === nextLeft &&
        prev.top === nextTop &&
        prev.width === nextWidth &&
        prev.height === nextHeight
      ) {
        return prev;
      }
      return {
        left: nextLeft,
        top: nextTop,
        width: nextWidth,
        height: nextHeight,
        visible: true,
        animate: shouldAnimate,
      };
    });
  }, [activeView]);

  useLayoutEffect(() => {
    updatePillIndicator();
  }, [
    updatePillIndicator,
    administrasiTab,
    kepegawaianTab,
    keuanganTab,
    settingsTab,
    pendingApprovalCount,
    isCloudSchoolOperator,
    showApprovalTab,
  ]);

  useEffect(() => {
    const container = navListRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      updatePillIndicator();
    });
    observer.observe(container);
    const activeBtn = navButtonRefs.current[activeView];
    if (activeBtn) observer.observe(activeBtn);
    return () => observer.disconnect();
  }, [activeView, updatePillIndicator]);

  const clearDropdownCloseTimer = () => {
    if (dropdownCloseTimerRef.current !== null) {
      window.clearTimeout(dropdownCloseTimerRef.current);
      dropdownCloseTimerRef.current = null;
    }
  };

  const openDropdownImmediately = (viewId: ActiveView) => {
    clearDropdownCloseTimer();
    setOpenDropdown(viewId);
  };

  const scheduleDropdownClose = (viewId: ActiveView) => {
    clearDropdownCloseTimer();
    dropdownCloseTimerRef.current = window.setTimeout(() => {
      setOpenDropdown((prev) => (prev === viewId ? null : prev));
      dropdownCloseTimerRef.current = null;
    }, 110);
  };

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
      clearDropdownCloseTimer();
      window.clearInterval(timer);
      window.clearInterval(intervalCheck);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        clearDropdownCloseTimer();
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        clearDropdownCloseTimer();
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

  const isDefaultLogo = customIcon === '/sima-selaawi-logo.png';
  const isImageIcon =
    customIcon.startsWith('data:image/') ||
    customIcon.startsWith('http') ||
    customIcon.startsWith('/');

  const renderAppIcon = () => {
    if (isDefaultLogo) {
      return (
        <>
          <img
            src="/sima-selaawi-logo.png"
            alt="Logo SiMa Selaawi"
            className="h-full w-auto max-w-none object-contain dark:hidden"
          />
          <img
            src="/sima-selaawi-logo-dark.png"
            alt="Logo SiMa Selaawi"
            className="h-full w-auto max-w-none object-contain hidden dark:block"
          />
        </>
      );
    }
    if (isImageIcon) {
      return (
        <img
          src={customIcon}
          alt="Logo Aplikasi"
          className="w-full h-full object-cover rounded-lg"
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
      const effectiveAdminTab = isAdmin
        ? administrasiTab === 'rekap-pembayaran'
          ? 'surat'
          : administrasiTab
        : administrasiTab === 'surat'
          ? 'daftar-1'
          : administrasiTab;
      return ADMINISTRASI_SUBMENUS.find((s) => s.id === effectiveAdminTab)?.label ?? null;
    }
    if (id === 'kepegawaian' && activeView === 'kepegawaian') {
      return visibleKepegawaianSubmenus.find((s) => s.id === kepegawaianTab)?.label ?? null;
    }
    if (id === 'keuangan' && activeView === 'keuangan') {
      return KEUANGAN_SUBMENUS.find((s) => s.id === keuanganTab)?.label ?? null;
    }
    if (id === 'pengaturan' && activeView === 'pengaturan') {
      return SETTINGS_SUBMENUS.find((s) => s.id === settingsTab)?.label ?? null;
    }
    return null;
  };

  const clockParts = formatRealtimeClockParts(now, clockFormat);

  return (
    <header className="sticky top-0 z-30 glass-bar no-print transition-colors">
      {/* Baris 1: Identitas, Waktu Realtime, Tema, PWA, Profil & Logout */}
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 min-h-14 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-5">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="hidden md:inline-flex lg:hidden w-8 h-8 sm:w-9 sm:h-9 items-center justify-center glass-btn-secondary rounded-xl text-[#101418] dark:text-[#F4F6F8] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8]"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center gap-2 sm:gap-3 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#10161C] rounded-xl"
          >
            <span
              className={
                isDefaultLogo
                  ? 'h-8 sm:h-9 aspect-[3/2] flex items-center justify-center shrink-0'
                  : `w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden shadow-xs ${
                      isImageIcon
                        ? 'bg-transparent border border-slate-300/60 dark:border-white/20 p-0.5'
                        : 'bg-[#0A7B8A] border border-[#075A66] text-white'
                    }`
              }
            >
              {renderAppIcon()}
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-display font-bold text-[11px] sm:text-sm lg:text-[15px] tracking-tight text-[#101418] dark:text-[#E3E5E7] leading-snug truncate max-w-[180px] sm:max-w-none">
                {customTitle}
              </span>
              <span className="font-mono text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums leading-tight mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="sm:hidden whitespace-nowrap">{clockParts.dateShort}</span>
                <span className="hidden sm:inline whitespace-nowrap">{clockParts.dateFull}</span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-400" aria-hidden="true">·</span>
                <span className="shrink-0 whitespace-nowrap font-semibold text-[#0A7B8A] dark:text-[#4BE3F2]">
                  {clockParts.timeStr}
                </span>
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canPreviewSchool && onStartPreviewSchool && onExitPreviewSchool && (
            <SchoolPreviewControl
              previewSchool={previewSchool}
              availableSchoolNames={availableSchoolNames}
              onStartPreview={onStartPreviewSchool}
              onExitPreview={onExitPreviewSchool}
              variant="topbar"
            />
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
            className="w-9 h-9 inline-flex items-center justify-center glass-btn-secondary rounded-xl text-[#101418] dark:text-[#F4F6F8] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8]"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#F6CFA5]" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-[#0A7B8A]" aria-hidden="true" />
            )}
          </button>

          <UserProfileControl
            compact
            currentAccount={currentAccount}
            workspaceRole={workspaceRole}
            assignedSchool={assignedSchool}
            isPreviewingSchool={Boolean(previewSchool)}
            onOpenAccountSettings={onOpenAccountSettings}
            onLogout={onLogout}
            onNotify={onNotify}
          />
        </div>
      </div>

      {/* Baris 2 (Desktop >= lg): Tata Letak Menu Utama di Atas */}
      <div
        ref={navRef}
        className="hidden lg:block border-t border-slate-200/80 dark:border-[#4A5E70]/85 bg-transparent"
      >
        <nav
          aria-label="Menu Utama Atas"
          className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-3"
        >
          <div ref={navListRef} className="relative flex items-center gap-1.5 flex-wrap">
            {pillStyle.visible && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 z-0 rounded-xl glass-tab-active ${
                  pillStyle.animate ? 'topbar-pill-slider' : ''
                }`}
                style={{
                  width: `${pillStyle.width}px`,
                  height: `${pillStyle.height}px`,
                  transform: `translate3d(${pillStyle.left}px, ${pillStyle.top}px, 0)`,
                }}
              />
            )}

            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              const hasSubmenu =
                item.id === 'administrasi' ||
                item.id === 'kepegawaian' ||
                item.id === 'keuangan' ||
                item.id === 'pengaturan';
              const isDropdownOpen = openDropdown === item.id;
              const activeSubLabel = getActiveSubLabel(item.id);
              const showBadge =
                item.id === 'kepegawaian' &&
                showApprovalTab &&
                pendingApprovalCount > 0;

              return (
                <div
                  key={item.id}
                  className="relative z-10"
                  onMouseEnter={() => {
                    if (hasSubmenu) openDropdownImmediately(item.id);
                  }}
                  onMouseLeave={() => {
                    if (hasSubmenu) scheduleDropdownClose(item.id);
                  }}
                >
                  <button
                    ref={(el) => {
                      navButtonRefs.current[item.id] = el;
                    }}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    aria-expanded={hasSubmenu ? isDropdownOpen : undefined}
                    onClick={() => {
                      clearDropdownCloseTimer();
                      if (hasSubmenu) {
                        onNavigate(item.id);
                        setOpenDropdown((prev) => (prev === item.id ? null : item.id));
                      } else {
                        setOpenDropdown(null);
                        onNavigate(item.id);
                      }
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8] ${
                      isActive
                        ? `${pillStyle.visible ? 'font-bold' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#1E2935] hover:text-[#111418] dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors duration-200 ${
                        isActive
                          ? 'text-[#111418] dark:text-[#0B0F13]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                    {showBadge && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                          isActive
                            ? 'bg-[#111418] text-[#4CE0EE]'
                            : 'bg-[#4CE0EE] text-[#111418] border border-[#111418] dark:bg-[#4BE3F2] dark:text-[#0B0F13]'
                        }`}
                      >
                        {pendingApprovalCount}
                      </span>
                    )}
                    {activeSubLabel && (
                      <span className="text-[11px] font-semibold text-[#111418]/80 dark:text-[#0B0F13]/85 transition-opacity duration-200">
                        · {activeSubLabel}
                      </span>
                    )}
                    {hasSubmenu && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isActive
                            ? 'text-[#111418] dark:text-[#0B0F13]'
                            : 'text-slate-400'
                        } ${isDropdownOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {hasSubmenu && isDropdownOpen && (
                    <div className="absolute left-0 top-full pt-1.5 z-40 min-w-[235px]">
                      <div className="animate-dropdown-in glass-dropdown rounded-xl p-1.5 shadow-xl space-y-1">
                        {item.id === 'administrasi' &&
                          ADMINISTRASI_SUBMENUS.filter((sub) =>
                            isAdmin
                              ? sub.id !== 'rekap-pembayaran'
                              : sub.id !== 'surat'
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
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] ${
                                  subActive
                                    ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13] font-bold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283644] hover:translate-x-0.5'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}

                        {item.id === 'kepegawaian' &&
                          visibleKepegawaianSubmenus.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive =
                              activeView === 'kepegawaian' && kepegawaianTab === sub.id;
                            const isReqTab = sub.id === 'persetujuan-data';
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onSelectKepegawaianTab(sub.id);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] ${
                                  subActive
                                    ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13] font-bold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283644] hover:translate-x-0.5'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{sub.label}</span>
                                </span>
                                {isReqTab && pendingApprovalCount > 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                                      subActive
                                        ? 'bg-[#111418] text-[#4CE0EE]'
                                        : 'bg-[#4CE0EE] text-[#111418] border border-[#111418] dark:bg-[#4BE3F2] dark:text-[#0B0F13]'
                                    }`}
                                  >
                                    {pendingApprovalCount}
                                  </span>
                                )}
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
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] ${
                                  subActive
                                    ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13] font-bold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283644] hover:translate-x-0.5'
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
                                className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] ${
                                  subActive
                                    ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13] font-bold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#283644] hover:translate-x-0.5'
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
