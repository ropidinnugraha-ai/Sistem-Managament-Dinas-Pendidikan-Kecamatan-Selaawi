import * as XLSX from 'xlsx';
import {
  parseAdministrasiSuratRows,
  parseDashboardAgendaRows,
  parseKeuanganPembayaranKoranRows,
  parseKeuanganPenerimaanSdRows,
  parseKeuanganRincianRows,
  parseMasaPensiunRows,
} from './excelFinanceParsers';
import { normalizeHeader } from './excelImportParsers';
import type { ExcelImportResult, ExcelImportTarget } from './excelImportTypes';
import {
  parseDaftar1GuruRows,
  parseDaftar1SiswaRows,
  parseDaftar1TendikRows,
  parseProfilGuruRows,
  parseProfilSekolahRows,
  parseProfilTendikRows,
} from './excelKepegawaianParsers';

export type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
  KeuanganRincianImportPayload,
  MasaPensiunImportRow,
  MonthlyProvidedMap,
  RekapPembayaranKoranImportMeta,
  RekapPenerimaanSdImportMeta,
} from './excelImportTypes';
export { downloadExcelTemplateForTarget } from './excelTemplates';

function pickBestSheetName(sheetNames: string[], target: ExcelImportTarget): string {
  const hints: Record<ExcelImportTarget, string[]> = {
    'dashboard-agenda': ['agenda'],
    'administrasi-surat': ['surat'],
    'daftar1-siswa': ['siswa', 'daftar 1 siswa'],
    'daftar1-guru': ['guru', 'daftar 1 guru'],
    'daftar1-tendik': ['tendik', 'daftar 1 tendik'],
    'profil-sekolah': ['profil sekolah', 'sekolah'],
    'profil-guru': ['profil guru', 'guru'],
    'profil-tendik': ['profil tendik', 'tendik'],
    'masa-pensiun': ['pensiun', 'masa kerja'],
    'keuangan-rincian': ['rekap keseluruhan', 'keseluruhan', 'rincian'],
    'keuangan-penerimaan-sd': ['rekap penerimaan sd', 'penerimaan sd'],
    'keuangan-pembayaran-koran': ['rekap pembayaran koran', 'pembayaran koran'],
  };
  const targetHints = hints[target];
  for (const hint of targetHints) {
    const found = sheetNames.find((name) => normalizeHeader(name).includes(hint));
    if (found) return found;
  }
  return sheetNames[0];
}

export async function parseExcelFileForTarget(
  file: File,
  target: ExcelImportTarget
): Promise<ExcelImportResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }
  const sheetName = pickBestSheetName(workbook.SheetNames, target);
  const worksheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (!rows || rows.length < 2) {
    throw new Error('File Excel kosong atau tidak memiliki baris data.');
  }

  switch (target) {
    case 'dashboard-agenda': {
      const parsed = parseDashboardAgendaRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Agenda Kerja yang valid pada file.');
      }
      return { target, rows: parsed.rows, presentFields: parsed.presentFields, sheetName };
    }
    case 'administrasi-surat': {
      const parsed = parseAdministrasiSuratRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Surat Masuk/Keluar yang valid pada file.');
      }
      return { target, rows: parsed.rows, presentFields: parsed.presentFields, sheetName };
    }
    case 'profil-sekolah': {
      const parsed = parseProfilSekolahRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Profil Sekolah yang valid pada file.');
      }
      return { target, rows: parsed.rows, presentFields: parsed.presentFields, sheetName };
    }
    case 'profil-guru': {
      const parsed = parseProfilGuruRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Profil Guru yang valid pada file.');
      }
      return { target, rows: parsed.rows, presentFields: parsed.presentFields, sheetName };
    }
    case 'profil-tendik': {
      const parsed = parseProfilTendikRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Profil Tendik yang valid pada file.');
      }
      return { target, rows: parsed.rows, presentFields: parsed.presentFields, sheetName };
    }
    case 'masa-pensiun': {
      const parsed = parseMasaPensiunRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Masa Kerja & Pensiun ASN yang valid pada file.');
      }
      return { target, rows: parsed, sheetName };
    }
    case 'daftar1-siswa': {
      const parsed = parseDaftar1SiswaRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Daftar 1 Siswa yang valid pada file.');
      }
      return { target, rows: parsed, sheetName };
    }
    case 'daftar1-guru': {
      const parsed = parseDaftar1GuruRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Daftar 1 Guru yang valid pada file.');
      }
      return { target, rows: parsed, sheetName };
    }
    case 'daftar1-tendik': {
      const parsed = parseDaftar1TendikRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Daftar 1 Tendik yang valid pada file.');
      }
      return { target, rows: parsed, sheetName };
    }
    case 'keuangan-rincian': {
      const parsed = parseKeuanganRincianRows(rows);
      if (parsed.pemasukan.length === 0 && parsed.pengeluaran.length === 0) {
        throw new Error('Tidak ditemukan rincian Pemasukan atau Pengeluaran yang valid pada file.');
      }
      return { target, payload: parsed, sheetName };
    }
    case 'keuangan-penerimaan-sd': {
      const parsed = parseKeuanganPenerimaanSdRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Rekap Penerimaan SD yang valid pada file.');
      }
      return {
        target,
        tahun: parsed.tahun,
        rows: parsed.rows,
        rowMeta: parsed.rowMeta,
        sheetName,
      };
    }
    case 'keuangan-pembayaran-koran': {
      const parsed = parseKeuanganPembayaranKoranRows(rows);
      if (parsed.rows.length === 0) {
        throw new Error('Tidak ditemukan data Rekap Pembayaran Koran yang valid pada file.');
      }
      return {
        target,
        tahun: parsed.tahun,
        rows: parsed.rows,
        rowMeta: parsed.rowMeta,
        sheetName,
      };
    }
  }
}
