import { useMemo } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  MapPin,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import { formatTanggalIndo } from '../utils/formatters';

function countByField(values: Array<string | undefined>): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const raw of values) {
    const label = (raw || '').trim() || 'Belum diisi';
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function isSarjanaPlus(pendidikan: string | undefined): boolean {
  const norm = (pendidikan || '').toUpperCase().replace(/\s+/g, '');
  return (
    norm.includes('S1') ||
    norm.includes('D4') ||
    norm.includes('D-IV') ||
    norm.includes('S2') ||
    norm.includes('S3')
  );
}

function hasCertification(tahun: string | undefined): boolean {
  const val = (tahun || '').trim();
  return val !== '' && val !== '-' && val !== '0';
}

function InfoField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string | number | null;
  mono?: boolean;
}) {
  const display =
    value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value).trim()
      : 'Belum diisi';
  const isEmpty = display === 'Belum diisi';
  return (
    <div className="space-y-0.5 py-2 border-b border-slate-200/70 dark:border-[#4B6073]/45 last:border-b-0">
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p
        className={`text-xs sm:text-sm font-semibold ${
          mono ? 'font-mono tabular-nums' : ''
        } ${
          isEmpty
            ? 'text-slate-400 dark:text-slate-500 italic font-normal'
            : 'text-black dark:text-white'
        }`}
      >
        {display}
      </p>
    </div>
  );
}

