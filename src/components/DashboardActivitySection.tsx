import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  IdCard,
  ListChecks,
  Mail,
  Users,
  Wallet,
} from 'lucide-react';
import { useSlidingPill } from '../hooks/useSlidingPill';
import type { ActivityLogItem, ActivityModule } from '../types/finance';
import {
  ACTIVITY_FILTER_TABS,
  formatActivityTime,
  getDataTypeTextClass,
  getModuleLabel,
  resolveActivityDisplayMeta,
  type ActivityFilter,
} from '../utils/dashboardHelpers';
import { formatTanggalIndo } from '../utils/formatters';
import { SlidingPillBackdrop } from './SlidingPill';

function renderActivityIcon(module: ActivityModule) {
  switch (module) {
    case 'keuangan':
      return <Wallet className="w-3.5 h-3.5 text-[#4BE3F2]" aria-hidden="true" />;
    case 'surat':
      return <Mail className="w-3.5 h-3.5 text-[#F6CFA5]" aria-hidden="true" />;
    case 'daftar-1':
      return <ListChecks className="w-3.5 h-3.5 text-[#F2B880]" aria-hidden="true" />;
    case 'rapat':
      return <Users className="w-3.5 h-3.5 text-[#4BE3F2]" aria-hidden="true" />;
    case 'kepegawaian':
      return <IdCard className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />;
    case 'agenda':
      return <CalendarIcon className="w-3.5 h-3.5 text-[#F2B880]" aria-hidden="true" />;
    default:
      return <ClipboardList className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
  }
}

interface DashboardActivitySectionProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  totalActivitiesCount: number;
  filteredActivities: ActivityLogItem[];
  manualActivityCount: number;
  activityFilter: ActivityFilter;
  onChangeFilter: (filter: ActivityFilter) => void;
  onClearActivityLogs: () => void;
}

export function DashboardActivitySection({
  collapsed,
  onToggleCollapse,
  totalActivitiesCount,
  filteredActivities,
  manualActivityCount,
  activityFilter,
  onChangeFilter,
  onClearActivityLogs,
}: DashboardActivitySectionProps) {
  const activityFilterPill = useSlidingPill<ActivityFilter>(
    collapsed ? null : activityFilter,
    [collapsed]
  );

  return (
    <section
      aria-label="Riwayat Aktivitas"
      className="glass-panel rounded-2xl overflow-hidden"
    >
      <div
        className={`px-4 py-3.5 sm:px-5 sm:py-4 space-y-3 ${
          collapsed ? '' : 'border-b border-slate-200 dark:border-[#4B6073]'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base text-black dark:text-white">
              Riwayat Aktivitas
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
              {collapsed ? (
                <span className="font-mono tabular-nums">
                  {totalActivitiesCount} catatan aktivitas tersimpan
                </span>
              ) : (
                <span>
                  Seluruh pencatatan Keuangan &amp; Administrasi sesuai tipe data yang diinput (
                  <span className="font-mono tabular-nums font-semibold">
                    {filteredActivities.length}
                  </span>{' '}
                  tampil)
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 no-print">
            {!collapsed && manualActivityCount > 0 && (
              <button
                type="button"
                onClick={onClearActivityLogs}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap"
              >
                Bersihkan Log Manual
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Tampilkan Riwayat Aktivitas' : 'Ringkas Riwayat Aktivitas'}
              className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
            >
              <span>{collapsed ? 'Tampilkan' : 'Ringkas'}</span>
              {collapsed ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {!collapsed && (
          <div
            ref={activityFilterPill.containerRef}
            className="relative flex items-center gap-1 p-1 rounded-xl glass-inset overflow-x-auto no-native-scrollbar"
          >
            <SlidingPillBackdrop pillStyle={activityFilterPill.pillStyle} roundedClass="rounded-lg" />
            {ACTIVITY_FILTER_TABS.map((tab) => {
              const active = activityFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={activityFilterPill.setItemRef(tab.id)}
                  type="button"
                  onClick={() => onChangeFilter(tab.id)}
                  className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.96] ${
                    active
                      ? `${activityFilterPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                      : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!collapsed &&
        (filteredActivities.length > 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-[#4B6073] max-h-[540px] overflow-y-auto">
            {filteredActivities.map((log) => {
              const { dataType, inputDate } = resolveActivityDisplayMeta(log);
              return (
                <div
                  key={log.id}
                  className="px-4 py-3 sm:px-5 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-[#1A232D] transition-colors"
                >
                  <span className="mt-0.5 w-7 h-7 rounded-lg glass-inset flex items-center justify-center shrink-0">
                    {renderActivityIcon(log.module)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-black dark:text-white break-words">
                      <span className={`font-semibold ${getDataTypeTextClass(log.module)}`}>
                        {dataType}
                      </span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span>{log.action}</span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 break-words mt-0.5">
                      {log.detail}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {getModuleLabel(log.module)} · Tanggal Input{' '}
                        {formatTanggalIndo(inputDate)} · {formatActivityTime(log.timestamp)}
                      </span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-12 px-5 text-center text-xs text-slate-600 dark:text-slate-400">
            Belum ada riwayat aktivitas untuk kategori ini.
          </div>
        ))}
    </section>
  );
}
