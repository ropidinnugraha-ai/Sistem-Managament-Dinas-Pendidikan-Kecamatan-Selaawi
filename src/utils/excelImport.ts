import * as XLSX from 'xlsx';
import type {
  AsnNonAsnCount,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SchoolStatus,
  Daftar1SiswaItem,
  GenderCount,
  KepegawaianStatus,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  DAFTAR1_SCHOOL_PRESETS,
} from './daftar1Template';

export type ExcelImportTarget =
  | 'daftar1-siswa'
  | 'daftar1-guru'
  | 'daftar1-tendik'
  | 'profil-sekolah'
  | 'profil-guru'
  | 'profil-tendik';

export type ExcelImportMode = 'merge' | 'replace';

export type ExcelImportResult =
  | { target: 'daftar1-siswa'; rows: Omit<Daftar1SiswaItem, 'id'>[]; sheetName: string }
  | { target: 'daftar1-guru'; rows: Omit<Daftar1GuruItem, 'id'>[]; sheetName: string }
  | { target: 'daftar1-tendik'; rows: Omit<Daftar1Item, 'id'>[]; sheetName: string }
  | { target: 'profil-sekolah'; rows: Omit<ProfilSekolahItem, 'id'>[]; sheetName: string }
  | { target: 'profil-guru'; rows: Omit<ProfilGuruItem, 'id'>[]; sheetName: string }
  | { target: 'profil-tendik'; rows: Omit<ProfilTendikItem, 'id'>[]; sheetName: string };

function cellStr(row: unknown[], index: number): string {
  if (index < 0 || index >= row.length) return '';
  const val = row[index];
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (str === '#REF!' || str === '#N/A' || str === '#VALUE!') return '';
  return str;
}