function MiniGroupCards({
  title,
  entries,
  emptyLabel,
}: {
  title: string;
  entries: Array<[string, number]>;
  emptyLabel: string;
}) {
  return (
    <div className="glass-inset rounded-xl p-3.5 space-y-2.5">
      <h5 className="text-xs font-bold text-black dark:text-white">{title}</h5>
      {entries.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{emptyLabel}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {entries.slice(0, 6).map(([label, count]) => (
            <div
              key={label}
              className="rounded-lg p-2.5 border bg-emerald-500/6 dark:bg-emerald-500/10 border-emerald-500/30"
            >
              <p className="text-[10.5px] font-medium text-slate-600 dark:text-slate-300 truncate" title={label}>
                {label}
              </p>
              <p className="font-mono font-bold text-base text-black dark:text-white tabular-nums mt-0.5">
                {count}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface SchoolProfilSekolahCardPanelProps {
  assignedSchool: string;
  profil: ProfilSekolahItem | null;
  guruList: ProfilGuruItem[];
  tendikList: ProfilTendikItem[];
  onAdd: () => void;
  onViewDetail: (item: ProfilSekolahItem) => void;
  onEdit: (item: ProfilSekolahItem) => void;
  onDelete: (id: string) => void;
  onDownloadTemplate: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onPrint: () => void;
}

export function SchoolProfilSekolahCardPanel({
  assignedSchool,
  profil,
  guruList,
  tendikList,
  onAdd,
  onViewDetail,
  onEdit,
  onDelete,
  onDownloadTemplate,
  onExportExcel,
  onExportPdf,
  onPrint,
}: SchoolProfilSekolahCardPanelProps) {
  const stats = useMemo(() => {
    const guruAsn = guruList.filter((g) => g.status === 'ASN').length;
    const tendikAsn = tendikList.filter((t) => t.status === 'ASN').length;
    const totalStaff = guruList.length + tendikList.length;
    const totalAsn = guruAsn + tendikAsn;
    const totalNonAsn = Math.max(0, totalStaff - totalAsn);
    const asnPercent = totalStaff > 0 ? Math.round((totalAsn / totalStaff) * 100) : 0;
    const sertifGuru = guruList.filter((g) => hasCertification(g.tahunSertifikasi)).length;
    return {
      guruTotal: guruList.length,
      tendikTotal: tendikList.length,
      guruAsn,
      tendikAsn,
      totalStaff,
      totalAsn,
      totalNonAsn,
      asnPercent,
      sertifGuru,
    };
  }, [guruList, tendikList]);

  const schoolName = profil?.namaSekolah || assignedSchool;

  return (
    <div className="space-y-5">
      {/* Header & 4 KPI Cards */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[#075A66] dark:text-[#4BE3F2] text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{schoolName}</span>
              {profil?.npsn && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">NPSN {profil.npsn}</span>
                </>
              )}
              {profil?.status && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{profil.status}</span>
                </>
              )}
            </div>
            <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white mt-0.5">
              Profil Resmi Sekolah
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Ringkasan identitas sekolah, pimpinan, pengawas pembina, dan komposisi kepegawaian
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            {!profil ? (
              <button
                type="button"
                onClick={onAdd}
                className="h-9 px-3.5 glass-btn-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Profil Sekolah</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onViewDetail(profil)}
                  className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                  <span>Detail</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(profil)}
                  className="h-9 px-3.5 glass-btn-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit Profil</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(profil.id)}
                  aria-label="Hapus profil sekolah"
                  title="Hapus profil sekolah"
                  className="h-9 px-2.5 glass-btn-secondary rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 inline-flex items-center"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onDownloadTemplate}
              className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Template</span>
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              disabled={!profil}
              className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              disabled={!profil}
              className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              disabled={!profil}
              className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        {/* 4 Kartu KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              Total Guru
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {stats.guruTotal}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.guruAsn} ASN · {stats.sertifGuru} sertifikasi
            </p>
          </div>

          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              Total Tendik
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {stats.tendikTotal}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.tendikAsn} ASN · {stats.tendikTotal - stats.tendikAsn} Non ASN
            </p>
          </div>

          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Status ASN
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {stats.totalAsn}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.totalStaff > 0 ? `${stats.asnPercent}% dari total PTK` : 'Guru & Tendik'}
            </p>
          </div>

          <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              Non ASN
            </p>
            <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
              {stats.totalNonAsn}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Total {stats.totalStaff} pegawai sekolah
            </p>
          </div>
        </div>

        {/* Bar Komposisi ASN vs Non ASN */}
        {stats.totalStaff > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>Komposisi Kepegawaian ASN ({stats.totalAsn}) vs Non ASN ({stats.totalNonAsn})</span>
              <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                {stats.asnPercent}% ASN
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-amber-200/80 dark:bg-amber-900/45 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0A7B8A] to-[#4BE3F2] transition-all duration-500"
                style={{ width: `${stats.asnPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Kartu Identitas & Pimpinan */}
      {!profil ? (
        <section className="glass-panel rounded-2xl py-12 px-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto">
            <Building2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold text-black dark:text-white">
              Profil {assignedSchool} Belum Tersedia
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto mt-1">
              Lengkapi identitas sekolah, Kepala Sekolah, dan pengawas pembina agar seluruh menu terhubung otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={onAdd}
            className="h-9 px-4 glass-btn-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Profil Sekolah</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-200 dark:border-[#4B6073]">
              <MapPin className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
              <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
                Identitas Sekolah
              </h4>
            </div>
            <div>
              <InfoField label="Nama Sekolah" value={profil.namaSekolah} />
              <InfoField label="NPSN" value={profil.npsn} mono />
              <InfoField label="Status Sekolah" value={profil.status} />
              <InfoField label="Gugus" value={profil.gugus} />
              <InfoField label="Alamat Lengkap" value={profil.alamat} />
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-200 dark:border-[#4B6073]">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
                Kepala Sekolah &amp; Pengawas Pembina
              </h4>
            </div>
            <div>
              <InfoField label="Nama Kepala Sekolah" value={profil.namaKepalaSekolah} />
              <InfoField label="NIP Kepala Sekolah" value={profil.nipKepalaSekolah} mono />
              <InfoField
                label="Status & Golongan/Jabatan"
                value={[profil.statusKepalaSekolah, profil.golonganJabatan]
                  .filter(Boolean)
                  .join(' · ')}
              />
              {profil.kepsekTmtPns && (
                <InfoField
                  label="TMT PNS Kepala Sekolah"
                  value={formatTanggalIndo(profil.kepsekTmtPns)}
                  mono
                />
              )}
              <InfoField label="Nama Pengawas Pembina" value={profil.namaPengawas} />
              <InfoField label="NIP Pengawas" value={profil.nipPengawas} mono />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

interface SchoolProfilGuruSummaryHeaderProps {
  assignedSchool: string;
  guruList: ProfilGuruItem[];
}

export function SchoolProfilGuruSummaryHeader({
  assignedSchool,
  guruList,
}: SchoolProfilGuruSummaryHeaderProps) {
  const summary = useMemo(() => {
    const total = guruList.length;
    const asnCount = guruList.filter((g) => g.status === 'ASN').length;
    const nonAsnCount = Math.max(0, total - asnCount);
    const sertifCount = guruList.filter((g) => hasCertification(g.tahunSertifikasi)).length;
    const asnPercent = total > 0 ? Math.round((asnCount / total) * 100) : 0;
    const byJenis = countByField(guruList.map((g) => g.jenisPtk));
    const byPendidikan = countByField(guruList.map((g) => g.pendidikanTerakhir));
    return { total, asnCount, nonAsnCount, sertifCount, asnPercent, byJenis, byPendidikan };
  }, [guruList]);

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
      <div>
        <div className="flex items-center gap-2 text-[#075A66] dark:text-[#4BE3F2] text-xs font-semibold">
          <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{assignedSchool}</span>
        </div>
        <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white mt-0.5">
          Ringkasan Data Guru
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
          Komposisi status kepegawaian, sertifikasi, jenis PTK, dan pendidikan terakhir guru
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
            Total Guru
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.total}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Terdata di sekolah ini</p>
        </div>

        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            Guru ASN
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.asnCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.total > 0 ? `${summary.asnPercent}% dari total guru` : 'PNS & PPPK'}
          </p>
        </div>

        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Non ASN
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.nonAsnCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Honorer / GTT / GTY</p>
        </div>

        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Tersertifikasi
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.sertifCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.total > 0
              ? `${Math.round((summary.sertifCount / summary.total) * 100)}% memiliki sertifikasi`
              : 'Belum ada data'}
          </p>
        </div>
      </div>

      {summary.total > 0 && (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>Komposisi Guru ASN ({summary.asnCount}) vs Non ASN ({summary.nonAsnCount})</span>
              <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                {summary.asnPercent}% ASN
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-amber-200/80 dark:bg-amber-900/45 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0A7B8A] to-[#4BE3F2] transition-all duration-500"
                style={{ width: `${summary.asnPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <MiniGroupCards
              title="Berdasarkan Jenis PTK"
              entries={summary.byJenis}
              emptyLabel="Belum ada rincian jenis PTK."
            />
            <MiniGroupCards
              title="Berdasarkan Pendidikan Terakhir"
              entries={summary.byPendidikan}
              emptyLabel="Belum ada rincian pendidikan."
            />
          </div>
        </>
      )}
    </section>
  );
}

interface SchoolProfilTendikSummaryHeaderProps {
  assignedSchool: string;
  tendikList: ProfilTendikItem[];
}

export function SchoolProfilTendikSummaryHeader({
  assignedSchool,
  tendikList,
}: SchoolProfilTendikSummaryHeaderProps) {
  const summary = useMemo(() => {
    const total = tendikList.length;
    const asnCount = tendikList.filter((t) => t.status === 'ASN').length;
    const nonAsnCount = Math.max(0, total - asnCount);
    const sarjanaCount = tendikList.filter((t) => isSarjanaPlus(t.pendidikanTerakhir)).length;
    const asnPercent = total > 0 ? Math.round((asnCount / total) * 100) : 0;
    const byJenis = countByField(tendikList.map((t) => t.jenisPtk));
    const byPendidikan = countByField(tendikList.map((t) => t.pendidikanTerakhir));
    return { total, asnCount, nonAsnCount, sarjanaCount, asnPercent, byJenis, byPendidikan };
  }, [tendikList]);

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-6 space-y-5">
      <div>
        <div className="flex items-center gap-2 text-[#075A66] dark:text-[#4BE3F2] text-xs font-semibold">
          <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{assignedSchool}</span>
        </div>
        <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white mt-0.5">
          Ringkasan Tenaga Kependidikan
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
          Komposisi status kepegawaian, jabatan, dan pendidikan terakhir tendik sekolah
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
            Total Tendik
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.total}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Terdata di sekolah ini</p>
        </div>

        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            Tendik ASN
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.asnCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.total > 0 ? `${summary.asnPercent}% dari total tendik` : 'PNS & PPPK'}
          </p>
        </div>

        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            Non ASN
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.nonAsnCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">TKK, PTY &amp; PTT</p>
        </div>

        <div className="glass-inset rounded-xl p-3.5 sm:p-4 space-y-1">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Pendidikan D4/S1+
          </p>
          <p className="font-mono font-bold text-base sm:text-xl text-black dark:text-white tabular-nums">
            {summary.sarjanaCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {summary.total > 0
              ? `${Math.round((summary.sarjanaCount / summary.total) * 100)}% sarjana/pascasarjana`
              : 'D4/S1, S2 & S3'}
          </p>
        </div>
      </div>

      {summary.total > 0 && (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>Komposisi Tendik ASN ({summary.asnCount}) vs Non ASN ({summary.nonAsnCount})</span>
              <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                {summary.asnPercent}% ASN
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-amber-200/80 dark:bg-amber-900/45 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0A7B8A] to-[#4BE3F2] transition-all duration-500"
                style={{ width: `${summary.asnPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <MiniGroupCards
              title="Berdasarkan Jenis Tenaga"
              entries={summary.byJenis}
              emptyLabel="Belum ada rincian jenis tendik."
            />
            <MiniGroupCards
              title="Berdasarkan Pendidikan Terakhir"
              entries={summary.byPendidikan}
              emptyLabel="Belum ada rincian pendidikan."
            />
          </div>
        </>
      )}
    </section>
  );
}
