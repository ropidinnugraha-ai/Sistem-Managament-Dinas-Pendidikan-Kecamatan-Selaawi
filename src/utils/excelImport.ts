import * as XLSX from 'xlsx';
import type {
  AgendaCategory,
  AgendaItem,
  AsnNonAsnCount,
  BupOption,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SchoolStatus,
  Daftar1SiswaItem,
  GenderCount,
  KepegawaianStatus,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SuratItem,
} from '../types/finance';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  DAFTAR1_SCHOOL_PRESETS,
} from './daftar1Template';
import { getTodayIso } from './formatters';
import {
  canonicalizeSchoolName,
  normalizeSchoolKey,
} from './masterKoranSekolah';
import {
  canonicalizeMediaName,
  createEmptyMonthlyAmounts,
  formatTanggalHariIndo,
  MONTH_KEYS,
  MONTH_LABELS,
  parseIndoTanggalToIso,
  type MonthKey,
  type MonthlyAmounts,
  type RekapPemasukanItem,
  type RekapPembayaranKoranRow,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
} from './rekapKoranStorage';

export type ExcelImportTarget =
  | 'dashboard-agenda'
  | 'administrasi-surat'
  | 'daftar1-siswa'
  | 'daftar1-guru'
  | 'daftar1-tendik'
  | 'profil-sekolah'
  | 'profil-guru'
  | 'profil-tendik'
  | 'masa-pensiun'
  | 'keuangan-rincian'
  | 'keuangan-penerimaan-sd'
  | 'keuangan-pembayaran-koran';

export type ExcelImportMode = 'merge' | 'replace';

export interface MasaPensiunImportRow {
  kategori: 'Kepala Sekolah' | 'Guru ASN' | 'Tendik ASN';
  nama: string;
  nip: string;
  unitKerja: string;
  tanggalLahir?: string;
  bup?: BupOption;
  tmtCpns?: string;
  tmtPns?: string;
  golongan?: string;
  tmtGolonganTerakhir?: string;
  mkgSkTahun?: number;
  mkgSkBulan?: number;
  pmkTahun?: number;
  pmkBulan?: number;
}

export interface KeuanganRincianImportPayload {
  tahun?: number;
  pemasukan: Array<Omit<RekapPemasukanItem, 'id'>>;
  pengeluaran: Array<Omit<RekapPengeluaranItem, 'id'>>;
}

export type MonthlyProvidedMap = Record<MonthKey, boolean>;

export interface RekapPenerimaanSdImportMeta {
  tarifProvided: boolean;
  ketProvided: boolean;
  bulanProvided: MonthlyProvidedMap;
}

export interface RekapPembayaranKoranImportMeta {
  petugasProvided: boolean;
  tarifProvided: boolean;
  ketProvided: boolean;
  bulanProvided: MonthlyProvidedMap;
}

