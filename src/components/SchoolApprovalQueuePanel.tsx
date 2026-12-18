import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CloudUpload,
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
  onCancelPending?: (req: SchoolChangeRequestRow) => Promise<void>;
  onPublishAllToCloud?: () => Promise<void>;
}

const FIELD_LABELS: Record<string, string> = {
  namaSekolah: 'Nama Sekolah',
  npsn: 'NPSN',
  status: 'Status',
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

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  return String(val);
}

function getEntityLabel(entity: ApprovalEntityType): string {
  switch (entity) {
    case 'profil_sekolah':
      return 'Profil Sekolah';
    case 'profil_guru':
      return 'Profil Guru';
    case 'profil_tendik':
      return 'Profil Tendik';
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
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#263042] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              {isAdmin
                ? 'Antrian Konfirmasi Perubahan Data 29 Sekolah'
                : `Status Pengajuan Perubahan Data — ${assignedSchool || 'Sekolah'}`}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? 'Setiap tambah, edit, atau hapus Profil Sekolah, Guru, dan Tendik dari sekolah masuk ke sini sebelum diterapkan ke data resmi.'
                : 'Setiap pengajuan tambah, edit, atau hapus data sekolah Anda akan tampil di data resmi setelah disetujui Admin Utama.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && onPublishAllToCloud && (
              <button
                type="button"
                onClick={() => void handlePublish()}
                disabled={publishingCloud || syncingCloud}
                className="min-h-[38px] px-3.5 py-1.5 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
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
              onClick={onRefresh}
              disabled={loading || syncingCloud}
              className="min-h-[38px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Baris Filter */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-[#263042] flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-[#0D1118]/40">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl">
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
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  statusFilter === tab.id
                    ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C]'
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
          </div>
        </div>

        {/* Daftar Pengajuan */}
        <div className="p-5 space-y-4">
          {loading && requests.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-600 dark:text-slate-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#EA580C]" aria-hidden="true" />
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
                  ? 'Saat operator dari salah satu 29 sekolah menambah, mengubah, atau menghapus data sekolah/guru/tendik, pengajuan akan muncul di sini untuk Anda setujui.'
                  : 'Saat Anda menambah, mengedit, atau menghapus Profil Sekolah, Guru, atau Tendik, pengajuannya akan tercatat di sini beserta status persetujuan Admin.'}
              </p>
            </div>
          ) : (
            filteredRequests.map((req) => {
              const actionMeta = getActionMeta(req.action);
              const statusMeta = getStatusMeta(req.status);
              const diffEntries = computeDiffEntries(req);
              const isBusy = busyId === req.id;

              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-slate-200 dark:border-[#2A3346] bg-white/75 dark:bg-[#111722]/90 overflow-hidden shadow-xs"
                >
                  {/* Header Card */}
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-[#263042] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#151D2B]">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#EA580C]/15 text-[#C2410C] dark:text-[#FB923C] border border-[#EA580C]/25">
                        <Building2 className="w-3 h-3" aria-hidden="true" />
                        <span>{req.schoolName}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${actionMeta.badgeClass}`}
                      >
                        {actionMeta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {getEntityLabel(req.entityType)}
                      </span>
                      {req.targetLabel && (
                        <span className="text-xs font-bold text-black dark:text-white truncate">
                          · {req.targetLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Metadata Pengaju */}
                  <div className="px-4 py-2 text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200/70 dark:border-[#263042]/70 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Diajukan oleh{' '}
                      <span className="font-semibold text-black dark:text-white">
                        {req.requestedByEmail || 'Operator Sekolah'}
                      </span>{' '}
                      pada {new Date(req.createdAt).toLocaleString('id-ID')}
                    </span>
                    {req.reviewedAt && (
                      <span>
                        Ditinjau oleh{' '}
                        <span className="font-semibold text-black dark:text-white">
                          {req.reviewedByEmail || 'Admin Utama'}
                        </span>{' '}
                        pada {new Date(req.reviewedAt).toLocaleString('id-ID')}
                      </span>
                    )}
                  </div>

                  {/* Rincian Perubahan Data */}
                  <div className="p-4 space-y-3">
                    {diffEntries.length > 0 && (
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#263042]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-100/80 dark:bg-[#171E2C] text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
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
                          <tbody className="divide-y divide-slate-200 dark:divide-[#263042]">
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
                                          className="w-3 h-3 text-[#EA580C] shrink-0"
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
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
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
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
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
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
