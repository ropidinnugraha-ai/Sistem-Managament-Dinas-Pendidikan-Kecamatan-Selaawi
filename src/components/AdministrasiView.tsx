import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  Mail,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type {
  AdministrasiTab,
  Daftar1Category,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  MediaItem,
  ProfilSekolahItem,
  RapatItem,
  SchoolItem,
  SuratItem,
} from '../types/finance';
import { formatTanggalIndo, getTodayIso } from '../utils/formatters';
import { Daftar1Section } from './Daftar1Section';
import { RapatSection } from './RapatSection';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import { ADMINISTRASI_SUBMENUS } from './navItems';

interface AdministrasiViewProps {
  activeTab: AdministrasiTab;
  onTabChange?: (tab: AdministrasiTab) => void;
  isAdmin?: boolean;
  isCloudSchoolOperator?: boolean;
  pendingApprovalCount?: number;
  onOpenApprovalStatus?: () => void;
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  mediaList: MediaItem[];
  suratList: SuratItem[];
  rapatList: RapatItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  onSaveSurat: (payload: Omit<SuratItem, 'id'>, editId?: string) => void;
  onDeleteSurat: (id: string) => void;
  onSaveRapat: (payload: Omit<RapatItem, 'id'>, editId?: string) => void;
  onDeleteRapat: (id: string) => void;
  onSaveDaftar1: (payload: Omit<Daftar1Item, 'id'>, editId?: string) => void;
  onDeleteDaftar1: (id: string) => void;
  onSaveDaftar1Siswa: (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => void;
  onDeleteDaftar1Siswa: (id: string) => void;
  onSaveDaftar1Guru: (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => void;
  onDeleteDaftar1Guru: (id: string) => void;
  onImportSchoolsToDaftar1: (
    category: Daftar1Category,
    targetBulan?: string,
    targetTahun?: string
  ) => void;
  onLoadDaftar1Template: (
    category: Daftar1Category,
    targetBulan?: string,
    targetTahun?: string
  ) => void;
  onCopyDaftar1PreviousMonth: (
    category: Daftar1Category,
    targetBulan: string,
    targetTahun: string
  ) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  daftar1Category?: Daftar1Category;
  onDaftar1CategoryChange?: (category: Daftar1Category) => void;
}

function downloadSuratPdf(surat: SuratItem): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('PEMERINTAH KABUPATEN GARUT', 105, 18, { align: 'center' });
  doc.setFontSize(14);
  doc.text('DINAS PENDIDIKAN KECAMATAN SELAAWI', 105, 25, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Administrasi Pengelolaan Koran Kecamatan Selaawi', 105, 31, {
    align: 'center',
  });

  doc.setDrawColor(30, 64, 175);
  doc.setLineWidth(0.7);
  doc.line(18, 35, 192, 35);
  doc.setLineWidth(0.2);
  doc.line(18, 36.2, 192, 36.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);

  doc.text(`Selaawi, ${formatTanggalIndo(surat.tanggal)}`, 192, 46, { align: 'right' });

  const metaY = 54;
  doc.text('Format Surat', 18, metaY);
  doc.text(`: ${surat.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}`, 52, metaY);

  doc.text('Nomor Surat', 18, metaY + 6.5);
  doc.text(`: ${surat.nomorSurat}`, 52, metaY + 6.5);

  doc.text('Tanggal Surat', 18, metaY + 13);
  doc.text(`: ${formatTanggalIndo(surat.tanggal)}`, 52, metaY + 13);

  doc.text('Lampiran', 18, metaY + 19.5);
  doc.text(`: ${surat.lampiran.trim() || '-'}`, 52, metaY + 19.5);

  doc.text(surat.jenis === 'masuk' ? 'Perihal Surat' : 'Perihal', 18, metaY + 26);
  doc.setFont('helvetica', 'bold');
  doc.text(`: ${surat.perihal}`, 52, metaY + 26);