export type ExcelImportResult =
  | {
      target: 'dashboard-agenda';
      rows: Array<Omit<AgendaItem, 'id' | 'createdAt'>>;
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | {
      target: 'administrasi-surat';
      rows: Array<Omit<SuratItem, 'id'>>;
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | { target: 'daftar1-siswa'; rows: Omit<Daftar1SiswaItem, 'id'>[]; sheetName: string }
  | { target: 'daftar1-guru'; rows: Omit<Daftar1GuruItem, 'id'>[]; sheetName: string }
  | { target: 'daftar1-tendik'; rows: Omit<Daftar1Item, 'id'>[]; sheetName: string }
  | {
      target: 'profil-sekolah';
      rows: Omit<ProfilSekolahItem, 'id'>[];
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | {
      target: 'profil-guru';
      rows: Omit<ProfilGuruItem, 'id'>[];
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | {
      target: 'profil-tendik';
      rows: Omit<ProfilTendikItem, 'id'>[];
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | { target: 'masa-pensiun'; rows: MasaPensiunImportRow[]; sheetName: string }
  | { target: 'keuangan-rincian'; payload: KeuanganRincianImportPayload; sheetName: string }
  | {
      target: 'keuangan-penerimaan-sd';
      tahun?: number;
      rows: Array<Omit<RekapPenerimaanSdRow, 'id'>>;
      rowMeta?: RekapPenerimaanSdImportMeta[];
      sheetName: string;
    }
  | {
      target: 'keuangan-pembayaran-koran';
      tahun?: number;
      rows: Array<Omit<RekapPembayaranKoranRow, 'id'>>;
      rowMeta?: RekapPembayaranKoranImportMeta[];
      sheetName: string;
    };

function cellStr(row: unknown[], index: number): string {
  if (index < 0 || index >= row.length) return '';
  const val = row[index];
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (str === '#REF!' || str === '#N/A' || str === '#VALUE!' || str === '#DIV/0!') return '';
  return str;
}

function isCellBlank(row: unknown[], index: number): boolean {
  if (index < 0 || index >= row.length) return true;
  const val = row[index];
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return (
      trimmed === '' ||
      trimmed === '#REF!' ||
      trimmed === '#N/A' ||
      trimmed === '#VALUE!' ||
      trimmed === '#DIV/0!'
    );
  }
  return false;
}

function clampStr(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen).trim();
}

function cellNum(row: unknown[], index: number): number {
  if (index < 0 || index >= row.length) return 0;
  const val = row[index];
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? Math.round(val) : 0;
  }
  const raw = cellStr(row, index);
  if (!raw) return 0;
  const cleaned = raw.replace(/[^\d-]/g, '');
  if (!cleaned) return 0;
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function cellCurrencyNum(row: unknown[], index: number): number {
  if (index < 0 || index >= row.length) return 0;
  const val = row[index];
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? Math.round(val) : 0;
  }
  const raw = cellStr(row, index);
  if (!raw) return 0;
  const withoutRp = raw.replace(/rp\.?/gi, '').trim();
  if (/^\d+(\.\d{1,2})?$/.test(withoutRp)) {
    const n = Math.round(Number(withoutRp));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  const noDecimals = withoutRp.replace(/,\d{1,2}$/, '');
  const digits = noDecimals.replace(/[^\d-]/g, '');
  if (!digits) return 0;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseExcelDateToIso(row: unknown[], index: number, fallbackIso = ''): string {
  if (index < 0 || index >= row.length) return fallbackIso;
  const val = row[index];
  if (typeof val === 'number' && Number.isFinite(val) && val > 1000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const raw = cellStr(row, index);
  if (!raw || raw === '-') return fallbackIso;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const indoIso = parseIndoTanggalToIso(raw);
  if (indoIso) return indoIso;
  const dmyMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    return `${dmyMatch[3]}-${m}-${d}`;
  }
  const ymdSlash = raw.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (ymdSlash) {
    return `${ymdSlash[1]}-${ymdSlash[2].padStart(2, '0')}-${ymdSlash[3].padStart(2, '0')}`;
  }
  return fallbackIso;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSummaryOrEmptyName(name: string): boolean {
  const cleaned = name.replace(/\s+/g, '').toUpperCase();
  if (!cleaned) return true;
  if (
    cleaned === 'JUMLAH' ||
    cleaned === 'TOTAL' ||
    cleaned === 'SUBTOTAL' ||
    cleaned === 'NAMASEKOLAH' ||
    cleaned === 'NAMA' ||
    cleaned === 'NAMAGURU' ||
    cleaned === 'NAMATENDIK' ||
    cleaned === 'NAMAMEDIA' ||
    cleaned === 'NAMAMEDIAKORAN'
  ) {
    return true;
  }
  if (cleaned.startsWith('#REF')) return true;
  return false;
}

function detectSchoolStatus(
  statusCellN: string,
  statusCellS: string,
  fallbackStatus: Daftar1SchoolStatus = 'N'
): Daftar1SchoolStatus {
  const n = statusCellN.trim().toLowerCase();
  const s = statusCellS.trim().toLowerCase();
  if (s === 'v' || s === '✓' || s === '1' || s === 's' || s === 'swasta') return 'S';
  if (n === 'v' || n === '✓' || n === '1' || n === 'n' || n === 'negeri') return 'N';
  if (n === 'swasta' || n === 's') return 'S';
  return fallbackStatus;
}

function readGender(row: unknown[], lIdx: number): GenderCount {
  return { l: cellNum(row, lIdx), p: cellNum(row, lIdx + 1) };
}

function readAsnNonAsn(row: unknown[], startIdx: number): AsnNonAsnCount {
  return {
    asn: { l: cellNum(row, startIdx), p: cellNum(row, startIdx + 1) },
    nonAsn: { l: cellNum(row, startIdx + 2), p: cellNum(row, startIdx + 3) },
  };
}

function findHeaderRowIndex(
  rows: unknown[][],
  keywords: string[],
  minMatches = 2
): number {
  const limit = Math.min(rows.length, 25);
  const normalizedKeywords = keywords.map(normalizeHeader).filter(Boolean);
  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < limit; i++) {
    const cells = (rows[i] ?? []).map(normalizeHeader).filter(Boolean);
    if (cells.length < 2) continue;
    let matchedCount = 0;
    for (const kw of normalizedKeywords) {
      if (cells.some((c) => c === kw || c.includes(kw))) {
        matchedCount++;
      }
    }
    if (matchedCount >= minMatches && matchedCount > bestScore) {
      bestScore = matchedCount;
      bestIdx = i;
    }
  }

  if (bestIdx >= 0) return bestIdx;

  // Fallback: match at least 1 keyword only on multi-column rows (never single-cell title banners)
  for (let i = 0; i < limit; i++) {
    const cells = (rows[i] ?? []).map(normalizeHeader).filter(Boolean);
    if (cells.length < 2) continue;
    if (normalizedKeywords.some((kw) => cells.some((c) => c === kw || c.includes(kw)))) {
      return i;
    }
  }

  return -1;
}

function findColumnIndex(
  headers: string[],
  aliases: string[],
  excludeSubstrings: string[] = []
): number {
  const normalizedAliases = aliases.map(normalizeHeader).filter(Boolean);
  const normalizedExcludes = excludeSubstrings.map(normalizeHeader).filter(Boolean);
  const isAllowed = (h: string) =>
    h.length > 0 && !normalizedExcludes.some((ex) => h.includes(ex));

  for (const alias of normalizedAliases) {
    const idx = headers.findIndex((h) => isAllowed(h) && h === alias);
    if (idx !== -1) return idx;
  }
  for (const alias of normalizedAliases) {
    const idx = headers.findIndex((h) => isAllowed(h) && h.includes(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

const VALID_BULAN_LIST = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function normalizeBulanLabel(raw: string): string | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  const exact = VALID_BULAN_LIST.find((b) => b.toLowerCase() === lower);
  if (exact) return exact;
  const prefix = VALID_BULAN_LIST.find((b) => b.toLowerCase().startsWith(lower.slice(0, 3)));
  return prefix ?? null;
}

function detectDaftar1PeriodFromRows(rows: unknown[][]): { bulan?: string; tahun?: string } {
  const topText = rows
    .slice(0, 6)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ');
  const m = topText.match(
    /\bBULAN\s+(JANUARI|FEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|DESEMBER)\s+TAHUN\s+(20\d{2})\b/i
  );
  if (m) {
    return {
      bulan: normalizeBulanLabel(m[1]) ?? undefined,
      tahun: m[2],
    };
  }
  const yearOnly = topText.match(/\b(202[4-9]|203\d)\b/);
  return {
    tahun: yearOnly?.[1],
  };
}

function parseProfilSekolahRows(rows: unknown[][]): {
  rows: Omit<ProfilSekolahItem, 'id'>[];
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nama sekolah',
      'npsn',
      'status',
      'nama kepala sekolah',
      'nip kepala sekolah',
      'golongan jabatan',
      'gugus',
      'alamat',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxNama = findColumnIndex(headers, ['nama sekolah', 'satuan pendidikan', 'sekolah']);
  const idxNpsn = findColumnIndex(headers, ['npsn']);
  const idxStatus = findColumnIndex(
    headers,
    ['status sekolah', 'status'],
    ['kepala sekolah', 'kepsek']
  );
  const idxKepsek = findColumnIndex(headers, [
    'nama kepala sekolah',
    'kepala sekolah',
    'kepsek',
  ]);
  const idxNipKepsek = findColumnIndex(
    headers,
    ['nip kepala sekolah', 'nip kepsek', 'nip'],
    ['pengawas']
  );
  const idxStatusKepsek = findColumnIndex(headers, [
    'status kepala sekolah',
    'status kepsek',
    'kepsek status',
  ]);
  const idxGolJabatan = findColumnIndex(headers, [
    'golongan jabatan',
    'pangkat golongan',
    'golongan',
    'jabatan',
  ]);
  const idxGugus = findColumnIndex(headers, ['gugus']);
  const idxNamaPengawas = findColumnIndex(headers, [
    'nama pengawas',
    'pengawas sekolah',
    'pengawas',
  ]);
  const idxNipPengawas = findColumnIndex(headers, ['nip pengawas pembina', 'nip pengawas']);
  const idxAlamat = findColumnIndex(headers, ['alamat', 'lokasi']);

  const hasExplicitHeader = headerIdx >= 0;
  const colNama = idxNama >= 0 ? idxNama : 1;
  const colNpsn = idxNpsn >= 0 ? idxNpsn : hasExplicitHeader ? -1 : 2;
  const colStatus = idxStatus >= 0 ? idxStatus : hasExplicitHeader ? -1 : 3;
  const colKepsek = idxKepsek >= 0 ? idxKepsek : hasExplicitHeader ? -1 : 4;
  const colNipKepsek = idxNipKepsek >= 0 ? idxNipKepsek : hasExplicitHeader ? -1 : 5;
  const colAlamat = idxAlamat >= 0 ? idxAlamat : hasExplicitHeader ? -1 : 6;

  const result: Omit<ProfilSekolahItem, 'id'>[] = [];
  const presentFields: Array<Record<string, boolean>> = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawNamaSekolah = clampStr(cellStr(row, colNama), 200);
    if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
    const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
    );
    const rawStatus = colStatus >= 0 ? cellStr(row, colStatus).toLowerCase() : '';
    const status: 'Negeri' | 'Swasta' =
      rawStatus === 'swasta' || rawStatus === 's'
        ? 'Swasta'
        : rawStatus === 'negeri' || rawStatus === 'n'
          ? 'Negeri'
          : preset?.statusSekolah === 'S'
            ? 'Swasta'
            : 'Negeri';

    const rawNpsn = colNpsn >= 0 ? cellStr(row, colNpsn) : '';
    const rawKepsek = colKepsek >= 0 ? cellStr(row, colKepsek) : '';
    const rawNipKepsek = colNipKepsek >= 0 ? cellStr(row, colNipKepsek) : '';
    const rawStatusKepsek = idxStatusKepsek >= 0 ? cellStr(row, idxStatusKepsek) : '';
    const rawGolJabatan = idxGolJabatan >= 0 ? cellStr(row, idxGolJabatan) : '';
    const rawGugus = idxGugus >= 0 ? cellStr(row, idxGugus) : '';
    const rawNamaPengawas = idxNamaPengawas >= 0 ? cellStr(row, idxNamaPengawas) : '';
    const rawNipPengawas = idxNipPengawas >= 0 ? cellStr(row, idxNipPengawas) : '';
    const rawAlamat = colAlamat >= 0 ? cellStr(row, colAlamat) : '';

    presentFields.push({
      npsn: colNpsn >= 0 && !isCellBlank(row, colNpsn),
      status: colStatus >= 0 && rawStatus !== '',
      namaKepalaSekolah: colKepsek >= 0 && !isCellBlank(row, colKepsek),
      nipKepalaSekolah: colNipKepsek >= 0 && !isCellBlank(row, colNipKepsek),
      statusKepalaSekolah: idxStatusKepsek >= 0 && !isCellBlank(row, idxStatusKepsek),
      golonganJabatan: idxGolJabatan >= 0 && !isCellBlank(row, idxGolJabatan),
      gugus: idxGugus >= 0 && !isCellBlank(row, idxGugus),
      namaPengawas: idxNamaPengawas >= 0 && !isCellBlank(row, idxNamaPengawas),
      nipPengawas: idxNipPengawas >= 0 && !isCellBlank(row, idxNipPengawas),
      alamat: colAlamat >= 0 && !isCellBlank(row, colAlamat),
    });

    result.push({
      namaSekolah,
      npsn: rawNpsn || preset?.npsn || '',
      status,
      namaKepalaSekolah: rawKepsek,
      nipKepalaSekolah: rawNipKepsek === '-' ? '' : rawNipKepsek,
      statusKepalaSekolah: rawStatusKepsek,
      golonganJabatan: rawGolJabatan,
      gugus: rawGugus,
      namaPengawas: rawNamaPengawas,
      nipPengawas: rawNipPengawas === '-' ? '' : rawNipPengawas,
      alamat: rawAlamat,
    });
  }

  return { rows: result, presentFields };
}

function normalizeKepegawaianStatusValue(raw: string): KepegawaianStatus {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('non') || lower === 'honorer' || lower === 'gtt' || lower === 'ptt') {
    return 'Non ASN';
  }
  return 'ASN';
}

function parseProfilGuruRows(rows: unknown[][]): {
  rows: Omit<ProfilGuruItem, 'id'>[];
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nama',
      'nip',
      'asal sekolah',
      'tempat tanggal lahir',
      'status',
      'agama',
      'jenis ptk',
      'pendidikan terakhir',
      'tahun sertifikasi',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxNama = findColumnIndex(headers, ['nama guru', 'nama lengkap', 'nama']);
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxAsalSekolah = findColumnIndex(headers, [
    'asal sekolah',
    'unit kerja',
    'nama sekolah',
    'sekolah',
  ]);
  const idxTtl = findColumnIndex(headers, ['tempat tanggal lahir', 'ttl']);
  const idxTglLahir = findColumnIndex(headers, ['tanggal lahir', 'tgl lahir']);
  const idxStatus = findColumnIndex(headers, ['status kepegawaian', 'status']);
  const idxAgama = findColumnIndex(headers, ['agama']);
  const idxJenisPtk = findColumnIndex(headers, ['jenis ptk', 'ptk', 'jabatan']);
  const idxPendidikan = findColumnIndex(headers, ['pendidikan terakhir', 'pendidikan']);
  const idxSertifikasi = findColumnIndex(headers, ['tahun sertifikasi', 'sertifikasi']);
  const idxGolongan = findColumnIndex(headers, ['pangkat golongan', 'golongan', 'pangkat', 'gol']);
  const idxTmtCpns = findColumnIndex(headers, ['tmt cpns', 'cpns']);
  const idxTmtPns = findColumnIndex(headers, ['tmt pns', 'pns'], ['cpns']);
  const idxTmtGol = findColumnIndex(headers, [
    'tmt golongan terakhir',
    'tmt golongan',
    'tmt pangkat terakhir',
    'tmt pangkat',
    'tmt kepangkatan',
  ]);
  const idxBup = findColumnIndex(headers, ['bup th', 'bup', 'usia pensiun']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colNip = idxNip >= 0 ? idxNip : hasExplicitHeader ? -1 : 2;
  const colTtl = idxTtl >= 0 ? idxTtl : hasExplicitHeader ? -1 : 3;
  const colStatus = idxStatus >= 0 ? idxStatus : hasExplicitHeader ? -1 : 4;
  const colAgama = idxAgama >= 0 ? idxAgama : hasExplicitHeader ? -1 : 5;
  const colJenis = idxJenisPtk >= 0 ? idxJenisPtk : hasExplicitHeader ? -1 : 6;
  const colPend = idxPendidikan >= 0 ? idxPendidikan : hasExplicitHeader ? -1 : 7;
  const colSert = idxSertifikasi >= 0 ? idxSertifikasi : hasExplicitHeader ? -1 : 8;

  const result: Omit<ProfilGuruItem, 'id'>[] = [];
  const presentFields: Array<Record<string, boolean>> = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nama = clampStr(cellStr(row, colNama), 200);
    if (isSummaryOrEmptyName(nama)) continue;

    const rawNip = colNip >= 0 ? cellStr(row, colNip) : '';
    const rawAsal = idxAsalSekolah >= 0 ? cellStr(row, idxAsalSekolah) : '';
    const rawTtl = colTtl >= 0 ? cellStr(row, colTtl) : '';
    const rawStatus = colStatus >= 0 ? cellStr(row, colStatus) : '';
    const rawAgama = colAgama >= 0 ? cellStr(row, colAgama) : '';
    const rawJenis = colJenis >= 0 ? cellStr(row, colJenis) : '';
    const rawPend = colPend >= 0 ? cellStr(row, colPend) : '';
    const rawSert = colSert >= 0 ? cellStr(row, colSert) : '';
    const rawGol = idxGolongan >= 0 ? cellStr(row, idxGolongan) : '';
    const tglLahirIso = idxTglLahir >= 0 ? parseExcelDateToIso(row, idxTglLahir, '') : '';
    const tmtCpnsIso = idxTmtCpns >= 0 ? parseExcelDateToIso(row, idxTmtCpns, '') : '';
    const tmtPnsIso = idxTmtPns >= 0 ? parseExcelDateToIso(row, idxTmtPns, '') : '';
    const tmtGolIso = idxTmtGol >= 0 ? parseExcelDateToIso(row, idxTmtGol, '') : '';
    const bupNum = idxBup >= 0 ? cellNum(row, idxBup) : 0;
    const bup: BupOption | undefined =
      bupNum === 58 || bupNum === 60 || bupNum === 65 ? bupNum : undefined;

    presentFields.push({
      nip: colNip >= 0 && !isCellBlank(row, colNip) && rawNip !== '-',
      asalSekolah: idxAsalSekolah >= 0 && !isCellBlank(row, idxAsalSekolah),
      tempatTanggalLahir: colTtl >= 0 && !isCellBlank(row, colTtl),
      status: colStatus >= 0 && rawStatus !== '',
      agama: colAgama >= 0 && rawAgama !== '',
      jenisPtk: colJenis >= 0 && rawJenis !== '',
      pendidikanTerakhir: colPend >= 0 && rawPend !== '',
      tahunSertifikasi: colSert >= 0,
      golongan: idxGolongan >= 0 && !isCellBlank(row, idxGolongan) && rawGol !== '-',
      tanggalLahir: idxTglLahir >= 0 && Boolean(tglLahirIso),
      bup: idxBup >= 0 && Boolean(bup),
      tmtCpns: idxTmtCpns >= 0 && Boolean(tmtCpnsIso),
      tmtPns: idxTmtPns >= 0 && Boolean(tmtPnsIso),
      tmtGolonganTerakhir: idxTmtGol >= 0 && Boolean(tmtGolIso),
    });

    result.push({
      nama,
      nip: rawNip === '-' ? '' : rawNip,
      asalSekolah: rawAsal ? canonicalizeSchoolName(rawAsal) : undefined,
      tempatTanggalLahir: rawTtl,
      status: normalizeKepegawaianStatusValue(rawStatus),
      agama: rawAgama || 'Islam',
      jenisPtk: rawJenis || 'Guru Kelas',
      pendidikanTerakhir: rawPend || 'D4 / S1',
      tahunSertifikasi: rawSert,
      golongan: rawGol && rawGol !== '-' ? rawGol : undefined,
      tanggalLahir: tglLahirIso || undefined,
      bup,
      tmtCpns: tmtCpnsIso || undefined,
      tmtPns: tmtPnsIso || undefined,
      tmtGolonganTerakhir: tmtGolIso || undefined,
    });
  }

  return { rows: result, presentFields };
}

function parseProfilTendikRows(rows: unknown[][]): {
  rows: Omit<ProfilTendikItem, 'id'>[];
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nama',
      'nip',
      'asal sekolah',
      'tempat tanggal lahir',
      'status',
      'agama',
      'jenis ptk',
      'pendidikan terakhir',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxNama = findColumnIndex(headers, ['nama tendik', 'nama lengkap', 'nama']);
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxAsalSekolah = findColumnIndex(headers, [
    'asal sekolah',
    'unit kerja',
    'nama sekolah',
    'sekolah',
  ]);
  const idxTtl = findColumnIndex(headers, ['tempat tanggal lahir', 'ttl']);
  const idxTglLahir = findColumnIndex(headers, ['tanggal lahir', 'tgl lahir']);
  const idxStatus = findColumnIndex(headers, ['status kepegawaian', 'status']);
  const idxAgama = findColumnIndex(headers, ['agama']);
  const idxJenisPtk = findColumnIndex(headers, ['jenis ptk', 'ptk', 'jabatan']);
  const idxPendidikan = findColumnIndex(headers, ['pendidikan terakhir', 'pendidikan']);
  const idxGolongan = findColumnIndex(headers, ['pangkat golongan', 'golongan', 'pangkat', 'gol']);
  const idxTmtCpns = findColumnIndex(headers, ['tmt cpns', 'cpns']);
  const idxTmtPns = findColumnIndex(headers, ['tmt pns', 'pns'], ['cpns']);
  const idxTmtGol = findColumnIndex(headers, [
    'tmt golongan terakhir',
    'tmt golongan',
    'tmt pangkat terakhir',
    'tmt pangkat',
    'tmt kepangkatan',
  ]);
  const idxBup = findColumnIndex(headers, ['bup th', 'bup', 'usia pensiun']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colNip = idxNip >= 0 ? idxNip : hasExplicitHeader ? -1 : 2;
  const colTtl = idxTtl >= 0 ? idxTtl : hasExplicitHeader ? -1 : 3;
  const colStatus = idxStatus >= 0 ? idxStatus : hasExplicitHeader ? -1 : 4;
  const colAgama = idxAgama >= 0 ? idxAgama : hasExplicitHeader ? -1 : 5;
  const colJenis = idxJenisPtk >= 0 ? idxJenisPtk : hasExplicitHeader ? -1 : 6;
  const colPend = idxPendidikan >= 0 ? idxPendidikan : hasExplicitHeader ? -1 : 7;

  const result: Omit<ProfilTendikItem, 'id'>[] = [];
  const presentFields: Array<Record<string, boolean>> = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nama = clampStr(cellStr(row, colNama), 200);
    if (isSummaryOrEmptyName(nama)) continue;

    const rawNip = colNip >= 0 ? cellStr(row, colNip) : '';
    const rawAsal = idxAsalSekolah >= 0 ? cellStr(row, idxAsalSekolah) : '';
    const rawTtl = colTtl >= 0 ? cellStr(row, colTtl) : '';
    const rawStatus = colStatus >= 0 ? cellStr(row, colStatus) : '';
    const rawAgama = colAgama >= 0 ? cellStr(row, colAgama) : '';
    const rawJenis = colJenis >= 0 ? cellStr(row, colJenis) : '';
    const rawPend = colPend >= 0 ? cellStr(row, colPend) : '';
    const rawGol = idxGolongan >= 0 ? cellStr(row, idxGolongan) : '';
    const tglLahirIso = idxTglLahir >= 0 ? parseExcelDateToIso(row, idxTglLahir, '') : '';
    const tmtCpnsIso = idxTmtCpns >= 0 ? parseExcelDateToIso(row, idxTmtCpns, '') : '';
    const tmtPnsIso = idxTmtPns >= 0 ? parseExcelDateToIso(row, idxTmtPns, '') : '';
    const tmtGolIso = idxTmtGol >= 0 ? parseExcelDateToIso(row, idxTmtGol, '') : '';
    const bupNum = idxBup >= 0 ? cellNum(row, idxBup) : 0;
    const bup: BupOption | undefined =
      bupNum === 58 || bupNum === 60 || bupNum === 65 ? bupNum : undefined;

    presentFields.push({
      nip: colNip >= 0 && !isCellBlank(row, colNip) && rawNip !== '-',
      asalSekolah: idxAsalSekolah >= 0 && !isCellBlank(row, idxAsalSekolah),
      tempatTanggalLahir: colTtl >= 0 && !isCellBlank(row, colTtl),
      status: colStatus >= 0 && rawStatus !== '',
      agama: colAgama >= 0 && rawAgama !== '',
      jenisPtk: colJenis >= 0 && rawJenis !== '',
      pendidikanTerakhir: colPend >= 0 && rawPend !== '',
      golongan: idxGolongan >= 0 && !isCellBlank(row, idxGolongan) && rawGol !== '-',
      tanggalLahir: idxTglLahir >= 0 && Boolean(tglLahirIso),
      bup: idxBup >= 0 && Boolean(bup),
      tmtCpns: idxTmtCpns >= 0 && Boolean(tmtCpnsIso),
      tmtPns: idxTmtPns >= 0 && Boolean(tmtPnsIso),
      tmtGolonganTerakhir: idxTmtGol >= 0 && Boolean(tmtGolIso),
    });

    result.push({
      nama,
      nip: rawNip === '-' ? '' : rawNip,
      asalSekolah: rawAsal ? canonicalizeSchoolName(rawAsal) : undefined,
      tempatTanggalLahir: rawTtl,
      status: normalizeKepegawaianStatusValue(rawStatus || 'Non ASN'),
      agama: rawAgama || 'Islam',
      jenisPtk: rawJenis || 'Tenaga Administrasi',
      pendidikanTerakhir: rawPend || 'SMA / Sederajat',
      golongan: rawGol && rawGol !== '-' ? rawGol : undefined,
      tanggalLahir: tglLahirIso || undefined,
      bup,
      tmtCpns: tmtCpnsIso || undefined,
      tmtPns: tmtPnsIso || undefined,
      tmtGolonganTerakhir: tmtGolIso || undefined,
    });
  }

  return { rows: result, presentFields };
}

function parseDaftar1SiswaRows(rows: unknown[][]): Omit<Daftar1SiswaItem, 'id'>[] {
  const flatHeaderIdx = findHeaderRowIndex(
    rows,
    ['kelas 1 l', 'rombel 1', 'no izin operasional'],
    2
  );
  const officialHeaderIdx = findHeaderRowIndex(rows, ['nama sekolah', 'npsn', 'status'], 2);
  const period = detectDaftar1PeriodFromRows(rows);

  const result: Omit<Daftar1SiswaItem, 'id'>[] = [];

  if (flatHeaderIdx >= 0 && rows[flatHeaderIdx].map(normalizeHeader).includes('kelas 1 l')) {
    const headers = rows[flatHeaderIdx].map(normalizeHeader);
    const getByHeaders = (row: unknown[], names: string[]) => {
      for (const name of names) {
        const idx = headers.indexOf(normalizeHeader(name));
        if (idx >= 0) return cellNum(row, idx);
      }
      return 0;
    };
    const getStrByHeader = (row: unknown[], names: string[]) => {
      const idx = findColumnIndex(headers, names);
      return idx >= 0 ? cellStr(row, idx) : '';
    };

    for (let r = flatHeaderIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const rawNamaSekolah = clampStr(getStrByHeader(row, ['nama sekolah', 'sekolah']), 200);
      if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
      const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);
      const preset = DAFTAR1_SCHOOL_PRESETS.find(
        (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
      );
      const statusRaw = getStrByHeader(row, ['status n s', 'status']);
      const statusSekolah = detectSchoolStatus(statusRaw, statusRaw, preset?.statusSekolah ?? 'N');
      const npsn = getStrByHeader(row, ['npsn']) || preset?.npsn || '';
      const noIzin = getStrByHeader(row, ['no izin operasional', 'izin operasional']);
      const thPendirian =
        getStrByHeader(row, ['th pendirian', 'tahun pendirian']) || preset?.thPendirian || '';
      const rowBulan = normalizeBulanLabel(getStrByHeader(row, ['bulan'])) || period.bulan;
      const rowTahunRaw = getStrByHeader(row, ['tahun']);
      const rowTahun = /^\d{4}$/.test(rowTahunRaw) ? rowTahunRaw : period.tahun;

      const item = createEmptyDaftar1SiswaPayload(
        namaSekolah,
        statusSekolah,
        npsn,
        noIzin,
        thPendirian
      );
      if (rowBulan) item.bulan = rowBulan;
      if (rowTahun) item.tahun = rowTahun;

      item.kelasJenisKelamin = {
        k1: { l: getByHeaders(row, ['kelas 1 l']), p: getByHeaders(row, ['kelas 1 p']) },
        k2: { l: getByHeaders(row, ['kelas 2 l']), p: getByHeaders(row, ['kelas 2 p']) },
        k3: { l: getByHeaders(row, ['kelas 3 l']), p: getByHeaders(row, ['kelas 3 p']) },
        k4: { l: getByHeaders(row, ['kelas 4 l']), p: getByHeaders(row, ['kelas 4 p']) },
        k5: { l: getByHeaders(row, ['kelas 5 l']), p: getByHeaders(row, ['kelas 5 p']) },
        k6: { l: getByHeaders(row, ['kelas 6 l']), p: getByHeaders(row, ['kelas 6 p']) },
      };
      item.usia = {
        kurang7: {
          l: getByHeaders(row, ['usia 7 l', 'usia kurang 7 l']),
          p: getByHeaders(row, ['usia 7 p', 'usia kurang 7 p']),
        },
        u8: { l: getByHeaders(row, ['usia 8 l']), p: getByHeaders(row, ['usia 8 p']) },
        u9: { l: getByHeaders(row, ['usia 9 l']), p: getByHeaders(row, ['usia 9 p']) },
        u10: { l: getByHeaders(row, ['usia 10 l']), p: getByHeaders(row, ['usia 10 p']) },
        u11: { l: getByHeaders(row, ['usia 11 l']), p: getByHeaders(row, ['usia 11 p']) },
        lebih12: {
          l: getByHeaders(row, ['usia 12 l', 'usia lebih 12 l']),
          p: getByHeaders(row, ['usia 12 p', 'usia lebih 12 p']),
        },
      };
      item.agama = {
        islam: { l: getByHeaders(row, ['islam l']), p: getByHeaders(row, ['islam p']) },
        kristen: { l: getByHeaders(row, ['kristen l']), p: getByHeaders(row, ['kristen p']) },
        katolik: { l: getByHeaders(row, ['katolik l']), p: getByHeaders(row, ['katolik p']) },
        hindu: { l: getByHeaders(row, ['hindu l']), p: getByHeaders(row, ['hindu p']) },
        budha: { l: getByHeaders(row, ['budha l']), p: getByHeaders(row, ['budha p']) },
        konghucu: { l: getByHeaders(row, ['konghucu l']), p: getByHeaders(row, ['konghucu p']) },
        lainnya: {
          l: getByHeaders(row, ['agama lainnya l']),
          p: getByHeaders(row, ['agama lainnya p']),
        },
      };
      item.lulusanThSebelumnya = {
        l: getByHeaders(row, ['lulusan l']),
        p: getByHeaders(row, ['lulusan p']),
      };
      item.melanjutkan = {
        l: getByHeaders(row, ['melanjutkan l']),
        p: getByHeaders(row, ['melanjutkan p']),
      };
      item.keluar = {
        mutasi: { l: getByHeaders(row, ['mutasi l']), p: getByHeaders(row, ['mutasi p']) },
        putusSekolah: {
          l: getByHeaders(row, ['putus sekolah l']),
          p: getByHeaders(row, ['putus sekolah p']),
        },
        wafat: { l: getByHeaders(row, ['wafat l']), p: getByHeaders(row, ['wafat p']) },
        dikeluarkan: {
          l: getByHeaders(row, ['dikeluarkan l']),
          p: getByHeaders(row, ['dikeluarkan p']),
        },
      };
      item.abk = {
        kurang7: {
          l: getByHeaders(row, ['abk 7 l', 'abk kurang 7 l']),
          p: getByHeaders(row, ['abk 7 p', 'abk kurang 7 p']),
        },
        u7_12: { l: getByHeaders(row, ['abk 7 12 l']), p: getByHeaders(row, ['abk 7 12 p']) },
        lebih12: {
          l: getByHeaders(row, ['abk 12 l', 'abk lebih 12 l']),
          p: getByHeaders(row, ['abk 12 p', 'abk lebih 12 p']),
        },
      };
      item.rombel = {
        r1: getByHeaders(row, ['rombel 1']),
        r2: getByHeaders(row, ['rombel 2']),
        r3: getByHeaders(row, ['rombel 3']),
        r4: getByHeaders(row, ['rombel 4']),
        r5: getByHeaders(row, ['rombel 5']),
        r6: getByHeaders(row, ['rombel 6']),
      };
      result.push(item);
    }
    return result;
  }

  // Official Format DAFTAR 1 Siswa layout
  const startRow = officialHeaderIdx >= 0 ? officialHeaderIdx + 1 : 0;
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length < 5) continue;
    const firstCol = cellStr(row, 0);
    if (isSummaryOrEmptyName(firstCol)) continue;
    const rawNamaSekolah = clampStr(cellStr(row, 1), 200);
    if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
    if (/^\s*(N|L|S|1)\s*$/i.test(rawNamaSekolah)) continue;
    const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
    );
    const statusSekolah = detectSchoolStatus(
      cellStr(row, 2),
      cellStr(row, 3),
      preset?.statusSekolah ?? 'N'
    );
    const npsn = cellStr(row, 4) || preset?.npsn || '';
    const noIzin = cellStr(row, 5);
    const thPendirian = cellStr(row, 6) || preset?.thPendirian || '';
    const item = createEmptyDaftar1SiswaPayload(
      namaSekolah,
      statusSekolah,
      npsn,
      noIzin,
      thPendirian
    );
    if (period.bulan) item.bulan = period.bulan;
    if (period.tahun) item.tahun = period.tahun;

    if (row.length >= 20) {
      item.kelasJenisKelamin = {
        k1: readGender(row, 7),
        k2: readGender(row, 9),
        k3: readGender(row, 11),
        k4: readGender(row, 13),
        k5: readGender(row, 15),
        k6: readGender(row, 17),
      };
      item.usia = {
        kurang7: readGender(row, 22),
        u8: readGender(row, 24),
        u9: readGender(row, 26),
        u10: readGender(row, 28),
        u11: readGender(row, 30),
        lebih12: readGender(row, 32),
      };
      item.agama = {
        islam: readGender(row, 37),
        kristen: readGender(row, 39),
        katolik: readGender(row, 41),
        hindu: readGender(row, 43),
        budha: readGender(row, 45),
        konghucu: readGender(row, 47),
        lainnya: readGender(row, 49),
      };
      item.lulusanThSebelumnya = readGender(row, 53);
      item.melanjutkan = readGender(row, 55);
      item.keluar = {
        mutasi: readGender(row, 57),
        putusSekolah: readGender(row, 59),
        wafat: readGender(row, 61),
        dikeluarkan: readGender(row, 63),
      };
      item.abk = {
        kurang7: readGender(row, 67),
        u7_12: readGender(row, 69),
        lebih12: readGender(row, 71),
      };
      // Official export places Rombel 1..6 at columns 75..80 (col 74 is ABK JML P)
      item.rombel = {
        r1: cellNum(row, 75),
        r2: cellNum(row, 76),
        r3: cellNum(row, 77),
        r4: cellNum(row, 78),
        r5: cellNum(row, 79),
        r6: cellNum(row, 80),
      };
    }

    result.push(item);
  }
  return result;
}

function parseDaftar1GuruRows(rows: unknown[][]): Omit<Daftar1GuruItem, 'id'>[] {
  const flatHeaderIdx = findHeaderRowIndex(
    rows,
    ['paruh waktu l', 'gol iv l', 'guru kelas asn l'],
    2
  );
  const officialHeaderIdx = findHeaderRowIndex(rows, ['nama sekolah', 'npsn', 'status'], 2);
  const period = detectDaftar1PeriodFromRows(rows);
  const result: Omit<Daftar1GuruItem, 'id'>[] = [];

  if (flatHeaderIdx >= 0 && rows[flatHeaderIdx].map(normalizeHeader).includes('paruh waktu l')) {
    const headers = rows[flatHeaderIdx].map(normalizeHeader);
    const getByHeader = (row: unknown[], name: string) => {
      const idx = headers.indexOf(normalizeHeader(name));
      return idx >= 0 ? cellNum(row, idx) : 0;
    };
    const getStrByHeader = (row: unknown[], names: string[]) => {
      const idx = findColumnIndex(headers, names);
      return idx >= 0 ? cellStr(row, idx) : '';
    };
    const readFlatAsnNonAsn = (row: unknown[], prefix: string): AsnNonAsnCount => ({
      asn: { l: getByHeader(row, `${prefix} asn l`), p: getByHeader(row, `${prefix} asn p`) },
      nonAsn: {
        l: getByHeader(row, `${prefix} non asn l`),
        p: getByHeader(row, `${prefix} non asn p`),
      },
    });

    for (let r = flatHeaderIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const rawNamaSekolah = clampStr(getStrByHeader(row, ['nama sekolah', 'sekolah']), 200);
      if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
      const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);
      const preset = DAFTAR1_SCHOOL_PRESETS.find(
        (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
      );
      const statusRaw = getStrByHeader(row, ['status n s', 'status']);
      const statusSekolah = detectSchoolStatus(statusRaw, statusRaw, preset?.statusSekolah ?? 'N');
      const npsn = getStrByHeader(row, ['npsn']) || preset?.npsn || '';
      const rowBulan = normalizeBulanLabel(getStrByHeader(row, ['bulan'])) || period.bulan;
      const rowTahunRaw = getStrByHeader(row, ['tahun']);
      const rowTahun = /^\d{4}$/.test(rowTahunRaw) ? rowTahunRaw : period.tahun;

      const item = createEmptyDaftar1GuruPayload(namaSekolah, statusSekolah, npsn);
      if (rowBulan) item.bulan = rowBulan;
      if (rowTahun) item.tahun = rowTahun;

      item.statusAsn = {
        paruhWaktu: { l: getByHeader(row, 'paruh waktu l'), p: getByHeader(row, 'paruh waktu p') },
        ix: { l: getByHeader(row, 'ix l'), p: getByHeader(row, 'ix p') },
        x: { l: getByHeader(row, 'x l'), p: getByHeader(row, 'x p') },
        gol1: { l: getByHeader(row, 'gol i l'), p: getByHeader(row, 'gol i p') },
        gol2: { l: getByHeader(row, 'gol ii l'), p: getByHeader(row, 'gol ii p') },
        gol3: { l: getByHeader(row, 'gol iii l'), p: getByHeader(row, 'gol iii p') },
        gol4: { l: getByHeader(row, 'gol iv l'), p: getByHeader(row, 'gol iv p') },
      };
      item.statusNonAsn = {
        gbdtProv: { l: getByHeader(row, 'gbdt prov l'), p: getByHeader(row, 'gbdt prov p') },
        tkk: { l: getByHeader(row, 'tkk l'), p: getByHeader(row, 'tkk p') },
        gty: { l: getByHeader(row, 'gty l'), p: getByHeader(row, 'gty p') },
        gttHonorer: {
          l: getByHeader(row, 'gtt honorer l'),
          p: getByHeader(row, 'gtt honorer p'),
        },
      };
      item.agama = {
        islam: { l: getByHeader(row, 'islam l'), p: getByHeader(row, 'islam p') },
        kristen: { l: getByHeader(row, 'kristen l'), p: getByHeader(row, 'kristen p') },
        katolik: { l: getByHeader(row, 'katolik l'), p: getByHeader(row, 'katolik p') },
        hindu: { l: getByHeader(row, 'hindu l'), p: getByHeader(row, 'hindu p') },
        budha: { l: getByHeader(row, 'budha l'), p: getByHeader(row, 'budha p') },
        konghucu: { l: getByHeader(row, 'konghucu l'), p: getByHeader(row, 'konghucu p') },
        lainnya: {
          l: getByHeader(row, 'agama lainnya l'),
          p: getByHeader(row, 'agama lainnya p'),
        },
      };
      item.jenisPtk = {
        guruKelas: readFlatAsnNonAsn(row, 'guru kelas'),
        pai: readFlatAsnNonAsn(row, 'pai'),
        pjok: readFlatAsnNonAsn(row, 'pjok'),
        bidStudiLainnya: readFlatAsnNonAsn(row, 'bid studi lainnya'),
      };
      item.pendidikan = {
        sma: readFlatAsnNonAsn(row, 'sma'),
        d2: readFlatAsnNonAsn(row, 'd2'),
        d3: readFlatAsnNonAsn(row, 'd3'),
        d4s1: readFlatAsnNonAsn(row, 'd4 s1'),
        s2: readFlatAsnNonAsn(row, 's2'),
        s3: readFlatAsnNonAsn(row, 's3'),
      };
      item.sertifikasi = {
        guruKelas: readFlatAsnNonAsn(row, 'sert guru kelas'),
        pai: readFlatAsnNonAsn(row, 'sert pai'),
        pjok: readFlatAsnNonAsn(row, 'sert pjok'),
        bidStudiLainnya: readFlatAsnNonAsn(row, 'sert bid studi lainnya'),
      };
      result.push(item);
    }
    return result;
  }

  // Official Format DAFTAR 1 Guru layout
  const startRow = officialHeaderIdx >= 0 ? officialHeaderIdx + 1 : 0;
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length < 5) continue;
    const firstCol = cellStr(row, 0);
    if (isSummaryOrEmptyName(firstCol)) continue;
    const rawNamaSekolah = clampStr(cellStr(row, 1), 200);
    if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
    if (/^\s*(N|L|S|1)\s*$/i.test(rawNamaSekolah)) continue;
    const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
    );
    const statusSekolah = detectSchoolStatus(
      cellStr(row, 2),
      cellStr(row, 3),
      preset?.statusSekolah ?? 'N'
    );
    const npsn = cellStr(row, 4) || preset?.npsn || '';
    const item = createEmptyDaftar1GuruPayload(namaSekolah, statusSekolah, npsn);
    if (period.bulan) item.bulan = period.bulan;
    if (period.tahun) item.tahun = period.tahun;

    if (row.length >= 20) {
      item.statusAsn = {
        paruhWaktu: readGender(row, 5),
        ix: readGender(row, 7),
        x: readGender(row, 9),
        gol1: readGender(row, 11),
        gol2: readGender(row, 13),
        gol3: readGender(row, 15),
        gol4: readGender(row, 17),
      };
      item.statusNonAsn = {
        gbdtProv: readGender(row, 21),
        tkk: readGender(row, 23),
        gty: readGender(row, 25),
        gttHonorer: readGender(row, 27),
      };
      item.agama = {
        islam: readGender(row, 31),
        kristen: readGender(row, 33),
        katolik: readGender(row, 35),
        hindu: readGender(row, 37),
        budha: readGender(row, 39),
        konghucu: readGender(row, 41),
        lainnya: readGender(row, 43),
      };
      item.jenisPtk = {
        guruKelas: readAsnNonAsn(row, 47),
        pai: readAsnNonAsn(row, 51),
        pjok: readAsnNonAsn(row, 55),
        bidStudiLainnya: readAsnNonAsn(row, 59),
      };
      item.pendidikan = {
        sma: readAsnNonAsn(row, 65),
        d2: readAsnNonAsn(row, 69),
        d3: readAsnNonAsn(row, 73),
        d4s1: readAsnNonAsn(row, 77),
        s2: readAsnNonAsn(row, 81),
        s3: readAsnNonAsn(row, 85),
      };
      item.sertifikasi = {
        guruKelas: readAsnNonAsn(row, 93),
        pai: readAsnNonAsn(row, 97),
        pjok: readAsnNonAsn(row, 101),
        bidStudiLainnya: readAsnNonAsn(row, 105),
      };
    }

    result.push(item);
  }
  return result;
}

