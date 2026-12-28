import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Check,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type { RapatItem } from '../types/finance';
import { formatTanggalIndo, getTodayIso } from '../utils/formatters';

interface RapatSectionProps {
  assignedSchool?: string | null;
  readOnly?: boolean;
  rapatList: RapatItem[];
  onSaveRapat: (payload: Omit<RapatItem, 'id'>, editId?: string) => void;
  onDeleteRapat: (id: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

function normalizeSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^drive\.google\.com|^docs\.google\.com/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function downloadRapatPdf(rapat: RapatItem): void {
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
  doc.text(
    rapat.schoolName
      ? `Unit Kerja: ${rapat.schoolName}`
      : 'Administrasi Rapat Kecamatan Selaawi',
    105,
    31,
    { align: 'center' }
  );

  doc.setDrawColor(10, 123, 138);
  doc.setLineWidth(0.7);
  doc.line(18, 35, 192, 35);
  doc.setLineWidth(0.2);
  doc.line(18, 36.2, 192, 36.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('CATATAN DATA RAPAT', 105, 46, { align: 'center' });

  let y = 56;
  doc.setFontSize(10);
  const metaRows: [string, string][] = [
    ['Judul / Topik', rapat.judul],
    ['Hari / Tanggal', formatTanggalIndo(rapat.tanggal)],
    [
      'Waktu',
      rapat.waktuMulai || rapat.waktuSelesai
        ? `${rapat.waktuMulai || '--:--'} s.d. ${rapat.waktuSelesai || 'Selesai'} WIB`
        : '-',
    ],
    ['Tempat / Lokasi', rapat.tempat || '-'],
    ['Link Google Drive', rapat.linkDrive || '-'],
  ];

  for (const [label, value] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.text(label, 20, y);
    doc.text(':', 56, y);
    doc.setFont('helvetica', label === 'Judul / Topik' ? 'bold' : 'normal');
    const wrapped = doc.splitTextToSize(value, 130) as string[];
    doc.text(wrapped, 60, y);
    y += Math.max(1, wrapped.length) * 5.4 + 2;
  }

  const safeFile = rapat.judul.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
  doc.save(`rapat-${rapat.tanggal}-${safeFile || 'dokumen'}.pdf`);
}

function downloadRapatExcel(items: RapatItem[]): void {
  const rows = items.map((item, idx) => ({
    No: idx + 1,
    Tanggal: formatTanggalIndo(item.tanggal),
    'Waktu Mulai': item.waktuMulai || '-',
    'Waktu Selesai': item.waktuSelesai || '-',
    'Judul Rapat': item.judul,
    Tempat: item.tempat || '-',
    'Link Google Drive': item.linkDrive || '-',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 34 },
    { wch: 26 },
    { wch: 46 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Rapat');
  XLSX.writeFile(wb, `daftar-rapat-selaawi-${getTodayIso()}.xlsx`);
}

export function RapatSection({
  assignedSchool = null,
  readOnly = false,
  rapatList,
  onSaveRapat,
  onDeleteRapat,
  onNotify,
}: RapatSectionProps) {
  const judulInputRef = useRef<HTMLInputElement>(null);
  const editJudulInputRef = useRef<HTMLInputElement>(null);

  // State khusus formulir tambah rapat baru
  const [tanggal, setTanggal] = useState<string>(getTodayIso());
  const [waktuMulai, setWaktuMulai] = useState<string>('09:00');
  const [waktuSelesai, setWaktuSelesai] = useState<string>('11:00');
  const [judul, setJudul] = useState<string>('');
  const [tempat, setTempat] = useState<string>('');
  const [linkDrive, setLinkDrive] = useState<string>('');

  // State khusus modal pop-up edit rapat
  const [editingItem, setEditingItem] = useState<RapatItem | null>(null);
  const [editTanggal, setEditTanggal] = useState<string>(getTodayIso());
  const [editWaktuMulai, setEditWaktuMulai] = useState<string>('09:00');
  const [editWaktuSelesai, setEditWaktuSelesai] = useState<string>('11:00');
  const [editJudul, setEditJudul] = useState<string>('');
  const [editTempat, setEditTempat] = useState<string>('');
  const [editLinkDrive, setEditLinkDrive] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('semua');

  useEffect(() => {
    if (!editingItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingItem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const timer = window.setTimeout(() => {
      editJudulInputRef.current?.focus();
    }, 60);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [editingItem]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const item of rapatList) {
      const y = item.tanggal?.slice(0, 4);
      if (y && /^\d{4}$/.test(y)) {
        years.add(y);
      }
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [rapatList]);

  const yearScopedRapat = useMemo(() => {
    if (yearFilter === 'semua') return rapatList;
    return rapatList.filter((item) => item.tanggal?.slice(0, 4) === yearFilter);
  }, [rapatList, yearFilter]);

  const filteredRapat = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...yearScopedRapat]
      .sort(
        (a, b) =>
          b.tanggal.localeCompare(a.tanggal) ||
          b.waktuMulai.localeCompare(a.waktuMulai)
      )
      .filter((item) => {
        if (
          q &&
          !`${item.judul} ${item.tempat} ${item.linkDrive}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [yearScopedRapat, searchQuery]);

  const driveLinkedCount = useMemo(
    () => yearScopedRapat.filter((item) => Boolean(item.linkDrive?.trim())).length,
    [yearScopedRapat]
  );

  const resetForm = () => {
    setTanggal(getTodayIso());
    setWaktuMulai('09:00');
    setWaktuSelesai('11:00');
    setJudul('');
    setTempat('');
    setLinkDrive('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!judul.trim() || !tanggal) {
      onNotify('Judul rapat dan tanggal wajib diisi.', 'error');
      return;
    }

    const rawLink = linkDrive.trim();
    let normalizedLink = '';
    if (rawLink) {
      const safe = normalizeSafeExternalUrl(rawLink);
      if (!safe) {
        onNotify(
          'Format Link Google Drive tidak valid. Gunakan tautan diawali https://.',
          'error'
        );
        return;
      }
      normalizedLink = safe;
    }

    onSaveRapat({
      tanggal,
      waktuMulai: waktuMulai.trim(),
      waktuSelesai: waktuSelesai.trim(),
      judul: judul.trim(),
      tempat: tempat.trim(),
      linkDrive: normalizedLink,
      ...(assignedSchool ? { schoolName: assignedSchool } : {}),
    });
    resetForm();
  };

  const handleStartEdit = (item: RapatItem) => {
    setEditingItem(item);
    setEditTanggal(item.tanggal);
    setEditWaktuMulai(item.waktuMulai);
    setEditWaktuSelesai(item.waktuSelesai);
    setEditJudul(item.judul);
    setEditTempat(item.tempat);
    setEditLinkDrive(item.linkDrive ?? '');
  };

  const handleCloseEditModal = () => {
    setEditingItem(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !editingItem) return;
    if (!editJudul.trim() || !editTanggal) {
      onNotify('Judul rapat dan tanggal wajib diisi.', 'error');
      return;
    }

    const rawLink = editLinkDrive.trim();
    let normalizedLink = '';
    if (rawLink) {
      const safe = normalizeSafeExternalUrl(rawLink);
      if (!safe) {
        onNotify(
          'Format Link Google Drive tidak valid. Gunakan tautan diawali https://.',
          'error'
        );
        return;
      }
      normalizedLink = safe;
    }

    const preservedSchool = editingItem.schoolName || assignedSchool || undefined;
    onSaveRapat(
      {
        tanggal: editTanggal,
        waktuMulai: editWaktuMulai.trim(),
        waktuSelesai: editWaktuSelesai.trim(),
        judul: editJudul.trim(),
        tempat: editTempat.trim(),
        linkDrive: normalizedLink,
        ...(preservedSchool ? { schoolName: preservedSchool } : {}),
      },
      editingItem.id
    );
    setEditingItem(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Rapat (khusus Admin) */}
      {!readOnly && (
      <section className="lg:col-span-4 glass-panel rounded-2xl p-5 lg:sticky lg:top-24 no-print">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              Catat Data Rapat
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Jadwal rapat, tempat & tautan berkas Google Drive
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="rapat-judul"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
            >
              Judul / Topik Rapat *
            </label>
            <input
              ref={judulInputRef}
              id="rapat-judul"
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Contoh: Rapat Koordinasi Kepala SD Se-Kec. Selaawi"
              required
              className="w-full h-9 px-3 rounded-lg glass-input text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rapat-tanggal"
                className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Tanggal *
              </label>
              <input
                id="rapat-tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                required
                className="w-full h-9 px-2.5 rounded-lg glass-input font-mono text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label
                  htmlFor="rapat-mulai"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                >
                  Mulai
                </label>
                <input
                  id="rapat-mulai"
                  type="time"
                  value={waktuMulai}
                  onChange={(e) => setWaktuMulai(e.target.value)}
                  className="w-full h-9 px-1.5 rounded-lg glass-input font-mono text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                />
              </div>
              <div>
                <label
                  htmlFor="rapat-selesai"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                >
                  Selesai
                </label>
                <input
                  id="rapat-selesai"
                  type="time"
                  value={waktuSelesai}
                  onChange={(e) => setWaktuSelesai(e.target.value)}
                  className="w-full h-9 px-1.5 rounded-lg glass-input font-mono text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="rapat-tempat"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
            >
              Tempat / Lokasi
            </label>
            <input
              id="rapat-tempat"
              type="text"
              value={tempat}
              onChange={(e) => setTempat(e.target.value)}
              placeholder="Contoh: Aula Dinas Pendidikan Kec. Selaawi"
              className="w-full h-9 px-3 rounded-lg glass-input text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
            />
          </div>

          <div>
            <label
              htmlFor="rapat-link-drive"
              className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
            >
              Link Google Drive
            </label>
            <div className="relative">
              <Link2
                className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="rapat-link-drive"
                type="url"
                value={linkDrive}
                onChange={(e) => setLinkDrive(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full h-9 pl-9 pr-3 rounded-lg glass-input text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-10 glass-btn-primary rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Simpan Data Rapat
          </button>
        </form>
      </section>
      )}

      {/* Daftar & Arsip Rapat */}
      <section className={`${readOnly ? 'lg:col-span-12' : 'lg:col-span-8'} glass-panel rounded-2xl overflow-hidden`}>
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-[#566E83] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              Daftar & Arsip Rapat
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {yearFilter !== 'semua'
                ? `${yearScopedRapat.length} rapat tahun ${yearFilter} · ${driveLinkedCount} dengan tautan Google Drive`
                : readOnly
                  ? `${rapatList.length} rapat dari Admin · ${driveLinkedCount} dengan tautan Google Drive`
                  : `${rapatList.length} rapat tercatat · ${driveLinkedCount} dengan tautan Google Drive`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <label htmlFor="rapat-year-filter" className="sr-only">
              Filter tahun rapat
            </label>
            <select
              id="rapat-year-filter"
              aria-label="Filter tahun rapat"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="h-9 px-3 rounded-lg glass-input text-xs font-medium text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
            >
              <option
                value="semua"
                className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white"
              >
                Semua Tahun
              </option>
              {availableYears.map((yr) => (
                <option
                  key={yr}
                  value={yr}
                  className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white"
                >
                  Tahun {yr}
                </option>
              ))}
            </select>

            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (filteredRapat.length === 0) {
                      onNotify('Tidak ada data rapat untuk diekspor.', 'error');
                      return;
                    }
                    downloadRapatExcel(filteredRapat);
                    onNotify('Rekap daftar rapat berhasil diunduh ke Excel (.xlsx).');
                  }}
                  className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet
                    className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  Ekspor Excel
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-9 px-3 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Cetak Daftar
                </button>
              </>
            )}
          </div>
        </div>

        {/* Pencarian */}
        <div className="p-4 border-b border-slate-200/80 dark:border-[#566E83] glass-inset no-print">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul rapat, tempat, atau tautan Google Drive..."
              className="w-full h-9 pl-9 pr-3 rounded-lg glass-input text-xs sm:text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
            />
          </div>
        </div>

        {/* Daftar Rapat */}
        {filteredRapat.length > 0 ? (
          <div className="divide-y divide-slate-200/70 dark:divide-[#4E6B84]/55">
            {filteredRapat.map((item) => {
              const timeRange =
                item.waktuMulai || item.waktuSelesai
                  ? `${item.waktuMulai || '--:--'} – ${item.waktuSelesai || 'Selesai'}`
                  : null;
              const safeDriveUrl = item.linkDrive
                ? normalizeSafeExternalUrl(item.linkDrive)
                : null;

              return (
                <article
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/35 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300 mb-1">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        {formatTanggalIndo(item.tanggal)}
                      </span>
                      {timeRange && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{timeRange}</span>
                        </>
                      )}
                      {item.tempat && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 truncate max-w-full">
                            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {item.tempat}
                          </span>
                        </>
                      )}
                    </div>

                    <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white leading-snug">
                      {item.judul}
                    </h4>

                    {safeDriveUrl && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs min-w-0">
                        <Link2
                          className="w-3.5 h-3.5 text-[#075A66] dark:text-[#4BE3F2] shrink-0"
                          aria-hidden="true"
                        />
                        <a
                          href={safeDriveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#075A66] dark:text-[#4BE3F2] font-medium hover:underline truncate inline-flex items-center gap-1"
                        >
                          <span className="truncate">{safeDriveUrl}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 no-print">
                    {safeDriveUrl && (
                      <a
                        href={safeDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-2.5 glass-btn-secondary rounded-lg text-xs font-medium text-[#075A66] dark:text-[#4BE3F2] inline-flex items-center gap-1.5"
                        title="Buka berkas Google Drive di tab baru"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Buka Drive
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        downloadRapatPdf(item);
                        onNotify(`PDF catatan rapat "${item.judul}" berhasil diunduh.`);
                      }}
                      className="h-8 px-2.5 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                      title="Unduh Catatan Rapat (PDF)"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      PDF
                    </button>
                    {!readOnly && (
                    <>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      aria-label={`Ubah rapat ${item.judul}`}
                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#075A66] dark:hover:text-[#4BE3F2] rounded-lg"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRapat(item.id)}
                      aria-label={`Hapus rapat ${item.judul}`}
                      className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center">
            <div className="w-11 h-11 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto mb-3.5">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              {rapatList.length === 0
                ? readOnly
                  ? 'Belum ada data rapat dari Admin'
                  : 'Belum ada catatan rapat'
                : 'Tidak ada rapat yang sesuai filter'}
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-sm mx-auto">
              {rapatList.length === 0
                ? readOnly
                  ? 'Data rapat yang dicatat oleh Admin akan tampil otomatis di sini.'
                  : 'Catat judul rapat, tanggal, waktu, tempat, dan tautan Google Drive melalui formulir di sebelah kiri.'
                : 'Ubah kata kunci pencarian atau pilihan tahun untuk melihat daftar rapat yang tersimpan.'}
            </p>
            {rapatList.length === 0 ? (
              !readOnly ? (
              <button
                type="button"
                onClick={() => judulInputRef.current?.focus()}
                className="mt-4 h-9 px-4 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 no-print"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Catat Rapat Pertama
              </button>
              ) : null
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setYearFilter('semua');
                }}
                className="mt-4 h-9 px-4 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white no-print"
              >
                Reset Filter
              </button>
            )}
          </div>
        )}
      </section>

      {/* Pop-up Modal Edit Data Rapat */}
      {!readOnly &&
        editingItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-rapat-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseEditModal();
            }}
            className="animate-backdrop-in fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/45 dark:bg-black/70 backdrop-blur-md no-print"
          >
            <div className="animate-modal-in glass-panel rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <h3
                    id="edit-rapat-modal-title"
                    className="font-display font-bold text-base sm:text-lg text-black dark:text-white"
                  >
                    Ubah Data Rapat
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                    Perbarui jadwal rapat, lokasi, atau tautan Google Drive
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseEditModal}
                  aria-label="Tutup jendela edit rapat"
                  className="w-8 h-8 rounded-lg glass-btn-secondary flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="edit-rapat-judul"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Judul / Topik Rapat *
                  </label>
                  <input
                    ref={editJudulInputRef}
                    id="edit-rapat-judul"
                    type="text"
                    value={editJudul}
                    onChange={(e) => setEditJudul(e.target.value)}
                    placeholder="Contoh: Rapat Koordinasi Kepala SD Se-Kec. Selaawi"
                    required
                    className="w-full h-9 px-3 rounded-lg glass-input text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="edit-rapat-tanggal"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Tanggal *
                    </label>
                    <input
                      id="edit-rapat-tanggal"
                      type="date"
                      value={editTanggal}
                      onChange={(e) => setEditTanggal(e.target.value)}
                      required
                      className="w-full h-9 px-2.5 rounded-lg glass-input font-mono text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="edit-rapat-mulai"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Mulai
                      </label>
                      <input
                        id="edit-rapat-mulai"
                        type="time"
                        value={editWaktuMulai}
                        onChange={(e) => setEditWaktuMulai(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg glass-input font-mono text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="edit-rapat-selesai"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Selesai
                      </label>
                      <input
                        id="edit-rapat-selesai"
                        type="time"
                        value={editWaktuSelesai}
                        onChange={(e) => setEditWaktuSelesai(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg glass-input font-mono text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-rapat-tempat"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Tempat / Lokasi
                  </label>
                  <input
                    id="edit-rapat-tempat"
                    type="text"
                    value={editTempat}
                    onChange={(e) => setEditTempat(e.target.value)}
                    placeholder="Contoh: Aula Dinas Pendidikan Kec. Selaawi"
                    className="w-full h-9 px-3 rounded-lg glass-input text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-rapat-link-drive"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Link Google Drive
                  </label>
                  <div className="relative">
                    <Link2
                      className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="edit-rapat-link-drive"
                      type="url"
                      value={editLinkDrive}
                      onChange={(e) => setEditLinkDrive(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="w-full h-9 pl-9 pr-3 rounded-lg glass-input text-sm text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12B5C9]/40 focus:border-[#12B5C9]"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/80 dark:border-[#4B6073] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={handleCloseEditModal}
                    className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium text-black dark:text-white glass-btn-secondary rounded-xl transition-all"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold glass-btn-primary rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
