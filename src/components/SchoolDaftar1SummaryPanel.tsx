import { useMemo } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Layers,
  Pencil,
  Printer,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AsnNonAsnCount,
  Daftar1Category,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  GenderCount,
} from '../types/finance';
import {
  getDaftar1YearOptions,
  getPreviousBulanTahun,
  matchesDaftar1Period,
} from '../utils/daftar1Template';
import { formatTanggalIndo } from '../utils/formatters';
import { SISWA_BULAN_OPTIONS } from './Daftar1SiswaPanel';

interface SchoolDaftar1SummaryPanelProps {
  category: Daftar1Category;
  assignedSchool: string;
  npsn?: string;
  statusSekolah?: 'N' | 'S';
  siswaItems: Daftar1SiswaItem[];
  guruItems: Daftar1GuruItem[];
  tendikItems: Daftar1Item[];
  bulanLabel: string;
  tahunLabel: string;
  onBulanChange: (bulan: string) => void;
  onTahunChange: (tahun: string) => void;
  onViewSiswa: (item: Daftar1SiswaItem) => void;
  onEditSiswa: (item: Daftar1SiswaItem) => void;
  onDeleteSiswa: (id: string) => void;
  onViewGuru: (item: Daftar1GuruItem) => void;
  onEditGuru: (item: Daftar1GuruItem) => void;
  onDeleteGuru: (id: string) => void;
  onViewTendik: (item: Daftar1Item) => void;
  onEditTendik: (item: Daftar1Item) => void;
  onDeleteTendik: (id: string) => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
  onLoadTemplate: () => void;
  onCopyPreviousMonth: () => void;
}

const gSum = (g: GenderCount | undefined): number =>
  (g?.l ?? 0) + (g?.p ?? 0);

const aSum = (a: AsnNonAsnCount | undefined): number =>
  gSum(a?.asn) + gSum(a?.nonAsn);

const aFmt = (a: AsnNonAsnCount): string =>
  `${gSum(a.asn)} ASN / ${gSum(a.nonAsn)} Non`;

const BULAN_ORDER = new Map<string, number>(
  SISWA_BULAN_OPTIONS.map((b, i) => [b.toLowerCase(), i])
);

function sortByPeriodDesc<T extends { tahun?: string; bulan?: string; tanggalInput?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const ya = Number(a.tahun) || 0;
    const yb = Number(b.tahun) || 0;
    if (yb !== ya) return yb - ya;
    const ma = BULAN_ORDER.get((a.bulan || '').toLowerCase()) ?? -1;
    const mb = BULAN_ORDER.get((b.bulan || '').toLowerCase()) ?? -1;
    if (mb !== ma) return mb - ma;
    return (b.tanggalInput || '').localeCompare(a.tanggalInput || '');
  });
}

function summarizeSiswa(item: Daftar1SiswaItem) {
  const kelas = [
    { key: 'k1', label: 'Kelas 1', data: item.kelasJenisKelamin.k1, rombel: item.rombel.r1 },
    { key: 'k2', label: 'Kelas 2', data: item.kelasJenisKelamin.k2, rombel: item.rombel.r2 },
    { key: 'k3', label: 'Kelas 3', data: item.kelasJenisKelamin.k3, rombel: item.rombel.r3 },
    { key: 'k4', label: 'Kelas 4', data: item.kelasJenisKelamin.k4, rombel: item.rombel.r4 },
    { key: 'k5', label: 'Kelas 5', data: item.kelasJenisKelamin.k5, rombel: item.rombel.r5 },
    { key: 'k6', label: 'Kelas 6', data: item.kelasJenisKelamin.k6, rombel: item.rombel.r6 },
  ];
  const totalL = kelas.reduce((s, k) => s + k.data.l, 0);
  const totalP = kelas.reduce((s, k) => s + k.data.p, 0);
  const total = totalL + totalP;
  const totalRombel = kelas.reduce((s, k) => s + (k.rombel || 0), 0);
  const abkL = item.abk.kurang7.l + item.abk.u7_12.l + item.abk.lebih12.l;
  const abkP = item.abk.kurang7.p + item.abk.u7_12.p + item.abk.lebih12.p;
  const abkTotal = abkL + abkP;
  const lulusan = gSum(item.lulusanThSebelumnya);
  const melanjutkan = gSum(item.melanjutkan);
  const keluar =
    gSum(item.keluar.mutasi) +
    gSum(item.keluar.putusSekolah) +
    gSum(item.keluar.wafat) +
    gSum(item.keluar.dikeluarkan);
  return { kelas, totalL, totalP, total, totalRombel, abkL, abkP, abkTotal, lulusan, melanjutkan, keluar };
}

