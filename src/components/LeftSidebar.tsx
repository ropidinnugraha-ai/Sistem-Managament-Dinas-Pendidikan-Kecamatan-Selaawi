import { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
  SettingsTab,
} from '../types/finance';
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
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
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
  onNotify,
}: LeftSidebarProps) {
  const [adminExpanded, setAdminExpanded] = useState(true);
  const [kepegawaianExpanded, setKepegawaianExpanded] = useState(true);
  const [keuanganExpanded, setKeuanganExpanded] = useState(true);
  const [settingsExpanded, setSettingsExpanded] = useState(true);

  useEffect(() => {
    if (activeView === 'administrasi') setAdminExpanded(true);
    if (activeView === 'kepegawaian') setKepegawaianExpanded(true);
    if (activeView === 'keuangan') setKeuanganExpanded(true);
    if (activeView === 'pengaturan') setSettingsExpanded(true);
  }, [activeView]);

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

  if (!mobileOpen) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden flex no-print">
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
      />
      <aside
        aria-label="Menu Navigasi Seluler"
        className="relative z-10 w-72 max-w-[85vw] h-full glass-dropdown p-4 overflow-y-auto flex flex-col justify-between gap-4"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/50 dark:border-white/10">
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
            {NAV_ITEMS.map((item) => {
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
                  if (activeView === 'administrasi') {
                    setAdminExpanded((prev) => !prev);
                  } else {
                    setAdminExpanded(true);
                    onNavigate('administrasi');
                  }
                  return;
                }
                if (item.id === 'kepegawaian') {
                  if (activeView === 'kepegawaian') {
                    setKepegawaianExpanded((prev) => !prev);
                  } else {
                    setKepegawaianExpanded(true);
                    onNavigate('kepegawaian');
                  }
                  return;
                }
                if (item.id === 'keuangan') {
                  if (activeView === 'keuangan') {
                    setKeuanganExpanded((prev) => !prev);
                  } else {
                    setKeuanganExpanded(true);
                    onNavigate('keuangan');
                  }
                  return;
                }
                if (item.id === 'pengaturan') {
                  if (activeView === 'pengaturan') {
                    setSettingsExpanded((prev) => !prev);
                  } else {
                    setSettingsExpanded(true);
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
                    className={`group w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F] ${
                      isActive
                        ? 'glass-tab-active text-[#1B4332] dark:text-emerald-300'
                        : 'text-[#18261E]/85 dark:text-[#ECF4EF]/85 hover:bg-white/60 dark:hover:bg-emerald-500/10 hover:text-[#18261E] dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#2D6A4F] dark:bg-emerald-600 text-white shadow-[0_4px_12px_-2px_rgba(27,67,50,0.45)]'
                          : 'glass-inset text-[#4A6154] dark:text-emerald-200/80 group-hover:text-[#1B4332] dark:group-hover:text-emerald-300'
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
                      </span>
                      <span className="block text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                        {item.subtitle}
                      </span>
                    </span>
                    {hasSubmenu && (
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {item.id === 'administrasi' && isExpanded && (
                    <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                      {ADMINISTRASI_SUBMENUS.map((sub) => {
                        const subActive =
                          activeView === 'administrasi' && administrasiTab === sub.id;
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onSelectAdministrasiTab(sub.id);
                              onCloseMobile();
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all ${
                              subActive
                                ? 'bg-[#2D6A4F]/15 dark:bg-emerald-500/20 text-[#1B4332] dark:text-emerald-300 font-semibold'
                                : 'text-[#31453A] dark:text-emerald-100/80 hover:bg-white/55 dark:hover:bg-emerald-500/10'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {item.id === 'kepegawaian' && isExpanded && (
                    <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                      {KEPEGAWAIAN_SUBMENUS.map((sub) => {
                        const subActive =
                          activeView === 'kepegawaian' && kepegawaianTab === sub.id;
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onSelectKepegawaianTab(sub.id);
                              onCloseMobile();
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all ${
                              subActive
                                ? 'bg-[#2D6A4F]/15 dark:bg-emerald-500/20 text-[#1B4332] dark:text-emerald-300 font-semibold'
                                : 'text-[#31453A] dark:text-emerald-100/80 hover:bg-white/55 dark:hover:bg-emerald-500/10'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {item.id === 'keuangan' && isExpanded && (
                    <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                      {KEUANGAN_SUBMENUS.map((sub) => {
                        const subActive =
                          activeView === 'keuangan' && keuanganTab === sub.id;
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onSelectKeuanganTab(sub.id);
                              onCloseMobile();
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all ${
                              subActive
                                ? 'bg-[#2D6A4F]/15 dark:bg-emerald-500/20 text-[#1B4332] dark:text-emerald-300 font-semibold'
                                : 'text-[#31453A] dark:text-emerald-100/80 hover:bg-white/55 dark:hover:bg-emerald-500/10'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {item.id === 'pengaturan' && isExpanded && (
                    <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                      {SETTINGS_SUBMENUS.map((sub) => {
                        const subActive =
                          activeView === 'pengaturan' && settingsTab === sub.id;
                        const SubIcon = sub.icon;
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
                              onCloseMobile();
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-all ${
                              subActive
                                ? 'bg-[#2D6A4F]/15 dark:bg-emerald-500/20 text-[#1B4332] dark:text-emerald-300 font-semibold'
                                : 'text-[#31453A] dark:text-emerald-100/80 hover:bg-white/55 dark:hover:bg-emerald-500/10'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="pt-3 border-t border-black/[0.08] dark:border-white/10">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Profil Pengguna
          </p>
          <UserProfileControl onLogout={onLogout} onNotify={onNotify} />
        </div>
      </aside>
    </div>
  );
}
