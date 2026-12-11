import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import type { Transaction } from '../types/finance';
import { formatRupiah } from '../utils/formatters';

interface SummaryStripProps {
  transactions: Transaction[];
  periodLabel?: string;
}

export function SummaryStrip({ transactions, periodLabel = 'Semua waktu' }: SummaryStripProps) {
  const masukItems = transactions.filter((t) => t.jenis === 'masuk');
  const keluarItems = transactions.filter((t) => t.jenis === 'keluar');

  const totalMasuk = masukItems.reduce((sum, t) => sum + t.nominal, 0);
  const totalKeluar = keluarItems.reduce((sum, t) => sum + t.nominal, 0);
  const saldo = totalMasuk - totalKeluar;
  const totalVolume = totalMasuk + totalKeluar;

  let masukPctLabel = '0%';
  let keluarPctLabel = '0%';

  if (totalVolume > 0) {
    if (totalKeluar === 0) {
      masukPctLabel = '100%';
      keluarPctLabel = '0%';
    } else if (totalMasuk === 0) {
      masukPctLabel = '0%';
      keluarPctLabel = '100%';
    } else {
      const masukRounded = Number(((totalMasuk / totalVolume) * 100).toFixed(1));
      const keluarRounded = Number((100 - masukRounded).toFixed(1));
      masukPctLabel = `${Number.isInteger(masukRounded) ? masukRounded.toFixed(0) : masukRounded}%`;
      keluarPctLabel = `${Number.isInteger(keluarRounded) ? keluarRounded.toFixed(0) : keluarRounded}%`;
    }
  }

  // SVG Pie Chart geometry (center 50,50 radius 44)
  const radius = 44;
  const cx = 50;
  const cy = 50;
  const masukFraction = totalVolume > 0 ? totalMasuk / totalVolume : 0;
  const masukAngle = masukFraction * 2 * Math.PI;
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + masukAngle;
  const endX = cx + radius * Math.cos(endAngle);
  const endY = cy + radius * Math.sin(endAngle);
  const largeArcMasuk = masukFraction > 0.5 ? 1 : 0;
  const largeArcKeluar = 1 - largeArcMasuk;

  const greenSlicePath = `M ${cx} ${cy} L ${cx} ${cy - radius} A ${radius} ${radius} 0 ${largeArcMasuk} 1 ${endX.toFixed(3)} ${endY.toFixed(3)} Z`;
  const redSlicePath = `M ${cx} ${cy} L ${endX.toFixed(3)} ${endY.toFixed(3)} A ${radius} ${radius} 0 ${largeArcKeluar} 1 ${cx} ${cy - radius} Z`;

  return (
    <section
      aria-label="Ringkasan Keuangan"
      className="glass-panel rounded-2xl overflow-hidden transition-colors"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4">
        {/* Saldo Saat Ini */}
        <div className="p-5 sm:p-6 border-b border-r lg:border-b-0 border-slate-200 dark:border-[#2A3346] hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Saldo Saat Ini
            </span>
            <span className="w-7 h-7 rounded-lg bg-[#EA580C]/15 dark:bg-[#EA580C]/20 text-[#C2410C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
          <div
            className={`font-display font-bold text-xl sm:text-2xl tracking-tight tabular-nums break-words ${
              saldo < 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-[#C2410C] dark:text-[#FB923C]'
            }`}
          >
            {formatRupiah(saldo)}
          </div>
          <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">
            {saldo > 0 ? 'Surplus bersih' : saldo < 0 ? 'Defisit kas' : 'Saldo seimbang'} ·{' '}
            {periodLabel}
          </p>
        </div>

        {/* Uang Masuk */}
        <div className="p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-[#2A3346] hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Uang Masuk
            </span>
            <span className="w-7 h-7 rounded-lg bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="font-display font-bold text-xl sm:text-2xl tracking-tight text-black dark:text-white tabular-nums break-words">
            {formatRupiah(totalMasuk)}
          </div>
          <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            {masukItems.length} transaksi masuk
          </p>
        </div>

        {/* Uang Keluar */}
        <div className="p-5 sm:p-6 border-r border-slate-200 dark:border-[#2A3346] hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Uang Keluar
            </span>
            <span className="w-7 h-7 rounded-lg bg-rose-500/12 dark:bg-rose-400/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="font-display font-bold text-xl sm:text-2xl tracking-tight text-black dark:text-white tabular-nums break-words">
            {formatRupiah(totalKeluar)}
          </div>
          <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            {keluarItems.length} transaksi keluar
          </p>
        </div>

        {/* Pie Chart Pemasukan vs Pengeluaran */}
        <div className="p-5 sm:p-6 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Rasio Arus Kas
            </span>
            <span className="text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
              {transactions.length} catatan
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            {/* SVG Pie Chart */}
            <svg
              viewBox="0 0 100 100"
              className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-sm"
              role="img"
              aria-label={`Diagram pie pemasukan ${masukPctLabel} dan pengeluaran ${keluarPctLabel}`}
            >
              {totalVolume === 0 ? (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  className="fill-slate-300/60 dark:fill-slate-700/60"
                />
              ) : totalKeluar === 0 ? (
                <circle cx={cx} cy={cy} r={radius} fill="#16A34A" />
              ) : totalMasuk === 0 ? (
                <circle cx={cx} cy={cy} r={radius} fill="#DC2626" />
              ) : (
                <>
                  <path
                    d={greenSlicePath}
                    fill="#16A34A"
                    className="stroke-white/85 dark:stroke-slate-900/80"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d={redSlicePath}
                    fill="#DC2626"
                    className="stroke-white/85 dark:stroke-slate-900/80"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </>
              )}
            </svg>

            {/* Persentase Pemasukan & Pengeluaran */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-black dark:text-white font-medium truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-[#16A34A] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Masuk</span>
                </span>
                <span className="font-mono font-bold text-[#15803D] dark:text-emerald-400 tabular-nums">
                  {masukPctLabel}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-black dark:text-white font-medium truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-xs bg-[#DC2626] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Keluar</span>
                </span>
                <span className="font-mono font-bold text-[#DC2626] dark:text-rose-400 tabular-nums">
                  {keluarPctLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
