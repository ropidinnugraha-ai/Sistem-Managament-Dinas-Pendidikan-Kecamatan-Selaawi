import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calculator,
  CalendarClock,
  Eye,
  FileSpreadsheet,
  FileText,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  BupOption,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import {
  BUP_OPTIONS,
  GOLONGAN_ASN_OPTIONS,
  calculateAsnMetrics,
  collectUnifiedAsnRecords,
  formatDurationYM,
  formatDurationYMD,
  formatTanggalIndo,
  parseAsnNipInfo,
  type AsnSourceCategory,
  type RetirementUrgency,
  type UnifiedAsnRecord,
} from '../utils/asnCalculations';
import { getTodayIso } from '../utils/formatters';
import { TopScrollArea } from './TopScrollArea';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

interface MasaKerjaPensiunPanelProps {
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  onViewDetailSekolah: (item: ProfilSekolahItem) => void;
  onViewDetailGuru: (item: ProfilGuruItem) => void;
  onViewDetailTendik: (item: ProfilTendikItem) => void;
  onEditSekolah: (item: ProfilSekolahItem) => void;
  onEditGuru: (item: ProfilGuruItem) => void;
  onEditTendik: (item: ProfilTendikItem) => void;
}

type CategoryFilter = 'semua' | AsnSourceCategory;
type UrgencyFilter = 'semua' | RetirementUrgency;

const URGENCY_LABELS: Record<RetirementUrgency, string> = {
  lewat: 'Sudah BUP',
  segera: '≤ 1 Tahun',
  menengah: '1–3 Tahun',
  panjang: '> 3 Tahun',
  unknown: 'Lengkapi TTL/NIP',
};

