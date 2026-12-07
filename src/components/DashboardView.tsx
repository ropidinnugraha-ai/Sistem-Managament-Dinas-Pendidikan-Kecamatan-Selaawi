import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  IdCard,
  ListChecks,
  Mail,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type {
  ActivityLogItem,
  ActivityModule,
  AdministrasiTab,
  AgendaCategory,
  AgendaItem,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  KeuanganTab,
  MediaItem,
  SchoolItem,
  SuratItem,
  Transaction,
} from '../types/finance';
import {
  computeDaftar1GuruSubtotals,
  computeDaftar1RowSubtotals,
  computeDaftar1SiswaSubtotals,
} from '../utils/daftar1Template';
import { formatRupiah, formatTanggalIndo, getTodayIso } from '../utils/formatters';
import { getCutiBersamaMap, getHolidayMap } from '../utils/nationalHolidays';

interface DashboardViewProps {
  transactions: Transaction[];
  schools: SchoolItem[];
  mediaList: MediaItem[];
  suratList: SuratItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  agendaList: AgendaItem[];
  activityLogs: ActivityLogItem[];
  onSaveAgenda: (payload: Omit<AgendaItem, 'id' | 'selesai' | 'createdAt'>) => void;
  onToggleAgenda: (id: string) => void;
  onDeleteAgenda: (id: string) => void;
  onClearActivityLogs: () => void;
  onOpenKeuangan: (tab: KeuanganTab) => void;
  onOpenAdministrasi: (tab: AdministrasiTab) => void;
  onStartRecording: () => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const AGENDA_CATEGORIES: AgendaCategory[] = ['Administrasi', 'Keuangan', 'Rapat', 'Lainnya'];

type ActivityFilter =
  | 'semua'
  | 'keuangan'
  | 'surat'
  | 'daftar-1'
  | 'kepegawaian'
  | 'agenda';

const ACTIVITY_FILTER_TABS: { id: ActivityFilter; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'keuangan', label: 'Keuangan' },
  { id: 'surat', label: 'Surat' },
  { id: 'daftar-1', label: 'Daftar 1' },
  { id: 'kepegawaian', label: 'Kepegawaian' },
  { id: 'agenda', label: 'Agenda' },
];

function getModuleLabel(module: ActivityModule): string {
  switch (module) {
    case 'keuangan':
      return 'Keuangan';
    case 'surat':
      return 'Surat';
    case 'daftar-1':
      return 'Daftar 1';
    case 'kepegawaian':
      return 'Kepegawaian';
    case 'agenda':
      return 'Agenda';
    case 'pengaturan':
      return 'Pengaturan';
  }
}

