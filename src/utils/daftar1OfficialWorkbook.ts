import ExcelJS from 'exceljs';
import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  PengawasSigner,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import { getPreviousBulanTahun, matchesDaftar1Period } from './daftar1Template';
import { formatTanggalIndo, getTodayIso } from './formatters';
import { canonicalizeSchoolName, normalizeSchoolKey } from './masterKoranSekolah';
import { matchesScopedSchool } from './schoolMasterSync';
import { fillUploadedDaftar1Template } from './daftar1TemplateFiller';

export interface Daftar1OfficialWorkbookParams {
  schoolName: string;
  bulan: string;
  tahun: string;
  profilSekolah?: ProfilSekolahItem | null;
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  daftar1TendikList: Daftar1Item[];
  signer?: PengawasSigner | null;
}

/**
 * Deduce gender ('L' / 'P') from the 15th digit of an 18-digit Indonesian NIP.
 * Returns '' if NIP is missing or non-standard.
 */
export function inferGenderFromNip(nip: string | undefined | null): 'L' | 'P' | '' {
  const digits = (nip ?? '').replace(/\D/g, '');
  if (digits.length !== 18) return '';
  const code = digits[14];
  if (code === '1') return 'L';
  if (code === '2') return 'P';
  return '';
}

function inferKepsekStatus(profil?: ProfilSekolahItem | null): 'ASN' | 'Non ASN' | '' {
  if (!profil) return '';
  const gol = (profil.golonganJabatan ?? '').trim().toLowerCase();
  if (gol.includes('non asn')) return 'Non ASN';
  if (gol) return 'ASN';
  const digits = (profil.nipKepalaSekolah ?? '').replace(/\D/g, '');
  return digits.length >= 8 ? 'ASN' : profil.namaKepalaSekolah.trim() ? 'Non ASN' : '';
}

function formatNipLabel(raw: string | undefined | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return 'NIP. -';
  return trimmed.toUpperCase().startsWith('NIP') ? trimmed : `NIP. ${trimmed}`;
}

function cleanDesaFromAlamat(alamat: string | undefined): string {
  const raw = (alamat ?? '').trim();
  if (!raw) return '';
  const match = raw.match(/\b(?:desa|ds\.?)\s+([a-zA-Z\s]+?)(?:,|kec\.?|kab\.?|$)/i);
  return match ? match[1].trim() : '';
}

function pickSchoolRecordForPeriod<
  T extends { namaSekolah: string; bulan?: string; tahun?: string; tanggalInput?: string },
>(list: T[], schoolName: string, bulan: string, tahun: string): T | null {
  const matches = list.filter((item) => matchesScopedSchool(item.namaSekolah, schoolName));
  if (matches.length === 0) return null;
  return matches.find((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun)) ?? null;
}

function pickLatestSchoolRecord<T extends { namaSekolah: string; tanggalInput?: string }>(
  list: T[],
  schoolName: string
): T | null {
  const matches = list.filter((item) => matchesScopedSchool(item.namaSekolah, schoolName));
  if (matches.length === 0) return null;
  return [...matches].sort((a, b) => (b.tanggalInput ?? '').localeCompare(a.tanggalInput ?? ''))[0];
}

function sortPersonnel<T extends { status: string; nama: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const rankA = a.status === 'ASN' ? 0 : 1;
    const rankB = b.status === 'ASN' ? 0 : 1;
    if (rankA !== rankB) return rankA - rankB;
    return a.nama.localeCompare(b.nama, 'id');
  });
}

function sanitizeFileSegment(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'sekolah'
  );
}

const THIN: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FF000000' } };
const MED: Partial<ExcelJS.Border> = { style: 'medium', color: { argb: 'FF000000' } };
const HAIR: Partial<ExcelJS.Border> = { style: 'hair', color: { argb: 'FF475569' } };
const GRID: Partial<ExcelJS.Borders> = { top: THIN, left: THIN, bottom: THIN, right: THIN };

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF1F5F9' },
};
const SECTION_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE2E8F0' },
};

function styleRange(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  opts: {
    border?: Partial<ExcelJS.Borders>;
    fill?: ExcelJS.Fill;
    font?: Partial<ExcelJS.Font>;
    alignment?: Partial<ExcelJS.Alignment>;
  }
) {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const cell = ws.getCell(r, c);
      if (opts.border) cell.border = opts.border;
      if (opts.fill) cell.fill = opts.fill;
      if (opts.font) cell.font = { name: 'Arial', size: 7.5, ...cell.font, ...opts.font };
      if (opts.alignment) cell.alignment = { vertical: 'middle', ...cell.alignment, ...opts.alignment };
    }
  }
}

function setMerged(
  ws: ExcelJS.Worksheet,
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  value: ExcelJS.CellValue,
  opts?: {
    border?: Partial<ExcelJS.Borders>;
    fill?: ExcelJS.Fill;
    font?: Partial<ExcelJS.Font>;
    alignment?: Partial<ExcelJS.Alignment>;
    numFmt?: string;
  }
) {
  if (r1 !== r2 || c1 !== c2) {
    ws.mergeCells(r1, c1, r2, c2);
  }
  const cell = ws.getCell(r1, c1);
  cell.value = value;
  if (opts?.numFmt) cell.numFmt = opts.numFmt;
  if (opts) styleRange(ws, r1, c1, r2, c2, opts);
  return cell;
}