function getUrgencyTextClass(urgency: RetirementUrgency): string {
  switch (urgency) {
    case 'lewat':
      return 'text-rose-700 dark:text-rose-300 font-semibold';
    case 'segera':
      return 'text-amber-700 dark:text-amber-300 font-semibold';
    case 'menengah':
      return 'text-blue-700 dark:text-blue-300 font-medium';
    case 'panjang':
      return 'text-emerald-700 dark:text-emerald-300 font-medium';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function MasaKerjaPensiunPanel({
  profilSekolahList,
  profilGuruList,
  profilTendikList,
  onViewDetailSekolah,
  onViewDetailGuru,
  onViewDetailTendik,
  onEditSekolah,
  onEditGuru,
  onEditTendik,
}: MasaKerjaPensiunPanelProps) {
  const [refDate, setRefDate] = useState<string>(() => getTodayIso());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('semua');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('semua');
  const categoryPill = useSlidingPill<CategoryFilter>(categoryFilter);

  // Kalkulator Simulasi Cepat State
  const [simOpen, setSimOpen] = useState(false);
  const [simNip, setSimNip] = useState('');
  const [simTglLahir, setSimTglLahir] = useState('');
  const [simBup, setSimBup] = useState<BupOption>(60);
  const [simTmtCpns, setSimTmtCpns] = useState('');
  const [simTmtPns, setSimTmtPns] = useState('');
  const [simGolongan, setSimGolongan] = useState('III/c: Penata');
  const [simTmtGol, setSimTmtGol] = useState('');
  const [simMkgTh, setSimMkgTh] = useState('');
  const [simMkgBln, setSimMkgBln] = useState('');
  const [simPmkTh, setSimPmkTh] = useState('');
  const [simPmkBln, setSimPmkBln] = useState('');

  const allRecords = useMemo(
    () =>
      collectUnifiedAsnRecords(
        profilSekolahList,
        profilGuruList,
        profilTendikList,
        refDate
      ).filter((rec) => {
        if (rec.category !== 'Kepala Sekolah') return true;
        const st = (rec.statusJabatan ?? '').trim().toLowerCase();
        return st === 'depinitip' || st === 'definitif';
      }),
    [profilSekolahList, profilGuruList, profilTendikList, refDate]
  );

  const summaryStats = useMemo(() => {
    let sudahBup = 0;
    let segera1Th = 0;
    let menengah3Th = 0;
    let lengkapSk = 0;

    for (const r of allRecords) {
      if (r.calc.urgency === 'lewat') sudahBup += 1;
      else if (r.calc.urgency === 'segera') segera1Th += 1;
      else if (r.calc.urgency === 'menengah') menengah3Th += 1;
      if (r.calc.tmtGolonganTerakhir && r.calc.tmtCpnsResolved) lengkapSk += 1;
    }

    return {
      total: allRecords.length,
      sudahBup,
      segera1Th,
      menengah3Th,
      lengkapSk,
    };
  }, [allRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRecords.filter((rec) => {
      if (categoryFilter !== 'semua' && rec.category !== categoryFilter) return false;
      if (urgencyFilter !== 'semua' && rec.calc.urgency !== urgencyFilter) return false;
      if (!q) return true;
      return `${rec.nama} ${rec.nip} ${rec.category} ${rec.unitKerja} ${rec.jabatan} ${rec.calc.golongan}`
        .toLowerCase()
        .includes(q);
    });
  }, [allRecords, search, categoryFilter, urgencyFilter]);

  const hasActiveFilter =
    search.trim() !== '' ||
    categoryFilter !== 'semua' ||
    urgencyFilter !== 'semua';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('semua');
    setUrgencyFilter('semua');
  };

  const handleOpenDetail = (rec: UnifiedAsnRecord) => {
    if (rec.rawGuru) onViewDetailGuru(rec.rawGuru);
    else if (rec.rawTendik) onViewDetailTendik(rec.rawTendik);
    else if (rec.rawSekolah) onViewDetailSekolah(rec.rawSekolah);
  };

  const handleOpenEdit = (rec: UnifiedAsnRecord) => {
    if (rec.rawGuru) onEditGuru(rec.rawGuru);
    else if (rec.rawTendik) onEditTendik(rec.rawTendik);
    else if (rec.rawSekolah) onEditSekolah(rec.rawSekolah);
  };

  const handleExportExcel = () => {
    const title = `REKAP MASA KERJA & PENSIUN ASN — PER ${formatTanggalIndo(refDate).toUpperCase()}`;
    const headers = [
      'No',
      'Nama',
      'Kategori',
      'Unit / Jabatan',
      'NIP',
      'Golongan',
      'Tanggal Lahir',
      'BUP (Th)',
      'TMT Pensiun',
      'Sisa Masa Kerja',
      'TMT CPNS',
      'Masa Kerja PNS',
      'Masa Kerja Golongan (MKG)',
      'TMT Pangkat Terakhir',
      'MK Kepangkatan Terakhir',
      'Masa Kerja Pensiun',
    ];
    const rows = filteredRecords.map((r, idx) => [
      String(idx + 1),
      r.nama,
      r.category,
      r.unitKerja,
      r.nip || '-',
      r.calc.golongan || '-',
      formatTanggalIndo(r.calc.tanggalLahir, true),
      String(r.calc.bup),
      formatTanggalIndo(r.calc.tmtPensiun, true),
      r.calc.isSudahPensiun
        ? `Sudah BUP (+${formatDurationYM(r.calc.sisaMenjelangPensiun)})`
        : formatDurationYMD(r.calc.sisaMenjelangPensiun),
      formatTanggalIndo(r.calc.tmtCpnsResolved, true),
      formatDurationYM(r.calc.masaKerjaPns),
      formatDurationYM(r.calc.masaKerjaGolongan),
      formatTanggalIndo(r.calc.tmtGolonganTerakhir, true),
      formatDurationYM(r.calc.masaKerjaKepangkatanTerakhir),
      formatDurationYM(r.calc.masaKerjaPensiun),
    ]);

    const sheetData: (string | number)[][] = [
      [title],
      ['KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI'],
      [],
      headers,
      ...rows,
    ];
    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
    ];
    ws['!cols'] = [
      { wch: 5 },
      { wch: 26 },
      { wch: 15 },
      { wch: 24 },
      { wch: 22 },
      { wch: 22 },
      { wch: 15 },
      { wch: 9 },
      { wch: 15 },
      { wch: 18 },
      { wch: 15 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MASA KERJA & PENSIUN');
    XLSX.writeFile(wb, `rekap-masa-kerja-pensiun-asn-${refDate}.xlsx`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('REKAP MASA KERJA & PROYEKSI PENSIUN ASN', 14, 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · Acuan per ${formatTanggalIndo(refDate)} · ${filteredRecords.length} ASN`,
      14,
      18.5
    );

    autoTable(doc, {
      startY: 22,
      margin: { left: 8, right: 8 },
      head: [
        [
          'No',
          'Nama / Kategori',
          'NIP',
          'Golongan',
          'Tgl Lahir (BUP)',
          'TMT Pensiun',
          'Sisa Masa Kerja',
          'MK PNS',
          'MK Golongan',
          'MK Pangkat Terakhir',
          'MK Pensiun',
        ],
      ],
      body: filteredRecords.map((r, idx) => [
        String(idx + 1),
        `${r.nama}\n${r.category} · ${r.unitKerja}`,
        r.nip || '-',
        r.calc.golongan || '-',
        `${formatTanggalIndo(r.calc.tanggalLahir, true)} (${r.calc.bup} Th)`,
        formatTanggalIndo(r.calc.tmtPensiun, true),
        r.calc.isSudahPensiun
          ? 'Sudah BUP'
          : formatDurationYM(r.calc.sisaMenjelangPensiun),
        formatDurationYM(r.calc.masaKerjaPns),
        formatDurationYM(r.calc.masaKerjaGolongan),
        formatDurationYM(r.calc.masaKerjaKepangkatanTerakhir),
        formatDurationYM(r.calc.masaKerjaPensiun),
      ]),
      theme: 'grid',
      styles: {
        fontSize: 7,
        cellPadding: 1.8,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
        valign: 'middle',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
      },
      headStyles: {
        fillColor: [27, 67, 50],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
    });

    doc.save(`rekap-masa-kerja-pensiun-asn-${refDate}.pdf`);
  };

  const simCalc = useMemo(
    () =>
      calculateAsnMetrics(
        {
          nip: simNip,
          tanggalLahir: simTglLahir || undefined,
          bup: simBup,
          tmtCpns: simTmtCpns || undefined,
          tmtPns: simTmtPns || undefined,
          golongan: simGolongan,
          tmtGolonganTerakhir: simTmtGol || undefined,
          mkgSkTahun: simMkgTh !== '' ? Number(simMkgTh) : undefined,
          mkgSkBulan: simMkgBln !== '' ? Number(simMkgBln) : undefined,
          pmkTahun: simPmkTh !== '' ? Number(simPmkTh) : undefined,
          pmkBulan: simPmkBln !== '' ? Number(simPmkBln) : undefined,
        },
        refDate
      ),
    [
      simNip,
      simTglLahir,
      simBup,
      simTmtCpns,
      simTmtPns,
      simGolongan,
      simTmtGol,
      simMkgTh,
      simMkgBln,
      simPmkTh,
      simPmkBln,
      refDate,
    ]
  );

  const handleAutoFillSimFromNip = () => {
    const info = parseAsnNipInfo(simNip);
    if (info.tanggalLahir) setSimTglLahir(info.tanggalLahir);
    if (info.tmtPengangkatan) setSimTmtCpns(info.tmtPengangkatan);
  };

  return (
    <div className="space-y-4">
      {/* Top Action & Reference Date Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSimOpen(true)}
            className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
          >
            <Calculator className="w-4 h-4" aria-hidden="true" />
            <span>Kalkulator Simulasi ASN</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 glass-panel rounded-xl px-3 py-1.5">
          <label
            htmlFor="asn-ref-date"
            className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
            <span>Hitung Per Tanggal:</span>
          </label>
          <input
            id="asn-ref-date"
            type="date"
            value={refDate}
            onChange={(e) => {
              if (e.target.value) setRefDate(e.target.value);
            }}
            className="min-h-[32px] px-2.5 py-1 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
          {refDate !== getTodayIso() && (
            <button
              type="button"
              onClick={() => setRefDate(getTodayIso())}
              className="px-2.5 py-1 text-xs font-medium glass-btn-secondary rounded-lg text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              Hari Ini
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 no-print">
        <div className="glass-panel rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3.5">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Total ASN Terdata
          </p>
          <p className="font-mono tabular-nums text-lg sm:text-2xl font-bold text-black dark:text-white mt-0.5 sm:mt-1">
            {summaryStats.total}
          </p>
          <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Kepsek, Pengawas, Guru &amp; Tendik
          </p>
        </div>

        <div className="glass-panel rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3.5">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Pensiun ≤ 12 Bulan
          </p>
          <p className="font-mono tabular-nums text-lg sm:text-2xl font-bold text-amber-700 dark:text-amber-300 mt-0.5 sm:mt-1">
            {summaryStats.segera1Th}
          </p>
          <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Perlu persiapan berkas BUP
          </p>
        </div>

        <div className="glass-panel rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3.5">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Akan Pensiun 1–3 Tahun
          </p>
          <p className="font-mono tabular-nums text-lg sm:text-2xl font-bold text-blue-700 dark:text-blue-300 mt-0.5 sm:mt-1">
            {summaryStats.menengah3Th}
          </p>
          <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Proyeksi jangka menengah
          </p>
        </div>

        <div className="glass-panel rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3.5">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
            Sudah Memasuki BUP
          </p>
          <p className="font-mono tabular-nums text-lg sm:text-2xl font-bold text-rose-700 dark:text-rose-300 mt-0.5 sm:mt-1">
            {summaryStats.sudahBup}
          </p>
          <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Data SK lengkap: {summaryStats.lengkapSk} ASN
          </p>
        </div>
      </div>

      {/* Main Data Table Card */}
      <section className="glass-panel rounded-2xl overflow-hidden print-surface">
        <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-black dark:text-white">
                Rekap Masa Kerja &amp; Proyeksi Pensiun ASN
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                Menampilkan {filteredRecords.length} dari {allRecords.length} ASN · Acuan:{' '}
                {formatTanggalIndo(refDate)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, NIP, sekolah, golongan..."
                  className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                />
              </div>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
              >
                <FileSpreadsheet
                  className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                  aria-hidden="true"
                />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={handleExportPdf}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
              >
                <FileText
                  className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <span>PDF</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
              >
                <Printer
                  className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                  aria-hidden="true"
                />
                <span>Cetak</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
            <div
              ref={categoryPill.containerRef}
              className="relative inline-flex flex-wrap items-center p-1 glass-inset rounded-xl gap-0.5"
            >
              <SlidingPillBackdrop pillStyle={categoryPill.pillStyle} roundedClass="rounded-lg" />
              {(
                ['semua', 'Kepala Sekolah', 'Pengawas', 'Guru', 'Tendik'] as const
              ).map((cat) => (
                <button
                  key={cat}
                  ref={categoryPill.setItemRef(cat)}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                    categoryFilter === cat
                      ? `${categoryPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                      : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {cat === 'semua' ? 'Semua Kategori' : cat}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter Status Pensiun"
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as UrgencyFilter)}
              className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
            >
              <option value="semua">Semua Status Pensiun</option>
              <option value="lewat">Sudah Memasuki BUP</option>
              <option value="segera">Pensiun ≤ 1 Tahun</option>
              <option value="menengah">Pensiun 1–3 Tahun</option>
              <option value="panjang">Pensiun &gt; 3 Tahun</option>
              <option value="unknown">Data TTL/NIP Belum Lengkap</option>
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>

        {filteredRecords.length > 0 ? (
          <>
          <div className="md:hidden px-3 py-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-[#4B6073]">
            Geser tabel ke samping untuk melihat rincian masa kerja &amp; pensiun →
          </div>
          <TopScrollArea
            className="max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible"
            hasVerticalScroll
          >
            <table className="w-full min-w-[1080px] sm:min-w-[1260px] table-fixed text-left border-collapse text-[10px] sm:text-[11px]">
              <thead className="sticky top-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px] uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <th className="py-2 px-1.5 font-semibold text-center w-[30px] sticky top-0 md:left-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40">
                    No
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[166px] sticky top-0 md:left-[30px] bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40">
                    Nama &amp; Unit
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[118px] sticky top-0 md:left-[196px] bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                    NIP
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[108px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                    Golongan
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[106px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                    Tgl Lahir &amp; BUP
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[96px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                    TMT Pensiun
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[112px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                    Sisa Masa Kerja
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[102px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                    Masa Kerja PNS
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[112px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                    Masa Kerja Golongan
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[114px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                    MK Pangkat Terakhir
                  </th>
                  <th className="py-2 px-1.5 font-semibold w-[106px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                    Masa Kerja Pensiun
                  </th>
                  <th className="py-2 px-1.5 font-semibold text-right w-[68px] sticky top-0 md:right-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] no-print">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                {filteredRecords.map((rec, idx) => (
                  <tr
                    key={rec.uid}
                    className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D] transition-colors"
                  >
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 w-[30px] md:sticky md:left-0 md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-1.5 w-[166px] md:sticky md:left-[30px] md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95">
                      <div className="font-semibold text-black dark:text-white leading-snug break-words">
                        {rec.nama}
                      </div>
                      <div className="text-[9.5px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 break-words">
                        {rec.category} · {rec.unitKerja}
                      </div>
                    </td>
                    <td className="py-2 px-1.5 font-mono text-[10px] tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[118px] md:sticky md:left-[196px] md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                      {rec.nip || '—'}
                    </td>

                    <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words w-[108px]">
                      {rec.calc.golongan || '—'}
                    </td>

                    <td className="py-2 px-1.5 w-[106px]">
                      <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatTanggalIndo(rec.calc.tanggalLahir, true)}
                      </div>
                      <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                        BUP {rec.calc.bup} Th
                        {rec.calc.tanggalLahirSource === 'nip' ? ' · NIP' : ''}
                      </div>
                    </td>

                    <td className="py-2 px-1.5 font-mono tabular-nums font-semibold text-black dark:text-white whitespace-nowrap w-[96px]">
                      {formatTanggalIndo(rec.calc.tmtPensiun, true)}
                    </td>

                    <td className="py-2 px-1.5 w-[112px]">
                      <div
                        className={`font-mono tabular-nums whitespace-nowrap ${getUrgencyTextClass(
                          rec.calc.urgency
                        )}`}
                      >
                        {rec.calc.tmtPensiun
                          ? rec.calc.isSudahPensiun
                            ? 'Sudah BUP'
                            : formatDurationYMD(rec.calc.sisaMenjelangPensiun)
                          : '—'}
                      </div>
                      <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                        {URGENCY_LABELS[rec.calc.urgency]}
                      </div>
                    </td>

                    <td className="py-2 px-1.5 w-[102px]">
                      <div className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatDurationYM(rec.calc.masaKerjaPns)}
                      </div>
                      {rec.calc.tmtCpnsResolved && (
                        <div className="text-[9.5px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          TMT {formatTanggalIndo(rec.calc.tmtCpnsResolved, true)}
                        </div>
                      )}
                    </td>

                    <td className="py-2 px-1.5 w-[112px]">
                      <div className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatDurationYM(rec.calc.masaKerjaGolongan)}
                      </div>
                      {rec.calc.masaKerjaGolongan && (
                        <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                          {rec.calc.masaKerjaGolonganSource === 'sk-terakhir'
                            ? 'Sesuai SK Terakhir'
                            : 'Est. TMT CPNS'}
                        </div>
                      )}
                    </td>

                    <td className="py-2 px-1.5 w-[114px]">
                      <div className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatDurationYM(rec.calc.masaKerjaKepangkatanTerakhir)}
                      </div>
                      {rec.calc.tmtGolonganTerakhir ? (
                        <div className="text-[9.5px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          TMT {formatTanggalIndo(rec.calc.tmtGolonganTerakhir, true)}
                        </div>
                      ) : (
                        <div className="text-[9.5px] text-slate-400">TMT Gol belum diisi</div>
                      )}
                    </td>

                    <td className="py-2 px-1.5 w-[106px]">
                      <div className="font-mono tabular-nums font-semibold text-[#075A66] dark:text-[#4BE3F2] whitespace-nowrap">
                        {formatDurationYM(rec.calc.masaKerjaPensiun)}
                      </div>
                      {rec.calc.proyeksiMkgPensiun && (
                        <div className="text-[9.5px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          MKG: {formatDurationYM(rec.calc.proyeksiMkgPensiun)}
                        </div>
                      )}
                    </td>

                    <td className="py-2 px-1.5 text-right whitespace-nowrap w-[68px] md:sticky md:right-0 md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] no-print">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(rec)}
                        aria-label={`Lihat rincian masa kerja ${rec.nama}`}
                        title="Lihat Rincian"
                        className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {rec.category !== 'Pengawas' && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(rec)}
                          aria-label={`Edit data SK ${rec.nama}`}
                          title="Lengkapi / Edit Data SK"
                          className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-0.5"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TopScrollArea>
          </>
        ) : (
          <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {allRecords.length > 0
              ? 'Tidak ada data ASN yang sesuai dengan filter.'
              : 'Belum ada data ASN (Kepala Sekolah, Pengawas, Guru ASN, atau Tendik ASN) yang tercatat. Tambahkan data di Profil Sekolah, Guru, atau Tendik, atau gunakan Kalkulator Simulasi ASN.'}
          </div>
        )}

        <div className="px-3 sm:px-6 py-2.5 sm:py-3 border-t border-slate-200 dark:border-[#4B6073] text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            Rumus TMT Pensiun BKN: tanggal 1 bulan berikutnya setelah mencapai Batas Usia Pensiun (BUP).
          </span>
          <span>
            Isi TMT Golongan Terakhir &amp; MKG SK pada tombol Edit untuk perhitungan MKG resmi yang paling akurat.
          </span>
        </div>
      </section>

      {/* MODAL: KALKULATOR SIMULASI ASN */}
      {simOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-sim-asn-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          >
            <div className="w-full max-w-3xl glass-panel rounded-2xl p-5 sm:p-6 my-auto shadow-2xl">
              <div className="flex items-start justify-between gap-3 mb-4 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
                <div>
                  <h3
                    id="modal-sim-asn-title"
                    className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
                  >
                    Kalkulator Simulasi Masa Kerja &amp; Pensiun ASN
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Masukkan NIP 18 digit atau tanggal SK secara manual untuk simulasi cepat per{' '}
                    {formatTanggalIndo(refDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSimOpen(false)}
                  aria-label="Tutup kalkulator simulasi"
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-7">
                  <label
                    htmlFor="sim-nip"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    NIP 18 Digit (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="sim-nip"
                      type="text"
                      value={simNip}
                      onChange={(e) => setSimNip(e.target.value)}
                      placeholder="Contoh: 197505142005011004"
                      className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAutoFillSimFromNip}
                      className="min-h-[40px] px-3 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Baca NIP</span>
                    </button>
                  </div>
                </div>

                <div className="md:col-span-5">
                  <label
                    htmlFor="sim-bup"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Batas Usia Pensiun (BUP)
                  </label>
                  <select
                    id="sim-bup"
                    value={simBup}
                    onChange={(e) => setSimBup(Number(e.target.value) as BupOption)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  >
                    {BUP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sim-ttl"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Tanggal Lahir
                  </label>
                  <input
                    id="sim-ttl"
                    type="date"
                    value={simTglLahir}
                    onChange={(e) => setSimTglLahir(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sim-cpns"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    TMT CPNS
                  </label>
                  <input
                    id="sim-cpns"
                    type="date"
                    value={simTmtCpns}
                    onChange={(e) => setSimTmtCpns(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sim-pns"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    TMT PNS (Opsional)
                  </label>
                  <input
                    id="sim-pns"
                    type="date"
                    value={simTmtPns}
                    onChange={(e) => setSimTmtPns(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sim-gol"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Golongan / Pangkat Terakhir
                  </label>
                  <select
                    id="sim-gol"
                    value={simGolongan}
                    onChange={(e) => setSimGolongan(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  >
                    {GOLONGAN_ASN_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sim-tmt-gol"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    TMT Kepangkatan Terakhir
                  </label>
                  <input
                    id="sim-tmt-gol"
                    type="date"
                    value={simTmtGol}
                    onChange={(e) => setSimTmtGol(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="sim-mkg-th"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    MKG SK (Th)
                  </label>
                  <input
                    id="sim-mkg-th"
                    type="number"
                    min={0}
                    max={50}
                    value={simMkgTh}
                    onChange={(e) => setSimMkgTh(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="sim-mkg-bln"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    MKG SK (Bln)
                  </label>
                  <input
                    id="sim-mkg-bln"
                    type="number"
                    min={0}
                    max={11}
                    value={simMkgBln}
                    onChange={(e) => setSimMkgBln(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="sim-pmk-th"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    PMK / Tambahan (Th)
                  </label>
                  <input
                    id="sim-pmk-th"
                    type="number"
                    min={0}
                    max={40}
                    value={simPmkTh}
                    onChange={(e) => setSimPmkTh(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="sim-pmk-bln"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    PMK / Tambahan (Bln)
                  </label>
                  <input
                    id="sim-pmk-bln"
                    type="number"
                    min={0}
                    max={11}
                    value={simPmkBln}
                    onChange={(e) => setSimPmkBln(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Live Calculation Output Grid */}
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#4B6073]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Hasil Perhitungan Otomatis
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <div className="glass-inset rounded-xl px-3.5 py-2.5">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      TMT Pensiun (BUP {simCalc.bup} Th)
                    </p>
                    <p className="font-mono tabular-nums text-sm font-bold text-black dark:text-white mt-0.5">
                      {formatTanggalIndo(simCalc.tmtPensiun)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {simCalc.tmtPensiun
                        ? simCalc.isSudahPensiun
                          ? `Sudah memasuki BUP`
                          : `Sisa: ${formatDurationYMD(simCalc.sisaMenjelangPensiun)}`
                        : 'Isi NIP atau Tanggal Lahir'}
                    </p>
                  </div>

                  <div className="glass-inset rounded-xl px-3.5 py-2.5">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Masa Kerja PNS
                    </p>
                    <p className="font-mono tabular-nums text-sm font-bold text-black dark:text-white mt-0.5">
                      {formatDurationYMD(simCalc.masaKerjaPns)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {simCalc.tmtCpnsResolved
                        ? `Sejak ${formatTanggalIndo(simCalc.tmtCpnsResolved, true)}`
                        : 'Isi TMT CPNS / NIP'}
                    </p>
                  </div>

                  <div className="glass-inset rounded-xl px-3.5 py-2.5">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Masa Kerja Golongan (MKG)
                    </p>
                    <p className="font-mono tabular-nums text-sm font-bold text-black dark:text-white mt-0.5">
                      {formatDurationYMD(simCalc.masaKerjaGolongan)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {simCalc.masaKerjaGolonganSource === 'sk-terakhir'
                        ? 'Dari MKG SK + TMT Golongan'
                        : simCalc.masaKerjaGolonganSource === 'estimasi-cpns'
                          ? 'Estimasi dari TMT CPNS'
                          : 'Isi TMT Gol & MKG SK'}
                    </p>
                  </div>

                  <div className="glass-inset rounded-xl px-3.5 py-2.5">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Masa Kerja Kepangkatan Terakhir
                    </p>
                    <p className="font-mono tabular-nums text-sm font-bold text-black dark:text-white mt-0.5">
                      {formatDurationYMD(simCalc.masaKerjaKepangkatanTerakhir)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {simCalc.tmtGolonganTerakhir
                        ? `Sejak ${formatTanggalIndo(simCalc.tmtGolonganTerakhir, true)}`
                        : 'Isi TMT Kepangkatan Terakhir'}
                    </p>
                  </div>

                  <div className="glass-inset rounded-xl px-3.5 py-2.5 sm:col-span-2">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Masa Kerja Pensiun (Total sampai BUP)
                    </p>
                    <p className="font-mono tabular-nums text-sm font-bold text-[#075A66] dark:text-[#4BE3F2] mt-0.5">
                      {formatDurationYM(simCalc.masaKerjaPensiun)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {simCalc.proyeksiMkgPensiun
                        ? `Proyeksi MKG saat pensiun: ${formatDurationYM(simCalc.proyeksiMkgPensiun)}`
                        : 'Total pengabdian dari TMT CPNS (+PMK) hingga TMT Pensiun'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSimOpen(false)}
                  className="min-h-[38px] px-5 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
