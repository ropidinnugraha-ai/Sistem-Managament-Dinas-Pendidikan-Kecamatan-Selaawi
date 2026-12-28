import { ArrowRight, CalendarClock, ChevronDown, ChevronUp } from 'lucide-react';
import type { KepegawaianTab } from '../types/finance';
import {
  formatDurationYM,
  formatTanggalIndo as formatAsnTanggalIndo,
  type UnifiedAsnRecord,
} from '../utils/asnCalculations';

export interface DashboardAsnRetirementSummary {
  totalAsn: number;
  sudahBupCount: number;
  segeraCount: number;
  menengahCount: number;
  urgentRecords: UnifiedAsnRecord[];
}

interface DashboardRetirementSectionProps {
  asnRetirementSummary: DashboardAsnRetirementSummary;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenKepegawaian?: (tab: KepegawaianTab) => void;
}

export function DashboardRetirementSection({
  asnRetirementSummary,
  collapsed,
  onToggleCollapse,
  onOpenKepegawaian,
}: DashboardRetirementSectionProps) {
  return (
    <section
      aria-label="Pengingat Pensiun ASN"
      className={`glass-panel rounded-2xl p-4 sm:p-5 ${
        collapsed ? '' : 'space-y-4'
      } ${
        asnRetirementSummary.sudahBupCount > 0 || asnRetirementSummary.segeraCount > 0
          ? 'dark:border-[#4BE3F2]/55'
          : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-[#0A7B8A]/10 dark:bg-[#143640] text-[#075A66] dark:text-[#4BE3F2] border border-[#0A7B8A]/20 dark:border-[#4BE3F2]/35 shrink-0">
            <CalendarClock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base text-black dark:text-white">
              Pengingat Pensiun ASN
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {collapsed ? (
                <span className="font-mono tabular-nums">
                  Total {asnRetirementSummary.totalAsn} ASN · Masuk BUP: {asnRetirementSummary.sudahBupCount} · ≤ 12 bln: {asnRetirementSummary.segeraCount}
                </span>
              ) : (
                'Pemantauan ASN mendekati Batas Usia Pensiun (≤ 12 bulan) & yang sudah memasuki BUP'
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 no-print">
          {onOpenKepegawaian && !collapsed && (
            <button
              type="button"
              onClick={() => onOpenKepegawaian('masa-pensiun')}
              className="min-h-[32px] px-3 py-1.5 glass-btn-secondary rounded-lg text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5"
            >
              <span>Kelola Masa Pensiun</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Tampilkan Pengingat Pensiun ASN' : 'Ringkas Pengingat Pensiun ASN'}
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
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="glass-inset rounded-xl px-4 py-3">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Total ASN Terdata
              </p>
              <p className="font-mono font-bold text-xl tabular-nums text-black dark:text-white mt-1">
                {asnRetirementSummary.totalAsn}
              </p>
            </div>
            <div className="rounded-xl px-4 py-3 bg-rose-500/10 border border-rose-500/20">
              <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                Sudah Masuk BUP
              </p>
              <p className="font-mono font-bold text-xl tabular-nums text-rose-700 dark:text-rose-300 mt-1">
                {asnRetirementSummary.sudahBupCount}
              </p>
            </div>
            <div className="rounded-xl px-4 py-3 bg-amber-500/10 border border-amber-500/20">
              <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                Pensiun ≤ 12 Bulan
              </p>
              <p className="font-mono font-bold text-xl tabular-nums text-amber-800 dark:text-amber-300 mt-1">
                {asnRetirementSummary.segeraCount}
              </p>
            </div>
          </div>

          {asnRetirementSummary.urgentRecords.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {asnRetirementSummary.urgentRecords.map((rec) => {
                const isOverdue = rec.calc.urgency === 'lewat';
                return (
                  <div
                    key={rec.uid}
                    className="glass-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-black dark:text-white truncate">
                        {rec.nama}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {rec.category} · {rec.unitKerja || '—'}
                        {rec.calc.golongan ? ` · ${rec.calc.golongan}` : ''}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        TMT Pensiun: {formatAsnTanggalIndo(rec.calc.tmtPensiun, true)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-1 rounded-md text-[11px] font-mono font-semibold tabular-nums ${
                        isOverdue
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {isOverdue
                        ? `Lewat ${formatDurationYM(rec.calc.sisaMenjelangPensiun)}`
                        : `Sisa ${formatDurationYM(rec.calc.sisaMenjelangPensiun)}`}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-inset rounded-xl px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
              {asnRetirementSummary.totalAsn > 0
                ? `Tidak ada ASN yang sudah masuk BUP atau pensiun dalam 12 bulan ke depan (${asnRetirementSummary.menengahCount} ASN berstatus 1–3 tahun ke depan).`
                : 'Belum ada data ASN yang tercatat di menu Kepegawaian (Kepala Sekolah Depinitip, Guru ASN, atau Tendik ASN).'}
            </div>
          )}
        </>
      )}
    </section>
  );
}