function parseDaftar1TendikRows(rows: unknown[][]): Omit<Daftar1Item, 'id'>[] {
  const flatHeaderIdx = findHeaderRowIndex(
    rows,
    ['paruh waktu l', 'tenaga administrasi asn l', 'gol iv l'],
    2
  );
  const officialHeaderIdx = findHeaderRowIndex(rows, ['nama sekolah', 'npsn', 'status'], 2);
  const period = detectDaftar1PeriodFromRows(rows);
  const result: Omit<Daftar1Item, 'id'>[] = [];

  if (
    flatHeaderIdx >= 0 &&
    rows[flatHeaderIdx].map(normalizeHeader).includes('tenaga administrasi asn l')
  ) {
    const headers = rows[flatHeaderIdx].map(normalizeHeader);
    const getByHeader = (row: unknown[], name: string) => {
      const idx = headers.indexOf(normalizeHeader(name));
      return idx >= 0 ? cellNum(row, idx) : 0;
    };
    const getStrByHeader = (row: unknown[], names: string[]) => {
      const idx = findColumnIndex(headers, names);
      return idx >= 0 ? cellStr(row, idx) : '';
    };
    const readFlatAsnNonAsn = (row: unknown[], prefix: string): AsnNonAsnCount => ({
      asn: { l: getByHeader(row, `${prefix} asn l`), p: getByHeader(row, `${prefix} asn p`) },
      nonAsn: {
        l: getByHeader(row, `${prefix} non asn l`),
        p: getByHeader(row, `${prefix} non asn p`),
      },
    });

    for (let r = flatHeaderIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const rawNamaSekolah = clampStr(getStrByHeader(row, ['nama sekolah', 'sekolah']), 200);
      if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
      const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);
      const preset = DAFTAR1_SCHOOL_PRESETS.find(
        (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
      );
      const statusRaw = getStrByHeader(row, ['status n s', 'status']);
      const statusSekolah = detectSchoolStatus(statusRaw, statusRaw, preset?.statusSekolah ?? 'N');
      const npsn = getStrByHeader(row, ['npsn']) || preset?.npsn || '';
      const rowBulan = normalizeBulanLabel(getStrByHeader(row, ['bulan'])) || period.bulan;
      const rowTahunRaw = getStrByHeader(row, ['tahun']);
      const rowTahun = /^\d{4}$/.test(rowTahunRaw) ? rowTahunRaw : period.tahun;

      const item = createEmptyDaftar1Payload(namaSekolah, statusSekolah, npsn);
      if (rowBulan) item.bulan = rowBulan;
      if (rowTahun) item.tahun = rowTahun;

      item.statusAsn = {
        paruhWaktu: { l: getByHeader(row, 'paruh waktu l'), p: getByHeader(row, 'paruh waktu p') },
        gol1: { l: getByHeader(row, 'gol i l'), p: getByHeader(row, 'gol i p') },
        gol2: { l: getByHeader(row, 'gol ii l'), p: getByHeader(row, 'gol ii p') },
        gol3: { l: getByHeader(row, 'gol iii l'), p: getByHeader(row, 'gol iii p') },
        gol4: { l: getByHeader(row, 'gol iv l'), p: getByHeader(row, 'gol iv p') },
      };
      item.statusNonAsn = {
        tkk: { l: getByHeader(row, 'tkk l'), p: getByHeader(row, 'tkk p') },
        pty: { l: getByHeader(row, 'pty l'), p: getByHeader(row, 'pty p') },
        pttHonorer: {
          l: getByHeader(row, 'ptt honorer l'),
          p: getByHeader(row, 'ptt honorer p'),
        },
      };
      item.agama = {
        islam: { l: getByHeader(row, 'islam l'), p: getByHeader(row, 'islam p') },
        kristen: { l: getByHeader(row, 'kristen l'), p: getByHeader(row, 'kristen p') },
        katolik: { l: getByHeader(row, 'katolik l'), p: getByHeader(row, 'katolik p') },
        hindu: { l: getByHeader(row, 'hindu l'), p: getByHeader(row, 'hindu p') },
        budha: { l: getByHeader(row, 'budha l'), p: getByHeader(row, 'budha p') },
        konghucu: { l: getByHeader(row, 'konghucu l'), p: getByHeader(row, 'konghucu p') },
        lainnya: {
          l: getByHeader(row, 'agama lainnya l'),
          p: getByHeader(row, 'agama lainnya p'),
        },
      };
      item.jenisPtk = {
        tenagaAdministrasi: readFlatAsnNonAsn(row, 'tenaga administrasi'),
        penjaga: readFlatAsnNonAsn(row, 'penjaga'),
        pustakawan: readFlatAsnNonAsn(row, 'pustakawan'),
        operator: readFlatAsnNonAsn(row, 'operator'),
      };
      item.pendidikan = {
        sd: readFlatAsnNonAsn(row, 'sd'),
        smp: readFlatAsnNonAsn(row, 'smp'),
        sma: readFlatAsnNonAsn(row, 'sma'),
        d2: readFlatAsnNonAsn(row, 'd2'),
        d3: readFlatAsnNonAsn(row, 'd3'),
        d4s1: readFlatAsnNonAsn(row, 'd4 s1'),
        s2: readFlatAsnNonAsn(row, 's2'),
        s3: readFlatAsnNonAsn(row, 's3'),
      };
      result.push(item);
    }
    return result;
  }

  // Official Format DAFTAR 1 Tendik layout
  const startRow = officialHeaderIdx >= 0 ? officialHeaderIdx + 1 : 0;
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length < 5) continue;
    const firstCol = cellStr(row, 0);
    if (isSummaryOrEmptyName(firstCol)) continue;
    const rawNamaSekolah = clampStr(cellStr(row, 1), 200);
    if (isSummaryOrEmptyName(rawNamaSekolah)) continue;
    if (/^\s*(N|L|S|1)\s*$/i.test(rawNamaSekolah)) continue;
    const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === normalizeSchoolKey(namaSekolah)
    );
    const statusSekolah = detectSchoolStatus(
      cellStr(row, 2),
      cellStr(row, 3),
      preset?.statusSekolah ?? 'N'
    );
    const npsn = cellStr(row, 4) || preset?.npsn || '';
    const item = createEmptyDaftar1Payload(namaSekolah, statusSekolah, npsn);
    if (period.bulan) item.bulan = period.bulan;
    if (period.tahun) item.tahun = period.tahun;

    if (row.length >= 20) {
      item.statusAsn = {
        paruhWaktu: readGender(row, 5),
        gol1: readGender(row, 7),
        gol2: readGender(row, 9),
        gol3: readGender(row, 11),
        gol4: readGender(row, 13),
      };
      item.statusNonAsn = {
        tkk: readGender(row, 17),
        pty: readGender(row, 19),
        pttHonorer: readGender(row, 21),
      };
      item.agama = {
        islam: readGender(row, 25),
        kristen: readGender(row, 27),
        katolik: readGender(row, 29),
        hindu: readGender(row, 31),
        budha: readGender(row, 33),
        konghucu: readGender(row, 35),
        lainnya: readGender(row, 37),
      };
      item.jenisPtk = {
        tenagaAdministrasi: readAsnNonAsn(row, 41),
        penjaga: readAsnNonAsn(row, 45),
        pustakawan: readAsnNonAsn(row, 49),
        operator: readAsnNonAsn(row, 53),
      };
      item.pendidikan = {
        sd: readAsnNonAsn(row, 61),
        smp: readAsnNonAsn(row, 65),
        sma: readAsnNonAsn(row, 69),
        d2: readAsnNonAsn(row, 73),
        d3: readAsnNonAsn(row, 77),
        d4s1: readAsnNonAsn(row, 81),
        s2: readAsnNonAsn(row, 85),
        s3: readAsnNonAsn(row, 89),
      };
    }

    result.push(item);
  }
  return result;
}

