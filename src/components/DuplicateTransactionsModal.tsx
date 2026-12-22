import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Copy, Trash2, X } from 'lucide-react';
import { formatRupiah } from '../utils/formatters';
import {
  buildMediaMonthlyTransactionIndex,
  buildSdMonthlyTransactionIndex,
  findDuplicatePemasukanGroups,
  findDuplicatePengeluaranGroups,
  MONTH_FULL_LABELS,
  type MonthKey,
  type RekapKoranState,
  type RekapPemasukanItem,
  type RekapPengeluaranItem,
} from '../utils/rekapKoranStorage';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

export interface DuplicateTransactionsModalProps {
  open: boolean;
  mode: 'both' | 'pemasukan' | 'pengeluaran';
  state: RekapKoranState;
  onClose: () => void;
  onDeletePemasukan: (id: string) => void;
  onDeletePengeluaran: (id: string) => void;
  onDeleteAllExactDuplicates: (
    pemasukanIds: string[],
    pengeluaranIds: string[]
  ) => void;
}

interface SameMonthCandidate {
  key: string;
  entityLabel: string;
  monthKey: MonthKey;
  kind: 'pemasukan' | 'pengeluaran';
  entries: Array<{
    id: string;
    tanggal: string;
    category: string;
    keterangan: string;
    allocatedAmount: number;
    totalAmount: number;
  }>;
}

