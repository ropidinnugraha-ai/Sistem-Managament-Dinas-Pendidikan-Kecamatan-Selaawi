import { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
  SettingsTab,
} from '../types/finance';
import type { LocalAuthAccount } from '../utils/authStorage';
import {
  ADMINISTRASI_SUBMENUS,
  KEPEGAWAIAN_SUBMENUS,
  KEUANGAN_SUBMENUS,
  NAV_ITEMS,
  SETTINGS_SUBMENUS,
} from './navItems';
import { UserProfileControl } from './UserProfileControl';

interface LeftSidebarProps {
  activeView: ActiveView;
  administrasiTab: AdministrasiTab;
  kepegawaianTab: KepegawaianTab;
  keuanganTab: KeuanganTab;
  settingsTab?: SettingsTab;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (view: ActiveView) => void;
  onSelectAdministrasiTab: (tab: AdministrasiTab) => void;
  onSelectKepegawaianTab: (tab: KepegawaianTab) => void;
  onSelectKeuanganTab: (tab: KeuanganTab) => void;
  onSelectSettingsTab?: (tab: SettingsTab) => void;
  onLogout?: () => void;
  onOpenAccountSettings?: () => void;
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
  currentAccount?: LocalAuthAccount | null;
  workspaceRole?: 'admin' | 'operator' | 'unauthorized';
  assignedSchool?: string | null;
  isCloudSchoolOperator?: boolean;
  showApprovalTab?: boolean;
  pendingApprovalCount?: number;
}

/**
 * Drawer navigasi khusus layar seluler & tablet (< lg).
 * Menu utama desktop sekarang ditampilkan di bilah atas (TopBar).
 */