function parseDashboardAgendaRows(rows: unknown[][]): {
  rows: Array<Omit<AgendaItem, 'id' | 'createdAt'>>;
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    ['tanggal', 'waktu', 'judul agenda', 'judul', 'kategori', 'catatan', 'status'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxTanggal = findColumnIndex(headers, ['tanggal', 'tgl']);
  const idxWaktu = findColumnIndex(headers, ['waktu', 'jam', 'pukul']);
  const idxJudul = findColumnIndex(headers, ['judul agenda', 'judul', 'kegiatan', 'agenda']);
  const idxKategori = findColumnIndex(headers, ['kategori', 'bidang', 'jenis']);
  const idxCatatan = findColumnIndex(headers, ['catatan', 'keterangan', 'uraian', 'deskripsi']);
  const idxStatus = findColumnIndex(headers, ['status', 'selesai']);
  const idxSekolah = findColumnIndex(headers, ['nama sekolah', 'sekolah', 'unit kerja']);

  const colTanggal = idxTanggal >= 0 ? idxTanggal : hasExplicitHeader ? -1 : 1;
  const colWaktu = idxWaktu >= 0 ? idxWaktu : hasExplicitHeader ? -1 : 2;
  const colJudul = idxJudul >= 0 ? idxJudul : 3;
  const colKategori = idxKategori >= 0 ? idxKategori : hasExplicitHeader ? -1 : 4;
  const colCatatan = idxCatatan >= 0 ? idxCatatan : hasExplicitHeader ? -1 : 5;
  const colStatus = idxStatus >= 0 ? idxStatus : hasExplicitHeader ? -1 : 6;
  const todayIso = getTodayIso();

  const normalizeKategori = (raw: string): AgendaCategory => {
    const l = raw.toLowerCase();
    if (l.includes('keu')) return 'Keuangan';
    if (l.includes('rapat') || l.includes('koor')) return 'Rapat';
    if (l.includes('admin') || l.includes('surat') || l.includes('daftar')) return 'Administrasi';
    return 'Lainnya';
  };

  const result: Array<Omit<AgendaItem, 'id' | 'createdAt'>> = [];
  const presentFields: Array<Record<string, boolean>> = [];
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const judul = clampStr(cellStr(row, colJudul), 300);
    if (!judul || isSummaryOrEmptyName(judul)) continue;

    const rawWaktu = colWaktu >= 0 ? cellStr(row, colWaktu) : '';
    const waktuMatch = rawWaktu.match(/(\d{1,2})[:.](\d{2})/);
    const waktu = waktuMatch ? `${waktuMatch[1].padStart(2, '0')}:${waktuMatch[2]}` : '';
    const statusRaw = colStatus >= 0 ? cellStr(row, colStatus).toLowerCase() : '';
    const selesai =
      statusRaw === 'selesai' ||
      statusRaw === 'sudah' ||
      statusRaw === 'ya' ||
      statusRaw === 'done' ||
      statusRaw === 'true';

    const kategoriRaw = colKategori >= 0 ? cellStr(row, colKategori) : '';
    const catatan = colCatatan >= 0 ? clampStr(cellStr(row, colCatatan), 1000) : '';
    const schoolRaw = idxSekolah >= 0 ? clampStr(cellStr(row, idxSekolah), 200) : '';

    presentFields.push({
      waktu: colWaktu >= 0 && !isCellBlank(row, colWaktu),
      kategori: colKategori >= 0 && kategoriRaw !== '',
      catatan: colCatatan >= 0 && !isCellBlank(row, colCatatan),
      selesai: colStatus >= 0 && statusRaw !== '',
      schoolName: idxSekolah >= 0 && schoolRaw !== '',
    });

    result.push({
      tanggal: colTanggal >= 0 ? parseExcelDateToIso(row, colTanggal, todayIso) : todayIso,
      waktu,
      judul,
      kategori: normalizeKategori(kategoriRaw),
      catatan,
      selesai,
      schoolName: schoolRaw || undefined,
    });
  }
  return { rows: result, presentFields };
}

