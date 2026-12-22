import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Calendar,
  Check,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import type {
  BupOption,
  KepegawaianStatus,
  KepegawaianTab,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SchoolItem,
} from '../types/finance';
import {
  BUP_OPTIONS,
  GOLONGAN_ASN_OPTIONS,
  calculateAsnMetrics,
  formatDurationYM,
  formatTanggalIndo,
  parseAsnNipInfo,
  parseBirthDateFromTtl,
  suggestDefaultBup,
} from '../utils/asnCalculations';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';
import { downloadExcelTemplateForTarget } from '../utils/excelImport';
import { formatRibuan, getTodayIso } from '../utils/formatters';
import { findMasterKoranNominal } from '../utils/masterKoranSekolah';
import {
  canonicalizeSchoolName,
  getSchoolCanonicalRank,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from '../utils/schoolMasterSync';
import type { SchoolChangeRequestRow } from '../utils/supabaseMultiSchool';
import {
  KepegawaianDetailModal,
  type KepegawaianDetailTarget,
} from './KepegawaianDetailModal';
import { MasaKerjaPensiunPanel } from './MasaKerjaPensiunPanel';
import { KEPEGAWAIAN_SUBMENUS } from './navItems';
import { SchoolApprovalQueuePanel } from './SchoolApprovalQueuePanel';
import {
  SchoolProfilGuruSummaryHeader,
  SchoolProfilSekolahCardPanel,
  SchoolProfilTendikSummaryHeader,
} from './SchoolKepegawaianSummaryPanel';
import { TopScrollArea } from './TopScrollArea';

function sanitizeNipInput(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === '-') return '-';
  return raw.replace(/[^\d]/g, '').slice(0, 18);
}

function validateNipField(raw: string, label: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;
  if (!/^\d{18}$/.test(trimmed)) {
    return `${label} harus berupa angka sebanyak 18 digit, atau kosongkan / isi simbol "-".`;
  }
  return null;
}

function splitTempatTanggalLahir(
  ttlRaw: string,
  isoFallback?: string
): { tempat: string; tanggalIso: string } {
  const raw = (ttlRaw || '').trim();
  const parsedIso = (isoFallback || '').trim() || parseBirthDateFromTtl(raw);
  if (!raw) {
    return { tempat: '', tanggalIso: parsedIso };
  }
  const commaIdx = raw.indexOf(',');
  if (commaIdx !== -1) {
    return {
      tempat: raw.slice(0, commaIdx).trim(),
      tanggalIso: parsedIso,
    };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw) || /^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(raw)) {
    return { tempat: '', tanggalIso: parsedIso };
  }
  return { tempat: raw, tanggalIso: parsedIso };
}

function formatTempatTanggalLahir(tempat: string, tanggalIso: string): string {
  const cleanTempat = tempat.trim();
  const cleanDate = tanggalIso.trim();
  const formattedDate = cleanDate ? formatTanggalIndo(cleanDate) : '';
  if (cleanTempat && formattedDate) return `${cleanTempat}, ${formattedDate}`;
  return cleanTempat || formattedDate;
}

function openDatePickerById(inputId: string) {
  const el = document.getElementById(inputId) as HTMLInputElement | null;
  if (!el) return;
  el.focus();
  try {
    el.showPicker?.();
  } catch {
    // Fallback gracefully if browser disallows programmatic showPicker
  }
}

interface KepegawaianViewProps {
  activeTab: KepegawaianTab;
  onTabChange?: (tab: KepegawaianTab) => void;
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  onSaveProfilSekolah: (
    payload: Omit<ProfilSekolahItem, 'id'>,
    editId?: string,
    extra?: { nominalKoran?: number }
  ) => void;
  onDeleteProfilSekolah: (id: string) => void;
  onLoadPresetSekolah?: () => void;
  onSaveProfilGuru: (payload: Omit<ProfilGuruItem, 'id'>, editId?: string) => void;
  onDeleteProfilGuru: (id: string) => void;
  onSaveProfilTendik: (payload: Omit<ProfilTendikItem, 'id'>, editId?: string) => void;
  onDeleteProfilTendik: (id: string) => void;
  isCloudAdmin?: boolean;
  isCloudSchoolOperator?: boolean;
  cloudApprovalRequests?: SchoolChangeRequestRow[];
  cloudApprovalLoading?: boolean;
  cloudSyncing?: boolean;
  cloudSchemaMissing?: boolean;
  onRefreshCloudApprovals?: () => void;
  onApproveSchoolChangeRequest?: (req: SchoolChangeRequestRow, note: string) => Promise<void>;
  onRejectSchoolChangeRequest?: (req: SchoolChangeRequestRow, note: string) => Promise<void>;
  onBulkReviewSchoolChangeRequests?: (
    reqs: SchoolChangeRequestRow[],
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onCancelSchoolChangeRequest?: (req: SchoolChangeRequestRow) => Promise<void>;
  onPublishAllToCloud?: () => Promise<void>;
  onOpenDaftar1?: (category?: 'siswa' | 'guru' | 'tendik') => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const AGAMA_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Budha',
  'Konghucu',
  'Lainnya',
];

const JENIS_PTK_GURU_OPTIONS = [
  'Guru Kelas',
  'Guru PAI',
  'Guru PJOK',
  'Guru Mapel Lainnya',
  'Kepala Sekolah',
];

const JENIS_PTK_TENDIK_OPTIONS = [
  'Tenaga Administrasi',
  'Penjaga Sekolah',
  'Pustakawan',
  'Operator Sekolah',
  'Tenaga Teknis Lainnya',
];

const PENDIDIKAN_GURU_OPTIONS = ['SMA / Sederajat', 'D2', 'D3', 'D4 / S1', 'S2', 'S3'];
const PENDIDIKAN_TENDIK_OPTIONS = [
  'SD',
  'SMP',
  'SMA / Sederajat',
  'D2',
  'D3',
  'D4 / S1',
  'S2',
  'S3',
];

const STATUS_KEPALA_SEKOLAH_OPTIONS = ['Depinitip', 'Plt.'] as const;

const GOLONGAN_JABATAN_OPTIONS = [
  'IX : PPPK',
  'X : PPPK',
  'III/a: Penata Muda',
  'III/b: Penata Muda Tingkat I',
  'III/c: Penata',
  'III/d: Penata Tingkat I',
  'IV/a: Pembina',
  'IV/b: Pembina Tingkat I',
  'IV/c: Pembina Utama Muda',
  'IV/d: Pembina Utama Madya',
  'IV/e: Pembina Utama',
  'Non ASN',
] as const;

function downloadKepegawaianExcel(
  filename: string,
  sheetName: string,
  title: string,
  headers: string[],
  rows: string[][],
  colWidths: number[]
) {
  const sheetData: (string | number)[][] = [
    [title],
    ['KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI'],
    [],
    headers,
    ...rows,
  ];
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, headers.length - 1) } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: Math.max(0, headers.length - 1) } },
  ];
  ws['!cols'] = colWidths.map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

function downloadKepegawaianPdf(
  filename: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
  leftAlignCols: number[] = []
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 19.5);

  const columnStyles: Record<number, { halign: 'left' | 'center' }> = {
    0: { halign: 'center' },
  };
  for (const colIdx of leftAlignCols) {
    columnStyles[colIdx] = { halign: 'left' };
  }

  autoTable(doc, {
    startY: 24,
    margin: { left: 10, right: 10 },
    head: [headers],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      halign: 'left',
      valign: 'middle',
    },
    columnStyles,
    headStyles: {
      fillColor: [27, 67, 50],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
  });

  doc.save(filename);
}

interface AsnSkFormSectionProps {
  idPrefix: string;
  title: string;
  nipValue: string;
  ttlText?: string;
  showGolonganSelect?: boolean;
  golonganValue: string;
  onGolonganChange?: (v: string) => void;
  tanggalLahir: string;
  onTanggalLahirChange: (v: string) => void;
  bup: BupOption;
  onBupChange: (v: BupOption) => void;
  tmtCpns: string;
  onTmtCpnsChange: (v: string) => void;
  tmtPns: string;
  onTmtPnsChange: (v: string) => void;
  tmtGolongan: string;
  onTmtGolonganChange: (v: string) => void;
  mkgTh: string;
  onMkgThChange: (v: string) => void;
  mkgBln: string;
  onMkgBlnChange: (v: string) => void;
  pmkTh: string;
  onPmkThChange: (v: string) => void;
  pmkBln: string;
  onPmkBlnChange: (v: string) => void;
  onAutoFillFromNip: () => void;
}