export async function buildDaftar1OfficialWorkbook(
  params: Daftar1OfficialWorkbookParams
): Promise<ExcelJS.Workbook> {
  const canonicalSchool = canonicalizeSchoolName(params.schoolName);
  const { bulan, tahun, profilSekolah } = params;
  const prevPeriod = getPreviousBulanTahun(bulan, tahun);

  // Pull current & previous month Daftar 1 Siswa for this school
  const siswaNow =
    pickSchoolRecordForPeriod(params.daftar1SiswaList, canonicalSchool, bulan, tahun) ??
    pickLatestSchoolRecord(params.daftar1SiswaList, canonicalSchool);
  const siswaPrev = pickSchoolRecordForPeriod(
    params.daftar1SiswaList,
    canonicalSchool,
    prevPeriod.bulan,
    prevPeriod.tahun
  );

  // Fallback aggregate counts from Daftar 1 Guru & Tendik if individual profiles aren't entered
  const guruRekap =
    pickSchoolRecordForPeriod(params.daftar1GuruList, canonicalSchool, bulan, tahun) ??
    pickLatestSchoolRecord(params.daftar1GuruList, canonicalSchool);
  const tendikRekap =
    pickSchoolRecordForPeriod(params.daftar1TendikList, canonicalSchool, bulan, tahun) ??
    pickLatestSchoolRecord(params.daftar1TendikList, canonicalSchool);

  // Connected personnel records from Profil Sekolah, Profil Guru, and Profil Tendik
  const matchingGuru = sortPersonnel(
    params.profilGuruList.filter((g) => matchesScopedSchool(g.asalSekolah, canonicalSchool))
  );
  const matchingTendik = sortPersonnel(
    params.profilTendikList.filter((t) => matchesScopedSchool(t.asalSekolah, canonicalSchool))
  );

  // Deduplicate Kepala Sekolah if also listed in Profil Guru by NIP or normalized name
  const kepsekName = (profilSekolah?.namaKepalaSekolah ?? '').trim();
  const kepsekNipDigits = (profilSekolah?.nipKepalaSekolah ?? '').replace(/\D/g, '');
  const guruFiltered = matchingGuru.filter((g) => {
    if (!kepsekName && !kepsekNipDigits) return true;
    const gNipDigits = (g.nip ?? '').replace(/\D/g, '');
    if (kepsekNipDigits && gNipDigits && kepsekNipDigits === gNipDigits) return false;
    if (kepsekName && g.nama.trim().toLowerCase() === kepsekName.toLowerCase()) return false;
    return true;
  });

  const hasKepsekProfile = Boolean(kepsekName);
  const totalHal2ProfilePeople =
    (hasKepsekProfile ? 1 : 0) + guruFiltered.length + matchingTendik.length;

  const statusText =
    profilSekolah?.status ??
    (siswaNow?.statusSekolah === 'S' ? 'Swasta' : siswaNow?.statusSekolah === 'N' ? 'Negeri' : '');
  const npsnText = profilSekolah?.npsn || siswaNow?.npsn || '';
  const thPendirianText = siswaNow?.thPendirian || '';
  const alamatText = profilSekolah?.alamat || '';
  const desaText = cleanDesaFromAlamat(alamatText);
  const signerNama =
    profilSekolah?.namaPengawas?.trim() || params.signer?.nama?.trim() || '(Belum ditentukan)';
  const signerNip = formatNipLabel(profilSekolah?.nipPengawas || params.signer?.nip);

  const WorkbookCtor =
    ExcelJS.Workbook ??
    (ExcelJS as unknown as { default?: { Workbook?: typeof ExcelJS.Workbook } }).default?.Workbook;
  if (!WorkbookCtor) {
    throw new Error('Modul ExcelJS tidak dapat dimuat.');
  }
  const wb = new WorkbookCtor();
  wb.creator = 'SiMa Selaawi';
  wb.created = new Date();

  // =========================================================================
  // SHEET 1: DAFTAR I Hal 1
  // Exact 93-column (A..CO) × 39-row layout matching format_daftar_1.csv
  // =========================================================================
  const ws1 = wb.addWorksheet('DAFTAR I Hal 1', {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 5 as ExcelJS.PaperSize, // Legal landscape
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      printArea: 'A1:CO39',
      margins: { left: 0.2, right: 0.2, top: 0.25, bottom: 0.25, header: 0.1, footer: 0.1 },
    },
  });

  // Column widths calibrated so all 93 columns align faithfully to the CSV grid
  ws1.getColumn(1).width = 19; // A: Left row labels
  for (let c = 2; c <= 45; c++) {
    ws1.getColumn(c).width = 2.15; // B..AS: 11 Rombel blocks × 4 cols
  }
  ws1.getColumn(46).width = 4.2; // AT: JUMLAH L
  ws1.getColumn(47).width = 4.2; // AU: JUMLAH P
  for (let c = 48; c <= 51; c++) {
    ws1.getColumn(c).width = 2.6; // AV..AY: JUMLAH TOTAL
  }
  for (let c = 52; c <= 58; c++) {
    ws1.getColumn(c).width = 4.2; // AZ..BF: Right block item labels
  }
  for (let c = 59; c <= 93; c++) {
    ws1.getColumn(c).width = 2.4; // BG..CO: Right block data cols
  }

  // Row heights matching density of the official 1-page printable form
  const rowHeights: Record<number, number> = {
    1: 18,
    2: 18,
    12: 17,
    13: 15,
    14: 15,
    15: 15,
    19: 16,
    20: 15,
    21: 16,
    22: 10,
    25: 15,
    26: 15,
    27: 15,
    30: 16,
    32: 15,
    33: 15,
    34: 15,
    35: 16,
    36: 15,
    37: 15,
    38: 16,
    39: 16,
  };
  for (let r = 1; r <= 39; r++) {
    ws1.getRow(r).height = rowHeights[r] ?? 14;
  }

  // --- LEFT TOP: Header & School Profile (A1:AY11) ---
  setMerged(ws1, 1, 1, 5, 1, '', { border: { top: MED, left: MED, right: THIN } });
  setMerged(ws1, 1, 2, 2, 51, `NAMA SD : ${canonicalSchool.toUpperCase()}`, {
    font: { name: 'Arial', size: 12, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: MED, left: THIN, bottom: THIN, right: MED },
  });

  // Left badge in A6..A8 (exact CSV rows 6, 7, 8)
  setMerged(ws1, 6, 1, 6, 1, 'DAFTAR I', {
    font: { name: 'Arial', size: 11, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { left: MED, right: THIN },
  });
  setMerged(ws1, 7, 1, 7, 1, 'Bulan', {
    font: { name: 'Arial', size: 9, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { left: MED, right: THIN },
  });
  setMerged(ws1, 8, 1, 8, 1, `${bulan} ${tahun}`, {
    font: { name: 'Arial', size: 8.5, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: { left: MED, right: THIN },
  });
  setMerged(ws1, 9, 1, 11, 1, '', {
    border: { left: MED, right: THIN, bottom: THIN },
  });

  // School Profile items (Rows 3..10, B..M label, N ':', O..AY value)
  const profileItems: Array<[string, string]> = [
    ['a. Status Sekolah', statusText],
    ['b. Akreditasi', ''],
    ['c. Tahun Pendirian', thPendirianText],
    ['d. NSS', ''],
    ['e. NPSN', npsnText],
    ['f. Alamat', alamatText],
    ['g. Desa ', desaText],
    ['h. Kecamatan ', 'Selaawi'],
  ];
  profileItems.forEach(([lbl, val], idx) => {
    const r = 3 + idx;
    setMerged(ws1, r, 2, r, 13, lbl, {
      font: { name: 'Arial', size: 8 },
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: { left: THIN },
    });
    setMerged(ws1, r, 14, r, 14, ':', {
      font: { name: 'Arial', size: 8 },
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    setMerged(ws1, r, 15, r, 51, val, {
      font: { name: 'Arial', size: 8 },
      alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
      border: { right: MED },
    });
  });
  // Row 11 left blank spacer (matching CSV row 11)
  setMerged(ws1, 11, 2, 11, 51, '', {
    border: { bottom: THIN, right: MED },
  });

  // --- A. SISWA (Rows 12..19, A..AY) ---
  setMerged(ws1, 12, 1, 15, 1, 'A. SISWA', {
    font: { name: 'Arial', size: 8.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 12, 2, 12, 51, 'Jumlah Murid Menurut Tingkat dan Jenis Kelamin', {
    font: { name: 'Arial', size: 8.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });

  // Exact 11 Rombel blocks matching CSV rows 13–15
  const rombelBlocks: Array<{
    startCol: number;
    rombelLabel: string;
    kelasLabel: string;
    siswaKey?: 'k1' | 'k2' | 'k3' | 'k4' | 'k5' | 'k6';
  }> = [
    { startCol: 2, rombelLabel: 'Rombel 1', kelasLabel: 'Tk. I. A', siswaKey: 'k1' },
    { startCol: 6, rombelLabel: 'Rombel 2', kelasLabel: 'Tk. I.B' },
    { startCol: 10, rombelLabel: 'Rombel 1', kelasLabel: 'Tk. II.A', siswaKey: 'k2' },
    { startCol: 14, rombelLabel: 'Rombel 2', kelasLabel: 'Tk. II.B' },
    { startCol: 18, rombelLabel: 'Rombel 1', kelasLabel: 'Tk. III.A', siswaKey: 'k3' },
    { startCol: 22, rombelLabel: 'Rombel 2', kelasLabel: 'Tk. III.B' },
    { startCol: 26, rombelLabel: 'Rombel 1', kelasLabel: 'Tk. IV.A', siswaKey: 'k4' },
    { startCol: 30, rombelLabel: 'Rombel 2', kelasLabel: 'Tk. IV.B' },
    { startCol: 34, rombelLabel: 'Rombel 1', kelasLabel: 'Tk. V', siswaKey: 'k5' },
    { startCol: 38, rombelLabel: 'Rombel 1', kelasLabel: 'Tk. VI.A', siswaKey: 'k6' },
    { startCol: 42, rombelLabel: 'Rombel 2', kelasLabel: 'Tk. VI.B' },
  ];

  rombelBlocks.forEach((blk) => {
    const c = blk.startCol;
    setMerged(ws1, 13, c, 13, c + 3, blk.rombelLabel, {
      font: { name: 'Arial', size: 6.5 },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
    });
    setMerged(ws1, 14, c, 14, c + 3, blk.kelasLabel, {
      font: { name: 'Arial', size: 7, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
    });
    setMerged(ws1, 15, c, 15, c + 1, 'L', {
      font: { name: 'Arial', size: 7, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
    });
    setMerged(ws1, 15, c + 2, 15, c + 3, 'P', {
      font: { name: 'Arial', size: 7, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
    });
  });

  // JUMLAH (AT..AU) & JUMLAH TOTAL (AV..AY)
  setMerged(ws1, 13, 46, 14, 47, 'JUMLAH', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 15, 46, 15, 46, 'L', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 15, 47, 15, 47, 'P', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 13, 48, 15, 51, 'JUMLAH\nTOTAL', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });

  const siswaSumFormulaL = (r: number) =>
    `B${r}+F${r}+J${r}+N${r}+R${r}+V${r}+Z${r}+AD${r}+AH${r}+AL${r}+AP${r}`;
  const siswaSumFormulaP = (r: number) =>
    `D${r}+H${r}+L${r}+P${r}+T${r}+X${r}+AB${r}+AF${r}+AJ${r}+AN${r}+AR${r}`;

  const writeSiswaTotals = (r: number, bold = false, fill?: ExcelJS.Fill) => {
    setMerged(ws1, r, 46, r, 46, { formula: siswaSumFormulaL(r) }, {
      font: { name: 'Arial', size: 7.5, bold },
      fill,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 47, r, 47, { formula: siswaSumFormulaP(r) }, {
      font: { name: 'Arial', size: 7.5, bold },
      fill,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 48, r, 51, { formula: `AT${r}+AU${r}` }, {
      font: { name: 'Arial', size: 7.5, bold },
      fill,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { top: THIN, left: THIN, bottom: THIN, right: MED },
      numFmt: '#,##0',
    });
  };

  // Row 16: Data bulan lalu
  setMerged(ws1, 16, 1, 16, 1, 'Data bulan lalu', {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  rombelBlocks.forEach((blk) => {
    const lVal = blk.siswaKey && siswaPrev ? siswaPrev.kelasJenisKelamin[blk.siswaKey].l : null;
    const pVal = blk.siswaKey && siswaPrev ? siswaPrev.kelasJenisKelamin[blk.siswaKey].p : null;
    setMerged(ws1, 16, blk.startCol, 16, blk.startCol + 1, lVal, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 16, blk.startCol + 2, 16, blk.startCol + 3, pVal, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
  });
  writeSiswaTotals(16, true);

  // Row 17: Keluar
  setMerged(ws1, 17, 1, 17, 1, 'Keluar', {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  rombelBlocks.forEach((blk) => {
    setMerged(ws1, 17, blk.startCol, 17, blk.startCol + 1, null, { border: GRID, numFmt: '#,##0', alignment: { horizontal: 'center' } });
    setMerged(ws1, 17, blk.startCol + 2, 17, blk.startCol + 3, null, { border: GRID, numFmt: '#,##0', alignment: { horizontal: 'center' } });
  });
  const keluarTotalL = siswaNow
    ? siswaNow.keluar.mutasi.l +
      siswaNow.keluar.putusSekolah.l +
      siswaNow.keluar.wafat.l +
      siswaNow.keluar.dikeluarkan.l
    : 0;
  const keluarTotalP = siswaNow
    ? siswaNow.keluar.mutasi.p +
      siswaNow.keluar.putusSekolah.p +
      siswaNow.keluar.wafat.p +
      siswaNow.keluar.dikeluarkan.p
    : 0;
  if (keluarTotalL > 0 || keluarTotalP > 0) {
    setMerged(ws1, 17, 46, 17, 46, keluarTotalL, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 17, 47, 17, 47, keluarTotalP, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 17, 48, 17, 51, { formula: 'AT17+AU17' }, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { top: THIN, left: THIN, bottom: THIN, right: MED },
      numFmt: '#,##0',
    });
  } else {
    writeSiswaTotals(17, true);
  }

  // Row 18: Masuk
  setMerged(ws1, 18, 1, 18, 1, 'Masuk', {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  rombelBlocks.forEach((blk) => {
    setMerged(ws1, 18, blk.startCol, 18, blk.startCol + 1, null, { border: GRID, numFmt: '#,##0', alignment: { horizontal: 'center' } });
    setMerged(ws1, 18, blk.startCol + 2, 18, blk.startCol + 3, null, { border: GRID, numFmt: '#,##0', alignment: { horizontal: 'center' } });
  });
  writeSiswaTotals(18, true);

  // Row 19: Jumlah Akhir (auto-filled from current Daftar1SiswaItem)
  setMerged(ws1, 19, 1, 19, 1, 'Jumlah Akhir', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  rombelBlocks.forEach((blk) => {
    const lVal = blk.siswaKey && siswaNow ? siswaNow.kelasJenisKelamin[blk.siswaKey].l : null;
    const pVal = blk.siswaKey && siswaNow ? siswaNow.kelasJenisKelamin[blk.siswaKey].p : null;
    setMerged(ws1, 19, blk.startCol, 19, blk.startCol + 1, lVal, {
      font: { name: 'Arial', size: 7.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 19, blk.startCol + 2, 19, blk.startCol + 3, pVal, {
      font: { name: 'Arial', size: 7.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
  });
  writeSiswaTotals(19, true, HEADER_FILL);

  // --- Siswa Menurut Umur (Rows 20..22, A..AY) ---
  setMerged(ws1, 20, 1, 22, 1, 'Siswa Menurut Umur', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  const ageBuckets: Array<[string, keyof Daftar1SiswaItem['usia']]> = [
    ['<=7 th', 'kurang7'],
    ['8 th', 'u8'],
    ['9 th', 'u9'],
    ['10 th', 'u10'],
    ['11  th', 'u11'],
    ['>=12 th', 'lebih12'],
  ];
  ageBuckets.forEach(([label, key], idx) => {
    const c = 2 + idx * 4;
    setMerged(ws1, 20, c, 20, c + 3, label, {
      font: { name: 'Arial', size: 7.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
    });
    // Numeric L & P directly on Row 21 (matching CSV Row 21 totals at Z, AF, AT)
    setMerged(ws1, 21, c, 21, c + 1, siswaNow ? siswaNow.usia[key].l : 0, {
      font: { name: 'Arial', size: 7 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 21, c + 2, 21, c + 3, siswaNow ? siswaNow.usia[key].p : 0, {
      font: { name: 'Arial', size: 7 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    // Row 22 stays cleanly bordered directly underneath with L / P legend
    setMerged(ws1, 22, c, 22, c + 1, 'L', {
      font: { name: 'Arial', size: 6.5, color: { argb: 'FF475569' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { left: THIN, bottom: THIN, right: HAIR },
    });
    setMerged(ws1, 22, c + 2, 22, c + 3, 'P', {
      font: { name: 'Arial', size: 6.5, color: { argb: 'FF475569' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { left: HAIR, bottom: THIN, right: THIN },
    });
  });

  // Exact CSV Row 20–21 age total anchors: Z (26), AF (32), AT (46)
  setMerged(ws1, 20, 26, 20, 51, 'Jumlah', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });
  setMerged(ws1, 21, 26, 21, 31, { formula: 'B21+F21+J21+N21+R21+V21' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
    numFmt: '#,##0',
  });
  setMerged(ws1, 21, 32, 21, 45, { formula: 'D21+H21+L21+P21+T21+X21' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
    numFmt: '#,##0',
  });
  setMerged(ws1, 21, 46, 21, 51, { formula: 'Z21+AF21' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
    numFmt: '#,##0',
  });
  setMerged(ws1, 22, 26, 22, 31, 'L', {
    font: { name: 'Arial', size: 6.5, color: { argb: 'FF475569' } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 22, 32, 22, 45, 'P', {
    font: { name: 'Arial', size: 6.5, color: { argb: 'FF475569' } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 22, 46, 22, 51, 'Total', {
    font: { name: 'Arial', size: 6.5, bold: true, color: { argb: 'FF475569' } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });

  // Row 23: Putus Sekolah
  setMerged(ws1, 23, 1, 23, 1, 'Putus Sekolah', {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 23, 2, 23, 5, siswaNow ? siswaNow.keluar.putusSekolah.l : null, {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
    numFmt: '#,##0',
  });
  setMerged(ws1, 23, 6, 23, 9, siswaNow ? siswaNow.keluar.putusSekolah.p : null, {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
    numFmt: '#,##0',
  });
  setMerged(ws1, 23, 10, 23, 45, '', { border: GRID });
  setMerged(ws1, 23, 46, 23, 51, { formula: 'SUM(B23:I23)' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
    numFmt: '#,##0',
  });

  // Row 24: Mengulang
  setMerged(ws1, 24, 1, 24, 1, 'Mengulang', {
    font: { name: 'Arial', size: 7.5 },
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 24, 2, 24, 5, null, { border: GRID, numFmt: '#,##0', alignment: { horizontal: 'center' } });
  setMerged(ws1, 24, 6, 24, 9, null, { border: GRID, numFmt: '#,##0', alignment: { horizontal: 'center' } });
  setMerged(ws1, 24, 10, 24, 45, '', { border: GRID });
  setMerged(ws1, 24, 46, 24, 51, { formula: 'SUM(B24:I24)' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
    numFmt: '#,##0',
  });

  // --- B. TANAH (A25:AA31) & C. BANGUNAN (AB25:AY31) ---
  setMerged(ws1, 25, 1, 26, 1, 'B. TANAH', {
    font: { name: 'Arial', size: 8, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 25, 2, 25, 8, 'Tanah', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 26, 2, 26, 4, 'Luas M2', {
    font: { name: 'Arial', size: 7 },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 26, 5, 26, 8, 'No. Persil', {
    font: { name: 'Arial', size: 7 },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 25, 9, 26, 16, 'Tahun Pembelian', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });
  setMerged(ws1, 25, 17, 26, 19, 'Harga (Rp)', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });
  setMerged(ws1, 25, 20, 26, 27, 'Sertifikat No', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });

  setMerged(ws1, 25, 28, 25, 47, 'C. BANGUNAN', {
    font: { name: 'Arial', size: 8, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 26, 28, 26, 31, 'Baik', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 26, 32, 26, 43, 'Sedang', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 26, 44, 26, 47, 'Rusak', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 25, 48, 26, 51, 'Jumlah', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });

  // Exact CSV row 27 Bng/Rng labels (AB, AD, AF, AP, AR, AT, AV, AX)
  const bngRngCols: Array<[number, number, string]> = [
    [28, 29, 'Bng'],
    [30, 31, 'Rng'],
    [32, 41, 'Bng'],
    [42, 43, 'Rng'],
    [44, 45, 'Bng'],
    [46, 47, 'Rng'],
    [48, 49, 'Bng'],
    [50, 51, 'Rng'],
  ];
  bngRngCols.forEach(([c1, c2, lbl]) => {
    setMerged(ws1, 27, c1, 27, c2, lbl, {
      font: { name: 'Arial', size: 6.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: c2 === 51 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
    });
  });

  // Rows 27..31 Tanah ownership rows + C. BANGUNAN rows 28..31
  ['Kabupaten', 'Desa', 'Yayasan', 'Perorangan', 'Jumlah'].forEach((label, idx) => {
    const r = 27 + idx;
    const isTotal = label === 'Jumlah';
    setMerged(ws1, r, 1, r, 1, label, {
      font: { name: 'Arial', size: 7.5, bold: isTotal },
      fill: isTotal ? HEADER_FILL : undefined,
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: { top: THIN, left: MED, bottom: THIN, right: THIN },
    });
    setMerged(ws1, r, 2, r, 4, isTotal ? { formula: 'SUM(B27:B30)' } : null, {
      font: { name: 'Arial', size: 7, bold: isTotal },
      fill: isTotal ? HEADER_FILL : undefined,
      border: GRID,
      alignment: { horizontal: 'center' },
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 5, r, 8, null, { fill: isTotal ? HEADER_FILL : undefined, border: GRID });
    setMerged(ws1, r, 9, r, 16, null, { fill: isTotal ? HEADER_FILL : undefined, border: GRID });
    setMerged(ws1, r, 17, r, 19, isTotal ? { formula: 'SUM(Q27:Q30)' } : null, {
      font: { name: 'Arial', size: 7, bold: isTotal },
      fill: isTotal ? HEADER_FILL : undefined,
      border: GRID,
      alignment: { horizontal: 'right' },
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 20, r, 27, null, { fill: isTotal ? HEADER_FILL : undefined, border: GRID });

    if (r >= 28) {
      bngRngCols.slice(0, 6).forEach(([c1, c2]) => {
        const ltr = ws1.getColumn(c1).letter;
        setMerged(ws1, r, c1, r, c2, isTotal ? { formula: `SUM(${ltr}28:${ltr}30)` } : null, {
          font: { name: 'Arial', size: 7, bold: isTotal },
          fill: isTotal ? HEADER_FILL : undefined,
          border: GRID,
          alignment: { horizontal: 'center' },
          numFmt: '#,##0',
        });
      });
      setMerged(ws1, r, 48, r, 49, { formula: `AB${r}+AF${r}+AR${r}` }, {
        font: { name: 'Arial', size: 7, bold: true },
        fill: isTotal ? HEADER_FILL : undefined,
        border: GRID,
        alignment: { horizontal: 'center' },
        numFmt: '#,##0',
      });
      setMerged(ws1, r, 50, r, 51, { formula: `AD${r}+AP${r}+AT${r}` }, {
        font: { name: 'Arial', size: 7, bold: true },
        fill: isTotal ? HEADER_FILL : undefined,
        border: { top: THIN, left: THIN, bottom: THIN, right: MED },
        alignment: { horizontal: 'center' },
        numFmt: '#,##0',
      });
    }
  });

  // --- D. JENIS RUANG (A32:AB39) & E. SARANA PENDUKUNG (AC32:AY39) ---
  setMerged(ws1, 32, 1, 33, 1, 'D. JENIS RUANG', {
    font: { name: 'Arial', size: 8, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 32, 2, 32, 7, 'Kondisi', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 33, 2, 33, 3, 'B', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 33, 4, 33, 5, 'S', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 33, 6, 33, 7, 'R', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 32, 8, 33, 16, 'Tahun terakhir direhab', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });
  setMerged(ws1, 32, 17, 33, 20, 'Nilai Bantuan', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });
  setMerged(ws1, 32, 21, 33, 24, 'Pelaksana', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  setMerged(ws1, 32, 25, 33, 28, 'Sumber Bantuan', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });

  setMerged(ws1, 32, 29, 32, 51, 'E. SARANA PENDUKUNG', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });
  const saranaCols: Array<[number, number, string]> = [
    [29, 42, 'Listrik'],
    [43, 44, 'WC'],
    [45, 46, 'Air'],
    [47, 48, 'Tlp'],
    [49, 51, 'Lainnya'],
  ];
  saranaCols.forEach(([c1, c2, lbl]) => {
    setMerged(ws1, 33, c1, 33, c2, lbl, {
      font: { name: 'Arial', size: 6.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: c2 === 51 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
    });
    setMerged(ws1, 34, c1, 39, c2, null, {
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border:
        c2 === 51
          ? { top: THIN, left: THIN, bottom: MED, right: MED }
          : { top: THIN, left: THIN, bottom: MED, right: THIN },
    });
  });

  ['a. Kelas', 'b. R. Guru', 'c. R. Kep Sek', 'd. Perpustakaan', 'e. Rumah Dinas', 'f. Lainnya'].forEach(
    (label, idx) => {
      const r = 34 + idx;
      const bBot = r === 39 ? MED : THIN;
      setMerged(ws1, r, 1, r, 1, label, {
        font: { name: 'Arial', size: 7.5 },
        alignment: { horizontal: 'left', vertical: 'middle' },
        border: { top: THIN, left: MED, bottom: bBot, right: THIN },
      });
      setMerged(ws1, r, 2, r, 3, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN }, alignment: { horizontal: 'center' } });
      setMerged(ws1, r, 4, r, 5, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN }, alignment: { horizontal: 'center' } });
      setMerged(ws1, r, 6, r, 7, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN }, alignment: { horizontal: 'center' } });
      setMerged(ws1, r, 8, r, 16, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN }, alignment: { horizontal: 'center' } });
      setMerged(ws1, r, 17, r, 20, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN }, alignment: { horizontal: 'right' } });
      setMerged(ws1, r, 21, r, 24, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN } });
      setMerged(ws1, r, 25, r, 28, null, { border: { top: THIN, left: THIN, bottom: bBot, right: THIN } });
    }
  );

  // =========================================================================
  // RIGHT SIDE (AZ..CO = cols 52..93)
  // =========================================================================
  // --- F. PERLENGKAPAN (Rows 1..14) ---
  setMerged(ws1, 1, 52, 2, 58, 'F. PERLENGKAPAN', {
    font: { name: 'Arial', size: 8, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: MED, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 1, 59, 2, 60, 'Baik', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: { top: MED, left: THIN, bottom: THIN, right: THIN } });
  setMerged(ws1, 1, 61, 2, 62, 'Sedang', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: { top: MED, left: THIN, bottom: THIN, right: THIN } });
  setMerged(ws1, 1, 63, 2, 64, 'Rusak', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: { top: MED, left: THIN, bottom: THIN, right: THIN } });
  setMerged(ws1, 1, 65, 2, 67, 'Jumlah', { font: { name: 'Arial', size: 7, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: { top: MED, left: THIN, bottom: THIN, right: THIN } });
  setMerged(ws1, 1, 68, 1, 93, 'Pengadaan', { font: { name: 'Arial', size: 7.5, bold: true }, fill: SECTION_FILL, alignment: { horizontal: 'center' }, border: { top: MED, left: THIN, bottom: THIN, right: MED } });
  setMerged(ws1, 2, 68, 2, 72, 'Nilai Bantuan', { font: { name: 'Arial', size: 6.5, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 2, 73, 2, 76, 'Pelaksana', { font: { name: 'Arial', size: 6.5, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 2, 77, 2, 80, 'Sumber', { font: { name: 'Arial', size: 6.5, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 2, 81, 2, 84, 'Tahun', { font: { name: 'Arial', size: 6.5, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws1, 2, 85, 2, 93, 'Jumlah', { font: { name: 'Arial', size: 6.5, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: { top: THIN, left: THIN, bottom: THIN, right: MED } });

  const perlengkapan = [
    'Meja Murid',
    'Kursi Murid',
    'Meja Guru',
    'Kursi Guru',
    'Lemari',
    'Papan Tulis',
    'Rak Buku',
    'Kursi Tamu',
    'Komputer',
    'Mesin Tik',
    'Papan Data',
    'Lainnya',
  ];
  perlengkapan.forEach((item, idx) => {
    const r = 3 + idx;
    setMerged(ws1, r, 52, r, 58, item, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: { top: THIN, left: MED, bottom: THIN, right: THIN },
    });
    setMerged(ws1, r, 59, r, 60, null, { border: GRID, alignment: { horizontal: 'center' }, numFmt: '#,##0' });
    setMerged(ws1, r, 61, r, 62, null, { border: GRID, alignment: { horizontal: 'center' }, numFmt: '#,##0' });
    setMerged(ws1, r, 63, r, 64, null, { border: GRID, alignment: { horizontal: 'center' }, numFmt: '#,##0' });
    setMerged(ws1, r, 65, r, 67, { formula: `SUM(BG${r}:BL${r})` }, {
      font: { name: 'Arial', size: 7, bold: true },
      fill: HEADER_FILL,
      border: GRID,
      alignment: { horizontal: 'center' },
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 68, r, 72, null, { border: GRID });
    setMerged(ws1, r, 73, r, 76, null, { border: GRID });
    setMerged(ws1, r, 77, r, 80, null, { border: GRID });
    setMerged(ws1, r, 81, r, 84, null, { border: GRID });
    setMerged(ws1, r, 85, r, 93, null, { border: { top: THIN, left: THIN, bottom: THIN, right: MED } });
  });

  // Shared 7-column subject grid across G, H, I (BG..CO)
  const sevenCols: Array<[number, number]> = [
    [59, 62], // BG..BJ
    [63, 66], // BK..BN
    [67, 70], // BO..BR
    [71, 74], // BS..BV
    [75, 78], // BW..BZ
    [79, 82], // CA..CD
    [83, 93], // CE..CO
  ];

  // --- G. BUKU PEGANGAN (Rows 15..18) ---
  setMerged(ws1, 15, 52, 15, 58, 'G. BUKU PEGANGAN', {
    font: { name: 'Arial', size: 7, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  ['PKn', 'B. Indo', 'Mat', 'I P A', 'I P S', 'Mulok', 'Lainnya'].forEach((m, idx) => {
    const [c1, c2] = sevenCols[idx];
    setMerged(ws1, 15, c1, 15, c2, m, {
      font: { name: 'Arial', size: 7, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: c2 === 93 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
    });
  });
  ['Siswa', 'Guru', 'Jumlah'].forEach((lbl, rIdx) => {
    const r = 16 + rIdx;
    const isTotal = lbl === 'Jumlah';
    setMerged(ws1, r, 52, r, 58, lbl, {
      font: { name: 'Arial', size: 7.5, bold: isTotal },
      fill: isTotal ? HEADER_FILL : undefined,
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: { top: THIN, left: MED, bottom: THIN, right: THIN },
    });
    sevenCols.forEach(([c1, c2]) => {
      const ltr = ws1.getColumn(c1).letter;
      setMerged(ws1, r, c1, r, c2, isTotal ? { formula: `SUM(${ltr}16:${ltr}17)` } : null, {
        font: { name: 'Arial', size: 7, bold: isTotal },
        fill: isTotal ? HEADER_FILL : undefined,
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: c2 === 93 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
        numFmt: '#,##0',
      });
    });
  });

  // --- H. ALAT PERAGA/PRAKTIK/KIT (Rows 19..20) ---
  setMerged(ws1, 19, 52, 20, 58, 'H. ALAT PERAGA/\nPRAKTIK/KIT', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  ['B. Indo', 'Mat', 'I P A', 'I P S', 'Olahraga', 'Mulok', 'Lainnya'].forEach((m, idx) => {
    const [c1, c2] = sevenCols[idx];
    setMerged(ws1, 19, c1, 19, c2, m, {
      font: { name: 'Arial', size: 7, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: c2 === 93 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
    });
    setMerged(ws1, 20, c1, 20, c2, null, {
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: c2 === 93 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
      numFmt: '#,##0',
    });
  });

  // --- I. SUMBER DANA (Ribuan) (Rows 21..22) ---
  setMerged(ws1, 21, 52, 22, 58, 'I. SUMBER DANA\n(Ribuan)', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  ['P. Pusat', 'Prop', 'Kab', 'Orang Tua', 'Yayasan', 'Lainnya', 'Jumlah'].forEach((m, idx) => {
    const [c1, c2] = sevenCols[idx];
    const isTotal = m === 'Jumlah';
    setMerged(ws1, 21, c1, 21, c2, m, {
      font: { name: 'Arial', size: 6.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border: c2 === 93 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
    });
    setMerged(ws1, 22, c1, 22, c2, isTotal ? { formula: 'SUM(BG22:CD22)' } : null, {
      font: { name: 'Arial', size: 7, bold: isTotal },
      fill: isTotal ? HEADER_FILL : undefined,
      alignment: { horizontal: 'right', vertical: 'middle' },
      border: c2 === 93 ? { top: THIN, left: THIN, bottom: THIN, right: MED } : GRID,
      numFmt: '#,##0',
    });
  });

  // --- J. PENGGUNAAN DANA (Ribuan) (Rows 23..39, AZ..BV) ---
  setMerged(ws1, 23, 52, 24, 66, 'J. PENGGUNAAN DANA (Ribuan)', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 23, 67, 24, 74, 'Jumlah Pengeluaran', {
    font: { name: 'Arial', size: 6.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: GRID,
  });

  const penggunaanItems = [
    '1. Kegiatan PSB',
    '2. Pengembangan Perpustakaan',
    '3. Kegiatan Pembelajaran dan Ekstrakulikuler',
    '4. Ulangan dan Evaluasi',
    '5. Administrasi Kegiatan Sekolah',
    '6. Pengembangan Profesi Guru dan Tendik',
    '7. Langganan Daya dan Jasa',
    '8. Perawatan Sekolah',
    '9. Penyediaan Alat Multi Media/Komputer',
    '10. Kegiatan Peningkatan Kompetensi Keahlian',
    '11. Kegiatan dalam Mendukung Keterserapan Lulusan',
    '12. Pembiayaan Honor',
    '13. Lain-lain',
  ];
  penggunaanItems.forEach((lbl, idx) => {
    const r = 25 + idx;
    setMerged(ws1, r, 52, r, 66, lbl, {
      font: { name: 'Arial', size: 6.5 },
      alignment: { horizontal: 'left', vertical: 'middle', wrapText: true },
      border: { top: THIN, left: MED, bottom: THIN, right: THIN },
    });
    setMerged(ws1, r, 67, r, 74, null, {
      alignment: { horizontal: 'right', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
  });

  setMerged(ws1, 38, 52, 38, 66, 'Jumlah', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: THIN, right: THIN },
  });
  setMerged(ws1, 38, 67, 38, 74, { formula: 'SUM(BO25:BO37)' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'right', vertical: 'middle' },
    border: GRID,
    numFmt: '#,##0',
  });
  setMerged(ws1, 39, 52, 39, 66, 'Saldo', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'left', vertical: 'middle' },
    border: { top: THIN, left: MED, bottom: MED, right: THIN },
  });
  setMerged(ws1, 39, 67, 39, 74, { formula: 'CE22-BO38' }, {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'right', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: MED, right: THIN },
    numFmt: '#,##0',
  });

  // --- K. ABSENSI MURID, ABSENSI GURU, JUMLAH GURU DAN STAF (BW..CO, Rows 23..39) ---
  setMerged(ws1, 23, 75, 25, 93, 'K. ABSENSI MURID', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });
  ['Sakit', 'Izin', 'Lain-lain'].forEach((lbl, idx) => {
    const r = 26 + idx;
    setMerged(ws1, r, 75, r, 78, lbl, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: GRID,
    });
    setMerged(ws1, r, 79, r, 83, 0, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 84, r, 93, 'orang', {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { top: THIN, left: THIN, bottom: THIN, right: MED },
    });
  });

  setMerged(ws1, 29, 75, 30, 93, 'ABSENSI GURU', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });
  ['Sakit', 'Izin'].forEach((lbl, idx) => {
    const r = 31 + idx;
    setMerged(ws1, r, 75, r, 78, lbl, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: GRID,
    });
    setMerged(ws1, r, 79, r, 83, 0, {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, r, 84, r, 93, 'orang', {
      font: { name: 'Arial', size: 7.5 },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { top: THIN, left: THIN, bottom: THIN, right: MED },
    });
  });

  setMerged(ws1, 33, 75, 33, 93, 'JUMLAH GURU DAN STAF', {
    font: { name: 'Arial', size: 7.5, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: THIN, bottom: THIN, right: MED },
  });
  setMerged(ws1, 34, 75, 34, 78, 'L', { font: { name: 'Arial', size: 7.5, bold: true }, border: GRID });
  setMerged(ws1, 35, 75, 35, 78, 'P', { font: { name: 'Arial', size: 7.5, bold: true }, border: GRID });
  setMerged(ws1, 36, 75, 36, 78, 'Total', { font: { name: 'Arial', size: 7.5, bold: true }, fill: HEADER_FILL, border: GRID });
  setMerged(ws1, 34, 84, 34, 93, 'orang', { font: { name: 'Arial', size: 7.5 }, alignment: { horizontal: 'center' }, border: { top: THIN, left: THIN, bottom: THIN, right: MED } });
  setMerged(ws1, 35, 84, 35, 93, 'orang', { font: { name: 'Arial', size: 7.5 }, alignment: { horizontal: 'center' }, border: { top: THIN, left: THIN, bottom: THIN, right: MED } });
  setMerged(ws1, 36, 84, 36, 93, 'orang', { font: { name: 'Arial', size: 7.5, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: { top: THIN, left: THIN, bottom: THIN, right: MED } });
  // Empty bottom-right area (BW37:CO39) matching original blank space in CSV
  setMerged(ws1, 37, 75, 39, 93, '', {
    border: { top: THIN, left: THIN, bottom: MED, right: MED },
  });

  // Fallback aggregate counts from Daftar 1 Guru & Tendik
  const fallbackGuruL = guruRekap
    ? guruRekap.statusAsn.paruhWaktu.l +
      guruRekap.statusAsn.ix.l +
      guruRekap.statusAsn.x.l +
      guruRekap.statusAsn.gol1.l +
      guruRekap.statusAsn.gol2.l +
      guruRekap.statusAsn.gol3.l +
      guruRekap.statusAsn.gol4.l +
      guruRekap.statusNonAsn.gbdtProv.l +
      guruRekap.statusNonAsn.tkk.l +
      guruRekap.statusNonAsn.gty.l +
      guruRekap.statusNonAsn.gttHonorer.l
    : 0;
  const fallbackGuruP = guruRekap
    ? guruRekap.statusAsn.paruhWaktu.p +
      guruRekap.statusAsn.ix.p +
      guruRekap.statusAsn.x.p +
      guruRekap.statusAsn.gol1.p +
      guruRekap.statusAsn.gol2.p +
      guruRekap.statusAsn.gol3.p +
      guruRekap.statusAsn.gol4.p +
      guruRekap.statusNonAsn.gbdtProv.p +
      guruRekap.statusNonAsn.tkk.p +
      guruRekap.statusNonAsn.gty.p +
      guruRekap.statusNonAsn.gttHonorer.p
    : 0;
  const fallbackTendikL = tendikRekap
    ? tendikRekap.statusAsn.paruhWaktu.l +
      tendikRekap.statusAsn.gol1.l +
      tendikRekap.statusAsn.gol2.l +
      tendikRekap.statusAsn.gol3.l +
      tendikRekap.statusAsn.gol4.l +
      tendikRekap.statusNonAsn.tkk.l +
      tendikRekap.statusNonAsn.pty.l +
      tendikRekap.statusNonAsn.pttHonorer.l
    : 0;
  const fallbackTendikP = tendikRekap
    ? tendikRekap.statusAsn.paruhWaktu.p +
      tendikRekap.statusAsn.gol1.p +
      tendikRekap.statusAsn.gol2.p +
      tendikRekap.statusAsn.gol3.p +
      tendikRekap.statusAsn.gol4.p +
      tendikRekap.statusNonAsn.tkk.p +
      tendikRekap.statusNonAsn.pty.p +
      tendikRekap.statusNonAsn.pttHonorer.p
    : 0;

  // =========================================================================
  // SHEET 2: DAFTAR I Hal 2 (Daftar Kepala Sekolah, Guru, dan Tendik)
  // =========================================================================
  const ws2 = wb.addWorksheet('DAFTAR I Hal 2', {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 5 as ExcelJS.PaperSize,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.35, bottom: 0.35, header: 0.1, footer: 0.1 },
    },
  });

  const colWidths2 = [5, 28, 21, 6, 12, 20, 22, 15, 10, 24, 11, 13, 13, 20];
  colWidths2.forEach((w, idx) => {
    ws2.getColumn(idx + 1).width = w;
  });

  setMerged(ws2, 1, 1, 1, 14, 'DAFTAR I — HALAMAN 2', {
    font: { name: 'Arial', size: 12, bold: true },
    fill: SECTION_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: MED, left: MED, right: MED, bottom: THIN },
  });
  ws2.getRow(1).height = 22;

  setMerged(ws2, 2, 1, 2, 14, 'DAFTAR KEPALA SEKOLAH, GURU, DAN TENAGA KEPENDIDIKAN', {
    font: { name: 'Arial', size: 10, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { top: THIN, left: MED, right: MED, bottom: THIN },
  });
  ws2.getRow(2).height = 18;

  const idLines: Array<[string, string, string, string]> = [
    ['Nama Sekolah', canonicalSchool, 'Bulan / Tahun', `${bulan} ${tahun}`],
    ['NPSN / Status', `${npsnText || '-'} / ${statusText || '-'}`, 'Gugus', profilSekolah?.gugus || '-'],
    ['Alamat', alamatText || '-', 'Kecamatan', 'Selaawi'],
  ];
  idLines.forEach(([l1, v1, l2, v2], idx) => {
    const r = 3 + idx;
    ws2.getRow(r).height = 15;
    setMerged(ws2, r, 1, r, 2, l1, { font: { name: 'Arial', size: 8.5, bold: true }, alignment: { horizontal: 'left' } });
    setMerged(ws2, r, 3, r, 8, `: ${v1}`, { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'left' } });
    setMerged(ws2, r, 9, r, 10, l2, { font: { name: 'Arial', size: 8.5, bold: true }, alignment: { horizontal: 'left' } });
    setMerged(ws2, r, 11, r, 14, `: ${v2}`, { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'left' } });
  });

  const headers2 = [
    'No',
    'Nama Lengkap',
    'NIP',
    'L/P',
    'Status',
    'Jabatan / Jenis PTK',
    'Pangkat / Golongan',
    'Pendidikan Terakhir',
    'Agama',
    'Tempat, Tanggal Lahir',
    'Th. Sertif.',
    'TMT CPNS',
    'TMT Gol.',
    'Keterangan',
  ];
  ws2.getRow(7).height = 24;
  headers2.forEach((h, idx) => {
    setMerged(ws2, 7, idx + 1, 7, idx + 1, h, {
      font: { name: 'Arial', size: 8, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border: GRID,
    });
  });

  let curRow = 8;
  const dataRowStart = 8;

  const writeSectionBanner = (text: string) => {
    ws2.getRow(curRow).height = 16;
    setMerged(ws2, curRow, 1, curRow, 14, text, {
      font: { name: 'Arial', size: 8.5, bold: true },
      fill: SECTION_FILL,
      alignment: { horizontal: 'left', vertical: 'middle' },
      border: GRID,
    });
    curRow++;
  };

  const writePersonnelRow = (no: number, vals: Array<string | number>) => {
    ws2.getRow(curRow).height = 16;
    [no, ...vals].forEach((val, idx) => {
      const col = idx + 1;
      const alignCenter =
        col === 1 || col === 4 || col === 5 || col === 8 || col === 9 || col === 11 || col === 12 || col === 13;
      setMerged(ws2, curRow, col, curRow, col, val, {
        font: { name: 'Arial', size: 8 },
        alignment: { horizontal: alignCenter ? 'center' : 'left', vertical: 'middle', wrapText: true },
        border: GRID,
      });
    });
    curRow++;
  };

  // I. Kepala Sekolah
  writeSectionBanner('I. KEPALA SEKOLAH (Terhubung dari Profil Sekolah)');
  if (hasKepsekProfile && profilSekolah) {
    writePersonnelRow(1, [
      profilSekolah.namaKepalaSekolah,
      profilSekolah.nipKepalaSekolah || '-',
      inferGenderFromNip(profilSekolah.nipKepalaSekolah),
      inferKepsekStatus(profilSekolah),
      'Kepala Sekolah',
      profilSekolah.golonganJabatan || '-',
      '-',
      '-',
      profilSekolah.kepsekTanggalLahir ? formatTanggalIndo(profilSekolah.kepsekTanggalLahir) : '-',
      '-',
      profilSekolah.kepsekTmtCpns ? formatTanggalIndo(profilSekolah.kepsekTmtCpns) : '-',
      profilSekolah.kepsekTmtGolongan ? formatTanggalIndo(profilSekolah.kepsekTmtGolongan) : '-',
      profilSekolah.statusKepalaSekolah || 'Depinitip',
    ]);
  } else {
    ws2.getRow(curRow).height = 16;
    setMerged(ws2, curRow, 1, curRow, 14, 'Belum ada data Kepala Sekolah di Profil Sekolah untuk sekolah ini.', {
      font: { name: 'Arial', size: 8, italic: true, color: { argb: 'FF64748B' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
    });
    curRow++;
  }

  // II. Guru / Tenaga Pendidik
  writeSectionBanner(`II. GURU / TENAGA PENDIDIK (${guruFiltered.length} orang)`);
  if (guruFiltered.length > 0) {
    guruFiltered.forEach((g, idx) => {
      writePersonnelRow(idx + 1, [
        g.nama,
        g.nip || '-',
        inferGenderFromNip(g.nip),
        g.status,
        g.jenisPtk || 'Guru Kelas',
        g.golongan || '-',
        g.pendidikanTerakhir || '-',
        g.agama || '-',
        g.tempatTanggalLahir || (g.tanggalLahir ? formatTanggalIndo(g.tanggalLahir) : '-'),
        g.tahunSertifikasi || '-',
        g.tmtCpns ? formatTanggalIndo(g.tmtCpns) : '-',
        g.tmtGolonganTerakhir ? formatTanggalIndo(g.tmtGolonganTerakhir) : '-',
        g.asalSekolah || canonicalSchool,
      ]);
    });
  } else {
    ws2.getRow(curRow).height = 16;
    setMerged(
      ws2,
      curRow,
      1,
      curRow,
      14,
      fallbackGuruL + fallbackGuruP > 0
        ? `Belum ada rincian per orang di Profil Guru. (Rekap Daftar 1 Guru: ${fallbackGuruL} L, ${fallbackGuruP} P, Total ${fallbackGuruL + fallbackGuruP} orang)`
        : 'Belum ada data Guru di Profil Guru untuk sekolah ini.',
      {
        font: { name: 'Arial', size: 8, italic: true, color: { argb: 'FF64748B' } },
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: GRID,
      }
    );
    curRow++;
  }

  // III. Tenaga Kependidikan (Tendik)
  writeSectionBanner(`III. TENAGA KEPENDIDIKAN / TENDIK (${matchingTendik.length} orang)`);
  if (matchingTendik.length > 0) {
    matchingTendik.forEach((t, idx) => {
      writePersonnelRow(idx + 1, [
        t.nama,
        t.nip || '-',
        inferGenderFromNip(t.nip),
        t.status,
        t.jenisPtk || 'Tenaga Administrasi',
        t.golongan || '-',
        t.pendidikanTerakhir || '-',
        t.agama || '-',
        t.tempatTanggalLahir || (t.tanggalLahir ? formatTanggalIndo(t.tanggalLahir) : '-'),
        '-',
        t.tmtCpns ? formatTanggalIndo(t.tmtCpns) : '-',
        t.tmtGolonganTerakhir ? formatTanggalIndo(t.tmtGolonganTerakhir) : '-',
        t.asalSekolah || canonicalSchool,
      ]);
    });
  } else {
    ws2.getRow(curRow).height = 16;
    setMerged(
      ws2,
      curRow,
      1,
      curRow,
      14,
      fallbackTendikL + fallbackTendikP > 0
        ? `Belum ada rincian per orang di Profil Tendik. (Rekap Daftar 1 Tendik: ${fallbackTendikL} L, ${fallbackTendikP} P, Total ${fallbackTendikL + fallbackTendikP} orang)`
        : 'Belum ada data Tendik di Profil Tendik untuk sekolah ini.',
      {
        font: { name: 'Arial', size: 8, italic: true, color: { argb: 'FF64748B' } },
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: GRID,
      }
    );
    curRow++;
  }

  const dataRowEnd = curRow - 1;

  // --- Summary Block with Live COUNTIF Formulas ---
  curRow++;
  ws2.getRow(curRow).height = 16;
  setMerged(ws2, curRow, 1, curRow, 6, 'REKAPITULASI KEPALA SEKOLAH, GURU & TENDIK', {
    font: { name: 'Arial', size: 8.5, bold: true },
    fill: HEADER_FILL,
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: GRID,
  });
  curRow++;

  const rowL = curRow;
  ws2.getRow(rowL).height = 15;
  setMerged(ws2, rowL, 1, rowL, 3, 'Jumlah Laki-laki (L)', { font: { name: 'Arial', size: 8 }, border: GRID });
  setMerged(ws2, rowL, 4, rowL, 4, { formula: `COUNTIF(D${dataRowStart}:D${dataRowEnd},"L")` }, { font: { name: 'Arial', size: 8, bold: true }, alignment: { horizontal: 'center' }, border: GRID, numFmt: '#,##0' });
  setMerged(ws2, rowL, 5, rowL, 5, 'ASN', { font: { name: 'Arial', size: 8 }, alignment: { horizontal: 'center' }, fill: HEADER_FILL, border: GRID });
  setMerged(ws2, rowL, 6, rowL, 6, { formula: `COUNTIF(E${dataRowStart}:E${dataRowEnd},"ASN")` }, { font: { name: 'Arial', size: 8, bold: true }, alignment: { horizontal: 'center' }, border: GRID, numFmt: '#,##0' });
  curRow++;

  const rowP = curRow;
  ws2.getRow(rowP).height = 15;
  setMerged(ws2, rowP, 1, rowP, 3, 'Jumlah Perempuan (P)', { font: { name: 'Arial', size: 8 }, border: GRID });
  setMerged(ws2, rowP, 4, rowP, 4, { formula: `COUNTIF(D${dataRowStart}:D${dataRowEnd},"P")` }, { font: { name: 'Arial', size: 8, bold: true }, alignment: { horizontal: 'center' }, border: GRID, numFmt: '#,##0' });
  setMerged(ws2, rowP, 5, rowP, 5, 'Non ASN', { font: { name: 'Arial', size: 8 }, alignment: { horizontal: 'center' }, fill: HEADER_FILL, border: GRID });
  setMerged(ws2, rowP, 6, rowP, 6, { formula: `COUNTIF(E${dataRowStart}:E${dataRowEnd},"Non ASN")` }, { font: { name: 'Arial', size: 8, bold: true }, alignment: { horizontal: 'center' }, border: GRID, numFmt: '#,##0' });
  curRow++;

  const rowTot = curRow;
  ws2.getRow(rowTot).height = 16;
  setMerged(ws2, rowTot, 1, rowTot, 3, 'Total Terdata di Hal 2 (Berdasarkan L/P)', { font: { name: 'Arial', size: 8, bold: true }, fill: HEADER_FILL, border: GRID });
  setMerged(ws2, rowTot, 4, rowTot, 4, { formula: `D${rowL}+D${rowP}` }, { font: { name: 'Arial', size: 8, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID, numFmt: '#,##0' });
  setMerged(ws2, rowTot, 5, rowTot, 5, 'Total', { font: { name: 'Arial', size: 8, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID });
  setMerged(ws2, rowTot, 6, rowTot, 6, { formula: `F${rowL}+F${rowP}` }, { font: { name: 'Arial', size: 8, bold: true }, fill: HEADER_FILL, alignment: { horizontal: 'center' }, border: GRID, numFmt: '#,##0' });
  curRow++;

  // Backfill Sheet 1 "JUMLAH GURU DAN STAF" exact CSV cells CA34..CA36 (cols 79..83)
  if (totalHal2ProfilePeople > 0) {
    setMerged(ws1, 34, 79, 34, 83, { formula: `'DAFTAR I Hal 2'!D${rowL}` }, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 35, 79, 35, 83, { formula: `'DAFTAR I Hal 2'!D${rowP}` }, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 36, 79, 36, 83, { formula: `'DAFTAR I Hal 2'!F${rowTot}` }, {
      font: { name: 'Arial', size: 7.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
  } else {
    setMerged(ws1, 34, 79, 34, 83, fallbackGuruL + fallbackTendikL, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 35, 79, 35, 83, fallbackGuruP + fallbackTendikP, {
      font: { name: 'Arial', size: 7.5, bold: true },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
    setMerged(ws1, 36, 79, 36, 83, { formula: 'CA34+CA35' }, {
      font: { name: 'Arial', size: 7.5, bold: true },
      fill: HEADER_FILL,
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: GRID,
      numFmt: '#,##0',
    });
  }

  // Note & Signature Block on Hal 2
  setMerged(
    ws2,
    curRow,
    1,
    curRow,
    14,
    'Catatan: Kolom L/P diisi otomatis dari digit ke-15 NIP (1 = L, 2 = P). Untuk Non ASN tanpa NIP, silakan isi L/P manual agar jumlah di Hal 1 terhitung akurat.',
    { font: { name: 'Arial', size: 7.5, italic: true, color: { argb: 'FF475569' } }, alignment: { horizontal: 'left' } }
  );
  curRow += 2;

  ws2.getRow(curRow).height = 15;
  setMerged(ws2, curRow, 2, curRow, 6, 'Mengetahui,', { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'center' } });
  setMerged(ws2, curRow, 10, curRow, 13, `Selaawi, ${bulan} ${tahun}`, { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'center' } });
  curRow++;
  setMerged(ws2, curRow, 2, curRow, 6, 'Kelompok Kerja Pengawas Sekolah', { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'center' } });
  setMerged(ws2, curRow, 10, curRow, 13, `Kepala ${canonicalSchool}`, { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'center' } });
  curRow++;
  setMerged(ws2, curRow, 2, curRow, 6, 'Kecamatan Selaawi', { font: { name: 'Arial', size: 8.5 }, alignment: { horizontal: 'center' } });
  curRow += 4;
  setMerged(ws2, curRow, 2, curRow, 6, signerNama, { font: { name: 'Arial', size: 8.5, bold: true, underline: true }, alignment: { horizontal: 'center' } });
  setMerged(ws2, curRow, 10, curRow, 13, kepsekName || '( .................................... )', {
    font: { name: 'Arial', size: 8.5, bold: true, underline: Boolean(kepsekName) },
    alignment: { horizontal: 'center' },
  });
  curRow++;
  setMerged(ws2, curRow, 2, curRow, 6, signerNip, { font: { name: 'Arial', size: 8 }, alignment: { horizontal: 'center' } });
  setMerged(ws2, curRow, 10, curRow, 13, formatNipLabel(profilSekolah?.nipKepalaSekolah), {
    font: { name: 'Arial', size: 8 },
    alignment: { horizontal: 'center' },
  });

  return wb;
}

export async function downloadDaftar1OfficialWorkbook(
  params: Daftar1OfficialWorkbookParams & { templateBuffer?: ArrayBuffer | null }
): Promise<string> {
  const wb = params.templateBuffer
    ? await fillUploadedDaftar1Template(params.templateBuffer, params)
    : await buildDaftar1OfficialWorkbook(params);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const slug = sanitizeFileSegment(params.schoolName);
  const periodSlug = sanitizeFileSegment(`${params.bulan}-${params.tahun}`);
  const filename = `daftar-1-${slug}-${periodSlug}-${getTodayIso()}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function findProfilSekolahByName(
  profilSekolahList: ProfilSekolahItem[],
  schoolName: string
): ProfilSekolahItem | null {
  const targetKey = normalizeSchoolKey(schoolName);
  return (
    profilSekolahList.find((s) => normalizeSchoolKey(s.namaSekolah) === targetKey) ??
    profilSekolahList.find((s) => matchesScopedSchool(s.namaSekolah, schoolName)) ??
    null
  );
}