function parseAdministrasiSuratRows(rows: unknown[][]): {
  rows: Array<Omit<SuratItem, 'id'>>;
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nomor surat',
      'format surat',
      'jenis surat',
      'tanggal surat',
      'tanggal',
      'perihal',
      'lampiran',
      'alamat pengirim',
      'tujuan',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxNomor = findColumnIndex(headers, ['nomor surat', 'no surat', 'nomor']);
  const idxTanggal = findColumnIndex(headers, ['tanggal surat', 'tgl surat', 'tanggal', 'tgl']);
  const idxJenis = findColumnIndex(headers, ['format surat', 'jenis surat', 'jenis', 'tipe']);
  const idxTujuan = findColumnIndex(headers, [
    'alamat pengirim tujuan surat',
    'tujuan pengirim',
    'alamat pengirim',
    'tujuan surat',
    'tujuan',
    'pengirim',
  ]);
  const idxPerihal = findColumnIndex(headers, [
    'perihal perihal surat',
    'perihal surat',
    'perihal',
    'pokok surat',
    'hal',
  ]);
  const idxLampiran = findColumnIndex(headers, ['lampiran']);
  const idxIsi = findColumnIndex(headers, ['isi ringkas', 'ringkasan', 'keterangan', 'isi']);
  const idxSekolah = findColumnIndex(headers, ['nama sekolah', 'sekolah', 'unit kerja']);

  const colNomor = idxNomor >= 0 ? idxNomor : 1;
  const colTanggal = idxTanggal >= 0 ? idxTanggal : hasExplicitHeader ? -1 : 2;
  const colJenis = idxJenis >= 0 ? idxJenis : hasExplicitHeader ? -1 : 3;
  const colTujuan = idxTujuan >= 0 ? idxTujuan : hasExplicitHeader ? -1 : 4;
  const colPerihal = idxPerihal >= 0 ? idxPerihal : 5;
  const colLampiran = idxLampiran >= 0 ? idxLampiran : hasExplicitHeader ? -1 : 6;
  const colIsi = idxIsi >= 0 ? idxIsi : hasExplicitHeader ? -1 : 7;
  const todayIso = getTodayIso();

  const result: Array<Omit<SuratItem, 'id'>> = [];
  const presentFields: Array<Record<string, boolean>> = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nomorSurat = clampStr(cellStr(row, colNomor), 160);
    const perihal = clampStr(cellStr(row, colPerihal), 400);
    if (!nomorSurat && !perihal) continue;
    if (isSummaryOrEmptyName(nomorSurat) || isSummaryOrEmptyName(perihal)) continue;

    const jenisRaw = colJenis >= 0 ? cellStr(row, colJenis).toLowerCase() : '';
    const jenis: 'masuk' | 'keluar' = jenisRaw.includes('masuk') ? 'masuk' : 'keluar';
    const rawTujuan = colTujuan >= 0 ? clampStr(cellStr(row, colTujuan), 240) : '';
    const rawLampiran = colLampiran >= 0 ? clampStr(cellStr(row, colLampiran), 240) : '';
    const rawIsi = colIsi >= 0 ? clampStr(cellStr(row, colIsi), 2000) : '';
    const schoolRaw = idxSekolah >= 0 ? clampStr(cellStr(row, idxSekolah), 200) : '';

    presentFields.push({
      jenis: colJenis >= 0 && jenisRaw !== '',
      tujuanPengirim: colTujuan >= 0 && !isCellBlank(row, colTujuan) && rawTujuan !== '-',
      lampiran: colLampiran >= 0 && !isCellBlank(row, colLampiran),
      isiRingkas: colIsi >= 0 && !isCellBlank(row, colIsi) && rawIsi !== '-',
      schoolName: idxSekolah >= 0 && schoolRaw !== '',
    });

    result.push({
      nomorSurat: nomorSurat || '-',
      tanggal: colTanggal >= 0 ? parseExcelDateToIso(row, colTanggal, todayIso) : todayIso,
      jenis,
      tujuanPengirim: rawTujuan || '-',
      perihal: perihal || '-',
      lampiran: rawLampiran || '-',
      isiRingkas: rawIsi === '-' ? '' : rawIsi,
      schoolName: schoolRaw || undefined,
    });
  }
  return { rows: result, presentFields };
}

