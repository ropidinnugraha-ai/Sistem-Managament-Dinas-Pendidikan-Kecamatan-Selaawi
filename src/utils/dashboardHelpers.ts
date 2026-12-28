import type { ActivityLogItem, ActivityModule, AgendaCategory } from '../types/finance';
import { formatRupiah, formatTanggalIndo } from './formatters';

export const BULAN_INDO = [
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

export const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const AGENDA_CATEGORIES: AgendaCategory[] = ['Administrasi', 'Keuangan', 'Rapat', 'Lainnya'];

export type ActivityFilter =
  | 'semua'
  | 'keuangan'
  | 'administrasi'
  | 'surat'
  | 'daftar-1'
  | 'rapat'
  | 'kepegawaian'
  | 'agenda';

export const ACTIVITY_FILTER_TABS: { id: ActivityFilter; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'keuangan', label: 'Keuangan' },
  { id: 'administrasi', label: 'Administrasi' },
  { id: 'surat', label: 'Surat' },
  { id: 'daftar-1', label: 'Daftar 1' },
  { id: 'rapat', label: 'Rapat' },
  { id: 'kepegawaian', label: 'Kepegawaian' },
  { id: 'agenda', label: 'Agenda' },
];

export function getModuleLabel(module: ActivityModule): string {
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

export function resolveActivityDisplayMeta(log: ActivityLogItem): {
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

export function getDataTypeTextClass(module: ActivityModule): string {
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

export interface CalendarAutoRecord {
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

export function formatActivityTime(isoTimestamp: string): string {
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

export function toIsoDate(year: number, monthZeroBased: number, day: number): string {
  const mm = String(monthZeroBased + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function formatSignedRupiah(value: number): string {
  if (value < 0) {
    return `-${formatRupiah(Math.abs(value))}`;
  }
  return formatRupiah(value);
}

export type DashboardSectionKey = 'ringkasan' | 'pensiun' | 'kalender' | 'catatan' | 'aktivitas';

export const DASHBOARD_COLLAPSED_STORAGE_KEY = 'selaawi_dashboard_collapsed_v1';

export const DEFAULT_COLLAPSED_SECTIONS: Record<DashboardSectionKey, boolean> = {
  ringkasan: false,
  pensiun: false,
  kalender: false,
  catatan: false,
  aktivitas: false,
};

export function loadCollapsedSections(): Record<DashboardSectionKey, boolean> {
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

export function buildPieSlice3DTopPath(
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

export function buildPieSlice3DSkirtPath(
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