function AsnSkFormSection({
  idPrefix,
  title,
  nipValue,
  ttlText,
  showGolonganSelect = false,
  golonganValue,
  onGolonganChange,
  tanggalLahir,
  onTanggalLahirChange,
  bup,
  onBupChange,
  tmtCpns,
  onTmtCpnsChange,
  tmtPns,
  onTmtPnsChange,
  tmtGolongan,
  onTmtGolonganChange,
  mkgTh,
  onMkgThChange,
  mkgBln,
  onMkgBlnChange,
  pmkTh,
  onPmkThChange,
  pmkBln,
  onPmkBlnChange,
  onAutoFillFromNip,
}: AsnSkFormSectionProps) {
  const preview = calculateAsnMetrics({
    nip: nipValue,
    tempatTanggalLahir: ttlText,
    tanggalLahir: tanggalLahir || undefined,
    bup,
    tmtCpns: tmtCpns || undefined,
    tmtPns: tmtPns || undefined,
    golongan: golonganValue,
    tmtGolonganTerakhir: tmtGolongan || undefined,
    mkgSkTahun: mkgTh !== '' ? Number(mkgTh) : undefined,
    mkgSkBulan: mkgBln !== '' ? Number(mkgBln) : undefined,
    pmkTahun: pmkTh !== '' ? Number(pmkTh) : undefined,
    pmkBulan: pmkBln !== '' ? Number(pmkBln) : undefined,
  });

  return (
    <div className="md:col-span-12 rounded-xl border border-slate-200 dark:border-[#566E83] bg-white/40 dark:bg-[#121A22] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-black dark:text-white">{title}</p>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Kosongkan Tanggal Lahir/TMT CPNS jika ingin dibaca otomatis dari NIP 18 digit
          </p>
        </div>
        <button
          type="button"
          onClick={onAutoFillFromNip}
          disabled={nipValue.replace(/\D/g, '').length < 8}
          className="px-3 py-1.5 glass-btn-secondary rounded-lg text-[11px] font-semibold text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Isi Otomatis dari NIP</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        {showGolonganSelect && onGolonganChange && (
          <div className="sm:col-span-4">
            <label
              htmlFor={`${idPrefix}-golongan`}
              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
            >
              Golongan / Pangkat
            </label>
            <select
              id={`${idPrefix}-golongan`}
              value={golonganValue}
              onChange={(e) => onGolonganChange(e.target.value)}
              className="w-full min-h-[36px] px-2.5 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white focus:outline-none"
            >
              <option value="">-- Pilih Golongan --</option>
              {golonganValue &&
                !GOLONGAN_ASN_OPTIONS.includes(
                  golonganValue as (typeof GOLONGAN_ASN_OPTIONS)[number]
                ) && <option value={golonganValue}>{golonganValue}</option>}
              {GOLONGAN_ASN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={showGolonganSelect ? 'sm:col-span-4' : 'sm:col-span-4'}>
          <label
            htmlFor={`${idPrefix}-tgl-lahir`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            Tanggal Lahir (SK)
          </label>
          <input
            id={`${idPrefix}-tgl-lahir`}
            type="date"
            value={tanggalLahir}
            onChange={(e) => onTanggalLahirChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className={showGolonganSelect ? 'sm:col-span-4' : 'sm:col-span-8'}>
          <label
            htmlFor={`${idPrefix}-bup`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            Batas Usia Pensiun (BUP)
          </label>
          <select
            id={`${idPrefix}-bup`}
            value={bup}
            onChange={(e) => onBupChange(Number(e.target.value) as BupOption)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white focus:outline-none"
          >
            {BUP_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tmt-cpns`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            TMT CPNS
          </label>
          <input
            id={`${idPrefix}-tmt-cpns`}
            type="date"
            value={tmtCpns}
            onChange={(e) => onTmtCpnsChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tmt-pns`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            TMT PNS (Opsional)
          </label>
          <input
            id={`${idPrefix}-tmt-pns`}
            type="date"
            value={tmtPns}
            onChange={(e) => onTmtPnsChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-tmt-gol`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            TMT Kepangkatan Terakhir
          </label>
          <input
            id={`${idPrefix}-tmt-gol`}
            type="date"
            value={tmtGolongan}
            onChange={(e) => onTmtGolonganChange(e.target.value)}
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-mkg-th`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            MKG SK (Th)
          </label>
          <input
            id={`${idPrefix}-mkg-th`}
            type="number"
            min={0}
            max={50}
            value={mkgTh}
            onChange={(e) => onMkgThChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-mkg-bln`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            MKG SK (Bln)
          </label>
          <input
            id={`${idPrefix}-mkg-bln`}
            type="number"
            min={0}
            max={11}
            value={mkgBln}
            onChange={(e) => onMkgBlnChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-pmk-th`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            PMK / Tambahan (Th)
          </label>
          <input
            id={`${idPrefix}-pmk-th`}
            type="number"
            min={0}
            max={40}
            value={pmkTh}
            onChange={(e) => onPmkThChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-pmk-bln`}
            className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
          >
            PMK / Tambahan (Bln)
          </label>
          <input
            id={`${idPrefix}-pmk-bln`}
            type="number"
            min={0}
            max={11}
            value={pmkBln}
            onChange={(e) => onPmkBlnChange(e.target.value)}
            placeholder="0"
            className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none"
          />
        </div>
      </div>

      {/* Live Preview */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073] text-[11px]">
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">TMT Pensiun</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatTanggalIndo(preview.tmtPensiun, true)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK PNS</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatDurationYM(preview.masaKerjaPns)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK Golongan</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatDurationYM(preview.masaKerjaGolongan)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK Pangkat Terakhir</span>
          <span className="font-mono tabular-nums font-bold text-black dark:text-white">
            {formatDurationYM(preview.masaKerjaKepangkatanTerakhir)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">MK Pensiun</span>
          <span className="font-mono tabular-nums font-bold text-[#075A66] dark:text-[#4BE3F2]">
            {formatDurationYM(preview.masaKerjaPensiun)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function KepegawaianView({
  activeTab,
  onTabChange,
  assignedSchool = null,
  schools,
  profilSekolahList,
  profilGuruList,
  profilTendikList,
  onSaveProfilSekolah,
  onDeleteProfilSekolah,
  onSaveProfilGuru,
  onDeleteProfilGuru,
  onSaveProfilTendik,
  onDeleteProfilTendik,
  isCloudAdmin = false,
  isCloudSchoolOperator = false,
  cloudApprovalRequests = [],
  cloudApprovalLoading = false,
  cloudSyncing = false,
  cloudSchemaMissing = false,
  onRefreshCloudApprovals,
  onApproveSchoolChangeRequest,
  onRejectSchoolChangeRequest,
  onBulkReviewSchoolChangeRequests,
  onCancelSchoolChangeRequest,
  onPublishAllToCloud,
  onOpenDaftar1,
  onNotify,
}: KepegawaianViewProps) {
  const [isSekolahTableExpanded, setIsSekolahTableExpanded] = useState(false);
  const showApprovalTab = isCloudAdmin || isCloudSchoolOperator;
  const pendingApprovalCount = useMemo(
    () => cloudApprovalRequests.filter((r) => r.status === 'pending').length,
    [cloudApprovalRequests]
  );
  const visibleSubmenus = useMemo(
    () =>
      KEPEGAWAIAN_SUBMENUS.filter(
        (item) => showApprovalTab || item.id !== 'persetujuan-data'
      ).map((item) =>
        item.id === 'persetujuan-data' && isCloudSchoolOperator
          ? { ...item, label: 'Status Pengajuan' }
          : item
      ),
    [showApprovalTab, isCloudSchoolOperator]
  );
  // --- Detail Modal State ---
  const [detailTarget, setDetailTarget] = useState<KepegawaianDetailTarget | null>(null);

  // --- State Profil Sekolah ---
  const [sekolahModalOpen, setSekolahModalOpen] = useState(false);
  const [editingSekolahId, setEditingSekolahId] = useState<string | null>(null);
  const [skNama, setSkNama] = useState('');
  const [skNpsn, setSkNpsn] = useState('');
  const [skStatus, setSkStatus] = useState<'Negeri' | 'Swasta'>('Negeri');
  const [skKepsek, setSkKepsek] = useState('');
  const [skNipKepsek, setSkNipKepsek] = useState('');
  const [skStatusKepsek, setSkStatusKepsek] = useState<string>(
    STATUS_KEPALA_SEKOLAH_OPTIONS[0]
  );
  const [skGolonganJabatan, setSkGolonganJabatan] = useState<string>(
    GOLONGAN_JABATAN_OPTIONS[0]
  );
  const [skGugus, setSkGugus] = useState('');
  const [skNamaPengawas, setSkNamaPengawas] = useState('');
  const [skNipPengawas, setSkNipPengawas] = useState('');
  const [skAlamat, setSkAlamat] = useState('');
  const [skNominalKoran, setSkNominalKoran] = useState('');
  const [skSearch, setSkSearch] = useState('');
  const [skStatusFilter, setSkStatusFilter] = useState<'semua' | 'Negeri' | 'Swasta'>('semua');
  const [skGolonganFilter, setSkGolonganFilter] = useState<string>('semua');
  const [skGugusFilter, setSkGugusFilter] = useState<string>('semua');
  const [skPengawasFilter, setSkPengawasFilter] = useState<string>('semua');
  const [skKepsekTglLahir, setSkKepsekTglLahir] = useState('');
  const [skKepsekBup, setSkKepsekBup] = useState<BupOption>(60);
  const [skKepsekTmtCpns, setSkKepsekTmtCpns] = useState('');
  const [skKepsekTmtPns, setSkKepsekTmtPns] = useState('');
  const [skKepsekTmtGol, setSkKepsekTmtGol] = useState('');
  const [skKepsekMkgTh, setSkKepsekMkgTh] = useState('');
  const [skKepsekMkgBln, setSkKepsekMkgBln] = useState('');
  const [skKepsekPmkTh, setSkKepsekPmkTh] = useState('');
  const [skKepsekPmkBln, setSkKepsekPmkBln] = useState('');

  // --- State Profil Guru ---
  const [guruModalOpen, setGuruModalOpen] = useState(false);
  const [editingGuruId, setEditingGuruId] = useState<string | null>(null);
  const [grNama, setGrNama] = useState('');
  const [grNip, setGrNip] = useState('');
  const [grAsalSekolah, setGrAsalSekolah] = useState('');
  const [grTempatLahir, setGrTempatLahir] = useState('');
  const [grStatus, setGrStatus] = useState<KepegawaianStatus>('ASN');
  const [grAgama, setGrAgama] = useState('Islam');
  const [grJenisPtk, setGrJenisPtk] = useState('Guru Kelas');
  const [grPendidikan, setGrPendidikan] = useState('D4 / S1');
  const [grSertifikasi, setGrSertifikasi] = useState('');
  const [grTglLahir, setGrTglLahir] = useState('');
  const [grBup, setGrBup] = useState<BupOption>(60);
  const [grTmtCpns, setGrTmtCpns] = useState('');
  const [grTmtPns, setGrTmtPns] = useState('');
  const [grGolongan, setGrGolongan] = useState('');
  const [grTmtGol, setGrTmtGol] = useState('');
  const [grMkgTh, setGrMkgTh] = useState('');
  const [grMkgBln, setGrMkgBln] = useState('');
  const [grPmkTh, setGrPmkTh] = useState('');
  const [grPmkBln, setGrPmkBln] = useState('');
  const [grSearch, setGrSearch] = useState('');
  const [grSekolahFilter, setGrSekolahFilter] = useState<string>('semua');
  const [grStatusFilter, setGrStatusFilter] = useState<'semua' | KepegawaianStatus>('semua');
  const [grAgamaFilter, setGrAgamaFilter] = useState<string>('semua');
  const [grJenisPtkFilter, setGrJenisPtkFilter] = useState<string>('semua');
  const [grPendidikanFilter, setGrPendidikanFilter] = useState<string>('semua');
  const [grSertifikasiFilter, setGrSertifikasiFilter] = useState<string>('semua');

  // --- State Profil Tendik ---
  const [tendikModalOpen, setTendikModalOpen] = useState(false);
  const [editingTendikId, setEditingTendikId] = useState<string | null>(null);
  const [tdNama, setTdNama] = useState('');
  const [tdNip, setTdNip] = useState('');
  const [tdAsalSekolah, setTdAsalSekolah] = useState('');
  const [tdTempatLahir, setTdTempatLahir] = useState('');
  const [tdStatus, setTdStatus] = useState<KepegawaianStatus>('Non ASN');
  const [tdAgama, setTdAgama] = useState('Islam');
  const [tdJenisPtk, setTdJenisPtk] = useState('Tenaga Administrasi');
  const [tdPendidikan, setTdPendidikan] = useState('SMA / Sederajat');
  const [tdTglLahir, setTdTglLahir] = useState('');
  const [tdBup, setTdBup] = useState<BupOption>(58);
  const [tdTmtCpns, setTdTmtCpns] = useState('');
  const [tdTmtPns, setTdTmtPns] = useState('');
  const [tdGolongan, setTdGolongan] = useState('');
  const [tdTmtGol, setTdTmtGol] = useState('');
  const [tdMkgTh, setTdMkgTh] = useState('');
  const [tdMkgBln, setTdMkgBln] = useState('');
  const [tdPmkTh, setTdPmkTh] = useState('');
  const [tdPmkBln, setTdPmkBln] = useState('');
  const [tdSearch, setTdSearch] = useState('');
  const [tdSekolahFilter, setTdSekolahFilter] = useState<string>('semua');
  const [tdStatusFilter, setTdStatusFilter] = useState<'semua' | KepegawaianStatus>('semua');
  const [tdAgamaFilter, setTdAgamaFilter] = useState<string>('semua');
  const [tdJenisPtkFilter, setTdJenisPtkFilter] = useState<string>('semua');
  const [tdPendidikanFilter, setTdPendidikanFilter] = useState<string>('semua');

  const schoolSuggestions = useMemo(() => {
    if (assignedSchool?.trim()) {
      return [canonicalizeSchoolName(assignedSchool)];
    }
    const byKey = new Map<string, string>();
    const register = (raw: string) => {
      const cleaned = canonicalizeSchoolName(raw);
      if (!cleaned) return;
      const key = normalizeSchoolKey(cleaned);
      if (!byKey.has(key)) byKey.set(key, cleaned);
    };
    for (const preset of DAFTAR1_SCHOOL_PRESETS) register(preset.namaSekolah);
    for (const ps of profilSekolahList) register(ps.namaSekolah);
    for (const s of schools) register(s.nama);
    return sortByCanonicalSchool(Array.from(byKey.values()), (nama) => nama);
  }, [assignedSchool, schools, profilSekolahList]);

  // --- Sekolah Handlers ---
  const resetSekolahForm = () => {
    setEditingSekolahId(null);
    const scopedName = assignedSchool?.trim() || '';
    const norm = normalizeSchoolKey(scopedName);
    const preset = scopedName
      ? DAFTAR1_SCHOOL_PRESETS.find((p) => normalizeSchoolKey(p.namaSekolah) === norm)
      : undefined;
    const matchedSchool = scopedName
      ? schools.find((s) => normalizeSchoolKey(s.nama) === norm)
      : undefined;
    const suggestedNominal =
      matchedSchool?.nominal ?? (scopedName ? findMasterKoranNominal(scopedName) : undefined);

    setSkNama(scopedName);
    setSkNpsn(preset?.npsn ?? '');
    setSkStatus(preset?.statusSekolah === 'S' ? 'Swasta' : 'Negeri');
    setSkKepsek('');
    setSkNipKepsek('');
    setSkStatusKepsek(STATUS_KEPALA_SEKOLAH_OPTIONS[0]);
    setSkGolonganJabatan(GOLONGAN_JABATAN_OPTIONS[0]);
    setSkGugus('');
    setSkNamaPengawas('');
    setSkNipPengawas('');
    setSkAlamat('');
    setSkNominalKoran(
      suggestedNominal && suggestedNominal > 0 ? formatRibuan(suggestedNominal) : ''
    );
    setSkKepsekTglLahir('');
    setSkKepsekBup(60);
    setSkKepsekTmtCpns('');
    setSkKepsekTmtPns('');
    setSkKepsekTmtGol('');
    setSkKepsekMkgTh('');
    setSkKepsekMkgBln('');
    setSkKepsekPmkTh('');
    setSkKepsekPmkBln('');
  };

  const openAddSekolahModal = () => {
    resetSekolahForm();
    setSekolahModalOpen(true);
  };

  const closeSekolahModal = () => {
    setSekolahModalOpen(false);
    resetSekolahForm();
  };

  const handleSekolahNameChange = (value: string) => {
    setSkNama(value);
    const norm = normalizeSchoolKey(value);
    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === norm
    );
    if (preset && !editingSekolahId) {
      if (!skNpsn.trim()) setSkNpsn(preset.npsn);
      setSkStatus(preset.statusSekolah === 'S' ? 'Swasta' : 'Negeri');
    }
    if (!editingSekolahId && !skNominalKoran.trim()) {
      const matchedSchool = schools.find((s) => normalizeSchoolKey(s.nama) === norm);
      const suggestedNominal = matchedSchool?.nominal ?? findMasterKoranNominal(value);
      if (suggestedNominal && suggestedNominal > 0) {
        setSkNominalKoran(formatRibuan(suggestedNominal));
      }
    }
  };

  const parseOptInt = (v: string, maxVal: number): number | undefined => {
    if (v.trim() === '') return undefined;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return undefined;
    return Math.min(maxVal, Math.floor(n));
  };

  const handleSekolahSubmit = (event: FormEvent) => {
    event.preventDefault();
    const namaSekolahFinal = canonicalizeSchoolName(assignedSchool ?? skNama);
    if (!namaSekolahFinal) {
      onNotify('Nama sekolah wajib diisi.', 'error');
      return;
    }
    if (!skNpsn.trim()) {
      onNotify('NPSN wajib diisi.', 'error');
      return;
    }
    if (!skKepsek.trim()) {
      onNotify('Nama Kepala Sekolah wajib diisi.', 'error');
      return;
    }
    const nipKepsekErr = validateNipField(skNipKepsek, 'NIP Kepala Sekolah');
    if (nipKepsekErr) {
      onNotify(nipKepsekErr, 'error');
      return;
    }
    if (!skStatusKepsek.trim()) {
      onNotify('Status Kepala Sekolah wajib dipilih.', 'error');
      return;
    }
    if (!skGolonganJabatan.trim()) {
      onNotify('Golongan/Jabatan wajib dipilih.', 'error');
      return;
    }
    if (!skGugus.trim()) {
      onNotify('Gugus wajib diisi.', 'error');
      return;
    }
    if (!skNamaPengawas.trim()) {
      onNotify('Nama Pengawas wajib diisi.', 'error');
      return;
    }
    const nipPengawasErr = validateNipField(skNipPengawas, 'NIP Pengawas');
    if (nipPengawasErr) {
      onNotify(nipPengawasErr, 'error');
      return;
    }
    if (!skAlamat.trim()) {
      onNotify('Alamat sekolah wajib diisi.', 'error');
      return;
    }
    if (!skNominalKoran.trim()) {
      onNotify('Besaran Koran / Bulan wajib diisi (isi 0 jika belum ada).', 'error');
      return;
    }
    const parsedNominal = Number(skNominalKoran.replace(/[^\d]/g, '')) || 0;
    onSaveProfilSekolah(
      {
        namaSekolah: namaSekolahFinal,
        npsn: skNpsn.trim(),
        status: skStatus,
        namaKepalaSekolah: skKepsek.trim(),
        nipKepalaSekolah: skNipKepsek.trim(),
        statusKepalaSekolah: skStatusKepsek.trim(),
        golonganJabatan: skGolonganJabatan.trim(),
        gugus: skGugus.trim(),
        namaPengawas: skNamaPengawas.trim(),
        nipPengawas: skNipPengawas.trim(),
        alamat: skAlamat.trim(),
        kepsekTanggalLahir: skKepsekTglLahir || undefined,
        kepsekBup: skKepsekBup,
        kepsekTmtCpns: skKepsekTmtCpns || undefined,
        kepsekTmtPns: skKepsekTmtPns || undefined,
        kepsekTmtGolongan: skKepsekTmtGol || undefined,
        kepsekMkgSkTahun: parseOptInt(skKepsekMkgTh, 50),
        kepsekMkgSkBulan: parseOptInt(skKepsekMkgBln, 11),
        kepsekPmkTahun: parseOptInt(skKepsekPmkTh, 40),
        kepsekPmkBulan: parseOptInt(skKepsekPmkBln, 11),
      },
      editingSekolahId ?? undefined,
      parsedNominal > 0 ? { nominalKoran: parsedNominal } : undefined
    );
    closeSekolahModal();
  };

  const handleEditSekolah = (item: ProfilSekolahItem) => {
    setEditingSekolahId(item.id);
    setSkNama(assignedSchool ?? item.namaSekolah);
    setSkNpsn(item.npsn);
    setSkStatus(item.status);
    setSkKepsek(item.namaKepalaSekolah);
    setSkNipKepsek(item.nipKepalaSekolah);
    setSkStatusKepsek(item.statusKepalaSekolah?.trim() || STATUS_KEPALA_SEKOLAH_OPTIONS[0]);
    setSkGolonganJabatan(item.golonganJabatan.trim() || GOLONGAN_JABATAN_OPTIONS[0]);
    setSkGugus(item.gugus);
    setSkNamaPengawas(item.namaPengawas);
    setSkNipPengawas(item.nipPengawas);
    setSkAlamat(item.alamat);
    setSkKepsekTglLahir(item.kepsekTanggalLahir ?? '');
    setSkKepsekBup(item.kepsekBup ?? 60);
    setSkKepsekTmtCpns(item.kepsekTmtCpns ?? '');
    setSkKepsekTmtPns(item.kepsekTmtPns ?? '');
    setSkKepsekTmtGol(item.kepsekTmtGolongan ?? '');
    setSkKepsekMkgTh(
      item.kepsekMkgSkTahun !== undefined ? String(item.kepsekMkgSkTahun) : ''
    );
    setSkKepsekMkgBln(
      item.kepsekMkgSkBulan !== undefined ? String(item.kepsekMkgSkBulan) : ''
    );
    setSkKepsekPmkTh(
      item.kepsekPmkTahun !== undefined ? String(item.kepsekPmkTahun) : ''
    );
    setSkKepsekPmkBln(
      item.kepsekPmkBulan !== undefined ? String(item.kepsekPmkBulan) : ''
    );
    const norm = normalizeSchoolKey(item.namaSekolah);
    const matchedSchool = schools.find((s) => normalizeSchoolKey(s.nama) === norm);
    const nominal = matchedSchool?.nominal ?? findMasterKoranNominal(item.namaSekolah) ?? 0;
    setSkNominalKoran(nominal > 0 ? formatRibuan(nominal) : '');
    setSekolahModalOpen(true);
  };

  const availableSekolahGolongan = useMemo(() => {
    const vals = new Set<string>();
    for (const item of profilSekolahList) {
      if (item.golonganJabatan.trim()) vals.add(item.golonganJabatan.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [profilSekolahList]);

  const availableSekolahGugus = useMemo(() => {
    const vals = new Set<string>();
    for (const item of profilSekolahList) {
      if (item.gugus.trim()) vals.add(item.gugus.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [profilSekolahList]);

  const availableSekolahPengawas = useMemo(() => {
    const vals = new Set<string>();
    for (const item of profilSekolahList) {
      if (item.namaPengawas.trim()) vals.add(item.namaPengawas.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [profilSekolahList]);

  const skHasActiveFilter =
    skSearch.trim() !== '' ||
    skStatusFilter !== 'semua' ||
    skGolonganFilter !== 'semua' ||
    skGugusFilter !== 'semua' ||
    skPengawasFilter !== 'semua';

  const resetSekolahFilters = () => {
    setSkSearch('');
    setSkStatusFilter('semua');
    setSkGolonganFilter('semua');
    setSkGugusFilter('semua');
    setSkPengawasFilter('semua');
  };

  const filteredSekolah = useMemo(() => {
    const q = skSearch.trim().toLowerCase();
    return sortByCanonicalSchool(
      profilSekolahList.filter((item) => {
        if (skStatusFilter !== 'semua' && item.status !== skStatusFilter) return false;
        if (skGolonganFilter !== 'semua' && item.golonganJabatan.trim() !== skGolonganFilter) {
          return false;
        }
        if (skGugusFilter !== 'semua' && item.gugus.trim() !== skGugusFilter) return false;
        if (skPengawasFilter !== 'semua' && item.namaPengawas.trim() !== skPengawasFilter) {
          return false;
        }
        if (!q) return true;
        return `${item.namaSekolah} ${item.npsn} ${item.status} ${item.namaKepalaSekolah} ${item.nipKepalaSekolah} ${item.statusKepalaSekolah ?? ''} ${item.golonganJabatan} ${item.gugus} ${item.namaPengawas} ${item.nipPengawas} ${item.alamat}`
          .toLowerCase()
          .includes(q);
      }),
      (item) => item.namaSekolah
    );
  }, [
    profilSekolahList,
    skSearch,
    skStatusFilter,
    skGolonganFilter,
    skGugusFilter,
    skPengawasFilter,
  ]);

  // --- Guru Handlers ---
  const resetGuruForm = () => {
    setEditingGuruId(null);
    setGrNama('');
    setGrNip('');
    setGrAsalSekolah(assignedSchool ?? '');
    setGrTempatLahir('');
    setGrStatus('ASN');
    setGrAgama('Islam');
    setGrJenisPtk('Guru Kelas');
    setGrPendidikan('D4 / S1');
    setGrSertifikasi('');
    setGrTglLahir('');
    setGrBup(60);
    setGrTmtCpns('');
    setGrTmtPns('');
    setGrGolongan('');
    setGrTmtGol('');
    setGrMkgTh('');
    setGrMkgBln('');
    setGrPmkTh('');
    setGrPmkBln('');
  };

  const openAddGuruModal = () => {
    resetGuruForm();
    setGuruModalOpen(true);
  };

  const closeGuruModal = () => {
    setGuruModalOpen(false);
    resetGuruForm();
  };

  const handleGuruSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!grNama.trim()) {
      onNotify('Nama guru wajib diisi.', 'error');
      return;
    }
    const nipErr = validateNipField(grNip, 'NIP');
    if (nipErr) {
      onNotify(nipErr, 'error');
      return;
    }
    const asalFinal = canonicalizeSchoolName(assignedSchool ?? grAsalSekolah);
    if (!asalFinal) {
      onNotify('Asal Sekolah / Unit Kerja wajib diisi.', 'error');
      return;
    }
    if (!grTempatLahir.trim()) {
      onNotify('Tempat lahir wajib diisi.', 'error');
      return;
    }
    if (!grTglLahir.trim()) {
      onNotify('Tanggal lahir wajib dipilih melalui kalender.', 'error');
      return;
    }
    if (!grSertifikasi.trim()) {
      onNotify('Tahun sertifikasi wajib diisi (isi "Belum" atau "-" jika belum).', 'error');
      return;
    }
    const combinedTtl = formatTempatTanggalLahir(grTempatLahir, grTglLahir);
    onSaveProfilGuru(
      {
        nama: grNama.trim(),
        nip: grNip.trim(),
        asalSekolah: asalFinal || undefined,
        tempatTanggalLahir: combinedTtl,
        status: grStatus,
        agama: grAgama,
        jenisPtk: grJenisPtk,
        pendidikanTerakhir: grPendidikan,
        tahunSertifikasi: grSertifikasi.trim(),
        tanggalLahir: grTglLahir.trim() || undefined,
        bup: grStatus === 'ASN' ? grBup : undefined,
        tmtCpns: grStatus === 'ASN' && grTmtCpns ? grTmtCpns : undefined,
        tmtPns: grStatus === 'ASN' && grTmtPns ? grTmtPns : undefined,
        golongan: grStatus === 'ASN' && grGolongan ? grGolongan : undefined,
        tmtGolonganTerakhir: grStatus === 'ASN' && grTmtGol ? grTmtGol : undefined,
        mkgSkTahun: grStatus === 'ASN' ? parseOptInt(grMkgTh, 50) : undefined,
        mkgSkBulan: grStatus === 'ASN' ? parseOptInt(grMkgBln, 11) : undefined,
        pmkTahun: grStatus === 'ASN' ? parseOptInt(grPmkTh, 40) : undefined,
        pmkBulan: grStatus === 'ASN' ? parseOptInt(grPmkBln, 11) : undefined,
      },
      editingGuruId ?? undefined
    );
    closeGuruModal();
  };

  const handleEditGuru = (item: ProfilGuruItem) => {
    const ttlParts = splitTempatTanggalLahir(item.tempatTanggalLahir, item.tanggalLahir);
    setEditingGuruId(item.id);
    setGrNama(item.nama);
    setGrNip(sanitizeNipInput(item.nip));
    setGrAsalSekolah(assignedSchool ?? item.asalSekolah ?? '');
    setGrTempatLahir(ttlParts.tempat);
    setGrStatus(item.status);
    setGrAgama(item.agama);
    setGrJenisPtk(item.jenisPtk);
    setGrPendidikan(item.pendidikanTerakhir);
    setGrSertifikasi(item.tahunSertifikasi);
    setGrTglLahir(ttlParts.tanggalIso);
    setGrBup(item.bup ?? 60);
    setGrTmtCpns(item.tmtCpns ?? '');
    setGrTmtPns(item.tmtPns ?? '');
    setGrGolongan(item.golongan ?? '');
    setGrTmtGol(item.tmtGolonganTerakhir ?? '');
    setGrMkgTh(item.mkgSkTahun !== undefined ? String(item.mkgSkTahun) : '');
    setGrMkgBln(item.mkgSkBulan !== undefined ? String(item.mkgSkBulan) : '');
    setGrPmkTh(item.pmkTahun !== undefined ? String(item.pmkTahun) : '');
    setGrPmkBln(item.pmkBulan !== undefined ? String(item.pmkBulan) : '');
    setGuruModalOpen(true);
  };

  const availableSertifikasiYears = useMemo(() => {
    const years = new Set<string>();
    for (const g of profilGuruList) {
      if (g.tahunSertifikasi.trim()) years.add(g.tahunSertifikasi.trim());
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [profilGuruList]);

  const availableGuruSekolah = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const g of profilGuruList) {
      const cleaned = canonicalizeSchoolName(g.asalSekolah ?? '');
      if (cleaned) {
        const key = normalizeSchoolKey(cleaned);
        if (!byKey.has(key)) byKey.set(key, cleaned);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => {
      const ra = getSchoolCanonicalRank(a);
      const rb = getSchoolCanonicalRank(b);
      return ra !== rb ? ra - rb : a.localeCompare(b);
    });
  }, [profilGuruList]);

  const availableGuruAgama = useMemo(() => {
    const vals = new Set<string>(AGAMA_OPTIONS);
    for (const g of profilGuruList) {
      if (g.agama.trim()) vals.add(g.agama.trim());
    }
    return Array.from(vals);
  }, [profilGuruList]);

  const availableGuruJenisPtk = useMemo(() => {
    const vals = new Set<string>(JENIS_PTK_GURU_OPTIONS);
    for (const g of profilGuruList) {
      if (g.jenisPtk.trim()) vals.add(g.jenisPtk.trim());
    }
    return Array.from(vals);
  }, [profilGuruList]);

  const availableGuruPendidikan = useMemo(() => {
    const vals = new Set<string>(PENDIDIKAN_GURU_OPTIONS);
    for (const g of profilGuruList) {
      if (g.pendidikanTerakhir.trim()) vals.add(g.pendidikanTerakhir.trim());
    }
    return Array.from(vals);
  }, [profilGuruList]);

  const grHasActiveFilter =
    grSearch.trim() !== '' ||
    grSekolahFilter !== 'semua' ||
    grStatusFilter !== 'semua' ||
    grAgamaFilter !== 'semua' ||
    grJenisPtkFilter !== 'semua' ||
    grPendidikanFilter !== 'semua' ||
    grSertifikasiFilter !== 'semua';

  const resetGuruFilters = () => {
    setGrSearch('');
    setGrSekolahFilter('semua');
    setGrStatusFilter('semua');
    setGrAgamaFilter('semua');
    setGrJenisPtkFilter('semua');
    setGrPendidikanFilter('semua');
    setGrSertifikasiFilter('semua');
  };

  const filteredGuru = useMemo(() => {
    const q = grSearch.trim().toLowerCase();
    return profilGuruList.filter((item) => {
      if (grSekolahFilter !== 'semua') {
        if (grSekolahFilter === '__kosong__') {
          if (item.asalSekolah?.trim()) return false;
        } else if (
          normalizeSchoolKey(item.asalSekolah ?? '') !== normalizeSchoolKey(grSekolahFilter)
        ) {
          return false;
        }
      }
      if (grStatusFilter !== 'semua' && item.status !== grStatusFilter) return false;
      if (grAgamaFilter !== 'semua' && item.agama.trim() !== grAgamaFilter) return false;
      if (grJenisPtkFilter !== 'semua' && item.jenisPtk.trim() !== grJenisPtkFilter) return false;
      if (
        grPendidikanFilter !== 'semua' &&
        item.pendidikanTerakhir.trim() !== grPendidikanFilter
      ) {
        return false;
      }
      if (grSertifikasiFilter !== 'semua') {
        if (grSertifikasiFilter === 'sudah' && !item.tahunSertifikasi.trim()) return false;
        if (grSertifikasiFilter === 'belum' && item.tahunSertifikasi.trim()) return false;
        if (
          grSertifikasiFilter !== 'sudah' &&
          grSertifikasiFilter !== 'belum' &&
          item.tahunSertifikasi.trim() !== grSertifikasiFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      return `${item.nama} ${item.nip} ${item.asalSekolah ?? ''} ${item.tempatTanggalLahir} ${item.status} ${item.agama} ${item.jenisPtk} ${item.pendidikanTerakhir} ${item.tahunSertifikasi}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    profilGuruList,
    grSearch,
    grSekolahFilter,
    grStatusFilter,
    grAgamaFilter,
    grJenisPtkFilter,
    grPendidikanFilter,
    grSertifikasiFilter,
  ]);

  // --- Tendik Handlers ---
  const resetTendikForm = () => {
    setEditingTendikId(null);
    setTdNama('');
    setTdNip('');
    setTdAsalSekolah(assignedSchool ?? '');
    setTdTempatLahir('');
    setTdStatus('Non ASN');
    setTdAgama('Islam');
    setTdJenisPtk('Tenaga Administrasi');
    setTdPendidikan('SMA / Sederajat');
    setTdTglLahir('');
    setTdBup(58);
    setTdTmtCpns('');
    setTdTmtPns('');
    setTdGolongan('');
    setTdTmtGol('');
    setTdMkgTh('');
    setTdMkgBln('');
    setTdPmkTh('');
    setTdPmkBln('');
  };

  const openAddTendikModal = () => {
    resetTendikForm();
    setTendikModalOpen(true);
  };

  const closeTendikModal = () => {
    setTendikModalOpen(false);
    resetTendikForm();
  };

  const handleTendikSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!tdNama.trim()) {
      onNotify('Nama tendik wajib diisi.', 'error');
      return;
    }
    const nipErr = validateNipField(tdNip, 'NIP');
    if (nipErr) {
      onNotify(nipErr, 'error');
      return;
    }
    const asalFinal = canonicalizeSchoolName(assignedSchool ?? tdAsalSekolah);
    if (!asalFinal) {
      onNotify('Asal Sekolah / Unit Kerja wajib diisi.', 'error');
      return;
    }
    if (!tdTempatLahir.trim()) {
      onNotify('Tempat lahir wajib diisi.', 'error');
      return;
    }
    if (!tdTglLahir.trim()) {
      onNotify('Tanggal lahir wajib dipilih melalui kalender.', 'error');
      return;
    }
    const combinedTtl = formatTempatTanggalLahir(tdTempatLahir, tdTglLahir);
    onSaveProfilTendik(
      {
        nama: tdNama.trim(),
        nip: tdNip.trim(),
        asalSekolah: asalFinal || undefined,
        tempatTanggalLahir: combinedTtl,
        status: tdStatus,
        agama: tdAgama,
        jenisPtk: tdJenisPtk,
        pendidikanTerakhir: tdPendidikan,
        tanggalLahir: tdTglLahir.trim() || undefined,
        bup: tdStatus === 'ASN' ? tdBup : undefined,
        tmtCpns: tdStatus === 'ASN' && tdTmtCpns ? tdTmtCpns : undefined,
        tmtPns: tdStatus === 'ASN' && tdTmtPns ? tdTmtPns : undefined,
        golongan: tdStatus === 'ASN' && tdGolongan ? tdGolongan : undefined,
        tmtGolonganTerakhir: tdStatus === 'ASN' && tdTmtGol ? tdTmtGol : undefined,
        mkgSkTahun: tdStatus === 'ASN' ? parseOptInt(tdMkgTh, 50) : undefined,
        mkgSkBulan: tdStatus === 'ASN' ? parseOptInt(tdMkgBln, 11) : undefined,
        pmkTahun: tdStatus === 'ASN' ? parseOptInt(tdPmkTh, 40) : undefined,
        pmkBulan: tdStatus === 'ASN' ? parseOptInt(tdPmkBln, 11) : undefined,
      },
      editingTendikId ?? undefined
    );
    closeTendikModal();
  };

  const handleEditTendik = (item: ProfilTendikItem) => {
    const ttlParts = splitTempatTanggalLahir(item.tempatTanggalLahir, item.tanggalLahir);
    setEditingTendikId(item.id);
    setTdNama(item.nama);
    setTdNip(sanitizeNipInput(item.nip));
    setTdAsalSekolah(assignedSchool ?? item.asalSekolah ?? '');
    setTdTempatLahir(ttlParts.tempat);
    setTdStatus(item.status);
    setTdAgama(item.agama);
    setTdJenisPtk(item.jenisPtk);
    setTdPendidikan(item.pendidikanTerakhir);
    setTdTglLahir(ttlParts.tanggalIso);
    setTdBup(item.bup ?? suggestDefaultBup(item.jenisPtk));
    setTdTmtCpns(item.tmtCpns ?? '');
    setTdTmtPns(item.tmtPns ?? '');
    setTdGolongan(item.golongan ?? '');
    setTdTmtGol(item.tmtGolonganTerakhir ?? '');
    setTdMkgTh(item.mkgSkTahun !== undefined ? String(item.mkgSkTahun) : '');
    setTdMkgBln(item.mkgSkBulan !== undefined ? String(item.mkgSkBulan) : '');
    setTdPmkTh(item.pmkTahun !== undefined ? String(item.pmkTahun) : '');
    setTdPmkBln(item.pmkBulan !== undefined ? String(item.pmkBulan) : '');
    setTendikModalOpen(true);
  };

  useEffect(() => {
    if (!isSekolahTableExpanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isSekolahTableExpanded && !sekolahModalOpen) setIsSekolahTableExpanded(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sekolahModalOpen, isSekolahTableExpanded]);

  const availableTendikSekolah = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const t of profilTendikList) {
      const cleaned = canonicalizeSchoolName(t.asalSekolah ?? '');
      if (cleaned) {
        const key = normalizeSchoolKey(cleaned);
        if (!byKey.has(key)) byKey.set(key, cleaned);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => {
      const ra = getSchoolCanonicalRank(a);
      const rb = getSchoolCanonicalRank(b);
      return ra !== rb ? ra - rb : a.localeCompare(b);
    });
  }, [profilTendikList]);

  const availableTendikAgama = useMemo(() => {
    const vals = new Set<string>(AGAMA_OPTIONS);
    for (const t of profilTendikList) {
      if (t.agama.trim()) vals.add(t.agama.trim());
    }
    return Array.from(vals);
  }, [profilTendikList]);

  const availableTendikJenisPtk = useMemo(() => {
    const vals = new Set<string>(JENIS_PTK_TENDIK_OPTIONS);
    for (const t of profilTendikList) {
      if (t.jenisPtk.trim()) vals.add(t.jenisPtk.trim());
    }
    return Array.from(vals);
  }, [profilTendikList]);

  const availableTendikPendidikan = useMemo(() => {
    const vals = new Set<string>(PENDIDIKAN_TENDIK_OPTIONS);
    for (const t of profilTendikList) {
      if (t.pendidikanTerakhir.trim()) vals.add(t.pendidikanTerakhir.trim());
    }
    return Array.from(vals);
  }, [profilTendikList]);

  const tdHasActiveFilter =
    tdSearch.trim() !== '' ||
    tdSekolahFilter !== 'semua' ||
    tdStatusFilter !== 'semua' ||
    tdAgamaFilter !== 'semua' ||
    tdJenisPtkFilter !== 'semua' ||
    tdPendidikanFilter !== 'semua';

  const resetTendikFilters = () => {
    setTdSearch('');
    setTdSekolahFilter('semua');
    setTdStatusFilter('semua');
    setTdAgamaFilter('semua');
    setTdJenisPtkFilter('semua');
    setTdPendidikanFilter('semua');
  };

  const filteredTendik = useMemo(() => {
    const q = tdSearch.trim().toLowerCase();
    return profilTendikList.filter((item) => {
      if (tdSekolahFilter !== 'semua') {
        if (tdSekolahFilter === '__kosong__') {
          if (item.asalSekolah?.trim()) return false;
        } else if (
          normalizeSchoolKey(item.asalSekolah ?? '') !== normalizeSchoolKey(tdSekolahFilter)
        ) {
          return false;
        }
      }
      if (tdStatusFilter !== 'semua' && item.status !== tdStatusFilter) return false;
      if (tdAgamaFilter !== 'semua' && item.agama.trim() !== tdAgamaFilter) return false;
      if (tdJenisPtkFilter !== 'semua' && item.jenisPtk.trim() !== tdJenisPtkFilter) return false;
      if (
        tdPendidikanFilter !== 'semua' &&
        item.pendidikanTerakhir.trim() !== tdPendidikanFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${item.nama} ${item.nip} ${item.asalSekolah ?? ''} ${item.tempatTanggalLahir} ${item.status} ${item.agama} ${item.jenisPtk} ${item.pendidikanTerakhir}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    profilTendikList,
    tdSearch,
    tdSekolahFilter,
    tdStatusFilter,
    tdAgamaFilter,
    tdJenisPtkFilter,
    tdPendidikanFilter,
  ]);

  const tabSlideClass = useDirectionalSlide(
    activeTab,
    ['profil-sekolah', 'profil-guru', 'profil-tendik', 'masa-pensiun', 'persetujuan-data'] as const,
    'subtab'
  );
  const kepegawaianTabPill = useSlidingPill<KepegawaianTab>(activeTab, [
    visibleSubmenus.length,
    pendingApprovalCount,
  ]);
  const skStatusPill = useSlidingPill<'semua' | 'Negeri' | 'Swasta'>(
    activeTab === 'profil-sekolah' ? skStatusFilter : null,
    [activeTab, isSekolahTableExpanded]
  );
  const grStatusPill = useSlidingPill<'semua' | KepegawaianStatus>(
    activeTab === 'profil-guru' ? grStatusFilter : null,
    [activeTab]
  );
  const tdStatusPill = useSlidingPill<'semua' | KepegawaianStatus>(
    activeTab === 'profil-tendik' ? tdStatusFilter : null,
    [activeTab]
  );

  return (
    <div className="space-y-6">
      {/* Header Kepegawaian */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Kepegawaian
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Kelola data Profil Sekolah, Profil Guru, dan Profil Tendik Kecamatan Selaawi
          </p>
        </div>

        {onTabChange && (
          <div
            ref={kepegawaianTabPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl shrink-0"
          >
            <SlidingPillBackdrop
              pillStyle={kepegawaianTabPill.pillStyle}
              roundedClass="rounded-lg"
            />
            {visibleSubmenus.map((item) => (
              <button
                key={item.id}
                ref={kepegawaianTabPill.setItemRef(item.id)}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === item.id
                    ? `${kepegawaianTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'persetujuan-data' && pendingApprovalCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums transition-colors duration-200 ${
                      activeTab === item.id
                        ? 'bg-[#111418] text-[#4CE0EE] dark:bg-[#0B0F13] dark:text-[#4BE3F2]'
                        : 'bg-[#4CE0EE] text-[#111418] border border-[#111418] dark:bg-[#4BE3F2] dark:text-[#0B0F13]'
                    }`}
                  >
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {isCloudSchoolOperator && activeTab !== 'persetujuan-data' && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs no-print">
          <p className="text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>Portal {assignedSchool}</strong>: Anda hanya melihat data resmi{' '}
            {assignedSchool}. Setiap input, perubahan, atau penghapusan data akan dikirim
            ke <strong>Admin Utama</strong> untuk dikonfirmasi terlebih dahulu.
          </p>
          {onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange('persetujuan-data')}
              className="min-h-[34px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white shrink-0 self-start sm:self-center whitespace-nowrap"
            >
              Status Pengajuan ({pendingApprovalCount} menunggu)
            </button>
          )}
        </div>
      )}

      {isCloudAdmin && pendingApprovalCount > 0 && activeTab !== 'persetujuan-data' && (
        <div className="rounded-2xl border border-[#0A7B8A]/40 bg-[#0A7B8A]/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs no-print">
          <p className="text-[#063E47] dark:text-[#5BE6F4] font-medium">
            Terdapat <strong>{pendingApprovalCount} pengajuan perubahan data</strong> dari
            sekolah yang menunggu konfirmasi Anda sebelum diterapkan ke data resmi.
          </p>
          {onTabChange && (
            <button
              type="button"
              onClick={() => onTabChange('persetujuan-data')}
              className="min-h-[34px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold shrink-0 self-start sm:self-center whitespace-nowrap"
            >
              Tinjau Persetujuan
            </button>
          )}
        </div>
      )}

      <div key={activeTab} className={tabSlideClass}>
      {activeTab === 'persetujuan-data' && showApprovalTab && (
        <SchoolApprovalQueuePanel
          isAdmin={isCloudAdmin}
          assignedSchool={assignedSchool}
          requests={cloudApprovalRequests}
          loading={cloudApprovalLoading}
          syncingCloud={cloudSyncing}
          schemaMissing={cloudSchemaMissing}
          onRefresh={() => onRefreshCloudApprovals?.()}
          onApprove={onApproveSchoolChangeRequest}
          onReject={onRejectSchoolChangeRequest}
          onBulkReview={onBulkReviewSchoolChangeRequests}
          onCancelPending={onCancelSchoolChangeRequest}
          onPublishAllToCloud={onPublishAllToCloud}
        />
      )}

      {/* TAB 1: PROFIL SEKOLAH */}
      {activeTab === 'profil-sekolah' && assignedSchool && (
        <SchoolProfilSekolahCardPanel
          assignedSchool={assignedSchool}
          profil={profilSekolahList[0] ?? null}
          guruList={profilGuruList}
          tendikList={profilTendikList}
          onAdd={openAddSekolahModal}
          onViewDetail={(item) => setDetailTarget({ type: 'sekolah', item })}
          onEdit={handleEditSekolah}
          onDelete={onDeleteProfilSekolah}
          onDownloadTemplate={() => {
            downloadExcelTemplateForTarget('profil-sekolah');
            onNotify('Template Excel Profil Sekolah berhasil diunduh.');
          }}
          onExportExcel={() => {
            if (profilSekolahList.length === 0) return;
            downloadKepegawaianExcel(
              `profil-sekolah-${getTodayIso()}.xlsx`,
              'PROFIL SEKOLAH',
              `PROFIL SEKOLAH — ${assignedSchool}`,
              [
                'No',
                'Nama Sekolah',
                'NPSN',
                'Status',
                'Nama Kepala Sekolah',
                'NIP Kepala Sekolah',
                'Status Kepala Sekolah',
                'Golongan/Jabatan',
                'Gugus',
                'Nama Pengawas',
                'NIP Pengawas',
                'Alamat',
              ],
              profilSekolahList.map((s, idx) => [
                String(idx + 1),
                s.namaSekolah,
                s.npsn,
                s.status,
                s.namaKepalaSekolah,
                s.nipKepalaSekolah,
                s.statusKepalaSekolah || '',
                s.golonganJabatan,
                s.gugus,
                s.namaPengawas,
                s.nipPengawas,
                s.alamat,
              ]),
              [5, 26, 12, 10, 26, 20, 18, 20, 10, 24, 20, 32]
            );
          }}
          onExportPdf={() => {
            if (profilSekolahList.length === 0) return;
            downloadKepegawaianPdf(
              `profil-sekolah-${getTodayIso()}.pdf`,
              'PROFIL SEKOLAH',
              `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${assignedSchool}`,
              [
                'No',
                'Nama Sekolah',
                'NPSN',
                'Status',
                'Kepala Sekolah',
                'NIP Kepsek',
                'Status Kepsek',
                'Gol/Jabatan',
                'Gugus',
                'Pengawas',
                'NIP Pengawas',
                'Alamat',
              ],
              profilSekolahList.map((s, idx) => [
                String(idx + 1),
                s.namaSekolah,
                s.npsn || '-',
                s.status,
                s.namaKepalaSekolah || '-',
                s.nipKepalaSekolah || '-',
                s.statusKepalaSekolah || '-',
                s.golonganJabatan || '-',
                s.gugus || '-',
                s.namaPengawas || '-',
                s.nipPengawas || '-',
                s.alamat || '-',
              ]),
              [1, 4, 9, 11]
            );
          }}
          onPrint={() => window.print()}
        />
      )}

      {activeTab === 'profil-sekolah' && !assignedSchool && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddSekolahModal}
                className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Profil Sekolah</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplateForTarget('profil-sekolah');
                  onNotify('Template Excel Profil Sekolah berhasil diunduh.');
                }}
                className="min-h-[40px] px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Template Excel</span>
              </button>
            </div>
          </div>

          <div
            className={
              isSekolahTableExpanded
                ? 'fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm p-3 sm:p-6 flex flex-col'
                : ''
            }
          >
          <section
            className={`glass-panel rounded-2xl overflow-hidden print-surface ${
              isSekolahTableExpanded ? 'flex-1 min-h-0 flex flex-col shadow-2xl' : ''
            }`}
          >
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3 shrink-0">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Daftar Profil Sekolah
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    Menampilkan {filteredSekolah.length} dari {profilSekolahList.length} sekolah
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
                      value={skSearch}
                      onChange={(e) => setSkSearch(e.target.value)}
                      placeholder="Cari sekolah, NPSN, kepsek, alamat..."
                      className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianExcel(
                        `profil-sekolah-selaawi-${getTodayIso()}.xlsx`,
                        'PROFIL SEKOLAH',
                        'DAFTAR PROFIL SEKOLAH — KECAMATAN SELAAWI',
                        [
                          'No',
                          'Nama Sekolah',
                          'NPSN',
                          'Status',
                          'Nama Kepala Sekolah',
                          'NIP Kepala Sekolah',
                          'Status Kepala Sekolah',
                          'Golongan/Jabatan',
                          'Gugus',
                          'Nama Pengawas',
                          'NIP Pengawas',
                          'Alamat',
                        ],
                        filteredSekolah.map((s, idx) => [
                          String(idx + 1),
                          s.namaSekolah,
                          s.npsn,
                          s.status,
                          s.namaKepalaSekolah,
                          s.nipKepalaSekolah,
                          s.statusKepalaSekolah || '',
                          s.golonganJabatan,
                          s.gugus,
                          s.namaPengawas,
                          s.nipPengawas,
                          s.alamat,
                        ]),
                        [5, 26, 12, 10, 26, 20, 18, 20, 10, 24, 20, 32]
                      )
                    }
                    disabled={filteredSekolah.length === 0}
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
                    onClick={() =>
                      downloadKepegawaianPdf(
                        `profil-sekolah-selaawi-${getTodayIso()}.pdf`,
                        'DAFTAR PROFIL SEKOLAH',
                        `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${filteredSekolah.length} sekolah`,
                        [
                          'No',
                          'Nama Sekolah',
                          'NPSN',
                          'Status',
                          'Kepala Sekolah',
                          'NIP Kepsek',
                          'Status Kepsek',
                          'Gol/Jabatan',
                          'Gugus',
                          'Pengawas',
                          'NIP Pengawas',
                          'Alamat',
                        ],
                        filteredSekolah.map((s, idx) => [
                          String(idx + 1),
                          s.namaSekolah,
                          s.npsn || '-',
                          s.status,
                          s.namaKepalaSekolah || '-',
                          s.nipKepalaSekolah || '-',
                          s.statusKepalaSekolah || '-',
                          s.golonganJabatan || '-',
                          s.gugus || '-',
                          s.namaPengawas || '-',
                          s.nipPengawas || '-',
                          s.alamat || '-',
                        ]),
                        [1, 4, 9, 11]
                      )
                    }
                    disabled={filteredSekolah.length === 0}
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
                    disabled={filteredSekolah.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40 whitespace-nowrap"
                  >
                    <Printer
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSekolahTableExpanded((prev) => !prev)}
                    aria-label={isSekolahTableExpanded ? 'Keluar dari layar penuh tabel' : 'Perluas tabel ke layar penuh'}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold glass-btn-secondary text-black dark:text-white rounded-xl whitespace-nowrap"
                  >
                    {isSekolahTableExpanded ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                        <span>Tutup Penuh</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                        <span>Layar Penuh</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
                <div
                  ref={skStatusPill.containerRef}
                  className="relative inline-flex items-center p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={skStatusPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  {(['semua', 'Negeri', 'Swasta'] as const).map((st) => (
                    <button
                      key={st}
                      ref={skStatusPill.setItemRef(st)}
                      type="button"
                      onClick={() => setSkStatusFilter(st)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                        skStatusFilter === st
                          ? `${skStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua Status' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Golongan/Jabatan"
                  value={skGolonganFilter}
                  onChange={(e) => setSkGolonganFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Golongan/Jabatan</option>
                  {availableSekolahGolongan.map((gol) => (
                    <option key={gol} value={gol}>
                      {gol}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Gugus"
                  value={skGugusFilter}
                  onChange={(e) => setSkGugusFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Gugus</option>
                  {availableSekolahGugus.map((gug) => (
                    <option key={gug} value={gug}>
                      {gug}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Nama Pengawas"
                  value={skPengawasFilter}
                  onChange={(e) => setSkPengawasFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pengawas</option>
                  {availableSekolahPengawas.map((peng) => (
                    <option key={peng} value={peng}>
                      {peng}
                    </option>
                  ))}
                </select>

                {skHasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetSekolahFilters}
                    className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredSekolah.length > 0 ? (
              <>
                <div className="md:hidden px-3 py-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-[#4B6073]">
                  Geser tabel ke samping untuk melihat seluruh kolom data sekolah →
                </div>
                <TopScrollArea
                  className={
                    isSekolahTableExpanded
                      ? 'flex-1 min-h-0 overflow-y-auto print:max-h-none print:overflow-visible'
                      : 'max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible'
                  }
                  hasVerticalScroll
                >
                  <table className="w-full min-w-[960px] sm:min-w-[1100px] table-fixed text-left border-collapse text-[10px] sm:text-[11px]">
                    <thead className="sticky top-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                      <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px] uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        <th className="py-2 px-1.5 font-semibold text-center w-[30px] sticky top-0 md:left-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40">
                          No
                        </th>
                        <th className="py-2 px-1.5 font-semibold w-[134px] sticky top-0 left-0 md:left-[30px] bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/88 md:dark:bg-[#1A232D]/88 backdrop-blur-md z-40 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                          Nama Sekolah
                        </th>
                        <th className="py-2 px-1.5 font-semibold w-[68px] sticky top-0 md:left-[164px] bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40">
                          NPSN
                        </th>
                        <th className="py-2 px-1.5 font-semibold w-[54px] sticky top-0 md:left-[232px] bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          Status
                        </th>
                      <th className="py-2 px-1.5 font-semibold w-[114px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        Nama Kepala Sekolah
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[112px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        NIP Kepala Sekolah
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[58px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 leading-tight">
                        Status Kepsek
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[98px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        Golongan/Jabatan
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[48px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        Gugus
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[98px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        Nama Pengawas
                      </th>
                      <th className="py-2 px-1.5 font-semibold w-[112px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        NIP Pengawas
                      </th>
                      <th className="py-2 px-1.5 font-semibold min-w-[102px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                        Alamat
                      </th>
                      <th className="py-2 px-1.5 font-semibold text-right w-[72px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 no-print">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                    {filteredSekolah.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D] transition-colors"
                      >
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 w-[30px] md:sticky md:left-0 md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-1.5 font-semibold text-black dark:text-white leading-snug break-words w-[134px] sticky left-0 z-20 md:left-[30px] bg-[#FFFFFF]/95 dark:bg-[#141A20]/95 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                          {item.namaSekolah}
                        </td>
                        <td className="py-2 px-1.5 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[68px] md:sticky md:left-[164px] md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95">
                          {item.npsn || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap w-[54px] md:sticky md:left-[232px] md:z-20 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 md:backdrop-blur-sm md:group-hover:bg-[#E3E5E7]/95 md:dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          {item.status}
                        </td>
                        <td className="py-2 px-1.5 text-black dark:text-white leading-snug break-words w-[114px]">
                          {item.namaKepalaSekolah || '—'}
                        </td>
                        <td className="py-2 px-1.5 font-mono text-[10px] tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[112px]">
                          {item.nipKepalaSekolah || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap w-[58px]">
                          {item.statusKepalaSekolah || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words w-[98px]">
                          {item.golonganJabatan || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap w-[48px]">
                          {item.gugus || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words w-[98px]">
                          {item.namaPengawas || '—'}
                        </td>
                        <td className="py-2 px-1.5 font-mono text-[10px] tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[112px]">
                          {item.nipPengawas || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-slate-700 dark:text-slate-300 leading-snug break-words min-w-[102px]">
                          {item.alamat || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-right whitespace-nowrap w-[72px] no-print">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'sekolah', item })}
                            aria-label={`Lihat detail profil sekolah ${item.namaSekolah}`}
                            title="Lihat Detail"
                            className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditSekolah(item)}
                            aria-label={`Edit profil sekolah ${item.namaSekolah}`}
                            title="Edit"
                            className="p-1 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-0.5"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilSekolah(item.id)}
                            aria-label={`Hapus profil sekolah ${item.namaSekolah}`}
                            title="Hapus"
                            className="p-1 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-0.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TopScrollArea>
              </>
            ) : profilSekolahList.length === 0 && isCloudSchoolOperator ? (
              <div className="py-10 px-6 text-center max-w-lg mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
                  <Building2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-black dark:text-white">
                    Profil {assignedSchool} Belum Tersedia di Cloud
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Lengkapi data kepala sekolah, NPSN, gugus, pengawas, dan alamat sekolah Anda. Setelah dikirim, pengajuan akan diverifikasi oleh Admin Utama.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddSekolahModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajukan Profil Sekolah</span>
                  </button>
                  {onOpenDaftar1 && (
                    <button
                      type="button"
                      onClick={() => onOpenDaftar1('tendik')}
                      className="min-h-[38px] px-4 py-2 glass-btn-secondary text-black dark:text-white rounded-xl text-xs font-semibold"
                    >
                      Buka Daftar 1 Sekolah
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {profilSekolahList.length > 0
                  ? 'Tidak ada data profil sekolah yang sesuai dengan filter.'
                  : 'Belum ada data profil sekolah tersimpan. Silakan klik "Tambah Profil Sekolah" untuk menambahkan data.'}
              </div>
            )}
          </section>
          </div>
        </div>
      )}

      {/* TAB 2: PROFIL GURU */}
      {activeTab === 'profil-guru' && (
        <div className="space-y-4">
          {assignedSchool && (
            <SchoolProfilGuruSummaryHeader
              assignedSchool={assignedSchool}
              guruList={profilGuruList}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddGuruModal}
                className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Data Guru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplateForTarget('profil-guru');
                  onNotify('Template Excel Profil Guru berhasil diunduh.');
                }}
                className="min-h-[40px] px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Template Excel</span>
              </button>
            </div>
          </div>

          <section className="glass-panel rounded-2xl overflow-hidden print-surface">
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Daftar Data Guru
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    Menampilkan {filteredGuru.length} dari {profilGuruList.length} guru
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
                      value={grSearch}
                      onChange={(e) => setGrSearch(e.target.value)}
                      placeholder="Cari nama, NIP, sekolah, TTL..."
                      className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianExcel(
                        `profil-guru-selaawi-${getTodayIso()}.xlsx`,
                        'PROFIL GURU',
                        'DAFTAR PROFIL GURU — KECAMATAN SELAAWI',
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan Terakhir',
                          'Tahun Sertifikasi',
                        ],
                        filteredGuru.map((g, idx) => [
                          String(idx + 1),
                          g.nama,
                          g.nip,
                          g.asalSekolah ?? '',
                          g.tempatTanggalLahir,
                          g.status,
                          g.agama,
                          g.jenisPtk,
                          g.pendidikanTerakhir,
                          g.tahunSertifikasi,
                        ]),
                        [5, 28, 22, 24, 24, 12, 12, 22, 18, 16]
                      )
                    }
                    disabled={filteredGuru.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <FileSpreadsheet
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianPdf(
                        `profil-guru-selaawi-${getTodayIso()}.pdf`,
                        'DAFTAR PROFIL GURU',
                        `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${filteredGuru.length} guru`,
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan',
                          'Th. Sertifikasi',
                        ],
                        filteredGuru.map((g, idx) => [
                          String(idx + 1),
                          g.nama,
                          g.nip || '-',
                          g.asalSekolah || '-',
                          g.tempatTanggalLahir || '-',
                          g.status,
                          g.agama,
                          g.jenisPtk,
                          g.pendidikanTerakhir,
                          g.tahunSertifikasi || '-',
                        ]),
                        [1, 3, 4, 7]
                      )
                    }
                    disabled={filteredGuru.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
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
                    disabled={filteredGuru.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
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
                  ref={grStatusPill.containerRef}
                  className="relative inline-flex items-center p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={grStatusPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  {(['semua', 'ASN', 'Non ASN'] as const).map((st) => (
                    <button
                      key={st}
                      ref={grStatusPill.setItemRef(st)}
                      type="button"
                      onClick={() => setGrStatusFilter(st)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                        grStatusFilter === st
                          ? `${grStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua Status' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Asal Sekolah Guru"
                  value={grSekolahFilter}
                  onChange={(e) => setGrSekolahFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none max-w-[200px]"
                >
                  <option value="semua">Semua Sekolah</option>
                  {availableGuruSekolah.map((sek) => (
                    <option key={sek} value={sek}>
                      {sek}
                    </option>
                  ))}
                  {profilGuruList.some((g) => !g.asalSekolah?.trim()) && (
                    <option value="__kosong__">Belum Diisi Sekolah</option>
                  )}
                </select>

                <select
                  aria-label="Filter Agama Guru"
                  value={grAgamaFilter}
                  onChange={(e) => setGrAgamaFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Agama</option>
                  {availableGuruAgama.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Jenis PTK"
                  value={grJenisPtkFilter}
                  onChange={(e) => setGrJenisPtkFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Jenis PTK</option>
                  {availableGuruJenisPtk.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Pendidikan Terakhir"
                  value={grPendidikanFilter}
                  onChange={(e) => setGrPendidikanFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pendidikan</option>
                  {availableGuruPendidikan.map((pend) => (
                    <option key={pend} value={pend}>
                      {pend}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Tahun Sertifikasi"
                  value={grSertifikasiFilter}
                  onChange={(e) => setGrSertifikasiFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Sertifikasi</option>
                  <option value="sudah">Sudah Sertifikasi</option>
                  <option value="belum">Belum Sertifikasi</option>
                  {availableSertifikasiYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Tahun {yr}
                    </option>
                  ))}
                </select>

                {grHasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetGuruFilters}
                    className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredGuru.length > 0 ? (
              <TopScrollArea
                className="max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible"
                hasVerticalScroll
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-20 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                    <tr className="border-b border-slate-200 dark:border-[#4B6073] text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama</th>
                      <th className="py-3 px-4 font-semibold">NIP</th>
                      <th className="py-3 px-4 font-semibold">Asal Sekolah</th>
                      <th className="py-3 px-4 font-semibold">Tempat Tanggal Lahir</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Agama</th>
                      <th className="py-3 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-3 px-4 font-semibold">Pendidikan Terakhir</th>
                      <th className="py-3 px-4 font-semibold">Th. Sertifikasi</th>
                      <th className="py-3 px-4 font-semibold text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#4B6073]">
                    {filteredGuru.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.nama}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.asalSekolah || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tempatTanggalLahir || '—'}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.agama}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.jenisPtk}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.pendidikanTerakhir}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tahunSertifikasi || '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'guru', item })}
                            aria-label={`Lihat detail data guru ${item.nama}`}
                            title="Lihat Detail"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditGuru(item)}
                            aria-label={`Edit data guru ${item.nama}`}
                            title="Edit"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-1"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilGuru(item.id)}
                            aria-label={`Hapus data guru ${item.nama}`}
                            title="Hapus"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TopScrollArea>
            ) : profilGuruList.length === 0 && isCloudSchoolOperator ? (
              <div className="py-10 px-6 text-center max-w-lg mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-black dark:text-white">
                    Belum Ada Data Guru untuk {assignedSchool}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tambahkan data guru ASN maupun Non-ASN sekolah Anda untuk diajukan ke data resmi Dinas Pendidikan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddGuruModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajukan Data Guru</span>
                  </button>
                  {onOpenDaftar1 && (
                    <button
                      type="button"
                      onClick={() => onOpenDaftar1('guru')}
                      className="min-h-[38px] px-4 py-2 glass-btn-secondary text-black dark:text-white rounded-xl text-xs font-semibold"
                    >
                      Buka Daftar 1 Guru
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {profilGuruList.length > 0
                  ? 'Tidak ada data guru yang sesuai dengan filter.'
                  : 'Belum ada data guru yang tersimpan.'}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PROFIL TENDIK */}
      {activeTab === 'profil-tendik' && (
        <div className="space-y-4">
          {assignedSchool && (
            <SchoolProfilTendikSummaryHeader
              assignedSchool={assignedSchool}
              tendikList={profilTendikList}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openAddTendikModal}
                className="min-h-[40px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Data Tendik</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplateForTarget('profil-tendik');
                  onNotify('Template Excel Profil Tendik berhasil diunduh.');
                }}
                className="min-h-[40px] px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Template Excel</span>
              </button>
            </div>
          </div>

          <section className="glass-panel rounded-2xl overflow-hidden print-surface">
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-2.5 sm:space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Daftar Tendik
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    Menampilkan {filteredTendik.length} dari {profilTendikList.length} tenaga kependidikan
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
                      value={tdSearch}
                      onChange={(e) => setTdSearch(e.target.value)}
                      placeholder="Cari nama, NIP, sekolah, PTK..."
                      className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianExcel(
                        `profil-tendik-selaawi-${getTodayIso()}.xlsx`,
                        'PROFIL TENDIK',
                        'DAFTAR PROFIL TENAGA KEPENDIDIKAN — KECAMATAN SELAAWI',
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan Terakhir',
                        ],
                        filteredTendik.map((t, idx) => [
                          String(idx + 1),
                          t.nama,
                          t.nip,
                          t.asalSekolah ?? '',
                          t.tempatTanggalLahir,
                          t.status,
                          t.agama,
                          t.jenisPtk,
                          t.pendidikanTerakhir,
                        ]),
                        [5, 28, 22, 24, 24, 12, 12, 24, 18]
                      )
                    }
                    disabled={filteredTendik.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
                  >
                    <FileSpreadsheet
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadKepegawaianPdf(
                        `profil-tendik-selaawi-${getTodayIso()}.pdf`,
                        'DAFTAR PROFIL TENAGA KEPENDIDIKAN',
                        `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · ${filteredTendik.length} tendik`,
                        [
                          'No',
                          'Nama',
                          'NIP',
                          'Asal Sekolah',
                          'Tempat Tanggal Lahir',
                          'Status',
                          'Agama',
                          'Jenis PTK',
                          'Pendidikan Terakhir',
                        ],
                        filteredTendik.map((t, idx) => [
                          String(idx + 1),
                          t.nama,
                          t.nip || '-',
                          t.asalSekolah || '-',
                          t.tempatTanggalLahir || '-',
                          t.status,
                          t.agama,
                          t.jenisPtk,
                          t.pendidikanTerakhir,
                        ]),
                        [1, 3, 4, 7]
                      )
                    }
                    disabled={filteredTendik.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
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
                    disabled={filteredTendik.length === 0}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl disabled:opacity-40"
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
                  ref={tdStatusPill.containerRef}
                  className="relative inline-flex items-center p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={tdStatusPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  {(['semua', 'ASN', 'Non ASN'] as const).map((st) => (
                    <button
                      key={st}
                      ref={tdStatusPill.setItemRef(st)}
                      type="button"
                      onClick={() => setTdStatusFilter(st)}
                      className={`relative z-10 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                        tdStatusFilter === st
                          ? `${tdStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua Status' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Asal Sekolah Tendik"
                  value={tdSekolahFilter}
                  onChange={(e) => setTdSekolahFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none max-w-[200px]"
                >
                  <option value="semua">Semua Sekolah</option>
                  {availableTendikSekolah.map((sek) => (
                    <option key={sek} value={sek}>
                      {sek}
                    </option>
                  ))}
                  {profilTendikList.some((t) => !t.asalSekolah?.trim()) && (
                    <option value="__kosong__">Belum Diisi Sekolah</option>
                  )}
                </select>

                <select
                  aria-label="Filter Agama Tendik"
                  value={tdAgamaFilter}
                  onChange={(e) => setTdAgamaFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Agama</option>
                  {availableTendikAgama.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Jenis PTK Tendik"
                  value={tdJenisPtkFilter}
                  onChange={(e) => setTdJenisPtkFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Jenis PTK</option>
                  {availableTendikJenisPtk.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Pendidikan Terakhir Tendik"
                  value={tdPendidikanFilter}
                  onChange={(e) => setTdPendidikanFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pendidikan</option>
                  {availableTendikPendidikan.map((pend) => (
                    <option key={pend} value={pend}>
                      {pend}
                    </option>
                  ))}
                </select>

                {tdHasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetTendikFilters}
                    className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredTendik.length > 0 ? (
              <TopScrollArea
                className="max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible"
                hasVerticalScroll
              >
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="sticky top-0 z-20 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                    <tr className="border-b border-slate-200 dark:border-[#4B6073] text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama</th>
                      <th className="py-3 px-4 font-semibold">NIP</th>
                      <th className="py-3 px-4 font-semibold">Asal Sekolah</th>
                      <th className="py-3 px-4 font-semibold">Tempat Tanggal Lahir</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Agama</th>
                      <th className="py-3 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-3 px-4 font-semibold">Pendidikan Terakhir</th>
                      <th className="py-3 px-4 font-semibold text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#4B6073]">
                    {filteredTendik.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.nama}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.asalSekolah || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tempatTanggalLahir || '—'}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.agama}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.jenisPtk}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.pendidikanTerakhir}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'tendik', item })}
                            aria-label={`Lihat detail data tendik ${item.nama}`}
                            title="Lihat Detail"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditTendik(item)}
                            aria-label={`Edit data tendik ${item.nama}`}
                            title="Edit"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg ml-1"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilTendik(item.id)}
                            aria-label={`Hapus data tendik ${item.nama}`}
                            title="Hapus"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TopScrollArea>
            ) : profilTendikList.length === 0 && isCloudSchoolOperator ? (
              <div className="py-10 px-6 text-center max-w-lg mx-auto space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-black dark:text-white">
                    Belum Ada Data Tendik untuk {assignedSchool}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tambahkan data tenaga kependidikan (Operator, Penjaga, Pustakawan, atau Administrasi) untuk diverifikasi Admin Utama.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openAddTendikModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajukan Data Tendik</span>
                  </button>
                  {onOpenDaftar1 && (
                    <button
                      type="button"
                      onClick={() => onOpenDaftar1('tendik')}
                      className="min-h-[38px] px-4 py-2 glass-btn-secondary text-black dark:text-white rounded-xl text-xs font-semibold"
                    >
                      Buka Daftar 1 Tendik
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                {profilTendikList.length > 0
                  ? 'Tidak ada data tendik yang sesuai dengan filter.'
                  : 'Belum ada data tendik yang tersimpan.'}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: MASA KERJA & PENSIUN ASN */}
      {activeTab === 'masa-pensiun' && (
        <MasaKerjaPensiunPanel
          profilSekolahList={profilSekolahList}
          profilGuruList={profilGuruList}
          profilTendikList={profilTendikList}
          onViewDetailSekolah={(item) => setDetailTarget({ type: 'sekolah', item })}
          onViewDetailGuru={(item) => setDetailTarget({ type: 'guru', item })}
          onViewDetailTendik={(item) => setDetailTarget({ type: 'tendik', item })}
          onEditSekolah={handleEditSekolah}
          onEditGuru={handleEditGuru}
          onEditTendik={handleEditTendik}
        />
      )}
      </div>

      {/* POP-UP MODAL: PROFIL SEKOLAH */}
      {sekolahModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-sekolah-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto"
          >
            <div className="w-full max-w-3xl glass-panel rounded-2xl p-6 my-auto shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
                <div>
                  <h3
                    id="modal-sekolah-title"
                    className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
                  >
                    {editingSekolahId ? 'Edit Profil Sekolah' : 'Tambah Profil Sekolah'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Isian data identitas sekolah: Nama Sekolah, NPSN, Status, Kepala Sekolah, Status Kepala Sekolah, Golongan/Jabatan, Gugus, Nama Pengawas, NIP Pengawas, dan Alamat
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeSekolahModal}
                  aria-label="Tutup formulir profil sekolah"
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSekolahSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-5">
                  <label
                    htmlFor="sk-nama"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Nama Sekolah
                  </label>
                  <input
                    id="sk-nama"
                    type="text"
                    list={assignedSchool ? undefined : 'kepegawaian-school-presets'}
                    required
                    readOnly={Boolean(assignedSchool)}
                    autoFocus={!assignedSchool}
                    value={assignedSchool ?? skNama}
                    onChange={(e) => {
                      if (!assignedSchool) handleSekolahNameChange(e.target.value);
                    }}
                    placeholder="Contoh: SDN 1 Selaawi"
                    className={`w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 ${
                      assignedSchool ? 'opacity-80 cursor-not-allowed' : ''
                    }`}
                  />
                  <datalist id="kepegawaian-school-presets">
                    {schoolSuggestions.map((nama) => (
                      <option key={nama} value={nama} />
                    ))}
                  </datalist>
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="sk-npsn"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    NPSN <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="sk-npsn"
                    type="text"
                    required
                    value={skNpsn}
                    onChange={(e) => setSkNpsn(e.target.value)}
                    placeholder="Contoh: 20226702"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sk-status"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Status
                  </label>
                  <select
                    id="sk-status"
                    value={skStatus}
                    onChange={(e) => setSkStatus(e.target.value as 'Negeri' | 'Swasta')}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    <option value="Negeri">Negeri</option>
                    <option value="Swasta">Swasta</option>
                  </select>
                </div>

                <div className="md:col-span-6">
                  <label
                    htmlFor="sk-kepsek"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Nama Kepala Sekolah <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="sk-kepsek"
                    type="text"
                    required
                    value={skKepsek}
                    onChange={(e) => setSkKepsek(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-6">
                  <label
                    htmlFor="sk-nip-kepsek"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    NIP Kepala Sekolah{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      (18 digit angka / kosong / -)
                    </span>
                  </label>
                  <input
                    id="sk-nip-kepsek"
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={skNipKepsek}
                    onChange={(e) => setSkNipKepsek(sanitizeNipInput(e.target.value))}
                    placeholder="18 digit angka atau isi -"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="sk-status-kepsek"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Status Kepala Sekolah
                  </label>
                  <select
                    id="sk-status-kepsek"
                    value={skStatusKepsek}
                    onChange={(e) => setSkStatusKepsek(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {skStatusKepsek &&
                      !STATUS_KEPALA_SEKOLAH_OPTIONS.includes(
                        skStatusKepsek as (typeof STATUS_KEPALA_SEKOLAH_OPTIONS)[number]
                      ) && <option value={skStatusKepsek}>{skStatusKepsek}</option>}
                    {STATUS_KEPALA_SEKOLAH_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-5">
                  <label
                    htmlFor="sk-golongan-jabatan"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Golongan/Jabatan
                  </label>
                  <select
                    id="sk-golongan-jabatan"
                    value={skGolonganJabatan}
                    onChange={(e) => setSkGolonganJabatan(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {skGolonganJabatan &&
                      !GOLONGAN_JABATAN_OPTIONS.includes(
                        skGolonganJabatan as (typeof GOLONGAN_JABATAN_OPTIONS)[number]
                      ) && <option value={skGolonganJabatan}>{skGolonganJabatan}</option>}
                    {GOLONGAN_JABATAN_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sk-gugus"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Gugus <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="sk-gugus"
                    type="text"
                    required
                    value={skGugus}
                    onChange={(e) => setSkGugus(e.target.value)}
                    placeholder="Gugus I"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sk-pengawas"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Nama Pengawas <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="sk-pengawas"
                    type="text"
                    required
                    value={skNamaPengawas}
                    onChange={(e) => setSkNamaPengawas(e.target.value)}
                    placeholder="Nama pengawas pembina"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sk-nip-pengawas"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    NIP Pengawas{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      (18 digit / -)
                    </span>
                  </label>
                  <input
                    id="sk-nip-pengawas"
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={skNipPengawas}
                    onChange={(e) => setSkNipPengawas(sanitizeNipInput(e.target.value))}
                    placeholder="18 digit angka atau isi -"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sk-alamat"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Alamat <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="sk-alamat"
                    type="text"
                    required
                    value={skAlamat}
                    onChange={(e) => setSkAlamat(e.target.value)}
                    placeholder="Alamat lengkap sekolah"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="sk-nominal-koran"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Besaran Koran / Bulan (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="sk-nominal-koran"
                    type="text"
                    inputMode="numeric"
                    required
                    value={skNominalKoran}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      setSkNominalKoran(digits ? formatRibuan(Number(digits)) : '');
                    }}
                    placeholder="Contoh: 185.000 (atau 0)"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-8 flex items-end">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 glass-inset rounded-xl px-3 py-2 w-full">
                    <span className="font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                      Satu Data Induk:
                    </span>{' '}
                    Perubahan nama, status, NPSN, dan tarif koran otomatis tersinkron ke Daftar 1 &amp; Rekap Penerimaan SD.
                  </p>
                </div>

                {skGolonganJabatan !== 'Non ASN' && (
                  <AsnSkFormSection
                    idPrefix="sk-kepsek"
                    title="Data SK &amp; Masa Kerja ASN Kepala Sekolah"
                    nipValue={skNipKepsek}
                    showGolonganSelect={false}
                    golonganValue={skGolonganJabatan}
                    tanggalLahir={skKepsekTglLahir}
                    onTanggalLahirChange={setSkKepsekTglLahir}
                    bup={skKepsekBup}
                    onBupChange={setSkKepsekBup}
                    tmtCpns={skKepsekTmtCpns}
                    onTmtCpnsChange={setSkKepsekTmtCpns}
                    tmtPns={skKepsekTmtPns}
                    onTmtPnsChange={setSkKepsekTmtPns}
                    tmtGolongan={skKepsekTmtGol}
                    onTmtGolonganChange={setSkKepsekTmtGol}
                    mkgTh={skKepsekMkgTh}
                    onMkgThChange={setSkKepsekMkgTh}
                    mkgBln={skKepsekMkgBln}
                    onMkgBlnChange={setSkKepsekMkgBln}
                    pmkTh={skKepsekPmkTh}
                    onPmkThChange={setSkKepsekPmkTh}
                    pmkBln={skKepsekPmkBln}
                    onPmkBlnChange={setSkKepsekPmkBln}
                    onAutoFillFromNip={() => {
                      const info = parseAsnNipInfo(skNipKepsek);
                      if (info.tanggalLahir) setSkKepsekTglLahir(info.tanggalLahir);
                      if (info.tmtPengangkatan) setSkKepsekTmtCpns(info.tmtPengangkatan);
                    }}
                  />
                )}

                <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
                  <button
                    type="button"
                    onClick={closeSekolahModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    {editingSekolahId ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{editingSekolahId ? 'Simpan Perubahan' : 'Simpan Profil Sekolah'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* POP-UP MODAL: PROFIL GURU */}
      {guruModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-guru-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto"
          >
            <div className="w-full max-w-3xl glass-panel rounded-2xl p-6 my-auto shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
                <div>
                  <h3
                    id="modal-guru-title"
                    className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
                  >
                    {editingGuruId ? 'Edit Data Guru' : 'Tambah Data Guru'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Nama, NIP, Tempat Tanggal Lahir, Status (ASN/Non ASN), Agama, Jenis PTK, Pendidikan Terakhir, dan Tahun Sertifikasi
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeGuruModal}
                  aria-label="Tutup formulir data guru"
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleGuruSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-4">
                  <label
                    htmlFor="gr-nama"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Nama <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="gr-nama"
                    type="text"
                    required
                    autoFocus
                    value={grNama}
                    onChange={(e) => setGrNama(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="gr-nip"
                    className="flex items-center justify-between text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    <span>
                      NIP{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        (kosong / -)
                      </span>
                    </span>
                    {/^\d+$/.test(grNip) && (
                      <span
                        className={`font-mono text-[10px] ${
                          grNip.length === 18
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#0A7B8A] dark:text-[#4BE3F2]'
                        }`}
                      >
                        {grNip.length}/18
                      </span>
                    )}
                  </label>
                  <input
                    id="gr-nip"
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={grNip}
                    onChange={(e) => setGrNip(sanitizeNipInput(e.target.value))}
                    placeholder="18 digit angka atau isi -"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="gr-asal-sekolah"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Asal Sekolah / Unit Kerja <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="gr-asal-sekolah"
                    type="text"
                    required
                    list={assignedSchool ? undefined : 'kepegawaian-school-presets'}
                    readOnly={Boolean(assignedSchool)}
                    value={assignedSchool ?? grAsalSekolah}
                    onChange={(e) => {
                      if (!assignedSchool) setGrAsalSekolah(e.target.value);
                    }}
                    placeholder="Pilih / ketik nama sekolah"
                    className={`w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 ${
                      assignedSchool ? 'opacity-80 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="gr-tempat-lahir"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Tempat Lahir <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="gr-tempat-lahir"
                    type="text"
                    required
                    value={grTempatLahir}
                    onChange={(e) => setGrTempatLahir(e.target.value)}
                    placeholder="Contoh: Garut"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="gr-tanggal-lahir"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Tanggal Lahir <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="gr-tanggal-lahir"
                      type="date"
                      required
                      value={grTglLahir}
                      onChange={(e) => setGrTglLahir(e.target.value)}
                      onClick={() => openDatePickerById('gr-tanggal-lahir')}
                      className="w-full min-h-[40px] pl-3 pr-9 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => openDatePickerById('gr-tanggal-lahir')}
                      aria-label="Buka kalender tanggal lahir guru"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0A7B8A] dark:text-slate-400 dark:hover:text-[#4BE3F2] cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="gr-status"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="gr-status"
                    required
                    value={grStatus}
                    onChange={(e) => setGrStatus(e.target.value as KepegawaianStatus)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    <option value="ASN">ASN</option>
                    <option value="Non ASN">Non ASN</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="gr-agama"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Agama <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="gr-agama"
                    required
                    value={grAgama}
                    onChange={(e) => setGrAgama(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {AGAMA_OPTIONS.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="gr-ptk"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Jenis PTK <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="gr-ptk"
                    required
                    value={grJenisPtk}
                    onChange={(e) => setGrJenisPtk(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {JENIS_PTK_GURU_OPTIONS.map((ptk) => (
                      <option key={ptk} value={ptk}>
                        {ptk}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-6">
                  <label
                    htmlFor="gr-pendidikan"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Pendidikan Terakhir
                  </label>
                  <select
                    id="gr-pendidikan"
                    value={grPendidikan}
                    onChange={(e) => setGrPendidikan(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {PENDIDIKAN_GURU_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-6">
                  <label
                    htmlFor="gr-sertifikasi"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Tahun Sertifikasi <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="gr-sertifikasi"
                    type="text"
                    required
                    value={grSertifikasi}
                    onChange={(e) => setGrSertifikasi(e.target.value)}
                    placeholder="Contoh: 2019 / Belum"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                {grStatus === 'ASN' && (
                  <AsnSkFormSection
                    idPrefix="gr"
                    title="Data SK &amp; Masa Kerja ASN Guru"
                    nipValue={grNip}
                    ttlText={formatTempatTanggalLahir(grTempatLahir, grTglLahir)}
                    showGolonganSelect
                    golonganValue={grGolongan}
                    onGolonganChange={setGrGolongan}
                    tanggalLahir={grTglLahir}
                    onTanggalLahirChange={setGrTglLahir}
                    bup={grBup}
                    onBupChange={setGrBup}
                    tmtCpns={grTmtCpns}
                    onTmtCpnsChange={setGrTmtCpns}
                    tmtPns={grTmtPns}
                    onTmtPnsChange={setGrTmtPns}
                    tmtGolongan={grTmtGol}
                    onTmtGolonganChange={setGrTmtGol}
                    mkgTh={grMkgTh}
                    onMkgThChange={setGrMkgTh}
                    mkgBln={grMkgBln}
                    onMkgBlnChange={setGrMkgBln}
                    pmkTh={grPmkTh}
                    onPmkThChange={setGrPmkTh}
                    pmkBln={grPmkBln}
                    onPmkBlnChange={setGrPmkBln}
                    onAutoFillFromNip={() => {
                      const info = parseAsnNipInfo(grNip);
                      if (info.tanggalLahir) setGrTglLahir(info.tanggalLahir);
                      if (info.tmtPengangkatan) setGrTmtCpns(info.tmtPengangkatan);
                    }}
                  />
                )}

                <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
                  <button
                    type="button"
                    onClick={closeGuruModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    {editingGuruId ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{editingGuruId ? 'Simpan Perubahan' : 'Simpan Data Guru'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* POP-UP MODAL: PROFIL TENDIK */}
      {tendikModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-tendik-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4 overflow-y-auto"
          >
            <div className="w-full max-w-3xl glass-panel rounded-2xl p-6 my-auto shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-[#4B6073]">
                <div>
                  <h3
                    id="modal-tendik-title"
                    className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
                  >
                    {editingTendikId ? 'Edit Data Tendik' : 'Tambah Data Tendik'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Nama, NIP, Tempat Tanggal Lahir, Status (ASN/Non ASN), Agama, Jenis PTK, dan Pendidikan Terakhir
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeTendikModal}
                  aria-label="Tutup formulir data tendik"
                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleTendikSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                <div className="md:col-span-4">
                  <label
                    htmlFor="td-nama"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Nama <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="td-nama"
                    type="text"
                    required
                    autoFocus
                    value={tdNama}
                    onChange={(e) => setTdNama(e.target.value)}
                    placeholder="Nama lengkap tendik"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="td-nip"
                    className="flex items-center justify-between text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    <span>
                      NIP{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        (kosong / -)
                      </span>
                    </span>
                    {/^\d+$/.test(tdNip) && (
                      <span
                        className={`font-mono text-[10px] ${
                          tdNip.length === 18
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#0A7B8A] dark:text-[#4BE3F2]'
                        }`}
                      >
                        {tdNip.length}/18
                      </span>
                    )}
                  </label>
                  <input
                    id="td-nip"
                    type="text"
                    inputMode="numeric"
                    maxLength={18}
                    value={tdNip}
                    onChange={(e) => setTdNip(sanitizeNipInput(e.target.value))}
                    placeholder="18 digit angka atau isi -"
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="td-asal-sekolah"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Asal Sekolah / Unit Kerja <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="td-asal-sekolah"
                    type="text"
                    required
                    list={assignedSchool ? undefined : 'kepegawaian-school-presets'}
                    readOnly={Boolean(assignedSchool)}
                    value={assignedSchool ?? tdAsalSekolah}
                    onChange={(e) => {
                      if (!assignedSchool) setTdAsalSekolah(e.target.value);
                    }}
                    placeholder="Pilih / ketik nama sekolah"
                    className={`w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 ${
                      assignedSchool ? 'opacity-80 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="td-tempat-lahir"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Tempat Lahir <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="td-tempat-lahir"
                    type="text"
                    required
                    value={tdTempatLahir}
                    onChange={(e) => setTdTempatLahir(e.target.value)}
                    placeholder="Contoh: Garut"
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  />
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="td-tanggal-lahir"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Tanggal Lahir <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="td-tanggal-lahir"
                      type="date"
                      required
                      value={tdTglLahir}
                      onChange={(e) => setTdTglLahir(e.target.value)}
                      onClick={() => openDatePickerById('td-tanggal-lahir')}
                      className="w-full min-h-[40px] pl-3 pr-9 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => openDatePickerById('td-tanggal-lahir')}
                      aria-label="Buka kalender tanggal lahir tendik"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0A7B8A] dark:text-slate-400 dark:hover:text-[#4BE3F2] cursor-pointer"
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="td-status"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="td-status"
                    required
                    value={tdStatus}
                    onChange={(e) => setTdStatus(e.target.value as KepegawaianStatus)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    <option value="ASN">ASN</option>
                    <option value="Non ASN">Non ASN</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="td-agama"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Agama <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="td-agama"
                    required
                    value={tdAgama}
                    onChange={(e) => setTdAgama(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {AGAMA_OPTIONS.map((ag) => (
                      <option key={ag} value={ag}>
                        {ag}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="td-ptk"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Jenis PTK <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="td-ptk"
                    required
                    value={tdJenisPtk}
                    onChange={(e) => setTdJenisPtk(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {JENIS_PTK_TENDIK_OPTIONS.map((ptk) => (
                      <option key={ptk} value={ptk}>
                        {ptk}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label
                    htmlFor="td-pendidikan"
                    className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                  >
                    Pendidikan Terakhir <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="td-pendidikan"
                    required
                    value={tdPendidikan}
                    onChange={(e) => setTdPendidikan(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                  >
                    {PENDIDIKAN_TENDIK_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                {tdStatus === 'ASN' && (
                  <AsnSkFormSection
                    idPrefix="td"
                    title="Data SK &amp; Masa Kerja ASN Tendik"
                    nipValue={tdNip}
                    ttlText={formatTempatTanggalLahir(tdTempatLahir, tdTglLahir)}
                    showGolonganSelect
                    golonganValue={tdGolongan}
                    onGolonganChange={setTdGolongan}
                    tanggalLahir={tdTglLahir}
                    onTanggalLahirChange={setTdTglLahir}
                    bup={tdBup}
                    onBupChange={setTdBup}
                    tmtCpns={tdTmtCpns}
                    onTmtCpnsChange={setTdTmtCpns}
                    tmtPns={tdTmtPns}
                    onTmtPnsChange={setTdTmtPns}
                    tmtGolongan={tdTmtGol}
                    onTmtGolonganChange={setTdTmtGol}
                    mkgTh={tdMkgTh}
                    onMkgThChange={setTdMkgTh}
                    mkgBln={tdMkgBln}
                    onMkgBlnChange={setTdMkgBln}
                    pmkTh={tdPmkTh}
                    onPmkThChange={setTdPmkTh}
                    pmkBln={tdPmkBln}
                    onPmkBlnChange={setTdPmkBln}
                    onAutoFillFromNip={() => {
                      const info = parseAsnNipInfo(tdNip);
                      if (info.tanggalLahir) setTdTglLahir(info.tanggalLahir);
                      if (info.tmtPengangkatan) setTdTmtCpns(info.tmtPengangkatan);
                    }}
                  />
                )}

                <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
                  <button
                    type="button"
                    onClick={closeTendikModal}
                    className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-2 glass-btn-primary rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    {editingTendikId ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{editingTendikId ? 'Simpan Perubahan' : 'Simpan Data Tendik'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
      {/* Datalist Sekolah Bersama untuk Profil Sekolah, Guru, & Tendik */}
      <datalist id="kepegawaian-school-presets">
        {schoolSuggestions.map((nama) => (
          <option key={nama} value={nama} />
        ))}
      </datalist>

      {/* POP-UP DETAIL INFORMASI (VIEW) */}
      <KepegawaianDetailModal
        detail={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEditSekolah={handleEditSekolah}
        onEditGuru={handleEditGuru}
        onEditTendik={handleEditTendik}
      />
    </div>
  );
}