function summarizeGuru(item: Daftar1GuruItem) {
  const asnEntries = [
    { key: 'pw', label: 'PPPK Paruh Waktu', data: item.statusAsn.paruhWaktu },
    { key: 'ix', label: 'PPPK Gol. IX', data: item.statusAsn.ix },
    { key: 'x', label: 'PPPK Gol. X', data: item.statusAsn.x },
    { key: 'g1', label: 'PNS Gol. I', data: item.statusAsn.gol1 },
    { key: 'g2', label: 'PNS Gol. II', data: item.statusAsn.gol2 },
    { key: 'g3', label: 'PNS Gol. III', data: item.statusAsn.gol3 },
    { key: 'g4', label: 'PNS Gol. IV', data: item.statusAsn.gol4 },
  ];
  const nonAsnEntries = [
    { key: 'gbdt', label: 'GBDT Prov.', data: item.statusNonAsn.gbdtProv },
    { key: 'tkk', label: 'TKK', data: item.statusNonAsn.tkk },
    { key: 'gty', label: 'GTY', data: item.statusNonAsn.gty },
    { key: 'gtt', label: 'GTT / Honorer', data: item.statusNonAsn.gttHonorer },
  ];
  const asnL = asnEntries.reduce((s, e) => s + e.data.l, 0);
  const asnP = asnEntries.reduce((s, e) => s + e.data.p, 0);
  const nonL = nonAsnEntries.reduce((s, e) => s + e.data.l, 0);
  const nonP = nonAsnEntries.reduce((s, e) => s + e.data.p, 0);
  const totalL = asnL + nonL;
  const totalP = asnP + nonP;
  const total = totalL + totalP;
  const sertifEntries = [
    { label: 'Guru Kelas', data: item.sertifikasi.guruKelas },
    { label: 'PAI', data: item.sertifikasi.pai },
    { label: 'PJOK', data: item.sertifikasi.pjok },
    { label: 'Bid. Studi Lain', data: item.sertifikasi.bidStudiLainnya },
  ];
  const totalSertif = sertifEntries.reduce((s, e) => s + aSum(e.data), 0);
  return {
    asnEntries,
    nonAsnEntries,
    asnTotal: asnL + asnP,
    nonAsnTotal: nonL + nonP,
    totalL,
    totalP,
    total,
    sertifEntries,
    totalSertif,
  };
}

function summarizeTendik(item: Daftar1Item) {
  const asnEntries = [
    { key: 'pw', label: 'PPPK Paruh Waktu', data: item.statusAsn.paruhWaktu },
    { key: 'g1', label: 'PNS Gol. I', data: item.statusAsn.gol1 },
    { key: 'g2', label: 'PNS Gol. II', data: item.statusAsn.gol2 },
    { key: 'g3', label: 'PNS Gol. III', data: item.statusAsn.gol3 },
    { key: 'g4', label: 'PNS Gol. IV', data: item.statusAsn.gol4 },
  ];
  const nonAsnEntries = [
    { key: 'tkk', label: 'TKK', data: item.statusNonAsn.tkk },
    { key: 'pty', label: 'PTY', data: item.statusNonAsn.pty },
    { key: 'ptt', label: 'PTT / Honorer', data: item.statusNonAsn.pttHonorer },
  ];
  const asnL = asnEntries.reduce((s, e) => s + e.data.l, 0);
  const asnP = asnEntries.reduce((s, e) => s + e.data.p, 0);
  const nonL = nonAsnEntries.reduce((s, e) => s + e.data.l, 0);
  const nonP = nonAsnEntries.reduce((s, e) => s + e.data.p, 0);
  const totalL = asnL + nonL;
  const totalP = asnP + nonP;
  const total = totalL + totalP;
  const sarjanaPlus =
    aSum(item.pendidikan.d4s1) + aSum(item.pendidikan.s2) + aSum(item.pendidikan.s3);
  return {
    asnEntries,
    nonAsnEntries,
    asnTotal: asnL + asnP,
    nonAsnTotal: nonL + nonP,
    totalL,
    totalP,
    total,
    sarjanaPlus,
  };
}

