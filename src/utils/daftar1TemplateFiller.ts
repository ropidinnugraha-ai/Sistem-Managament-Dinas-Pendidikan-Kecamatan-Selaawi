import ExcelJS from 'exceljs';
import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import { getPreviousBulanTahun, matchesDaftar1Period } from './daftar1Template';
import { formatTanggalIndo } from './formatters';
import { canonicalizeSchoolName } from './masterKoranSekolah';
import { matchesScopedSchool } from './schoolMasterSync';

export interface Daftar1TemplateFillParams {
  schoolName: string;
  bulan: string;
  tahun: string;
  profilSekolah?: ProfilSekolahItem | null;
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  daftar1TendikList: Daftar1Item[];
}

function getWorkbookCtor() {
  const ctor =
    ExcelJS.Workbook ??
    (ExcelJS as unknown as { default?: { Workbook?: typeof ExcelJS.Workbook } }).default?.Workbook;
  if (!ctor) {
    throw new Error('Modul ExcelJS tidak dapat dimuat.');
  }
  return ctor;
}

function toExcelArrayBuffer(input: ArrayBuffer | Uint8Array): ArrayBuffer {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function inspectDaftar1TemplateSheets(buffer: ArrayBuffer | Uint8Array): Promise<string[]> {
  const WorkbookCtor = getWorkbookCtor();
  const wb = new WorkbookCtor();
  await wb.xlsx.load(toExcelArrayBuffer(buffer));
  const names = wb.worksheets.map((ws) => ws.name);
  if (names.length === 0) {
    throw new Error('File Excel tidak memiliki sheet apa pun.');
  }
  return names;
}

function cellToPlainText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') {
    if ('richText' in v && Array.isArray(v.richText)) {
      return v.richText.map((part) => part.text ?? '').join('');
    }
    if ('text' in v && typeof v.text === 'string') return v.text;
    if ('result' in v && v.result !== undefined && v.result !== null) return String(v.result);
  }
  return '';
}

function isFormulaCell(cell: ExcelJS.Cell): boolean {
  const v = cell.value;
  return Boolean(v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v));
}

function getMasterCell(cell: ExcelJS.Cell): ExcelJS.Cell {
  return cell.isMerged && cell.master ? cell.master : cell;
}

function writeIfNotFormula(
  ws: ExcelJS.Worksheet,
  row: number,
  col: number,
  value: ExcelJS.CellValue
): boolean {
  const target = getMasterCell(ws.getCell(row, col));
  if (isFormulaCell(target)) return false;
  target.value = value;
  return true;
}

