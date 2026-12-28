import * as XLSX from 'xlsx';
import type {
  AsnNonAsnCount,
  Daftar1SchoolStatus,
  GenderCount,
  KepegawaianStatus,
} from '../types/finance';
import { parseIndoTanggalToIso } from './rekapCalculations';

export function cellStr(row: unknown[], index: number): string {
  if (index < 0 || index >= row.length) return '';
  const val = row[index];
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (str === '#REF!' || str === '#N/A' || str === '#VALUE!' || str === '#DIV/0!') return '';
  return str;
}

export function isCellBlank(row: unknown[], index: number): boolean {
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

export function clampStr(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen).trim();
}

export function cellNum(row: unknown[], index: number): number {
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

export function cellCurrencyNum(row: unknown[], index: number): number {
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

export function parseExcelDateToIso(row: unknown[], index: number, fallbackIso = ''): string {
  if (index < 0 || index >= row.length) return fallbackIso;
  const val = row[index];
  if (typeof val === 'number' && Number.isFinite(val) && val > 1000 && val < 90000) {
    const mod = XLSX as unknown as {
      SSF?: typeof XLSX.SSF;
      default?: { SSF?: typeof XLSX.SSF };
    };
    const ssf = mod.SSF ?? mod.default?.SSF;
    const parsed = ssf?.parse_date_code(val);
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

export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSummaryOrEmptyName(name: string): boolean {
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

export function detectSchoolStatus(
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

export function readGender(row: unknown[], lIdx: number): GenderCount {
  return { l: cellNum(row, lIdx), p: cellNum(row, lIdx + 1) };
}

export function readAsnNonAsn(row: unknown[], startIdx: number): AsnNonAsnCount {
  return {
    asn: { l: cellNum(row, startIdx), p: cellNum(row, startIdx + 1) },
    nonAsn: { l: cellNum(row, startIdx + 2), p: cellNum(row, startIdx + 3) },
  };
}

export function findHeaderRowIndex(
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

export function findColumnIndex(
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

export function normalizeBulanLabel(raw: string): string | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  const exact = VALID_BULAN_LIST.find((b) => b.toLowerCase() === lower);
  if (exact) return exact;
  const prefix = VALID_BULAN_LIST.find((b) => b.toLowerCase().startsWith(lower.slice(0, 3)));
  return prefix ?? null;
}

export function detectDaftar1PeriodFromRows(rows: unknown[][]): { bulan?: string; tahun?: string } {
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

export function normalizeKepegawaianStatusValue(raw: string): KepegawaianStatus {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('non') || lower === 'honorer' || lower === 'gtt' || lower === 'ptt') {
    return 'Non ASN';
  }
  return 'ASN';
}
