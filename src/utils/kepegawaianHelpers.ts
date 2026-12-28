import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatTanggalIndo, parseBirthDateFromTtl } from './asnCalculations';

export function sanitizeNipInput(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === '-') return '-';
  return raw.replace(/[^\d]/g, '').slice(0, 18);
}

export function validateNipField(raw: string, label: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;
  if (!/^\d{18}$/.test(trimmed)) {
    return `${label} harus berupa angka sebanyak 18 digit, atau kosongkan / isi simbol "-".`;
  }
  return null;
}

export function splitTempatTanggalLahir(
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

export function formatTempatTanggalLahir(tempat: string, tanggalIso: string): string {
  const cleanTempat = tempat.trim();
  const cleanDate = tanggalIso.trim();
  const formattedDate = cleanDate ? formatTanggalIndo(cleanDate) : '';
  if (cleanTempat && formattedDate) return `${cleanTempat}, ${formattedDate}`;
  return cleanTempat || formattedDate;
}

export function openDatePickerById(inputId: string) {
  const el = document.getElementById(inputId) as HTMLInputElement | null;
  if (!el) return;
  el.focus();
  try {
    el.showPicker?.();
  } catch {
    // Fallback gracefully if browser disallows programmatic showPicker
  }
}

export function parseOptInt(raw: string, maxVal: number): number | undefined {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.min(maxVal, Math.floor(n));
}

export const AGAMA_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Budha',
  'Konghucu',
  'Lainnya',
];

export const JENIS_PTK_GURU_OPTIONS = [
  'Guru Kelas',
  'Guru PAI',
  'Guru PJOK',
  'Guru Mapel Lainnya',
  'Kepala Sekolah',
];

export const JENIS_PTK_TENDIK_OPTIONS = [
  'Tenaga Administrasi',
  'Penjaga Sekolah',
  'Pustakawan',
  'Operator Sekolah',
  'Tenaga Teknis Lainnya',
];

export const PENDIDIKAN_GURU_OPTIONS = ['SMA / Sederajat', 'D2', 'D3', 'D4 / S1', 'S2', 'S3'];
export const PENDIDIKAN_TENDIK_OPTIONS = [
  'SD',
  'SMP',
  'SMA / Sederajat',
  'D2',
  'D3',
  'D4 / S1',
  'S2',
  'S3',
];

export const STATUS_KEPALA_SEKOLAH_OPTIONS = ['Depinitip', 'Plt.'] as const;

export const GOLONGAN_JABATAN_OPTIONS = [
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

export function downloadKepegawaianExcel(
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

export function downloadKepegawaianPdf(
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
