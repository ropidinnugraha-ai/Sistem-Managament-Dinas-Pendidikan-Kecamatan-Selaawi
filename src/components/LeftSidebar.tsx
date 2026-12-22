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
import { SchoolPreviewControl } from './SchoolPreviewControl';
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
  canPreviewSchool?: boolean;
  previewSchool?: string | null;
  availableSchoolNames?: string[];
  onStartPreviewSchool?: (schoolName: string) => void;
  onExitPreviewSchool?: () => void;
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
  canPreviewSchool = false,
  previewSchool = null,
  availableSchoolNames = [],
  onStartPreviewSchool,
  onExitPreviewSchool,
}: LeftSidebarProps) {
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

  const MOBILE_SHORT_LABELS: Record<ActiveView, string> = {
    dashboard: 'Beranda',
    administrasi: 'Admin',
    kepegawaian: 'Pegawai',
    keuangan: 'Keuangan',
    pengaturan: 'Setelan',
  };

  const [drawerMounted, setDrawerMounted] = useState(mobileOpen);
  const [drawerClosing, setDrawerClosing] = useState(false);

  const [adminExpanded, setAdminExpanded] = useState(false);
  const [kepegawaianExpanded, setKepegawaianExpanded] = useState(false);
  const [keuanganExpanded, setKeuanganExpanded] = useState(false);
  const [settingsExpanded, setSettingsExpanded] = useState(false);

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
      }, 260);
      return () => window.clearTimeout(timer);
    }
  }, [mobileOpen, drawerMounted]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const activeDockIndex = visibleNavItems.findIndex((item) => item.id === activeView);

  return (
    <>
      {/* Navigasi Bawah Mengambang Khusus Mobile / HP (< md) */}
      <div className="md:hidden no-print">
        <aside
          aria-label="Menu Navigasi Seluler"
          className="fixed bottom-[max(0.625rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.75rem)] max-w-[380px]"
        >
          <nav
            aria-label="Navigasi utama seluler"
            className="relative flex items-center justify-between rounded-[22px] p-1.5 glass-dock"
          >
            {activeDockIndex >= 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-1.5"
              >
                <div
                  className="dock-pill-slider h-full rounded-2xl bg-[#4CE0EE] dark:bg-[#4BE3F2] border-2 border-[#111418] dark:border-[#9FF3FC] shadow-[0_2px_0_#111418] dark:shadow-[0_2px_0_#040608]"
                  style={{
                    width: `${100 / visibleNavItems.length}%`,
                    transform: `translate3d(${activeDockIndex * 100}%, 0, 0)`,
                  }}
                />
              </div>
            )}

            {visibleNavItems.map((item) => {
              const isActive = activeView === item.id;
              const Icon = item.icon;
              const showBadge =
                item.id === 'kepegawaian' &&
                showApprovalTab &&
                pendingApprovalCount > 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative z-10 flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 px-1 transition-all duration-280 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111418] dark:focus-visible:ring-[#4BE3F2] ${
                    isActive
                      ? 'text-[#111418] dark:text-[#0B0F13]'
                      : 'text-[#334155] dark:text-slate-300'
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <Icon
                      className={`w-[18px] h-[18px] transition-transform duration-280 ease-[cubic-bezier(0.22,1.12,0.36,1)] ${
                        isActive ? 'stroke-[2.3] scale-[1.08] -translate-y-[1px]' : 'stroke-[1.85]'
                      }`}
                      aria-hidden="true"
                    />
                    {showBadge && (
                      <span
                        className={`absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full text-[8px] font-mono font-bold leading-none inline-flex items-center justify-center tabular-nums border transition-colors duration-240 ${
                          isActive
                            ? 'bg-[#111418] text-[#4CE0EE] border-[#111418]'
                            : 'bg-[#4CE0EE] text-[#111418] border-[#111418] dark:bg-[#4BE3F2] dark:text-[#0B0F13]'
                        }`}
                      >
                        {pendingApprovalCount > 9 ? '9+' : pendingApprovalCount}
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[10px] leading-none tracking-[-0.01em] truncate max-w-full transition-all duration-240 ${
                      isActive
                        ? 'font-extrabold text-[#111418] dark:text-[#0B0F13]'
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
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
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
                    className={`group w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8] ${
                      isActive
                        ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13]'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A232D] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#111418] text-[#4CE0EE] dark:bg-[#0B0F13] dark:text-[#4BE3F2]'
                          : 'glass-inset text-slate-600 dark:text-slate-300 group-hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] dark:group-hover:text-[#4BE3F2]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm leading-tight truncate ${
                          isActive ? 'font-bold' : 'font-medium'
                        }`}
                      >
                        {item.label}
                        {item.id === 'kepegawaian' &&
                          showApprovalTab &&
                          pendingApprovalCount > 0 && (
                            <span
                              className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                                isActive
                                  ? 'bg-[#111418] text-[#4CE0EE] dark:bg-[#0B0F13] dark:text-[#4BE3F2]'
                                  : 'bg-[#4CE0EE] text-[#111418] border border-[#111418] dark:bg-[#4BE3F2] dark:text-[#0B0F13]'
                              }`}
                            >
                              {pendingApprovalCount}
                            </span>
                          )}
                      </span>
                      <span
                        className={`block text-[11px] truncate mt-0.5 ${
                          isActive
                            ? 'text-[#111418]/80 dark:text-[#0B0F13]/85 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </span>
                    </span>
                    {hasSubmenu && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isActive
                            ? 'text-[#111418] dark:text-[#0B0F13]'
                            : 'text-slate-500 dark:text-slate-400'
                        } ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {item.id === 'administrasi' && (
                    <div className="accordion-panel" data-open={isExpanded}>
                      <div>
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#4B6073] space-y-1">
                          {ADMINISTRASI_SUBMENUS.filter((sub) =>
                            isAdmin
                              ? sub.id !== 'rekap-pembayaran'
                              : sub.id !== 'surat'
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
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all duration-200 active:scale-[0.97] ${
                                  subActive
                                    ? 'bg-[#0A7B8A]/15 text-[#075A66] dark:text-[#4BE3F2] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A232D]'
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
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#4B6073] space-y-1">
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
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs transition-all duration-200 active:scale-[0.97] ${
                                  subActive
                                    ? 'bg-[#0A7B8A]/15 text-[#075A66] dark:text-[#4BE3F2] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A232D]'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{sub.label}</span>
                                </span>
                                {isReqTab && pendingApprovalCount > 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums transition-colors duration-200 ${
                                      subActive
                                        ? 'bg-[#111418] text-[#4CE0EE] dark:bg-[#0B0F13] dark:text-[#4BE3F2]'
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
                      </div>
                    </div>
                  )}

                  {item.id === 'keuangan' && (
                    <div className="accordion-panel" data-open={isExpanded}>
                      <div>
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#4B6073] space-y-1">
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
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all duration-200 active:scale-[0.97] ${
                                  subActive
                                    ? 'bg-[#0A7B8A]/15 text-[#075A66] dark:text-[#4BE3F2] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A232D]'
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
                        <div className="ml-4 pl-3 pt-1 border-l border-slate-200 dark:border-[#4B6073] space-y-1">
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
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all duration-200 active:scale-[0.97] ${
                                  subActive
                                    ? 'bg-[#0A7B8A]/15 text-[#075A66] dark:text-[#4BE3F2] font-semibold'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A232D]'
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

        <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] space-y-2.5">
          {canPreviewSchool && onStartPreviewSchool && onExitPreviewSchool && (
            <SchoolPreviewControl
              previewSchool={previewSchool}
              availableSchoolNames={availableSchoolNames}
              onStartPreview={onStartPreviewSchool}
              onExitPreview={onExitPreviewSchool}
              variant="drawer"
              onAfterAction={onCloseMobile}
            />
          )}
          <div>
            <p className="px-2 pb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Profil Pengguna
            </p>
            <UserProfileControl
              currentAccount={currentAccount}
              workspaceRole={workspaceRole}
              assignedSchool={assignedSchool}
              isPreviewingSchool={Boolean(previewSchool)}
              onOpenAccountSettings={() => {
                onOpenAccountSettings?.();
                onCloseMobile();
              }}
              onLogout={onLogout}
              onNotify={onNotify}
            />
          </div>
        </div>
        </aside>
      </div>
      )}
    </>
  );
}