function MiniCountCard({
  label,
  value,
  sublabel,
  highlight = false,
}: {
  label: string;
  value: number;
  sublabel: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl p-3 border transition-colors ${
        highlight || value > 0
          ? 'bg-emerald-500/6 dark:bg-emerald-500/10 border-emerald-500/30'
          : 'glass-inset border-slate-200/80 dark:border-[#4B6073]/60'
      }`}
    >
      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
        {label}
      </p>
      <p className="font-mono font-bold text-lg text-black dark:text-white tabular-nums mt-0.5">
        {value}
      </p>
      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
        {sublabel}
      </p>
    </div>
  );
}

function BreakdownGroup({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; primary: string; value: number }>;
}) {
  const nonZero = items.filter((i) => i.value > 0);
  const display = nonZero.length > 0 ? nonZero : items;
  return (
    <div className="glass-inset rounded-xl p-3.5 space-y-2.5">
      <h5 className="text-xs font-bold text-black dark:text-white">{title}</h5>
      <div className="space-y-1.5">
        {display.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-200/60 dark:border-[#4B6073]/40 last:border-b-0"
          >
            <span className="text-slate-700 dark:text-slate-200 truncate">{row.label}</span>
            <span className="font-mono tabular-nums text-right shrink-0">
              <strong className="text-black dark:text-white">{row.value}</strong>
              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 ml-1.5">
                {row.primary}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SchoolDaftar1SummaryPanel({
  category,
  assignedSchool,
  npsn,
  statusSekolah,
  siswaItems,
  guruItems,
  tendikItems,
  bulanLabel,
  tahunLabel,
  onBulanChange,
  onTahunChange,
  onViewSiswa,
  onEditSiswa,
  onDeleteSiswa,
  onViewGuru,
  onEditGuru,
  onDeleteGuru,
  onViewTendik,
  onEditTendik,
  onDeleteTendik,
  onExportExcel,
  onExportPdf,
  onPrint,
  onLoadTemplate,
  onCopyPreviousMonth,
}: SchoolDaftar1SummaryPanelProps) {
  const allItemsForCategory = useMemo(() => {
    if (category === 'siswa') return sortByPeriodDesc(siswaItems);
    if (category === 'guru') return sortByPeriodDesc(guruItems);
    return sortByPeriodDesc(tendikItems);
  }, [category, siswaItems, guruItems, tendikItems]);

  const yearOptions = useMemo(
    () =>
      getDaftar1YearOptions(
        allItemsForCategory.map((i) => i.tahun),
        tahunLabel
      ),
    [allItemsForCategory, tahunLabel]
  );

  const filteredSiswa = useMemo(
    () =>
      sortByPeriodDesc(
        siswaItems.filter((item) =>
          matchesDaftar1Period(item.bulan, item.tahun, bulanLabel, tahunLabel)
        )
      ),
    [siswaItems, bulanLabel, tahunLabel]
  );
  const filteredGuru = useMemo(
    () =>
      sortByPeriodDesc(
        guruItems.filter((item) =>
          matchesDaftar1Period(item.bulan, item.tahun, bulanLabel, tahunLabel)
        )
      ),
    [guruItems, bulanLabel, tahunLabel]
  );
  const filteredTendik = useMemo(
    () =>
      sortByPeriodDesc(
        tendikItems.filter((item) =>
          matchesDaftar1Period(item.bulan, item.tahun, bulanLabel, tahunLabel)
        )
      ),
    [tendikItems, bulanLabel, tahunLabel]
  );

  const activeSiswa = filteredSiswa[0] ?? null;
  const activeGuru = filteredGuru[0] ?? null;
  const activeTendik = filteredTendik[0] ?? null;

  const activeRecord =
    category === 'siswa' ? activeSiswa : category === 'guru' ? activeGuru : activeTendik;

  const categoryTitle =
    category === 'siswa'
      ? 'Rekap Keadaan Siswa'
      : category === 'guru'
        ? 'Rekap Keadaan Guru'
        : 'Rekap Keadaan Tendik';

  const periodHeading = `${bulanLabel === 'SEMUA' ? 'Semua Bulan' : bulanLabel} ${tahunLabel === 'SEMUA' ? 'Semua Tahun' : tahunLabel}`;
  const activePeriodLabel = activeRecord
    ? `${activeRecord.bulan || '-'} ${activeRecord.tahun || '-'}`.trim()
    : periodHeading;
  const prevPeriod =
    bulanLabel !== 'SEMUA' && tahunLabel !== 'SEMUA'
      ? getPreviousBulanTahun(bulanLabel, tahunLabel)
      : null;

  const siswaSum = activeSiswa ? summarizeSiswa(activeSiswa) : null;
  const guruSum = activeGuru ? summarizeGuru(activeGuru) : null;
  const tendikSum = activeTendik ? summarizeTendik(activeTendik) : null;

  const totalMale =
    category === 'siswa'
      ? siswaSum?.totalL ?? 0
      : category === 'guru'
        ? guruSum?.totalL ?? 0
        : tendikSum?.totalL ?? 0;
  const totalFemale =
    category === 'siswa'
      ? siswaSum?.totalP ?? 0
      : category === 'guru'
        ? guruSum?.totalP ?? 0
        : tendikSum?.totalP ?? 0;
  const grandTotal = totalMale + totalFemale;
  const malePercent = grandTotal > 0 ? Math.round((totalMale / grandTotal) * 100) : 0;

  const statusText =
    (activeRecord?.statusSekolah || statusSekolah) === 'S' ? 'Swasta' : 'Negeri';
  const displayNpsn = activeRecord?.npsn || npsn;

  return (
    <div className="space-y-5">
      {/* Header & 4 Kartu KPI */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[#075A66] dark:text-[#4BE3F2] text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{assignedSchool}</span>
              {displayNpsn && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">NPSN {displayNpsn}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{statusText}</span>
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white mt-0.5">
              {categoryTitle} — {activePeriodLabel}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Ringkasan Format Daftar 1 khusus {assignedSchool} · {allItemsForCategory.length} periode tersimpan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <select
              aria-label="Filter bulan rekap"
              value={bulanLabel}
              onChange={(e) => onBulanChange(e.target.value)}
              className="h-9 px-2.5 rounded-lg glass-input text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40"
            >
              <option value="SEMUA" className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white">
                Semua Bulan
              </option>
              {SISWA_BULAN_OPTIONS.map((b) => (
                <option
                  key={b}
                  value={b}
                  className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white"
                >
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tahun rekap"
              value={tahunLabel}
              onChange={(e) => onTahunChange(e.target.value)}
              className="h-9 px-2.5 rounded-lg glass-input text-xs font-mono font-semibold text-black dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40"
            >
              <option value="SEMUA" className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white">
                Semua Tahun
              </option>
              {yearOptions.map((y) => (
                <option
                  key={y}
                  value={y}
                  className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white"
                >
                  Tahun {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onExportExcel}
              disabled={!activeRecord && allItemsForCategory.length === 0}
              className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Excel</span>
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              disabled={!activeRecord && allItemsForCategory.length === 0}
              className="h-9 px-3 glass-btn-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unduh PDF</span>
            </button>

            <button
              type="button"
              onClick={onPrint}
              disabled={!activeRecord && allItemsForCategory.length === 0}
              className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        {/* 4 Kartu KPI */}
        {category === 'siswa' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                Total Siswa
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {siswaSum ? siswaSum.total : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {siswaSum ? `${siswaSum.totalL} L · ${siswaSum.totalP} P` : 'Belum ada data periode ini'}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Jumlah Rombel
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {siswaSum ? siswaSum.totalRombel : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {siswaSum && siswaSum.totalRombel > 0
                  ? `Rata-rata ${Math.round(siswaSum.total / siswaSum.totalRombel)} siswa/rombel`
                  : 'Kelas 1 s.d. Kelas 6'}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Siswa ABK
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {siswaSum ? siswaSum.abkTotal : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {siswaSum ? `${siswaSum.abkL} L · ${siswaSum.abkP} P` : 'Tidak ada catatan ABK'}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                Lulusan / Keluar
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {siswaSum ? siswaSum.lulusan : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {siswaSum
                  ? `Melanjutkan ${siswaSum.melanjutkan} · Keluar ${siswaSum.keluar}`
                  : 'Periode belum diisi'}
              </p>
            </div>
          </div>
        )}

        {category === 'guru' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                Total Guru
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {guruSum ? guruSum.total : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {guruSum ? `${guruSum.totalL} L · ${guruSum.totalP} P` : 'Belum ada data periode ini'}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Guru ASN
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {guruSum ? guruSum.asnTotal : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                PNS, PPPK &amp; Paruh Waktu
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                Non ASN
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {guruSum ? guruSum.nonAsnTotal : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                GBDT, TKK, GTY &amp; GTT
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Tersertifikasi
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {guruSum ? guruSum.totalSertif : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {guruSum && guruSum.total > 0
                  ? `${Math.round((guruSum.totalSertif / guruSum.total) * 100)}% dari total guru`
                  : 'Belum ada catatan sertifikasi'}
              </p>
            </div>
          </div>
        )}

        {category === 'tendik' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                Total Tendik
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {tendikSum ? tendikSum.total : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {tendikSum ? `${tendikSum.totalL} L · ${tendikSum.totalP} P` : 'Belum ada data periode ini'}
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Tendik ASN
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {tendikSum ? tendikSum.asnTotal : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                PNS Gol. I–IV &amp; Paruh Waktu
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                Non ASN
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {tendikSum ? tendikSum.nonAsnTotal : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                TKK, PTY &amp; PTT / Honorer
              </p>
            </div>
            <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Pendidikan D4/S1+
              </p>
              <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
                {tendikSum ? tendikSum.sarjanaPlus : 0}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {tendikSum && tendikSum.total > 0
                  ? `${Math.round((tendikSum.sarjanaPlus / tendikSum.total) * 100)}% berpendidikan sarjana+`
                  : 'D4/S1, S2 & S3'}
              </p>
            </div>
          </div>
        )}

        {/* Bar Komposisi Jenis Kelamin */}
        {grandTotal > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>Komposisi Laki-laki ({totalMale}) vs Perempuan ({totalFemale})</span>
              <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                {malePercent}% L · {100 - malePercent}% P
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-rose-200/80 dark:bg-rose-900/45 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0A7B8A] to-[#4BE3F2] transition-all duration-500"
                style={{ width: `${malePercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Rincian Data Periode Aktif */}
      {activeRecord && (
        <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
                {category === 'siswa'
                  ? 'Rincian Jumlah Siswa per Kelas (Kelas 1–6)'
                  : 'Rincian Status Kepegawaian'}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Periode {activePeriodLabel}
                {activeRecord.tanggalInput
                  ? ` · Diperbarui ${formatTanggalIndo(activeRecord.tanggalInput)}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 no-print">
              <button
                type="button"
                onClick={() => {
                  if (category === 'siswa' && activeSiswa) onViewSiswa(activeSiswa);
                  else if (category === 'guru' && activeGuru) onViewGuru(activeGuru);
                  else if (category === 'tendik' && activeTendik) onViewTendik(activeTendik);
                }}
                className="h-8 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Detail Lengkap</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (category === 'siswa' && activeSiswa) onEditSiswa(activeSiswa);
                  else if (category === 'guru' && activeGuru) onEditGuru(activeGuru);
                  else if (category === 'tendik' && activeTendik) onEditTendik(activeTendik);
                }}
                className="h-8 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
          </div>

          {category === 'siswa' && activeSiswa && siswaSum && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
                {siswaSum.kelas.map((k) => (
                  <MiniCountCard
                    key={k.key}
                    label={k.label}
                    value={k.data.l + k.data.p}
                    sublabel={`${k.data.l} L · ${k.data.p} P · ${k.rombel} rombel`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <BreakdownGroup
                  title="Sebaran Usia"
                  items={[
                    { label: 'Kurang dari 7 th', value: gSum(activeSiswa.usia.kurang7), primary: `${activeSiswa.usia.kurang7.l}L/${activeSiswa.usia.kurang7.p}P` },
                    { label: '8 tahun', value: gSum(activeSiswa.usia.u8), primary: `${activeSiswa.usia.u8.l}L/${activeSiswa.usia.u8.p}P` },
                    { label: '9 tahun', value: gSum(activeSiswa.usia.u9), primary: `${activeSiswa.usia.u9.l}L/${activeSiswa.usia.u9.p}P` },
                    { label: '10 tahun', value: gSum(activeSiswa.usia.u10), primary: `${activeSiswa.usia.u10.l}L/${activeSiswa.usia.u10.p}P` },
                    { label: '11 tahun', value: gSum(activeSiswa.usia.u11), primary: `${activeSiswa.usia.u11.l}L/${activeSiswa.usia.u11.p}P` },
                    { label: '12+ tahun', value: gSum(activeSiswa.usia.lebih12), primary: `${activeSiswa.usia.lebih12.l}L/${activeSiswa.usia.lebih12.p}P` },
                  ]}
                />
                <BreakdownGroup
                  title="Agama"
                  items={[
                    { label: 'Islam', value: gSum(activeSiswa.agama.islam), primary: `${activeSiswa.agama.islam.l}L/${activeSiswa.agama.islam.p}P` },
                    { label: 'Kristen', value: gSum(activeSiswa.agama.kristen), primary: `${activeSiswa.agama.kristen.l}L/${activeSiswa.agama.kristen.p}P` },
                    { label: 'Katolik', value: gSum(activeSiswa.agama.katolik), primary: `${activeSiswa.agama.katolik.l}L/${activeSiswa.agama.katolik.p}P` },
                    { label: 'Hindu', value: gSum(activeSiswa.agama.hindu), primary: `${activeSiswa.agama.hindu.l}L/${activeSiswa.agama.hindu.p}P` },
                    { label: 'Buddha', value: gSum(activeSiswa.agama.budha), primary: `${activeSiswa.agama.budha.l}L/${activeSiswa.agama.budha.p}P` },
                    { label: 'Konghucu', value: gSum(activeSiswa.agama.konghucu), primary: `${activeSiswa.agama.konghucu.l}L/${activeSiswa.agama.konghucu.p}P` },
                    { label: 'Lainnya', value: gSum(activeSiswa.agama.lainnya), primary: `${activeSiswa.agama.lainnya.l}L/${activeSiswa.agama.lainnya.p}P` },
                  ]}
                />
                <BreakdownGroup
                  title="ABK, Lulusan & Keluar"
                  items={[
                    { label: 'ABK < 7 th', value: gSum(activeSiswa.abk.kurang7), primary: `${activeSiswa.abk.kurang7.l}L/${activeSiswa.abk.kurang7.p}P` },
                    { label: 'ABK 7–12 th', value: gSum(activeSiswa.abk.u7_12), primary: `${activeSiswa.abk.u7_12.l}L/${activeSiswa.abk.u7_12.p}P` },
                    { label: 'ABK > 12 th', value: gSum(activeSiswa.abk.lebih12), primary: `${activeSiswa.abk.lebih12.l}L/${activeSiswa.abk.lebih12.p}P` },
                    { label: 'Lulusan th. lalu', value: gSum(activeSiswa.lulusanThSebelumnya), primary: `${activeSiswa.lulusanThSebelumnya.l}L/${activeSiswa.lulusanThSebelumnya.p}P` },
                    { label: 'Melanjutkan', value: gSum(activeSiswa.melanjutkan), primary: `${activeSiswa.melanjutkan.l}L/${activeSiswa.melanjutkan.p}P` },
                    { label: 'Mutasi keluar', value: gSum(activeSiswa.keluar.mutasi), primary: `${activeSiswa.keluar.mutasi.l}L/${activeSiswa.keluar.mutasi.p}P` },
                  ]}
                />
              </div>
            </>
          )}

          {category === 'guru' && activeGuru && guruSum && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2.5 sm:gap-3">
                {[...guruSum.asnEntries, ...guruSum.nonAsnEntries].map((e) => (
                  <MiniCountCard
                    key={e.key}
                    label={e.label}
                    value={e.data.l + e.data.p}
                    sublabel={`${e.data.l} L · ${e.data.p} P`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <BreakdownGroup
                  title="Jenis PTK"
                  items={[
                    { label: 'Guru Kelas', value: aSum(activeGuru.jenisPtk.guruKelas), primary: aFmt(activeGuru.jenisPtk.guruKelas) },
                    { label: 'PAI', value: aSum(activeGuru.jenisPtk.pai), primary: aFmt(activeGuru.jenisPtk.pai) },
                    { label: 'PJOK', value: aSum(activeGuru.jenisPtk.pjok), primary: aFmt(activeGuru.jenisPtk.pjok) },
                    { label: 'Bid. Studi Lain', value: aSum(activeGuru.jenisPtk.bidStudiLainnya), primary: aFmt(activeGuru.jenisPtk.bidStudiLainnya) },
                  ]}
                />
                <BreakdownGroup
                  title="Pendidikan Terakhir"
                  items={[
                    { label: 'SMA/SMK', value: aSum(activeGuru.pendidikan.sma), primary: aFmt(activeGuru.pendidikan.sma) },
                    { label: 'D2', value: aSum(activeGuru.pendidikan.d2), primary: aFmt(activeGuru.pendidikan.d2) },
                    { label: 'D3', value: aSum(activeGuru.pendidikan.d3), primary: aFmt(activeGuru.pendidikan.d3) },
                    { label: 'D4 / S1', value: aSum(activeGuru.pendidikan.d4s1), primary: aFmt(activeGuru.pendidikan.d4s1) },
                    { label: 'S2', value: aSum(activeGuru.pendidikan.s2), primary: aFmt(activeGuru.pendidikan.s2) },
                    { label: 'S3', value: aSum(activeGuru.pendidikan.s3), primary: aFmt(activeGuru.pendidikan.s3) },
                  ]}
                />
                <BreakdownGroup
                  title="Sertifikasi Pendidik"
                  items={guruSum.sertifEntries.map((s) => ({
                    label: s.label,
                    value: aSum(s.data),
                    primary: aFmt(s.data),
                  }))}
                />
              </div>
            </>
          )}

          {category === 'tendik' && activeTendik && tendikSum && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-8 gap-2.5 sm:gap-3">
                {[...tendikSum.asnEntries, ...tendikSum.nonAsnEntries].map((e) => (
                  <MiniCountCard
                    key={e.key}
                    label={e.label}
                    value={e.data.l + e.data.p}
                    sublabel={`${e.data.l} L · ${e.data.p} P`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <BreakdownGroup
                  title="Jenis Tenaga Kependidikan"
                  items={[
                    { label: 'Tenaga Administrasi', value: aSum(activeTendik.jenisPtk.tenagaAdministrasi), primary: aFmt(activeTendik.jenisPtk.tenagaAdministrasi) },
                    { label: 'Penjaga Sekolah', value: aSum(activeTendik.jenisPtk.penjaga), primary: aFmt(activeTendik.jenisPtk.penjaga) },
                    { label: 'Pustakawan', value: aSum(activeTendik.jenisPtk.pustakawan), primary: aFmt(activeTendik.jenisPtk.pustakawan) },
                    { label: 'Operator Sekolah', value: aSum(activeTendik.jenisPtk.operator), primary: aFmt(activeTendik.jenisPtk.operator) },
                  ]}
                />
                <BreakdownGroup
                  title="Pendidikan Terakhir"
                  items={[
                    { label: 'SD', value: aSum(activeTendik.pendidikan.sd), primary: aFmt(activeTendik.pendidikan.sd) },
                    { label: 'SMP', value: aSum(activeTendik.pendidikan.smp), primary: aFmt(activeTendik.pendidikan.smp) },
                    { label: 'SMA/SMK', value: aSum(activeTendik.pendidikan.sma), primary: aFmt(activeTendik.pendidikan.sma) },
                    { label: 'D2', value: aSum(activeTendik.pendidikan.d2), primary: aFmt(activeTendik.pendidikan.d2) },
                    { label: 'D3', value: aSum(activeTendik.pendidikan.d3), primary: aFmt(activeTendik.pendidikan.d3) },
                    { label: 'D4 / S1', value: aSum(activeTendik.pendidikan.d4s1), primary: aFmt(activeTendik.pendidikan.d4s1) },
                    { label: 'S2', value: aSum(activeTendik.pendidikan.s2), primary: aFmt(activeTendik.pendidikan.s2) },
                    { label: 'S3', value: aSum(activeTendik.pendidikan.s3), primary: aFmt(activeTendik.pendidikan.s3) },
                  ]}
                />
                <BreakdownGroup
                  title="Agama"
                  items={[
                    { label: 'Islam', value: gSum(activeTendik.agama.islam), primary: `${activeTendik.agama.islam.l}L/${activeTendik.agama.islam.p}P` },
                    { label: 'Kristen', value: gSum(activeTendik.agama.kristen), primary: `${activeTendik.agama.kristen.l}L/${activeTendik.agama.kristen.p}P` },
                    { label: 'Katolik', value: gSum(activeTendik.agama.katolik), primary: `${activeTendik.agama.katolik.l}L/${activeTendik.agama.katolik.p}P` },
                    { label: 'Hindu', value: gSum(activeTendik.agama.hindu), primary: `${activeTendik.agama.hindu.l}L/${activeTendik.agama.hindu.p}P` },
                    { label: 'Buddha', value: gSum(activeTendik.agama.budha), primary: `${activeTendik.agama.budha.l}L/${activeTendik.agama.budha.p}P` },
                    { label: 'Konghucu', value: gSum(activeTendik.agama.konghucu), primary: `${activeTendik.agama.konghucu.l}L/${activeTendik.agama.konghucu.p}P` },
                    { label: 'Lainnya', value: gSum(activeTendik.agama.lainnya), primary: `${activeTendik.agama.lainnya.l}L/${activeTendik.agama.lainnya.p}P` },
                  ]}
                />
              </div>
            </>
          )}
        </section>
      )}

      {/* Riwayat Laporan Bulanan Sekolah */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#4B6073] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
              Riwayat Laporan {category === 'siswa' ? 'Siswa' : category === 'guru' ? 'Guru' : 'Tendik'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {allItemsForCategory.length} periode tersimpan untuk {assignedSchool} · Klik baris untuk memilih periode
            </p>
          </div>
          {!activeRecord && (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={onLoadTemplate}
                className="h-8 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white"
              >
                Muat Template
              </button>
              {prevPeriod && (
                <button
                  type="button"
                  onClick={onCopyPreviousMonth}
                  className="h-8 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin {prevPeriod.bulan}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {allItemsForCategory.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <div className="w-11 h-11 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
              <Calendar className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-black dark:text-white">
              Belum ada laporan {category === 'siswa' ? 'siswa' : category === 'guru' ? 'guru' : 'tendik'} untuk periode ini
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Gunakan formulir di atas untuk mengisi data Format Daftar 1 atau muat template sekolah terlebih dahulu.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100/80 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 font-semibold border-b border-slate-200 dark:border-[#4B6073]">
                <tr>
                  <th className="py-2.5 px-4 w-12 text-center">No</th>
                  <th className="py-2.5 px-4">Periode</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4">Rincian Utama</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Tgl Input</th>
                  <th className="py-2.5 px-4 text-center no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#4B6073]/50">
                {allItemsForCategory.map((item, idx) => {
                  const isActive = activeRecord?.id === item.id;
                  let total = 0;
                  let summary = '-';
                  if (category === 'siswa') {
                    const s = summarizeSiswa(item as Daftar1SiswaItem);
                    total = s.total;
                    summary = `${s.totalL} L · ${s.totalP} P · ${s.totalRombel} rombel`;
                  } else if (category === 'guru') {
                    const s = summarizeGuru(item as Daftar1GuruItem);
                    total = s.total;
                    summary = `${s.asnTotal} ASN · ${s.nonAsnTotal} Non ASN · ${s.totalSertif} sertif.`;
                  } else {
                    const s = summarizeTendik(item as Daftar1Item);
                    total = s.total;
                    summary = `${s.asnTotal} ASN · ${s.nonAsnTotal} Non ASN`;
                  }
                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        if (item.bulan) onBulanChange(item.bulan);
                        if (item.tahun) onTahunChange(item.tahun);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#0A7B8A]/10 dark:bg-[#4BE3F2]/10'
                          : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="py-2.5 px-4 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-black dark:text-white whitespace-nowrap">
                        {item.bulan || '-'} {item.tahun || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-black dark:text-white whitespace-nowrap">
                        {total}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {summary}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap font-mono">
                        {item.tanggalInput ? formatTanggalIndo(item.tanggalInput) : '—'}
                      </td>
                      <td
                        className="py-2.5 px-4 text-center no-print"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Lihat detail"
                            aria-label="Lihat detail laporan"
                            onClick={() => {
                              if (category === 'siswa') onViewSiswa(item as Daftar1SiswaItem);
                              else if (category === 'guru') onViewGuru(item as Daftar1GuruItem);
                              else onViewTendik(item as Daftar1Item);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 text-[#0A7B8A] dark:text-[#4BE3F2]"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            title="Edit laporan"
                            aria-label="Edit laporan"
                            onClick={() => {
                              if (category === 'siswa') onEditSiswa(item as Daftar1SiswaItem);
                              else if (category === 'guru') onEditGuru(item as Daftar1GuruItem);
                              else onEditTendik(item as Daftar1Item);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 text-sky-600 dark:text-sky-400"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            title="Hapus laporan"
                            aria-label="Hapus laporan"
                            onClick={() => {
                              if (category === 'siswa') onDeleteSiswa(item.id);
                              else if (category === 'guru') onDeleteGuru(item.id);
                              else onDeleteTendik(item.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-rose-100/80 dark:hover:bg-rose-900/35 text-rose-600 dark:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
