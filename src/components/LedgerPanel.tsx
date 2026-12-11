import {
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Transaction, TypeFilter } from '../types/finance';
import { formatBulanIndo, formatRupiah, formatTanggalIndo } from '../utils/formatters';
import { TopScrollArea } from './TopScrollArea';

interface LedgerPanelProps {
  allTransactions: Transaction[];
  filteredTransactions: Transaction[];
  filterMonth: string;
  searchQuery: string;
  typeFilter: TypeFilter;
  editingId?: string;
  onFilterMonthChange: (value: string) => void;
  onSearchQueryChange: (value: string) => void;
  onTypeFilterChange: (value: TypeFilter) => void;
  onResetFilters: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onDeleteAll: () => void;
  onPrint: () => void;
  onFocusNewForm: () => void;
}

export function LedgerPanel({
  allTransactions,
  filteredTransactions,
  filterMonth,
  searchQuery,
  typeFilter,
  editingId,
  onFilterMonthChange,
  onSearchQueryChange,
  onTypeFilterChange,
  onResetFilters,
  onEdit,
  onDelete,
  onDeleteAll,
  onPrint,
  onFocusNewForm,
}: LedgerPanelProps) {
  const hasActiveFilter =
    Boolean(filterMonth) || Boolean(searchQuery.trim()) || typeFilter !== 'semua';

  const filteredMasuk = filteredTransactions
    .filter((t) => t.jenis === 'masuk')
    .reduce((sum, t) => sum + t.nominal, 0);
  const filteredKeluar = filteredTransactions
    .filter((t) => t.jenis === 'keluar')
    .reduce((sum, t) => sum + t.nominal, 0);
  const filteredNet = filteredMasuk - filteredKeluar;

  const filterSummaryParts: string[] = [];
  if (filterMonth) filterSummaryParts.push(formatBulanIndo(filterMonth));
  if (typeFilter !== 'semua') {
    filterSummaryParts.push(typeFilter === 'masuk' ? 'Uang Masuk' : 'Uang Keluar');
  }
  if (searchQuery.trim()) filterSummaryParts.push(`"${searchQuery.trim()}"`);

  return (
    <section
      aria-label="Riwayat Transaksi"
      className="glass-panel rounded-2xl overflow-hidden print-surface transition-colors"
    >
      {/* Header Panel */}
      <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Riwayat Transaksi
          </h2>
          <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 tabular-nums">
            {hasActiveFilter
              ? `Menampilkan ${filteredTransactions.length} dari ${allTransactions.length} catatan · ${filterSummaryParts.join(' · ')}`
              : `Menampilkan seluruh ${allTransactions.length} catatan keuangan`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-black dark:text-white glass-btn-secondary rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <Printer
              className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]"
              aria-hidden="true"
            />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={onDeleteAll}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 glass-btn-secondary hover:border-rose-300/70 dark:hover:border-rose-500/40 rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hapus Semua</span>
          </button>
        </div>
      </div>

      {/* Bar Filter & Pencarian */}
      <div className="px-6 py-3.5 bg-slate-50/80 dark:bg-[#10141D] border-y border-slate-200 dark:border-[#2A3346] space-y-3 no-print">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          {/* Segmented Type Filter */}
          <div
            role="group"
            aria-label="Filter jenis transaksi"
            className="inline-flex items-center p-1 glass-inset rounded-xl shrink-0"
          >
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'masuk', label: 'Masuk' },
                { id: 'keluar', label: 'Keluar' },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTypeFilterChange(tab.id)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Filter Bulan */}
          <div className="sm:w-44 shrink-0">
            <label htmlFor="filter-bulan" className="sr-only">
              Filter Bulan
            </label>
            <input
              id="filter-bulan"
              type="month"
              value={filterMonth}
              onChange={(e) => onFilterMonthChange(e.target.value)}
              className="w-full min-h-[40px] px-3 py-1.5 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
              title="Filter berdasarkan bulan"
            />
          </div>

          {/* Pencarian */}
          <div className="relative flex-1 min-w-0">
            <label htmlFor="filter-cari" className="sr-only">
              Cari keterangan atau kategori
            </label>
            <Search
              className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="filter-cari"
              type="search"
              placeholder="Cari keterangan, sekolah, atau media..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
            />
          </div>

          {/* Tampilkan Semua / Reset */}
          <button
            type="button"
            onClick={onResetFilters}
            disabled={!hasActiveFilter}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 text-[#C2410C] dark:text-[#FB923C] glass-btn-secondary disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tampilkan Semua</span>
          </button>
        </div>
      </div>

      {/* Tabel Data */}
      {filteredTransactions.length > 0 ? (
        <TopScrollArea>
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-[#10141D] border-b border-slate-200 dark:border-[#2A3346] text-xs font-semibold text-slate-700 dark:text-slate-300">
                <th scope="col" className="py-3 px-6 whitespace-nowrap">
                  Tanggal
                </th>
                <th scope="col" className="py-3 px-3 whitespace-nowrap">
                  Jenis
                </th>
                <th scope="col" className="py-3 px-3 whitespace-nowrap">
                  Kategori
                </th>
                <th scope="col" className="py-3 px-3">
                  Keterangan
                </th>
                <th scope="col" className="py-3 px-6 text-right whitespace-nowrap">
                  Nominal
                </th>
                <th scope="col" className="py-3 px-5 text-center whitespace-nowrap no-print">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#2A3346] text-sm">
              {filteredTransactions.map((tx) => {
                const isMasuk = tx.jenis === 'masuk';
                const isBeingEdited = editingId === tx.id;
                return (
                  <tr
                    key={tx.id}
                    className={`transition-colors ${
                      isBeingEdited
                        ? 'bg-[#EA580C]/12 dark:bg-[#EA580C]/20'
                        : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <td className="py-3 px-6 whitespace-nowrap text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                      {formatTanggalIndo(tx.tanggal)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          isMasuk
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {isMasuk ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{isMasuk ? 'Masuk' : 'Keluar'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs font-medium text-black dark:text-white">
                      {tx.kategori}
                    </td>
                    <td
                      className="py-3 px-3 text-black dark:text-white font-medium max-w-[260px]"
                      title={
                        tx.sekolah
                          ? `${tx.keterangan} · ${tx.sekolah}`
                          : tx.media
                            ? `${tx.keterangan} · ${tx.media}`
                            : tx.keterangan
                      }
                    >
                      <span className="block truncate">{tx.keterangan}</span>
                      {(tx.sekolah || tx.media) && (
                        <span className="block truncate text-xs font-normal text-slate-600 dark:text-slate-300">
                          {tx.sekolah ?? tx.media}
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-6 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        isMasuk
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isMasuk ? '+' : '−'}
                      {formatRupiah(tx.nominal)}
                    </td>
                    <td className="py-2.5 px-5 text-center whitespace-nowrap no-print">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit transaksi ${tx.keterangan}`}
                          title="Edit transaksi"
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#C2410C] dark:hover:text-[#FB923C] hover:bg-[#EA580C]/12 dark:hover:bg-[#EA580C]/20 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          aria-label={`Hapus transaksi ${tx.keterangan}`}
                          title="Hapus transaksi"
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/12 dark:hover:bg-rose-400/15 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50/90 dark:bg-[#10141D] border-t border-slate-200 dark:border-[#2A3346] text-xs">
                <td colSpan={4} className="py-3.5 px-6 text-black dark:text-white font-medium">
                  Ringkasan tampilan ({filteredTransactions.length} catatan) · Masuk{' '}
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatRupiah(filteredMasuk)}
                  </span>{' '}
                  · Keluar{' '}
                  <span className="font-mono font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                    {formatRupiah(filteredKeluar)}
                  </span>
                </td>
                <td
                  className={`py-3.5 px-6 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                    filteredNet < 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-[#C2410C] dark:text-[#FB923C]'
                  }`}
                >
                  {filteredNet > 0 ? '+' : ''}
                  {formatRupiah(filteredNet)}
                </td>
                <td className="no-print" />
              </tr>
            </tfoot>
          </table>
        </TopScrollArea>
      ) : (
        <div className="py-16 px-6 text-center">
          <div className="w-11 h-11 rounded-xl glass-inset text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center mx-auto mb-3.5">
            <FileText className="w-5 h-5" aria-hidden="true" />
          </div>
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
            {allTransactions.length === 0
              ? 'Belum ada catatan transaksi'
              : 'Tidak ada transaksi yang sesuai filter'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1.5 max-w-sm mx-auto leading-relaxed">
            {allTransactions.length === 0
              ? 'Mulai catat pemasukan atau pengeluaran pertama Anda melalui formulir di sebelah kiri untuk memantau arus kas secara akurat.'
              : 'Ubah kata kunci pencarian, periode bulan, atau atur ulang filter untuk melihat kembali catatan Anda.'}
          </p>
          <div className="mt-5 no-print">
            {allTransactions.length === 0 ? (
              <button
                type="button"
                onClick={onFocusNewForm}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 glass-btn-primary text-white text-xs sm:text-sm font-semibold rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B0E14]"
              >
                Catat Transaksi Pertama
              </button>
            ) : (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 glass-btn-secondary text-[#C2410C] dark:text-[#FB923C] text-xs sm:text-sm font-semibold rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                Atur Ulang Filter
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
