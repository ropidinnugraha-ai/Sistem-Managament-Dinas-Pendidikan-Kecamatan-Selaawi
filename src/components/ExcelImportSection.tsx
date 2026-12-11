import { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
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

  const targetTabs: { id: MainTargetGroup; label: string; count: number }[] = [
    { id: 'daftar1', label: 'Daftar 1', count: totalDaftar1 },
    { id: 'profil-sekolah', label: 'Profil Sekolah', count: counts.profilSekolah },
    { id: 'profil-guru', label: 'Profil Guru', count: counts.profilGuru },
    { id: 'profil-tendik', label: 'Profil Tendik', count: counts.profilTendik },
  ];

  return (
    <section
      aria-label="Impor Data Format Excel"
      className="glass-panel rounded-2xl p-6 transition-colors space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/10">
        <div>
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
            Impor Data Excel
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Unggah file .xlsx, .xls, atau .csv untuk mengisi data secara otomatis
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadExcelTemplateForTarget(activeTarget)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-medium text-black dark:text-white self-start sm:self-center shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
          <span>Unduh Format ({TARGET_LABELS[activeTarget]})</span>
        </button>
      </div>

      {/* Pilihan Tujuan & Mode dalam satu baris rapi */}
      <div className="space-y-3">
        <div
          role="tablist"
          aria-label="Pilih tujuan impor Excel"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 glass-inset rounded-xl"
        >
          {targetTabs.map((item) => {
            const active = group === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroup(item.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  active
                    ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C] font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-[11px] opacity-65 tabular-nums">({item.count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {group === 'daftar1' ? (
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
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    daftar1Sub === tab.id
                      ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Target aktif: <strong className="text-black dark:text-white">{TARGET_LABELS[activeTarget]}</strong>
            </span>
          )}

          <div className="inline-flex items-center p-1 glass-inset rounded-xl">
            <button
              type="button"
              onClick={() => setMode('merge')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                mode === 'merge'
                  ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C] font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              Gabungkan
            </button>
            <button
              type="button"
              onClick={() => setMode('replace')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                mode === 'replace'
                  ? 'glass-tab-active text-rose-700 dark:text-rose-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              Ganti Data Lama
            </button>
          </div>
        </div>
      </div>

      {/* Area Unggah Minimalis */}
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
        className={`rounded-xl border border-dashed px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
          dragActive
            ? 'border-[#EA580C] bg-[#EA580C]/10'
            : 'border-slate-300/90 dark:border-[#2A3346] bg-white/30 dark:bg-[#0D1118]/60'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Upload
            className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-medium text-black dark:text-white truncate">
              {busy
                ? 'Memproses file Excel...'
                : `Seret file Excel ke sini untuk ${TARGET_LABELS[activeTarget]}`}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Format .xlsx, .xls, atau .csv — data langsung tergenerate saat file dipilih
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 min-h-[38px] px-4 py-2 glass-btn-primary text-white text-xs font-semibold rounded-xl shrink-0 disabled:opacity-60"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{busy ? 'Memproses...' : 'Pilih File'}</span>
        </button>
      </div>

      {/* Ringkasan Impor Terbaru */}
      {lastSummary && (
        <div className="pt-3 border-t border-black/[0.06] dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <CheckCircle2
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-black dark:text-white">
                {TARGET_LABELS[lastSummary.target]} diperbarui ({lastSummary.added} baru,{' '}
                {lastSummary.updated} diubah · total {lastSummary.total})
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {lastSummary.fileName} ({lastSummary.sheetName})
                {lastSummary.previewNames.length > 0
                  ? ` · ${lastSummary.previewNames.join(', ')}${lastSummary.parsedCount > 5 ? ', ...' : ''}`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTarget(lastSummary.target)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline shrink-0 self-start sm:self-center"
          >
            <span>Lihat Data</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
