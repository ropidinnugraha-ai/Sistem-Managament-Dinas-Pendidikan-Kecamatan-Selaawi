import type {
  AsnNonAsnCount,
  BupOption,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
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
import {
  cellNum,
  cellStr,
  clampStr,
  detectDaftar1PeriodFromRows,
  detectSchoolStatus,
  findColumnIndex,
  findHeaderRowIndex,
  isCellBlank,
  isSummaryOrEmptyName,
  normalizeBulanLabel,
  normalizeHeader,
  normalizeKepegawaianStatusValue,
  parseExcelDateToIso,
  readAsnNonAsn,
  readGender,
} from './excelImportParsers';
import { canonicalizeSchoolName, normalizeSchoolKey } from './masterKoranSekolah';

export function parseProfilSekolahRows(rows: unknown[][]): {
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

export function parseProfilGuruRows(rows: unknown[][]): {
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

export function parseProfilTendikRows(rows: unknown[][]): {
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

export function parseDaftar1SiswaRows(rows: unknown[][]): Omit<Daftar1SiswaItem, 'id'>[] {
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

export function parseDaftar1GuruRows(rows: unknown[][]): Omit<Daftar1GuruItem, 'id'>[] {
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

export function parseDaftar1TendikRows(rows: unknown[][]): Omit<Daftar1Item, 'id'>[] {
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
