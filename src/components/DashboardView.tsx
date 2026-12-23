import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar as CalendarIcon,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Clock,
  GraduationCap,
  IdCard,
  Inbox,
  ListChecks,
  Mail,
  Pencil,
  Pin,
  Plus,
  Search,
  Send,
  StickyNote,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import type {
  ActivityLogItem,
  ActivityModule,
  AdministrasiTab,
  AgendaCategory,
  AgendaItem,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  DashboardNoteItem,
  KepegawaianTab,
  KeuanganTab,
  MediaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  RapatItem,
  SchoolItem,
  SuratItem,
  Transaction,
} from '../types/finance';
import {
  collectUnifiedAsnRecords,
  formatDurationYM,
  formatTanggalIndo as formatAsnTanggalIndo,
} from '../utils/asnCalculations';
import {
  computeDaftar1GuruSubtotals,
  computeDaftar1RowSubtotals,
  computeDaftar1SiswaSubtotals,
} from '../utils/daftar1Template';
import { formatRupiah, formatTanggalIndo, getTodayIso } from '../utils/formatters';
import { getCutiBersamaMap, getHolidayMap } from '../utils/nationalHolidays';
import {
  computeRekapArrearsSummary,
  computeRekapKoranSummary,
  findMatchingMediaForCategory,
  findMatchingSdForText,
  loadAllRekapKoranStates,
  loadRekapKoranState,
  parseItemDateMeta,
  REKAP_KORAN_UPDATED_EVENT,
  type RekapKoranState,
} from '../utils/rekapKoranStorage';

interface DashboardViewProps {
  assignedSchool?: string | null;
  transactions: Transaction[];
  schools: SchoolItem[];
  mediaList: MediaItem[];
  suratList: SuratItem[];
  rapatList?: RapatItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  profilSekolahList?: ProfilSekolahItem[];
  profilGuruList?: ProfilGuruItem[];
  profilTendikList?: ProfilTendikItem[];
  agendaList: AgendaItem[];
  activityLogs: ActivityLogItem[];
  dashboardNotes: DashboardNoteItem[];
  onSaveAgenda: (payload: Omit<AgendaItem, 'id' | 'selesai' | 'createdAt'>) => void;
  onToggleAgenda: (id: string) => void;
  onDeleteAgenda: (id: string) => void;
  onClearActivityLogs: () => void;
  onSaveNote: (
    payload: { judul: string; isi: string; pinned: boolean },
    editId?: string
  ) => void;
  onTogglePinNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onOpenKeuangan: (tab: KeuanganTab) => void;
  onOpenAdministrasi: (tab: AdministrasiTab) => void;
  onOpenKepegawaian?: (tab: KepegawaianTab) => void;
  onStartRecording: () => void;
  isCloudAdmin?: boolean;
  isCloudSchoolOperator?: boolean;
  pendingApprovalCount?: number;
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
  | 'administrasi'
  | 'surat'
  | 'daftar-1'
  | 'rapat'
  | 'kepegawaian'
  | 'agenda';

const ACTIVITY_FILTER_TABS: { id: ActivityFilter; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'keuangan', label: 'Keuangan' },
  { id: 'administrasi', label: 'Administrasi' },
  { id: 'surat', label: 'Surat' },
  { id: 'daftar-1', label: 'Daftar 1' },
  { id: 'rapat', label: 'Rapat' },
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
    case 'rapat':
      return 'Rapat';
    case 'kepegawaian':
      return 'Kepegawaian';
    case 'agenda':
      return 'Agenda';
    case 'pengaturan':
      return 'Pengaturan';
  }
}

function resolveActivityDisplayMeta(log: ActivityLogItem): {
  dataType: string;
  inputDate: string;
} {
  const inputDate =
    log.inputDate && /^\d{4}-\d{2}-\d{2}$/.test(log.inputDate)
      ? log.inputDate
      : log.timestamp.slice(0, 10);

  if (log.dataType && log.dataType.trim()) {
    return { dataType: log.dataType.trim(), inputDate };
  }

  const actionLower = log.action.toLowerCase();
  const detailLower = log.detail.toLowerCase();

  let dataType = getModuleLabel(log.module);
  if (log.module === 'surat') {
    if (actionLower.includes('masuk') || detailLower.includes('surat masuk')) {
      dataType = 'Surat Masuk';
    } else if (actionLower.includes('keluar') || detailLower.includes('surat keluar')) {
      dataType = 'Surat Keluar';
    } else {
      dataType = 'Arsip Surat';
    }
  } else if (log.module === 'daftar-1') {
    if (actionLower.includes('siswa') || detailLower.includes('siswa')) {
      dataType = 'Daftar 1 Siswa';
    } else if (actionLower.includes('guru') || detailLower.includes('guru')) {
      dataType = 'Daftar 1 Guru';
    } else if (actionLower.includes('tendik') || detailLower.includes('tendik')) {
      dataType = 'Daftar 1 Tendik';
    } else {
      dataType = 'Daftar 1';
    }
  } else if (log.module === 'keuangan') {
    if (actionLower.includes('penerimaan sd')) {
      dataType = actionLower.includes('master') ? 'Master Penerimaan SD' : 'Penerimaan SD';
    } else if (actionLower.includes('pembayaran koran')) {
      dataType = actionLower.includes('master') ? 'Master Pembayaran Koran' : 'Pembayaran Koran';
    } else if (actionLower.includes('kas') || detailLower.includes('kas')) {
      dataType = actionLower.includes('pengeluaran') ? 'Transaksi Kas Keluar' : 'Transaksi Kas Masuk';
    } else if (actionLower.includes('pemasukan')) {
      dataType = 'Rincian Pemasukan';
    } else if (actionLower.includes('pengeluaran')) {
      dataType = 'Rincian Pengeluaran';
    } else {
      dataType = 'Data Keuangan';
    }
  } else if (log.module === 'rapat') {
    dataType = 'Rapat & Notulen';
  } else if (log.module === 'kepegawaian') {
    if (actionLower.includes('sekolah')) dataType = 'Profil Sekolah';
    else if (actionLower.includes('guru')) dataType = 'Profil Guru';
    else if (actionLower.includes('tendik')) dataType = 'Profil Tendik';
    else dataType = 'Data Kepegawaian';
  } else if (log.module === 'agenda') {
    dataType = 'Agenda Kerja';
  } else if (log.module === 'pengaturan') {
    if (actionLower.includes('impor')) dataType = 'Impor Excel';
    else if (actionLower.includes('cadangan') || actionLower.includes('pulihkan')) dataType = 'Cadangan JSON';
    else if (actionLower.includes('database')) dataType = 'Database Lokal';
    else dataType = 'Pengaturan Sistem';
  }

  return { dataType, inputDate };
}

function getDataTypeTextClass(module: ActivityModule): string {
  switch (module) {
    case 'keuangan':
      return 'text-[#075A66] dark:text-[#4BE3F2]';
    case 'surat':
      return 'text-amber-700 dark:text-[#F6CFA5]';
    case 'daftar-1':
      return 'text-violet-700 dark:text-[#F2B880]';
    case 'rapat':
      return 'text-cyan-700 dark:text-[#4BE3F2]';
    case 'kepegawaian':
      return 'text-sky-700 dark:text-sky-400';
    case 'agenda':
      return 'text-emerald-700 dark:text-emerald-400';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

interface CalendarAutoRecord {
  id: string;
  dateIso: string;
  domain: 'keuangan' | 'administrasi';
  dataType: string;
  title: string;
  subtext?: string;
  badgeValue: string;
  tone: 'emerald' | 'rose' | 'amber' | 'violet';
  onNavigate: () => void;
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

function formatSignedRupiah(value: number): string {
  if (value < 0) {
    return `-${formatRupiah(Math.abs(value))}`;
  }
  return formatRupiah(value);
}

type DashboardSectionKey = 'ringkasan' | 'pensiun' | 'kalender' | 'catatan' | 'aktivitas';

const DASHBOARD_COLLAPSED_STORAGE_KEY = 'selaawi_dashboard_collapsed_v1';

const DEFAULT_COLLAPSED_SECTIONS: Record<DashboardSectionKey, boolean> = {
  ringkasan: false,
  pensiun: false,
  kalender: false,
  catatan: false,
  aktivitas: false,
};

function loadCollapsedSections(): Record<DashboardSectionKey, boolean> {
  try {
    const raw = localStorage.getItem(DASHBOARD_COLLAPSED_STORAGE_KEY);
    if (!raw) return DEFAULT_COLLAPSED_SECTIONS;
    const parsed = JSON.parse(raw) as Partial<Record<DashboardSectionKey, boolean>>;
    return {
      ringkasan: Boolean(parsed.ringkasan),
      pensiun: Boolean(parsed.pensiun),
      kalender: Boolean(parsed.kalender),
      catatan: Boolean(parsed.catatan),
      aktivitas: Boolean(parsed.aktivitas),
    };
  } catch {
    return DEFAULT_COLLAPSED_SECTIONS;
  }
}

function buildPieSlice3DTopPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAngle: number,
  endAngle: number
): string {
  const x1 = cx + rx * Math.cos(startAngle);
  const y1 = cy + ry * Math.sin(startAngle);
  const x2 = cx + rx * Math.cos(endAngle);
  const y2 = cy + ry * Math.sin(endAngle);
  const largeArcFlag = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(3)} ${y1.toFixed(3)} A ${rx} ${ry} 0 ${largeArcFlag} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;
}

function buildPieSlice3DSkirtPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  depth: number,
  startAngle: number,
  endAngle: number
): string | null {
  const a = Math.max(0, startAngle);
  const b = Math.min(Math.PI, endAngle);
  if (b - a <= 0.001) return null;
  const x1 = cx + rx * Math.cos(a);
  const y1 = cy + ry * Math.sin(a);
  const x2 = cx + rx * Math.cos(b);
  const y2 = cy + ry * Math.sin(b);
  return [
    `M ${x1.toFixed(3)} ${y1.toFixed(3)}`,
    `A ${rx} ${ry} 0 0 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`,
    `L ${x2.toFixed(3)} ${(y2 + depth).toFixed(3)}`,
    `A ${rx} ${ry} 0 0 0 ${x1.toFixed(3)} ${(y1 + depth).toFixed(3)}`,
    'Z',
  ].join(' ');
}

