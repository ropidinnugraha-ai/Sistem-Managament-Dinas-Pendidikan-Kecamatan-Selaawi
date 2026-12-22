import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  GraduationCap,
  Landmark,
  Menu,
  Moon,
  Shield,
  Sun,
} from 'lucide-react';
import type { ActiveView, ThemeMode } from '../types/finance';
import type { LocalAuthAccount } from '../utils/authStorage';
import { loadClockFormat, loadCustomIcon, loadCustomTitle } from '../utils/storage';
import { NAV_ITEMS } from './navItems';
import { SchoolPreviewControl } from './SchoolPreviewControl';
import { UserProfileControl } from './UserProfileControl';

interface TopBarProps {
  theme: ThemeMode;
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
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
  onNavigate,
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
  const visibleNavItems = isCloudSchoolOperator
    ? NAV_ITEMS.filter(
        (item) =>
          item.id === 'dashboard' ||
          item.id === 'administrasi' ||
          item.id === 'kepegawaian' ||
          item.id === 'pengaturan'
      )
    : NAV_ITEMS;

  const [now, setNow] = useState<Date>(() => new Date());
  const [customTitle, setCustomTitle] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [customIcon, setCustomIcon] = useState(() => loadCustomIcon());
  const [isScrolled, setIsScrolled] = useState<boolean>(false);

  const navListRef = useRef<HTMLDivElement | null>(null);
  const navButtonRefs = useRef<Partial<Record<ActiveView, HTMLButtonElement | null>>>({});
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
    isScrolled,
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

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 40);
        ticking = false;
      });
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(updatePillIndicator, 340);
    return () => window.clearTimeout(t);
  }, [isScrolled, updatePillIndicator]);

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

  const clockParts = formatRealtimeClockParts(now, clockFormat);

  return (
    <>
      <header className="sticky top-0 z-30 lg:relative lg:z-20 glass-bar no-print transition-colors">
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
                  <span
                    className="hidden sm:inline text-slate-300 dark:text-slate-400"
                    aria-hidden="true"
                  >
                    ·
                  </span>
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
      </header>

      {/* Navbar Floating Pill Kapsul Kaca Khusus Desktop (>= lg), tanpa submenu & mengecil saat scroll */}
      <div className="hidden lg:flex justify-center sticky top-3 z-40 mt-3 -mb-3 pointer-events-none no-print px-4">
        <nav
          aria-label="Menu Utama Atas"
          data-scrolled={isScrolled ? 'true' : 'false'}
          className={`pointer-events-auto glass-floating-pill rounded-full ${
            isScrolled ? 'p-1' : 'p-1.5'
          }`}
        >
          <div
            ref={navListRef}
            className={`relative flex items-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isScrolled ? 'gap-0.5' : 'gap-1'
            }`}
          >
            {pillStyle.visible && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 left-0 z-0 rounded-full glass-tab-active ${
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
              const showBadge =
                item.id === 'kepegawaian' &&
                showApprovalTab &&
                pendingApprovalCount > 0;

              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navButtonRefs.current[item.id] = el;
                  }}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                  className={`relative z-10 rounded-full flex items-center font-semibold whitespace-nowrap shrink-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8] ${
                    isScrolled
                      ? 'min-h-[32px] px-3 py-1 gap-1.5 text-xs'
                      : 'min-h-[38px] px-4 py-1.5 gap-2 text-[13px]'
                  } ${
                    isActive
                      ? `${pillStyle.visible ? 'font-bold' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/6 dark:hover:bg-white/10 hover:text-[#111418] dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className={`shrink-0 transition-all duration-300 ${
                      isScrolled ? 'w-3.5 h-3.5' : 'w-4 h-4'
                    } ${
                      isActive
                        ? 'text-[#111418] dark:text-[#0B0F13]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {showBadge && (
                    <span
                      className={`rounded-full font-mono font-bold tabular-nums transition-all duration-300 ${
                        isScrolled ? 'px-1.5 py-0 text-[9.5px]' : 'px-1.5 py-0.5 text-[10px]'
                      } ${
                        isActive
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
          </div>
        </nav>
      </div>
    </>
  );
}
