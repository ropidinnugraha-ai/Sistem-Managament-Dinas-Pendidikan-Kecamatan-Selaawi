import { useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  ListChecks,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  downloadExcelTemplateForTarget,
  parseExcelFileForTarget,
  type ExcelImportMode,
  type ExcelImportResult,
  type ExcelImportTarget,
} from '../utils/excelImport';

interface ExcelImportSectionProps {
  counts: {
    daftar1Siswa: number;
    daftar1Guru: number;
    daftar1Tendik: number;
    profilSekolah: number;
    profilGuru: number;
    profilTendik: number;
  };
  onImportComplete: (
    result: ExcelImportResult,
    mode: ExcelImportMode
  ) => { added: number; updated: number; total: number };
  onNavigateToTarget: (target: ExcelImportTarget) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

type MainTargetGroup = 'daftar1' | 'profil-sekolah' | 'profil-guru' | 'profil-tendik';

const TARGET_LABELS: Record<ExcelImportTarget, string> = {
  'daftar1-siswa': 'Daftar 1 — Siswa',
  'daftar1-guru': 'Daftar 1 — Guru',
  'daftar1-tendik': 'Daftar 1 — Tendik',
  'profil-sekolah': 'Profil Sekolah',
  'profil-guru': 'Profil Guru',
  'profil-tendik': 'Profil Tendik',
};

export function ExcelImportSection({
  counts,
  onImportComplete,
  onNavigateToTarget,
  onNotify,
}: ExcelImportSectionProps) {
  const [group, setGroup] = useState<MainTargetGroup>('daftar1');
  const [daftar1Sub, setDaftar1Sub] = useState<'siswa' | 'guru' | 'tendik'>('siswa');
  const [mode, setMode] = useState<ExcelImportMode>('merge');
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [lastSummary, setLastSummary] = useState<{
    target: ExcelImportTarget;
    fileName: string;
    sheetName: string;
    parsedCount: number;
    added: number;
    updated: number;
    total: number;
    previewNames: string[];
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeTarget: ExcelImportTarget =
    group === 'daftar1' ? `daftar1-${daftar1Sub}` : group;

  const processExcelFile = async (file: File) => {
    setBusy(true);
    try {
      const parsed = await parseExcelFileForTarget(file, activeTarget);
      const stats = onImportComplete(parsed, mode);

      const previewNames = parsed.rows.slice(0, 5).map((r) => {
        if ('namaSekolah' in r) return r.namaSekolah;
        return r.nama;
      });

      setLastSummary({
        target: activeTarget,
        fileName: file.name,
        sheetName: parsed.sheetName,
        parsedCount: parsed.rows.length,
        added: stats.added,
        updated: stats.updated,
        total: stats.total,
        previewNames,
      });

      onNotify(
        `${parsed.rows.length} data ${TARGET_LABELS[activeTarget]} berhasil digenerate dari file Excel.`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal membaca file Excel. Pastikan format kolom sesuai.';
      onNotify(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await processExcelFile(file);
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    await processExcelFile(file);
  };

  const totalDaftar1 = counts.daftar1Siswa + counts.daftar1Guru + counts.daftar1Tendik;

  return (
    <section
      aria-label="Impor Data Format Excel"
      className="lg:col-span-12 glass-panel rounded-2xl p-6 transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-white/50 dark:border-white/10">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl glass-btn-primary text-white flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
              Unggah File Excel (.xlsx / .xls / .csv)
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              Pilih tujuan data lalu unggah file Excel agar otomatis tergenerate ke Daftar 1, Profil Sekolah, Profil Guru, atau Profil Tendik.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => downloadExcelTemplateForTarget(activeTarget)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white self-start sm:self-center shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>Unduh Format Excel ({TARGET_LABELS[activeTarget]})</span>
        </button>
      </div>

      {/* Pilihan Tujuan Data */}
      <div className="space-y-4">
        <div>
          <span className="block text-xs font-semibold text-black dark:text-white mb-2">
            1. Pilih Data Tujuan
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setGroup('daftar1')}
              className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                group === 'daftar1'
                  ? 'border-blue-500/70 bg-blue-500/12 dark:bg-blue-500/20 ring-1 ring-blue-500/50'
                  : 'glass-inset hover:bg-white/65 dark:hover:bg-white/10'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  group === 'daftar1'
                    ? 'glass-btn-primary text-white'
                    : 'glass-inset text-slate-700 dark:text-slate-300'
                }`}
              >
                <ListChecks className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-black dark:text-white">
                  Daftar 1
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  Siswa, Guru &amp; Tendik ({totalDaftar1} entri)
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setGroup('profil-sekolah')}
              className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                group === 'profil-sekolah'
                  ? 'border-blue-500/70 bg-blue-500/12 dark:bg-blue-500/20 ring-1 ring-blue-500/50'
                  : 'glass-inset hover:bg-white/65 dark:hover:bg-white/10'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  group === 'profil-sekolah'
                    ? 'glass-btn-primary text-white'
                    : 'glass-inset text-slate-700 dark:text-slate-300'
                }`}
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-black dark:text-white">
                  Profil Sekolah
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  {counts.profilSekolah} sekolah tersimpan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setGroup('profil-guru')}
              className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                group === 'profil-guru'
                  ? 'border-blue-500/70 bg-blue-500/12 dark:bg-blue-500/20 ring-1 ring-blue-500/50'
                  : 'glass-inset hover:bg-white/65 dark:hover:bg-white/10'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  group === 'profil-guru'
                    ? 'glass-btn-primary text-white'
                    : 'glass-inset text-slate-700 dark:text-slate-300'
                }`}
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-black dark:text-white">
                  Profil Guru
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  {counts.profilGuru} guru tersimpan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setGroup('profil-tendik')}
              className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                group === 'profil-tendik'
                  ? 'border-blue-500/70 bg-blue-500/12 dark:bg-blue-500/20 ring-1 ring-blue-500/50'
                  : 'glass-inset hover:bg-white/65 dark:hover:bg-white/10'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  group === 'profil-tendik'
                    ? 'glass-btn-primary text-white'
                    : 'glass-inset text-slate-700 dark:text-slate-300'
                }`}
              >
                <UserCheck className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-black dark:text-white">
                  Profil Tendik
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  {counts.profilTendik} tendik tersimpan
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Sub-pilihan jika Daftar 1 dipilih + Mode Impor */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {group === 'daftar1' && (
            <div>
              <span className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Kategori Daftar 1
              </span>
              <div className="inline-flex items-center p-1 glass-inset rounded-xl">
                {(
                  [
                    { id: 'siswa', label: `Siswa (${counts.daftar1Siswa})` },
                    { id: 'guru', label: `Guru (${counts.daftar1Guru})` },
                    { id: 'tendik', label: `Tendik (${counts.daftar1Tendik})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDaftar1Sub(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      daftar1Sub === tab.id
                        ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold text-black dark:text-white mb-1.5">
              Mode Pengisian Data
            </span>
            <div className="inline-flex items-center p-1 glass-inset rounded-xl">
              <button
                type="button"
                onClick={() => setMode('merge')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'merge'
                    ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                    : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                Gabungkan / Perbarui
              </button>
              <button
                type="button"
                onClick={() => setMode('replace')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'replace'
                    ? 'glass-tab-active text-rose-700 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                Ganti Data Lama
              </button>
            </div>
          </div>
        </div>

        {/* Dropzone Upload Excel */}
        <div>
          <span className="block text-xs font-semibold text-black dark:text-white mb-2">
            2. Unggah File Excel untuk {TARGET_LABELS[activeTarget]}
          </span>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={(e) => {
              void handleFileChange(e);
            }}
            className="hidden"
            aria-hidden="true"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              void handleDrop(e);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
              dragActive
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-slate-300/80 dark:border-white/20 glass-inset'
            }`}
          >
            <div className="w-11 h-11 rounded-xl glass-btn-primary text-white flex items-center justify-center mx-auto mb-3">
              <Upload className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-black dark:text-white">
              {busy
                ? 'Membaca & menggenerate data Excel...'
                : `Seret file Excel ke sini atau pilih file untuk ${TARGET_LABELS[activeTarget]}`}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-xl mx-auto">
              Mendukung file .xlsx, .xls, maupun .csv (termasuk Format Daftar 1 resmi maupun format tabel template). Data langsung masuk begitu file dipilih.
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="mt-4 inline-flex items-center justify-center gap-2 min-h-[40px] px-5 py-2 glass-btn-primary text-white text-xs sm:text-sm font-semibold rounded-xl disabled:opacity-60"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>{busy ? 'Memproses...' : 'Pilih File Excel'}</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Hasil Impor Terbaru */}
        {lastSummary && (
          <div className="glass-inset rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <p className="text-xs sm:text-sm font-semibold text-black dark:text-white">
                  Berhasil tergenerate ke {TARGET_LABELS[lastSummary.target]}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                  File: {lastSummary.fileName} (Sheet: {lastSummary.sheetName}) &middot;{' '}
                  {lastSummary.parsedCount} baris terbaca ({lastSummary.added} baru,{' '}
                  {lastSummary.updated} diperbarui, total {lastSummary.total} data).
                </p>
                {lastSummary.previewNames.length > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    Contoh data: {lastSummary.previewNames.join(', ')}
                    {lastSummary.parsedCount > 5 ? ', ...' : ''}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateToTarget(lastSummary.target)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0 self-start sm:self-center"
            >
              <span>Lihat Data</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
