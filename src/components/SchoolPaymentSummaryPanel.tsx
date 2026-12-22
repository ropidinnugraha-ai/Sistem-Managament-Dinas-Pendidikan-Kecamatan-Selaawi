import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ProfilSekolahItem } from '../types/finance';
import { formatRupiah, formatTanggalIndo } from '../utils/formatters';
import {
  AVAILABLE_REKAP_YEARS,
  createEmptyMonthlyAmounts,
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  sumMonthlyAmounts,
  type MonthKey,
  type SchoolPaymentRecord,
} from '../utils/rekapKoranStorage';

interface SchoolPaymentSummaryPanelProps {
  assignedSchool: string | null;
  profilSekolah?: ProfilSekolahItem | null;
  records: SchoolPaymentRecord[];
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

type MonthStatus = 'lunas' | 'sebagian' | 'terbayar' | 'belum';

function resolveMonthStatus(amount: number, tarifBulanan: number): MonthStatus {
  if (amount <= 0) return 'belum';
  if (tarifBulanan <= 0) return 'terbayar';
  if (amount >= tarifBulanan) return 'lunas';
  return 'sebagian';
}

function downloadSchoolPaymentPdf(
  schoolName: string,
  year: number,
  record: SchoolPaymentRecord | null,
  npsn?: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const bulan = record?.bulan ?? createEmptyMonthlyAmounts();
  const tarif = record?.tarifBulanan ?? 0;
  const totalPaid = sumMonthlyAmounts(bulan);
  const annualTarget = tarif * 12;
  const remaining = Math.max(0, annualTarget - totalPaid);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('PEMERINTAH KABUPATEN GARUT', 105, 16, { align: 'center' });
  doc.setFontSize(13);
  doc.text('DINAS PENDIDIKAN KECAMATAN SELAAWI', 105, 23, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Rekap Pembayaran Iuran Koran Sekolah', 105, 29, { align: 'center' });

  doc.setDrawColor(10, 123, 138);
  doc.setLineWidth(0.7);
  doc.line(16, 33, 194, 33);
  doc.setLineWidth(0.2);
  doc.line(16, 34.2, 194, 34.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`REKAP PEMBAYARAN TAHUN ${year}`, 105, 43, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Nama Sekolah : ${schoolName}`, 16, 52);
  if (npsn) {
    doc.text(`NPSN : ${npsn}`, 16, 57.5);
  }
  doc.text(
    `Tarif Bulanan : ${tarif > 0 ? formatRupiah(tarif) : 'Belum ditetapkan'}`,
    120,
    52
  );
  doc.text(`Total Terbayar : ${formatRupiah(totalPaid)}`, 120, 57.5);
  if (annualTarget > 0) {
    doc.text(`Sisa Tahunan : ${formatRupiah(remaining)}`, 120, 63);
  }

  const monthRows = MONTH_KEYS.map((mKey, idx) => {
    const val = Math.max(0, Math.round(bulan[mKey] || 0));
    const status = resolveMonthStatus(val, tarif);
    const statusLabel =
      status === 'lunas'
        ? 'Lunas'
        : status === 'sebagian'
          ? 'Sebagian'
          : status === 'terbayar'
            ? 'Terbayar'
            : 'Belum Bayar';
    return [String(idx + 1), MONTH_FULL_LABELS[mKey], formatRupiah(val), statusLabel];
  });

  autoTable(doc, {
    startY: 70,
    head: [['No', 'Bulan', 'Nominal Terbayar', 'Status']],
    body: monthRows,
    foot: [['', 'TOTAL TAHUN ' + year, formatRupiah(totalPaid), '']],
    theme: 'grid',
    headStyles: { fillColor: [10, 123, 138], textColor: 255, fontSize: 9 },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      2: { halign: 'right' },
      3: { halign: 'center', cellWidth: 34 },
    },
  });

  const safeSchool = schoolName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 35);
  doc.save(`rekap-pembayaran-${safeSchool || 'sekolah'}-${year}.pdf`);
}

export function SchoolPaymentSummaryPanel({
  assignedSchool,
  profilSekolah = null,
  records,
  onNotify,
}: SchoolPaymentSummaryPanelProps) {
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>(AVAILABLE_REKAP_YEARS);
    for (const rec of records) {
      if (Number.isFinite(rec.tahun) && rec.tahun > 0) {
        yearSet.add(rec.tahun);
      }
    }
    return [...yearSet].sort((a, b) => b - a);
  }, [records]);

  const defaultYear = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const withPayment = records
      .filter((r) => sumMonthlyAmounts(r.bulan) > 0)
      .sort((a, b) => b.tahun - a.tahun);
    if (withPayment.some((r) => r.tahun === currentYear)) return currentYear;
    if (withPayment.length > 0) return withPayment[0].tahun;
    if (records.some((r) => r.tahun === currentYear)) return currentYear;
    return availableYears[0] ?? currentYear;
  }, [records, availableYears]);

  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [selectedMonth, setSelectedMonth] = useState<MonthKey | null>(null);

  useEffect(() => {
    if (!availableYears.includes(selectedYear)) {
      setSelectedYear(defaultYear);
    }
  }, [availableYears, selectedYear, defaultYear]);

  useEffect(() => {
    setSelectedMonth(null);
  }, [selectedYear, assignedSchool]);

  const activeRecord = useMemo(
    () => records.find((r) => r.tahun === selectedYear) ?? null,
    [records, selectedYear]
  );

  const schoolDisplayName =
    activeRecord?.namaSekolah || profilSekolah?.namaSekolah || assignedSchool || 'Sekolah';
  const bulanAmounts = activeRecord?.bulan ?? createEmptyMonthlyAmounts();
  const tarifBulanan = activeRecord?.tarifBulanan ?? 0;
  const totalPaid = sumMonthlyAmounts(bulanAmounts);
  const annualTarget = tarifBulanan * 12;
  const remaining = annualTarget > 0 ? Math.max(0, annualTarget - totalPaid) : 0;
  const progressPercent =
    annualTarget > 0 ? Math.min(100, Math.round((totalPaid / annualTarget) * 100)) : 0;

  const monthStats = useMemo(() => {
    let lunasCount = 0;
    let partialCount = 0;
    let paidMonthsCount = 0;
    let belumCount = 0;

    const items = MONTH_KEYS.map((mKey) => {
      const amount = Math.max(0, Math.round(bulanAmounts[mKey] || 0));
      const status = resolveMonthStatus(amount, tarifBulanan);
      const txCount = (activeRecord?.transactions ?? []).filter(
        (t) => t.bulanKey === mKey
      ).length;

      if (status === 'lunas') {
        lunasCount += 1;
        paidMonthsCount += 1;
      } else if (status === 'sebagian') {
        partialCount += 1;
        paidMonthsCount += 1;
      } else if (status === 'terbayar') {
        paidMonthsCount += 1;
      } else {
        belumCount += 1;
      }

      return { key: mKey, label: MONTH_FULL_LABELS[mKey], amount, status, txCount };
    });

    return { items, lunasCount, partialCount, paidMonthsCount, belumCount };
  }, [bulanAmounts, tarifBulanan, activeRecord]);

  const visibleTransactions = useMemo(() => {
    const all = activeRecord?.transactions ?? [];
    if (!selectedMonth) return all;
    return all.filter((tx) => tx.bulanKey === selectedMonth);
  }, [activeRecord, selectedMonth]);

  return (
    <div className="space-y-5">
      {/* Header & Ringkasan Sekolah */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#075A66] dark:text-[#4BE3F2] text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{schoolDisplayName}</span>
              {profilSekolah?.npsn && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">NPSN {profilSekolah.npsn}</span>
                </>
              )}
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white mt-0.5">
              Rekap Pembayaran Sekolah Tahun {selectedYear}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Ringkasan pembayaran bulanan dan riwayat setoran yang tercatat pada Admin (baca-saja)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <label htmlFor="school-payment-year" className="sr-only">
              Pilih tahun pembayaran
            </label>
            <select
              id="school-payment-year"
              aria-label="Pilih tahun pembayaran"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-9 px-3 rounded-lg glass-input text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40"
            >
              {availableYears.map((yr) => (
                <option
                  key={yr}
                  value={yr}
                  className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white"
                >
                  Tahun {yr}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                downloadSchoolPaymentPdf(
                  schoolDisplayName,
                  selectedYear,
                  activeRecord,
                  profilSekolah?.npsn
                );
                onNotify(
                  `Rekap pembayaran ${schoolDisplayName} tahun ${selectedYear} berhasil diunduh ke PDF.`
                );
              }}
              className="h-9 px-3.5 glass-btn-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh PDF</span>
            </button>
          </div>
        </div>

        {/* 4 Kartu KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              Total Terbayar
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {formatRupiah(totalPaid)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tahun {selectedYear}
            </p>
          </div>

          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <ReceiptText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Tarif Bulanan
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {tarifBulanan > 0 ? formatRupiah(tarifBulanan) : '—'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {annualTarget > 0
                ? `Target ${formatRupiah(annualTarget)}/thn`
                : 'Tarif belum ditetapkan'}
            </p>
          </div>

          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Bulan Terbayar
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {monthStats.paidMonthsCount} / 12
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {tarifBulanan > 0
                ? `${monthStats.lunasCount} lunas · ${monthStats.partialCount} sebagian`
                : `${monthStats.belumCount} belum ada pembayaran`}
            </p>
          </div>

          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Sisa Tahunan
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {annualTarget > 0
                ? remaining === 0
                  ? 'Lunas'
                  : formatRupiah(remaining)
                : '—'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {annualTarget > 0
                ? `${progressPercent}% dari target tahunan`
                : 'Menunggu penetapan tarif'}
            </p>
          </div>
        </div>

        {/* Bar Progres Pelunasan */}
        {annualTarget > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>Progres Pembayaran Tahun {selectedYear}</span>
              <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                {progressPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200/85 dark:bg-slate-800/85 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0A7B8A] to-[#4BE3F2] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Grid Pembayaran 12 Bulan (Jan - Des) */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
              Rincian Pembayaran per Bulan (Jan–Des)
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Klik salah satu bulan untuk memfilter riwayat setoran di bawah
            </p>
          </div>
          {selectedMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(null)}
              className="self-start sm:self-center h-8 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white no-print"
            >
              Tampilkan Semua Bulan
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2.5 sm:gap-3">
          {monthStats.items.map((m) => {
            const isSelected = selectedMonth === m.key;
            const statusText =
              m.status === 'lunas'
                ? 'Lunas'
                : m.status === 'sebagian'
                  ? 'Sebagian'
                  : m.status === 'terbayar'
                    ? 'Terbayar'
                    : 'Belum';
            const statusColor =
              m.status === 'lunas' || m.status === 'terbayar'
                ? 'text-emerald-700 dark:text-emerald-400'
                : m.status === 'sebagian'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400';

            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setSelectedMonth((prev) => (prev === m.key ? null : m.key))}
                className={`text-left rounded-xl p-3 transition-all duration-200 active:scale-[0.97] border ${
                  isSelected
                    ? 'bg-[#0A7B8A]/12 dark:bg-[#4BE3F2]/12 border-[#0A7B8A] dark:border-[#4BE3F2] ring-1 ring-[#0A7B8A]/35 dark:ring-[#4BE3F2]/35'
                    : m.status === 'lunas' || m.status === 'terbayar'
                      ? 'bg-emerald-500/6 dark:bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500/60'
                      : m.status === 'sebagian'
                        ? 'bg-amber-500/8 dark:bg-amber-500/10 border-amber-500/35 hover:border-amber-500/65'
                        : 'glass-inset border-transparent hover:border-slate-300 dark:hover:border-[#566E83]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-black dark:text-white">
                    {m.label}
                  </span>
                  <span className={`text-[10px] font-semibold ${statusColor}`}>
                    {statusText}
                  </span>
                </div>
                <p
                  className={`mt-2 font-mono font-bold text-xs sm:text-sm tabular-nums ${
                    m.amount > 0
                      ? 'text-black dark:text-white'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {m.amount > 0 ? formatRupiah(m.amount) : '—'}
                </p>
                <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {m.txCount > 0 ? `${m.txCount}× setoran` : 'Belum ada setoran'}
                </p>
              </button>
            );
          })}
        </div>

        {activeRecord?.keterangan && (
          <div className="rounded-xl glass-inset px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-black dark:text-white">Catatan Admin: </span>
            {activeRecord.keterangan}
          </div>
        )}
      </section>

      {/* Riwayat Setoran / Transaksi */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-[#566E83] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
              {selectedMonth
                ? `Riwayat Setoran — ${MONTH_FULL_LABELS[selectedMonth]} ${selectedYear}`
                : `Riwayat Setoran Tahun ${selectedYear}`}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {visibleTransactions.length} transaksi tercatat
            </p>
          </div>
        </div>

        {visibleTransactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="glass-inset text-[11px] font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200/80 dark:border-[#566E83]">
                <tr>
                  <th className="py-2.5 px-4 whitespace-nowrap">Tanggal</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Bulan</th>
                  <th className="py-2.5 px-4">Keterangan</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#4E6B84]/55">
                {visibleTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        {tx.isoDate ? formatTanggalIndo(tx.isoDate) : tx.tanggal || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-black dark:text-white whitespace-nowrap">
                      {MONTH_FULL_LABELS[tx.bulanKey]}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {tx.keterangan || tx.category || 'Pembayaran iuran koran'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-xs sm:text-sm text-[#075A66] dark:text-[#4BE3F2] tabular-nums whitespace-nowrap">
                      {formatRupiah(tx.nominal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 px-6 text-center">
            <div className="w-10 h-10 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto mb-3">
              <ReceiptText className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="font-display font-semibold text-sm text-black dark:text-white">
              {selectedMonth
                ? `Belum ada riwayat setoran pada bulan ${MONTH_FULL_LABELS[selectedMonth]} ${selectedYear}`
                : `Belum ada riwayat setoran untuk tahun ${selectedYear}`}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-sm mx-auto">
              Rincian setoran akan tampil otomatis setelah Admin mencatat penerimaan untuk {schoolDisplayName}.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
