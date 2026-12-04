import { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
} from '../types/finance';
import {
  ADMINISTRASI_SUBMENUS,
  KEPEGAWAIAN_SUBMENUS,
  KEUANGAN_SUBMENUS,
  NAV_ITEMS,
} from './navItems';

interface LeftSidebarProps {
  activeView: ActiveView;
  administrasiTab: AdministrasiTab;
  kepegawaianTab: KepegawaianTab;
  keuanganTab: KeuanganTab;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (view: ActiveView) => void;
  onSelectAdministrasiTab: (tab: AdministrasiTab) => void;
  onSelectKepegawaianTab: (tab: KepegawaianTab) => void;
  onSelectKeuanganTab: (tab: KeuanganTab) => void;
}

export function LeftSidebar({
  activeView,
  administrasiTab,
  kepegawaianTab,
  keuanganTab,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectAdministrasiTab,
  onSelectKepegawaianTab,
  onSelectKeuanganTab,
}: LeftSidebarProps) {
  const [adminExpanded, setAdminExpanded] = useState(true);
  const [kepegawaianExpanded, setKepegawaianExpanded] = useState(true);
  const [keuanganExpanded, setKeuanganExpanded] = useState(true);

  useEffect(() => {
    if (activeView === 'administrasi') setAdminExpanded(true);
    if (activeView === 'kepegawaian') setKepegawaianExpanded(true);
    if (activeView === 'keuangan') setKeuanganExpanded(true);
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

  const navContent = (
    <div className="space-y-4">
      <div>
        <p className="px-2.5 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Menu Utama
        </p>

        <nav aria-label="Menu navigasi kiri" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            const Icon = item.icon;
            const hasSubmenu =
              item.id === 'administrasi' ||
              item.id === 'kepegawaian' ||
              item.id === 'keuangan';
            const isExpanded =
              item.id === 'administrasi'
                ? adminExpanded
                : item.id === 'kepegawaian'
                  ? kepegawaianExpanded
                  : item.id === 'keuangan'
                    ? keuanganExpanded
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
                  className={`group w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                      : 'text-black/85 dark:text-white/85 hover:bg-white/60 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45)]'
                        : 'glass-inset text-slate-700 dark:text-slate-300 group-hover:text-blue-700 dark:group-hover:text-blue-300'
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

                {/* Submenu Administrasi */}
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
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs sm:text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            subActive
                              ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white font-medium'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {sub.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Submenu Kepegawaian */}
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
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs sm:text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            subActive
                              ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white font-medium'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Submenu Keuangan */}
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
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs sm:text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            subActive
                              ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white font-medium'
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
    </div>
  );

  return (
    <>
      {/* Sidebar Kiri Desktop */}
      <aside
        aria-label="Menu Navigasi Kiri"
        className="hidden lg:block lg:w-60 xl:w-64 shrink-0 no-print"
      >
        <div className="sticky top-24 glass-panel rounded-2xl p-3.5 transition-colors">
          {navContent}
        </div>
      </aside>

      {/* Drawer Kiri Seluler & Tablet (< lg) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
          />
          <aside
            aria-label="Menu Navigasi Seluler"
            className="relative z-10 w-72 max-w-[85vw] h-full glass-dropdown p-4 overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/50 dark:border-white/10">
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
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
