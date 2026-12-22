import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  IdCard,
  LayoutDashboard,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  downloadExcelTemplateForTarget,
  parseExcelFileForTarget,
  type ExcelImportMode,
  type ExcelImportResult,
  type ExcelImportTarget,
} from '../utils/excelImport';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

interface ExcelCountsSummary {
  dashboardAgenda: number;
  administrasiSurat: number;
  daftar1Siswa: number;
  daftar1Guru: number;
  daftar1Tendik: number;
  profilSekolah: number;
  profilGuru: number;
  profilTendik: number;
  masaPensiun: number;
  keuanganRincian: number;
  keuanganPenerimaanSd: number;
  keuanganPembayaranKoran: number;
}

interface ExcelImportSectionProps {
  assignedSchool?: string | null;
  counts: ExcelCountsSummary;
  onImportComplete: (
    result: ExcelImportResult,
    mode: ExcelImportMode
  ) => { added: number; updated: number; total: number };
  onNavigateToTarget: (target: ExcelImportTarget) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

type MainMenuGroup = 'dashboard' | 'administrasi' | 'kepegawaian' | 'keuangan';

const TARGET_LABELS: Record<ExcelImportTarget, string> = {
  'dashboard-agenda': 'Dashboard — Agenda Kerja',
  'administrasi-surat': 'Administrasi — Arsip Surat',
  'daftar1-siswa': 'Administrasi — Daftar 1 Siswa',
  'daftar1-guru': 'Administrasi — Daftar 1 Guru',
  'daftar1-tendik': 'Administrasi — Daftar 1 Tendik',
  'profil-sekolah': 'Kepegawaian — Profil Sekolah',
  'profil-guru': 'Kepegawaian — Profil Guru',
  'profil-tendik': 'Kepegawaian — Profil Tendik',
  'masa-pensiun': 'Kepegawaian — Masa Kerja & Pensiun',
  'keuangan-rincian': 'Keuangan — Rekap Keseluruhan',
  'keuangan-penerimaan-sd': 'Keuangan — Rekap Penerimaan SD',
  'keuangan-pembayaran-koran': 'Keuangan — Rekap Pembayaran Koran',
};

const TARGET_MENU_DESCRIPTIONS: Record<ExcelImportTarget, string> = {
  'dashboard-agenda': 'Terhubung langsung ke Kalender & Daftar Agenda Kerja di Dashboard.',
  'administrasi-surat': 'Terhubung langsung ke menu Administrasi → Surat Masuk & Keluar serta Kalender.',
  'daftar1-siswa': 'Terhubung langsung ke menu Administrasi → Daftar 1 (Siswa) & Dashboard.',
  'daftar1-guru': 'Terhubung langsung ke menu Administrasi → Daftar 1 (Guru) & Dashboard.',
  'daftar1-tendik': 'Terhubung langsung ke menu Administrasi → Daftar 1 (Tendik) & Dashboard.',
  'profil-sekolah': 'Terhubung langsung ke menu Kepegawaian → Profil Sekolah & master data sekolah.',
  'profil-guru': 'Terhubung langsung ke menu Kepegawaian → Profil Guru & Masa Pensiun.',
  'profil-tendik': 'Terhubung langsung ke menu Kepegawaian → Profil Tendik & Masa Pensiun.',
  'masa-pensiun':
    'Menyinkronkan TMT CPNS, PNS, Golongan, MKG & BUP ke menu Kepegawaian → Masa Kerja & Pensiun.',
  'keuangan-rincian':
    'Terhubung langsung ke menu Keuangan → Rekap Keseluruhan (mendukung format template & file ekspor Rekap Keseluruhan).',
  'keuangan-penerimaan-sd':
    'Terhubung langsung ke menu Keuangan → Rekap Penerimaan SD (otomatis mendeteksi sheet Rekap Penerimaan SD).',
  'keuangan-pembayaran-koran':
    'Terhubung langsung ke menu Keuangan → Rekap Pembayaran Koran (otomatis mendeteksi sheet Rekap Pembayaran Koran).',
};

function getParsedRowCount(parsed: ExcelImportResult): number {
  if (parsed.target === 'keuangan-rincian') {
    return parsed.payload.pemasukan.length + parsed.payload.pengeluaran.length;
  }
  return parsed.rows.length;
}

function getPreviewNames(parsed: ExcelImportResult): string[] {
  switch (parsed.target) {
    case 'dashboard-agenda':
      return parsed.rows.slice(0, 5).map((r) => r.judul);
    case 'administrasi-surat':
      return parsed.rows.slice(0, 5).map((r) => `${r.nomorSurat} (${r.perihal})`);
    case 'daftar1-siswa':
    case 'daftar1-guru':
    case 'daftar1-tendik':
    case 'profil-sekolah':
    case 'keuangan-penerimaan-sd':
      return parsed.rows.slice(0, 5).map((r) => r.namaSekolah);
    case 'profil-guru':
    case 'profil-tendik':
    case 'masa-pensiun':
      return parsed.rows.slice(0, 5).map((r) => r.nama);
    case 'keuangan-pembayaran-koran':
      return parsed.rows.slice(0, 5).map((r) => r.namaMedia);
    case 'keuangan-rincian':
      return [
        ...parsed.payload.pemasukan.slice(0, 3).map((i) => i.category),
        ...parsed.payload.pengeluaran.slice(0, 2).map((o) => o.category),
      ];
  }
}

export function ExcelImportSection({
  assignedSchool = null,
  counts,
  onImportComplete,
  onNavigateToTarget,
  onNotify,
}: ExcelImportSectionProps) {
  const [menuGroup, setMenuGroup] = useState<MainMenuGroup>('administrasi');
  const [selectedTargets, setSelectedTargets] = useState<Record<MainMenuGroup, ExcelImportTarget>>({
    dashboard: 'dashboard-agenda',
    administrasi: 'daftar1-siswa',
    kepegawaian: 'profil-sekolah',
    keuangan: 'keuangan-rincian',
  });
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

  const submenuOptionsByGroup = useMemo(() => {
    const keuanganItems: { id: ExcelImportTarget; label: string; count: number }[] = [
      { id: 'keuangan-rincian', label: 'Rekap Keseluruhan', count: counts.keuanganRincian },
      {
        id: 'keuangan-penerimaan-sd',
        label: 'Rekap Penerimaan SD',
        count: counts.keuanganPenerimaanSd,
      },
    ];
    if (!assignedSchool) {
      keuanganItems.push({
        id: 'keuangan-pembayaran-koran',
        label: 'Rekap Pembayaran Koran',
        count: counts.keuanganPembayaranKoran,
      });
    }

    return {
      dashboard: [
        { id: 'dashboard-agenda' as const, label: 'Agenda Kerja', count: counts.dashboardAgenda },
      ],
      administrasi: [
        { id: 'administrasi-surat' as const, label: 'Surat Masuk/Keluar', count: counts.administrasiSurat },
        { id: 'daftar1-siswa' as const, label: 'Daftar 1 — Siswa', count: counts.daftar1Siswa },
        { id: 'daftar1-guru' as const, label: 'Daftar 1 — Guru', count: counts.daftar1Guru },
        { id: 'daftar1-tendik' as const, label: 'Daftar 1 — Tendik', count: counts.daftar1Tendik },
      ],
      kepegawaian: [
        { id: 'profil-sekolah' as const, label: 'Profil Sekolah', count: counts.profilSekolah },
        { id: 'profil-guru' as const, label: 'Profil Guru', count: counts.profilGuru },
        { id: 'profil-tendik' as const, label: 'Profil Tendik', count: counts.profilTendik },
        { id: 'masa-pensiun' as const, label: 'Masa Kerja & Pensiun', count: counts.masaPensiun },
      ],
      keuangan: keuanganItems,
    };
  }, [assignedSchool, counts]);

  const rawTarget = selectedTargets[menuGroup];
  const activeTarget: ExcelImportTarget =
    assignedSchool && rawTarget === 'keuangan-pembayaran-koran'
      ? 'keuangan-rincian'
      : rawTarget;

  const isReplaceAllowed = !assignedSchool && activeTarget !== 'masa-pensiun';
  const effectiveMode: ExcelImportMode = isReplaceAllowed ? mode : 'merge';

  const menuSlideClass = useDirectionalSlide(
    menuGroup,
    ['dashboard', 'administrasi', 'kepegawaian', 'keuangan'] as const,
    'subtab'
  );
  const menuGroupPill = useSlidingPill<MainMenuGroup>(menuGroup, [
    counts.dashboardAgenda,
    counts.administrasiSurat,
    counts.daftar1Siswa,
    counts.daftar1Guru,
    counts.daftar1Tendik,
    counts.profilSekolah,
    counts.profilGuru,
    counts.profilTendik,
    counts.keuanganRincian,
    counts.keuanganPenerimaanSd,
    counts.keuanganPembayaranKoran,
  ]);
  const submenuPill = useSlidingPill<ExcelImportTarget>(activeTarget, [
    menuGroup,
    assignedSchool,
  ]);
  const importModePill = useSlidingPill<ExcelImportMode>(effectiveMode, [isReplaceAllowed]);

  const processExcelFile = async (file: File) => {
    setBusy(true);
    try {
      const parsed = await parseExcelFileForTarget(file, activeTarget);
      const stats = onImportComplete(parsed, effectiveMode);
      const parsedCount = getParsedRowCount(parsed);
      const previewNames = getPreviewNames(parsed);

      setLastSummary({
        target: activeTarget,
        fileName: file.name,
        sheetName: parsed.sheetName,
        parsedCount,
        added: stats.added,
        updated: stats.updated,
        total: stats.total,
        previewNames,
      });

      onNotify(
        `${parsedCount} data ${TARGET_LABELS[activeTarget]} berhasil diimpor & disinkronkan ke menu tujuan.`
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

  const menuTabs: {
    id: MainMenuGroup;
    label: string;
    count: number;
    icon: typeof LayoutDashboard;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      count: counts.dashboardAgenda,
      icon: LayoutDashboard,
    },
    {
      id: 'administrasi',
      label: 'Administrasi',
      count:
        counts.administrasiSurat +
        counts.daftar1Siswa +
        counts.daftar1Guru +
        counts.daftar1Tendik,
      icon: ClipboardList,
    },
    {
      id: 'kepegawaian',
      label: 'Kepegawaian',
      count: counts.profilSekolah + counts.profilGuru + counts.profilTendik,
      icon: IdCard,
    },
    {
      id: 'keuangan',
      label: 'Keuangan',
      count:
        counts.keuanganRincian +
        counts.keuanganPenerimaanSd +
        counts.keuanganPembayaranKoran,
      icon: Wallet,
    },
  ];

  const activeSubmenus = submenuOptionsByGroup[menuGroup];

  return (
    <section
      aria-label="Impor Data Format Excel"
      className="glass-panel rounded-2xl p-6 transition-colors space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-[#4B6073]">
        <div>
          <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
            <span>Impor Data Format Excel Terpadu</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Unggah file .xlsx, .xls, atau .csv untuk mengisi data dan menyinkronkannya langsung ke setiap menu
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadExcelTemplateForTarget(activeTarget)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 glass-btn-secondary rounded-xl text-xs font-medium text-black dark:text-white self-start sm:self-center shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
          <span>Unduh Format ({TARGET_LABELS[activeTarget]})</span>
        </button>
      </div>

      {/* Pilihan Menu Utama & Submenu Terhubung */}
      <div className="space-y-3">
        <div
          ref={menuGroupPill.containerRef}
          role="tablist"
          aria-label="Pilih menu tujuan impor Excel"
          className="relative grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 glass-inset rounded-xl"
        >
          <SlidingPillBackdrop pillStyle={menuGroupPill.pillStyle} roundedClass="rounded-lg" />
          {menuTabs.map((item) => {
            const active = menuGroup === item.id;
            const MenuIcon = item.icon;
            return (
              <button
                key={item.id}
                ref={menuGroupPill.setItemRef(item.id)}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMenuGroup(item.id)}
                className={`relative z-10 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.96] flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  active
                    ? `${menuGroupPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                    : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                <MenuIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                <span className="font-mono text-[11px] opacity-65 tabular-nums">({item.count})</span>
              </button>
            );
          })}
        </div>

        <div key={menuGroup} className={`${menuSlideClass} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            ref={submenuPill.containerRef}
            role="tablist"
            aria-label="Pilih submenu tujuan impor Excel"
            className="relative flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={submenuPill.pillStyle} roundedClass="rounded-lg" />
            {activeSubmenus.map((sub) => {
              const selected = activeTarget === sub.id;
              return (
                <button
                  key={sub.id}
                  ref={submenuPill.setItemRef(sub.id)}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() =>
                    setSelectedTargets((prev) => ({ ...prev, [menuGroup]: sub.id }))
                  }
                  className={`relative z-10 min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.96] inline-flex items-center gap-1.5 ${
                    selected
                      ? `${submenuPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                      : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  <span>{sub.label}</span>
                  <span className="font-mono text-[11px] opacity-65 tabular-nums">
                    ({sub.count})
                  </span>
                </button>
              );
            })}
          </div>

          <div
            ref={importModePill.containerRef}
            className="relative inline-flex items-center p-1 glass-inset rounded-xl shrink-0"
          >
            <SlidingPillBackdrop
              pillStyle={importModePill.pillStyle}
              roundedClass="rounded-lg"
              pillClassName={
                effectiveMode === 'replace'
                  ? 'bg-rose-600 shadow-sm border border-rose-700'
                  : 'glass-tab-active'
              }
            />
            <button
              ref={importModePill.setItemRef('merge')}
              type="button"
              onClick={() => setMode('merge')}
              className={`relative z-10 min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.96] ${
                effectiveMode === 'merge'
                  ? `${importModePill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              Gabungkan
            </button>
            {isReplaceAllowed && (
              <button
                ref={importModePill.setItemRef('replace')}
                type="button"
                onClick={() => setMode('replace')}
                className={`relative z-10 min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.96] ${
                  effectiveMode === 'replace'
                    ? `${importModePill.pillStyle.visible ? 'text-white' : 'glass-tab-active text-rose-900 dark:text-[#0B0F13]'} font-bold`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                Ganti Data Lama
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <span>{TARGET_MENU_DESCRIPTIONS[activeTarget]}</span>
          <button
            type="button"
            onClick={() => onNavigateToTarget(activeTarget)}
            className="inline-flex items-center gap-1 font-semibold text-[#075A66] dark:text-[#4BE3F2] hover:underline shrink-0"
          >
            <span>Buka Menu Terhubung</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
        </div>

        {assignedSchool && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Akun operator sekolah aktif ({assignedSchool}): hanya baris data milik {assignedSchool} yang akan diimpor ke sistem.
            </span>
          </p>
        )}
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
            ? 'border-[#0A7B8A] dark:border-[#4BE3F2] bg-[#0A7B8A]/10 dark:bg-[#143640]/80'
            : 'border-slate-300/90 dark:border-[#566E83] bg-white/30 dark:bg-[#10161C]/70'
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
              Format .xlsx, .xls, atau .csv — data langsung terisi dan tersinkron ke menu terkait
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 min-h-[38px] px-4 py-2 glass-btn-primary text-xs font-semibold rounded-xl shrink-0 disabled:opacity-60"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{busy ? 'Memproses...' : 'Pilih File'}</span>
        </button>
      </div>

      {/* Ringkasan Impor Terbaru */}
      {lastSummary && (
        <div className="pt-3 border-t border-slate-200 dark:border-[#4B6073] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A7B8A] dark:text-[#4BE3F2] hover:underline shrink-0 self-start sm:self-center"
          >
            <span>Lihat Data di Menu</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