function normalizeLabel(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function inferGenderFromNip(nip: string | undefined | null): 'L' | 'P' | '' {
  const digits = (nip ?? '').replace(/\D/g, '');
  if (digits.length !== 18) return '';
  if (digits[14] === '1') return 'L';
  if (digits[14] === '2') return 'P';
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

function findCellContaining(
  ws: ExcelJS.Worksheet,
  predicate: (normText: string) => boolean,
  maxRow = 50,
  maxCol = 100
): { row: number; col: number; text: string } | null {
  const rowLimit = Math.min(maxRow, ws.rowCount || maxRow);
  const colLimit = Math.min(maxCol, ws.columnCount || maxCol);
  for (let r = 1; r <= rowLimit; r++) {
    for (let c = 1; c <= colLimit; c++) {
      const cell = ws.getCell(r, c);
      if (cell.isMerged && cell.master !== cell) continue;
      const raw = cellToPlainText(cell);
      if (!raw) continue;
      const norm = normalizeLabel(raw);
      if (predicate(norm)) {
        return { row: r, col: c, text: raw };
      }
    }
  }
  return null;
}

function findProfileValueColumn(ws: ExcelJS.Worksheet, row: number, labelCol: number): number {
  const labelMaster = getMasterCell(ws.getCell(row, labelCol));
  const colLimit = Math.min(60, Math.max(ws.columnCount, 55));
  for (let c = labelCol + 1; c <= colLimit; c++) {
    const cell = ws.getCell(row, c);
    if (cell.isMerged && cell.master === labelMaster) continue;
    const txt = normalizeLabel(cellToPlainText(cell));
    if (txt === ':') {
      const colonMaster = getMasterCell(cell);
      for (let vc = c + 1; vc <= colLimit; vc++) {
        const valCell = ws.getCell(row, vc);
        if (valCell.isMerged && valCell.master === colonMaster) continue;
        return vc;
      }
    }
  }
  for (let c = labelCol + 1; c <= colLimit; c++) {
    const cell = ws.getCell(row, c);
    if (cell.isMerged && cell.master === labelMaster) continue;
    return c;
  }
  return labelCol + 1;
}

function matchGradeKeyFromLabel(label: string): 'k1' | 'k2' | 'k3' | 'k4' | 'k5' | 'k6' | null {
  const norm = label.toUpperCase().replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
  // Match first rombel (A) or unsplit grade column (Tk. V, Kelas 1, etc.)
  if (/(?:^|\s)(?:TK|KELAS|KLS)?\s*(?:I|1)(?:\s+A)?$/.test(norm)) {
    if (!/\bB\b/.test(norm)) return 'k1';
  }
  if (/(?:^|\s)(?:TK|KELAS|KLS)?\s*(?:II|2)(?:\s+A)?$/.test(norm)) {
    if (!/\bB\b/.test(norm)) return 'k2';
  }
  if (/(?:^|\s)(?:TK|KELAS|KLS)?\s*(?:III|3)(?:\s+A)?$/.test(norm)) {
    if (!/\bB\b/.test(norm)) return 'k3';
  }
  if (/(?:^|\s)(?:TK|KELAS|KLS)?\s*(?:IV|4)(?:\s+A)?$/.test(norm)) {
    if (!/\bB\b/.test(norm)) return 'k4';
  }
  if (/(?:^|\s)(?:TK|KELAS|KLS)?\s*(?:V|5)(?:\s+A)?$/.test(norm)) {
    if (!/\bB\b/.test(norm)) return 'k5';
  }
  if (/(?:^|\s)(?:TK|KELAS|KLS)?\s*(?:VI|6)(?:\s+A)?$/.test(norm)) {
    if (!/\bB\b/.test(norm)) return 'k6';
  }
  return null;
}

function findMergeRightBound(ws: ExcelJS.Worksheet, row: number, col: number): number {
  const master = getMasterCell(ws.getCell(row, col));
  let end = col;
  const maxC = Math.min(col + 12, Math.max(ws.columnCount, col + 6));
  for (let c = col + 1; c <= maxC; c++) {
    const cur = ws.getCell(row, c);
    if (cur.isMerged && cur.master === master) {
      end = c;
    } else {
      break;
    }
  }
  return end;
}

function findLpColumnsInSpan(
  ws: ExcelJS.Worksheet,
  lpRow: number,
  startCol: number,
  endCol: number
): { lCol: number; pCol: number } {
  let lCol = -1;
  let pCol = -1;
  for (let c = startCol; c <= endCol; c++) {
    const cell = ws.getCell(lpRow, c);
    if (cell.isMerged && cell.master !== cell) continue;
    const t = normalizeLabel(cellToPlainText(cell)).toUpperCase();
    if (t === 'L' && lCol === -1) lCol = c;
    if (t === 'P' && pCol === -1) pCol = c;
  }
  if (lCol !== -1 && pCol !== -1) return { lCol, pCol };
  const mid = Math.floor((startCol + endCol + 1) / 2);
  return { lCol: startCol, pCol: Math.min(endCol, mid) };
}

function cloneCellStyle(from: ExcelJS.Cell, to: ExcelJS.Cell) {
  if (from.font) to.font = { ...from.font };
  if (from.alignment) to.alignment = { ...from.alignment };
  if (from.border) to.border = { ...from.border };
  if (from.fill) to.fill = { ...from.fill };
  if (from.numFmt) to.numFmt = from.numFmt;
}

interface FillHal1Context {
  canonicalSchool: string;
  bulan: string;
  tahun: string;
  statusText: string;
  npsnText: string;
  thPendirianText: string;
  alamatText: string;
  desaText: string;
  siswaNow: Daftar1SiswaItem | null;
  siswaPrev: Daftar1SiswaItem | null;
  totalStaffL: number;
  totalStaffP: number;
  totalStaff: number;
}

function fillHal1InPlace(ws: ExcelJS.Worksheet, ctx: FillHal1Context) {
  // 1. NAMA SD header
  const namaSdHit = findCellContaining(ws, (t) => t.startsWith('nama sd'), 5, 60);
  if (namaSdHit) {
    writeIfNotFormula(ws, namaSdHit.row, namaSdHit.col, `NAMA SD : ${ctx.canonicalSchool.toUpperCase()}`);
  }

  // 2. Bulan / Period badge
  const bulanHit = findCellContaining(ws, (t) => t === 'bulan', 12, 10);
  if (bulanHit) {
    writeIfNotFormula(ws, bulanHit.row + 1, bulanHit.col, `${ctx.bulan} ${ctx.tahun}`);
  }

  // 3. School profile fields (strictly match label cells on left side A..M so values in O+ never shadow labels)
  const profileTargets: Array<[RegExp, string]> = [
    [/^(?:[a-z]\.\s*)?status sekolah\b/, ctx.statusText],
    [/^(?:[a-z]\.\s*)?tahun pendirian\b/, ctx.thPendirianText],
    [/^(?:[a-z]\.\s*)?npsn\b/, ctx.npsnText],
    [/^(?:[a-z]\.\s*)?alamat\b/, ctx.alamatText],
    [/^(?:[a-z]\.\s*)?desa\b/, ctx.desaText],
    [/^(?:[a-z]\.\s*)?kecamatan\b/, 'Selaawi'],
  ];
  for (const [regex, value] of profileTargets) {
    if (!value) continue;
    const hit = findCellContaining(ws, (t) => regex.test(t), 15, 13);
    if (hit) {
      const valCol = findProfileValueColumn(ws, hit.row, hit.col);
      writeIfNotFormula(ws, hit.row, valCol, value);
    }
  }

  // 4. Student rows: "Data bulan lalu", "Keluar", "Jumlah Akhir"
  const prevRowHit = findCellContaining(ws, (t) => t.includes('data bulan lalu'), 28, 8);
  const akhirRowHit = findCellContaining(ws, (t) => t.includes('jumlah akhir'), 30, 8);
  const anchorRow = akhirRowHit?.row ?? prevRowHit?.row;

  if (anchorRow) {
    // Locate class label row (Tk. I. A, Tk. II.A, ...) and L/P row directly above student data rows
    let gradeRow = -1;
    for (let r = Math.max(1, anchorRow - 8); r < anchorRow; r++) {
      let matches = 0;
      for (let c = 2; c <= Math.min(55, ws.columnCount || 55); c++) {
        const cell = ws.getCell(r, c);
        if (cell.isMerged && cell.master !== cell) continue;
        if (matchGradeKeyFromLabel(cellToPlainText(cell))) matches++;
      }
      if (matches >= 4) {
        gradeRow = r;
        break;
      }
    }

    if (gradeRow !== -1) {
      const lpRow = gradeRow + 1;
      const gradeCols = new Map<'k1' | 'k2' | 'k3' | 'k4' | 'k5' | 'k6', { lCol: number; pCol: number }>();

      for (let c = 2; c <= Math.min(52, ws.columnCount || 52); c++) {
        const cell = ws.getCell(gradeRow, c);
        if (cell.isMerged && cell.master !== cell) continue;
        const txt = cellToPlainText(cell);
        const key = matchGradeKeyFromLabel(txt);
        if (!key || gradeCols.has(key)) continue;
        const endCol = findMergeRightBound(ws, gradeRow, c);
        const { lCol, pCol } = findLpColumnsInSpan(ws, lpRow, c, endCol);
        gradeCols.set(key, { lCol, pCol });
      }

      if (prevRowHit && ctx.siswaPrev) {
        gradeCols.forEach(({ lCol, pCol }, key) => {
          writeIfNotFormula(ws, prevRowHit.row, lCol, ctx.siswaPrev!.kelasJenisKelamin[key].l);
          writeIfNotFormula(ws, prevRowHit.row, pCol, ctx.siswaPrev!.kelasJenisKelamin[key].p);
        });
      }

      if (akhirRowHit && ctx.siswaNow) {
        gradeCols.forEach(({ lCol, pCol }, key) => {
          writeIfNotFormula(ws, akhirRowHit.row, lCol, ctx.siswaNow!.kelasJenisKelamin[key].l);
          writeIfNotFormula(ws, akhirRowHit.row, pCol, ctx.siswaNow!.kelasJenisKelamin[key].p);
        });
      }
    }
  }

  // 5. Keluar aggregate (only if non-formula)
  if (ctx.siswaNow) {
    const keluarHit = findCellContaining(ws, (t) => t === 'keluar', 26, 8);
    const keluarL =
      ctx.siswaNow.keluar.mutasi.l +
      ctx.siswaNow.keluar.putusSekolah.l +
      ctx.siswaNow.keluar.wafat.l +
      ctx.siswaNow.keluar.dikeluarkan.l;
    const keluarP =
      ctx.siswaNow.keluar.mutasi.p +
      ctx.siswaNow.keluar.putusSekolah.p +
      ctx.siswaNow.keluar.wafat.p +
      ctx.siswaNow.keluar.dikeluarkan.p;
    if (keluarHit && (keluarL > 0 || keluarP > 0)) {
      const jumlahHit = findCellContaining(
        ws,
        (t) => t === 'jumlah',
        keluarHit.row - 1,
        55
      );
      if (jumlahHit && jumlahHit.col >= 35) {
        writeIfNotFormula(ws, keluarHit.row, jumlahHit.col, keluarL);
        writeIfNotFormula(ws, keluarHit.row, jumlahHit.col + 1, keluarP);
      }
    }
  }

  // 6. Siswa Menurut Umur
  if (ctx.siswaNow) {
    const umurHit = findCellContaining(ws, (t) => t.includes('siswa menurut umur'), 30, 8);
    if (umurHit) {
      const r = umurHit.row;
      const valueRow = r + 1;
      const buckets: Array<[RegExp, keyof Daftar1SiswaItem['usia']]> = [
        [/(<=|≤)\s*7/, 'kurang7'],
        [/^8\s*th/, 'u8'],
        [/^9\s*th/, 'u9'],
        [/^10\s*th/, 'u10'],
        [/^11\s*th/, 'u11'],
        [/(>=|≥)\s*12/, 'lebih12'],
      ];
      for (let c = 2; c <= Math.min(40, ws.columnCount || 40); c++) {
        const cell = ws.getCell(r, c);
        if (cell.isMerged && cell.master !== cell) continue;
        const txt = normalizeLabel(cellToPlainText(cell));
        const match = buckets.find(([re]) => re.test(txt));
        if (!match) continue;
        const key = match[1];
        const endCol = findMergeRightBound(ws, r, c);
        if (endCol > c) {
          const mid = Math.floor((c + endCol + 1) / 2);
          writeIfNotFormula(ws, valueRow, c, ctx.siswaNow.usia[key].l);
          writeIfNotFormula(ws, valueRow, Math.min(endCol, mid), ctx.siswaNow.usia[key].p);
        } else {
          writeIfNotFormula(ws, valueRow, c, ctx.siswaNow.usia[key].l + ctx.siswaNow.usia[key].p);
        }
      }
    }

    // 7. Putus Sekolah
    const putusHit = findCellContaining(ws, (t) => t.includes('putus sekolah'), 32, 8);
    if (putusHit) {
      const valCol = putusHit.col + 1;
      const endCol = findMergeRightBound(ws, putusHit.row, valCol);
      writeIfNotFormula(ws, putusHit.row, valCol, ctx.siswaNow.keluar.putusSekolah.l);
      const nextCol = endCol + 1;
      if (nextCol <= 20) {
        writeIfNotFormula(ws, putusHit.row, nextCol, ctx.siswaNow.keluar.putusSekolah.p);
      }
    }
  }

  // 8. JUMLAH GURU DAN STAF (preserve formulas if template already links to Hal 2!)
  const guruStafHit = findCellContaining(ws, (t) => t.includes('jumlah guru dan staf'), 45, 100);
  if (guruStafHit) {
    const startCol = Math.max(1, guruStafHit.col - 1);
    const endCol = Math.min(100, guruStafHit.col + 15);
    for (let r = guruStafHit.row + 1; r <= Math.min(guruStafHit.row + 5, ws.rowCount); r++) {
      let rowLabel = '';
      let labelEndCol = startCol;
      for (let c = startCol; c <= Math.min(endCol, guruStafHit.col + 5); c++) {
        const cell = ws.getCell(r, c);
        if (cell.isMerged && cell.master !== cell) continue;
        const txt = normalizeLabel(cellToPlainText(cell)).toUpperCase();
        if (txt === 'L' || txt === 'P' || txt === 'TOTAL') {
          rowLabel = txt;
          labelEndCol = findMergeRightBound(ws, r, c);
          break;
        }
      }
      if (!rowLabel) continue;
      const valCol = labelEndCol + 1;
      if (rowLabel === 'L') writeIfNotFormula(ws, r, valCol, ctx.totalStaffL);
      if (rowLabel === 'P') writeIfNotFormula(ws, r, valCol, ctx.totalStaffP);
      if (rowLabel === 'TOTAL') writeIfNotFormula(ws, r, valCol, ctx.totalStaff);
    }
  }
}

interface Hal2PersonnelRow {
  nama: string;
  nip: string;
  lp: 'L' | 'P' | '';
  status: string;
  jabatan: string;
  golongan: string;
  pendidikan: string;
  agama: string;
  ttl: string;
  sertif: string;
  tmtCpns: string;
  tmtGol: string;
  keterangan: string;
}

function buildHal2Rows(
  canonicalSchool: string,
  profilSekolah: ProfilSekolahItem | null | undefined,
  guruFiltered: ProfilGuruItem[],
  matchingTendik: ProfilTendikItem[]
): Hal2PersonnelRow[] {
  const rows: Hal2PersonnelRow[] = [];

  if (profilSekolah?.namaKepalaSekolah?.trim()) {
    rows.push({
      nama: profilSekolah.namaKepalaSekolah,
      nip: profilSekolah.nipKepalaSekolah || '-',
      lp: inferGenderFromNip(profilSekolah.nipKepalaSekolah),
      status: inferKepsekStatus(profilSekolah),
      jabatan: 'Kepala Sekolah',
      golongan: profilSekolah.golonganJabatan || '-',
      pendidikan: '-',
      agama: '-',
      ttl: profilSekolah.kepsekTanggalLahir ? formatTanggalIndo(profilSekolah.kepsekTanggalLahir) : '-',
      sertif: '-',
      tmtCpns: profilSekolah.kepsekTmtCpns ? formatTanggalIndo(profilSekolah.kepsekTmtCpns) : '-',
      tmtGol: profilSekolah.kepsekTmtGolongan ? formatTanggalIndo(profilSekolah.kepsekTmtGolongan) : '-',
      keterangan: profilSekolah.statusKepalaSekolah || 'Depinitip',
    });
  }

  for (const g of guruFiltered) {
    rows.push({
      nama: g.nama,
      nip: g.nip || '-',
      lp: inferGenderFromNip(g.nip),
      status: g.status,
      jabatan: g.jenisPtk || 'Guru Kelas',
      golongan: g.golongan || '-',
      pendidikan: g.pendidikanTerakhir || '-',
      agama: g.agama || '-',
      ttl: g.tempatTanggalLahir || (g.tanggalLahir ? formatTanggalIndo(g.tanggalLahir) : '-'),
      sertif: g.tahunSertifikasi || '-',
      tmtCpns: g.tmtCpns ? formatTanggalIndo(g.tmtCpns) : '-',
      tmtGol: g.tmtGolonganTerakhir ? formatTanggalIndo(g.tmtGolonganTerakhir) : '-',
      keterangan: g.asalSekolah || canonicalSchool,
    });
  }

  for (const t of matchingTendik) {
    rows.push({
      nama: t.nama,
      nip: t.nip || '-',
      lp: inferGenderFromNip(t.nip),
      status: t.status,
      jabatan: t.jenisPtk || 'Tenaga Administrasi',
      golongan: t.golongan || '-',
      pendidikan: t.pendidikanTerakhir || '-',
      agama: t.agama || '-',
      ttl: t.tempatTanggalLahir || (t.tanggalLahir ? formatTanggalIndo(t.tanggalLahir) : '-'),
      sertif: '-',
      tmtCpns: t.tmtCpns ? formatTanggalIndo(t.tmtCpns) : '-',
      tmtGol: t.tmtGolonganTerakhir ? formatTanggalIndo(t.tmtGolonganTerakhir) : '-',
      keterangan: t.asalSekolah || canonicalSchool,
    });
  }

  return rows;
}

function fillHal2InPlace(
  ws: ExcelJS.Worksheet,
  canonicalSchool: string,
  bulan: string,
  tahun: string,
  npsnText: string,
  statusText: string,
  alamatText: string,
  profilSekolah: ProfilSekolahItem | null | undefined,
  personnelRows: Hal2PersonnelRow[]
) {
  // Update top identity lines if present
  const idTargets: Array<[RegExp, string]> = [
    [/nama sekolah|nama sd/, `: ${canonicalSchool}`],
    [/bulan\s*\/\s*tahun/, `: ${bulan} ${tahun}`],
    [/npsn/, `: ${npsnText || '-'} / ${statusText || '-'}`],
    [/gugus/, `: ${profilSekolah?.gugus || '-'}`],
    [/alamat/, `: ${alamatText || '-'}`],
  ];
  for (const [re, val] of idTargets) {
    const hit = findCellContaining(ws, (t) => re.test(t), 8, 16);
    if (hit) {
      const endCol = findMergeRightBound(ws, hit.row, hit.col);
      writeIfNotFormula(ws, hit.row, endCol + 1, val);
    }
  }

  // Locate personnel table header row containing both "nama" and "nip"
  let headerRow = -1;
  for (let r = 1; r <= Math.min(20, ws.rowCount); r++) {
    let hasNama = false;
    let hasNip = false;
    for (let c = 1; c <= Math.min(20, ws.columnCount || 20); c++) {
      const t = normalizeLabel(cellToPlainText(ws.getCell(r, c)));
      if (t.includes('nama')) hasNama = true;
      if (t === 'nip' || t.startsWith('nip')) hasNip = true;
    }
    if (hasNama && hasNip) {
      headerRow = r;
      break;
    }
  }

  if (headerRow === -1 || personnelRows.length === 0) return;

  const colMap: Partial<Record<'no' | keyof Hal2PersonnelRow, number>> = {};
  for (let c = 1; c <= Math.min(20, ws.columnCount || 20); c++) {
    const t = normalizeLabel(cellToPlainText(ws.getCell(headerRow, c)));
    if (!t) continue;
    if (t === 'no' || t === 'no.') colMap.no = c;
    else if (t.includes('nama')) colMap.nama = c;
    else if (t.includes('nip')) colMap.nip = c;
    else if (t === 'l/p' || t === 'jk' || t.includes('kelamin')) colMap.lp = c;
    else if (t.includes('status')) colMap.status = c;
    else if (t.includes('jabatan') || t.includes('ptk')) colMap.jabatan = c;
    else if (t.includes('pangkat') || (t.includes('gol') && !t.includes('tmt'))) colMap.golongan = c;
    else if (t.includes('pendidikan')) colMap.pendidikan = c;
    else if (t.includes('agama')) colMap.agama = c;
    else if (t.includes('lahir') || t === 'ttl') colMap.ttl = c;
    else if (t.includes('sertif')) colMap.sertif = c;
    else if (t.includes('tmt cpns')) colMap.tmtCpns = c;
    else if (t.includes('tmt gol')) colMap.tmtGol = c;
    else if (t.includes('ket')) colMap.keterangan = c;
  }

  // Find first writable non-banner row below headerRow
  let startRow = headerRow + 1;
  while (startRow <= ws.rowCount) {
    const firstText = normalizeLabel(cellToPlainText(ws.getCell(startRow, 1)));
    const secondText = normalizeLabel(cellToPlainText(ws.getCell(startRow, colMap.nama ?? 2)));
    const isBanner =
      ws.getCell(startRow, 1).isMerged &&
      findMergeRightBound(ws, startRow, 1) >= 6 &&
      firstText.length > 0;
    if (isBanner && !secondText) {
      startRow++;
      continue;
    }
    break;
  }

  const styleSourceRow = Math.min(startRow, ws.rowCount || startRow);
  const maxMappedCol = Math.max(...Object.values(colMap).filter((v): v is number => typeof v === 'number'), 14);

  personnelRows.forEach((person, idx) => {
    const targetRow = startRow + idx;
    // Clone row style from template data row so formatting stays seamless
    if (targetRow !== styleSourceRow) {
      for (let c = 1; c <= maxMappedCol; c++) {
        cloneCellStyle(ws.getCell(styleSourceRow, c), ws.getCell(targetRow, c));
      }
      const srcHeight = ws.getRow(styleSourceRow).height;
      if (srcHeight) ws.getRow(targetRow).height = srcHeight;
    }

    if (colMap.no) writeIfNotFormula(ws, targetRow, colMap.no, idx + 1);
    if (colMap.nama) writeIfNotFormula(ws, targetRow, colMap.nama, person.nama);
    if (colMap.nip) writeIfNotFormula(ws, targetRow, colMap.nip, person.nip);
    if (colMap.lp) writeIfNotFormula(ws, targetRow, colMap.lp, person.lp);
    if (colMap.status) writeIfNotFormula(ws, targetRow, colMap.status, person.status);
    if (colMap.jabatan) writeIfNotFormula(ws, targetRow, colMap.jabatan, person.jabatan);
    if (colMap.golongan) writeIfNotFormula(ws, targetRow, colMap.golongan, person.golongan);
    if (colMap.pendidikan) writeIfNotFormula(ws, targetRow, colMap.pendidikan, person.pendidikan);
    if (colMap.agama) writeIfNotFormula(ws, targetRow, colMap.agama, person.agama);
    if (colMap.ttl) writeIfNotFormula(ws, targetRow, colMap.ttl, person.ttl);
    if (colMap.sertif) writeIfNotFormula(ws, targetRow, colMap.sertif, person.sertif);
    if (colMap.tmtCpns) writeIfNotFormula(ws, targetRow, colMap.tmtCpns, person.tmtCpns);
    if (colMap.tmtGol) writeIfNotFormula(ws, targetRow, colMap.tmtGol, person.tmtGol);
    if (colMap.keterangan) writeIfNotFormula(ws, targetRow, colMap.keterangan, person.keterangan);
  });
}

function appendStandardHal2Sheet(
  wb: ExcelJS.Workbook,
  canonicalSchool: string,
  bulan: string,
  tahun: string,
  npsnText: string,
  statusText: string,
  alamatText: string,
  profilSekolah: ProfilSekolahItem | null | undefined,
  personnelRows: Hal2PersonnelRow[]
) {
  const ws = wb.addWorksheet('DAFTAR I Hal 2', {
    pageSetup: {
      paperSize: 5 as ExcelJS.PaperSize,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  const widths = [5, 28, 21, 6, 12, 20, 22, 15, 10, 24, 11, 13, 13, 20];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const thin: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FF000000' } };
  const border: Partial<ExcelJS.Borders> = { top: thin, left: thin, bottom: thin, right: thin };

  ws.mergeCells(1, 1, 1, 14);
  ws.getCell(1, 1).value = 'DAFTAR I — HALAMAN 2 (KEPALA SEKOLAH, GURU & TENDIK)';
  ws.getCell(1, 1).font = { name: 'Arial', size: 11, bold: true };
  ws.getCell(1, 1).alignment = { horizontal: 'center', vertical: 'middle' };

  ws.getCell(2, 1).value = 'Nama Sekolah';
  ws.getCell(2, 3).value = `: ${canonicalSchool} (${bulan} ${tahun})`;
  ws.getCell(3, 1).value = 'NPSN / Status';
  ws.getCell(3, 3).value = `: ${npsnText || '-'} / ${statusText || '-'}`;
  ws.getCell(4, 1).value = 'Alamat';
  ws.getCell(4, 3).value = `: ${alamatText || '-'}`;

  const headers = [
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
  headers.forEach((h, idx) => {
    const cell = ws.getCell(6, idx + 1);
    cell.value = h;
    cell.font = { name: 'Arial', size: 8, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.border = border;
  });

  personnelRows.forEach((p, idx) => {
    const r = 7 + idx;
    const vals = [
      idx + 1,
      p.nama,
      p.nip,
      p.lp,
      p.status,
      p.jabatan,
      p.golongan,
      p.pendidikan,
      p.agama,
      p.ttl,
      p.sertif,
      p.tmtCpns,
      p.tmtGol,
      p.keterangan,
    ];
    vals.forEach((v, ci) => {
      const cell = ws.getCell(r, ci + 1);
      cell.value = v;
      cell.font = { name: 'Arial', size: 8 };
      cell.alignment = {
        horizontal: ci === 0 || ci === 3 || ci === 4 || ci >= 10 ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = border;
    });
  });

  const sigRow = 9 + Math.max(personnelRows.length, 1);
  ws.getCell(sigRow, 10).value = `Selaawi, ${bulan} ${tahun}`;
  ws.getCell(sigRow + 1, 10).value = `Kepala ${canonicalSchool}`;
  ws.getCell(sigRow + 5, 10).value = profilSekolah?.namaKepalaSekolah || '( .................... )';
  ws.getCell(sigRow + 5, 10).font = { name: 'Arial', size: 8.5, bold: true };
  ws.getCell(sigRow + 6, 10).value = formatNipLabel(profilSekolah?.nipKepalaSekolah);
}

/**
 * Loads the admin-uploaded .xlsx template verbatim (preserving all styles,
 * borders, merges, fonts, colors, images, widths, heights, formulas, and print setup)
 * and fills matching school, student, and personnel data into it.
 */
export async function fillUploadedDaftar1Template(
  templateBuffer: ArrayBuffer | Uint8Array,
  params: Daftar1TemplateFillParams
): Promise<ExcelJS.Workbook> {
  const WorkbookCtor = getWorkbookCtor();
  const wb = new WorkbookCtor();
  await wb.xlsx.load(toExcelArrayBuffer(templateBuffer));

  if (wb.worksheets.length === 0) {
    throw new Error('Template Excel yang diupload tidak memiliki sheet.');
  }

  const canonicalSchool = canonicalizeSchoolName(params.schoolName);
  const { bulan, tahun, profilSekolah } = params;
  const prevPeriod = getPreviousBulanTahun(bulan, tahun);

  const siswaNow =
    pickSchoolRecordForPeriod(params.daftar1SiswaList, canonicalSchool, bulan, tahun) ??
    pickLatestSchoolRecord(params.daftar1SiswaList, canonicalSchool);
  const siswaPrev = pickSchoolRecordForPeriod(
    params.daftar1SiswaList,
    canonicalSchool,
    prevPeriod.bulan,
    prevPeriod.tahun
  );

  const guruRekap =
    pickSchoolRecordForPeriod(params.daftar1GuruList, canonicalSchool, bulan, tahun) ??
    pickLatestSchoolRecord(params.daftar1GuruList, canonicalSchool);
  const tendikRekap =
    pickSchoolRecordForPeriod(params.daftar1TendikList, canonicalSchool, bulan, tahun) ??
    pickLatestSchoolRecord(params.daftar1TendikList, canonicalSchool);

  const matchingGuru = sortPersonnel(
    params.profilGuruList.filter((g) => matchesScopedSchool(g.asalSekolah, canonicalSchool))
  );
  const matchingTendik = sortPersonnel(
    params.profilTendikList.filter((t) => matchesScopedSchool(t.asalSekolah, canonicalSchool))
  );

  const kepsekName = (profilSekolah?.namaKepalaSekolah ?? '').trim();
  const kepsekNipDigits = (profilSekolah?.nipKepalaSekolah ?? '').replace(/\D/g, '');
  const guruFiltered = matchingGuru.filter((g) => {
    if (!kepsekName && !kepsekNipDigits) return true;
    const gNipDigits = (g.nip ?? '').replace(/\D/g, '');
    if (kepsekNipDigits && gNipDigits && kepsekNipDigits === gNipDigits) return false;
    if (kepsekName && g.nama.trim().toLowerCase() === kepsekName.toLowerCase()) return false;
    return true;
  });

  const personnelRows = buildHal2Rows(canonicalSchool, profilSekolah, guruFiltered, matchingTendik);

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

  const totalStaffL =
    personnelRows.length > 0
      ? personnelRows.filter((r) => r.lp === 'L').length
      : fallbackGuruL + fallbackTendikL;
  const totalStaffP =
    personnelRows.length > 0
      ? personnelRows.filter((r) => r.lp === 'P').length
      : fallbackGuruP + fallbackTendikP;
  const totalStaff =
    personnelRows.length > 0 ? personnelRows.length : fallbackGuruL + fallbackGuruP + fallbackTendikL + fallbackTendikP;

  const statusText =
    profilSekolah?.status ??
    (siswaNow?.statusSekolah === 'S' ? 'Swasta' : siswaNow?.statusSekolah === 'N' ? 'Negeri' : '');
  const npsnText = profilSekolah?.npsn || siswaNow?.npsn || '';
  const thPendirianText = siswaNow?.thPendirian || '';
  const alamatText = profilSekolah?.alamat || '';
  const desaText = cleanDesaFromAlamat(alamatText);

  const ws1 =
    wb.worksheets.find((ws) => normalizeLabel(ws.name).includes('hal 1')) ??
    wb.worksheets[0];
  const ws2 =
    wb.worksheets.find((ws) => ws !== ws1 && normalizeLabel(ws.name).includes('hal 2')) ??
    wb.worksheets[1] ??
    null;

  fillHal1InPlace(ws1, {
    canonicalSchool,
    bulan,
    tahun,
    statusText,
    npsnText,
    thPendirianText,
    alamatText,
    desaText,
    siswaNow,
    siswaPrev,
    totalStaffL,
    totalStaffP,
    totalStaff,
  });

  if (ws2) {
    fillHal2InPlace(
      ws2,
      canonicalSchool,
      bulan,
      tahun,
      npsnText,
      statusText,
      alamatText,
      profilSekolah,
      personnelRows
    );
  } else {
    appendStandardHal2Sheet(
      wb,
      canonicalSchool,
      bulan,
      tahun,
      npsnText,
      statusText,
      alamatText,
      profilSekolah,
      personnelRows
    );
  }

  return wb;
}