export function DashboardView({
  assignedSchool = null,
  transactions,
  schools,
  mediaList,
  suratList,
  rapatList = [],
  daftar1List,
  daftar1SiswaList,
  daftar1GuruList,
  profilSekolahList = [],
  profilGuruList = [],
  profilTendikList = [],
  agendaList,
  activityLogs,
  dashboardNotes,
  onSaveAgenda,
  onToggleAgenda,
  onDeleteAgenda,
  onClearActivityLogs,
  onSaveNote,
  onTogglePinNote,
  onDeleteNote,
  onOpenKeuangan,
  onOpenAdministrasi,
  onOpenKepegawaian,
  onStartRecording,
  isCloudAdmin = false,
  isCloudSchoolOperator = false,
  pendingApprovalCount = 0,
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

  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [noteSearch, setNoteSearch] = useState('');
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('semua');
  const [rekapState, setRekapState] = useState<RekapKoranState>(() => loadRekapKoranState());
  const [allRekapStates, setAllRekapStates] = useState<RekapKoranState[]>(() =>
    loadAllRekapKoranStates()
  );
  const [hoveredPieSlice, setHoveredPieSlice] = useState<'penerimaan' | 'pembayaran' | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<DashboardSectionKey, boolean>>(
    () => loadCollapsedSections()
  );
  const activityFilterPill = useSlidingPill<ActivityFilter>(
    collapsedSections.aktivitas ? null : activityFilter,
    [collapsedSections.aktivitas]
  );

  useEffect(() => {
    try {
      localStorage.setItem(DASHBOARD_COLLAPSED_STORAGE_KEY, JSON.stringify(collapsedSections));
    } catch {
      // ignore storage quota errors
    }
  }, [collapsedSections]);

  const toggleSection = (key: DashboardSectionKey) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const allSectionsCollapsed = Object.values(collapsedSections).every(Boolean);

  const handleToggleAllSections = () => {
    const nextState = !allSectionsCollapsed;
    setCollapsedSections({
      ringkasan: nextState,
      pensiun: nextState,
      kalender: nextState,
      catatan: nextState,
      aktivitas: nextState,
    });
  };

  useEffect(() => {
    const syncRekap = () => {
      setRekapState(loadRekapKoranState());
      setAllRekapStates(loadAllRekapKoranStates());
    };
    syncRekap();
    window.addEventListener(REKAP_KORAN_UPDATED_EVENT, syncRekap);
    window.addEventListener('storage', syncRekap);
    window.addEventListener('focus', syncRekap);
    return () => {
      window.removeEventListener(REKAP_KORAN_UPDATED_EVENT, syncRekap);
      window.removeEventListener('storage', syncRekap);
      window.removeEventListener('focus', syncRekap);
    };
  }, []);

  // --- Rekap Surat ---
  const suratRecap = useMemo(() => {
    const currentYear = todayIso.slice(0, 4);
    const currentMonth = todayIso.slice(0, 7);
    let masuk = 0;
    let keluar = 0;
    let bulanIniCount = 0;
    let tahunIniCount = 0;
    for (const s of suratList) {
      if (s.jenis === 'masuk') masuk += 1;
      else keluar += 1;
      if (s.tanggal.startsWith(currentMonth)) bulanIniCount += 1;
      if (s.tanggal.startsWith(currentYear)) tahunIniCount += 1;
    }
    const sorted = [...suratList].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    const latest = sorted[0] ?? null;
    const total = suratList.length;
    const masukShare = total > 0 ? Math.round((masuk / total) * 100) : 0;
    const keluarShare = total > 0 ? 100 - masukShare : 0;
    return {
      total,
      masuk,
      keluar,
      masukShare,
      keluarShare,
      bulanIniCount,
      tahunIniCount,
      currentYear,
      latest,
      recentList: sorted.slice(0, 3),
    };
  }, [suratList, todayIso]);

  // --- Rekap Daftar 1 ---
  const daftar1Recap = useMemo(() => {
    const reportedSchools = new Set<string>();
    const trackSchool = (name?: string) => {
      const normalized = (name ?? '').trim().toLowerCase();
      if (normalized) reportedSchools.add(normalized);
    };

    let totalSiswa = 0;
    let siswaL = 0;
    let siswaP = 0;
    let totalRombel = 0;
    for (const row of daftar1SiswaList) {
      trackSchool(row.namaSekolah);
      const sub = computeDaftar1SiswaSubtotals(row);
      totalSiswa += sub.kelasTotal;
      siswaL += sub.kelasJml.l;
      siswaP += sub.kelasJml.p;
      totalRombel += sub.rombelJml;
    }

    let totalGuru = 0;
    let guruAsn = 0;
    let guruNonAsn = 0;
    for (const row of daftar1GuruList) {
      trackSchool(row.namaSekolah);
      const sub = computeDaftar1GuruSubtotals(row);
      totalGuru += sub.totalGuru;
      guruAsn += sub.asnJml.l + sub.asnJml.p;
      guruNonAsn += sub.nonAsnJml.l + sub.nonAsnJml.p;
    }

    let totalTendik = 0;
    let tendikAsn = 0;
    let tendikNonAsn = 0;
    for (const row of daftar1List) {
      trackSchool(row.namaSekolah);
      const sub = computeDaftar1RowSubtotals(row);
      totalTendik += sub.totalTendik;
      tendikAsn += sub.asnJml.l + sub.asnJml.p;
      tendikNonAsn += sub.nonAsnJml.l + sub.nonAsnJml.p;
    }

    const siswaLShare = totalSiswa > 0 ? Math.round((siswaL / totalSiswa) * 100) : 0;
    const guruAsnShare = totalGuru > 0 ? Math.round((guruAsn / totalGuru) * 100) : 0;
    const tendikAsnShare = totalTendik > 0 ? Math.round((tendikAsn / totalTendik) * 100) : 0;
    const filledCategories =
      (daftar1SiswaList.length > 0 ? 1 : 0) +
      (daftar1GuruList.length > 0 ? 1 : 0) +
      (daftar1List.length > 0 ? 1 : 0);

    return {
      totalEntri: daftar1SiswaList.length + daftar1GuruList.length + daftar1List.length,
      siswaSekolah: daftar1SiswaList.length,
      totalSiswa,
      siswaL,
      siswaP,
      siswaLShare,
      totalRombel,
      guruSekolah: daftar1GuruList.length,
      totalGuru,
      guruAsn,
      guruNonAsn,
      guruAsnShare,
      tendikSekolah: daftar1List.length,
      totalTendik,
      tendikAsn,
      tendikNonAsn,
      tendikAsnShare,
      reportedSchoolsCount: reportedSchools.size,
      filledCategories,
    };
  }, [daftar1SiswaList, daftar1GuruList, daftar1List]);

  // --- Pengingat Pensiun ASN (Kepala Sekolah Depinitip, Pengawas, Guru & Tendik ASN) ---
  const asnRetirementSummary = useMemo(() => {
    const eligibleRecords = collectUnifiedAsnRecords(
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      todayIso
    ).filter((rec) => {
      if (rec.category !== 'Kepala Sekolah') return true;
      const st = (rec.statusJabatan ?? '').trim().toLowerCase();
      return st === 'depinitip' || st === 'definitif';
    });

    const lewat = eligibleRecords.filter((r) => r.calc.urgency === 'lewat');
    const segera = eligibleRecords.filter((r) => r.calc.urgency === 'segera');
    const menengah = eligibleRecords.filter((r) => r.calc.urgency === 'menengah');

    return {
      totalAsn: eligibleRecords.length,
      sudahBupCount: lewat.length,
      segeraCount: segera.length,
      menengahCount: menengah.length,
      urgentRecords: [...lewat, ...segera].slice(0, 6),
    };
  }, [profilSekolahList, profilGuruList, profilTendikList, todayIso]);

  // --- Rekap Keuangan (Tersinkron dengan Submenu Rekap Keseluruhan) ---
  const keuanganRecap = useMemo(() => {
    const isScoped = Boolean(assignedSchool);
    const summary = computeRekapKoranSummary(rekapState);
    const sdArrears = computeRekapArrearsSummary(rekapState.penerimaanSd, rekapState.tahun);
    const koranArrears = isScoped
      ? { arrearsRowCount: 0, totalTunggakan: 0 }
      : computeRekapArrearsSummary(rekapState.pembayaranKoran, rekapState.tahun);
    const effectivePembayaran = isScoped ? 0 : summary.totalPembayaranKoran;
    const effectiveSelisihSdKoran = isScoped
      ? summary.totalPenerimaanSd
      : summary.selisihKeseluruhan;
    const effectiveSaldoRincian = isScoped
      ? summary.subtotalPemasukan
      : summary.selisihRincian;
    const totalVolume = summary.totalPenerimaanSd + effectivePembayaran;
    const penerimaanShare =
      totalVolume > 0 ? (summary.totalPenerimaanSd / totalVolume) * 100 : 0;
    const pembayaranShare =
      totalVolume > 0 ? (effectivePembayaran / totalVolume) * 100 : 0;
    const penerimaanAngle =
      totalVolume > 0 ? (summary.totalPenerimaanSd / totalVolume) * Math.PI * 2 : 0;

    return {
      tahun: rekapState.tahun,
      totalPenerimaan: summary.totalPenerimaanSd,
      totalPembayaran: effectivePembayaran,
      selisihSdKoran: effectiveSelisihSdKoran,
      saldoRincianHarian: effectiveSaldoRincian,
      totalVolume,
      penerimaanShare,
      pembayaranShare,
      penerimaanAngle,
      sdCount: rekapState.penerimaanSd.length,
      koranCount: isScoped ? 0 : rekapState.pembayaranKoran.length,
      sdArrearsCount: sdArrears.arrearsRowCount,
      sdArrearsTotal: sdArrears.totalTunggakan,
      koranArrearsCount: koranArrears.arrearsRowCount,
      koranArrearsTotal: koranArrears.totalTunggakan,
    };
  }, [rekapState, assignedSchool]);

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

  // --- Seluruh Catatan Keuangan & Administrasi Tersinkron per Tanggal Input ---
  const allCalendarRecords = useMemo<CalendarAutoRecord[]>(() => {
    const records: CalendarAutoRecord[] = [];
    const seenIds = new Set<string>();
    const coveredFingerprints = new Set<string>();

    if (!isCloudSchoolOperator) {
    // 1. Rekap Pemasukan & Penerimaan SD (semua tahun buku)
    for (const state of allRekapStates) {
      for (const item of state.rincianPemasukan) {
        if (seenIds.has(`in-${item.id}`)) continue;
        seenIds.add(`in-${item.id}`);
        const { iso } = parseItemDateMeta(item.tanggal);
        if (!iso) continue;
        const matchedSd = findMatchingSdForText(
          item.category,
          item.keterangan,
          state.penerimaanSd
        );
        const dataType = matchedSd ? 'Penerimaan SD' : 'Rincian Pemasukan';
        const matchKey = (matchedSd?.namaSekolah || item.category).trim().toLowerCase();
        coveredFingerprints.add(`keuangan|${iso}|${matchKey}|${formatRupiah(item.pemasukan).toLowerCase()}`);
        records.push({
          id: `cal-in-${item.id}`,
          dateIso: iso,
          domain: 'keuangan',
          dataType,
          title: item.category,
          subtext: item.keterangan || undefined,
          badgeValue: `+${formatRupiah(item.pemasukan)}`,
          tone: 'emerald',
          onNavigate: () =>
            onOpenKeuangan(matchedSd ? 'rekap-penerimaan-sd' : 'rekap-keseluruhan'),
        });
      }

      // 2. Rekap Pengeluaran & Pembayaran Koran (semua tahun buku — khusus akses penuh dinas)
      if (!assignedSchool) {
        for (const item of state.rincianPengeluaran) {
          if (seenIds.has(`out-${item.id}`)) continue;
          seenIds.add(`out-${item.id}`);
          const { iso } = parseItemDateMeta(item.tanggal);
          if (!iso) continue;
          const matchedMedia = findMatchingMediaForCategory(
            item.category,
            state.pembayaranKoran
          );
          const dataType = matchedMedia ? 'Pembayaran Koran' : 'Rincian Pengeluaran';
          const matchKey = (matchedMedia?.namaMedia || item.category).trim().toLowerCase();
          coveredFingerprints.add(`keuangan|${iso}|${matchKey}|${formatRupiah(item.pengeluaran).toLowerCase()}`);
          records.push({
            id: `cal-out-${item.id}`,
            dateIso: iso,
            domain: 'keuangan',
            dataType,
            title: item.category,
            subtext: item.keterangan || undefined,
            badgeValue: `−${formatRupiah(item.pengeluaran)}`,
            tone: 'rose',
            onNavigate: () =>
              onOpenKeuangan(matchedMedia ? 'rekap-pembayaran-koran' : 'rekap-keseluruhan'),
          });
        }
      }
    }

    // 3. Transaksi Kas Manual
    for (const tx of transactions) {
      if (assignedSchool && tx.jenis === 'keluar') continue;
      if (!tx.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(tx.tanggal)) continue;
      coveredFingerprints.add(`keuangan|${tx.tanggal}|${tx.keterangan.toLowerCase()}`);
      records.push({
        id: `cal-tx-${tx.id}`,
        dateIso: tx.tanggal,
        domain: 'keuangan',
        dataType: tx.jenis === 'masuk' ? 'Transaksi Kas Masuk' : 'Transaksi Kas Keluar',
        title: tx.keterangan,
        badgeValue: `${tx.jenis === 'masuk' ? '+' : '−'}${formatRupiah(tx.nominal)}`,
        tone: tx.jenis === 'masuk' ? 'emerald' : 'rose',
        onNavigate: () => onOpenKeuangan('rekap-keseluruhan'),
      });
    }

    // 4. Administrasi Surat (Masuk & Keluar)
    for (const s of suratList) {
      if (!s.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(s.tanggal)) continue;
      coveredFingerprints.add(`surat|${s.tanggal}|${s.nomorSurat.toLowerCase()}`);
      records.push({
        id: `cal-surat-${s.id}`,
        dateIso: s.tanggal,
        domain: 'administrasi',
        dataType: s.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar',
        title: s.perihal,
        subtext: s.tujuanPengirim || undefined,
        badgeValue: s.nomorSurat,
        tone: 'amber',
        onNavigate: () => onOpenAdministrasi('surat'),
      });
    }

    } // end !isCloudSchoolOperator

    // 5. Administrasi Daftar 1 (Siswa, Guru, Tendik) sesuai tanggalInput
    for (const row of daftar1SiswaList) {
      if (!row.tanggalInput || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggalInput)) continue;
      const sub = computeDaftar1SiswaSubtotals(row);
      coveredFingerprints.add(`daftar-1|${row.tanggalInput}|${row.namaSekolah.toLowerCase()}`);
      records.push({
        id: `cal-d1s-${row.id}`,
        dateIso: row.tanggalInput,
        domain: 'administrasi',
        dataType: 'Daftar 1 Siswa',
        title: row.namaSekolah,
        subtext: `${row.bulan} ${row.tahun}`,
        badgeValue: `${sub.kelasTotal} siswa`,
        tone: 'violet',
        onNavigate: () => onOpenAdministrasi('daftar-1'),
      });
    }

    for (const row of daftar1GuruList) {
      if (!row.tanggalInput || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggalInput)) continue;
      const sub = computeDaftar1GuruSubtotals(row);
      coveredFingerprints.add(`daftar-1|${row.tanggalInput}|${row.namaSekolah.toLowerCase()}`);
      records.push({
        id: `cal-d1g-${row.id}`,
        dateIso: row.tanggalInput,
        domain: 'administrasi',
        dataType: 'Daftar 1 Guru',
        title: row.namaSekolah,
        subtext: `${row.bulan} ${row.tahun}`,
        badgeValue: `${sub.totalGuru} guru`,
        tone: 'violet',
        onNavigate: () => onOpenAdministrasi('daftar-1'),
      });
    }

    for (const row of daftar1List) {
      if (!row.tanggalInput || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggalInput)) continue;
      const sub = computeDaftar1RowSubtotals(row);
      coveredFingerprints.add(`daftar-1|${row.tanggalInput}|${row.namaSekolah.toLowerCase()}`);
      records.push({
        id: `cal-d1t-${row.id}`,
        dateIso: row.tanggalInput,
        domain: 'administrasi',
        dataType: 'Daftar 1 Tendik',
        title: row.namaSekolah,
        subtext: `${row.bulan} ${row.tahun}`,
        badgeValue: `${sub.totalTendik} tendik`,
        tone: 'violet',
        onNavigate: () => onOpenAdministrasi('daftar-1'),
      });
    }

    // 5b. Administrasi Rapat
    for (const r of rapatList) {
      if (!r.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal)) continue;
      coveredFingerprints.add(`rapat|${r.tanggal}|${r.judul.toLowerCase()}`);
      records.push({
        id: `cal-rapat-${r.id}`,
        dateIso: r.tanggal,
        domain: 'administrasi',
        dataType: 'Rapat',
        title: r.judul,
        subtext: r.tempat || (r.linkDrive ? 'Tautan Google Drive tersedia' : undefined),
        badgeValue: r.waktuMulai || (r.linkDrive ? 'Google Drive' : 'Rapat'),
        tone: 'amber',
        onNavigate: () => onOpenAdministrasi('rapat'),
      });
    }

    // 6. Log aktivitas Keuangan/Administrasi tambahan (misal edit master, salin bulan, impor massal)
    for (const log of activityLogs) {
      if (
        isCloudSchoolOperator &&
        log.module !== 'kepegawaian' &&
        log.module !== 'agenda' &&
        log.module !== 'daftar-1' &&
        log.module !== 'rapat'
      ) {
        continue;
      }
      if (
        log.module !== 'keuangan' &&
        log.module !== 'surat' &&
        log.module !== 'daftar-1' &&
        log.module !== 'rapat'
      ) {
        continue;
      }
      const { dataType, inputDate } = resolveActivityDisplayMeta(log);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(inputDate)) continue;
      const detailLower = log.detail.toLowerCase();
      let alreadyCovered = false;
      for (const fp of coveredFingerprints) {
        const [mod, dt, key, extra] = fp.split('|');
        if (
          mod === log.module &&
          dt === inputDate &&
          key &&
          detailLower.includes(key) &&
          (!extra || detailLower.includes(extra))
        ) {
          alreadyCovered = true;
          break;
        }
      }
      if (alreadyCovered) continue;

      const isKeuangan = log.module === 'keuangan';
      records.push({
        id: `cal-log-${log.id}`,
        dateIso: inputDate,
        domain: isKeuangan ? 'keuangan' : 'administrasi',
        dataType,
        title: log.action,
        subtext: log.detail,
        badgeValue: dataType,
        tone: isKeuangan ? 'emerald' : log.module === 'surat' ? 'amber' : 'violet',
        onNavigate: () => {
          if (log.module === 'surat') onOpenAdministrasi('surat');
          else if (log.module === 'daftar-1') onOpenAdministrasi('daftar-1');
          else if (log.module === 'rapat') onOpenAdministrasi('rapat');
          else if (dataType.toLowerCase().includes('penerimaan sd')) {
            onOpenKeuangan('rekap-penerimaan-sd');
          } else if (dataType.toLowerCase().includes('pembayaran koran')) {
            onOpenKeuangan('rekap-pembayaran-koran');
          } else {
            onOpenKeuangan('rekap-keseluruhan');
          }
        },
      });
    }

    return records;
  }, [
    isCloudSchoolOperator,
    assignedSchool,
    allRekapStates,
    transactions,
    suratList,
    rapatList,
    daftar1SiswaList,
    daftar1GuruList,
    daftar1List,
    activityLogs,
    onOpenKeuangan,
    onOpenAdministrasi,
  ]);

  const dateMarkers = useMemo(() => {
    const agendaDates = new Set<string>();
    const openAgendaDates = new Set<string>();
    for (const item of agendaList) {
      agendaDates.add(item.tanggal);
      if (!item.selesai) openAgendaDates.add(item.tanggal);
    }

    const recordDates = new Set<string>();
    for (const rec of allCalendarRecords) {
      recordDates.add(rec.dateIso);
    }

    return { agendaDates, openAgendaDates, recordDates };
  }, [agendaList, allCalendarRecords]);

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
    return allCalendarRecords.filter((rec) => rec.dateIso === selectedDate);
  }, [allCalendarRecords, selectedDate]);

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

  // --- Catatan Manual ---
  const sortedFilteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    const list = q
      ? dashboardNotes.filter((n) => `${n.judul} ${n.isi}`.toLowerCase().includes(q))
      : dashboardNotes;
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [dashboardNotes, noteSearch]);

  const resetNoteForm = () => {
    setShowNoteForm(false);
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNotePinned(false);
  };

  const handleOpenNewNote = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNotePinned(false);
    setShowNoteForm(true);
    window.setTimeout(() => noteTextareaRef.current?.focus(), 40);
  };

  const handleEditNote = (item: DashboardNoteItem) => {
    setEditingNoteId(item.id);
    setNoteTitle(item.judul);
    setNoteContent(item.isi);
    setNotePinned(item.pinned);
    setShowNoteForm(true);
    window.setTimeout(() => noteTextareaRef.current?.focus(), 40);
  };

  const handleSubmitNote = (event: FormEvent) => {
    event.preventDefault();
    if (!noteContent.trim()) {
      onNotify('Isi catatan tidak boleh kosong.', 'error');
      return;
    }
    onSaveNote(
      {
        judul: noteTitle,
        isi: noteContent,
        pinned: notePinned,
      },
      editingNoteId ?? undefined
    );
    resetNoteForm();
  };

  // --- Riwayat Aktivitas (Seluruh catatan Keuangan & Administrasi per tipe data) ---
  const effectiveActivities = useMemo<ActivityLogItem[]>(() => {
    const logKeys = activityLogs.map((log) => {
      const meta = resolveActivityDisplayMeta(log);
      return {
        module: log.module,
        inputDate: meta.inputDate,
        detailLower: log.detail.toLowerCase(),
        actionLower: log.action.toLowerCase(),
      };
    });

    const isAlreadyLogged = (
      module: ActivityModule,
      inputDate: string,
      matchToken: string,
      extraToken?: string
    ): boolean => {
      const token = matchToken.trim().toLowerCase();
      const extra = extraToken?.trim().toLowerCase() ?? '';
      if (!token) return false;
      return logKeys.some(
        (k) =>
          k.module === module &&
          k.inputDate === inputDate &&
          (k.detailLower.includes(token) || k.actionLower.includes(token)) &&
          (!extra || k.detailLower.includes(extra))
      );
    };

    const visibleActivitySource = isCloudSchoolOperator
      ? activityLogs.filter((l) => l.module === 'kepegawaian' || l.module === 'agenda')
      : activityLogs;

    const merged: ActivityLogItem[] = visibleActivitySource.map((log) => {
      const meta = resolveActivityDisplayMeta(log);
      return {
        ...log,
        dataType: meta.dataType,
        inputDate: meta.inputDate,
      };
    });

    const seenDerivedIds = new Set<string>();

    if (!isCloudSchoolOperator) {
    // 1. Rekap Pemasukan & Penerimaan SD (semua tahun buku)
    for (const state of allRekapStates) {
      for (const item of state.rincianPemasukan) {
        if (seenDerivedIds.has(`in-${item.id}`)) continue;
        seenDerivedIds.add(`in-${item.id}`);
        const { iso } = parseItemDateMeta(item.tanggal);
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
        const inputDate = iso;
        const matchedSd = findMatchingSdForText(
          item.category,
          item.keterangan,
          state.penerimaanSd
        );
        const nominalStr = formatRupiah(item.pemasukan);
        if (
          isAlreadyLogged(
            'keuangan',
            inputDate,
            matchedSd?.namaSekolah || item.category,
            nominalStr
          )
        ) {
          continue;
        }
        const dataType = matchedSd ? 'Penerimaan SD' : 'Rincian Pemasukan';
        merged.push({
          id: `derived-in-${item.id}`,
          timestamp: `${inputDate}T08:00:00.000Z`,
          module: 'keuangan',
          dataType,
          inputDate,
          action: matchedSd ? 'Catat Penerimaan SD' : 'Catat Rincian Pemasukan',
          detail: `${item.category}${item.keterangan ? ` · ${item.keterangan}` : ''} · ${nominalStr}`,
        });
      }

      // 2. Rekap Pengeluaran & Pembayaran Koran (semua tahun buku — khusus akses penuh dinas)
      if (!assignedSchool) {
        for (const item of state.rincianPengeluaran) {
          if (seenDerivedIds.has(`out-${item.id}`)) continue;
          seenDerivedIds.add(`out-${item.id}`);
          const { iso } = parseItemDateMeta(item.tanggal);
          if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) continue;
          const inputDate = iso;
          const matchedMedia = findMatchingMediaForCategory(
            item.category,
            state.pembayaranKoran
          );
          const nominalStr = formatRupiah(item.pengeluaran);
          if (
            isAlreadyLogged(
              'keuangan',
              inputDate,
              matchedMedia?.namaMedia || item.category,
              nominalStr
            )
          ) {
            continue;
          }
          const dataType = matchedMedia ? 'Pembayaran Koran' : 'Rincian Pengeluaran';
          merged.push({
            id: `derived-out-${item.id}`,
            timestamp: `${inputDate}T08:00:00.000Z`,
            module: 'keuangan',
            dataType,
            inputDate,
            action: matchedMedia ? 'Catat Pembayaran Koran' : 'Catat Rincian Pengeluaran',
            detail: `${item.category}${item.keterangan ? ` · ${item.keterangan}` : ''} · ${nominalStr}`,
          });
        }
      }
    }

    // 3. Transaksi Kas Manual
    for (const tx of transactions) {
      if (assignedSchool && tx.jenis === 'keluar') continue;
      if (!tx.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(tx.tanggal)) continue;
      const inputDate = tx.tanggal;
      const nominalStr = formatRupiah(tx.nominal);
      if (isAlreadyLogged('keuangan', inputDate, tx.keterangan, nominalStr)) continue;
      merged.push({
        id: `derived-tx-${tx.id}`,
        timestamp: `${inputDate}T08:00:00.000Z`,
        module: 'keuangan',
        dataType: tx.jenis === 'masuk' ? 'Transaksi Kas Masuk' : 'Transaksi Kas Keluar',
        inputDate,
        action: tx.jenis === 'masuk' ? 'Catat Kas Masuk' : 'Catat Kas Keluar',
        detail: `${tx.keterangan} · ${nominalStr}`,
      });
    }

    // 4. Administrasi Surat
    for (const s of suratList) {
      if (!s.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(s.tanggal)) continue;
      const inputDate = s.tanggal;
      if (isAlreadyLogged('surat', inputDate, s.nomorSurat)) continue;
      merged.push({
        id: `derived-surat-${s.id}`,
        timestamp: `${inputDate}T08:00:00.000Z`,
        module: 'surat',
        dataType: s.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar',
        inputDate,
        action: s.jenis === 'masuk' ? 'Arsip Surat Masuk' : 'Arsip Surat Keluar',
        detail: `${s.nomorSurat} — ${s.perihal}${s.tujuanPengirim ? ` (${s.tujuanPengirim})` : ''}`,
      });
    }

    } // end !isCloudSchoolOperator

    // 5. Administrasi Daftar 1 (Siswa, Guru, Tendik)
    for (const row of daftar1SiswaList) {
      if (!row.tanggalInput || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggalInput)) continue;
      const inputDate = row.tanggalInput;
      if (isAlreadyLogged('daftar-1', inputDate, row.namaSekolah, 'siswa')) continue;
      const sub = computeDaftar1SiswaSubtotals(row);
      const periodeLabel = [row.bulan, row.tahun].filter(Boolean).join(' ');
      merged.push({
        id: `derived-d1s-${row.id}`,
        timestamp: `${inputDate}T08:00:00.000Z`,
        module: 'daftar-1',
        dataType: 'Daftar 1 Siswa',
        inputDate,
        action: 'Data Daftar 1 Siswa',
        detail: `${row.namaSekolah}${periodeLabel ? ` · ${periodeLabel}` : ''} · ${sub.kelasTotal} siswa (${sub.rombelJml} rombel)`,
      });
    }

    for (const row of daftar1GuruList) {
      if (!row.tanggalInput || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggalInput)) continue;
      const inputDate = row.tanggalInput;
      if (isAlreadyLogged('daftar-1', inputDate, row.namaSekolah, 'guru')) continue;
      const sub = computeDaftar1GuruSubtotals(row);
      const periodeLabel = [row.bulan, row.tahun].filter(Boolean).join(' ');
      merged.push({
        id: `derived-d1g-${row.id}`,
        timestamp: `${inputDate}T08:00:00.000Z`,
        module: 'daftar-1',
        dataType: 'Daftar 1 Guru',
        inputDate,
        action: 'Data Daftar 1 Guru',
        detail: `${row.namaSekolah}${periodeLabel ? ` · ${periodeLabel}` : ''} · ${sub.totalGuru} guru`,
      });
    }

    for (const row of daftar1List) {
      if (!row.tanggalInput || !/^\d{4}-\d{2}-\d{2}$/.test(row.tanggalInput)) continue;
      const inputDate = row.tanggalInput;
      if (isAlreadyLogged('daftar-1', inputDate, row.namaSekolah, 'tendik')) continue;
      const sub = computeDaftar1RowSubtotals(row);
      const periodeLabel = [row.bulan, row.tahun].filter(Boolean).join(' ');
      merged.push({
        id: `derived-d1t-${row.id}`,
        timestamp: `${inputDate}T08:00:00.000Z`,
        module: 'daftar-1',
        dataType: 'Daftar 1 Tendik',
        inputDate,
        action: 'Data Daftar 1 Tendik',
        detail: `${row.namaSekolah}${periodeLabel ? ` · ${periodeLabel}` : ''} · ${sub.totalTendik} tendik`,
      });
    }

    // 5b. Administrasi Rapat
    for (const r of rapatList) {
      if (!r.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(r.tanggal)) continue;
      if (isAlreadyLogged('rapat', r.tanggal, r.judul)) continue;
      merged.push({
        id: `derived-rapat-${r.id}`,
        timestamp: `${r.tanggal}T08:00:00.000Z`,
        module: 'rapat',
        dataType: 'Data Rapat',
        inputDate: r.tanggal,
        action: 'Catatan Rapat',
        detail: `${r.judul}${r.tempat ? ` · ${r.tempat}` : ''}`,
      });
    }

    // 6. Agenda Kerja
    for (const ag of agendaList) {
      const createdDate = ag.createdAt?.slice(0, 10) ?? '';
      const inputDate =
        ag.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(ag.tanggal)
          ? ag.tanggal
          : /^\d{4}-\d{2}-\d{2}$/.test(createdDate)
            ? createdDate
            : '';
      if (!inputDate) continue;
      if (isAlreadyLogged('agenda', inputDate, ag.judul)) continue;
      merged.push({
        id: `derived-ag-${ag.id}`,
        timestamp: ag.createdAt || `${inputDate}T08:00:00.000Z`,
        module: 'agenda',
        dataType: `Agenda ${ag.kategori}`,
        inputDate,
        action: ag.selesai ? 'Agenda Selesai' : 'Agenda Terjadwal',
        detail: ag.judul,
      });
    }

    return merged.sort((a, b) => {
      const dateA = a.inputDate || a.timestamp.slice(0, 10);
      const dateB = b.inputDate || b.timestamp.slice(0, 10);
      return dateB.localeCompare(dateA) || b.timestamp.localeCompare(a.timestamp);
    });
  }, [
    isCloudSchoolOperator,
    assignedSchool,
    activityLogs,
    allRekapStates,
    transactions,
    suratList,
    rapatList,
    daftar1SiswaList,
    daftar1GuruList,
    daftar1List,
    agendaList,
  ]);

  const filteredActivities = useMemo(() => {
    if (activityFilter === 'semua') {
      return effectiveActivities;
    }
    if (activityFilter === 'administrasi') {
      return effectiveActivities.filter(
        (item) =>
          item.module === 'surat' ||
          item.module === 'daftar-1' ||
          item.module === 'rapat'
      );
    }
    return effectiveActivities.filter((item) => item.module === activityFilter);
  }, [effectiveActivities, activityFilter]);

  const renderActivityIcon = (module: ActivityModule) => {
    switch (module) {
      case 'keuangan':
        return <Wallet className="w-3.5 h-3.5 text-[#4BE3F2]" aria-hidden="true" />;
      case 'surat':
        return <Mail className="w-3.5 h-3.5 text-[#F6CFA5]" aria-hidden="true" />;
      case 'daftar-1':
        return <ListChecks className="w-3.5 h-3.5 text-[#F2B880]" aria-hidden="true" />;
      case 'rapat':
        return <Users className="w-3.5 h-3.5 text-[#4BE3F2]" aria-hidden="true" />;
      case 'kepegawaian':
        return <IdCard className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />;
      case 'agenda':
        return <CalendarIcon className="w-3.5 h-3.5 text-[#F2B880]" aria-hidden="true" />;
      default:
        return <ClipboardList className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Dashboard */}
      <header className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">
            {isCloudSchoolOperator
              ? `Portal Data ${assignedSchool || 'Sekolah'}`
              : 'Ringkasan Kerja'}
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {isCloudSchoolOperator
              ? 'Kelola data Profil Sekolah, Guru, Tendik, dan Laporan Daftar 1 sekolah Anda dengan persetujuan Admin Utama.'
              : 'Pantau administrasi, kepegawaian, dan keuangan dalam satu tampilan.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleAllSections}
          className="h-8 px-3 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 active:scale-[0.96] transition-transform shrink-0 no-print"
          title={allSectionsCollapsed ? 'Tampilkan seluruh bagian Dashboard' : 'Ringkas seluruh bagian Dashboard'}
        >
          {allSectionsCollapsed ? (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Bentangkan Semua</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>Ringkas Semua</span>
            </>
          )}
        </button>
      </header>

      {(isCloudAdmin || isCloudSchoolOperator) && pendingApprovalCount > 0 && onOpenKepegawaian && (
        <div className="rounded-2xl border border-[#0A7B8A]/40 dark:border-[#4BE3F2]/50 bg-[#0A7B8A]/10 dark:bg-[#143640]/85 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs no-print">
          <div className="flex items-center gap-2 text-[#063E47] dark:text-[#8AF4FF] font-medium">
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isCloudAdmin
                ? `Ada ${pendingApprovalCount} pengajuan perubahan data dari sekolah yang menunggu persetujuan Anda.`
                : `Anda memiliki ${pendingApprovalCount} pengajuan perubahan data yang sedang menunggu konfirmasi Admin Utama.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenKepegawaian('persetujuan-data')}
            className="min-h-[34px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold shrink-0 self-start sm:self-center inline-flex items-center gap-1.5"
          >
            <span>{isCloudAdmin ? 'Tinjau Persetujuan' : 'Lihat Status Pengajuan'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {isCloudSchoolOperator &&
        profilSekolahList.length === 0 &&
        profilGuruList.length === 0 &&
        profilTendikList.length === 0 &&
        daftar1Recap.totalEntri === 0 && (
          <section className="glass-panel rounded-2xl p-3.5 sm:p-6 border border-[#0A7B8A]/30 dark:border-[#4BE3F2]/45 bg-gradient-to-br from-[#0A7B8A]/10 dark:from-[#143640]/55 via-transparent to-sky-500/5 no-print">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#075A66] dark:text-[#4BE3F2]">
                  Selamat Datang di Portal Sekolah
                </p>
                <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                  Mulai Lengkapi Data {assignedSchool || 'Sekolah Anda'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Belum ada data kepegawaian maupun laporan Daftar 1 yang tercatat untuk sekolah ini.
                  Silakan lengkapi Profil Sekolah, Data Guru, Data Tendik, atau Laporan Daftar 1 — setiap pengisian akan diteruskan ke Admin Utama untuk disetujui.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenKepegawaian?.('profil-sekolah')}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-2 glass-btn-primary rounded-xl text-xs font-semibold"
                >
                  <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Isi Profil Sekolah</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenKepegawaian?.('profil-guru')}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 glass-btn-secondary text-slate-900 dark:text-white rounded-xl text-xs font-semibold"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Input Guru</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenKepegawaian?.('profil-tendik')}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 glass-btn-secondary text-slate-900 dark:text-white rounded-xl text-xs font-semibold"
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Input Tendik</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdministrasi('daftar-1')}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-2 glass-btn-secondary text-slate-900 dark:text-white rounded-xl text-xs font-semibold"
                >
                  <ListChecks className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                  <span>Isi Daftar 1</span>
                </button>
              </div>
            </div>
          </section>
        )}

      {/* Bagian 1: Rekap Data Utama */}
      <section aria-label="Rekap Data Utama" className="space-y-3">
        {collapsedSections.ringkasan ? (
          <div className="glass-panel rounded-2xl px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                {isCloudSchoolOperator ? 'Rekap Data Sekolah' : 'Rekap Data Utama'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {isCloudSchoolOperator
                  ? `Profil Sekolah ${profilSekolahList.length} · Guru ${profilGuruList.length} · Tendik ${profilTendikList.length}`
                  : `Surat ${suratRecap.total} · Siswa ${daftar1Recap.totalSiswa} · Penerimaan ${formatRupiah(keuanganRecap.totalPenerimaan)}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => toggleSection('ringkasan')}
              aria-expanded={false}
              className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
            >
              <span>Tampilkan</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isCloudSchoolOperator ? 'Rekap Data Kepegawaian Sekolah' : 'Rekap Data Utama'}
              </span>
              <button
                type="button"
                onClick={() => toggleSection('ringkasan')}
                aria-expanded={true}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1 no-print"
              >
                <span>Ringkas</span>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {isCloudSchoolOperator ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-5">
                <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Kepegawaian · Profil Sekolah
                        </p>
                        <p className="font-display font-bold text-lg text-black dark:text-white mt-1">
                          {profilSekolahList[0]?.namaSekolah || assignedSchool || 'Sekolah'}
                        </p>
                      </div>
                      <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {profilSekolahList[0]
                        ? `NPSN: ${profilSekolahList[0].npsn || '—'} · Kepsek: ${profilSekolahList[0].namaKepalaSekolah || 'Belum diisi'}`
                        : 'Profil sekolah belum tersedia. Ajukan pengisian profil sekolah melalui menu Kepegawaian.'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenKepegawaian?.('profil-sekolah')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline"
                    >
                      <span>Kelola Profil Sekolah</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>

                <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
                  <div className="space-y-2.5 sm:space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Kepegawaian · Profil Guru
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-mono font-bold text-xl sm:text-3xl text-black dark:text-white tabular-nums">
                            {profilGuruList.length}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">guru terdata</span>
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                        <GraduationCap className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {profilGuruList.filter((g) => g.status === 'ASN').length} ASN ·{' '}
                      {profilGuruList.filter((g) => g.status !== 'ASN').length} Non ASN
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenKepegawaian?.('profil-guru')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline"
                    >
                      <span>Kelola Data Guru</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>

                <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
                  <div className="space-y-2.5 sm:space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Kepegawaian · Tendik &amp; Persetujuan
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-mono font-bold text-xl sm:text-3xl text-black dark:text-white tabular-nums">
                            {profilTendikList.length}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">tendik terdata</span>
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {pendingApprovalCount > 0
                        ? `${pendingApprovalCount} pengajuan sedang menunggu konfirmasi Admin.`
                        : 'Seluruh perubahan data sudah tersinkron dengan Admin.'}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenKepegawaian?.('persetujuan-data')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2]"
                    >
                      <span>Status Pengajuan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenKepegawaian?.('profil-tendik')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline"
                    >
                      <span>Kelola Data Tendik</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>

                <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
                  <div className="space-y-2.5 sm:space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Administrasi · Daftar 1 Sekolah
                        </p>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-mono font-bold text-xl sm:text-3xl text-black dark:text-white tabular-nums">
                            {daftar1Recap.totalSiswa}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-300">
                            siswa · {daftar1Recap.totalRombel} rombel
                          </span>
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                        <ListChecks className="w-4 h-4 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Laporan bulanan: {daftar1Recap.siswaSekolah} Siswa · {daftar1Recap.guruSekolah} Guru · {daftar1Recap.tendikSekolah} Tendik
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenAdministrasi('daftar-1')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline"
                    >
                      <span>Kelola Daftar 1</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
        {/* Rekap Surat */}
        <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Administrasi · Surat
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono font-bold text-xl sm:text-3xl text-black dark:text-white tabular-nums">
                    {suratRecap.total.toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    arsip surat
                  </span>
                </div>
              </div>
              <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              </span>
            </div>

            {/* Proporsi Surat Masuk & Keluar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Komposisi Surat
                </span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {suratRecap.masukShare}% Masuk · {suratRecap.keluarShare}% Keluar
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-[#1E2A35] border-2 border-[#111418] dark:border-[#5C758C] overflow-hidden flex shadow-[1px_2px_0_#111418] dark:shadow-[1px_2px_0_#040608]">
                {suratRecap.total > 0 && (
                  <>
                    <div
                      className="h-full bg-[#0A7B8A] dark:bg-[#4BE3F2] transition-all duration-300"
                      style={{ width: `${suratRecap.masukShare}%` }}
                      title={`Surat Masuk: ${suratRecap.masuk} (${suratRecap.masukShare}%)`}
                    />
                    <div
                      className="h-full bg-[#F2B880] transition-all duration-300"
                      style={{ width: `${suratRecap.keluarShare}%` }}
                      title={`Surat Keluar: ${suratRecap.keluar} (${suratRecap.keluarShare}%)`}
                    />
                  </>
                )}
              </div>
            </div>

            {/* 4 Ringkasan Statistik */}
            <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] grid grid-cols-2 gap-2 text-xs">
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  <span className="w-2 h-2 rounded-full bg-[#0A7B8A] dark:bg-[#4BE3F2] shrink-0" aria-hidden="true" />
                  <span>Surat Masuk</span>
                </span>
                <p className="font-mono font-bold text-sm text-[#075A66] dark:text-[#4BE3F2] tabular-nums mt-0.5">
                  {suratRecap.masuk.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  <span className="w-2 h-2 rounded-full bg-[#F2B880] shrink-0" aria-hidden="true" />
                  <span>Surat Keluar</span>
                </span>
                <p className="font-mono font-bold text-sm text-amber-700 dark:text-[#F6CFA5] tabular-nums mt-0.5">
                  {suratRecap.keluar.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  Bulan Ini
                </span>
                <p className="font-mono font-bold text-sm text-black dark:text-white tabular-nums mt-0.5">
                  {suratRecap.bulanIniCount.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  Tahun {suratRecap.currentYear}
                </span>
                <p className="font-mono font-bold text-sm text-black dark:text-white tabular-nums mt-0.5">
                  {suratRecap.tahunIniCount.toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            {/* Daftar Arsip Surat Terbaru */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Surat Terbaru
              </p>
              {suratRecap.recentList.length > 0 ? (
                <div className="space-y-1.5">
                  {suratRecap.recentList.map((item) => {
                    const isMasuk = item.jenis === 'masuk';
                    return (
                      <div
                        key={item.id}
                        className="glass-inset rounded-xl px-2.5 py-2 flex items-center gap-2 min-w-0"
                      >
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                            isMasuk
                              ? 'bg-[#0A7B8A]/12 text-[#075A66] dark:bg-[#4BE3F2]/15 dark:text-[#4BE3F2]'
                              : 'bg-amber-500/15 text-amber-700 dark:text-[#F6CFA5]'
                          }`}
                        >
                          {isMasuk ? (
                            <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {item.perihal || '(Tanpa perihal)'}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {item.nomorSurat} · {formatTanggalIndo(item.tanggal)}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                            isMasuk
                              ? 'bg-[#0A7B8A]/12 text-[#075A66] dark:bg-[#4BE3F2]/15 dark:text-[#4BE3F2]'
                              : 'bg-amber-500/15 text-amber-800 dark:text-[#F6CFA5]'
                          }`}
                        >
                          {isMasuk ? 'Masuk' : 'Keluar'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="glass-inset rounded-xl p-3 flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                  <Mail className="w-4 h-4 shrink-0 text-[#0A7B8A]/70 dark:text-[#4BE3F2]/70" aria-hidden="true" />
                  <span className="leading-snug">
                    Belum ada surat masuk atau keluar tercatat.
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {suratRecap.latest ? formatTanggalIndo(suratRecap.latest.tanggal) : 'Siap dicatat'}
            </span>
            <button
              type="button"
              onClick={() => onOpenAdministrasi('surat')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline shrink-0"
            >
              <span>Kelola Surat</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Rekap Daftar 1 */}
        <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Administrasi · Daftar 1
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono font-bold text-xl sm:text-3xl text-black dark:text-white tabular-nums">
                    {daftar1Recap.totalSiswa.toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    siswa aktif
                  </span>
                </div>
              </div>
              <span className="w-9 h-9 rounded-xl glass-inset flex items-center justify-center shrink-0">
                <ListChecks className="w-4 h-4 text-violet-600 dark:text-[#F2B880]" aria-hidden="true" />
              </span>
            </div>

            {/* Distribusi Visual Siswa, Guru, & Tendik */}
            <div className="space-y-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Siswa (L / P)
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {daftar1Recap.siswaL.toLocaleString('id-ID')} L · {daftar1Recap.siswaP.toLocaleString('id-ID')} P
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#1E2A35] border border-[#111418] dark:border-[#5C758C] overflow-hidden flex">
                  {daftar1Recap.totalSiswa > 0 && (
                    <>
                      <div
                        className="h-full bg-[#0A7B8A] dark:bg-[#4BE3F2]"
                        style={{ width: `${daftar1Recap.siswaLShare}%` }}
                      />
                      <div
                        className="h-full bg-[#F2B880]"
                        style={{ width: `${100 - daftar1Recap.siswaLShare}%` }}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Guru (ASN / Non)
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {daftar1Recap.guruAsn.toLocaleString('id-ID')} ASN · {daftar1Recap.guruNonAsn.toLocaleString('id-ID')} Non
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#1E2A35] border border-[#111418] dark:border-[#5C758C] overflow-hidden flex">
                  {daftar1Recap.totalGuru > 0 && (
                    <>
                      <div
                        className="h-full bg-emerald-500 dark:bg-emerald-400"
                        style={{ width: `${daftar1Recap.guruAsnShare}%` }}
                      />
                      <div
                        className="h-full bg-slate-400 dark:bg-slate-500"
                        style={{ width: `${100 - daftar1Recap.guruAsnShare}%` }}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Tendik (ASN / Non)
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                    {daftar1Recap.tendikAsn.toLocaleString('id-ID')} ASN · {daftar1Recap.tendikNonAsn.toLocaleString('id-ID')} Non
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#1E2A35] border border-[#111418] dark:border-[#5C758C] overflow-hidden flex">
                  {daftar1Recap.totalTendik > 0 && (
                    <>
                      <div
                        className="h-full bg-violet-500 dark:bg-violet-400"
                        style={{ width: `${daftar1Recap.tendikAsnShare}%` }}
                      />
                      <div
                        className="h-full bg-slate-400 dark:bg-slate-500"
                        style={{ width: `${100 - daftar1Recap.tendikAsnShare}%` }}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* 4 Ringkasan Statistik */}
            <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] grid grid-cols-2 gap-2 text-xs">
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  Total Rombel
                </span>
                <p className="font-mono font-bold text-sm text-black dark:text-white tabular-nums mt-0.5">
                  {daftar1Recap.totalRombel.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  Guru / Pendidik
                </span>
                <p className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                  {daftar1Recap.totalGuru.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  Non Guru / Tendik
                </span>
                <p className="font-mono font-bold text-sm text-violet-700 dark:text-violet-300 tabular-nums mt-0.5">
                  {daftar1Recap.totalTendik.toLocaleString('id-ID')}
                </p>
              </div>
              <div className="glass-inset rounded-xl p-2.5 min-w-0">
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  {assignedSchool ? 'Kelengkapan' : 'Sekolah Terdata'}
                </span>
                <p className="font-mono font-bold text-sm text-[#075A66] dark:text-[#4BE3F2] tabular-nums mt-0.5">
                  {assignedSchool
                    ? `${daftar1Recap.filledCategories}/3`
                    : `${daftar1Recap.reportedSchoolsCount}/${schools.length}`}
                </p>
              </div>
            </div>

            {/* Ringkasan Cakupan Entri */}
            <div className="glass-inset rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                {assignedSchool
                  ? 'Laporan Daftar 1 Sekolah'
                  : `Entri Laporan (${daftar1Recap.totalEntri} baris)`}
              </span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                {daftar1Recap.siswaSekolah}S · {daftar1Recap.guruSekolah}G · {daftar1Recap.tendikSekolah}T
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {assignedSchool
                ? `${daftar1Recap.totalRombel} rombel · ${assignedSchool}`
                : `${daftar1Recap.totalRombel} rombel · ${schools.length} binaan`}
            </span>
            <button
              type="button"
              onClick={() => onOpenAdministrasi('daftar-1')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline shrink-0"
            >
              <span>Buka Daftar 1</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Rekap Keuangan (Tersinkron dengan Rekap Keseluruhan + Pie Chart) */}
        <article className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Keuangan · Rekap Keseluruhan
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                  {assignedSchool
                    ? `Tahun ${keuanganRecap.tahun} · ${assignedSchool}`
                    : `Tahun ${keuanganRecap.tahun} · ${keuanganRecap.sdCount} SD · ${keuanganRecap.koranCount || mediaList.length} media`}
                </p>
              </div>
              <span className="w-8 h-8 rounded-xl glass-inset flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4 text-[#F2B880] dark:text-[#F6CFA5]" aria-hidden="true" />
              </span>
            </div>

            {/* Pie Chart + Legenda */}
            <div className="flex items-center gap-3 sm:gap-3.5 pt-1">
              <div className="relative w-22 h-22 sm:w-26 sm:h-26 shrink-0 flex items-center justify-center">
                <svg
                  viewBox="0 0 100 100"
                  className="w-22 h-22 sm:w-26 sm:h-26 overflow-visible"
                  role="img"
                  aria-label={`Pie chart perbandingan Total Penerimaan ${keuanganRecap.penerimaanShare.toFixed(1)}% dan Total Pembayaran ${keuanganRecap.pembayaranShare.toFixed(1)}%`}
                >
                  {/* Bayangan 3D padat bergaya neo-brutalist di dasar diagram */}
                  <ellipse
                    cx="51.5"
                    cy="57"
                    rx="43"
                    ry="33"
                    className="fill-[#111418] dark:fill-[#040608]"
                  />

                  {keuanganRecap.totalVolume <= 0 ? (
                    <g>
                      <path
                        d={
                          buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, 0, Math.PI) ?? ''
                        }
                        className="fill-slate-300 dark:fill-[#1F2B37] stroke-[#111418] dark:stroke-[#5C758C] stroke-[2]"
                        strokeLinejoin="round"
                      />
                      <ellipse
                        cx="50"
                        cy="42"
                        rx="43"
                        ry="33"
                        className="fill-slate-200 dark:fill-[#2D3B48] stroke-[#111418] dark:stroke-[#5C758C] stroke-[2]"
                      />
                      <path
                        d="M 15 34 A 38 28 0 0 1 68 15"
                        className="fill-none stroke-white/60 dark:stroke-white/15 stroke-[2]"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : keuanganRecap.totalPembayaran <= 0 ? (
                    <g
                      className="cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{
                        transform:
                          hoveredPieSlice === 'penerimaan'
                            ? 'translateY(-3.5px) scale(1.03)'
                            : 'translateY(0) scale(1)',
                        transformOrigin: '50px 45px',
                      }}
                      onMouseEnter={() => setHoveredPieSlice('penerimaan')}
                      onMouseLeave={() => setHoveredPieSlice(null)}
                    >
                      <title>{`Total Penerimaan: ${formatRupiah(keuanganRecap.totalPenerimaan)} (100%)`}</title>
                      <path
                        d={
                          buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, 0, Math.PI) ?? ''
                        }
                        className="fill-emerald-800 dark:fill-emerald-600 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                        strokeLinejoin="round"
                      />
                      <ellipse
                        cx="50"
                        cy="42"
                        rx="43"
                        ry="33"
                        className="fill-emerald-500 dark:fill-emerald-400 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                      />
                      <path
                        d="M 15 34 A 38 28 0 0 1 68 15"
                        className="fill-none stroke-white/45 dark:stroke-white/35 stroke-[2] pointer-events-none"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : keuanganRecap.totalPenerimaan <= 0 ? (
                    <g
                      className="cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{
                        transform:
                          hoveredPieSlice === 'pembayaran'
                            ? 'translateY(-3.5px) scale(1.03)'
                            : 'translateY(0) scale(1)',
                        transformOrigin: '50px 45px',
                      }}
                      onMouseEnter={() => setHoveredPieSlice('pembayaran')}
                      onMouseLeave={() => setHoveredPieSlice(null)}
                    >
                      <title>{`Total Pembayaran: ${formatRupiah(keuanganRecap.totalPembayaran)} (100%)`}</title>
                      <path
                        d={
                          buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, 0, Math.PI) ?? ''
                        }
                        className="fill-rose-800 dark:fill-rose-600 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                        strokeLinejoin="round"
                      />
                      <ellipse
                        cx="50"
                        cy="42"
                        rx="43"
                        ry="33"
                        className="fill-rose-500 dark:fill-rose-400 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                      />
                      <path
                        d="M 15 34 A 38 28 0 0 1 68 15"
                        className="fill-none stroke-white/45 dark:stroke-white/35 stroke-[2] pointer-events-none"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : (
                    <>
                      {/* Potongan 3D Penerimaan */}
                      {(() => {
                        const startA = -Math.PI / 2;
                        const endA = -Math.PI / 2 + keuanganRecap.penerimaanAngle;
                        const skirtD = buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, startA, endA);
                        const isHovered = hoveredPieSlice === 'penerimaan';
                        return (
                          <g
                            className="cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                            style={{
                              transform: isHovered
                                ? 'translateY(-3.5px) scale(1.03)'
                                : 'translateY(0) scale(1)',
                              transformOrigin: '50px 45px',
                              opacity: hoveredPieSlice === 'pembayaran' ? 0.78 : 1,
                            }}
                            onMouseEnter={() => setHoveredPieSlice('penerimaan')}
                            onMouseLeave={() => setHoveredPieSlice(null)}
                          >
                            <title>{`Total Penerimaan: ${formatRupiah(keuanganRecap.totalPenerimaan)} (${keuanganRecap.penerimaanShare.toFixed(1)}%)`}</title>
                            {skirtD && (
                              <path
                                d={skirtD}
                                className="fill-emerald-800 dark:fill-emerald-600 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                                strokeLinejoin="round"
                              />
                            )}
                            <path
                              d={buildPieSlice3DTopPath(50, 42, 43, 33, startA, endA)}
                              className="fill-emerald-500 dark:fill-emerald-400 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                              strokeLinejoin="round"
                            />
                          </g>
                        );
                      })()}

                      {/* Potongan 3D Pembayaran */}
                      {(() => {
                        const startA = -Math.PI / 2 + keuanganRecap.penerimaanAngle;
                        const endA = Math.PI * 1.5;
                        const skirtD = buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, startA, endA);
                        const isHovered = hoveredPieSlice === 'pembayaran';
                        return (
                          <g
                            className="cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                            style={{
                              transform: isHovered
                                ? 'translateY(-3.5px) scale(1.03)'
                                : 'translateY(0) scale(1)',
                              transformOrigin: '50px 45px',
                              opacity: hoveredPieSlice === 'penerimaan' ? 0.78 : 1,
                            }}
                            onMouseEnter={() => setHoveredPieSlice('pembayaran')}
                            onMouseLeave={() => setHoveredPieSlice(null)}
                          >
                            <title>{`Total Pembayaran: ${formatRupiah(keuanganRecap.totalPembayaran)} (${keuanganRecap.pembayaranShare.toFixed(1)}%)`}</title>
                            {skirtD && (
                              <path
                                d={skirtD}
                                className="fill-rose-800 dark:fill-rose-600 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                                strokeLinejoin="round"
                              />
                            )}
                            <path
                              d={buildPieSlice3DTopPath(50, 42, 43, 33, startA, endA)}
                              className="fill-rose-500 dark:fill-rose-400 stroke-[#111418] dark:stroke-[#0B0F13] stroke-[2]"
                              strokeLinejoin="round"
                            />
                          </g>
                        );
                      })()}

                      {/* Kilau tepi atas halus untuk mempertegas dimensi 3D */}
                      <path
                        d="M 15 34 A 38 28 0 0 1 68 15"
                        className="fill-none stroke-white/40 dark:stroke-white/30 stroke-[2] pointer-events-none"
                        strokeLinecap="round"
                      />
                    </>
                  )}
                </svg>
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-xs">
                <div
                  onMouseEnter={() => setHoveredPieSlice('penerimaan')}
                  onMouseLeave={() => setHoveredPieSlice(null)}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg transition-colors cursor-default ${
                    hoveredPieSlice === 'penerimaan'
                      ? 'bg-emerald-500/15'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 truncate">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500 shrink-0" />
                    <span className="truncate">Penerimaan</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {keuanganRecap.penerimaanShare.toFixed(1)}%
                  </span>
                </div>

                {!assignedSchool && (
                  <div
                    onMouseEnter={() => setHoveredPieSlice('pembayaran')}
                    onMouseLeave={() => setHoveredPieSlice(null)}
                    className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg transition-colors cursor-default ${
                      hoveredPieSlice === 'pembayaran'
                        ? 'bg-rose-500/15'
                        : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 truncate">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 dark:bg-rose-500 shrink-0" />
                      <span className="truncate">Pembayaran</span>
                    </span>
                    <span className="font-mono font-bold text-rose-700 dark:text-rose-300 tabular-nums shrink-0">
                      {keuanganRecap.pembayaranShare.toFixed(1)}%
                    </span>
                  </div>
                )}

                {hoveredPieSlice && (
                  <p className="px-2 text-[11px] font-mono font-semibold text-black dark:text-white truncate tabular-nums">
                    {hoveredPieSlice === 'penerimaan' || assignedSchool
                      ? formatRupiah(keuanganRecap.totalPenerimaan)
                      : formatRupiah(keuanganRecap.totalPembayaran)}
                  </p>
                )}
              </div>
            </div>

            {/* 4 Nilai Tersinkron dengan Rekap Keseluruhan */}
            <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] grid grid-cols-2 gap-2 text-xs">
              <div className={`glass-inset rounded-xl p-2.5 min-w-0 ${assignedSchool ? 'col-span-2' : ''}`}>
                <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                  Total Penerimaan
                </span>
                <p className="font-mono font-bold text-xs sm:text-[13px] text-emerald-700 dark:text-emerald-400 tabular-nums truncate mt-0.5">
                  {formatRupiah(keuanganRecap.totalPenerimaan)}
                </p>
              </div>

              {!assignedSchool && (
                <>
                  <div className="glass-inset rounded-xl p-2.5 min-w-0">
                    <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate">
                      Total Pembayaran
                    </span>
                    <p className="font-mono font-bold text-xs sm:text-[13px] text-rose-700 dark:text-rose-400 tabular-nums truncate mt-0.5">
                      {formatRupiah(keuanganRecap.totalPembayaran)}
                    </p>
                  </div>

                  <div className="glass-inset rounded-xl p-2.5 min-w-0">
                    <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate" title="Jumlah (Selisih SD - Koran)">
                      Jumlah (Selisih SD - Koran)
                    </span>
                    <p
                      className={`font-mono font-bold text-xs sm:text-[13px] tabular-nums truncate mt-0.5 ${
                        keuanganRecap.selisihSdKoran >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formatSignedRupiah(keuanganRecap.selisihSdKoran)}
                    </p>
                  </div>

                  <div className="glass-inset rounded-xl p-2.5 min-w-0">
                    <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate" title="Jumlah (Saldo Rincian Harian)">
                      Jumlah (Saldo Rincian Harian)
                    </span>
                    <p
                      className={`font-mono font-bold text-xs sm:text-[13px] tabular-nums truncate mt-0.5 ${
                        keuanganRecap.saldoRincianHarian >= 0
                          ? 'text-[#075A66] dark:text-[#4BE3F2]'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formatSignedRupiah(keuanganRecap.saldoRincianHarian)}
                    </p>
                  </div>
                </>
              )}
            </div>

            {(keuanganRecap.sdArrearsCount > 0 || (!assignedSchool && keuanganRecap.koranArrearsCount > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                {keuanganRecap.sdArrearsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenKeuangan('rekap-penerimaan-sd')}
                    className="flex-1 min-w-[140px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold truncate">
                      <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{keuanganRecap.sdArrearsCount} SD Tunggakan</span>
                    </span>
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {formatRupiah(keuanganRecap.sdArrearsTotal)}
                    </span>
                  </button>
                )}
                {!assignedSchool && keuanganRecap.koranArrearsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenKeuangan('rekap-pembayaran-koran')}
                    className="flex-1 min-w-[140px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-1 font-semibold truncate">
                      <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{keuanganRecap.koranArrearsCount} Media Belum</span>
                    </span>
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {formatRupiah(keuanganRecap.koranArrearsTotal)}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onStartRecording}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#101418] dark:text-slate-200 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Kas</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenKeuangan('rekap-keseluruhan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline"
            >
              <span>Rekap Keuangan</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
            </div>
            )}
          </>
        )}
      </section>

      {/* Pengingat Pensiun ASN */}
      <section
        aria-label="Pengingat Pensiun ASN"
        className={`glass-panel rounded-2xl p-4 sm:p-5 ${
          collapsedSections.pensiun ? '' : 'space-y-4'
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
                {collapsedSections.pensiun ? (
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
            {onOpenKepegawaian && !collapsedSections.pensiun && (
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
              onClick={() => toggleSection('pensiun')}
              aria-expanded={!collapsedSections.pensiun}
              aria-label={collapsedSections.pensiun ? 'Tampilkan Pengingat Pensiun ASN' : 'Ringkas Pengingat Pensiun ASN'}
              className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
            >
              <span>{collapsedSections.pensiun ? 'Tampilkan' : 'Ringkas'}</span>
              {collapsedSections.pensiun ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {!collapsedSections.pensiun && (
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

      {/* Bagian 2: Kalender & Agenda */}
      <section
        aria-label="Kalender dan Agenda"
        className="glass-panel rounded-2xl overflow-hidden"
      >
        <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-[#4B6073] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl glass-inset flex items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-black dark:text-white">
                Kalender &amp; Agenda Kerja
              </h2>
              {collapsedSections.kalender && (
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                  {formatTanggalIndo(selectedDate)} · {openAgendaCount} agenda aktif
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection('kalender')}
            aria-expanded={!collapsedSections.kalender}
            aria-label={collapsedSections.kalender ? 'Tampilkan Kalender dan Agenda' : 'Ringkas Kalender dan Agenda'}
            className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 active:scale-[0.96] transition-transform no-print"
          >
            <span>{collapsedSections.kalender ? 'Tampilkan' : 'Ringkas'}</span>
            {collapsedSections.kalender ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {!collapsedSections.kalender && (
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#4B6073]">
          {/* Kalender */}
          <div className="lg:col-span-5 p-4 sm:p-5 space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
                    {BULAN_INDO[calendarMonth.month]} {calendarMonth.year}
                  </h3>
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
                      className={`h-9 rounded-lg flex flex-col items-center justify-center transition-all duration-150 active:scale-[0.94] relative tabular-nums ${
                        isSelected
                          ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13] font-bold'
                          : isToday && isCutiBersama
                            ? 'ring-1 ring-violet-500/70 dark:ring-violet-400/70 bg-violet-500/12 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 font-semibold hover:bg-violet-500/20'
                            : isToday
                              ? 'ring-1 ring-[#0A7B8A]/70 dark:ring-[#4BE3F2]/80 text-[#075A66] dark:text-[#4BE3F2] font-semibold hover:bg-slate-100 dark:hover:bg-white/10'
                              : isHoliday || isSunday
                                ? 'text-rose-700 dark:text-rose-400 font-semibold hover:bg-slate-100 dark:hover:bg-white/10'
                                : isCutiBersama
                                  ? 'bg-violet-500/12 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 font-semibold hover:bg-violet-500/20 dark:hover:bg-violet-500/25'
                                  : 'text-black dark:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      <span className="text-xs leading-none">{cell.day}</span>
                      {(isCutiBersama || hasAgenda || hasRecord) && (
                        <span className="mt-1 flex items-center gap-0.5">
                          {isCutiBersama && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected ? 'bg-[#111418] dark:bg-[#0B0F13]' : 'bg-violet-600 dark:bg-violet-400'
                              }`}
                            />
                          )}
                          {hasAgenda && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected
                                  ? 'bg-[#111418] dark:bg-[#0B0F13]'
                                  : dateMarkers.openAgendaDates.has(cell.iso)
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                            />
                          )}
                          {hasRecord && (
                            <span
                              className={`w-1 h-1 rounded-full ${
                                isSelected ? 'bg-[#111418] dark:bg-[#0B0F13]' : 'bg-blue-500 dark:bg-blue-400'
                              }`}
                            />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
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
            <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4">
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
                    className="h-8 px-2.5 rounded-lg glass-btn-secondary text-[11px] font-semibold text-black dark:text-white active:scale-[0.96] transition-transform"
                  >
                    {agendaScope === 'tanggal' ? 'Lihat Semua' : 'Per Tanggal'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAgendaDate(selectedDate);
                      setShowAgendaForm((prev) => !prev);
                    }}
                    className="h-8 px-2.5 rounded-lg glass-btn-primary text-[11px] font-semibold inline-flex items-center gap-1"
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
                      className="h-8 px-3.5 rounded-lg glass-btn-primary text-xs font-semibold"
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
                    <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-[#2F161E]/80 border border-rose-200/60 dark:border-rose-500/45 flex items-start gap-2.5">
                      <span className="w-2 h-2 mt-1 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                          1. Keterangan Hari Libur Nasional
                        </p>
                        <p className="text-xs font-medium text-rose-900 dark:text-rose-100 mt-0.5">
                          {selectedDateInfo.holidayName}
                        </p>
                      </div>
                    </div>
                  )}

                  {selectedDateInfo.cutiName && (
                    <div className="p-3 rounded-xl bg-violet-50/75 dark:bg-[#231B36]/80 border border-violet-200/70 dark:border-violet-400/45 flex items-start gap-2.5">
                      <span className="w-2 h-2 mt-1 rounded-full bg-violet-600 dark:bg-violet-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                          {selectedDateInfo.holidayName
                            ? 'Cuti Bersama'
                            : '1. Keterangan Cuti Bersama'}
                        </p>
                        <p className="text-xs font-medium text-violet-900 dark:text-violet-100 mt-0.5">
                          {selectedDateInfo.cutiName}
                        </p>
                      </div>
                    </div>
                  )}

                  {!selectedDateInfo.holidayName && !selectedDateInfo.cutiName && (
                    <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-[#2F161E]/80 border border-rose-200/60 dark:border-rose-500/45 flex items-start gap-2.5">
                      <span className="w-2 h-2 mt-1 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                          1. Keterangan Hari Libur Nasional & Cuti Bersama
                        </p>
                        <p className="text-xs font-medium text-rose-900 dark:text-rose-100 mt-0.5">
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
                    <div className="divide-y divide-slate-200 dark:divide-[#4B6073] max-h-[180px] overflow-y-auto pr-1">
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
                                  : 'border-slate-400/70 dark:border-[#627B91] hover:border-[#0A7B8A] dark:hover:border-[#4BE3F2]'
                              }`}
                            >
                              {item.selesai && <Check className="w-3 h-3" aria-hidden="true" />}
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-xs sm:text-sm font-medium leading-snug ${
                                  item.selesai
                                    ? 'line-through text-slate-400 dark:text-slate-400'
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

                {/* 3. Catatan Keuangan & Administrasi */}
                <div className="p-3.5 rounded-xl glass-inset space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#075A66] dark:text-[#4BE3F2]">
                      3. Catatan Keuangan & Administrasi ({selectedDateRecords.length})
                    </p>
                  </div>
                  {selectedDateRecords.length > 0 ? (
                    <div className="divide-y divide-slate-200 dark:divide-[#4B6073] max-h-[220px] overflow-y-auto pr-1 text-xs">
                      {selectedDateRecords.map((rec) => {
                        const toneTextClass =
                          rec.tone === 'emerald'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : rec.tone === 'rose'
                              ? 'text-rose-700 dark:text-rose-400'
                              : rec.tone === 'amber'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-violet-700 dark:text-violet-300';
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={rec.onNavigate}
                            className="w-full py-2 first:pt-0 last:pb-0 text-left flex items-start justify-between gap-2.5 text-slate-700 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">
                                <span className={`font-semibold ${toneTextClass}`}>
                                  {rec.dataType}
                                </span>
                                <span className="mx-1.5 text-slate-400">·</span>
                                <span className="text-slate-900 dark:text-slate-100">
                                  {rec.title}
                                </span>
                              </p>
                              {rec.subtext && rec.subtext !== rec.title && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {rec.subtext}
                                </p>
                              )}
                            </div>
                            <span
                              className={`text-[11px] font-mono font-semibold tabular-nums shrink-0 ${
                                rec.tone === 'emerald' || rec.tone === 'rose'
                                  ? toneTextClass
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {rec.badgeValue}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
                      Belum ada catatan keuangan atau administrasi pada tanggal ini.
                    </p>
                  )}
                </div>

              </div>
            </div>
          </div>
        )}
      </section>

      {/* Bagian 3: Catatan Manual (Di atas Riwayat Aktivitas / Transaksi) */}
      <section
        aria-label="Catatan Manual"
        className="glass-panel rounded-2xl overflow-hidden"
      >
        <div className={`px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${collapsedSections.catatan ? '' : 'border-b border-slate-200 dark:border-[#4B6073]'}`}>
          <div className="flex items-start gap-2.5">
            <span className="w-8 h-8 rounded-xl glass-inset flex items-center justify-center shrink-0 mt-0.5">
              <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-base text-black dark:text-white">
                  Catatan Manual
                </h2>
                {dashboardNotes.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-amber-500/12 text-amber-800 dark:text-amber-300">
                    {dashboardNotes.length}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Catatan bebas yang diisi manual untuk pengingat pekerjaan, sekolah, atau keuangan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            {!collapsedSections.catatan && dashboardNotes.length > 3 && (
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  placeholder="Cari catatan..."
                  className="h-8 pl-8 pr-2.5 rounded-lg glass-input text-xs text-black dark:text-white placeholder:text-slate-400"
                />
              </div>
            )}
            {!collapsedSections.catatan && (
              <button
                type="button"
                onClick={() => (showNoteForm ? resetNoteForm() : handleOpenNewNote())}
                className="h-8 px-3 rounded-lg glass-btn-primary text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {showNoteForm ? (
                  <>
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tutup</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah Catatan</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => toggleSection('catatan')}
              aria-expanded={!collapsedSections.catatan}
              aria-label={collapsedSections.catatan ? 'Tampilkan Catatan Manual' : 'Ringkas Catatan Manual'}
              className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
            >
              <span>{collapsedSections.catatan ? 'Tampilkan' : 'Ringkas'}</span>
              {collapsedSections.catatan ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {!collapsedSections.catatan && (
        <div className="p-4 sm:p-5 space-y-4">
          {showNoteForm && (
            <form
              onSubmit={handleSubmitNote}
              className="p-4 rounded-xl glass-inset border border-amber-500/20 space-y-3 no-print"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {editingNoteId ? 'Edit Catatan Manual' : 'Tulis Catatan Baru'}
                </span>
                <button
                  type="button"
                  onClick={() => setNotePinned((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors inline-flex items-center gap-1 ${
                    notePinned
                      ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/40'
                      : 'glass-btn-secondary text-slate-600 dark:text-slate-300 border-transparent'
                  }`}
                >
                  <Pin className="w-3 h-3" aria-hidden="true" />
                  <span>{notePinned ? 'Disematkan' : 'Sematkan'}</span>
                </button>
              </div>

              <div>
                <label htmlFor="dashboard-note-title" className="sr-only">
                  Judul Catatan (Opsional)
                </label>
                <input
                  id="dashboard-note-title"
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Judul catatan singkat (opsional)..."
                  className="w-full h-9 px-3 rounded-lg glass-input text-xs font-semibold text-black dark:text-white placeholder:text-slate-400"
                />
              </div>

              <div>
                <label htmlFor="dashboard-note-body" className="sr-only">
                  Isi Catatan Manual
                </label>
                <textarea
                  ref={noteTextareaRef}
                  id="dashboard-note-body"
                  rows={3}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Tulis catatan manual di sini... (Ctrl+Enter untuk simpan)"
                  className="w-full px-3 py-2 rounded-lg glass-input text-xs sm:text-sm text-black dark:text-white placeholder:text-slate-400 resize-y min-h-[76px]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetNoteForm}
                  className="h-8 px-3 rounded-lg glass-btn-secondary text-xs font-medium text-black dark:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-8 px-3.5 rounded-lg glass-btn-primary text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editingNoteId ? 'Perbarui Catatan' : 'Simpan Catatan'}</span>
                </button>
              </div>
            </form>
          )}

          {sortedFilteredNotes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedFilteredNotes.map((note) => (
                <article
                  key={note.id}
                  className={`rounded-xl p-3.5 flex flex-col justify-between gap-2.5 border transition-colors ${
                    note.pinned
                      ? 'bg-amber-50/75 dark:bg-amber-950/25 border-amber-300/70 dark:border-amber-500/35'
                      : 'glass-inset border-slate-200 dark:border-[#4B6073]'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1.5">
                        {note.pinned && (
                          <Pin
                            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <h3 className="text-xs sm:text-sm font-bold text-black dark:text-white truncate">
                          {note.judul || 'Catatan'}
                        </h3>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0 no-print">
                        <button
                          type="button"
                          onClick={() => onTogglePinNote(note.id)}
                          aria-label={note.pinned ? 'Lepas sematan catatan' : 'Sematkan catatan'}
                          title={note.pinned ? 'Lepas sematan' : 'Sematkan'}
                          className={`p-1 rounded-md transition-colors ${
                            note.pinned
                              ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/15'
                              : 'text-slate-400 hover:text-amber-600 dark:hover:text-amber-400'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditNote(note)}
                          aria-label={`Edit catatan ${note.judul || ''}`}
                          title="Edit catatan"
                          className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingNoteId === note.id) resetNoteForm();
                            onDeleteNote(note.id);
                          }}
                          aria-label={`Hapus catatan ${note.judul || ''}`}
                          title="Hapus catatan"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                      {note.isi}
                    </p>
                  </div>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums pt-1 border-t border-slate-200 dark:border-[#4B6073]">
                    {formatActivityTime(note.updatedAt)}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            !showNoteForm && (
              <div className="py-6 px-4 text-center space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {noteSearch.trim()
                    ? 'Tidak ada catatan manual yang sesuai pencarian.'
                    : 'Belum ada catatan manual tersimpan.'}
                </p>
                {!noteSearch.trim() && (
                  <button
                    type="button"
                    onClick={handleOpenNewNote}
                    className="h-8 px-3 rounded-lg glass-btn-secondary text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 no-print"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>Tulis Catatan Pertama</span>
                  </button>
                )}
              </div>
            )
          )}
        </div>
        )}
      </section>

      {/* Bagian 4: Riwayat Aktivitas */}
      <section
        aria-label="Riwayat Aktivitas"
        className="glass-panel rounded-2xl overflow-hidden"
      >
          <div className={`px-4 py-3.5 sm:px-5 sm:py-4 space-y-3 ${collapsedSections.aktivitas ? '' : 'border-b border-slate-200 dark:border-[#4B6073]'}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display font-bold text-base text-black dark:text-white">
                  Riwayat Aktivitas
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                  {collapsedSections.aktivitas ? (
                    <span className="font-mono tabular-nums">
                      {effectiveActivities.length} catatan aktivitas tersimpan
                    </span>
                  ) : (
                    <span>
                      Seluruh pencatatan Keuangan & Administrasi sesuai tipe data yang diinput (
                      <span className="font-mono tabular-nums font-semibold">
                        {filteredActivities.length}
                      </span>{' '}
                      tampil)
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 no-print">
                {!collapsedSections.aktivitas && activityLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearActivityLogs}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 whitespace-nowrap"
                  >
                    Bersihkan Log Manual
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleSection('aktivitas')}
                  aria-expanded={!collapsedSections.aktivitas}
                  aria-label={collapsedSections.aktivitas ? 'Tampilkan Riwayat Aktivitas' : 'Ringkas Riwayat Aktivitas'}
                  className="h-8 px-2.5 rounded-lg glass-btn-secondary text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  <span>{collapsedSections.aktivitas ? 'Tampilkan' : 'Ringkas'}</span>
                  {collapsedSections.aktivitas ? (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {!collapsedSections.aktivitas && (
              <div
                ref={activityFilterPill.containerRef}
                className="relative flex items-center gap-1 p-1 rounded-xl glass-inset overflow-x-auto no-native-scrollbar"
              >
                <SlidingPillBackdrop pillStyle={activityFilterPill.pillStyle} roundedClass="rounded-lg" />
                {ACTIVITY_FILTER_TABS.map((tab) => {
                  const active = activityFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={activityFilterPill.setItemRef(tab.id)}
                      type="button"
                      onClick={() => setActivityFilter(tab.id)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all duration-200 active:scale-[0.96] ${
                        active
                          ? `${activityFilterPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!collapsedSections.aktivitas && (
            filteredActivities.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-[#4B6073] max-h-[540px] overflow-y-auto">
                {filteredActivities.map((log) => {
                  const { dataType, inputDate } = resolveActivityDisplayMeta(log);
                  return (
                    <div
                      key={log.id}
                      className="px-4 py-3 sm:px-5 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-[#1A232D] transition-colors"
                    >
                      <span className="mt-0.5 w-7 h-7 rounded-lg glass-inset flex items-center justify-center shrink-0">
                        {renderActivityIcon(log.module)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-medium text-black dark:text-white break-words">
                          <span className={`font-semibold ${getDataTypeTextClass(log.module)}`}>
                            {dataType}
                          </span>
                          <span className="mx-1.5 text-slate-400">·</span>
                          <span>{log.action}</span>
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 break-words mt-0.5">
                          {log.detail}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {getModuleLabel(log.module)} · Tanggal Input{' '}
                            {formatTanggalIndo(inputDate)} · {formatActivityTime(log.timestamp)}
                          </span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 px-5 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada riwayat aktivitas untuk kategori ini.
              </div>
            )
          )}
        </section>
    </div>
  );
}
