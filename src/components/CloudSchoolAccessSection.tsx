import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Download,
  Eye,
  Info,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';
import { normalizeSchoolKey } from '../utils/schoolMasterSync';
import {
  deleteCloudSchoolAccount,
  listCloudSchoolAccounts,
  recordCloudPasswordResetRequest,
  upsertCloudSchoolAccount,
  type CloudSchoolAccountRow,
} from '../utils/supabaseMultiSchool';
import { sendSupabasePasswordResetEmail } from '../utils/supabaseSync';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

interface CloudSchoolAccessSectionProps {
  currentAdminEmail: string | null;
  schemaMissing?: boolean;
  onPublishKepegawaianToCloud?: () => Promise<void>;
  onPreviewSchool?: (schoolName: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

type SchoolAccessStatusFilter =
  | 'all'
  | 'active_linked'
  | 'pending_signup'
  | 'unconfigured'
  | 'disabled';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function CloudSchoolAccessSection({
  currentAdminEmail,
  schemaMissing = false,
  onPublishKepegawaianToCloud,
  onPreviewSchool,
  onNotify,
}: CloudSchoolAccessSectionProps) {
  const [accounts, setAccounts] = useState<CloudSchoolAccountRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SchoolAccessStatusFilter>('all');
  const [showEmailLimitGuide, setShowEmailLimitGuide] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [resettingKey, setResettingKey] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const formatShortDate = (iso: string | null): string => {
    if (!iso) return '';
    const parsed = Date.parse(iso);
    if (!Number.isFinite(parsed)) return '';
    return new Date(parsed).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const loadAccounts = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await listCloudSchoolAccounts();
      setAccounts(rows);
      const nextDrafts: Record<string, string> = {};
      for (const row of rows) {
        if (row.role === 'operator' && row.schoolKey) {
          nextDrafts[row.schoolKey] = row.email;
        }
      }
      setEmailDrafts(nextDrafts);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memuat daftar akun akses sekolah.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAccounts();
  }, []);

  const accountBySchoolKey = useMemo(() => {
    const map = new Map<string, CloudSchoolAccountRow>();
    for (const acc of accounts) {
      if (acc.role === 'operator' && acc.schoolKey) {
        map.set(acc.schoolKey, acc);
      }
    }
    return map;
  }, [accounts]);

  const adminAccounts = useMemo(
    () => accounts.filter((acc) => acc.role === 'admin'),
    [accounts]
  );

  const statusCounts = useMemo(() => {
    let activeLinked = 0;
    let pendingSignup = 0;
    let unconfigured = 0;
    let disabled = 0;
    for (const preset of DAFTAR1_SCHOOL_PRESETS) {
      const key = normalizeSchoolKey(preset.namaSekolah);
      const existing = accountBySchoolKey.get(key);
      if (!existing) {
        unconfigured++;
      } else if (!existing.isActive) {
        disabled++;
      } else if (existing.userId) {
        activeLinked++;
      } else {
        pendingSignup++;
      }
    }
    return {
      all: DAFTAR1_SCHOOL_PRESETS.length,
      activeLinked,
      pendingSignup,
      unconfigured,
      disabled,
    };
  }, [accountBySchoolKey]);

  const accessStatusPill = useSlidingPill<SchoolAccessStatusFilter>(statusFilter, [
    statusCounts.all,
    statusCounts.activeLinked,
    statusCounts.pendingSignup,
    statusCounts.unconfigured,
    statusCounts.disabled,
  ]);

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DAFTAR1_SCHOOL_PRESETS.filter((preset) => {
      const key = normalizeSchoolKey(preset.namaSekolah);
      const existing = accountBySchoolKey.get(key);
      if (statusFilter === 'active_linked' && !(existing && existing.isActive && existing.userId)) {
        return false;
      }
      if (statusFilter === 'pending_signup' && !(existing && existing.isActive && !existing.userId)) {
        return false;
      }
      if (statusFilter === 'unconfigured' && existing) {
        return false;
      }
      if (statusFilter === 'disabled' && !(existing && !existing.isActive)) {
        return false;
      }
      if (!q) return true;
      const existingEmail = existing?.email ?? '';
      return `${preset.namaSekolah} ${preset.npsn} ${existingEmail}`
        .toLowerCase()
        .includes(q);
    });
  }, [searchQuery, statusFilter, accountBySchoolKey]);

  const configuredCount = statusCounts.activeLinked + statusCounts.pendingSignup;

  const handleSaveSchoolEmail = async (
    namaSekolah: string,
    npsn: string,
    isActive = true
  ) => {
    const key = normalizeSchoolKey(namaSekolah);
    const draftEmail = (emailDrafts[key] ?? '').trim().toLowerCase();
    if (!draftEmail) {
      onNotify(`Masukkan alamat email login untuk ${namaSekolah}.`, 'error');
      return;
    }
    if (adminAccounts.some((a) => a.email === draftEmail)) {
      onNotify(
        'Email tersebut terdaftar sebagai Admin Utama dan tidak dapat dipakai sebagai akun sekolah.',
        'error'
      );
      return;
    }

    const previousAccount = accountBySchoolKey.get(key);
    setSavingKey(key);
    try {
      const saved = await upsertCloudSchoolAccount({
        email: draftEmail,
        assignedSchool: namaSekolah,
        npsn,
        isActive,
        role: 'operator',
      });
      if (previousAccount && previousAccount.email !== saved.email) {
        await deleteCloudSchoolAccount(previousAccount.email).catch(() => undefined);
      }
      setAccounts((prev) => {
        const filtered = prev.filter(
          (a) =>
            a.schoolKey !== saved.schoolKey &&
            a.email !== saved.email &&
            a.email !== previousAccount?.email
        );
        return [...filtered, saved];
      });
      setEmailDrafts((prev) => ({ ...prev, [key]: saved.email }));
      onNotify(
        `Akses ${namaSekolah} (${saved.email}) berhasil disimpan.`,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menyimpan email sekolah.',
        'error'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleToggleActive = async (existing: CloudSchoolAccountRow) => {
    const key = existing.schoolKey;
    setSavingKey(key);
    try {
      const updated = await upsertCloudSchoolAccount({
        email: existing.email,
        assignedSchool: existing.assignedSchool,
        npsn: existing.npsn,
        isActive: !existing.isActive,
        role: 'operator',
      });
      setAccounts((prev) =>
        prev.map((a) => (a.email === updated.email ? updated : a))
      );
      onNotify(
        `Akses ${updated.assignedSchool} ${updated.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memperbarui status sekolah.',
        'error'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleDeleteSchoolAccess = async (existing: CloudSchoolAccountRow) => {
    const key = existing.schoolKey;
    setSavingKey(key);
    try {
      await deleteCloudSchoolAccount(existing.email);
      setAccounts((prev) => prev.filter((a) => a.email !== existing.email));
      setEmailDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      onNotify(`Akses ${existing.assignedSchool} berhasil dicabut.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal menghapus akses sekolah.',
        'error'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleResetSchoolPassword = async (existing: CloudSchoolAccountRow) => {
    const key = existing.schoolKey;
    setResettingKey(key);
    try {
      await sendSupabasePasswordResetEmail(existing.email);
      const updatedRow = await recordCloudPasswordResetRequest(existing.email).catch(
        () => null
      );
      if (updatedRow) {
        setAccounts((prev) =>
          prev.map((a) => (a.email === updatedRow.email ? updatedRow : a))
        );
      } else {
        setAccounts((prev) =>
          prev.map((a) =>
            a.email === existing.email
              ? { ...a, passwordResetRequestedAt: new Date().toISOString() }
              : a
          )
        );
      }
      onNotify(
        `Tautan reset password dikirim ke ${existing.email} untuk ${existing.assignedSchool}.`,
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim tautan reset password.',
        'error'
      );
    } finally {
      setResettingKey(null);
    }
  };

  const handlePublish = async () => {
    if (!onPublishKepegawaianToCloud) return;
    setPublishing(true);
    try {
      await onPublishKepegawaianToCloud();
    } finally {
      setPublishing(false);
    }
  };

  const handleExportSchoolCsv = () => {
    const headers = ['Nama Sekolah', 'NPSN', 'Email Login Sekolah', 'Status'];
    const rows = DAFTAR1_SCHOOL_PRESETS.map((preset) => {
      const key = normalizeSchoolKey(preset.namaSekolah);
      const existing = accountBySchoolKey.get(key);
      const statusLabel = !existing
        ? 'Belum diatur'
        : !existing.isActive
          ? 'Dinonaktifkan'
          : existing.userId
            ? 'Aktif & Terkait'
            : 'Siap Daftar/Masuk';
      return [
        escapeCsvCell(preset.namaSekolah),
        escapeCsvCell(preset.npsn),
        escapeCsvCell(existing?.email ?? ''),
        escapeCsvCell(statusLabel),
      ].join(',');
    });
    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'akses-email-29-sekolah.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Daftar email 29 sekolah berhasil diekspor ke CSV.');
  };

  const handleImportSchoolCsv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportingCsv(true);
    try {
      const rawText = await file.text();
      const lines = rawText
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length === 0) {
        onNotify('File CSV kosong atau tidak memiliki baris data.', 'error');
        return;
      }

      const firstLine = lines[0];
      const commaCount = (firstLine.match(/,/g) || []).length;
      const semiCount = (firstLine.match(/;/g) || []).length;
      const delimiter = semiCount > commaCount ? ';' : ',';

      const presetByKey = new Map(
        DAFTAR1_SCHOOL_PRESETS.map((p) => [normalizeSchoolKey(p.namaSekolah), p])
      );
      const presetByNpsn = new Map(
        DAFTAR1_SCHOOL_PRESETS.filter((p) => p.npsn.trim()).map((p) => [
          p.npsn.trim(),
          p,
        ])
      );

      let savedCount = 0;
      let skippedCount = 0;

      for (let i = 0; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i], delimiter);
        if (cols.length < 2) {
          skippedCount++;
          continue;
        }
        if (
          i === 0 &&
          cols.join(' ').toLowerCase().includes('sekolah') &&
          cols.join(' ').toLowerCase().includes('email')
        ) {
          continue;
        }

        const emailCandidate =
          cols.find((c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.trim()))?.trim().toLowerCase() ??
          '';
        if (!emailCandidate || adminAccounts.some((a) => a.email === emailCandidate)) {
          skippedCount++;
          continue;
        }

        let matchedPreset = undefined;
        for (const col of cols) {
          const cleanCol = col.trim();
          if (!cleanCol || cleanCol.includes('@')) continue;
          const byNpsn = presetByNpsn.get(cleanCol);
          if (byNpsn) {
            matchedPreset = byNpsn;
            break;
          }
          const byKey = presetByKey.get(normalizeSchoolKey(cleanCol));
          if (byKey) {
            matchedPreset = byKey;
            break;
          }
        }

        if (!matchedPreset) {
          skippedCount++;
          continue;
        }

        const schoolKey = normalizeSchoolKey(matchedPreset.namaSekolah);
        const prevAcc = accountBySchoolKey.get(schoolKey);
        const saved = await upsertCloudSchoolAccount({
          email: emailCandidate,
          assignedSchool: matchedPreset.namaSekolah,
          npsn: matchedPreset.npsn,
          isActive: prevAcc ? prevAcc.isActive : true,
          role: 'operator',
        });
        if (prevAcc && prevAcc.email !== saved.email) {
          await deleteCloudSchoolAccount(prevAcc.email).catch(() => undefined);
        }
        savedCount++;
      }

      await loadAccounts();
      if (savedCount > 0) {
        onNotify(
          `Impor CSV selesai: ${savedCount} akun sekolah disimpan${skippedCount > 0 ? `, ${skippedCount} baris dilewati` : ''}.`
        );
      } else {
        onNotify(
          'Tidak ada baris CSV yang valid. Gunakan kolom Nama Sekolah / NPSN dan Email.',
          'error'
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal mengimpor file CSV email sekolah.',
        'error'
      );
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <section
      aria-label="Manajemen Akses Cloud 29 Sekolah"
      className="glass-panel rounded-2xl divide-y divide-slate-200 dark:divide-[#4B6073] transition-colors"
    >
      {/* Header */}
      <div className="px-3.5 sm:px-6 py-3 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
            <span>Akses Cloud 29 Sekolah &amp; Portal Persetujuan</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Daftarkan email login masing-masing sekolah. Setiap sekolah hanya dapat
            melihat datanya sendiri, dan setiap input/edit/hapus wajib persetujuan Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onPublishKepegawaianToCloud && (
            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={publishing}
              className="min-h-[36px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
            >
              {publishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {publishing ? 'Memuat...' : 'Publikasikan Data ke 29 Sekolah'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAccounts()}
            disabled={loading}
            className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* Info Admin Utama & Panduan Ringkas */}
      <div className="px-3.5 sm:px-6 py-3 sm:py-4 space-y-3 bg-slate-100/45 dark:bg-[#10161C]/35 backdrop-blur-sm">
        {schemaMissing && (
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertCircle
              className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              Jalankan ulang script <span className="font-mono font-semibold">supabase_schema.sql</span>{' '}
              terbaru di SQL Editor Supabase terlebih dahulu agar tabel akses 29 sekolah aktif.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              Admin Utama Aktif:{' '}
              <span className="font-semibold text-black dark:text-white">
                {adminAccounts.map((a) => a.email).join(', ') || currentAdminEmail || 'Admin'}
              </span>
            </span>
          </div>
          <span className="font-mono text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2]">
            {configuredCount} / {DAFTAR1_SCHOOL_PRESETS.length} sekolah aktif
          </span>
        </div>

        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
          Cara pakai: (1) Isi email resmi tiap sekolah lalu klik <strong>Simpan</strong>{' '}
          (atau gunakan <strong>Impor CSV</strong>), (2) Klik{' '}
          <strong>Publikasikan Data ke 29 Sekolah</strong> agar data Kepegawaian dan
          Daftar 1 tampil di portal sekolah, (3) Minta operator sekolah membuka halaman
          login tab <strong>Cloud Multi-Perangkat → Daftar Akun Baru</strong> memakai email
          yang terdaftar.
        </p>

        {/* Panduan Batas Email Gratis Supabase (Collapsible) */}
        <div className="rounded-xl border border-slate-200/80 dark:border-[#4B6073] glass-inset overflow-hidden">
          <button
            type="button"
            onClick={() => setShowEmailLimitGuide((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-[11px] font-semibold text-black dark:text-white hover:bg-white/25 dark:hover:bg-white/5 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0" aria-hidden="true" />
              <span>Panduan Batas Email Gratis Supabase (Aktivasi &amp; Reset Password 29 Sekolah)</span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-500 transition-transform ${showEmailLimitGuide ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showEmailLimitGuide && (
            <div className="px-3.5 pb-3 pt-1 text-[11px] text-slate-700 dark:text-slate-300 space-y-1.5 border-t border-slate-200/60 dark:border-[#4B6073]">
              <p>
                Paket gratis bawaan Supabase membatasi pengiriman email verifikasi/reset sekitar{' '}
                <strong>2 email per jam</strong>. Jika aktivasi 29 sekolah dilakukan bersamaan, dapat muncul error batas kirim.
              </p>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  <strong>Opsi Cepat (Uji Coba / Aktivasi Langsung):</strong> Buka Supabase Dashboard →{' '}
                  <span className="font-mono">Authentication → Providers → Email</span> → nonaktifkan{' '}
                  <strong>Confirm email</strong> agar operator dapat langsung masuk setelah mendaftar tanpa menunggu email verifikasi.
                </li>
                <li>
                  <strong>Opsi Produksi Resmi (Disarankan untuk 29 Sekolah):</strong> Pasang{' '}
                  <strong>Custom SMTP</strong> gratis (misalnya Resend / Brevo / Gmail SMTP) di{' '}
                  <span className="font-mono">Project Settings → Authentication → SMTP Settings</span> agar kirim tautan verifikasi dan reset password tidak dibatasi.
                </li>
              </ul>
            </div>
          )}
        </div>

        {loadError && (
          <div className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300">
            {loadError}
          </div>
        )}
      </div>

      {/* Pencarian, Filter Status, CSV & Tabel 29 Sekolah */}
      <div className="p-3.5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari sekolah, NPSN, atau email..."
                className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
              />
            </div>

            <div
              ref={accessStatusPill.containerRef}
              className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
            >
              <SlidingPillBackdrop pillStyle={accessStatusPill.pillStyle} roundedClass="rounded-lg" />
              {(
                [
                  { id: 'all', label: `Semua (${statusCounts.all})` },
                  { id: 'active_linked', label: `Aktif (${statusCounts.activeLinked})` },
                  { id: 'pending_signup', label: `Siap Daftar (${statusCounts.pendingSignup})` },
                  { id: 'unconfigured', label: `Belum Diatur (${statusCounts.unconfigured})` },
                  { id: 'disabled', label: `Nonaktif (${statusCounts.disabled})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  ref={accessStatusPill.setItemRef(tab.id)}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`relative z-10 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all duration-200 active:scale-[0.96] whitespace-nowrap ${
                    statusFilter === tab.id
                      ? `${accessStatusPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                      : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={(e) => void handleImportSchoolCsv(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={importingCsv}
              onClick={() => csvInputRef.current?.click()}
              className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {importingCsv ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              )}
              <span>{importingCsv ? 'Mengimpor...' : 'Impor CSV'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportSchoolCsv}
              className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto rounded-xl border border-slate-200 dark:border-[#4B6073]">
          <table className="w-full min-w-[960px] text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#F4F6F8]/85 dark:bg-[#1A232D]/85 backdrop-blur-md text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-200 border-b border-slate-200/80 dark:border-[#4B6073]">
              <tr>
                <th className="py-2.5 px-3 w-[44px] text-center font-semibold">No</th>
                <th className="py-2.5 px-3 w-[180px] font-semibold">Nama Sekolah</th>
                <th className="py-2.5 px-3 w-[90px] font-semibold">NPSN</th>
                <th className="py-2.5 px-3 min-w-[205px] font-semibold">Email Login Sekolah</th>
                <th className="py-2.5 px-3 w-[165px] font-semibold">Password</th>
                <th className="py-2.5 px-3 w-[135px] font-semibold">Status</th>
                <th className="py-2.5 px-3 w-[235px] text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#4B6073]">
              {filteredSchools.map((preset) => {
                const rank = DAFTAR1_SCHOOL_PRESETS.indexOf(preset) + 1;
                const key = normalizeSchoolKey(preset.namaSekolah);
                const existing = accountBySchoolKey.get(key);
                const draft = emailDrafts[key] ?? '';
                const isBusy = savingKey === key;
                const isResetting = resettingKey === key;
                const isDirty = existing ? existing.email !== draft.trim().toLowerCase() : Boolean(draft.trim());
                const passwordReady = Boolean(
                  existing && (existing.passwordInitializedAt || existing.userId)
                );
                const passwordDateLabel = formatShortDate(
                  existing?.passwordUpdatedAt || existing?.passwordInitializedAt || null
                );
                const resetRequestedLabel = formatShortDate(
                  existing?.passwordResetRequestedAt || null
                );

                return (
                  <tr
                    key={key}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#18202F]/80 transition-colors"
                  >
                    <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {rank}
                    </td>
                    <td className="py-2 px-3 font-semibold text-black dark:text-white">
                      {preset.namaSekolah}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {preset.npsn}
                    </td>
                    <td className="py-2 px-3">
                      <div className="relative">
                        <Mail
                          className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="email"
                          value={draft}
                          onChange={(e) =>
                            setEmailDrafts((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          placeholder={`contoh: sdn${rank}@gmail.com`}
                          className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs glass-input rounded-lg text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      {passwordReady ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs tracking-widest text-black dark:text-white select-none">
                              ••••••••
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                              Terisi
                            </span>
                          </div>
                          {existing?.passwordResetRequestedAt ? (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400">
                              Reset dikirim{resetRequestedLabel ? ` · ${resetRequestedLabel}` : ''}
                            </p>
                          ) : passwordDateLabel ? (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              Oleh operator · {passwordDateLabel}
                            </p>
                          ) : (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              Terenkripsi otomatis
                            </p>
                          )}
                        </div>
                      ) : existing ? (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400">
                          Menunggu daftar operator
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Belum diatur
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {existing ? (
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              existing.isActive
                                ? existing.userId
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-500 dark:text-amber-400'
                                : 'text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                            {!existing.isActive
                              ? 'Dinonaktifkan'
                              : existing.userId
                                ? 'Aktif & Terkait'
                                : 'Siap Daftar/Masuk'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Belum diatur
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onPreviewSchool && (
                          <button
                            type="button"
                            onClick={() => onPreviewSchool(preset.namaSekolah)}
                            title={`Pratinjau tampilan akun ${preset.namaSekolah}`}
                            aria-label={`Pratinjau ${preset.namaSekolah}`}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold glass-btn-secondary text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3 h-3" aria-hidden="true" />
                            <span>Pratinjau</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy || isResetting || (!draft.trim() && !existing)}
                          onClick={() =>
                            void handleSaveSchoolEmail(
                              preset.namaSekolah,
                              preset.npsn,
                              existing ? existing.isActive : true
                            )
                          }
                          className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-45 ${
                            isDirty
                              ? 'glass-btn-primary'
                              : 'glass-btn-secondary text-black dark:text-white'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>Simpan</span>
                        </button>

                        {existing && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy || isResetting}
                              onClick={() => void handleResetSchoolPassword(existing)}
                              title={`Kirim tautan reset password ke ${existing.email}`}
                              className="min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold glass-btn-secondary text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1 disabled:opacity-45"
                            >
                              {isResetting ? (
                                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <KeyRound className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>Reset</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy || isResetting}
                              onClick={() => void handleToggleActive(existing)}
                              className="min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold glass-btn-secondary text-slate-700 dark:text-slate-200 disabled:opacity-45"
                            >
                              {existing.isActive ? 'Nonaktif' : 'Aktifkan'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy || isResetting}
                              onClick={() => void handleDeleteSchoolAccess(existing)}
                              title="Cabut akses email sekolah"
                              aria-label={`Hapus akses ${preset.namaSekolah}`}
                              className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-45"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