export function DuplicateTransactionsModal({
  open,
  mode,
  state,
  onClose,
  onDeletePemasukan,
  onDeletePengeluaran,
  onDeleteAllExactDuplicates,
}: DuplicateTransactionsModalProps) {
  const [activeTab, setActiveTab] = useState<'exact' | 'same-month'>('exact');
  const tabSlideClass = useDirectionalSlide(
    activeTab,
    ['exact', 'same-month'] as const,
    'subtab'
  );

  const pemasukanDupGroups = useMemo(
    () =>
      mode === 'pengeluaran'
        ? []
        : findDuplicatePemasukanGroups(state.rincianPemasukan),
    [mode, state.rincianPemasukan]
  );

  const pengeluaranDupGroups = useMemo(
    () =>
      mode === 'pemasukan'
        ? []
        : findDuplicatePengeluaranGroups(state.rincianPengeluaran),
    [mode, state.rincianPengeluaran]
  );

  const exactPemasukanIds = useMemo(
    () => pemasukanDupGroups.flatMap((g) => g.duplicates.map((d) => d.id)),
    [pemasukanDupGroups]
  );

  const exactPengeluaranIds = useMemo(
    () => pengeluaranDupGroups.flatMap((g) => g.duplicates.map((d) => d.id)),
    [pengeluaranDupGroups]
  );

  const totalExactDuplicates =
    exactPemasukanIds.length + exactPengeluaranIds.length;

  const exactIdSet = useMemo(
    () => new Set([...exactPemasukanIds, ...exactPengeluaranIds]),
    [exactPemasukanIds, exactPengeluaranIds]
  );

  const sameMonthCandidates = useMemo<SameMonthCandidate[]>(() => {
    const out: SameMonthCandidate[] = [];

    if (mode !== 'pengeluaran') {
      const sdMap = buildSdMonthlyTransactionIndex(state);
      const sdNameById = new Map(
        state.penerimaanSd.map((row) => [row.id, row.namaSekolah])
      );
      for (const [key, list] of Object.entries(sdMap)) {
        if (list.length < 2) continue;
        const nonExactCount = list.filter((e) => !exactIdSet.has(e.item.id)).length;
        if (nonExactCount < 2) continue;
        const [rowId, monthKey] = key.split(':') as [string, MonthKey];
        out.push({
          key: `in-${key}`,
          entityLabel: sdNameById.get(rowId) ?? 'Sekolah',
          monthKey,
          kind: 'pemasukan',
          entries: list.map((e) => ({
            id: e.item.id,
            tanggal: e.item.tanggal,
            category: e.item.category,
            keterangan: e.item.keterangan,
            allocatedAmount: e.allocatedAmount,
            totalAmount: e.item.pemasukan,
          })),
        });
      }
    }

    if (mode !== 'pemasukan') {
      const mediaMap = buildMediaMonthlyTransactionIndex(state);
      const mediaNameById = new Map(
        state.pembayaranKoran.map((row) => [row.id, row.namaMedia])
      );
      for (const [key, list] of Object.entries(mediaMap)) {
        if (list.length < 2) continue;
        const nonExactCount = list.filter((e) => !exactIdSet.has(e.item.id)).length;
        if (nonExactCount < 2) continue;
        const [rowId, monthKey] = key.split(':') as [string, MonthKey];
        out.push({
          key: `out-${key}`,
          entityLabel: mediaNameById.get(rowId) ?? 'Media',
          monthKey,
          kind: 'pengeluaran',
          entries: list.map((e) => ({
            id: e.item.id,
            tanggal: e.item.tanggal,
            category: e.item.category,
            keterangan: e.item.keterangan,
            allocatedAmount: e.allocatedAmount,
            totalAmount: e.item.pengeluaran,
          })),
        });
      }
    }

    return out;
  }, [mode, state, exactIdSet]);

  const tabPill = useSlidingPill<'exact' | 'same-month'>(open ? activeTab : null, [
    open,
    totalExactDuplicates,
    sameMonthCandidates.length,
  ]);

  if (!open) return null;

  const renderGroupItem = (
    item: RekapPemasukanItem | RekapPengeluaranItem,
    isKeep: boolean,
    kind: 'pemasukan' | 'pengeluaran'
  ) => {
    const amount =
      kind === 'pemasukan'
        ? (item as RekapPemasukanItem).pemasukan
        : (item as RekapPengeluaranItem).pengeluaran;
    return (
      <div
        key={item.id}
        className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2.5 border ${
          isKeep
            ? 'bg-emerald-500/5 border-emerald-500/20'
            : 'bg-rose-500/5 border-rose-500/25'
        }`}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
                isKeep
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {isKeep ? 'Asli (Disimpan)' : 'Double'}
            </span>
            <span className="text-xs font-semibold text-black dark:text-white">
              {item.tanggal}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
            {item.category}
          </p>
          {item.keterangan && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Ket: {item.keterangan}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`font-mono font-bold text-xs tabular-nums ${
              kind === 'pemasukan'
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-rose-700 dark:text-rose-300'
            }`}
          >
            {formatRupiah(amount)}
          </span>
          {!isKeep && (
            <button
              type="button"
              onClick={() =>
                kind === 'pemasukan'
                  ? onDeletePemasukan(item.id)
                  : onDeletePengeluaran(item.id)
              }
              title="Hapus transaksi double ini"
              aria-label={`Hapus transaksi double ${item.category}`}
              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-tx-modal-title"
    >
      <div className="animate-modal-in w-full max-w-2xl glass-panel rounded-2xl shadow-2xl border border-slate-200 dark:border-[#4B6073] overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
              <Copy className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h4
                id="duplicate-tx-modal-title"
                className="font-display font-bold text-base text-black dark:text-white"
              >
                Deteksi &amp; Hapus Transaksi Double
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Periksa transaksi ganda agar catatan harian dan total rekap bulanan tetap akurat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal transaksi double"
            className="p-1.5 rounded-lg glass-btn-secondary text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div
            ref={tabPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={tabPill.pillStyle} roundedClass="rounded-lg" />
            <button
              ref={tabPill.setItemRef('exact')}
              type="button"
              onClick={() => setActiveTab('exact')}
              className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 ${
                activeTab === 'exact'
                  ? `${tabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <span>Duplikat Persis</span>
              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 font-mono text-[10px]">
                {totalExactDuplicates}
              </span>
            </button>
            <button
              ref={tabPill.setItemRef('same-month')}
              type="button"
              onClick={() => setActiveTab('same-month')}
              className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 ${
                activeTab === 'same-month'
                  ? `${tabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <span>Ganda di Bulan Sama</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px]">
                {sameMonthCandidates.length}
              </span>
            </button>
          </div>

          <div key={activeTab} className={tabSlideClass}>
          {activeTab === 'exact' ? (
            totalExactDuplicates === 0 ? (
              <div className="glass-inset rounded-xl p-6 text-center space-y-1.5">
                <CheckCircle2
                  className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto"
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-black dark:text-white">
                  Tidak ada transaksi double (duplikat persis) yang terdeteksi.
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Anda juga dapat memeriksa tab &ldquo;Ganda di Bulan Sama&rdquo; untuk meninjau transaksi yang terinput lebih dari satu kali pada bulan yang sama.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {pemasukanDupGroups.length > 0 && (
                  <div className="space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Pemasukan Double ({exactPemasukanIds.length} salinan)
                    </h5>
                    {pemasukanDupGroups.map((group) => (
                      <div
                        key={group.key}
                        className="glass-inset rounded-xl p-3 space-y-2"
                      >
                        {group.allItems.map((item, idx) =>
                          renderGroupItem(item, idx === 0, 'pemasukan')
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {pengeluaranDupGroups.length > 0 && (
                  <div className="space-y-2.5">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      Pengeluaran Double ({exactPengeluaranIds.length} salinan)
                    </h5>
                    {pengeluaranDupGroups.map((group) => (
                      <div
                        key={group.key}
                        className="glass-inset rounded-xl p-3 space-y-2"
                      >
                        {group.allItems.map((item, idx) =>
                          renderGroupItem(item, idx === 0, 'pengeluaran')
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : sameMonthCandidates.length === 0 ? (
            <div className="glass-inset rounded-xl p-6 text-center space-y-1.5">
              <CheckCircle2
                className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto"
                aria-hidden="true"
              />
              <p className="text-xs font-semibold text-black dark:text-white">
                Tidak ada transaksi ganda pada bulan yang sama.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/25 flex items-start gap-2">
                <AlertTriangle
                  className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-[11px] text-amber-800 dark:text-amber-200">
                  Daftar ini menampilkan sekolah/media yang memiliki lebih dari satu catatan pada bulan yang sama (misalnya tanggal berbeda atau cicilan). Periksa terlebih dahulu sebelum menghapus secara manual.
                </p>
              </div>
              {sameMonthCandidates.map((group) => (
                <div
                  key={group.key}
                  className="glass-inset rounded-xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-black dark:text-white">
                      {group.entityLabel} — {MONTH_FULL_LABELS[group.monthKey]}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                      {group.entries.length} transaksi
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {group.entries.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="rounded-xl px-3 py-2 bg-white/60 dark:bg-[#1A232D]/50 border border-slate-200/80 dark:border-[#4B6073] flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-700 dark:text-slate-200 font-mono text-[10px] font-semibold">
                              #{idx + 1}
                            </span>
                            <span className="text-xs font-semibold text-black dark:text-white">
                              {entry.tanggal}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {entry.category}
                          </p>
                          {entry.keterangan && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              Ket: {entry.keterangan}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-mono font-bold text-xs tabular-nums ${
                              group.kind === 'pemasukan'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {formatRupiah(entry.allocatedAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              group.kind === 'pemasukan'
                                ? onDeletePemasukan(entry.id)
                                : onDeletePengeluaran(entry.id)
                            }
                            title="Hapus transaksi ini"
                            aria-label={`Hapus transaksi ${entry.category}`}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#4B6073] flex flex-wrap items-center justify-between gap-2">
          {totalExactDuplicates > 0 ? (
            <button
              type="button"
              onClick={() =>
                onDeleteAllExactDuplicates(exactPemasukanIds, exactPengeluaranIds)
              }
              className="px-3.5 py-2 rounded-xl text-xs font-semibold glass-btn-danger transition-colors inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hapus Semua Double ({totalExactDuplicates})</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Data terpantau bersih dari duplikat persis.
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
