import { useMemo, useState } from 'react';
import { BarChart3, Building2, Newspaper } from 'lucide-react';
import type { MediaItem, SchoolItem, Transaction } from '../types/finance';
import { formatBulanIndo, formatRupiah } from '../utils/formatters';
import { TopScrollArea } from './TopScrollArea';

interface AnalyticsViewProps {
  transactions: Transaction[];
  schools: SchoolItem[];
  mediaList: MediaItem[];
  onStartRecording: () => void;
}

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

interface CategoryBreakdown {
  kategori: string;
  total: number;
  count: number;
  share: number;
}

interface AnnualEntityRow {
  name: string;
  months: number[];
  total: number;
}

function buildCategoryBreakdown(
  items: Transaction[],
  jenis: 'masuk' | 'keluar'
): CategoryBreakdown[] {
  const filtered = items.filter((t) => t.jenis === jenis);
  const grandTotal = filtered.reduce((sum, t) => sum + t.nominal, 0);
  const grouped = new Map<string, { total: number; count: number }>();

  for (const item of filtered) {
    const prev = grouped.get(item.kategori) ?? { total: 0, count: 0 };
    grouped.set(item.kategori, {
      total: prev.total + item.nominal,
      count: prev.count + 1,
    });
  }

  return Array.from(grouped.entries())
    .map(([kategori, stats]) => ({
      kategori,
      total: stats.total,
      count: stats.count,
      share: grandTotal > 0 ? (stats.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

function buildAnnualEntityMatrix(
  transactions: Transaction[],
  year: string,
  jenis: 'masuk' | 'keluar',
  registeredNames: string[]
): { rows: AnnualEntityRow[]; monthlyTotals: number[]; grandTotal: number } {
  const grouped = new Map<string, number[]>();

  for (const name of registeredNames) {
    const cleaned = name.trim();
    if (cleaned && !grouped.has(cleaned)) {
      grouped.set(cleaned, new Array<number>(12).fill(0));
    }
  }

  for (const tx of transactions) {
    if (tx.jenis !== jenis) continue;
    const entityName = (jenis === 'masuk' ? tx.sekolah : tx.media)?.trim();
    if (!entityName) continue;

    const months = grouped.get(entityName) ?? new Array<number>(12).fill(0);

    if (tx.selectedMonthKeys && tx.selectedMonthKeys.length > 0) {
      const perMonth = tx.nominal / tx.selectedMonthKeys.length;
      for (const mk of tx.selectedMonthKeys) {
        if (!mk.startsWith(`${year}-`)) continue;
        const monthNumber = parseInt(mk.slice(5, 7), 10);
        if (Number.isNaN(monthNumber) || monthNumber < 1 || monthNumber > 12) continue;
        months[monthNumber - 1] += perMonth;
      }
    } else {
      if (!tx.tanggal.startsWith(`${year}-`)) continue;
      const monthNumber = parseInt(tx.tanggal.slice(5, 7), 10);
      if (Number.isNaN(monthNumber) || monthNumber < 1 || monthNumber > 12) continue;
      months[monthNumber - 1] += tx.nominal;
    }
    grouped.set(entityName, months);
  }

  const rows: AnnualEntityRow[] = Array.from(grouped.entries())
    .map(([name, months]) => ({
      name,
      months,
      total: months.reduce((sum, val) => sum + val, 0),
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'id'));

  const monthlyTotals = new Array<number>(12).fill(0);
  let grandTotal = 0;
  for (const row of rows) {
    for (let i = 0; i < 12; i++) {
      monthlyTotals[i] += row.months[i];
    }
    grandTotal += row.total;
  }

  return { rows, monthlyTotals, grandTotal };
}

export function AnalyticsView({
  transactions,
  schools,
  mediaList,
  onStartRecording,
}: AnalyticsViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('');

  const availableYears = useMemo(() => {
    const currentYear = String(new Date().getFullYear());
    const years = new Set<string>([currentYear]);
    for (const item of transactions) {
      if (item.selectedMonthKeys && item.selectedMonthKeys.length > 0) {
        for (const mk of item.selectedMonthKeys) {
          if (mk.length >= 4) years.add(mk.slice(0, 4));
        }
      } else if (item.tanggal.length >= 4) {
        const y = item.tanggal.slice(0, 4);
        if (/^\d{4}$/.test(y)) {
          years.add(y);
        }
      }
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const [selectedYear, setSelectedYear] = useState<string>(() =>
    String(new Date().getFullYear())
  );

  const activeYear = availableYears.includes(selectedYear)
    ? selectedYear
    : availableYears[0];

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    for (const item of transactions) {
      if (item.selectedMonthKeys && item.selectedMonthKeys.length > 0) {
        for (const mk of item.selectedMonthKeys) {
          if (/^\d{4}-\d{2}$/.test(mk)) months.add(mk);
        }
      } else if (item.tanggal.length >= 7) {
        months.add(item.tanggal.slice(0, 7));
      }
    }
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const scopedTransactions = useMemo(() => {
    if (!selectedMonth) return transactions;
    return transactions
      .filter((t) => {
        if (t.selectedMonthKeys && t.selectedMonthKeys.length > 0) {
          return t.selectedMonthKeys.includes(selectedMonth);
        }
        return t.tanggal.startsWith(selectedMonth);
      })
      .map((t) => {
        if (t.selectedMonthKeys && t.selectedMonthKeys.length > 1 && t.selectedMonthKeys.includes(selectedMonth)) {
          return {
            ...t,
            nominal: t.nominal / t.selectedMonthKeys.length,
          };
        }
        return t;
      });
  }, [transactions, selectedMonth]);

  const totalMasuk = scopedTransactions
    .filter((t) => t.jenis === 'masuk')
    .reduce((sum, t) => sum + t.nominal, 0);
  const totalKeluar = scopedTransactions
    .filter((t) => t.jenis === 'keluar')
    .reduce((sum, t) => sum + t.nominal, 0);
  const netCashFlow = totalMasuk - totalKeluar;
  const combinedVolume = totalMasuk + totalKeluar;
  const masukShare = combinedVolume > 0 ? (totalMasuk / combinedVolume) * 100 : 0;
  const keluarShare = combinedVolume > 0 ? (totalKeluar / combinedVolume) * 100 : 0;

  const expenseCategories = useMemo(
    () => buildCategoryBreakdown(scopedTransactions, 'keluar'),
    [scopedTransactions]
  );
  const incomeCategories = useMemo(
    () => buildCategoryBreakdown(scopedTransactions, 'masuk'),
    [scopedTransactions]
  );

  const schoolAnnualRecap = useMemo(
    () =>
      buildAnnualEntityMatrix(
        transactions,
        activeYear,
        'masuk',
        schools.map((s) => s.nama)
      ),
    [transactions, activeYear, schools]
  );

  const mediaAnnualRecap = useMemo(
    () =>
      buildAnnualEntityMatrix(
        transactions,
        activeYear,
        'keluar',
        mediaList.map((m) => m.nama)
      ),
    [transactions, activeYear, mediaList]
  );

  const monthlySummary = useMemo(() => {
    const map = new Map<string, { masuk: number; keluar: number; count: number }>();
    for (const item of transactions) {
      if (item.selectedMonthKeys && item.selectedMonthKeys.length > 0) {
        const perMonth = item.nominal / item.selectedMonthKeys.length;
        for (const month of item.selectedMonthKeys) {
          if (!month) continue;
          const cur = map.get(month) ?? { masuk: 0, keluar: 0, count: 0 };
          if (item.jenis === 'masuk') cur.masuk += perMonth;
          else cur.keluar += perMonth;
          cur.count += 1 / item.selectedMonthKeys.length;
          map.set(month, cur);
        }
      } else {
        const month = item.tanggal.slice(0, 7);
        if (!month) continue;
        const cur = map.get(month) ?? { masuk: 0, keluar: 0, count: 0 };
        if (item.jenis === 'masuk') cur.masuk += item.nominal;
        else cur.keluar += item.nominal;
        cur.count += 1;
        map.set(month, cur);
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 6)
      .map(([month, val]) => ({
        month,
        ...val,
        net: val.masuk - val.keluar,
      }));
  }, [transactions]);

  if (transactions.length === 0) {
    return (
      <section className="glass-panel rounded-2xl py-16 px-6 text-center transition-colors">
        <div className="w-11 h-11 rounded-xl glass-inset text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center mx-auto mb-3.5">
          <BarChart3 className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
          Ringkasan Analitik Belum Tersedia
        </h2>
        <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 max-w-md mx-auto">
          Tambahkan transaksi pemasukan dan pengeluaran di Buku Kas untuk melihat distribusi
          kategori serta tren arus kas bulanan secara otomatis.
        </p>
        <button
          type="button"
          onClick={onStartRecording}
          className="mt-5 inline-flex items-center justify-center min-h-[40px] px-4 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all"
        >
          Catat Transaksi Pertama
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter Header */}
      <div className="glass-panel rounded-2xl p-6 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-bold text-lg text-black dark:text-white">
              Komposisi Arus Kas
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">
              Perbandingan total uang masuk dan uang keluar untuk{' '}
              {selectedMonth ? formatBulanIndo(selectedMonth) : 'seluruh periode'}
            </p>
          </div>
          <div className="sm:w-52">
            <label htmlFor="analytics-month" className="sr-only">
              Pilih Periode Bulan
            </label>
            <select
              id="analytics-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C]"
            >
              <option value="">Semua Periode</option>
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {formatBulanIndo(month)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Minimalist Ratio Bar */}
        <div className="space-y-3">
          <div className="h-3 w-full glass-inset rounded-full overflow-hidden flex">
            {totalMasuk > 0 && (
              <div
                style={{ width: `${masukShare}%` }}
                className="bg-emerald-600 h-full transition-all duration-300"
                title={`Uang Masuk: ${masukShare.toFixed(1)}%`}
              />
            )}
            {totalKeluar > 0 && (
              <div
                style={{ width: `${keluarShare}%` }}
                className="bg-rose-600 h-full transition-all duration-300"
                title={`Uang Keluar: ${keluarShare.toFixed(1)}%`}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="flex items-center justify-between sm:block">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 shrink-0" />
                <span>Uang Masuk ({masukShare.toFixed(0)}%)</span>
              </div>
              <div className="font-mono font-bold text-base text-black dark:text-white tabular-nums sm:mt-1">
                {formatRupiah(totalMasuk)}
              </div>
            </div>

            <div className="flex items-center justify-between sm:block">
              <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 shrink-0" />
                <span>Uang Keluar ({keluarShare.toFixed(0)}%)</span>
              </div>
              <div className="font-mono font-bold text-base text-black dark:text-white tabular-nums sm:mt-1">
                {formatRupiah(totalKeluar)}
              </div>
            </div>

            <div className="flex items-center justify-between sm:block">
              <div className="text-xs text-slate-700 dark:text-slate-300">
                Arus Kas Bersih
              </div>
              <div
                className={`font-mono font-bold text-base tabular-nums sm:mt-1 ${
                  netCashFlow < 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-[#C2410C] dark:text-[#FB923C]'
                }`}
              >
                {netCashFlow > 0 ? '+' : ''}
                {formatRupiah(netCashFlow)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pengeluaran per Kategori */}
        <section className="glass-panel rounded-2xl p-6 transition-colors">
          <div className="flex items-baseline justify-between gap-2 mb-5">
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              Distribusi Uang Keluar
            </h3>
            <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">
              {formatRupiah(totalKeluar)}
            </span>
          </div>

          {expenseCategories.length > 0 ? (
            <div className="space-y-4">
              {expenseCategories.map((row) => (
                <div key={row.kategori} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-black dark:text-white">
                      {row.kategori}{' '}
                      <span className="text-xs text-slate-600 dark:text-slate-300 font-normal tabular-nums">
                        · {row.count}x
                      </span>
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-semibold text-black dark:text-white tabular-nums">
                      {formatRupiah(row.total)}{' '}
                      <span className="text-slate-600 dark:text-slate-300 font-normal">
                        ({row.share.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 glass-inset rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(row.share, 2)}%` }}
                      className="h-full bg-[#EA580C] dark:bg-[#F97316] rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-700 dark:text-slate-300 py-6">
              Belum ada catatan pengeluaran pada periode ini.
            </p>
          )}
        </section>

        {/* Pemasukan per Kategori */}
        <section className="glass-panel rounded-2xl p-6 transition-colors">
          <div className="flex items-baseline justify-between gap-2 mb-5">
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              Sumber Uang Masuk
            </h3>
            <span className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">
              {formatRupiah(totalMasuk)}
            </span>
          </div>

          {incomeCategories.length > 0 ? (
            <div className="space-y-4">
              {incomeCategories.map((row) => (
                <div key={row.kategori} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-black dark:text-white">
                      {row.kategori}{' '}
                      <span className="text-xs text-slate-600 dark:text-slate-300 font-normal tabular-nums">
                        · {row.count}x
                      </span>
                    </span>
                    <span className="font-mono text-xs sm:text-sm font-semibold text-black dark:text-white tabular-nums">
                      {formatRupiah(row.total)}{' '}
                      <span className="text-slate-600 dark:text-slate-300 font-normal">
                        ({row.share.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 glass-inset rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(row.share, 2)}%` }}
                      className="h-full bg-[#FB923C] dark:bg-[#F59E0B] rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-700 dark:text-slate-300 py-6">
              Belum ada catatan pemasukan pada periode ini.
            </p>
          )}
        </section>
      </div>

      {/* Rekap 1 Tahun per Bulan: Uang Masuk Sekolah & Uang Keluar Media */}
      <section className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
          <div>
            <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
              Rekap 1 Tahun per Bulan: Sekolah &amp; Media
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">
              Rincian uang masuk dari nama sekolah dan uang keluar dari nama media selama tahun {activeYear}
            </p>
          </div>
          <div className="sm:w-44">
            <label htmlFor="analytics-year" className="sr-only">
              Pilih Tahun Rekap
            </label>
            <select
              id="analytics-year"
              value={activeYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C]"
            >
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  Tahun {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Kolom 1: Rekap Uang Masuk dari Nama Sekolah */}
          <div className="glass-panel rounded-2xl overflow-hidden transition-colors">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#2A3346] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white truncate">
                    Uang Masuk — Nama Sekolah
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Januari – Desember {activeYear}
                  </p>
                </div>
              </div>
              <span className="font-mono font-bold text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                {formatRupiah(schoolAnnualRecap.grandTotal)}
              </span>
            </div>

            {schoolAnnualRecap.rows.length > 0 ? (
              <TopScrollArea>
                <table className="w-full text-left border-collapse min-w-[980px]">
                  <thead>
                    <tr className="bg-white/35 dark:bg-white/[0.04] border-b border-slate-200 dark:border-[#2A3346] text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      <th
                        scope="col"
                        className="py-2.5 px-4 sticky left-0 z-10 bg-white/95 dark:bg-[#131823]/95 backdrop-blur-md min-w-[160px]"
                      >
                        Nama Sekolah
                      </th>
                      {MONTH_LABELS.map((label) => (
                        <th key={label} scope="col" className="py-2.5 px-2.5 text-right whitespace-nowrap">
                          {label}
                        </th>
                      ))}
                      <th scope="col" className="py-2.5 px-4 text-right whitespace-nowrap">
                        Total 1 Thn
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#2A3346] text-xs">
                    {schoolAnnualRecap.rows.map((row) => (
                      <tr
                        key={row.name}
                        className="hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <td className="py-2.5 px-4 font-medium text-black dark:text-white sticky left-0 z-10 bg-white/95 dark:bg-[#131823]/95 backdrop-blur-md truncate max-w-[180px]">
                          {row.name}
                        </td>
                        {row.months.map((val, idx) => (
                          <td
                            key={MONTH_LABELS[idx]}
                            className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              val > 0
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-slate-400 dark:text-slate-600'
                            }`}
                          >
                            {val > 0 ? formatRupiah(val) : '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-black dark:text-white tabular-nums whitespace-nowrap">
                          {formatRupiah(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-white/45 dark:bg-white/[0.06] border-t border-slate-200 dark:border-[#263042] text-xs font-bold">
                      <td className="py-2.5 px-4 text-black dark:text-white sticky left-0 z-10 bg-slate-50/95 dark:bg-[#10141D]/95 backdrop-blur-md">
                        Total Sekolah
                      </td>
                      {schoolAnnualRecap.monthlyTotals.map((val, idx) => (
                        <td
                          key={MONTH_LABELS[idx]}
                          className="py-2.5 px-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap"
                        >
                          {val > 0 ? formatRupiah(val) : '—'}
                        </td>
                      ))}
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        {formatRupiah(schoolAnnualRecap.grandTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </TopScrollArea>
            ) : (
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 px-5 py-8 text-center">
                Belum ada data uang masuk dari sekolah pada tahun {activeYear}.
              </p>
            )}
          </div>

          {/* Kolom 2: Rekap Uang Keluar dari Nama Media */}
          <div className="glass-panel rounded-2xl overflow-hidden transition-colors">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#2A3346] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Newspaper className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white truncate">
                    Uang Keluar — Nama Media
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Januari – Desember {activeYear}
                  </p>
                </div>
              </div>
              <span className="font-mono font-bold text-xs sm:text-sm text-rose-700 dark:text-rose-400 tabular-nums shrink-0">
                {formatRupiah(mediaAnnualRecap.grandTotal)}
              </span>
            </div>

            {mediaAnnualRecap.rows.length > 0 ? (
              <TopScrollArea>
                <table className="w-full text-left border-collapse min-w-[980px]">
                  <thead>
                    <tr className="bg-white/35 dark:bg-white/[0.04] border-b border-slate-200 dark:border-[#2A3346] text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      <th
                        scope="col"
                        className="py-2.5 px-4 sticky left-0 z-10 bg-white/95 dark:bg-[#131823]/95 backdrop-blur-md min-w-[160px]"
                      >
                        Nama Media
                      </th>
                      {MONTH_LABELS.map((label) => (
                        <th key={label} scope="col" className="py-2.5 px-2.5 text-right whitespace-nowrap">
                          {label}
                        </th>
                      ))}
                      <th scope="col" className="py-2.5 px-4 text-right whitespace-nowrap">
                        Total 1 Thn
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#2A3346] text-xs">
                    {mediaAnnualRecap.rows.map((row) => (
                      <tr
                        key={row.name}
                        className="hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <td className="py-2.5 px-4 font-medium text-black dark:text-white sticky left-0 z-10 bg-white/95 dark:bg-[#131823]/95 backdrop-blur-md truncate max-w-[180px]">
                          {row.name}
                        </td>
                        {row.months.map((val, idx) => (
                          <td
                            key={MONTH_LABELS[idx]}
                            className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              val > 0
                                ? 'text-rose-700 dark:text-rose-400 font-medium'
                                : 'text-slate-400 dark:text-slate-600'
                            }`}
                          >
                            {val > 0 ? formatRupiah(val) : '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-black dark:text-white tabular-nums whitespace-nowrap">
                          {formatRupiah(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-white/45 dark:bg-white/[0.06] border-t border-slate-200 dark:border-[#263042] text-xs font-bold">
                      <td className="py-2.5 px-4 text-black dark:text-white sticky left-0 z-10 bg-slate-50/95 dark:bg-[#10141D]/95 backdrop-blur-md">
                        Total Media
                      </td>
                      {mediaAnnualRecap.monthlyTotals.map((val, idx) => (
                        <td
                          key={MONTH_LABELS[idx]}
                          className="py-2.5 px-2.5 text-right font-mono text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap"
                        >
                          {val > 0 ? formatRupiah(val) : '—'}
                        </td>
                      ))}
                      <td className="py-2.5 px-4 text-right font-mono text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap">
                        {formatRupiah(mediaAnnualRecap.grandTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </TopScrollArea>
            ) : (
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 px-5 py-8 text-center">
                Belum ada data uang keluar untuk media pada tahun {activeYear}.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Ringkasan Bulanan */}
      <section className="glass-panel rounded-2xl overflow-hidden transition-colors">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-[#2A3346]">
          <h3 className="font-display font-bold text-base text-black dark:text-white">
            Rekapitulasi Bulanan
          </h3>
          <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
            Ikhtisar pemasukan, pengeluaran, dan selisih bersih hingga 6 bulan terakhir
          </p>
        </div>
        <TopScrollArea>
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="bg-white/35 dark:bg-white/[0.04] border-b border-slate-200 dark:border-[#2A3346] text-xs font-semibold text-slate-700 dark:text-slate-300">
                <th scope="col" className="py-3 px-6">
                  Periode
                </th>
                <th scope="col" className="py-3 px-4 text-right">
                  Transaksi
                </th>
                <th scope="col" className="py-3 px-4 text-right">
                  Uang Masuk
                </th>
                <th scope="col" className="py-3 px-4 text-right">
                  Uang Keluar
                </th>
                <th scope="col" className="py-3 px-6 text-right">
                  Selisih Bersih
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#2A3346] text-sm">
              {monthlySummary.map((row) => (
                <tr
                  key={row.month}
                  className="hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <td className="py-3 px-6 font-medium text-black dark:text-white">
                    {formatBulanIndo(row.month)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {row.count}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatRupiah(row.masuk)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium text-rose-700 dark:text-rose-400 tabular-nums">
                    {formatRupiah(row.keluar)}
                  </td>
                  <td
                    className={`py-3 px-6 text-right font-mono font-bold tabular-nums ${
                      row.net < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-[#C2410C] dark:text-[#FB923C]'
                    }`}
                  >
                    {row.net > 0 ? '+' : ''}
                    {formatRupiah(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TopScrollArea>
      </section>
    </div>
  );
}