function cellNum(row: unknown[], index: number): number {
  const raw = cellStr(row, index);
  if (!raw) return 0;
  const cleaned = raw.replace(/[^\d-]/g, '');
  if (!cleaned) return 0;
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9/ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isSummaryOrEmptyName(name: string): boolean {
  const cleaned = name.replace(/\s+/g, '').toUpperCase();
  if (!cleaned) return true;
  if (cleaned === 'JUMLAH' || cleaned === 'TOTAL' || cleaned === 'NAMASEKOLAH') return true;
  if (cleaned === 'NAMA' || cleaned === 'NAMAGURU' || cleaned === 'NAMATENDIK') return true;
  if (cleaned.startsWith('#REF')) return true;
  return false;
}

function detectSchoolStatus(
  statusCellN: string,
  statusCellS: string,
  fallbackStatus: Daftar1SchoolStatus = 'N'
): Daftar1SchoolStatus {
  const n = statusCellN.toLowerCase();
  const s = statusCellS.toLowerCase();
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

function findHeaderRowIndex(rows: unknown[][], keywords: string[]): number {
  const limit = Math.min(rows.length, 20);
  for (let i = 0; i < limit; i++) {
    const joined = rows[i].map(normalizeHeader).join(' | ');
    if (keywords.some((kw) => joined.includes(kw))) {
      return i;
    }
  }
  return -1;
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const idx = headers.findIndex((h) => h === alias);
    if (idx !== -1) return idx;
  }
  for (const alias of aliases) {
    const idx = headers.findIndex((h) => h.includes(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseProfilSekolahRows(rows: unknown[][]): Omit<ProfilSekolahItem, 'id'>[] {
  const headerIdx = findHeaderRowIndex(rows, ['nama sekolah', 'sekolah', 'npsn']);
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxNama = findColumnIndex(headers, ['nama sekolah', 'sekolah', 'satuan pendidikan']);
  const idxNpsn = findColumnIndex(headers, ['npsn']);
  const idxStatus = findColumnIndex(headers, ['status sekolah', 'status']);
  const idxKepsek = findColumnIndex(headers, ['nama kepala sekolah', 'kepala sekolah', 'kepsek']);
  const idxNipKepsek = findColumnIndex(headers, [
    'nip kepala sekolah',
    'nip kepsek',
    'nip',
  ]);
  const idxStatusKepsek = findColumnIndex(headers, [
    'status kepala sekolah',
    'status kepsek',
    'kepsek status',
  ]);
  const idxGolJabatan = findColumnIndex(headers, [
    'golongan jabatan',
    'golongan/jabatan',
    'golongan',
    'pangkat golongan',
    'jabatan',
  ]);
  const idxGugus = findColumnIndex(headers, ['gugus']);
  const idxNamaPengawas = findColumnIndex(headers, [
    'nama pengawas',
    'pengawas',
    'pengawas sekolah',
  ]);
  const idxNipPengawas = findColumnIndex(headers, [
    'nip pengawas',
    'nip pengawas pembina',
  ]);
  const idxAlamat = findColumnIndex(headers, ['alamat', 'lokasi']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colNpsn = idxNpsn >= 0 ? idxNpsn : 2;
  const colStatus = idxStatus >= 0 ? idxStatus : 3;
  const colKepsek = idxKepsek >= 0 ? idxKepsek : 4;
  const colNipKepsek = idxNipKepsek >= 0 ? idxNipKepsek : 5;
  const colStatusKepsek = idxStatusKepsek >= 0 ? idxStatusKepsek : -1;
  const colGolJabatan = idxGolJabatan >= 0 ? idxGolJabatan : -1;
  const colGugus = idxGugus >= 0 ? idxGugus : -1;
  const colNamaPengawas = idxNamaPengawas >= 0 ? idxNamaPengawas : -1;
  const colNipPengawas = idxNipPengawas >= 0 ? idxNipPengawas : -1;
  const colAlamat = idxAlamat >= 0 ? idxAlamat : 6;

  const result: Omit<ProfilSekolahItem, 'id'>[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const namaSekolah = cellStr(row, colNama);
    if (isSummaryOrEmptyName(namaSekolah)) continue;

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
    );
    const rawStatus = cellStr(row, colStatus).toLowerCase();
    const status: 'Negeri' | 'Swasta' =
      rawStatus === 'swasta' || rawStatus === 's'
        ? 'Swasta'
        : rawStatus === 'negeri' || rawStatus === 'n'
          ? 'Negeri'
          : preset?.statusSekolah === 'S'
            ? 'Swasta'
            : 'Negeri';

    result.push({
      namaSekolah,
      npsn: cellStr(row, colNpsn) || preset?.npsn || '',
      status,
      namaKepalaSekolah: cellStr(row, colKepsek),
      nipKepalaSekolah: cellStr(row, colNipKepsek),
      statusKepalaSekolah: colStatusKepsek >= 0 ? cellStr(row, colStatusKepsek) : '',
      golonganJabatan: colGolJabatan >= 0 ? cellStr(row, colGolJabatan) : '',
      gugus: colGugus >= 0 ? cellStr(row, colGugus) : '',
      namaPengawas: colNamaPengawas >= 0 ? cellStr(row, colNamaPengawas) : '',
      nipPengawas: colNipPengawas >= 0 ? cellStr(row, colNipPengawas) : '',
      alamat: cellStr(row, colAlamat),
    });
  }

  return result;
}

function normalizeKepegawaianStatusValue(raw: string): KepegawaianStatus {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('non') || lower === 'honorer' || lower === 'gtt' || lower === 'ptt') {
    return 'Non ASN';
  }
  return 'ASN';
}

function parseProfilGuruRows(rows: unknown[][]): Omit<ProfilGuruItem, 'id'>[] {
  const headerIdx = findHeaderRowIndex(rows, ['nama', 'nip', 'jenis ptk', 'sertifikasi']);
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxNama = findColumnIndex(headers, ['nama guru', 'nama lengkap', 'nama']);
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxAsalSekolah = findColumnIndex(headers, [
    'asal sekolah',
    'unit kerja',
    'nama sekolah',
    'sekolah',
  ]);
  const idxTtl = findColumnIndex(headers, ['tempat tanggal lahir', 'ttl', 'tanggal lahir']);
  const idxStatus = findColumnIndex(headers, ['status kepegawaian', 'status']);
  const idxAgama = findColumnIndex(headers, ['agama']);
  const idxJenisPtk = findColumnIndex(headers, ['jenis ptk', 'ptk', 'jabatan']);
  const idxPendidikan = findColumnIndex(headers, ['pendidikan terakhir', 'pendidikan']);
  const idxSertifikasi = findColumnIndex(headers, ['tahun sertifikasi', 'sertifikasi']);

  const idxGolongan = findColumnIndex(headers, ['golongan', 'pangkat', 'pangkat golongan', 'gol']);
  const idxTmtCpns = findColumnIndex(headers, ['tmt cpns', 'cpns']);
  const idxTmtGol = findColumnIndex(headers, ['tmt golongan', 'tmt pangkat', 'tmt kepangkatan']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colNip = idxNip >= 0 ? idxNip : 2;
  const colTtl = idxTtl >= 0 ? idxTtl : 3;
  const colStatus = idxStatus >= 0 ? idxStatus : 4;
  const colAgama = idxAgama >= 0 ? idxAgama : 5;
  const colJenis = idxJenisPtk >= 0 ? idxJenisPtk : 6;
  const colPend = idxPendidikan >= 0 ? idxPendidikan : 7;
  const colSert = idxSertifikasi >= 0 ? idxSertifikasi : 8;

  const result: Omit<ProfilGuruItem, 'id'>[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nama = cellStr(row, colNama);
    if (isSummaryOrEmptyName(nama)) continue;

    const rawTmtCpns = idxTmtCpns >= 0 ? cellStr(row, idxTmtCpns) : '';
    const rawTmtGol = idxTmtGol >= 0 ? cellStr(row, idxTmtGol) : '';

    result.push({
      nama,
      nip: cellStr(row, colNip),
      asalSekolah: idxAsalSekolah >= 0 ? cellStr(row, idxAsalSekolah) || undefined : undefined,
      tempatTanggalLahir: cellStr(row, colTtl),
      status: normalizeKepegawaianStatusValue(cellStr(row, colStatus)),
      agama: cellStr(row, colAgama) || 'Islam',
      jenisPtk: cellStr(row, colJenis) || 'Guru Kelas',
      pendidikanTerakhir: cellStr(row, colPend) || 'D4 / S1',
      tahunSertifikasi: cellStr(row, colSert),
      golongan: idxGolongan >= 0 ? cellStr(row, idxGolongan) || undefined : undefined,
      tmtCpns: /^\d{4}-\d{2}-\d{2}$/.test(rawTmtCpns) ? rawTmtCpns : undefined,
      tmtGolonganTerakhir: /^\d{4}-\d{2}-\d{2}$/.test(rawTmtGol) ? rawTmtGol : undefined,
    });
  }

  return result;
}

function parseProfilTendikRows(rows: unknown[][]): Omit<ProfilTendikItem, 'id'>[] {
  const headerIdx = findHeaderRowIndex(rows, ['nama', 'nip', 'jenis ptk', 'pendidikan']);
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxNama = findColumnIndex(headers, ['nama tendik', 'nama lengkap', 'nama']);
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxAsalSekolah = findColumnIndex(headers, [
    'asal sekolah',
    'unit kerja',
    'nama sekolah',
    'sekolah',
  ]);
  const idxTtl = findColumnIndex(headers, ['tempat tanggal lahir', 'ttl', 'tanggal lahir']);
  const idxStatus = findColumnIndex(headers, ['status kepegawaian', 'status']);
  const idxAgama = findColumnIndex(headers, ['agama']);
  const idxJenisPtk = findColumnIndex(headers, ['jenis ptk', 'ptk', 'jabatan']);
  const idxPendidikan = findColumnIndex(headers, ['pendidikan terakhir', 'pendidikan']);
  const idxGolongan = findColumnIndex(headers, ['golongan', 'pangkat', 'pangkat golongan', 'gol']);
  const idxTmtCpns = findColumnIndex(headers, ['tmt cpns', 'cpns']);
  const idxTmtGol = findColumnIndex(headers, ['tmt golongan', 'tmt pangkat', 'tmt kepangkatan']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colNip = idxNip >= 0 ? idxNip : 2;
  const colTtl = idxTtl >= 0 ? idxTtl : 3;
  const colStatus = idxStatus >= 0 ? idxStatus : 4;
  const colAgama = idxAgama >= 0 ? idxAgama : 5;
  const colJenis = idxJenisPtk >= 0 ? idxJenisPtk : 6;
  const colPend = idxPendidikan >= 0 ? idxPendidikan : 7;

  const result: Omit<ProfilTendikItem, 'id'>[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nama = cellStr(row, colNama);
    if (isSummaryOrEmptyName(nama)) continue;

    const rawTmtCpns = idxTmtCpns >= 0 ? cellStr(row, idxTmtCpns) : '';
    const rawTmtGol = idxTmtGol >= 0 ? cellStr(row, idxTmtGol) : '';

    result.push({
      nama,
      nip: cellStr(row, colNip),
      asalSekolah: idxAsalSekolah >= 0 ? cellStr(row, idxAsalSekolah) || undefined : undefined,
      tempatTanggalLahir: cellStr(row, colTtl),
      status: normalizeKepegawaianStatusValue(cellStr(row, colStatus) || 'Non ASN'),
      agama: cellStr(row, colAgama) || 'Islam',
      jenisPtk: cellStr(row, colJenis) || 'Tenaga Administrasi',
      pendidikanTerakhir: cellStr(row, colPend) || 'SMA / Sederajat',
      golongan: idxGolongan >= 0 ? cellStr(row, idxGolongan) || undefined : undefined,
      tmtCpns: /^\d{4}-\d{2}-\d{2}$/.test(rawTmtCpns) ? rawTmtCpns : undefined,
      tmtGolonganTerakhir: /^\d{4}-\d{2}-\d{2}$/.test(rawTmtGol) ? rawTmtGol : undefined,
    });
  }

  return result;
}

function parseDaftar1SiswaRows(rows: unknown[][]): Omit<Daftar1SiswaItem, 'id'>[] {
  const flatHeaderIdx = findHeaderRowIndex(rows, ['kelas 1 l', 'rombel 1', 'no izin operasional']);
  const officialHeaderIdx = findHeaderRowIndex(rows, ['nama sekolah']);

  const result: Omit<Daftar1SiswaItem, 'id'>[] = [];

  if (flatHeaderIdx >= 0 && rows[flatHeaderIdx].map(normalizeHeader).includes('kelas 1 l')) {
    const headers = rows[flatHeaderIdx].map(normalizeHeader);
    const getByHeader = (row: unknown[], name: string) => {
      const idx = headers.indexOf(name);
      return idx >= 0 ? cellNum(row, idx) : 0;
    };
    const getStrByHeader = (row: unknown[], names: string[]) => {
      const idx = findColumnIndex(headers, names);
      return idx >= 0 ? cellStr(row, idx) : '';
    };

    for (let r = flatHeaderIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const namaSekolah = getStrByHeader(row, ['nama sekolah', 'sekolah']);
      if (isSummaryOrEmptyName(namaSekolah)) continue;
      const preset = DAFTAR1_SCHOOL_PRESETS.find(
        (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
      );
      const statusRaw = getStrByHeader(row, ['status n/s', 'status']);
      const statusSekolah = detectSchoolStatus(statusRaw, statusRaw, preset?.statusSekolah ?? 'N');
      const npsn = getStrByHeader(row, ['npsn']) || preset?.npsn || '';
      const noIzin = getStrByHeader(row, ['no izin operasional', 'izin operasional']);
      const thPendirian = getStrByHeader(row, ['th pendirian', 'tahun pendirian']) || preset?.thPendirian || '';
      const item = createEmptyDaftar1SiswaPayload(namaSekolah, statusSekolah, npsn, noIzin, thPendirian);

      item.kelasJenisKelamin = {
        k1: { l: getByHeader(row, 'kelas 1 l'), p: getByHeader(row, 'kelas 1 p') },
        k2: { l: getByHeader(row, 'kelas 2 l'), p: getByHeader(row, 'kelas 2 p') },
        k3: { l: getByHeader(row, 'kelas 3 l'), p: getByHeader(row, 'kelas 3 p') },
        k4: { l: getByHeader(row, 'kelas 4 l'), p: getByHeader(row, 'kelas 4 p') },
        k5: { l: getByHeader(row, 'kelas 5 l'), p: getByHeader(row, 'kelas 5 p') },
        k6: { l: getByHeader(row, 'kelas 6 l'), p: getByHeader(row, 'kelas 6 p') },
      };
      item.usia = {
        kurang7: { l: getByHeader(row, 'usia <7 l'), p: getByHeader(row, 'usia <7 p') },
        u8: { l: getByHeader(row, 'usia 8 l'), p: getByHeader(row, 'usia 8 p') },
        u9: { l: getByHeader(row, 'usia 9 l'), p: getByHeader(row, 'usia 9 p') },
        u10: { l: getByHeader(row, 'usia 10 l'), p: getByHeader(row, 'usia 10 p') },
        u11: { l: getByHeader(row, 'usia 11 l'), p: getByHeader(row, 'usia 11 p') },
        lebih12: { l: getByHeader(row, 'usia >12 l'), p: getByHeader(row, 'usia >12 p') },
      };
      item.agama = {
        islam: { l: getByHeader(row, 'islam l'), p: getByHeader(row, 'islam p') },
        kristen: { l: getByHeader(row, 'kristen l'), p: getByHeader(row, 'kristen p') },
        katolik: { l: getByHeader(row, 'katolik l'), p: getByHeader(row, 'katolik p') },
        hindu: { l: getByHeader(row, 'hindu l'), p: getByHeader(row, 'hindu p') },
        budha: { l: getByHeader(row, 'budha l'), p: getByHeader(row, 'budha p') },
        konghucu: { l: getByHeader(row, 'konghucu l'), p: getByHeader(row, 'konghucu p') },
        lainnya: { l: getByHeader(row, 'agama lainnya l'), p: getByHeader(row, 'agama lainnya p') },
      };
      item.lulusanThSebelumnya = { l: getByHeader(row, 'lulusan l'), p: getByHeader(row, 'lulusan p') };
      item.melanjutkan = { l: getByHeader(row, 'melanjutkan l'), p: getByHeader(row, 'melanjutkan p') };
      item.keluar = {
        mutasi: { l: getByHeader(row, 'mutasi l'), p: getByHeader(row, 'mutasi p') },
        putusSekolah: { l: getByHeader(row, 'putus sekolah l'), p: getByHeader(row, 'putus sekolah p') },
        wafat: { l: getByHeader(row, 'wafat l'), p: getByHeader(row, 'wafat p') },
        dikeluarkan: { l: getByHeader(row, 'dikeluarkan l'), p: getByHeader(row, 'dikeluarkan p') },
      };
      item.abk = {
        kurang7: { l: getByHeader(row, 'abk <7 l'), p: getByHeader(row, 'abk <7 p') },
        u7_12: { l: getByHeader(row, 'abk 7-12 l'), p: getByHeader(row, 'abk 7-12 p') },
        lebih12: { l: getByHeader(row, 'abk >12 l'), p: getByHeader(row, 'abk >12 p') },
      };
      item.rombel = {
        r1: getByHeader(row, 'rombel 1'),
        r2: getByHeader(row, 'rombel 2'),
        r3: getByHeader(row, 'rombel 3'),
        r4: getByHeader(row, 'rombel 4'),
        r5: getByHeader(row, 'rombel 5'),
        r6: getByHeader(row, 'rombel 6'),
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
    const namaSekolah = cellStr(row, 1);
    if (isSummaryOrEmptyName(namaSekolah)) continue;
    if (/^\s*(N|L|S|1)\s*$/i.test(namaSekolah)) continue;

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
    );
    const statusSekolah = detectSchoolStatus(
      cellStr(row, 2),
      cellStr(row, 3),
      preset?.statusSekolah ?? 'N'
    );
    const npsn = cellStr(row, 4) || preset?.npsn || '';
    const noIzin = cellStr(row, 5);
    const thPendirian = cellStr(row, 6) || preset?.thPendirian || '';
    const item = createEmptyDaftar1SiswaPayload(namaSekolah, statusSekolah, npsn, noIzin, thPendirian);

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
      item.rombel = {
        r1: cellNum(row, 74),
        r2: cellNum(row, 75),
        r3: cellNum(row, 76),
        r4: cellNum(row, 77),
        r5: cellNum(row, 78),
        r6: cellNum(row, 79),
      };
    }

    result.push(item);
  }
  return result;
}

function parseDaftar1GuruRows(rows: unknown[][]): Omit<Daftar1GuruItem, 'id'>[] {
  const flatHeaderIdx = findHeaderRowIndex(rows, ['paruh waktu l', 'gol iv l', 'guru kelas asn l']);
  const officialHeaderIdx = findHeaderRowIndex(rows, ['nama sekolah']);
  const result: Omit<Daftar1GuruItem, 'id'>[] = [];

  if (flatHeaderIdx >= 0 && rows[flatHeaderIdx].map(normalizeHeader).includes('paruh waktu l')) {
    const headers = rows[flatHeaderIdx].map(normalizeHeader);
    const getByHeader = (row: unknown[], name: string) => {
      const idx = headers.indexOf(name);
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
      const namaSekolah = getStrByHeader(row, ['nama sekolah', 'sekolah']);
      if (isSummaryOrEmptyName(namaSekolah)) continue;
      const preset = DAFTAR1_SCHOOL_PRESETS.find(
        (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
      );
      const statusRaw = getStrByHeader(row, ['status n/s', 'status']);
      const statusSekolah = detectSchoolStatus(statusRaw, statusRaw, preset?.statusSekolah ?? 'N');
      const npsn = getStrByHeader(row, ['npsn']) || preset?.npsn || '';
      const item = createEmptyDaftar1GuruPayload(namaSekolah, statusSekolah, npsn);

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
        gttHonorer: { l: getByHeader(row, 'gtt honorer l'), p: getByHeader(row, 'gtt honorer p') },
      };
      item.agama = {
        islam: { l: getByHeader(row, 'islam l'), p: getByHeader(row, 'islam p') },
        kristen: { l: getByHeader(row, 'kristen l'), p: getByHeader(row, 'kristen p') },
        katolik: { l: getByHeader(row, 'katolik l'), p: getByHeader(row, 'katolik p') },
        hindu: { l: getByHeader(row, 'hindu l'), p: getByHeader(row, 'hindu p') },
        budha: { l: getByHeader(row, 'budha l'), p: getByHeader(row, 'budha p') },
        konghucu: { l: getByHeader(row, 'konghucu l'), p: getByHeader(row, 'konghucu p') },
        lainnya: { l: getByHeader(row, 'agama lainnya l'), p: getByHeader(row, 'agama lainnya p') },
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
    const namaSekolah = cellStr(row, 1);
    if (isSummaryOrEmptyName(namaSekolah)) continue;
    if (/^\s*(N|L|S|1)\s*$/i.test(namaSekolah)) continue;

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
    );
    const statusSekolah = detectSchoolStatus(
      cellStr(row, 2),
      cellStr(row, 3),
      preset?.statusSekolah ?? 'N'
    );
    const npsn = cellStr(row, 4) || preset?.npsn || '';
    const item = createEmptyDaftar1GuruPayload(namaSekolah, statusSekolah, npsn);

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
  const flatHeaderIdx = findHeaderRowIndex(rows, ['paruh waktu l', 'tenaga administrasi asn l']);
  const officialHeaderIdx = findHeaderRowIndex(rows, ['nama sekolah']);
  const result: Omit<Daftar1Item, 'id'>[] = [];

  if (flatHeaderIdx >= 0 && rows[flatHeaderIdx].map(normalizeHeader).includes('tenaga administrasi asn l')) {
    const headers = rows[flatHeaderIdx].map(normalizeHeader);
    const getByHeader = (row: unknown[], name: string) => {
      const idx = headers.indexOf(name);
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
      const namaSekolah = getStrByHeader(row, ['nama sekolah', 'sekolah']);
      if (isSummaryOrEmptyName(namaSekolah)) continue;
      const preset = DAFTAR1_SCHOOL_PRESETS.find(
        (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
      );
      const statusRaw = getStrByHeader(row, ['status n/s', 'status']);
      const statusSekolah = detectSchoolStatus(statusRaw, statusRaw, preset?.statusSekolah ?? 'N');
      const npsn = getStrByHeader(row, ['npsn']) || preset?.npsn || '';
      const item = createEmptyDaftar1Payload(namaSekolah, statusSekolah, npsn);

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
        pttHonorer: { l: getByHeader(row, 'ptt honorer l'), p: getByHeader(row, 'ptt honorer p') },
      };
      item.agama = {
        islam: { l: getByHeader(row, 'islam l'), p: getByHeader(row, 'islam p') },
        kristen: { l: getByHeader(row, 'kristen l'), p: getByHeader(row, 'kristen p') },
        katolik: { l: getByHeader(row, 'katolik l'), p: getByHeader(row, 'katolik p') },
        hindu: { l: getByHeader(row, 'hindu l'), p: getByHeader(row, 'hindu p') },
        budha: { l: getByHeader(row, 'budha l'), p: getByHeader(row, 'budha p') },
        konghucu: { l: getByHeader(row, 'konghucu l'), p: getByHeader(row, 'konghucu p') },
        lainnya: { l: getByHeader(row, 'agama lainnya l'), p: getByHeader(row, 'agama lainnya p') },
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
    const namaSekolah = cellStr(row, 1);
    if (isSummaryOrEmptyName(namaSekolah)) continue;
    if (/^\s*(N|L|S|1)\s*$/i.test(namaSekolah)) continue;

    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => p.namaSekolah.toLowerCase() === namaSekolah.toLowerCase()
    );
    const statusSekolah = detectSchoolStatus(
      cellStr(row, 2),
      cellStr(row, 3),
      preset?.statusSekolah ?? 'N'
    );
    const npsn = cellStr(row, 4) || preset?.npsn || '';
    const item = createEmptyDaftar1Payload(namaSekolah, statusSekolah, npsn);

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

export async function parseExcelFileForTarget(
  file: File,
  target: ExcelImportTarget
): Promise<ExcelImportResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }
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
    case 'profil-sekolah': {
      const parsed = parseProfilSekolahRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Profil Sekolah yang valid pada file.');
      }
      return { target, rows: parsed, sheetName };
    }
    case 'profil-guru': {
      const parsed = parseProfilGuruRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Profil Guru yang valid pada file.');
      }
      return { target, rows: parsed, sheetName };
    }
    case 'profil-tendik': {
      const parsed = parseProfilTendikRows(rows);
      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan data Profil Tendik yang valid pada file.');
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
  }
}

export function downloadExcelTemplateForTarget(target: ExcelImportTarget): void {
  let sheetData: (string | number)[][] = [];
  let sheetTitle = 'Template';
  let filename = 'template-impor.xlsx';

  switch (target) {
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
          'SDN 1 SELAAWI',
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
          'SD LINZANI',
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
          'SDN 1 SELAAWI',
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
          'SDN 1 SELAAWI',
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
          'SDN 1 SELAAWI',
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
          'SDN 2 SELAAWI',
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
          1, 'SDN 1 SELAAWI', 'N', '20226702', '', '1927',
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
          1, 'SDN 1 SELAAWI', 'N', '20226702',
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
          1, 'SDN 1 SELAAWI', 'N', '20226702',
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