function parseMasaPensiunRows(rows: unknown[][]): MasaPensiunImportRow[] {
  const headerIdx = findHeaderRowIndex(
    rows,
    ['tmt cpns', 'tmt pns', 'bup', 'mkg sk', 'tmt pangkat terakhir', 'tmt golongan', 'nip'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxKategori = findColumnIndex(headers, ['kategori', 'jabatan asn', 'unsur']);
  const idxNama = findColumnIndex(headers, ['nama pegawai', 'nama asn', 'nama']);
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxUnit = findColumnIndex(headers, [
    'unit kerja sekolah',
    'unit kerja',
    'unit jabatan',
    'asal sekolah',
    'sekolah',
  ]);
  const idxTglLahir = findColumnIndex(headers, ['tanggal lahir', 'tgl lahir']);
  const idxBup = findColumnIndex(headers, ['bup th', 'bup', 'usia pensiun']);
  const idxTmtCpns = findColumnIndex(headers, ['tmt cpns', 'cpns']);
  const idxTmtPns = findColumnIndex(headers, ['tmt pns', 'pns'], ['cpns']);
  const idxGol = findColumnIndex(headers, ['golongan', 'pangkat', 'gol'], ['tmt', 'masa kerja']);
  const idxTmtGol = findColumnIndex(headers, [
    'tmt golongan terakhir',
    'tmt golongan',
    'tmt pangkat terakhir',
    'tmt pangkat',
    'tmt kepangkatan',
  ]);
  const idxMkgTh = findColumnIndex(headers, ['mkg sk tahun', 'mkg tahun', 'mkg th']);
  const idxMkgBln = findColumnIndex(headers, ['mkg sk bulan', 'mkg bulan', 'mkg bln']);
  const idxPmkTh = findColumnIndex(headers, ['pmk tahun', 'pmk th']);
  const idxPmkBln = findColumnIndex(headers, ['pmk bulan', 'pmk bln']);

  const hasExplicitHeader = headerIdx >= 0;
  const colKategori = idxKategori >= 0 ? idxKategori : 1;
  const colNama = idxNama >= 0 ? idxNama : 2;
  const colNip = idxNip >= 0 ? idxNip : 3;
  const colUnit = idxUnit >= 0 ? idxUnit : 4;
  const colTglLahir = idxTglLahir >= 0 ? idxTglLahir : 5;
  const colBup = idxBup >= 0 ? idxBup : 6;
  const colTmtCpns = idxTmtCpns >= 0 ? idxTmtCpns : 7;
  const colTmtPns = idxTmtPns >= 0 ? idxTmtPns : hasExplicitHeader ? -1 : 8;
  const colGol = idxGol >= 0 ? idxGol : 9;
  const colTmtGol = idxTmtGol >= 0 ? idxTmtGol : 10;
  const colMkgTh = idxMkgTh >= 0 ? idxMkgTh : hasExplicitHeader ? -1 : 11;
  const colMkgBln = idxMkgBln >= 0 ? idxMkgBln : hasExplicitHeader ? -1 : 12;
  const colPmkTh = idxPmkTh >= 0 ? idxPmkTh : hasExplicitHeader ? -1 : 13;
  const colPmkBln = idxPmkBln >= 0 ? idxPmkBln : hasExplicitHeader ? -1 : 14;

  const result: MasaPensiunImportRow[] = [];
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nama = clampStr(cellStr(row, colNama), 200);
    if (isSummaryOrEmptyName(nama)) continue;

    const katRaw = cellStr(row, colKategori).toLowerCase();
    const kategori: MasaPensiunImportRow['kategori'] = katRaw.includes('kepala')
      ? 'Kepala Sekolah'
      : katRaw.includes('tendik')
        ? 'Tendik ASN'
        : 'Guru ASN';

    const bupNum = cellNum(row, colBup);
    const bup: BupOption | undefined =
      bupNum === 58 || bupNum === 60 || bupNum === 65 ? bupNum : undefined;

    const rawNip = cellStr(row, colNip);
    const rawGol = cellStr(row, colGol);
    const tglLahirIso = parseExcelDateToIso(row, colTglLahir, '');
    const tmtCpnsIso = parseExcelDateToIso(row, colTmtCpns, '');
    const tmtPnsIso = colTmtPns >= 0 ? parseExcelDateToIso(row, colTmtPns, '') : '';
    const tmtGolIso = parseExcelDateToIso(row, colTmtGol, '');

    result.push({
      kategori,
      nama,
      nip: rawNip === '-' ? '' : rawNip,
      unitKerja: canonicalizeSchoolName(cellStr(row, colUnit)),
      tanggalLahir: tglLahirIso || undefined,
      bup,
      tmtCpns: tmtCpnsIso || undefined,
      tmtPns: tmtPnsIso || undefined,
      golongan: rawGol && rawGol !== '-' ? rawGol : undefined,
      tmtGolonganTerakhir: tmtGolIso || undefined,
      mkgSkTahun: colMkgTh >= 0 && cellStr(row, colMkgTh) ? cellNum(row, colMkgTh) : undefined,
      mkgSkBulan: colMkgBln >= 0 && cellStr(row, colMkgBln) ? cellNum(row, colMkgBln) : undefined,
      pmkTahun: colPmkTh >= 0 && cellStr(row, colPmkTh) ? cellNum(row, colPmkTh) : undefined,
      pmkBulan: colPmkBln >= 0 && cellStr(row, colPmkBln) ? cellNum(row, colPmkBln) : undefined,
    });
  }
  return result;
}

function parseKeuanganRincianRows(rows: unknown[][]): KeuanganRincianImportPayload {
  const pemasukan: Array<Omit<RekapPemasukanItem, 'id'>> = [];
  const pengeluaran: Array<Omit<RekapPengeluaranItem, 'id'>> = [];
  let detectedYear: number | undefined;

  const yearCell = rows
    .slice(0, 6)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ')
    .match(/\b(202[4-9]|203\d)\b/);
  if (yearCell) {
    detectedYear = Number(yearCell[1]);
  }

  // Format 1: Side-by-side sheet exported by "Rekap Keseluruhan"
  const sideBySideIdx = rows.findIndex((row) => {
    const cells = (row ?? []).map(normalizeHeader);
    const inAmtCol = cells.indexOf('pemasukan');
    const outAmtCol = cells.indexOf('pengeluaran');
    const inDateCol = cells.indexOf('tanggal');
    const outDateCol = cells.lastIndexOf('tanggal');
    return inAmtCol >= 0 && outAmtCol > inAmtCol && outDateCol > inAmtCol;
  });

  if (sideBySideIdx >= 0) {
    const hdr = rows[sideBySideIdx].map(normalizeHeader);
    const inDateCol = hdr.indexOf('tanggal');
    const inCatCol = hdr.findIndex((h, idx) => idx >= inDateCol && (h === 'category' || h === 'kategori'));
    const inAmtCol = hdr.indexOf('pemasukan');
    const inKetCol = hdr.findIndex((h, idx) => idx > inAmtCol && (h === 'keterangan' || h === 'catatan'));

    const outDateCol = hdr.lastIndexOf('tanggal');
    const outCatCol = hdr.findIndex((h, idx) => idx >= outDateCol && (h === 'category' || h === 'kategori'));
    const outAmtCol = hdr.indexOf('pengeluaran');
    const outKetCol = hdr.findIndex((h, idx) => idx > outAmtCol && (h === 'keterangan' || h === 'catatan'));

    for (let r = sideBySideIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row) continue;

      const leftLabel = cellStr(row, inDateCol >= 0 ? inDateCol : 0).toLowerCase();
      const rightLabel = cellStr(row, outDateCol).toLowerCase();
      const leftStop = leftLabel === 'subtotal' || leftLabel === 'jumlah' || leftLabel === 'total';
      const rightStop =
        rightLabel === 'subtotal' || rightLabel === 'jumlah' || rightLabel === 'total';

      if (leftStop && rightStop) break;

      if (!leftStop) {
        const inVal = cellCurrencyNum(row, inAmtCol);
        const inCat = cellStr(row, inCatCol >= 0 ? inCatCol : inDateCol + 1);
        const inKet = cellStr(row, inKetCol >= 0 ? inKetCol : inAmtCol + 1);
        const inIso = parseExcelDateToIso(row, inDateCol >= 0 ? inDateCol : 0, '');
        if (inVal > 0 && (inCat || inKet)) {
          if (!detectedYear && inIso) detectedYear = Number(inIso.slice(0, 4));
          pemasukan.push({
            tanggal: inIso ? formatTanggalHariIndo(inIso) : cellStr(row, inDateCol >= 0 ? inDateCol : 0),
            category: clampStr(inCat || 'Pemasukan', 200),
            pemasukan: inVal,
            keterangan: clampStr(inKet, 500),
          });
        }
      }

      if (!rightStop) {
        const outVal = cellCurrencyNum(row, outAmtCol);
        const outCat = cellStr(row, outCatCol >= 0 ? outCatCol : outAmtCol - 1);
        const outKet = cellStr(row, outKetCol >= 0 ? outKetCol : outAmtCol + 1);
        const outIso = parseExcelDateToIso(row, outDateCol >= 0 ? outDateCol : outAmtCol - 2, '');
        if (outVal > 0 && (outCat || outKet)) {
          if (!detectedYear && outIso) detectedYear = Number(outIso.slice(0, 4));
          pengeluaran.push({
            tanggal: outIso ? formatTanggalHariIndo(outIso) : cellStr(row, outDateCol),
            category: clampStr(outCat || 'Pengeluaran', 200),
            pengeluaran: outVal,
            keterangan: clampStr(outKet, 500),
          });
        }
      }
    }
    return { tahun: detectedYear, pemasukan, pengeluaran };
  }

  // Format 2: Clean flat template or flat single-table export
  const headerIdx = findHeaderRowIndex(
    rows,
    ['jenis', 'tanggal', 'kategori', 'category', 'nominal', 'pemasukan', 'pengeluaran', 'keterangan'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxJenis = findColumnIndex(headers, ['jenis', 'tipe']);
  const idxTanggal = findColumnIndex(headers, ['tanggal', 'tgl']);
  const idxKategori = findColumnIndex(headers, ['kategori', 'category', 'uraian']);
  const idxPemasukanCol = findColumnIndex(headers, ['pemasukan']);
  const idxPengeluaranCol = findColumnIndex(headers, ['pengeluaran']);
  const idxNominal = findColumnIndex(headers, ['nominal', 'jumlah', 'nilai']);
  const idxKet = findColumnIndex(headers, ['keterangan', 'catatan', 'sekolah media']);
  const idxTahun = findColumnIndex(headers, ['tahun']);

  const colJenis = idxJenis >= 0 ? idxJenis : 1;
  const colTanggal = idxTanggal >= 0 ? idxTanggal : 2;
  const colKategori = idxKategori >= 0 ? idxKategori : 3;
  const colNominal = idxNominal >= 0 ? idxNominal : 4;
  const colKet = idxKet >= 0 ? idxKet : 5;
  const todayIso = getTodayIso();

  const hasSplitAmountCols = idxPemasukanCol >= 0 && idxPengeluaranCol >= 0;

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    const firstText = cellStr(row, 0).toLowerCase();
    const kategori = clampStr(cellStr(row, colKategori), 200);
    if (
      firstText === 'subtotal' ||
      firstText === 'total' ||
      firstText === 'jumlah' ||
      isSummaryOrEmptyName(kategori)
    ) {
      continue;
    }

    const iso = colTanggal >= 0 ? parseExcelDateToIso(row, colTanggal, todayIso) : todayIso;
    const rowYear = idxTahun >= 0 ? cellNum(row, idxTahun) : 0;
    if (!detectedYear && rowYear >= 2024 && rowYear <= 2035) {
      detectedYear = rowYear;
    } else if (!detectedYear && iso) {
      const y = Number(iso.slice(0, 4));
      if (y >= 2024 && y <= 2035) detectedYear = y;
    }

    const tanggalLabel = formatTanggalHariIndo(iso);
    const keterangan = colKet >= 0 ? clampStr(cellStr(row, colKet), 500) : '';

    if (hasSplitAmountCols) {
      const inVal = cellCurrencyNum(row, idxPemasukanCol);
      const outVal = cellCurrencyNum(row, idxPengeluaranCol);
      if (inVal > 0) {
        pemasukan.push({
          tanggal: tanggalLabel,
          category: kategori || 'Pemasukan',
          pemasukan: inVal,
          keterangan,
        });
      }
      if (outVal > 0) {
        pengeluaran.push({
          tanggal: tanggalLabel,
          category: kategori || 'Pengeluaran',
          pengeluaran: outVal,
          keterangan,
        });
      }
      continue;
    }

    const jenisRaw = idxJenis >= 0 ? cellStr(row, colJenis).toLowerCase() : '';
    const resolvedNominalCol =
      idxNominal >= 0
        ? idxNominal
        : idxPemasukanCol >= 0
          ? idxPemasukanCol
          : idxPengeluaranCol >= 0
            ? idxPengeluaranCol
            : colNominal;
    const nominal = cellCurrencyNum(row, resolvedNominalCol);
    if (nominal <= 0) continue;

    const isOutflow =
      jenisRaw.includes('keluar') ||
      jenisRaw.includes('pembayaran') ||
      jenisRaw.includes('beban') ||
      (idxPengeluaranCol >= 0 && idxPemasukanCol < 0 && !jenisRaw.includes('masuk'));

    if (isOutflow) {
      pengeluaran.push({
        tanggal: tanggalLabel,
        category: kategori || 'Pengeluaran',
        pengeluaran: nominal,
        keterangan,
      });
    } else {
      pemasukan.push({
        tanggal: tanggalLabel,
        category: kategori || 'Pemasukan',
        pemasukan: nominal,
        keterangan,
      });
    }
  }

  return { tahun: detectedYear, pemasukan, pengeluaran };
}

function readMonthlyColumnsFromRow(
  row: unknown[],
  headers: string[],
  fallbackStartIdx: number
): { bulan: MonthlyAmounts; bulanProvided: MonthlyProvidedMap } {
  const bulan = createEmptyMonthlyAmounts();
  const bulanProvided: MonthlyProvidedMap = {
    jan: false,
    feb: false,
    mar: false,
    apr: false,
    mei: false,
    jun: false,
    jul: false,
    agu: false,
    sep: false,
    okt: false,
    nov: false,
    des: false,
  };

  const fullLabels: Record<MonthKey, string> = {
    jan: 'januari',
    feb: 'februari',
    mar: 'maret',
    apr: 'april',
    mei: 'mei',
    jun: 'juni',
    jul: 'juli',
    agu: 'agustus',
    sep: 'september',
    okt: 'oktober',
    nov: 'november',
    des: 'desember',
  };

  const resolvedCols = MONTH_KEYS.map((mKey) => {
    const shortLower = MONTH_LABELS[mKey].toLowerCase();
    const fullLower = fullLabels[mKey];
    const exactIdx = headers.findIndex(
      (h) => h === mKey || h === shortLower || h === fullLower
    );
    if (exactIdx >= 0) return exactIdx;
    return headers.findIndex(
      (h) => h.startsWith(`${shortLower} `) || h.startsWith(`${fullLower} `)
    );
  });

  const anyHeaderMatched = resolvedCols.some((c) => c >= 0);

  MONTH_KEYS.forEach((mKey, mIdx) => {
    const colIdx = anyHeaderMatched ? resolvedCols[mIdx] : fallbackStartIdx + mIdx;
    if (colIdx >= 0 && !isCellBlank(row, colIdx)) {
      bulanProvided[mKey] = true;
      bulan[mKey] = cellCurrencyNum(row, colIdx);
    }
  });

  return { bulan, bulanProvided };
}

function parseKeuanganPenerimaanSdRows(rows: unknown[][]): {
  tahun?: number;
  rows: Array<Omit<RekapPenerimaanSdRow, 'id'>>;
  rowMeta: RekapPenerimaanSdImportMeta[];
} {
  let detectedYear: number | undefined;
  const yearMatch = rows
    .slice(0, 5)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ')
    .match(/\b(202[4-9]|203\d)\b/);
  if (yearMatch) detectedYear = Number(yearMatch[1]);

  const headerIdx = findHeaderRowIndex(
    rows,
    ['nama sekolah', 'tarif bln', 'tarif bulanan', 'tarif', 'jan', 'feb', 'mar', 'keterangan'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxNama = findColumnIndex(headers, ['nama sekolah', 'sekolah']);
  const idxTarif = findColumnIndex(headers, ['tarif bln', 'tarif bulanan', 'tarif']);
  const idxKet = findColumnIndex(headers, ['keterangan', 'catatan']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colTarif = idxTarif >= 0 ? idxTarif : hasExplicitHeader ? -1 : 2;
  const colKet = idxKet >= 0 ? idxKet : hasExplicitHeader ? -1 : 16;

  const result: Array<Omit<RekapPenerimaanSdRow, 'id'>> = [];
  const rowMeta: RekapPenerimaanSdImportMeta[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawNamaSekolah = clampStr(cellStr(row, colNama), 200);
    if (
      !rawNamaSekolah ||
      isSummaryOrEmptyName(rawNamaSekolah) ||
      rawNamaSekolah.toUpperCase().includes('TOTAL PENERIMAAN')
    ) {
      continue;
    }
    const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);

    const tarifProvided = colTarif >= 0 && !isCellBlank(row, colTarif);
    const parsedTarif = colTarif >= 0 ? cellCurrencyNum(row, colTarif) : 0;
    const tarifBulanan = parsedTarif > 0 ? parsedTarif : 0;

    const { bulan, bulanProvided } = readMonthlyColumnsFromRow(
      row,
      headers,
      (colTarif >= 0 ? colTarif : colNama) + 1
    );
    const ketProvided = colKet >= 0 && !isCellBlank(row, colKet);
    const keterangan = colKet >= 0 ? clampStr(cellStr(row, colKet), 500) : '';

    rowMeta.push({ tarifProvided: tarifProvided && tarifBulanan > 0, ketProvided, bulanProvided });
    result.push({
      namaSekolah,
      tarifBulanan,
      bulan,
      keterangan,
    });
  }
  return { tahun: detectedYear, rows: result, rowMeta };
}

function parseKeuanganPembayaranKoranRows(rows: unknown[][]): {
  tahun?: number;
  rows: Array<Omit<RekapPembayaranKoranRow, 'id'>>;
  rowMeta: RekapPembayaranKoranImportMeta[];
} {
  let detectedYear: number | undefined;
  const yearMatch = rows
    .slice(0, 5)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ')
    .match(/\b(202[4-9]|203\d)\b/);
  if (yearMatch) detectedYear = Number(yearMatch[1]);

  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nama media koran',
      'nama media',
      'nama petugas',
      'tarif bln',
      'tarif bulanan',
      'jan',
      'feb',
      'keterangan',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxMedia = findColumnIndex(headers, [
    'nama media koran',
    'nama media',
    'media koran',
    'media',
    'koran',
  ]);
  const idxPetugas = findColumnIndex(headers, ['nama petugas', 'petugas']);
  const idxTarif = findColumnIndex(headers, ['tarif bln', 'tarif bulanan', 'tarif']);
  const idxKet = findColumnIndex(headers, ['keterangan', 'catatan']);

  const colMedia = idxMedia >= 0 ? idxMedia : 1;
  const colPetugas = idxPetugas >= 0 ? idxPetugas : hasExplicitHeader ? -1 : 2;
  const colTarif = idxTarif >= 0 ? idxTarif : hasExplicitHeader ? -1 : 3;
  const colKet = idxKet >= 0 ? idxKet : hasExplicitHeader ? -1 : 17;

  const result: Array<Omit<RekapPembayaranKoranRow, 'id'>> = [];
  const rowMeta: RekapPembayaranKoranImportMeta[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawMedia = cellStr(row, colMedia);
    const namaMedia = clampStr(canonicalizeMediaName(rawMedia), 200);
    if (
      !namaMedia ||
      isSummaryOrEmptyName(namaMedia) ||
      namaMedia.toUpperCase().includes('TOTAL PEMBAYARAN')
    ) {
      continue;
    }

    const petugasProvided = colPetugas >= 0 && !isCellBlank(row, colPetugas);
    const tarifProvided = colTarif >= 0 && !isCellBlank(row, colTarif);
    const tarifBulanan = colTarif >= 0 ? cellCurrencyNum(row, colTarif) : 0;
    const { bulan, bulanProvided } = readMonthlyColumnsFromRow(
      row,
      headers,
      (colTarif >= 0 ? colTarif : colMedia) + 1
    );
    const namaPetugas = colPetugas >= 0 ? clampStr(cellStr(row, colPetugas), 200) : '';
    const ketProvided = colKet >= 0 && !isCellBlank(row, colKet);
    const keterangan = colKet >= 0 ? clampStr(cellStr(row, colKet), 500) : '';

    rowMeta.push({
      petugasProvided,
      tarifProvided: tarifProvided && tarifBulanan > 0,
      ketProvided,
      bulanProvided,
    });
    result.push({
      namaMedia,
      namaPetugas,
      tarifBulanan,
      bulan,
      keterangan,
    });
  }
  return { tahun: detectedYear, rows: result, rowMeta };
}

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

export function downloadExcelTemplateForTarget(target: ExcelImportTarget): void {
  let sheetData: (string | number)[][] = [];
  let sheetTitle = 'Template';
  let filename = 'template-impor.xlsx';

  switch (target) {
    case 'dashboard-agenda':
      sheetTitle = 'Agenda Kerja';
      filename = 'template-agenda-kerja.xlsx';
      sheetData = [
        ['No', 'Tanggal', 'Waktu', 'Judul Agenda', 'Kategori', 'Catatan', 'Status', 'Sekolah'],
        [
          1,
          '2026-12-15',
          '09:00',
          'Rapat Koordinasi Korwil & Kepala Sekolah',
          'Rapat',
          'Membahas sinkronisasi Daftar 1 dan iuran koran',
          'Belum',
          '',
        ],
        [
          2,
          '2026-12-18',
          '13:30',
          'Rekap Penerimaan Koran SD Bulan Desember',
          'Keuangan',
          'Verifikasi bukti setoran sekolah binaan',
          'Belum',
          'SDN 1 Selaawi',
        ],
      ];
      break;

    case 'administrasi-surat':
      sheetTitle = 'Arsip Surat';
      filename = 'template-surat-masuk-keluar.xlsx';
      sheetData = [
        [
          'No',
          'Nomor Surat',
          'Tanggal',
          'Jenis Surat',
          'Tujuan / Pengirim',
          'Perihal',
          'Lampiran',
          'Isi Ringkas',
          'Sekolah',
        ],
        [
          1,
          '421.2/015/Korwil/XII/2026',
          '2026-12-10',
          'Keluar',
          'Seluruh Kepala SD Se-Kecamatan Selaawi',
          'Undangan Rapat Dinas Akhir Semester',
          '1 Berkas',
          'Rapat evaluasi Daftar 1 dan kepegawaian akhir tahun.',
          '',
        ],
        [
          2,
          '421.2/042/SDN1/XII/2026',
          '2026-12-11',
          'Masuk',
          'SDN 1 Selaawi',
          'Pengajuan Usulan Kenaikan Pangkat Guru',
          '2 Lembar',
          'Penyampaian berkas usulan pangkat berkala.',
          'SDN 1 Selaawi',
        ],
      ];
      break;

    case 'masa-pensiun':
      sheetTitle = 'Masa Kerja Pensiun ASN';
      filename = 'template-masa-kerja-pensiun.xlsx';
      sheetData = [
        [
          'No',
          'Kategori',
          'Nama',
          'NIP',
          'Unit Kerja / Sekolah',
          'Tanggal Lahir',
          'BUP',
          'TMT CPNS',
          'TMT PNS',
          'Golongan',
          'TMT Golongan',
          'MKG SK Tahun',
          'MKG SK Bulan',
          'PMK Tahun',
          'PMK Bulan',
        ],
        [
          1,
          'Kepala Sekolah',
          'Contoh Kepala Sekolah, S.Pd.',
          '197501012000031001',
          'SDN 1 Selaawi',
          '1975-01-01',
          60,
          '2000-03-01',
          '2001-06-01',
          'IV/b: Pembina Tingkat I',
          '2022-04-01',
          22,
          1,
          0,
          0,
        ],
        [
          2,
          'Guru ASN',
          'Ahmad Fauzi, S.Pd.',
          '198505122010011012',
          'SDN 1 Selaawi',
          '1985-05-12',
          60,
          '2010-01-01',
          '2011-03-01',
          'III/c: Penata',
          '2022-04-01',
          12,
          3,
          0,
          0,
        ],
      ];
      break;

    case 'keuangan-rincian':
      sheetTitle = 'Rekap Keseluruhan';
      filename = 'template-rekap-keseluruhan.xlsx';
      sheetData = [
        ['No', 'Jenis', 'Tanggal', 'Kategori', 'Nominal', 'Keterangan', 'Tahun'],
        [1, 'Pemasukan', '2026-12-03', 'SDN 1 Selaawi — Koran 1 Bln (Des)', 185000, 'SDN 1 Selaawi', 2026],
        [2, 'Pengeluaran', '2026-12-05', 'Pembayaran Radar Garut (1 Bln: Des)', 515000, 'Setoran Desember', 2026],
      ];
      break;

    case 'keuangan-penerimaan-sd':
      sheetTitle = 'Rekap Penerimaan SD';
      filename = 'template-rekap-penerimaan-sd.xlsx';
      sheetData = [
        ['No', 'Nama Sekolah', 'Tarif/Bln', ...MONTH_KEYS.map((k) => MONTH_LABELS[k]), 'Keterangan'],
        [
          1,
          'SDN 1 Selaawi',
          185000,
          185000, 185000, 185000, 185000, 185000, 185000,
          185000, 185000, 185000, 185000, 185000, 185000,
          'Tarif Rp185.000/bln',
        ],
      ];
      break;

    case 'keuangan-pembayaran-koran':
      sheetTitle = 'Rekap Pembayaran Koran';
      filename = 'template-rekap-pembayaran-koran.xlsx';
      sheetData = [
        ['No', 'Nama Media / Koran', 'Nama Petugas', 'Tarif/Bln', ...MONTH_KEYS.map((k) => MONTH_LABELS[k]), 'Keterangan'],
        [
          1,
          'Jurnal Media',
          'Petugas Media',
          540000,
          540000, 540000, 540000, 540000, 540000, 540000,
          540000, 540000, 540000, 540000, 540000, 540000,
          'Media Cetak',
        ],
      ];
      break;

    case 'profil-sekolah':
      sheetTitle = 'Profil Sekolah';
      filename = 'template-profil-sekolah.xlsx';
      sheetData = [
        [
          'No',
          'Nama Sekolah',
          'NPSN',
          'Status',
          'Nama Kepala Sekolah',
          'NIP Kepala Sekolah',
          'Status Kepala Sekolah',
          'Golongan/Jabatan',
          'Gugus',
          'Nama Pengawas',
          'NIP Pengawas',
          'Alamat',
        ],
        [
          1,
          'SDN 1 Selaawi',
          '20226702',
          'Negeri',
          'Contoh Kepala Sekolah, S.Pd.',
          '197501012000031001',
          'Depinitip',
          'IV/b: Pembina Tingkat I',
          'Gugus I',
          'Contoh Pengawas, M.Pd.',
          '196805151993031004',
          'Jl. Raya Selaawi No. 1',
        ],
        [
          2,
          'SD Linzani Selaawi',
          '20270427',
          'Swasta',
          'Contoh Kepala Sekolah, M.Pd.',
          '',
          'Depinitip',
          'Non ASN',
          'Gugus II',
          'Contoh Pengawas, M.Pd.',
          '196805151993031004',
          'Kec. Selaawi Kab. Garut',
        ],
      ];
      break;

    case 'profil-guru':
      sheetTitle = 'Profil Guru';
      filename = 'template-profil-guru.xlsx';
      sheetData = [
        [
          'No',
          'Nama',
          'NIP',
          'Asal Sekolah',
          'Tempat Tanggal Lahir',
          'Status',
          'Agama',
          'Jenis PTK',
          'Pendidikan Terakhir',
          'Tahun Sertifikasi',
          'Golongan',
          'TMT CPNS',
          'TMT Golongan',
        ],
        [
          1,
          'Ahmad Fauzi, S.Pd.',
          '198505122010011012',
          'SDN 1 Selaawi',
          'Garut, 12 Mei 1985',
          'ASN',
          'Islam',
          'Guru Kelas',
          'D4 / S1',
          '2018',
          'III/c: Penata',
          '2010-01-01',
          '2022-04-01',
        ],
        [
          2,
          'Siti Nurhaliza, S.Pd.I',
          '',
          'SDN 1 Selaawi',
          'Garut, 20 Agustus 1994',
          'Non ASN',
          'Islam',
          'Guru PAI',
          'D4 / S1',
          '',
          '',
          '',
          '',
        ],
      ];
      break;

    case 'profil-tendik':
      sheetTitle = 'Profil Tendik';
      filename = 'template-profil-tendik.xlsx';
      sheetData = [
        [
          'No',
          'Nama',
          'NIP',
          'Asal Sekolah',
          'Tempat Tanggal Lahir',
          'Status',
          'Agama',
          'Jenis PTK',
          'Pendidikan Terakhir',
          'Golongan',
          'TMT CPNS',
          'TMT Golongan',
        ],
        [
          1,
          'Dede Kurniawan',
          '',
          'SDN 1 Selaawi',
          'Garut, 03 April 1992',
          'Non ASN',
          'Islam',
          'Operator Sekolah',
          'D4 / S1',
          '',
          '',
          '',
        ],
        [
          2,
          'Asep Saepudin',
          '197809102007011005',
          'SDN 2 Selaawi',
          'Garut, 10 September 1978',
          'ASN',
          'Islam',
          'Tenaga Administrasi',
          'SMA / Sederajat',
          'II/d: Pengatur Tingkat I',
          '2007-01-01',
          '2021-10-01',
        ],
      ];
      break;

    case 'daftar1-siswa':
      sheetTitle = 'Daftar 1 Siswa';
      filename = 'template-daftar1-siswa.xlsx';
      sheetData = [
        [
          'No', 'Nama Sekolah', 'Status (N/S)', 'NPSN', 'No Izin Operasional', 'Th Pendirian',
          'Kelas 1 L', 'Kelas 1 P', 'Kelas 2 L', 'Kelas 2 P', 'Kelas 3 L', 'Kelas 3 P',
          'Kelas 4 L', 'Kelas 4 P', 'Kelas 5 L', 'Kelas 5 P', 'Kelas 6 L', 'Kelas 6 P',
          'Usia <7 L', 'Usia <7 P', 'Usia 8 L', 'Usia 8 P', 'Usia 9 L', 'Usia 9 P',
          'Usia 10 L', 'Usia 10 P', 'Usia 11 L', 'Usia 11 P', 'Usia >12 L', 'Usia >12 P',
          'Islam L', 'Islam P', 'Kristen L', 'Kristen P', 'Katolik L', 'Katolik P',
          'Hindu L', 'Hindu P', 'Budha L', 'Budha P', 'Konghucu L', 'Konghucu P', 'Agama Lainnya L', 'Agama Lainnya P',
          'Lulusan L', 'Lulusan P', 'Melanjutkan L', 'Melanjutkan P',
          'Mutasi L', 'Mutasi P', 'Putus Sekolah L', 'Putus Sekolah P', 'Wafat L', 'Wafat P', 'Dikeluarkan L', 'Dikeluarkan P',
          'ABK <7 L', 'ABK <7 P', 'ABK 7-12 L', 'ABK 7-12 P', 'ABK >12 L', 'ABK >12 P',
          'Rombel 1', 'Rombel 2', 'Rombel 3', 'Rombel 4', 'Rombel 5', 'Rombel 6',
        ],
        [
          1, 'SDN 1 Selaawi', 'N', '20226702', '', '1927',
          15, 14, 16, 15, 14, 16, 18, 17, 15, 15, 17, 16,
          12, 11, 16, 15, 14, 16, 18, 17, 15, 15, 20, 19,
          95, 93, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          30, 28, 30, 28,
          1, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 1, 0, 0, 0,
          1, 1, 1, 1, 1, 1,
        ],
      ];
      break;

    case 'daftar1-guru':
      sheetTitle = 'Daftar 1 Guru';
      filename = 'template-daftar1-guru.xlsx';
      sheetData = [
        [
          'No', 'Nama Sekolah', 'Status (N/S)', 'NPSN',
          'Paruh Waktu L', 'Paruh Waktu P', 'IX L', 'IX P', 'X L', 'X P',
          'GOL I L', 'GOL I P', 'GOL II L', 'GOL II P', 'GOL III L', 'GOL III P', 'GOL IV L', 'GOL IV P',
          'GBDT PROV L', 'GBDT PROV P', 'TKK L', 'TKK P', 'GTY L', 'GTY P', 'GTT/HONORER L', 'GTT/HONORER P',
          'Islam L', 'Islam P', 'Kristen L', 'Kristen P', 'Katolik L', 'Katolik P',
          'Hindu L', 'Hindu P', 'Budha L', 'Budha P', 'Konghucu L', 'Konghucu P', 'Agama Lainnya L', 'Agama Lainnya P',
          'Guru Kelas ASN L', 'Guru Kelas ASN P', 'Guru Kelas Non ASN L', 'Guru Kelas Non ASN P',
          'PAI ASN L', 'PAI ASN P', 'PAI Non ASN L', 'PAI Non ASN P',
          'PJOK ASN L', 'PJOK ASN P', 'PJOK Non ASN L', 'PJOK Non ASN P',
          'Bid Studi Lainnya ASN L', 'Bid Studi Lainnya ASN P', 'Bid Studi Lainnya Non ASN L', 'Bid Studi Lainnya Non ASN P',
          'SMA ASN L', 'SMA ASN P', 'SMA Non ASN L', 'SMA Non ASN P',
          'D2 ASN L', 'D2 ASN P', 'D2 Non ASN L', 'D2 Non ASN P',
          'D3 ASN L', 'D3 ASN P', 'D3 Non ASN L', 'D3 Non ASN P',
          'D4/S1 ASN L', 'D4/S1 ASN P', 'D4/S1 Non ASN L', 'D4/S1 Non ASN P',
          'S2 ASN L', 'S2 ASN P', 'S2 Non ASN L', 'S2 Non ASN P',
          'S3 ASN L', 'S3 ASN P', 'S3 Non ASN L', 'S3 Non ASN P',
          'Sert Guru Kelas ASN L', 'Sert Guru Kelas ASN P', 'Sert Guru Kelas Non ASN L', 'Sert Guru Kelas Non ASN P',
          'Sert PAI ASN L', 'Sert PAI ASN P', 'Sert PAI Non ASN L', 'Sert PAI Non ASN P',
          'Sert PJOK ASN L', 'Sert PJOK ASN P', 'Sert PJOK Non ASN L', 'Sert PJOK Non ASN P',
          'Sert Bid Studi Lainnya ASN L', 'Sert Bid Studi Lainnya ASN P', 'Sert Bid Studi Lainnya Non ASN L', 'Sert Bid Studi Lainnya Non ASN P',
        ],
        [
          1, 'SDN 1 Selaawi', 'N', '20226702',
          0, 0, 1, 2, 0, 0, 0, 0, 0, 0, 1, 2, 0, 1,
          0, 0, 0, 0, 0, 0, 1, 2,
          3, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          1, 5, 1, 1,
          1, 0, 0, 1,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          2, 5, 1, 2,
          0, 0, 0, 0,
          0, 0, 0, 0,
          1, 3, 0, 0,
          1, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
        ],
      ];
      break;

    case 'daftar1-tendik':
      sheetTitle = 'Daftar 1 Tendik';
      filename = 'template-daftar1-tendik.xlsx';
      sheetData = [
        [
          'No', 'Nama Sekolah', 'Status (N/S)', 'NPSN',
          'Paruh Waktu L', 'Paruh Waktu P', 'GOL I L', 'GOL I P', 'GOL II L', 'GOL II P', 'GOL III L', 'GOL III P', 'GOL IV L', 'GOL IV P',
          'TKK L', 'TKK P', 'PTY L', 'PTY P', 'PTT/HONORER L', 'PTT/HONORER P',
          'Islam L', 'Islam P', 'Kristen L', 'Kristen P', 'Katolik L', 'Katolik P',
          'Hindu L', 'Hindu P', 'Budha L', 'Budha P', 'Konghucu L', 'Konghucu P', 'Agama Lainnya L', 'Agama Lainnya P',
          'Tenaga Administrasi ASN L', 'Tenaga Administrasi ASN P', 'Tenaga Administrasi Non ASN L', 'Tenaga Administrasi Non ASN P',
          'Penjaga ASN L', 'Penjaga ASN P', 'Penjaga Non ASN L', 'Penjaga Non ASN P',
          'Pustakawan ASN L', 'Pustakawan ASN P', 'Pustakawan Non ASN L', 'Pustakawan Non ASN P',
          'Operator ASN L', 'Operator ASN P', 'Operator Non ASN L', 'Operator Non ASN P',
          'SD ASN L', 'SD ASN P', 'SD Non ASN L', 'SD Non ASN P',
          'SMP ASN L', 'SMP ASN P', 'SMP Non ASN L', 'SMP Non ASN P',
          'SMA ASN L', 'SMA ASN P', 'SMA Non ASN L', 'SMA Non ASN P',
          'D2 ASN L', 'D2 ASN P', 'D2 Non ASN L', 'D2 Non ASN P',
          'D3 ASN L', 'D3 ASN P', 'D3 Non ASN L', 'D3 Non ASN P',
          'D4/S1 ASN L', 'D4/S1 ASN P', 'D4/S1 Non ASN L', 'D4/S1 Non ASN P',
          'S2 ASN L', 'S2 ASN P', 'S2 Non ASN L', 'S2 Non ASN P',
          'S3 ASN L', 'S3 ASN P', 'S3 Non ASN L', 'S3 Non ASN P',
        ],
        [
          1, 'SDN 1 Selaawi', 'N', '20226702',
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 2, 0,
          2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
        ],
      ];
      break;
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  XLSX.writeFile(wb, filename);
}
