import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudUpload,
  Download,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';
import { normalizeSchoolKey } from '../utils/schoolMasterSync';
import type {
  ApprovalActionType,
  ApprovalEntityType,
  ApprovalStatus,
  SchoolChangeRequestRow,
} from '../utils/supabaseMultiSchool';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

interface SchoolApprovalQueuePanelProps {
  isAdmin: boolean;
  assignedSchool?: string | null;
  requests: SchoolChangeRequestRow[];
  loading?: boolean;
  syncingCloud?: boolean;
  schemaMissing?: boolean;
  onRefresh: () => void;
  onApprove?: (req: SchoolChangeRequestRow, note: string) => Promise<void>;
  onReject?: (req: SchoolChangeRequestRow, note: string) => Promise<void>;
  onBulkReview?: (
    reqs: SchoolChangeRequestRow[],
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onCancelPending?: (req: SchoolChangeRequestRow) => Promise<void>;
  onPublishAllToCloud?: () => Promise<void>;
}

const FIELD_LABELS: Record<string, string> = {
  namaSekolah: 'Nama Sekolah',
  npsn: 'NPSN',
  status: 'Status',
  statusSekolah: 'Status Sekolah (N/S)',
  noIzinOperasional: 'No. Izin Operasional',
  thPendirian: 'Tahun Pendirian',
  bulan: 'Bulan Laporan',
  tahun: 'Tahun Laporan',
  tanggalInput: 'Tanggal Input',
  kelasJenisKelamin: 'Rincian Kelas (L/P)',
  usia: 'Kelompok Usia (L/P)',
  rombel: 'Jumlah Rombel',
  abk: 'Peserta Didik ABK',
  lulusanThSebelumnya: 'Lulusan Th. Sebelumnya',
  melanjutkan: 'Melanjutkan',
  keluar: 'Mutasi / Keluar',
  statusAsn: 'Status ASN',
  statusNonAsn: 'Status Non-ASN',
  pendidikan: 'Pendidikan Terakhir',
  sertifikasi: 'Sertifikasi Guru',
  namaKepalaSekolah: 'Nama Kepala Sekolah',
  nipKepalaSekolah: 'NIP Kepala Sekolah',
  statusKepalaSekolah: 'Status Kepala Sekolah',
  golonganJabatan: 'Golongan / Jabatan',
  gugus: 'Gugus',
  namaPengawas: 'Nama Pengawas',
  nipPengawas: 'NIP Pengawas',
  alamat: 'Alamat Sekolah',
  kepsekTanggalLahir: 'Tgl Lahir Kepsek',
  kepsekBup: 'BUP Kepsek',
  kepsekTmtCpns: 'TMT CPNS Kepsek',
  kepsekTmtPns: 'TMT PNS Kepsek',
  kepsekTmtGolongan: 'TMT Golongan Kepsek',
  nama: 'Nama Lengkap',
  nip: 'NIP / NI PPPK',
  asalSekolah: 'Asal Sekolah',
  tempatTanggalLahir: 'Tempat, Tanggal Lahir',
  agama: 'Agama',
  jenisPtk: 'Jenis PTK',
  pendidikanTerakhir: 'Pendidikan Terakhir',
  tahunSertifikasi: 'Tahun Sertifikasi',
  tanggalLahir: 'Tanggal Lahir',
  bup: 'BUP (Usia Pensiun)',
  tmtCpns: 'TMT CPNS',
  tmtPns: 'TMT PNS',
  golongan: 'Golongan / Ruang',
  tmtGolonganTerakhir: 'TMT Golongan Terakhir',
  mkgSkTahun: 'MKG SK (Tahun)',
  mkgSkBulan: 'MKG SK (Bulan)',
  pmkTahun: 'PMK (Tahun)',
  pmkBulan: 'PMK (Bulan)',
};

const IGNORED_DIFF_KEYS = new Set(['id']);

function summarizeNestedDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  if (typeof val !== 'object') return String(val);

  const obj = val as Record<string, unknown>;
  if (typeof obj.l === 'number' && typeof obj.p === 'number') {
    return `${obj.l} L / ${obj.p} P`;
  }

