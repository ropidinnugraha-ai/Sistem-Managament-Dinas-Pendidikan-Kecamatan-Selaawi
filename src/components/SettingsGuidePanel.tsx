import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  History,
  Printer,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { ActiveView } from '../types/finance';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import {
  getLiveSystemSpecsSummary,
  GUIDE_FAQS,
  markAllGuideUpdatesRead,
  syncGuideFeatureSnapshot,
  type GuideChapter,
  type GuideTargetRoute,
} from '../utils/userGuideRegistry';

interface SettingsGuidePanelProps {
  onNavigateRoute: (route: GuideTargetRoute) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

type GuideSectionTab = 'panduan' | 'pembaruan' | 'faq';
type ModuleFilter = 'semua' | ActiveView;

export function SettingsGuidePanel({
  onNavigateRoute,
  onNotify,
}: SettingsGuidePanelProps) {
  const [syncState, setSyncState] = useState(() => syncGuideFeatureSnapshot());
  const [activeTab, setActiveTab] = useState<GuideSectionTab>('panduan');
  const guideSlideClass = useDirectionalSlide(
    activeTab,
    ['panduan', 'pembaruan', 'faq'] as const,
    'subtab'
  );
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const guideTabPill = useSlidingPill<GuideSectionTab>(activeTab, [syncState.changelog.length]);
  const moduleFilterPill = useSlidingPill<ModuleFilter>(moduleFilter, [syncState.modules.length]);

  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const id of syncState.snapshot.unreadChapterIds) {
      initial[id] = true;
    }
    if (Object.keys(initial).length === 0) {
      initial['dashboard-pensiun'] = true;
      initial['keu-sd'] = true;
    }
    return initial;
  });

  const liveSpecs = useMemo(() => getLiveSystemSpecsSummary(), []);
  const unreadSet = useMemo(
    () => new Set(syncState.snapshot.unreadChapterIds),
    [syncState.snapshot.unreadChapterIds]
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredModules = useMemo(() => {
    return syncState.modules
      .filter((mod) => moduleFilter === 'semua' || mod.id === moduleFilter)
      .map((mod) => {
        const matchedChapters = mod.chapters.filter((ch) => {
          if (!normalizedSearch) return true;
          const haystack = [
            mod.title,
            ch.title,
            ch.routeLabel,
            ch.purpose,
            ...ch.steps,
            ...ch.tips,
            ...(ch.liveSpecs ?? []),
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalizedSearch);
        });
        return {
          ...mod,
          chapters: matchedChapters,
        };
      })
      .filter((mod) => mod.chapters.length > 0);
  }, [syncState.modules, moduleFilter, normalizedSearch]);

  const filteredChangelog = useMemo(() => {
    return syncState.changelog.filter((item) => {
      if (moduleFilter !== 'semua' && item.moduleId !== moduleFilter) return false;
      if (!normalizedSearch) return true;
      return `${item.title} ${item.description} ${item.moduleLabel} ${item.date}`
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [syncState.changelog, moduleFilter, normalizedSearch]);

  const filteredFaqs = useMemo(() => {
    return GUIDE_FAQS.filter((faq) => {
      if (moduleFilter !== 'semua' && faq.moduleId !== moduleFilter) return false;
      if (!normalizedSearch) return true;
      return `${faq.question} ${faq.answer}`.toLowerCase().includes(normalizedSearch);
    });
  }, [moduleFilter, normalizedSearch]);

  const toggleChapter = (id: string) => {
    setExpandedChapterIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleManualSync = () => {
    const refreshed = syncGuideFeatureSnapshot();
    setSyncState(refreshed);
    onNotify('Buku Panduan & Bantuan disinkronkan dengan daftar fitur aplikasi terkini.', 'success');
  };

  const handleMarkAllRead = () => {
    const updated = markAllGuideUpdatesRead();
    if (updated) {
      setSyncState((prev) => ({
        ...prev,
        snapshot: updated,
      }));
      onNotify('Semua pembaruan fitur ditandai sudah dibaca.', 'success');
    }
  };

  const handleOpenChapterFromChangelog = (chapterIds: string[], moduleId: ActiveView) => {
    setActiveTab('panduan');
    setModuleFilter(moduleId);
    setSearchQuery('');
    if (chapterIds.length > 0) {
      setExpandedChapterIds((prev) => {
        const next = { ...prev };
        for (const id of chapterIds) next[id] = true;
        return next;
      });
    }
  };

  const renderChapter = (ch: GuideChapter) => {
    const isExpanded = Boolean(normalizedSearch || expandedChapterIds[ch.id]);
    const isUnread = unreadSet.has(ch.id);

    return (
      <div key={ch.id} className="px-5 sm:px-6 py-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => toggleChapter(ch.id)}
            aria-expanded={isExpanded}
            className="flex-1 text-left flex items-start gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8C8] rounded-lg"
          >
            <span className="mt-0.5 text-slate-500 dark:text-slate-400 group-hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] dark:group-hover:text-[#4BE3F2] shrink-0">
              {isExpanded ? (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 space-y-1">
              <span className="block font-display font-semibold text-sm sm:text-base text-black dark:text-white group-hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] dark:group-hover:text-[#4BE3F2] transition-colors">
                {ch.title}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                <span>{ch.routeLabel}</span>
                {isUnread && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                      Pembaruan Terbaru
                    </span>
                  </>
                )}
                {ch.isAutoDiscovered && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      Terdeteksi Otomatis
                    </span>
                  </>
                )}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateRoute(ch.targetRoute)}
            className="min-h-[34px] px-3 py-1.5 glass-btn-secondary rounded-lg font-mono text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5 shrink-0 self-start whitespace-nowrap"
          >
            <span>Buka Menu</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {isExpanded && (
          <div className="mt-4 pl-6.5 space-y-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            <p className="text-slate-700 dark:text-slate-200">{ch.purpose}</p>

            <div className="space-y-2">
              <h5 className="text-xs font-semibold text-black dark:text-white">
                Langkah Penggunaan
              </h5>
              <ol className="space-y-1.5">
                {ch.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px]">
                    <span className="font-mono tabular-nums font-semibold text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {ch.tips.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
                <h5 className="text-xs font-semibold text-black dark:text-white">
                  Catatan Penting
                </h5>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {ch.tips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {ch.liveSpecs && ch.liveSpecs.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-[#4B6073] space-y-1">
                <h5 className="text-xs font-semibold text-black dark:text-white">
                  Konfigurasi Aktif Saat Ini
                </h5>
                <ul className="space-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {ch.liveSpecs.map((spec, idx) => (
                    <li key={idx}>— {spec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan & Kontrol Utama */}
      <section
        aria-label="Ringkasan Buku Panduan dan Bantuan"
        className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white flex items-center gap-2">
              <BookOpen className="w-4.5 h-4.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Buku Panduan &amp; Bantuan</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Panduan operasional setiap menu beserta catatan pembaruan yang otomatis tersinkron ketika fitur atau fungsi aplikasi berubah.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            {unreadSet.size > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="min-h-[38px] px-3.5 py-2 glass-btn-secondary rounded-xl font-mono text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tandai Sudah Dibaca</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleManualSync}
              className="min-h-[38px] px-3.5 py-2 glass-btn-secondary rounded-xl font-mono text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sinkronkan Fitur</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[38px] px-3.5 py-2 glass-btn-primary rounded-xl font-mono text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cetak Panduan</span>
            </button>
          </div>
        </div>

        {/* Statistik Ringkas (Tabular Numerals, tanpa badge kapsul) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#4B6073] pt-3 border-t border-slate-200 dark:border-[#4B6073]">
          <div className="py-2 sm:py-1 sm:pr-5">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Cakupan Navigasi Tersinkron
            </p>
            <p className="font-mono font-bold text-base sm:text-lg tabular-nums text-black dark:text-white mt-0.5">
              {liveSpecs.totalMenus} Menu · {liveSpecs.totalSubmenus} Submenu
            </p>
          </div>
          <div className="py-2 sm:py-1 sm:px-5">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Riwayat Pembaruan Fitur
            </p>
            <p className="font-mono font-bold text-base sm:text-lg tabular-nums text-black dark:text-white mt-0.5">
              {syncState.changelog.length} Catatan · Tahun {liveSpecs.rekapYearsLabel}
            </p>
          </div>
          <div className="py-2 sm:py-1 sm:pl-5">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pembaruan Terbaru
            </p>
            <p className="font-mono font-bold text-base sm:text-lg tabular-nums text-[#075A66] dark:text-[#4BE3F2] mt-0.5">
              {unreadSet.size > 0 ? `${unreadSet.size} Bagian Baru` : 'Semua Sudah Dibaca'}
            </p>
          </div>
        </div>

        {/* Pencarian & Tab Seksi */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 no-print">
          <div
            ref={guideTabPill.containerRef}
            className="relative grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 glass-inset rounded-xl w-full sm:w-auto"
          >
            <SlidingPillBackdrop pillStyle={guideTabPill.pillStyle} roundedClass="rounded-lg" />
            <button
              ref={guideTabPill.setItemRef('panduan')}
              type="button"
              onClick={() => setActiveTab('panduan')}
              className={`relative z-10 px-1.5 sm:px-3 py-1.5 rounded-lg font-mono text-[10.5px] sm:text-xs leading-tight font-semibold transition-all duration-200 active:scale-[0.96] inline-flex flex-col sm:flex-row items-center justify-center text-center gap-1 sm:gap-1.5 sm:whitespace-nowrap ${
                activeTab === 'panduan'
                  ? `${guideTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Panduan Menu</span>
            </button>
            <button
              ref={guideTabPill.setItemRef('pembaruan')}
              type="button"
              onClick={() => setActiveTab('pembaruan')}
              className={`relative z-10 px-1.5 sm:px-3 py-1.5 rounded-lg font-mono text-[10.5px] sm:text-xs leading-tight font-semibold transition-all duration-200 active:scale-[0.96] inline-flex flex-col sm:flex-row items-center justify-center text-center gap-1 sm:gap-1.5 sm:whitespace-nowrap ${
                activeTab === 'pembaruan'
                  ? `${guideTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Pembaruan Fitur ({syncState.changelog.length})</span>
            </button>
            <button
              ref={guideTabPill.setItemRef('faq')}
              type="button"
              onClick={() => setActiveTab('faq')}
              className={`relative z-10 px-1.5 sm:px-3 py-1.5 rounded-lg font-mono text-[10.5px] sm:text-xs leading-tight font-semibold transition-all duration-200 active:scale-[0.96] inline-flex flex-col sm:flex-row items-center justify-center text-center gap-1 sm:gap-1.5 sm:whitespace-nowrap ${
                activeTab === 'faq'
                  ? `${guideTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tanya Jawab ({GUIDE_FAQS.length})</span>
            </button>
          </div>

          <div className="relative w-full md:w-80">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari fitur, langkah, atau bantuan..."
              aria-label="Cari di Buku Panduan dan Bantuan"
              className="w-full min-h-[38px] pl-9 pr-8 py-1.5 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-black dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Modul */}
        <div
          ref={moduleFilterPill.containerRef}
          className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl no-print"
        >
          <SlidingPillBackdrop pillStyle={moduleFilterPill.pillStyle} roundedClass="rounded-lg" />
          <button
            ref={moduleFilterPill.setItemRef('semua')}
            type="button"
            onClick={() => setModuleFilter('semua')}
            className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-medium transition-all duration-200 active:scale-[0.96] whitespace-nowrap ${
              moduleFilter === 'semua'
                ? `${moduleFilterPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                : 'text-slate-700 dark:text-slate-200 hover:text-black dark:hover:text-white'
            }`}
          >
            Semua Menu
          </button>
          {syncState.modules.map((mod) => (
            <button
              key={mod.id}
              ref={moduleFilterPill.setItemRef(mod.id)}
              type="button"
              onClick={() => setModuleFilter(mod.id)}
              className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-medium transition-all duration-200 active:scale-[0.96] whitespace-nowrap ${
                moduleFilter === mod.id
                  ? `${moduleFilterPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                  : 'text-slate-700 dark:text-slate-200 hover:text-black dark:hover:text-white'
              }`}
            >
              {mod.title}
            </button>
          ))}
        </div>
      </section>

      <div key={activeTab} className={guideSlideClass}>
      {/* Konten Tab: Panduan Menu */}
      {activeTab === 'panduan' && (
        <div className="space-y-5">
          {filteredModules.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-black dark:text-white">
                Tidak ada bab panduan yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setModuleFilter('semua');
                }}
                className="min-h-[36px] px-4 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white"
              >
                Tampilkan Semua Panduan
              </button>
            </div>
          ) : (
            filteredModules.map((mod) => (
              <section
                key={mod.id}
                aria-label={`Panduan Menu ${mod.title}`}
                className="glass-panel rounded-2xl overflow-hidden divide-y divide-slate-200 dark:divide-[#4B6073]"
              >
                <div className="px-5 sm:px-6 py-4 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-display font-bold text-base text-black dark:text-white">
                      {mod.title}
                    </h4>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {mod.chapters.length} bagian
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {mod.overview}
                  </p>
                </div>

                {mod.chapters.map((ch) => renderChapter(ch))}
              </section>
            ))
          )}
        </div>
      )}

      {/* Konten Tab: Pembaruan Fitur Otomatis */}
      {activeTab === 'pembaruan' && (
        <section
          aria-label="Riwayat Pembaruan Fitur Otomatis"
          className="glass-panel rounded-2xl overflow-hidden divide-y divide-slate-200 dark:divide-[#4B6073]"
        >
          <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-base text-black dark:text-white">
                Catatan Perubahan Fitur &amp; Fungsi
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Terakhir disinkronkan: {new Date(syncState.snapshot.lastSyncedAt).toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          {filteredChangelog.length === 0 ? (
            <div className="px-6 py-8 text-center text-xs text-slate-600 dark:text-slate-300">
              Tidak ada catatan pembaruan yang sesuai filter saat ini.
            </div>
          ) : (
            filteredChangelog.map((entry) => (
              <div
                key={entry.id}
                className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-mono tabular-nums font-semibold text-black dark:text-white">
                      {entry.date}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.moduleLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        entry.source === 'auto-detected'
                          ? 'font-semibold text-amber-700 dark:text-amber-300'
                          : 'text-[#075A66] dark:text-[#4BE3F2] font-medium'
                      }
                    >
                      {entry.source === 'auto-detected'
                        ? 'Terdeteksi Otomatis'
                        : 'Pembaruan Sistem'}
                    </span>
                  </div>
                  <h5 className="font-display font-semibold text-sm text-black dark:text-white">
                    {entry.title}
                  </h5>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {entry.description}
                  </p>
                </div>

                {entry.relatedChapterIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenChapterFromChangelog(entry.relatedChapterIds, entry.moduleId)
                    }
                    className="min-h-[34px] px-3 py-1.5 glass-btn-secondary rounded-lg font-mono text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5 shrink-0 self-start whitespace-nowrap"
                  >
                    <span>Lihat Panduan</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {/* Konten Tab: Tanya Jawab (FAQ) */}
      {activeTab === 'faq' && (
        <section
          aria-label="Tanya Jawab dan Bantuan Cepat"
          className="glass-panel rounded-2xl overflow-hidden divide-y divide-slate-200 dark:divide-[#4B6073]"
        >
          <div className="px-5 sm:px-6 py-4">
            <h4 className="font-display font-bold text-base text-black dark:text-white">
              Pertanyaan Umum &amp; Solusi Cepat
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Jawaban praktis untuk kendala atau aturan perhitungan yang sering ditanyakan
            </p>
          </div>

          {filteredFaqs.length === 0 ? (
            <div className="px-6 py-8 text-center text-xs text-slate-600 dark:text-slate-300">
              Tidak ada pertanyaan yang sesuai dengan pencarian Anda.
            </div>
          ) : (
            filteredFaqs.map((faq, idx) => (
              <div key={faq.id} className="px-5 sm:px-6 py-4 space-y-1.5">
                <p className="font-display font-semibold text-sm text-black dark:text-white flex items-baseline gap-2">
                  <span className="font-mono tabular-nums text-xs text-[#0A7B8A] dark:text-[#4BE3F2]">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span>{faq.question}</span>
                </p>
                <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed pl-0 sm:pl-6">
                  {faq.answer}
                </p>
              </div>
            ))
          )}
        </section>
      )}
      </div>
    </div>
  );
}
