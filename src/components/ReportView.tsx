import { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Save, X } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { Transaction } from '../types/finance';
import {
  formatBulanIndo,
  formatRupiah,
  formatTanggalIndo,
  getTodayIso,
} from '../utils/formatters';
import { TopScrollArea } from './TopScrollArea';

interface ReportViewProps {
  transactions: Transaction[];
  onExportCsv: (items: Transaction[], periodMonth: string) => void;
  onStartRecording: () => void;
}

interface StatementRow extends Transaction {
  runningBalance: number;
}

function exportReportToPdf(
  rows: StatementRow[],
  periodLabel: string,
  selectedMonth: string,
  totalMasuk: number,
  totalKeluar: number,
  endingBalance: number
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const printDate = formatTanggalIndo(getTodayIso());

  // Header branding & title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(234, 88, 12);
  doc.text('Catatan Keuangan', 14, 16);

  doc.setFontSize(16);
  doc.setTextColor(0, 0, 0);
  doc.text(`Laporan Arus Kas - ${periodLabel}`, 14, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Tanggal simpan: ${printDate}`, 14, 29);

  // Summary strip (3 columns across 182mm printable width)
  const boxY = 34;
  const boxWidth = 58;
  const boxHeight = 16;
  const gap = 4;

  const summaryItems = [
    {
      label: 'Total Pemasukan',
      value: formatRupiah(totalMasuk),
      color: [21, 128, 61] as [number, number, number],
    },
    {
      label: 'Total Pengeluaran',
      value: formatRupiah(totalKeluar),
      color: [185, 28, 28] as [number, number, number],
    },
    {
      label: 'Saldo Akhir Periode',
      value: formatRupiah(endingBalance),
      color:
        endingBalance < 0
          ? ([185, 28, 28] as [number, number, number])
          : ([234, 88, 12] as [number, number, number]),
    },
  ];

  summaryItems.forEach((item, index) => {
    const x = 14 + index * (boxWidth + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, boxY, boxWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(item.label, x + 3.5, boxY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(item.color[0], item.color[1], item.color[2]);
    doc.text(item.value, x + 3.5, boxY + 12.2);
  });

  const tableBody =
    rows.length > 0
      ? rows.map((tx) => {
          const subLabel = tx.sekolah ?? tx.media;
          const descText = subLabel ? `${tx.keterangan}\n(${subLabel})` : tx.keterangan;
          return [
            formatTanggalIndo(tx.tanggal),
            tx.kategori,
            descText,
            tx.jenis === 'masuk' ? formatRupiah(tx.nominal) : '-',
            tx.jenis === 'keluar' ? formatRupiah(tx.nominal) : '-',
            formatRupiah(tx.runningBalance),
          ];
        })
      : [['-', '-', 'Belum ada transaksi pada periode ini.', '-', '-', '-']];

  autoTable(doc, {
    startY: 56,
    margin: { left: 14, right: 14 },
    head: [['Tanggal', 'Kategori', 'Keterangan', 'Masuk', 'Keluar', 'Saldo Berjalan']],
    body: tableBody,
    foot:
      rows.length > 0
        ? [
            [
              '',
              '',
              `Total (${rows.length} transaksi)`,
              formatRupiah(totalMasuk),
              formatRupiah(totalKeluar),
              formatRupiah(endingBalance),
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [15, 23, 42],
      cellPadding: 2.8,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [234, 88, 12],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 30 },
      2: { cellWidth: 'auto' },
      3: { halign: 'right', cellWidth: 27 },
      4: { halign: 'right', cellWidth: 27 },
      5: { halign: 'right', cellWidth: 30, fontStyle: 'bold' },
    },
  });

  const suffix = selectedMonth ? `-${selectedMonth}` : '';
  doc.save(`laporan-arus-kas${suffix}.pdf`);
}

function exportReportToExcel(
  rows: StatementRow[],
  periodLabel: string,
  selectedMonth: string,
  totalMasuk: number,
  totalKeluar: number,
  endingBalance: number
): void {
  const sheetRows: (string | number)[][] = [
    [`Laporan Arus Kas - ${periodLabel}`],
    ['Tanggal Simpan', formatTanggalIndo(getTodayIso())],
    [],
    [
      'Total Pemasukan',
      totalMasuk,
      'Total Pengeluaran',
      totalKeluar,
      'Saldo Akhir Periode',
      endingBalance,
    ],
    [],
    [
      'Tanggal',
      'Jenis',
      'Kategori',
      'Sekolah / Media',
      'Keterangan',
      'Masuk (Rp)',
      'Keluar (Rp)',
      'Saldo Berjalan (Rp)',
    ],
    ...rows.map((tx) => [
      tx.tanggal,
      tx.jenis === 'masuk' ? 'Uang Masuk' : 'Uang Keluar',
      tx.kategori,
      tx.sekolah ?? tx.media ?? '',
      tx.keterangan,
      tx.jenis === 'masuk' ? tx.nominal : 0,
      tx.jenis === 'keluar' ? tx.nominal : 0,
      tx.runningBalance,
    ]),
    [
      'TOTAL',
      '',
      '',
      '',
      `${rows.length} transaksi`,
      totalMasuk,
      totalKeluar,
      endingBalance,
    ],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 24 },
    { wch: 36 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan Arus Kas');

  const suffix = selectedMonth ? `-${selectedMonth}` : '';
  XLSX.writeFile(workbook, `laporan-arus-kas${suffix}.xlsx`);
}

export function ReportView({
  transactions,
  onExportCsv,
  onStartRecording,
}: ReportViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const item of transactions) {
      if (item.tanggal.length >= 7) set.add(item.tanggal.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const statementRows = useMemo<StatementRow[]>(() => {
    const filtered = selectedMonth
      ? transactions.filter((t) => t.tanggal.startsWith(selectedMonth))
      : transactions;

    const chronological = [...filtered].sort(
      (a, b) =>
        a.tanggal.localeCompare(b.tanggal) || String(a.id).localeCompare(String(b.id))
    );

    let runningBalance = 0;
    return chronological.map((tx) => {
      runningBalance += tx.jenis === 'masuk' ? tx.nominal : -tx.nominal;
      return {
        ...tx,
        runningBalance,
      };
    });
  }, [transactions, selectedMonth]);

  const totalMasuk = statementRows
    .filter((t) => t.jenis === 'masuk')
    .reduce((sum, t) => sum + t.nominal, 0);
  const totalKeluar = statementRows
    .filter((t) => t.jenis === 'keluar')
    .reduce((sum, t) => sum + t.nominal, 0);
  const endingBalance = totalMasuk - totalKeluar;
  const periodLabel = selectedMonth ? formatBulanIndo(selectedMonth) : 'Semua Periode';

  useEffect(() => {
    if (!showSaveModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSaveModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSaveModal]);

  const handleSavePdf = () => {
    exportReportToPdf(
      statementRows,
      periodLabel,
      selectedMonth,
      totalMasuk,
      totalKeluar,
      endingBalance
    );
    setShowSaveModal(false);
  };

  const handleSaveExcel = () => {
    exportReportToExcel(
      statementRows,
      periodLabel,
      selectedMonth,
      totalMasuk,
      totalKeluar,
      endingBalance
    );
    setShowSaveModal(false);
  };

  return (
    <section className="glass-panel rounded-2xl overflow-hidden print-surface transition-colors">
      {/* Toolbar Laporan */}
      <div className="px-6 py-5 border-b border-slate-200 dark:border-[#2A3346] flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display font-bold text-lg text-black dark:text-white">
            Laporan Arus Kas
          </h2>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">
            Format mutasi kronologis dengan saldo berjalan siap simpan dan ekspor
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="report-month" className="sr-only">
            Filter Periode Laporan
          </label>
          <select
            id="report-month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C]"
          >
            <option value="">Semua Periode</option>
            {availableMonths.map((month) => (
              <option key={month} value={month}>
                {formatBulanIndo(month)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onExportCsv(statementRows, selectedMonth)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-black dark:text-white glass-btn-secondary rounded-xl transition-all whitespace-nowrap"
          >
            <Download
              className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]"
              aria-hidden="true"
            />
            <span>Unduh CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white glass-btn-primary rounded-xl transition-all whitespace-nowrap"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Simpan</span>
          </button>
        </div>
      </div>

      {/* Header Dokumen Laporan */}
      <div className="px-6 sm:px-8 py-6 border-b border-slate-200 dark:border-[#2A3346] bg-slate-50/80 dark:bg-[#10141D]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] tracking-wide">
              Catatan Keuangan
            </p>
            <h3 className="font-display font-bold text-xl text-black dark:text-white mt-1">
              Ikhtisar Mutasi Kas — {periodLabel}
            </h3>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            Tanggal laporan: {formatTanggalIndo(getTodayIso())}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-slate-200 dark:border-[#2A3346]">
          <div>
            <span className="text-xs text-slate-700 dark:text-slate-300">
              Total Pemasukan
            </span>
            <div className="font-mono font-bold text-base sm:text-lg text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {formatRupiah(totalMasuk)}
            </div>
          </div>
          <div>
            <span className="text-xs text-slate-700 dark:text-slate-300">
              Total Pengeluaran
            </span>
            <div className="font-mono font-bold text-base sm:text-lg text-rose-700 dark:text-rose-400 tabular-nums mt-0.5">
              {formatRupiah(totalKeluar)}
            </div>
          </div>
          <div>
            <span className="text-xs text-slate-700 dark:text-slate-300">
              Saldo Akhir Periode
            </span>
            <div
              className={`font-mono font-bold text-base sm:text-lg tabular-nums mt-0.5 ${
                endingBalance < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-[#C2410C] dark:text-[#FB923C]'
              }`}
            >
              {formatRupiah(endingBalance)}
            </div>
          </div>
        </div>
      </div>

      {/* Tabel Mutasi Kronologis */}
      {statementRows.length > 0 ? (
        <TopScrollArea>
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-[#10141D] border-b border-slate-200 dark:border-[#2A3346] text-xs font-semibold text-slate-700 dark:text-slate-300">
                <th scope="col" className="py-3 px-6">
                  Tanggal
                </th>
                <th scope="col" className="py-3 px-3">
                  Kategori
                </th>
                <th scope="col" className="py-3 px-3">
                  Keterangan
                </th>
                <th scope="col" className="py-3 px-4 text-right">
                  Masuk
                </th>
                <th scope="col" className="py-3 px-4 text-right">
                  Keluar
                </th>
                <th scope="col" className="py-3 px-6 text-right">
                  Saldo Berjalan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#2A3346] text-sm">
              {statementRows.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/80 dark:hover:bg-white/[0.04] transition-colors">
                  <td className="py-3 px-6 whitespace-nowrap text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatTanggalIndo(tx.tanggal)}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap text-xs font-medium text-black dark:text-white">
                    {tx.kategori}
                  </td>
                  <td className="py-3 px-3 text-black dark:text-white font-medium">
                    <span>{tx.keterangan}</span>
                    {(tx.sekolah || tx.media) && (
                      <span className="block text-xs font-normal text-slate-600 dark:text-slate-300">
                        {tx.sekolah ?? tx.media}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    {tx.jenis === 'masuk' ? formatRupiah(tx.nominal) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-400 tabular-nums whitespace-nowrap">
                    {tx.jenis === 'keluar' ? formatRupiah(tx.nominal) : '—'}
                  </td>
                  <td
                    className={`py-3 px-6 text-right font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap ${
                      tx.runningBalance < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-black dark:text-white'
                    }`}
                  >
                    {formatRupiah(tx.runningBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TopScrollArea>
      ) : (
        <div className="py-14 px-6 text-center">
          <p className="text-sm font-medium text-black dark:text-white">
            Belum ada transaksi untuk dilaporkan pada periode ini.
          </p>
          <button
            type="button"
            onClick={onStartRecording}
            className="mt-4 inline-flex items-center justify-center min-h-[40px] px-4 py-2 glass-btn-primary text-white text-xs sm:text-sm font-semibold rounded-xl transition-all no-print"
          >
            Catat Transaksi Pertama
          </button>
        </div>
      )}

      {/* Dialog Pilihan Format Simpan (PDF / Excel) */}
      {showSaveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-format-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 dark:bg-black/60 backdrop-blur-md no-print"
        >
          <div className="glass-panel rounded-2xl max-w-md w-full p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3
                  id="save-format-title"
                  className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
                >
                  Simpan Laporan
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                  Pilih format berkas untuk menyimpan laporan periode {periodLabel}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                aria-label="Tutup pilihan simpan"
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center glass-btn-secondary text-black dark:text-white rounded-lg shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleSavePdf}
                className="w-full text-left p-4 rounded-xl glass-inset hover:bg-white/75 dark:hover:bg-white/10 transition-all flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <span className="w-10 h-10 rounded-xl bg-rose-500/12 dark:bg-rose-500/20 border border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-semibold text-sm text-black dark:text-white">
                    Simpan ke PDF (.pdf)
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                    Format dokumen A4 rapi dengan tabel mutasi dan ringkasan saldo.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={handleSaveExcel}
                className="w-full text-left p-4 rounded-xl glass-inset hover:bg-white/75 dark:hover:bg-white/10 transition-all flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
              >
                <span className="w-10 h-10 rounded-xl bg-emerald-500/12 dark:bg-emerald-500/20 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-semibold text-sm text-black dark:text-white">
                    Simpan ke Excel (.xlsx)
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                    Format spreadsheet untuk pengeditan dan rekap lanjutan di Excel.
                  </p>
                </div>
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium text-black dark:text-white glass-btn-secondary rounded-xl transition-all"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