function formatActivityTime(isoTimestamp: string): string {
  const datePart = isoTimestamp.slice(0, 10);
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return formatTanggalIndo(datePart);
  }
  const timePart = parsed.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${formatTanggalIndo(datePart)} · ${timePart}`;
}

function toIsoDate(year: number, monthZeroBased: number, day: number): string {
  const mm = String(monthZeroBased + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function DashboardView({
  transactions,
  schools,
  mediaList,
  suratList,
  daftar1List,
  daftar1SiswaList,
  daftar1GuruList,
  agendaList,
  activityLogs,
  onSaveAgenda,
  onToggleAgenda,
  onDeleteAgenda,
  onClearActivityLogs,
  onOpenKeuangan,
  onOpenAdministrasi,
  onStartRecording,
  onNotify,
}: DashboardViewProps) {
  const todayIso = getTodayIso();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayIso.split('-').map((n) => parseInt(n, 10));
    return {
      year: Number.isFinite(y) ? y : new Date().getFullYear(),
      month: Number.isFinite(m) ? m - 1 : new Date().getMonth(),
    };
  });

  const [agendaScope, setAgendaScope] = useState<'tanggal' | 'semua'>('tanggal');
  const [showAgendaForm, setShowAgendaForm] = useState(false);
  const [agendaTitle, setAgendaTitle] = useState('');
  const [agendaDate, setAgendaDate] = useState(todayIso);
  const [agendaTime, setAgendaTime] = useState('');
  const [agendaCategory, setAgendaCategory] = useState<AgendaCategory>('Administrasi');
  const [agendaNotes, setAgendaNotes] = useState('');

  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('semua');

  // --- Rekap Surat ---
  const suratRecap = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const s of suratList) {
      if (s.jenis === 'masuk') masuk += 1;
      else keluar += 1;
    }
    const latest = [...suratList].sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0] ?? null;
    return {
      total: suratList.length,
      masuk,
      keluar,
      latest,
    };
  }, [suratList]);

  // --- Rekap Daftar 1 ---
  const daftar1Recap = useMemo(() => {
    let totalSiswa = 0;
    let totalRombel = 0;
    for (const row of daftar1SiswaList) {
      const sub = computeDaftar1SiswaSubtotals(row);
      totalSiswa += sub.kelasTotal;
      totalRombel += sub.rombelJml;
    }

    let totalGuru = 0;
    for (const row of daftar1GuruList) {
      const sub = computeDaftar1GuruSubtotals(row);
      totalGuru += sub.totalGuru;
    }

    let totalTendik = 0;
    for (const row of daftar1List) {
      const sub = computeDaftar1RowSubtotals(row);
      totalTendik += sub.totalTendik;
    }

    return {
      totalEntri: daftar1SiswaList.length + daftar1GuruList.length + daftar1List.length,
      siswaSekolah: daftar1SiswaList.length,
      totalSiswa,
      totalRombel,
      guruSekolah: daftar1GuruList.length,
      totalGuru,
      tendikSekolah: daftar1List.length,
      totalTendik,
    };
  }, [daftar1SiswaList, daftar1GuruList, daftar1List]);

  // --- Rekap Keuangan ---
  const keuanganRecap = useMemo(() => {
    let totalMasuk = 0;
    let totalKeluar = 0;
    for (const tx of transactions) {
      if (tx.jenis === 'masuk') totalMasuk += tx.nominal;
      else totalKeluar += tx.nominal;
    }
    const totalVolume = totalMasuk + totalKeluar;
    const masukShare = totalVolume > 0 ? (totalMasuk / totalVolume) * 100 : 0;
    const keluarShare = totalVolume > 0 ? (totalKeluar / totalVolume) * 100 : 0;
    return {
      totalMasuk,
      totalKeluar,
      saldo: totalMasuk - totalKeluar,
      count: transactions.length,
      totalVolume,
      masukShare,
      keluarShare,
    };
  }, [transactions]);

  // --- Kalender Matrix & Penanda Tanggal ---
  const holidayMap = useMemo(() => getHolidayMap(calendarMonth.year), [calendarMonth.year]);
  const cutiBersamaMap = useMemo(
    () => getCutiBersamaMap(calendarMonth.year),
    [calendarMonth.year]
  );

  const selectedDateInfo = useMemo(() => {
    const parsedYear = Number.parseInt(selectedDate.slice(0, 4), 10);
    const year = Number.isFinite(parsedYear) ? parsedYear : calendarMonth.year;
    const hMap = year === calendarMonth.year ? holidayMap : getHolidayMap(year);
    const cMap = year === calendarMonth.year ? cutiBersamaMap : getCutiBersamaMap(year);
    return {
      holidayName: hMap.get(selectedDate) ?? null,
      cutiName: cMap.get(selectedDate) ?? null,
    };
  }, [selectedDate, calendarMonth.year, holidayMap, cutiBersamaMap]);

  const dateMarkers = useMemo(() => {
    const agendaDates = new Set<string>();
    const openAgendaDates = new Set<string>();
    for (const item of agendaList) {
      agendaDates.add(item.tanggal);
      if (!item.selesai) openAgendaDates.add(item.tanggal);
    }

    const recordDates = new Set<string>();
    for (const s of suratList) recordDates.add(s.tanggal);
    for (const tx of transactions) recordDates.add(tx.tanggal);

    return { agendaDates, openAgendaDates, recordDates };
  }, [agendaList, suratList, transactions]);

  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDayWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIsoDate(year, month, d) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, iso: null });
    }
    return cells;
  }, [calendarMonth]);

  const handleShiftMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleJumpToday = () => {
    const [y, m] = todayIso.split('-').map((n) => parseInt(n, 10));
    setSelectedDate(todayIso);
    setAgendaDate(todayIso);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setCalendarMonth({ year: y, month: m - 1 });
    }
  };

  const handleSelectCalendarDate = (iso: string) => {
    setSelectedDate(iso);
    setAgendaDate(iso);
  };

  // --- Agenda List & Selected Date Context ---
  const visibleAgenda = useMemo(() => {
    const base =
      agendaScope === 'tanggal'
        ? agendaList.filter((item) => item.tanggal === selectedDate)
        : agendaList;

    return [...base].sort((a, b) => {
      if (a.selesai !== b.selesai) return a.selesai ? 1 : -1;
      return (
        a.tanggal.localeCompare(b.tanggal) ||
        (a.waktu || '99:99').localeCompare(b.waktu || '99:99')
      );
    });
  }, [agendaList, agendaScope, selectedDate]);

  const selectedDateRecords = useMemo(() => {
    const suratOnDate = suratList.filter((s) => s.tanggal === selectedDate);
    const txOnDate = transactions.filter((t) => t.tanggal === selectedDate);
    return { suratOnDate, txOnDate };
  }, [suratList, transactions, selectedDate]);

  const openAgendaCount = useMemo(
    () => agendaList.filter((item) => !item.selesai).length,
    [agendaList]
  );

  const handleSubmitAgenda = (event: FormEvent) => {
    event.preventDefault();
    const cleanedTitle = agendaTitle.trim();
    if (!cleanedTitle) {
      onNotify('Judul agenda tidak boleh kosong.', 'error');
      return;
    }
    const targetDate = agendaDate || selectedDate || todayIso;
    onSaveAgenda({
      judul: cleanedTitle,
      tanggal: targetDate,
      waktu: agendaTime.trim(),
      kategori: agendaCategory,
      catatan: agendaNotes.trim(),
    });
    setAgendaTitle('');
    setAgendaTime('');
    setAgendaNotes('');
    setSelectedDate(targetDate);
    setShowAgendaForm(false);
  };

  // --- Riwayat Aktivitas ---
  const effectiveActivities = useMemo<ActivityLogItem[]>(() => {
    if (activityLogs.length > 0) {
      return activityLogs;
    }
    const derived: ActivityLogItem[] = [];
    for (const tx of transactions.slice(0, 8)) {
      derived.push({
        id: `derived-tx-${tx.id}`,
        timestamp: `${tx.tanggal}T08:00:00.000Z`,
        module: 'keuangan',
        action: tx.jenis === 'masuk' ? 'Catat Pemasukan' : 'Catat Pengeluaran',
        detail: `${tx.keterangan} · ${formatRupiah(tx.nominal)}`,
      });
    }
    for (const s of suratList.slice(0, 6)) {
      derived.push({
        id: `derived-surat-${s.id}`,
        timestamp: `${s.tanggal}T08:00:00.000Z`,
        module: 'surat',
        action: s.jenis === 'masuk' ? 'Arsip Surat Masuk' : 'Arsip Surat Keluar',
        detail: `${s.nomorSurat} — ${s.perihal}`,
      });
    }
    for (const ag of agendaList.slice(0, 6)) {
      derived.push({
        id: `derived-ag-${ag.id}`,
        timestamp: ag.createdAt || `${ag.tanggal}T08:00:00.000Z`,
        module: 'agenda',
        action: ag.selesai ? 'Agenda Selesai' : 'Agenda Terjadwal',
        detail: ag.judul,
      });
    }
    return derived
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 15);
  }, [activityLogs, transactions, suratList, agendaList]);

  const filteredActivities = useMemo(() => {
    const items =
      activityFilter === 'semua'
        ? effectiveActivities
        : effectiveActivities.filter((item) => item.module === activityFilter);
    return items.slice(0, 14);
  }, [effectiveActivities, activityFilter]);

  const renderActivityIcon = (module: ActivityModule) => {
    switch (module) {
      case 'keuangan':
        return <Wallet className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />;
      case 'surat':
        return <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />;
      case 'daftar-1':
        return <ListChecks className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />;
      case 'kepegawaian':
        return <IdCard className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />;
      case 'agenda':
        return <CalendarIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />;
      default:
        return <ClipboardList className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Bagian 1: Rekap Data Surat, Daftar 1 & Keuangan */}
      <section aria-label="Rekap Data Utama" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Rekap Surat */}
        <article className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Administrasi · Surat
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display font-bold text-2xl sm:text-3xl text-black dark:text-white tabular-nums">
                    {suratRecap.total}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    arsip surat
                  </span>
                </div>
              </div>
              <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              </span>
            </div>

            <div className="pt-3 border-t border-white/50 dark:border-white/10 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-600 dark:text-slate-400">Surat Masuk</span>
                <p className="font-mono font-semibold text-sm text-black dark:text-white tabular-nums mt-0.5">
                  {suratRecap.masuk}
                </p>
              </div>
              <div>
                <span className="text-slate-600 dark:text-slate-400">Surat Keluar</span>
                <p className="font-mono font-semibold text-sm text-black dark:text-white tabular-nums mt-0.5">
                  {suratRecap.keluar}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
              {suratRecap.latest
                ? `Terbaru: ${suratRecap.latest.nomorSurat} · ${suratRecap.latest.perihal}`
                : 'Belum ada surat masuk atau keluar tercatat.'}
            </p>
          </div>

          <div className="pt-3 border-t border-white/50 dark:border-white/10 flex items-center justify-between">
            <span className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
              {suratRecap.latest ? formatTanggalIndo(suratRecap.latest.tanggal) : 'Siap dicatat'}
            </span>
            <button
              type="button"
              onClick={() => onOpenAdministrasi('surat')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F] dark:text-emerald-300 hover:underline"
            >
              <span>Kelola Surat</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Rekap Daftar 1 */}
        <article className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Administrasi · Daftar 1
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                <ListChecks className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              </span>
            </div>

            <div className="pt-3 border-t border-white/50 dark:border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Siswa</span>
                <span className="font-mono font-medium text-black dark:text-white tabular-nums">
                  {daftar1Recap.totalSiswa} siswa
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Guru / Pendidik</span>
                <span className="font-mono font-medium text-black dark:text-white tabular-nums">
                  {daftar1Recap.totalGuru} guru
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Non Guru / Tendik</span>
                <span className="font-mono font-medium text-black dark:text-white tabular-nums">
                  {daftar1Recap.totalTendik} org
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/50 dark:border-white/10 flex items-center justify-between">
            <span className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
              {daftar1Recap.totalRombel} rombel · {schools.length} binaan
            </span>
            <button
              type="button"
              onClick={() => onOpenAdministrasi('daftar-1')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F] dark:text-emerald-300 hover:underline"
            >
              <span>Buka Daftar 1</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Rekap Keuangan */}
        <article className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Keuangan · Saldo Kas
                </p>
                <div
                  className={`mt-1 font-display font-bold text-xl sm:text-2xl truncate tabular-nums ${
                    keuanganRecap.saldo >= 0
                      ? 'text-black dark:text-white'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {formatRupiah(keuanganRecap.saldo)}
                </div>
              </div>
              {/* Pie / Donut Chart Miniature */}
              <div
                className="relative w-12 h-12 flex items-center justify-center shrink-0 cursor-pointer"
                title={`Pemasukan: ${keuanganRecap.masukShare.toFixed(1)}% | Pengeluaran: ${keuanganRecap.keluarShare.toFixed(1)}%`}
              >
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                  <path
                    className="text-slate-200 dark:text-slate-700"
                    strokeWidth="3.8"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  {keuanganRecap.totalVolume > 0 && (
                    <path
                      className="text-emerald-600 dark:text-emerald-500 transition-all duration-500"
                      strokeDasharray={`${keuanganRecap.masukShare}, 100`}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  )}
                  {keuanganRecap.totalVolume > 0 && keuanganRecap.keluarShare > 0 && (
                    <path
                      className="text-rose-600 dark:text-rose-500 transition-all duration-500"
                      strokeDasharray={`${keuanganRecap.keluarShare}, 100`}
                      strokeDashoffset={`-${keuanganRecap.masukShare}`}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-black dark:text-white tabular-nums">
                  {keuanganRecap.totalVolume > 0 ? `${Math.round(keuanganRecap.masukShare)}%` : '0%'}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/50 dark:border-white/10 grid grid-cols-2 gap-3 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-xs bg-emerald-600 shrink-0" />
                  <span>Pemasukan</span>
                </div>
                <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums truncate mt-0.5">
                  {formatRupiah(keuanganRecap.totalMasuk)}
                </p>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-xs bg-rose-600 shrink-0" />
                  <span>Pengeluaran</span>
                </div>
                <p className="font-mono font-semibold text-rose-700 dark:text-rose-400 tabular-nums truncate mt-0.5">
                  {formatRupiah(keuanganRecap.totalKeluar)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <div className="h-2 w-full glass-inset rounded-full overflow-hidden flex">
                {keuanganRecap.totalVolume > 0 && (
                  <>
                    <div style={{ width: `${keuanganRecap.masukShare}%` }} className="bg-emerald-600 h-full transition-all" title={`Pemasukan: ${keuanganRecap.masukShare.toFixed(1)}%`} />
                    <div style={{ width: `${keuanganRecap.keluarShare}%` }} className="bg-rose-600 h-full transition-all" title={`Pengeluaran: ${keuanganRecap.keluarShare.toFixed(1)}%`} />
                  </>
                )}
              </div>
              <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 shrink-0 tabular-nums">
                {keuanganRecap.totalVolume > 0 ? `${keuanganRecap.masukShare.toFixed(0)}% / ${keuanganRecap.keluarShare.toFixed(0)}%` : '0%'}
              </span>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums truncate">
              {keuanganRecap.count} transaksi · {schools.length} sekolah · {mediaList.length} media
            </p>
          </div>

          <div className="pt-3 border-t border-white/50 dark:border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onStartRecording}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#18261E] dark:text-[#ECF4EF] hover:text-[#2D6A4F] dark:hover:text-emerald-300"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Kas</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenKeuangan('rekap-keseluruhan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F] dark:text-emerald-300 hover:underline"
            >
              <span>Rekap Keuangan</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>

      {/* Bagian 2: Kalender & Agenda */}
      <section
        aria-label="Kalender dan Agenda"
        className="glass-panel rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/50 dark:divide-white/10">
          {/* Kalender */}
          <div className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-black dark:text-white">
                    {BULAN_INDO[calendarMonth.month]} {calendarMonth.year}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Pilih tanggal untuk lihat atau tambah agenda
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleShiftMonth(-1)}
                    aria-label="Bulan sebelumnya"
                    className="w-8 h-8 rounded-lg glass-btn-secondary flex items-center justify-center text-black dark:text-white"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleJumpToday}
                    className="h-8 px-2.5 rounded-lg glass-btn-secondary text-[11px] font-semibold text-black dark:text-white"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShiftMonth(1)}
                    aria-label="Bulan berikutnya"
                    className="w-8 h-8 rounded-lg glass-btn-secondary flex items-center justify-center text-black dark:text-white"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {HARI_PENDEK.map((hari, idx) => (
                  <div
                    key={hari}
                    className={`py-1 text-[11px] font-semibold uppercase tracking-wide ${
                      idx === 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {hari}
                  </div>
                ))}

                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return <div key={`empty-${idx}`} className="h-9" />;
                  }

                  const isSelected = cell.iso === selectedDate;
                  const isToday = cell.iso === todayIso;
                  const hasAgenda = dateMarkers.agendaDates.has(cell.iso);
                  const hasRecord = dateMarkers.recordDates.has(cell.iso);
                  const holidayName = holidayMap.get(cell.iso);
                  const cutiName = cutiBersamaMap.get(cell.iso);
                  const isHoliday = Boolean(holidayName);
                  const isCutiBersama = Boolean(cutiName);
                  const isSunday = idx % 7 === 0;
                  const tooltipText =
                    [
                      holidayName ? `Libur Nasional: ${holidayName}` : null,
                      cutiName ?? null,
                    ]
                      .filter(Boolean)
                      .join(' • ') || undefined;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handleSelectCalendarDate(cell.iso!)}
                      title={tooltipText}
                      className={`h-9 rounded-lg flex flex-col items-center justify-center transition-colors relative tabular-nums ${
                        isSelected
                          ? 'bg-[#2D6A4F] dark:bg-emerald-600 text-white font-semibold shadow-sm'
                          : isToday && isCutiBersama
                            ? 'ring-1 ring-violet-500/70 dark:ring-violet-400/70 bg-violet-500/12 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 font-semibold hover:bg-violet-500/20'
                            : isToday
                              ? 'ring-1 ring-[#2D6A4F]/60 dark:ring-emerald-400/60 text-[#1B4332] dark:text-emerald-300 font-semibold hover:bg-white/50 dark:hover:bg-white/10'
                              : isHoliday || isSunday
                                ? 'text-rose-700 dark:text-rose-400 font-semibold hover:bg-white/50 dark:hover:bg-white/10'
                                : isCutiBersama
                                  ? 'bg-violet-500/12 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 font-semibold hover:bg-violet-500/20 dark:hover:bg-violet-500/25'
                                  : 'text-black dark:text-white hover:bg-white/50 dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="text-xs leading-none">{cell.day}</span>
                      {(isCutiBersama || hasAgenda || hasRecord) && (
                        <span className="mt-1 flex items-center gap-0.5">
                          {isCutiBersama && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected ? 'bg-violet-200' : 'bg-violet-600 dark:bg-violet-400'
                              }`}
                            />
                          )}
                          {hasAgenda && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected
                                  ? 'bg-white'
                                  : dateMarkers.openAgendaDates.has(cell.iso)
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                            />
                          )}
                          {hasRecord && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected ? 'bg-blue-100' : 'bg-blue-500 dark:bg-blue-400'
                              }`}
                            />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/50 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    <span>Hari Libur Nasional</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-600 dark:bg-violet-400" />
                    <span>Cuti Bersama</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    <span>Agenda</span>
                  </span>
                </div>
                <span className="tabular-nums">
                  {openAgendaCount} agenda aktif
                </span>
              </div>
            </div>

            {/* Agenda & Keterangan (3 Kategori: Hari Libur Nasional, Agenda yang dibuat, Catatan Keuangan) */}
            <div className="lg:col-span-7 p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-black dark:text-white">
                    Agenda & Keterangan Tanggal
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                    {agendaScope === 'tanggal'
                      ? formatTanggalIndo(selectedDate)
                      : `Semua agenda (${agendaList.length})`}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setAgendaScope((prev) => (prev === 'tanggal' ? 'semua' : 'tanggal'))
                    }
                    className="h-8 px-2.5 rounded-lg glass-btn-secondary text-[11px] font-semibold text-black dark:text-white"
                  >
                    {agendaScope === 'tanggal' ? 'Lihat Semua' : 'Per Tanggal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAgendaDate(selectedDate);
                      setShowAgendaForm((prev) => !prev);
                    }}
                    className="h-8 px-2.5 rounded-lg glass-btn-primary text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    {showAgendaForm ? (
                      <>
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tutup</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tambah</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {showAgendaForm && (
                <form
                  onSubmit={handleSubmitAgenda}
                  className="p-3.5 rounded-xl glass-inset space-y-2.5"
                >
                  <div>
                    <label htmlFor="agenda-judul" className="sr-only">
                      Judul Agenda
                    </label>
                    <input
                      id="agenda-judul"
                      type="text"
                      value={agendaTitle}
                      onChange={(e) => setAgendaTitle(e.target.value)}
                      placeholder="Judul agenda atau kegiatan..."
                      className="w-full h-9 px-3 rounded-lg glass-input text-xs text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={agendaDate}
                      onChange={(e) => setAgendaDate(e.target.value)}
                      aria-label="Tanggal Agenda"
                      className="h-9 px-2.5 rounded-lg glass-input text-xs text-black dark:text-white tabular-nums"
                    />
                    <input
                      type="time"
                      value={agendaTime}
                      onChange={(e) => setAgendaTime(e.target.value)}
                      aria-label="Waktu Agenda"
                      className="h-9 px-2.5 rounded-lg glass-input text-xs text-black dark:text-white tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={agendaCategory}
                      onChange={(e) => setAgendaCategory(e.target.value as AgendaCategory)}
                      aria-label="Kategori Agenda"
                      className="h-9 px-2.5 rounded-lg glass-input text-xs text-black dark:text-white"
                    >
                      {AGENDA_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={agendaNotes}
                      onChange={(e) => setAgendaNotes(e.target.value)}
                      placeholder="Catatan singkat (opsional)"
                      className="h-9 px-2.5 rounded-lg glass-input text-xs text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="h-8 px-3.5 rounded-lg glass-btn-primary text-white text-xs font-semibold"
                    >
                      Simpan Agenda
                    </button>
                  </div>
                </form>
              )}

              {/* 3 Keterangan Utama dalam Panel Agenda */}
              <div className="space-y-3">
                
                {/* 1. Keterangan Hari Libur Nasional & Cuti Bersama */}
                <div className="space-y-2">
                  {selectedDateInfo.holidayName && (
                    <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 flex items-start gap-2.5">
                      <span className="w-2 h-2 mt-1 rounded-full bg-rose-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                          1. Keterangan Hari Libur Nasional
                        </p>
                        <p className="text-xs font-medium text-rose-900 dark:text-rose-200 mt-0.5">
                          {selectedDateInfo.holidayName}
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedDateInfo.cutiName && (
                    <div className="p-3 rounded-xl bg-violet-50/75 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-800/50 flex items-start gap-2.5">
                      <span className="w-2 h-2 mt-1 rounded-full bg-violet-600 dark:bg-violet-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                          {selectedDateInfo.holidayName
                            ? 'Cuti Bersama'
                            : '1. Keterangan Cuti Bersama'}
                        </p>
                        <p className="text-xs font-medium text-violet-900 dark:text-violet-200 mt-0.5">
                          {selectedDateInfo.cutiName}
                        </p>
                      </div>
                    </div>
                  )}

                  {!selectedDateInfo.holidayName && !selectedDateInfo.cutiName && (
                    <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 flex items-start gap-2.5">
                      <span className="w-2 h-2 mt-1 rounded-full bg-rose-600 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                          1. Keterangan Hari Libur Nasional & Cuti Bersama
                        </p>
                        <p className="text-xs font-medium text-rose-900 dark:text-rose-200 mt-0.5">
                          Tidak ada hari libur nasional atau cuti bersama pada{' '}
                          {formatTanggalIndo(selectedDate)}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Agenda yang Dibuat */}
                <div className="p-3.5 rounded-xl glass-inset space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      2. Agenda yang Dibuat ({visibleAgenda.length})
                    </p>
                  </div>
                  {visibleAgenda.length > 0 ? (
                    <div className="divide-y divide-white/50 dark:divide-white/10 max-h-[180px] overflow-y-auto pr-1">
                      {visibleAgenda.map((item) => (
                        <div
                          key={item.id}
                          className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => onToggleAgenda(item.id)}
                              aria-label={
                                item.selesai ? 'Tandai belum selesai' : 'Tandai selesai'
                              }
                              className={`mt-0.5 w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                item.selesai
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-400/70 dark:border-slate-500 hover:border-blue-500'
                              }`}
                            >
                              {item.selesai && <Check className="w-3 h-3" aria-hidden="true" />}
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-xs sm:text-sm font-medium leading-snug ${
                                  item.selesai
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-black dark:text-white'
                                }`}
                              >
                                {item.judul}
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                                {formatTanggalIndo(item.tanggal)}
                                {item.waktu ? ` · ${item.waktu}` : ''}
                                {` · ${item.kategori}`}
                              </p>
                              {item.catatan && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                  {item.catatan}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteAgenda(item.id)}
                            aria-label={`Hapus agenda ${item.judul}`}
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                      {agendaScope === 'tanggal'
                        ? `Belum ada agenda pada ${formatTanggalIndo(selectedDate)}.`
                        : 'Belum ada agenda kegiatan yang tersimpan.'}
                    </div>
                  )}
                </div>

                {/* 3. Catatan Keuangan & Surat */}
                <div className="p-3.5 rounded-xl glass-inset space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2D6A4F] dark:text-emerald-300">
                    3. Catatan Keuangan & Surat ({selectedDateRecords.suratOnDate.length + selectedDateRecords.txOnDate.length})
                  </p>
                  {(selectedDateRecords.suratOnDate.length > 0 ||
                    selectedDateRecords.txOnDate.length > 0) ? (
                    <div className="space-y-1.5 text-xs">
                      {selectedDateRecords.suratOnDate.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onOpenAdministrasi('surat')}
                          className="w-full text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300 hover:text-[#2D6A4F] dark:hover:text-emerald-300"
                        >
                          <span className="truncate">
                            Surat {s.jenis === 'masuk' ? 'Masuk' : 'Keluar'}: {s.perihal}
                          </span>
                          <span className="text-[11px] font-mono shrink-0 text-slate-500 dark:text-slate-400">
                            {s.nomorSurat}
                          </span>
                        </button>
                      ))}
                      {selectedDateRecords.txOnDate.map((tx) => (
                        <button
                          key={tx.id}
                          type="button"
                          onClick={() => onOpenKeuangan('rekap-keseluruhan')}
                          className="w-full text-left flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300 hover:text-[#2D6A4F] dark:hover:text-emerald-300"
                        >
                          <span className="truncate">{tx.keterangan}</span>
                          <span
                            className={`text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                              tx.jenis === 'masuk'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {tx.jenis === 'masuk' ? '+' : '−'}
                            {formatRupiah(tx.nominal)}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
                      Belum ada catatan keuangan atau surat pada tanggal ini.
                    </p>
                  )}
                </div>

              </div>
            </div>
          </div>
        </section>

      {/* Bagian 3: Riwayat Aktivitas (Dipindahkan ke Bawah) */}
      <section
        aria-label="Riwayat Aktivitas"
        className="glass-panel rounded-2xl overflow-hidden"
      >
          <div className="px-5 py-4 border-b border-white/60 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-black dark:text-white">
                  Riwayat Aktivitas
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Jejak pembaruan data Surat, Daftar 1, Keuangan, dan Agenda
                </p>
              </div>
              {activityLogs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearActivityLogs}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap"
                >
                  Bersihkan
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl glass-inset overflow-x-auto">
              {ACTIVITY_FILTER_TABS.map((tab) => {
                const active = activityFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivityFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'glass-tab-active text-black dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredActivities.length > 0 ? (
            <div className="divide-y divide-white/50 dark:divide-white/10 max-h-[410px] overflow-y-auto">
              {filteredActivities.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3 flex items-start gap-3 hover:bg-white/40 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <span className="mt-0.5 w-7 h-7 rounded-lg glass-inset flex items-center justify-center shrink-0">
                    {renderActivityIcon(log.module)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-medium text-black dark:text-white truncate">
                      {log.action}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                      {log.detail}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        {getModuleLabel(log.module)} · {formatActivityTime(log.timestamp)}
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 px-5 text-center text-xs text-slate-600 dark:text-slate-400">
              Belum ada riwayat aktivitas untuk kategori ini.
            </div>
          )}
        </section>
    </div>
  );
}