  const parts: string[] = [];
  for (const [k, sub] of Object.entries(obj)) {
    if (typeof sub === 'number') {
      if (sub > 0) parts.push(`${k}: ${sub}`);
    } else if (sub && typeof sub === 'object') {
      const rec = sub as Record<string, unknown>;
      if (typeof rec.l === 'number' && typeof rec.p === 'number') {
        if (rec.l > 0 || rec.p > 0) {
          parts.push(`${k}: ${rec.l}L/${rec.p}P`);
        }
      } else if (
        rec.asn &&
        rec.nonAsn &&
        typeof rec.asn === 'object' &&
        typeof rec.nonAsn === 'object'
      ) {
        const a = rec.asn as Record<string, number>;
        const n = rec.nonAsn as Record<string, number>;
        const totalAsn = (a.l ?? 0) + (a.p ?? 0);
        const totalNon = (n.l ?? 0) + (n.p ?? 0);
        if (totalAsn > 0 || totalNon > 0) {
          parts.push(`${k}: ASN ${totalAsn}, Non-ASN ${totalNon}`);
        }
      }
    }
  }
  return parts.length > 0 ? parts.join(' · ') : 'Semua 0';
}

function formatFieldValue(val: unknown): string {
  return summarizeNestedDiffValue(val);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getEntityLabel(entity: ApprovalEntityType): string {
  switch (entity) {
    case 'profil_sekolah':
      return 'Profil Sekolah';
    case 'profil_guru':
      return 'Profil Guru';
    case 'profil_tendik':
      return 'Profil Tendik';
    case 'daftar1_siswa':
      return 'Daftar 1 Siswa';
    case 'daftar1_guru':
      return 'Daftar 1 Guru';
    case 'daftar1_tendik':
      return 'Daftar 1 Tendik';
  }
}

function getActionMeta(action: ApprovalActionType): {
  label: string;
  badgeClass: string;
} {
  switch (action) {
    case 'create':
      return {
        label: 'Tambah Baru',
        badgeClass:
          'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      };
    case 'update':
      return {
        label: 'Perubahan Data',
        badgeClass:
          'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    case 'delete':
      return {
        label: 'Hapus Data',
        badgeClass:
          'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      };
  }
}

function getStatusMeta(status: ApprovalStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'pending':
      return {
        label: 'Menunggu Konfirmasi',
        badgeClass:
          'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35',
      };
    case 'approved':
      return {
        label: 'Disetujui Admin',
        badgeClass:
          'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
      };
    case 'rejected':
      return {
        label: 'Ditolak Admin',
        badgeClass:
          'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
      };
  }
}

interface DiffEntry {
  key: string;
  label: string;
  beforeVal: string;
  afterVal: string;
  changed: boolean;
}

function computeDiffEntries(req: SchoolChangeRequestRow): DiffEntry[] {
  const before = req.beforeData ?? {};
  const after = req.afterData ?? {};
  const allKeys = Array.from(
    new Set([...Object.keys(before), ...Object.keys(after)])
  ).filter((k) => !IGNORED_DIFF_KEYS.has(k));

  const orderedKeys = [
    ...Object.keys(FIELD_LABELS).filter((k) => allKeys.includes(k)),
    ...allKeys.filter((k) => !(k in FIELD_LABELS)),
  ];

  const entries: DiffEntry[] = [];
  for (const key of orderedKeys) {
    const bStr = formatFieldValue(before[key]);
    const aStr = formatFieldValue(after[key]);
    if (req.action === 'create' && aStr === '—') continue;
    if (req.action === 'delete' && bStr === '—') continue;
    const changed = req.action === 'update' ? bStr !== aStr : true;
    entries.push({
      key,
      label: FIELD_LABELS[key] ?? key,
      beforeVal: bStr,
      afterVal: aStr,
      changed,
    });
  }

  if (req.action === 'update') {
    const changedOnly = entries.filter((e) => e.changed);
    return changedOnly.length > 0 ? changedOnly : entries;
  }

  return entries;
}

export function SchoolApprovalQueuePanel({
  isAdmin,
  assignedSchool = null,
  requests,
  loading = false,
  syncingCloud = false,
  schemaMissing = false,
  onRefresh,
  onApprove,
  onReject,
  onBulkReview,
  onCancelPending,
  onPublishAllToCloud,
}: SchoolApprovalQueuePanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>(
    isAdmin ? 'pending' : 'all'
  );
  const [schoolFilter, setSchoolFilter] = useState<string>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [publishingCloud, setPublishingCloud] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkNote, setBulkNote] = useState('');
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [confirmBulkDecision, setConfirmBulkDecision] = useState<'approved' | 'rejected' | null>(null);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [defaultCollapsed, setDefaultCollapsed] = useState(false);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === 'pending') pending++;
      else if (r.status === 'approved') approved++;
      else if (r.status === 'rejected') rejected++;
    }
    return { pending, approved, rejected, total: requests.length };
  }, [requests]);

  const statusPill = useSlidingPill<'all' | ApprovalStatus>(statusFilter, [
    counts.pending,
    counts.approved,
    counts.rejected,
    counts.total,
  ]);

  const schoolOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const preset of DAFTAR1_SCHOOL_PRESETS) {
      map.set(normalizeSchoolKey(preset.namaSekolah), preset.namaSekolah);
    }
    for (const req of requests) {
      if (req.schoolName.trim()) {
        map.set(normalizeSchoolKey(req.schoolName), req.schoolName);
      }
    }
    return Array.from(map.values());
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'all' && req.status !== statusFilter) return false;
      if (
        isAdmin &&
        schoolFilter !== 'semua' &&
        normalizeSchoolKey(req.schoolName) !== normalizeSchoolKey(schoolFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return `${req.schoolName} ${req.targetLabel} ${req.requestedByEmail} ${req.reviewNote} ${getEntityLabel(req.entityType)}`
        .toLowerCase()
        .includes(q);
    });
  }, [requests, statusFilter, isAdmin, schoolFilter, searchQuery]);

  const visiblePendingRequests = useMemo(
    () => filteredRequests.filter((r) => r.status === 'pending'),
    [filteredRequests]
  );

  const selectedPendingRequests = useMemo(() => {
    const idSet = new Set(selectedIds);
    return visiblePendingRequests.filter((r) => idSet.has(r.id));
  }, [visiblePendingRequests, selectedIds]);

  const allVisiblePendingSelected =
    visiblePendingRequests.length > 0 &&
    selectedPendingRequests.length === visiblePendingRequests.length;

  const isCardCollapsed = (id: string) =>
    Object.prototype.hasOwnProperty.call(collapsedMap, id)
      ? collapsedMap[id]
      : defaultCollapsed;

  const toggleCardCollapsed = (id: string) => {
    setCollapsedMap((prev) => {
      const current = Object.prototype.hasOwnProperty.call(prev, id)
        ? prev[id]
        : defaultCollapsed;
      return { ...prev, [id]: !current };
    });
  };

  const allVisibleCollapsed =
    filteredRequests.length > 0 &&
    filteredRequests.every((req) => isCardCollapsed(req.id));

  const handleToggleAllCollapsed = () => {
    const nextCollapsed = !allVisibleCollapsed;
    setDefaultCollapsed(nextCollapsed);
    setCollapsedMap({});
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllPending = () => {
    if (allVisiblePendingSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visiblePendingRequests.map((r) => r.id));
    }
  };

  const handleExecuteBulkReview = async (decision: 'approved' | 'rejected') => {
    if (!onBulkReview || selectedPendingRequests.length === 0) return;
    setBulkProcessing(true);
    try {
      await onBulkReview(selectedPendingRequests, decision, bulkNote.trim());
      setSelectedIds([]);
      setBulkNote('');
      setConfirmBulkDecision(null);
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Waktu Pengajuan',
      'Sekolah',
      'Jenis Data',
      'Aksi',
      'Sasaran',
      'Email Pengaju',
      'Status',
      'Peninjau',
      'Waktu Tinjau',
      'Catatan Admin',
    ];
    const rows = filteredRequests.map((req) =>
      [
        escapeCsvCell(new Date(req.createdAt).toLocaleString('id-ID')),
        escapeCsvCell(req.schoolName),
        escapeCsvCell(getEntityLabel(req.entityType)),
        escapeCsvCell(getActionMeta(req.action).label),
        escapeCsvCell(req.targetLabel || '-'),
        escapeCsvCell(req.requestedByEmail || '-'),
        escapeCsvCell(getStatusMeta(req.status).label),
        escapeCsvCell(req.reviewedByEmail || '-'),
        escapeCsvCell(
          req.reviewedAt ? new Date(req.reviewedAt).toLocaleString('id-ID') : '-'
        ),
        escapeCsvCell(req.reviewNote || '-'),
      ].join(',')
    );
    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'riwayat-persetujuan-29-sekolah.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDecision = async (
    req: SchoolChangeRequestRow,
    decision: 'approved' | 'rejected'
  ) => {
    const note = (noteDrafts[req.id] ?? '').trim();
    setBusyId(req.id);
    try {
      if (decision === 'approved' && onApprove) {
        await onApprove(req, note);
      } else if (decision === 'rejected' && onReject) {
        await onReject(req, note);
      }
      setSelectedIds((prev) => prev.filter((id) => id !== req.id));
      setNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[req.id];
        return next;
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (req: SchoolChangeRequestRow) => {
    if (!onCancelPending) return;
    setBusyId(req.id);
    try {
      await onCancelPending(req);
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async () => {
    if (!onPublishAllToCloud) return;
    setPublishingCloud(true);
    try {
      await onPublishAllToCloud();
    } finally {
      setPublishingCloud(false);
    }
  };

  return (
    <div className="space-y-4">
      {schemaMissing && (
        <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle
            className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold">
              Skema 29 Sekolah &amp; Persetujuan Admin belum dijalankan di Supabase
            </p>
            <p className="leading-relaxed">
              Buka SQL Editor di Dashboard Supabase lalu jalankan ulang seluruh isi file{' '}
              <span className="font-mono font-semibold">supabase_schema.sql</span> agar
              antrian pengajuan sekolah dan pembatasan akses per sekolah aktif.
            </p>
          </div>
        </div>
      )}

      {/* Ringkasan & Tombol Aksi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Menunggu Persetujuan
          </p>
          <p className="font-display font-bold text-xl text-amber-600 dark:text-amber-400 tabular-nums mt-1">
            {counts.pending}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Disetujui
          </p>
          <p className="font-display font-bold text-xl text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
            {counts.approved}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Ditolak
          </p>
          <p className="font-display font-bold text-xl text-rose-600 dark:text-rose-400 tabular-nums mt-1">
            {counts.rejected}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Total Riwayat Pengajuan
          </p>
          <p className="font-display font-bold text-xl text-black dark:text-white tabular-nums mt-1">
            {counts.total}
          </p>
        </div>
      </div>

      {/* Filter & Aksi Sinkronisasi */}
      <section className="glass-panel rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#4B6073] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              {isAdmin
                ? 'Antrian Konfirmasi Perubahan Data 29 Sekolah'
                : `Status Pengajuan Perubahan Data — ${assignedSchool || 'Sekolah'}`}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? 'Setiap tambah, edit, atau hapus Profil Sekolah, Guru, Tendik, maupun Daftar 1 dari sekolah masuk ke sini sebelum diterapkan ke data resmi.'
                : 'Setiap pengajuan tambah, edit, atau hapus Profil Sekolah, Guru, Tendik, maupun Daftar 1 Anda akan tampil di data resmi setelah disetujui Admin Utama.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && onPublishAllToCloud && (
              <button
                type="button"
                onClick={() => void handlePublish()}
                disabled={publishingCloud || syncingCloud}
                className="min-h-[38px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                {publishingCloud ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {publishingCloud
                    ? 'Mempublikasikan...'
                    : 'Sinkronkan Data ke 29 Sekolah'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRequests.length === 0}
              className="min-h-[38px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading || syncingCloud}
              className="min-h-[38px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Baris Filter */}
        <div className="px-5 py-3 border-b border-slate-200/75 dark:border-[#4B6073] flex flex-wrap items-center justify-between gap-3 bg-slate-100/45 dark:bg-[#10161C]/35 backdrop-blur-sm">
          <div
            ref={statusPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={statusPill.pillStyle} roundedClass="rounded-lg" />
            {(
              [
                { id: 'pending', label: `Menunggu (${counts.pending})` },
                { id: 'approved', label: `Disetujui (${counts.approved})` },
                { id: 'rejected', label: `Ditolak (${counts.rejected})` },
                { id: 'all', label: `Semua (${counts.total})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                ref={statusPill.setItemRef(tab.id)}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                  statusFilter === tab.id
                    ? `${statusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <select
                aria-label="Filter Sekolah"
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
              >
                <option value="semua">Semua 29 Sekolah</option>
                {schoolOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama guru, sekolah..."
                className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
              />
            </div>

            {filteredRequests.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAllCollapsed}
                title={
                  allVisibleCollapsed
                    ? 'Bentangkan rincian semua pengajuan'
                    : 'Ringkas semua kartu pengajuan'
                }
                aria-expanded={!allVisibleCollapsed}
                className="min-h-[36px] px-3 py-1.5 rounded-xl glass-btn-secondary text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {allVisibleCollapsed ? (
                  <>
                    <ChevronDown
                      className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                      aria-hidden="true"
                    />
                    <span>Bentangkan Semua</span>
                  </>
                ) : (
                  <>
                    <ChevronUp
                      className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400"
                      aria-hidden="true"
                    />
                    <span>Ringkas Semua</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Bilah Persetujuan Massal (Khusus Admin jika ada antrian menunggu) */}
        {isAdmin && onBulkReview && visiblePendingRequests.length > 0 && (
          <div className="px-5 py-3 border-b border-slate-200/75 dark:border-[#4B6073] bg-[#0A7B8A]/10 dark:bg-[#173E49]/75 space-y-2.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-black dark:text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allVisiblePendingSelected}
                  onChange={toggleSelectAllPending}
                  className="w-4 h-4 rounded accent-[#0A7B8A]"
                />
                <span>
                  Pilih Semua Menunggu ({visiblePendingRequests.length})
                  {selectedPendingRequests.length > 0 &&
                    ` · ${selectedPendingRequests.length} terpilih`}
                </span>
              </label>

              {selectedPendingRequests.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={bulkNote}
                    onChange={(e) => setBulkNote(e.target.value)}
                    placeholder="Catatan massal (opsional)..."
                    className="min-h-[34px] px-3 py-1 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 w-full sm:w-56 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => setConfirmBulkDecision('approved')}
                    className="min-h-[34px] px-3 py-1 rounded-xl glass-btn-success text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Setujui Terpilih ({selectedPendingRequests.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => setConfirmBulkDecision('rejected')}
                    className="min-h-[34px] px-3 py-1 rounded-xl glass-btn-danger text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tolak Terpilih ({selectedPendingRequests.length})</span>
                  </button>
                </div>
              )}
            </div>

            {confirmBulkDecision && selectedPendingRequests.length > 0 && (
              <div className="p-3 rounded-xl glass-inset flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <p className="font-medium text-black dark:text-white">
                  Konfirmasi proses massal:{' '}
                  <strong>
                    {confirmBulkDecision === 'approved' ? 'Setujui & Terapkan' : 'Tolak'}
                  </strong>{' '}
                  {selectedPendingRequests.length} pengajuan sekaligus?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => void handleExecuteBulkReview(confirmBulkDecision)}
                    className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 ${
                      confirmBulkDecision === 'approved'
                        ? 'glass-btn-success'
                        : 'glass-btn-danger'
                    }`}
                  >
                    {bulkProcessing && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    )}
                    <span>Ya, Proses Sekarang</span>
                  </button>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => setConfirmBulkDecision(null)}
                    className="min-h-[32px] px-3 py-1 rounded-lg glass-btn-secondary text-xs font-semibold text-black dark:text-white"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Daftar Pengajuan */}
        <div className="p-5 space-y-4">
          {loading && requests.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-600 dark:text-slate-300 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Memuat antrian pengajuan...</span>
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1.5">
              <Clock
                className="w-8 h-8 text-slate-400 mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-black dark:text-white">
                Tidak ada pengajuan pada filter ini
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                {isAdmin
                  ? 'Saat operator dari salah satu 29 sekolah menambah, mengubah, atau menghapus data sekolah/guru/tendik/Daftar 1, pengajuan akan muncul di sini untuk Anda setujui.'
                  : 'Saat Anda menambah, mengedit, atau menghapus Profil Sekolah, Guru, Tendik, atau Daftar 1, pengajuannya akan tercatat di sini beserta status persetujuan Admin.'}
              </p>
            </div>
          ) : (
            filteredRequests.map((req) => {
              const actionMeta = getActionMeta(req.action);
              const statusMeta = getStatusMeta(req.status);
              const diffEntries = computeDiffEntries(req);
              const isBusy = busyId === req.id;
              const isCollapsed = isCardCollapsed(req.id);

              return (
                <article
                  key={req.id}
                  className="rounded-2xl glass-panel overflow-hidden"
                >
                  {/* Header Card */}
                  <div
                    className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-100/60 dark:bg-[#151D2B]/65 backdrop-blur-sm ${
                      isCollapsed ? '' : 'border-b border-slate-200/80 dark:border-[#4B6073]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {isAdmin && req.status === 'pending' && onBulkReview && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(req.id)}
                          onChange={() => toggleSelectOne(req.id)}
                          aria-label={`Pilih pengajuan ${req.schoolName} ${req.targetLabel}`}
                          className="w-4 h-4 rounded accent-[#0A7B8A] cursor-pointer shrink-0"
                        />
                      )}
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#0A7B8A]/15 dark:bg-[#143640] text-[#075A66] dark:text-[#8AF4FF] border border-[#0A7B8A]/30 dark:border-[#4BE3F2]/45">
                        <Building2 className="w-3 h-3" aria-hidden="true" />
                        <span>{req.schoolName}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${actionMeta.badgeClass}`}
                      >
                        {actionMeta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-200/70 dark:bg-[#23303D] border border-transparent dark:border-[#566E83] text-slate-700 dark:text-slate-200">
                        {getEntityLabel(req.entityType)}
                      </span>
                      {req.targetLabel && (
                        <span className="text-xs font-bold text-black dark:text-white truncate">
                          · {req.targetLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCardCollapsed(req.id)}
                        aria-expanded={!isCollapsed}
                        aria-label={
                          isCollapsed
                            ? `Tampilkan rincian pengajuan ${req.schoolName} ${req.targetLabel}`
                            : `Ringkas pengajuan ${req.schoolName} ${req.targetLabel}`
                        }
                        className="min-h-[28px] px-2.5 py-1 rounded-lg glass-btn-secondary text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        {isCollapsed ? (
                          <>
                            <ChevronDown
                              className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                              aria-hidden="true"
                            />
                            <span>Rincian</span>
                          </>
                        ) : (
                          <>
                            <ChevronUp
                              className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400"
                              aria-hidden="true"
                            />
                            <span>Ringkas</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Metadata Pengaju & Baris Aksi Cepat Saat Ringkas */}
                  <div
                    className={`px-4 py-2 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 ${
                      isCollapsed ? 'border-t border-slate-200/70 dark:border-[#4B6073]/70' : 'border-b border-slate-200/70 dark:border-[#4B6073]/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        Diajukan oleh{' '}
                        <span className="font-semibold text-black dark:text-white">
                          {req.requestedByEmail || 'Operator Sekolah'}
                        </span>{' '}
                        pada {new Date(req.createdAt).toLocaleString('id-ID')}
                      </span>
                      {isCollapsed && diffEntries.length > 0 && (
                        <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          · {diffEntries.length} kolom
                        </span>
                      )}
                      {req.reviewedAt && (
                        <span>
                          · Ditinjau oleh{' '}
                          <span className="font-semibold text-black dark:text-white">
                            {req.reviewedByEmail || 'Admin Utama'}
                          </span>{' '}
                          pada {new Date(req.reviewedAt).toLocaleString('id-ID')}
                        </span>
                      )}
                    </div>

                    {isCollapsed && isAdmin && req.status === 'pending' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(req, 'approved')}
                          className="min-h-[28px] px-2.5 py-1 rounded-lg glass-btn-success text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>Setujui</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecision(req, 'rejected')}
                          className="min-h-[28px] px-2.5 py-1 rounded-lg glass-btn-danger text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </div>
                    )}

                    {isCollapsed && !isAdmin && req.status === 'pending' && onCancelPending && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCancel(req)}
                        className="min-h-[28px] px-2.5 py-1 glass-btn-secondary rounded-lg text-[11px] font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1 disabled:opacity-60 shrink-0"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>Batalkan</span>
                      </button>
                    )}
                  </div>

                  {/* Rincian Perubahan Data */}
                  {!isCollapsed && (
                  <div className="p-4 space-y-3">
                    {diffEntries.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#4B6073]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-100/65 dark:bg-[#1A232D]/65 backdrop-blur-sm text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            <tr>
                              <th className="py-2 px-3 font-semibold w-[180px]">
                                Kolom Data
                              </th>
                              {req.action !== 'create' && (
                                <th className="py-2 px-3 font-semibold">
                                  {req.action === 'delete'
                                    ? 'Data yang Akan Dihapus'
                                    : 'Nilai Sebelumnya'}
                                </th>
                              )}
                              {req.action !== 'delete' && (
                                <th className="py-2 px-3 font-semibold">
                                  {req.action === 'create'
                                    ? 'Data Baru yang Diajukan'
                                    : 'Nilai Baru yang Diajukan'}
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-[#4B6073]">
                            {diffEntries.map((row) => (
                              <tr key={row.key}>
                                <td className="py-1.5 px-3 font-medium text-slate-600 dark:text-slate-300">
                                  {row.label}
                                </td>
                                {req.action !== 'create' && (
                                  <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400">
                                    <span
                                      className={
                                        req.action === 'delete'
                                          ? 'text-rose-700 dark:text-rose-300 font-medium'
                                          : 'line-through opacity-80'
                                      }
                                    >
                                      {row.beforeVal}
                                    </span>
                                  </td>
                                )}
                                {req.action !== 'delete' && (
                                  <td className="py-1.5 px-3 font-semibold text-black dark:text-white">
                                    <span className="inline-flex items-center gap-1.5">
                                      {req.action === 'update' && (
                                        <ArrowRight
                                          className="w-3 h-3 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0"
                                          aria-hidden="true"
                                        />
                                      )}
                                      <span>{row.afterVal}</span>
                                    </span>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Catatan Admin (jika sudah direview) */}
                    {req.status !== 'pending' && req.reviewNote && (
                      <div
                        className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                          req.status === 'approved'
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
                            : 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-200'
                        }`}
                      >
                        {req.status === 'approved' ? (
                          <CheckCircle2
                            className="w-4 h-4 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="w-4 h-4 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <div>
                          <p className="font-semibold">Catatan Admin Utama:</p>
                          <p className="mt-0.5">{req.reviewNote}</p>
                        </div>
                      </div>
                    )}

                    {/* Panel Persetujuan Admin */}
                    {isAdmin && req.status === 'pending' && (
                      <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={noteDrafts[req.id] ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="Catatan untuk sekolah (opsional, misalnya alasan penolakan)..."
                          className="flex-1 min-h-[38px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDecision(req, 'approved')}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl glass-btn-success text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Setujui &amp; Terapkan</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDecision(req, 'rejected')}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl glass-btn-danger text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Tombol Batalkan untuk Operator Sekolah */}
                    {!isAdmin && req.status === 'pending' && onCancelPending && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancel(req)}
                          className="min-h-[34px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Batalkan Pengajuan</span>
                        </button>
                      </div>
                    )}
                  </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