export function LeftSidebar({
  activeView,
  administrasiTab,
  kepegawaianTab,
  keuanganTab,
  settingsTab = 'pengaturan-umum',
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectAdministrasiTab,
  onSelectKepegawaianTab,
  onSelectKeuanganTab,
  onSelectSettingsTab,
  onLogout,
  onOpenAccountSettings,
  onNotify,
  currentAccount = null,
  workspaceRole,
  assignedSchool = null,
  isCloudSchoolOperator = false,
  showApprovalTab = false,
  pendingApprovalCount = 0,
}: LeftSidebarProps) {
  const isAdmin = currentAccount
    ? currentAccount.role === 'admin'
    : workspaceRole === 'admin';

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

  const MOBILE_SHORT_LABELS: Record<ActiveView, string> = {
    dashboard: 'Beranda',
    administrasi: 'Admin',
    kepegawaian: 'Pegawai',
    keuangan: 'Keuangan',
    pengaturan: 'Setelan',
  };

  const [mobileSubmenuOpen, setMobileSubmenuOpen] = useState<ActiveView | null>(null);
  const [renderedSubmenu, setRenderedSubmenu] = useState<ActiveView | null>(null);
  const [submenuClosing, setSubmenuClosing] = useState(false);

  const [drawerMounted, setDrawerMounted] = useState(mobileOpen);
  const [drawerClosing, setDrawerClosing] = useState(false);

  const [adminExpanded, setAdminExpanded] = useState(false);
  const [kepegawaianExpanded, setKepegawaianExpanded] = useState(false);
  const [keuanganExpanded, setKeuanganExpanded] = useState(false);
  const [settingsExpanded, setSettingsExpanded] = useState(false);

  useEffect(() => {
    if (mobileSubmenuOpen) {
      setRenderedSubmenu(mobileSubmenuOpen);
      setSubmenuClosing(false);
      return;
    }
    if (renderedSubmenu) {
      setSubmenuClosing(true);
      const timer = window.setTimeout(() => {
        setRenderedSubmenu(null);
        setSubmenuClosing(false);
      }, 190);
      return () => window.clearTimeout(timer);
    }
  }, [mobileSubmenuOpen, renderedSubmenu]);

  useEffect(() => {
    if (mobileOpen) {
      setDrawerMounted(true);
      setDrawerClosing(false);
      setAdminExpanded(false);
      setKepegawaianExpanded(false);
      setKeuanganExpanded(false);
      setSettingsExpanded(false);
      return;
    }
    if (drawerMounted) {
      setDrawerClosing(true);
      const timer = window.setTimeout(() => {
        setDrawerMounted(false);
        setDrawerClosing(false);
      }, 230);
      return () => window.clearTimeout(timer);
    }
  }, [mobileOpen, drawerMounted]);

  useEffect(() => {
    if (!mobileOpen && !mobileSubmenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (mobileSubmenuOpen) setMobileSubmenuOpen(null);
        if (mobileOpen) onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, mobileSubmenuOpen, onCloseMobile]);

  const handleMobileDockTap = (itemId: ActiveView) => {
    if (itemId === 'dashboard') {
      setMobileSubmenuOpen(null);
      onNavigate('dashboard');
      return;
    }
    if (activeView !== itemId) {
      onNavigate(itemId);
    }
    setMobileSubmenuOpen((prev) => (prev === itemId ? null : itemId));
  };

  const activeDockIndex = visibleNavItems.findIndex((item) => item.id === activeView);

  const activeMobileSubmenuConfig = (() => {
    if (renderedSubmenu === 'administrasi') {
      return {
        title: 'Administrasi',
        items: ADMINISTRASI_SUBMENUS.filter(
          (sub) => isAdmin || sub.id !== 'surat'
        ).map((sub) => ({
          id: sub.id,
          label: sub.label,
          icon: sub.icon,
          active: activeView === 'administrasi' && administrasiTab === sub.id,
          badge: 0,
          onSelect: () => {
            onSelectAdministrasiTab(sub.id);
            setMobileSubmenuOpen(null);
          },
        })),
      };
    }
    if (renderedSubmenu === 'kepegawaian') {
      return {
        title: 'Kepegawaian',
        items: visibleKepegawaianSubmenus.map((sub) => ({
          id: sub.id,
          label: sub.label,
          icon: sub.icon,
          active: activeView === 'kepegawaian' && kepegawaianTab === sub.id,
          badge: sub.id === 'persetujuan-data' ? pendingApprovalCount : 0,
          onSelect: () => {
            onSelectKepegawaianTab(sub.id);
            setMobileSubmenuOpen(null);
          },
        })),
      };
    }
    if (renderedSubmenu === 'keuangan') {
      return {
        title: 'Keuangan',
        items: KEUANGAN_SUBMENUS.filter(
          (sub) => !assignedSchool || sub.id !== 'rekap-pembayaran-koran'
        ).map((sub) => ({
          id: sub.id,
          label: sub.label,
          icon: sub.icon,
          active: activeView === 'keuangan' && keuanganTab === sub.id,
          badge: 0,
          onSelect: () => {
            onSelectKeuanganTab(sub.id);
            setMobileSubmenuOpen(null);
          },
        })),
      };
    }
    if (renderedSubmenu === 'pengaturan') {
      return {
        title: 'Pengaturan',
        items: SETTINGS_SUBMENUS.map((sub) => ({
          id: sub.id,
          label: sub.label,
          icon: sub.icon,
          active: activeView === 'pengaturan' && settingsTab === sub.id,
          badge: 0,
          onSelect: () => {
            if (onSelectSettingsTab) {
              onSelectSettingsTab(sub.id);
            } else {
              onNavigate('pengaturan');
            }
            setMobileSubmenuOpen(null);
          },
        })),
      };
    }
    return null;
  })();

  return (
    <>
      {/* Navigasi Bawah Mengambang Khusus Mobile / HP (< md) */}
      <div className="md:hidden no-print">
        {activeMobileSubmenuConfig && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setMobileSubmenuOpen(null)}
              className={`fixed inset-0 z-40 bg-slate-950/18 dark:bg-slate-950/45 backdrop-blur-[1.5px] ${
                submenuClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'
              }`}
            />
            <div
              key={renderedSubmenu}
              role="menu"
              aria-label={`Submenu ${activeMobileSubmenuConfig.title}`}
              className={`fixed bottom-[calc(max(0.625rem,env(safe-area-inset-bottom))+4rem)] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-[340px] rounded-[1.5rem] p-1.5 bg-white/88 dark:bg-[#141925]/92 backdrop-blur-2xl backdrop-saturate-[180%] border border-white/90 dark:border-white/15 shadow-[0_14px_34px_rgba(15,23,42,0.16),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.65),inset_0_1px_0.5px_rgba(255,255,255,0.12)] ${
                submenuClosing ? 'animate-popover-down' : 'animate-popover-up'
              }`}
            >
              <div className="flex items-center justify-between px-3 py-1.5 mb-1 border-b border-slate-200/70 dark:border-white/10">
                <span className="text-[11px] font-bold tracking-wide text-[#7A091B] dark:text-rose-200">
                  {activeMobileSubmenuConfig.title}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSubmenuOpen(null)}
                  aria-label="Tutup submenu"
                  className="w-6 h-6 inline-flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-0.5 max-h-[45vh] overflow-y-auto">
                {activeMobileSubmenuConfig.items.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      role="menuitem"
                      onClick={sub.onSelect}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl text-xs transition-all active:scale-[0.98] ${
                        sub.active
                          ? 'bg-gradient-to-b from-[#9B1026] via-[#7A091B] to-[#560412] text-white font-semibold shadow-[0_4px_12px_rgba(110,8,24,0.35),inset_0_1px_1px_rgba(255,255,255,0.28)]'
                          : 'text-[#1E293B] dark:text-slate-200 font-medium hover:bg-slate-100/80 dark:hover:bg-white/8'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <SubIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{sub.label}</span>
                      </span>
                      {sub.badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums ${
                            sub.active
                              ? 'bg-white text-[#7A091B]'
                              : 'bg-[#7A091B] text-white'
                          }`}
                        >
                          {sub.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <aside
          aria-label="Menu Navigasi Seluler"
          className="fixed bottom-[max(0.625rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[356px]"
        >
          <nav
            aria-label="Navigasi utama seluler"
            className="relative flex items-center justify-between rounded-full p-1 bg-white/84 dark:bg-[#141925]/86 backdrop-blur-2xl backdrop-saturate-[180%] border border-white/90 dark:border-white/15 shadow-[0_10px_28px_rgba(15,23,42,0.14),0_2px_6px_rgba(15,23,42,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] dark:shadow-[0_12px_34px_rgba(0,0,0,0.58),inset_0_1px_0.5px_rgba(255,255,255,0.14)]"
          >
            {activeDockIndex >= 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1"
              >
                <div
                  className="dock-pill-slider h-full rounded-full bg-gradient-to-b from-[#9B1026] via-[#7A091B] to-[#560412] border border-[#B91C36]/40 shadow-[0_3px_10px_rgba(110,8,24,0.4),inset_0_1px_0.8px_rgba(255,255,255,0.32),inset_0_-1px_2px_rgba(0,0,0,0.3)]"
                  style={{
                    width: `${100 / visibleNavItems.length}%`,
                    transform: `translate3d(${activeDockIndex * 100}%, 0, 0)`,
                  }}
                />
              </div>
            )}

            {visibleNavItems.map((item) => {
              const isActive = activeView === item.id;
              const isMenuOpen = mobileSubmenuOpen === item.id;
              const Icon = item.icon;
              const showBadge =
                item.id === 'kepegawaian' &&
                showApprovalTab &&
                pendingApprovalCount > 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMobileDockTap(item.id)}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  aria-expanded={item.id === 'dashboard' ? undefined : isMenuOpen}
                  className={`relative z-10 flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 px-1 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.93] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9B1026] ${
                    isActive
                      ? 'text-white'
                      : 'text-[#1E293B] dark:text-slate-300'
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <Icon
                      className={`w-[17px] h-[17px] transition-all duration-250 ${
                        isActive ? 'stroke-[2.15] scale-[1.04]' : 'stroke-[1.75]'
                      }`}
                      aria-hidden="true"
                    />
                    {showBadge && (
                      <span
                        className={`absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full text-[8px] font-mono font-bold leading-none inline-flex items-center justify-center tabular-nums shadow-xs transition-colors duration-250 ${
                          isActive
                            ? 'bg-white text-[#7A091B]'
                            : 'bg-[#7A091B] text-white'
                        }`}
                      >
                        {pendingApprovalCount > 9 ? '9+' : pendingApprovalCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[9.5px] leading-none tracking-[-0.01em] truncate max-w-full transition-colors duration-250 ${
                      isActive
                        ? 'font-bold text-white'
                        : 'font-semibold text-[#334155] dark:text-slate-300'
                    }`}
                  >
                    {MOBILE_SHORT_LABELS[item.id]}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>
      </div>

      {/* Drawer Navigasi Khusus Tablet (md sampai < lg) */}
      {drawerMounted && (
        <div className="fixed inset-0 z-50 hidden md:flex lg:hidden no-print">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className={`fixed inset-0 bg-slate-950/50 backdrop-blur-xs ${
              drawerClosing ? 'animate-backdrop-out' : 'animate-backdrop-in'
            }`}
          />
          <aside
            aria-label="Menu Navigasi Tablet"
            className={`relative z-10 w-72 max-w-[85vw] h-full glass-dropdown p-4 overflow-y-auto flex flex-col justify-between gap-4 ${
              drawerClosing ? 'animate-drawer-out' : 'animate-drawer-in'
            }`}
          >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#263042]">
            <span className="font-display font-bold text-sm text-black dark:text-white">
              Menu Navigasi
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="w-8 h-8 inline-flex items-center justify-center glass-btn-secondary rounded-lg text-black dark:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Menu navigasi seluler" className="space-y-1">
            {visibleNavItems.map((item) => {
              const isActive = activeView === item.id;
              const Icon = item.icon;
              const hasSubmenu =
                item.id === 'administrasi' ||
                item.id === 'kepegawaian' ||
                item.id === 'keuangan' ||
                item.id === 'pengaturan';
              const isExpanded =
                item.id === 'administrasi'
                  ? adminExpanded
                  : item.id === 'kepegawaian'
                    ? kepegawaianExpanded
                    : item.id === 'keuangan'
                      ? keuanganExpanded
                      : item.id === 'pengaturan'
                        ? settingsExpanded
                        : false;

              const handleMainClick = () => {
                if (item.id === 'administrasi') {
                  const next = !adminExpanded;
                  setAdminExpanded(next);
                  if (next && activeView !== 'administrasi') {
                    onNavigate('administrasi');
                  }
                  return;
                }
                if (item.id === 'kepegawaian') {
                  const next = !kepegawaianExpanded;
                  setKepegawaianExpanded(next);
                  if (next && activeView !== 'kepegawaian') {
                    onNavigate('kepegawaian');
                  }
                  return;
                }
                if (item.id === 'keuangan') {
                  const next = !keuanganExpanded;
                  setKeuanganExpanded(next);
                  if (next && activeView !== 'keuangan') {
                    onNavigate('keuangan');
                  }
                  return;
                }
                if (item.id === 'pengaturan') {
                  const next = !settingsExpanded;
                  setSettingsExpanded(next);
                  if (next && activeView !== 'pengaturan') {
                    onNavigate('pengaturan');
                  }
                  return;
                }
                onNavigate(item.id);
                onCloseMobile();
              };

              return (
                <div key={item.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={handleMainClick}
                    aria-current={isActive ? 'page' : undefined}
                    aria-expanded={hasSubmenu ? isExpanded : undefined}
                    className={`group w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A81832] ${
                      isActive
                        ? 'glass-tab-active text-[#5E0717] dark:text-[#F4A6B4]'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171D29] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#7F0D20] text-white'
                          : 'glass-inset text-slate-600 dark:text-slate-400 group-hover:text-[#7F0D20] dark:group-hover:text-[#F4A6B4]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm leading-tight truncate ${
                          isActive ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {item.label}
                        {item.id === 'kepegawaian' &&
                          showApprovalTab &&
                          pendingApprovalCount > 0 && (
                            <span className="ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#7F0D20] text-white tabular-nums">
                              {pendingApprovalCount}
                            </span>
                          )}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.subtitle}
                      </span>
                    </span>
                    {hasSubmenu && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {item.id === 'administrasi' && (
                    <div className="accordion-panel" data-open={isExpanded}>
                      <div>
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#263042] space-y-1">
                          {ADMINISTRASI_SUBMENUS.filter(
                            (sub) => isAdmin || sub.id !== 'surat'
                          ).map((sub) => {
                            const subActive =
                              activeView === 'administrasi' && administrasiTab === sub.id;
                            const SubIcon = sub.icon;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                tabIndex={isExpanded ? 0 : -1}
                                onClick={() => {
                                  onSelectAdministrasiTab(sub.id);
                                  onCloseMobile();
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all duration-200 ${
                                  subActive
                                    ? 'bg-[#7F0D20]/15 text-[#5E0717] dark:text-[#F4A6B4] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171D29]'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {item.id === 'kepegawaian' && (
                    <div className="accordion-panel" data-open={isExpanded}>
                      <div>
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#263042] space-y-1">
                          {visibleKepegawaianSubmenus.map((sub) => {
                            const subActive =
                              activeView === 'kepegawaian' && kepegawaianTab === sub.id;
                            const SubIcon = sub.icon;
                            const isReqTab = sub.id === 'persetujuan-data';
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                tabIndex={isExpanded ? 0 : -1}
                                onClick={() => {
                                  onSelectKepegawaianTab(sub.id);
                                  onCloseMobile();
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-all duration-200 ${
                                  subActive
                                    ? 'bg-[#7F0D20]/15 text-[#5E0717] dark:text-[#F4A6B4] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171D29]'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{sub.label}</span>
                                </span>
                                {isReqTab && pendingApprovalCount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#7F0D20] text-white tabular-nums">
                                    {pendingApprovalCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {item.id === 'keuangan' && (
                    <div className="accordion-panel" data-open={isExpanded}>
                      <div>
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#263042] space-y-1">
                          {KEUANGAN_SUBMENUS.filter(
                            (sub) => !assignedSchool || sub.id !== 'rekap-pembayaran-koran'
                          ).map((sub) => {
                            const subActive =
                              activeView === 'keuangan' && keuanganTab === sub.id;
                            const SubIcon = sub.icon;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                tabIndex={isExpanded ? 0 : -1}
                                onClick={() => {
                                  onSelectKeuanganTab(sub.id);
                                  onCloseMobile();
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all duration-200 ${
                                  subActive
                                    ? 'bg-[#7F0D20]/15 text-[#5E0717] dark:text-[#F4A6B4] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171D29]'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {item.id === 'pengaturan' && (
                    <div className="accordion-panel" data-open={isExpanded}>
                      <div>
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#263042] space-y-1">
                          {SETTINGS_SUBMENUS.map((sub) => {
                            const subActive =
                              activeView === 'pengaturan' && settingsTab === sub.id;
                            const SubIcon = sub.icon;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                tabIndex={isExpanded ? 0 : -1}
                                onClick={() => {
                                  if (onSelectSettingsTab) {
                                    onSelectSettingsTab(sub.id);
                                  } else {
                                    onNavigate('pengaturan');
                                  }
                                  onCloseMobile();
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all duration-200 ${
                                  subActive
                                    ? 'bg-[#7F0D20]/15 text-[#5E0717] dark:text-[#F4A6B4] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#171D29]'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-[#263042]">
          <p className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Profil Pengguna
          </p>
          <UserProfileControl
            currentAccount={currentAccount}
            workspaceRole={workspaceRole}
            assignedSchool={assignedSchool}
            onOpenAccountSettings={() => {
              onOpenAccountSettings?.();
              onCloseMobile();
            }}
            onLogout={onLogout}
            onNotify={onNotify}
          />
        </div>
        </aside>
      </div>
      )}
    </>
  );
}