  doc.setFont('helvetica', 'normal');
  doc.text(surat.jenis === 'masuk' ? 'Alamat Pengirim' : 'Tujuan Surat', 18, metaY + 36);
  doc.setFont('helvetica', 'bold');
  doc.text(surat.tujuanPengirim, 18, metaY + 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Keterangan:', 18, metaY + 52);
  doc.setFontSize(10);
  const bodyText =
    surat.isiRingkas.trim() ||
    'Dengan hormat, bersama surat ini kami sampaikan informasi administrasi terkait pengelolaan koran Dinas Pendidikan Kecamatan Selaawi.';
  const wrappedLines = doc.splitTextToSize(bodyText, 174);
  doc.text(wrappedLines, 18, metaY + 58);

  const signY = Math.min(245, metaY + 74 + wrappedLines.length * 5.5);
  doc.text('Pengelola Administrasi,', 140, signY);
  doc.text('Dinas Pendidikan Kec. Selaawi', 140, signY + 22);

  const safeNum = surat.nomorSurat.replace(/[^a-zA-Z0-9_-]/g, '-');
  doc.save(`surat-${safeNum || surat.id}.pdf`);
}

function downloadSuratAgendaExcel(items: SuratItem[]): void {
  const rows: (string | number)[][] = [
    ['AGENDA SURAT MASUK & SURAT KELUAR — DINAS PENDIDIKAN KECAMATAN SELAAWI'],
    ['Tanggal Ekspor', formatTanggalIndo(getTodayIso())],
    [],
    [
      'No',
      'Format Surat',
      'Alamat Pengirim / Tujuan Surat',
      'Tanggal Surat',
      'Nomor Surat',
      'Perihal / Perihal Surat',
      'Lampiran',
      'Keterangan',
    ],
    ...items.map((item, idx) => [
      idx + 1,
      item.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar',
      item.tujuanPengirim,
      formatTanggalIndo(item.tanggal),
      item.nomorSurat,
      item.perihal,
      item.lampiran || '-',
      item.isiRingkas || '-',
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 30 },
    { wch: 18 },
    { wch: 24 },
    { wch: 32 },
    { wch: 18 },
    { wch: 34 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Agenda Surat');
  XLSX.writeFile(wb, `agenda-surat-selaawi-${getTodayIso()}.xlsx`);
}

export function AdministrasiView({
  activeTab,
  onTabChange,
  isAdmin,
  isCloudSchoolOperator = false,
  pendingApprovalCount = 0,
  onOpenApprovalStatus,
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  mediaList: _mediaList,
  suratList,
  rapatList,
  daftar1List,
  daftar1SiswaList,
  daftar1GuruList,
  onSaveSurat,
  onDeleteSurat,
  onSaveRapat,
  onDeleteRapat,
  onSaveDaftar1,
  onDeleteDaftar1,
  onSaveDaftar1Siswa,
  onDeleteDaftar1Siswa,
  onSaveDaftar1Guru,
  onDeleteDaftar1Guru,
  onImportSchoolsToDaftar1,
  onLoadDaftar1Template,
  onCopyDaftar1PreviousMonth,
  onNotify,
  daftar1Category,
  onDaftar1CategoryChange,
}: AdministrasiViewProps) {
  // === State Tab 1: Surat ===
  const [editingSuratId, setEditingSuratId] = useState<string | null>(null);
  const [suratJenis, setSuratJenis] = useState<'keluar' | 'masuk'>('masuk');
  const [suratTujuan, setSuratTujuan] = useState('');
  const [suratTanggal, setSuratTanggal] = useState(getTodayIso);
  const [suratNomor, setSuratNomor] = useState('');
  const [suratPerihal, setSuratPerihal] = useState('');
  const [suratLampiran, setSuratLampiran] = useState('');
  const [suratIsi, setSuratIsi] = useState('');
  const [suratFilterJenis, setSuratFilterJenis] = useState<'semua' | 'keluar' | 'masuk'>('semua');
  const [suratSearch, setSuratSearch] = useState('');

  const resetSuratForm = () => {
    setEditingSuratId(null);
    setSuratTujuan('');
    setSuratTanggal(getTodayIso());
    setSuratNomor('');
    setSuratPerihal('');
    setSuratLampiran('');
    setSuratIsi('');
  };

  const handleSuratSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!suratTujuan.trim() || !suratTanggal || !suratNomor.trim() || !suratPerihal.trim()) {
      onNotify(
        suratJenis === 'masuk'
          ? 'Lengkapi Alamat Pengirim, Tanggal Surat, Nomor Surat, dan Perihal Surat.'
          : 'Lengkapi Tujuan Surat, Tanggal Surat, Nomor Surat, dan Perihal.',
        'error'
      );
      return;
    }
    onSaveSurat(
      {
        nomorSurat: suratNomor.trim(),
        tanggal: suratTanggal,
        jenis: suratJenis,
        tujuanPengirim: suratTujuan.trim(),
        perihal: suratPerihal.trim(),
        lampiran: suratLampiran.trim(),
        isiRingkas: suratIsi.trim(),
        schoolName: assignedSchool || undefined,
      },
      editingSuratId ?? undefined
    );
    resetSuratForm();
  };

  const handleEditSurat = (item: SuratItem) => {
    setEditingSuratId(item.id);
    setSuratJenis(item.jenis);
    setSuratTujuan(item.tujuanPengirim);
    setSuratTanggal(item.tanggal);
    setSuratNomor(item.nomorSurat);
    setSuratPerihal(item.perihal);
    setSuratLampiran(item.lampiran || '');
    setSuratIsi(item.isiRingkas);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredSurat = useMemo(() => {
    const q = suratSearch.toLowerCase().trim();
    return [...suratList]
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .filter((item) => {
        if (suratFilterJenis !== 'semua' && item.jenis !== suratFilterJenis) return false;
        if (
          q &&
          !`${item.nomorSurat} ${item.perihal} ${item.tujuanPengirim} ${item.lampiran} ${item.isiRingkas}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [suratList, suratFilterJenis, suratSearch]);

  const canAccessSurat = isAdmin !== undefined ? isAdmin : !assignedSchool;
  const effectiveTab: AdministrasiTab =
    !canAccessSurat && activeTab === 'surat' ? 'daftar-1' : activeTab;
  const subtabSlideClass = useDirectionalSlide(
    effectiveTab,
    ['surat', 'daftar-1', 'rapat'] as const,
    'subtab'
  );
  const adminTabPill = useSlidingPill<AdministrasiTab>(effectiveTab, [canAccessSurat]);
  const suratJenisPill = useSlidingPill<'masuk' | 'keluar'>(suratJenis, [effectiveTab]);
  const suratFilterPill = useSlidingPill<'semua' | 'masuk' | 'keluar'>(suratFilterJenis, [
    effectiveTab,
  ]);

  return (
    <div className="space-y-6">
      {/* Header Administrasi */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Administrasi Dinas Pendidikan Kecamatan Selaawi
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {canAccessSurat
              ? 'Pengelolaan arsip surat resmi, Format Daftar 1, dan agenda serta notulen rapat'
              : 'Pengelolaan Format Daftar 1 dan catatan rapat serta notulen sekolah'}
          </p>
        </div>

        {onTabChange && (
          <div
            ref={adminTabPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={adminTabPill.pillStyle} roundedClass="rounded-lg" />
            {ADMINISTRASI_SUBMENUS.filter(
              (item) => canAccessSurat || item.id !== 'surat'
            ).map((item) => (
              <button
                key={item.id}
                ref={adminTabPill.setItemRef(item.id)}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                  effectiveTab === item.id
                    ? `${adminTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {isCloudSchoolOperator && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs no-print">
          <p className="text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>Portal {assignedSchool} — Daftar 1</strong>: Anda hanya melihat data
            Daftar 1 resmi milik {assignedSchool}. Setiap tambah, edit, salin bulan, atau
            hapus Daftar 1 akan dikirim ke <strong>Admin Utama</strong> untuk persetujuan.
          </p>
          {onOpenApprovalStatus && (
            <button
              type="button"
              onClick={onOpenApprovalStatus}
              className="min-h-[34px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white shrink-0 self-start sm:self-center"
            >
              Status Pengajuan ({pendingApprovalCount} menunggu)
            </button>
          )}
        </div>
      )}

      <div key={effectiveTab} className={subtabSlideClass}>
      {/* === SUBMENU 1: SURAT (Khusus Admin) === */}
      {canAccessSurat && effectiveTab === 'surat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Formulir Surat */}
          <aside className="lg:col-span-4 glass-panel rounded-2xl p-6 lg:sticky lg:top-24 no-print">
            <div className="flex items-start justify-between gap-2 mb-5 pb-3.5 border-b border-slate-200 dark:border-[#4B6073]">
              <div>
                <h3 className="font-display font-bold text-base text-black dark:text-white">
                  {editingSuratId ? 'Edit Surat' : 'Input Surat Masuk & Keluar'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Pilih format surat masuk atau surat keluar
                </p>
              </div>
              {editingSuratId && (
                <span className="text-[11px] font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                  Menyunting
                </span>
              )}
            </div>

            <form onSubmit={handleSuratSubmit} className="space-y-4">
              <div>
                <span className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                  Format Surat
                </span>
                <div
                  ref={suratJenisPill.containerRef}
                  className="relative grid grid-cols-2 gap-1 p-1 glass-inset rounded-xl"
                >
                  <SlidingPillBackdrop
                    pillStyle={suratJenisPill.pillStyle}
                    roundedClass="rounded-lg"
                  />
                  <button
                    ref={suratJenisPill.setItemRef('masuk')}
                    type="button"
                    onClick={() => setSuratJenis('masuk')}
                    className={`relative z-10 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                      suratJenis === 'masuk'
                        ? `${suratJenisPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Surat Masuk
                  </button>
                  <button
                    ref={suratJenisPill.setItemRef('keluar')}
                    type="button"
                    onClick={() => setSuratJenis('keluar')}
                    className={`relative z-10 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                      suratJenis === 'keluar'
                        ? `${suratJenisPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Surat Keluar
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="surat-tujuan"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  {suratJenis === 'masuk' ? 'Alamat Pengirim' : 'Tujuan Surat'}
                </label>
                <input
                  id="surat-tujuan"
                  type="text"
                  required
                  maxLength={140}
                  autoComplete="off"
                  placeholder={
                    suratJenis === 'masuk'
                      ? 'Ketik manual alamat atau instansi pengirim surat...'
                      : 'Ketik manual tujuan surat...'
                  }
                  value={suratTujuan}
                  onChange={(e) => setSuratTujuan(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="surat-tanggal"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Tanggal Surat
                </label>
                <input
                  id="surat-tanggal"
                  type="date"
                  required
                  value={suratTanggal}
                  onChange={(e) => setSuratTanggal(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="surat-nomor"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Nomor Surat
                </label>
                <input
                  id="surat-nomor"
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Contoh: 421/012/Disdik-Slw/2026"
                  value={suratNomor}
                  onChange={(e) => setSuratNomor(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="surat-perihal"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  {suratJenis === 'masuk' ? 'Perihal Surat' : 'Perihal'}
                </label>
                <input
                  id="surat-perihal"
                  type="text"
                  required
                  maxLength={140}
                  placeholder={
                    suratJenis === 'masuk'
                      ? 'Perihal surat masuk...'
                      : 'Contoh: Pemberitahuan Pembayaran Koran'
                  }
                  value={suratPerihal}
                  onChange={(e) => setSuratPerihal(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="surat-lampiran"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Lampiran
                </label>
                <input
                  id="surat-lampiran"
                  type="text"
                  maxLength={100}
                  placeholder="Contoh: 1 Berkas / 2 Lembar / -"
                  value={suratLampiran}
                  onChange={(e) => setSuratLampiran(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="surat-isi"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Keterangan
                </label>
                <textarea
                  id="surat-isi"
                  rows={3}
                  maxLength={800}
                  placeholder="Tuliskan keterangan atau catatan surat..."
                  value={suratIsi}
                  onChange={(e) => setSuratIsi(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>

              <div className="pt-1 space-y-2">
                <button
                  type="submit"
                  className="w-full min-h-[42px] px-4 py-2 glass-btn-primary text-sm font-semibold rounded-xl flex items-center justify-center gap-2"
                >
                  {editingSuratId ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {editingSuratId
                      ? 'Simpan Perubahan'
                      : suratJenis === 'masuk'
                        ? 'Simpan Surat Masuk'
                        : 'Simpan Surat Keluar'}
                  </span>
                </button>
                {editingSuratId && (
                  <button
                    type="button"
                    onClick={resetSuratForm}
                    className="w-full min-h-[40px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-sm font-medium rounded-xl"
                  >
                    Batalkan Edit
                  </button>
                )}
              </div>
            </form>
          </aside>

          {/* Daftar Arsip Surat */}
          <section className="lg:col-span-8 glass-panel rounded-2xl overflow-hidden print-surface">
            <div className="px-6 py-5 border-b border-slate-200 dark:border-[#566E83] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
                  Arsip Surat Masuk & Keluar
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                  Menampilkan {filteredSurat.length} dari {suratList.length} surat tersimpan
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center no-print">
                <button
                  type="button"
                  onClick={() => downloadSuratAgendaExcel(filteredSurat)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-black dark:text-white glass-btn-secondary rounded-xl"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-black dark:text-white glass-btn-secondary rounded-xl"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                  <span>Cetak Daftar</span>
                </button>
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50/70 dark:bg-[#1A232D]/60 border-b border-slate-200 dark:border-[#566E83] flex flex-col sm:flex-row gap-3 no-print">
              <div
                ref={suratFilterPill.containerRef}
                className="relative inline-flex items-center p-1 glass-inset rounded-xl shrink-0 self-start"
              >
                <SlidingPillBackdrop
                  pillStyle={suratFilterPill.pillStyle}
                  roundedClass="rounded-lg"
                />
                {(
                  [
                    { id: 'semua', label: 'Semua' },
                    { id: 'masuk', label: 'Surat Masuk' },
                    { id: 'keluar', label: 'Surat Keluar' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    ref={suratFilterPill.setItemRef(tab.id)}
                    type="button"
                    onClick={() => setSuratFilterJenis(tab.id)}
                    className={`relative z-10 min-h-[32px] px-3 py-1 text-xs font-medium rounded-lg transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                      suratFilterJenis === tab.id
                        ? `${suratFilterPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Cari nomor, perihal, pengirim/tujuan, atau lampiran..."
                  value={suratSearch}
                  onChange={(e) => setSuratSearch(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                />
              </div>
            </div>

            {filteredSurat.length > 0 ? (
              <div className="divide-y divide-slate-200 dark:divide-[#566E83]">
                {filteredSurat.map((item) => (
                  <div
                    key={item.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#23303D]/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            item.jenis === 'keluar'
                              ? 'text-[#075A66] dark:text-[#4BE3F2]'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {item.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono font-semibold text-black dark:text-white">
                          {item.nomorSurat}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatTanggalIndo(item.tanggal)}
                        </span>
                      </div>

                      <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
                        {item.perihal}
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                        <p>
                          {item.jenis === 'masuk' ? 'Alamat Pengirim:' : 'Tujuan Surat:'}{' '}
                          <span className="font-medium text-black dark:text-white">
                            {item.tujuanPengirim}
                          </span>
                        </p>
                        <p>
                          Lampiran:{' '}
                          <span className="font-medium text-black dark:text-white">
                            {item.lampiran || '—'}
                          </span>
                        </p>
                      </div>

                      {item.isiRingkas && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-0.5">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            Keterangan:
                          </span>{' '}
                          {item.isiRingkas}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 no-print">
                      <button
                        type="button"
                        onClick={() => downloadSuratPdf(item)}
                        title="Unduh Surat PDF"
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 text-xs font-medium text-[#075A66] dark:text-[#4BE3F2] glass-btn-secondary rounded-lg"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditSurat(item)}
                        aria-label={`Edit surat ${item.nomorSurat}`}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSurat(item.id)}
                        aria-label={`Hapus surat ${item.nomorSurat}`}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 px-6 text-center">
                <div className="w-11 h-11 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto mb-3.5">
                  <Mail className="w-5 h-5" aria-hidden="true" />
                </div>
                <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
                  Belum ada catatan surat
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-sm mx-auto">
                  Pilih format Surat Masuk atau Surat Keluar melalui formulir di sebelah kiri untuk menyimpan arsip dan mencetak format PDF resmi.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* === SUBMENU 2: DAFTAR 1 === */}
      {effectiveTab === 'daftar-1' && (
        <Daftar1Section
          assignedSchool={assignedSchool}
          schools={schools}
          profilSekolahList={profilSekolahList}
          daftar1List={daftar1List}
          daftar1SiswaList={daftar1SiswaList}
          daftar1GuruList={daftar1GuruList}
          onSaveDaftar1={onSaveDaftar1}
          onDeleteDaftar1={onDeleteDaftar1}
          onSaveDaftar1Siswa={onSaveDaftar1Siswa}
          onDeleteDaftar1Siswa={onDeleteDaftar1Siswa}
          onSaveDaftar1Guru={onSaveDaftar1Guru}
          onDeleteDaftar1Guru={onDeleteDaftar1Guru}
          onImportSchoolsToDaftar1={onImportSchoolsToDaftar1}
          onLoadDaftar1Template={onLoadDaftar1Template}
          onCopyDaftar1PreviousMonth={onCopyDaftar1PreviousMonth}
          onNotify={onNotify}
          activeCategory={daftar1Category}
          onCategoryChange={onDaftar1CategoryChange}
        />
      )}

      {/* === SUBMENU 3: RAPAT === */}
      {effectiveTab === 'rapat' && (
        <RapatSection
          assignedSchool={assignedSchool}
          rapatList={rapatList}
          onSaveRapat={onSaveRapat}
          onDeleteRapat={onDeleteRapat}
          onNotify={onNotify}
        />
      )}
      </div>
    </div>
  );
}
