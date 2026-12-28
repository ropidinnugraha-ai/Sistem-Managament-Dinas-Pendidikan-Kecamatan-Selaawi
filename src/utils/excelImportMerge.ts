import type {
  AgendaItem,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  MediaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SchoolItem,
  SuratItem,
} from '../types/finance';
import { collectUnifiedAsnRecords } from './asnCalculations';
import { sortDaftar1ItemsBySchool } from './daftar1Template';
import type {
  ExcelImportMode,
  KeuanganRincianImportPayload,
  MasaPensiunImportRow,
  RekapPembayaranKoranImportMeta,
  RekapPenerimaanSdImportMeta,
} from './excelImportTypes';
import {
  canonicalizeSchoolName,
  findMasterKoranNominal,
  normalizeSchoolKey,
  sortByCanonicalSchool,
  sortSchoolItems,
} from './masterKoranSekolah';
import {
  canonicalizeMediaName,
  doesTextMatchSchoolName,
  MONTH_KEYS,
  sortMediaItems,
  sortPembayaranKoranRows,
  sortPenerimaanSdRows,
  type RekapKoranState,
  type RekapPemasukanItem,
  type RekapPembayaranKoranRow,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
} from './rekapKoranStorage';
import { matchesScopedSchool } from './schoolMasterSync';

const makeImportId = (prefix: string, idx: number) =>
  `${prefix}-xlsx-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`;

const cleanNipDigits = (s: string) => s.replace(/\D/g, '');
const normImportText = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
const daftar1PeriodKey = (nama: string, bulan = '', tahun = '') =>
  `${normalizeSchoolKey(nama)}|${bulan.trim().toLowerCase()}|${tahun.trim()}`;

export function mergeAgendaImport(params: {
  existing: AgendaItem[];
  rows: Array<Omit<AgendaItem, 'id' | 'createdAt'>>;
  presentFields?: Array<Record<string, boolean>>;
  mode: ExcelImportMode;
  assignedSchool: string | null;
  nowIso?: string;
}): {
  emptyForScope: boolean;
  importedCount: number;
  nextList: AgendaItem[];
  added: number;
  updated: number;
  total: number;
} {
  const { existing, rows, presentFields, mode, assignedSchool } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;

  const rowsWithIdx = rows
    .map((r, idx) => ({ row: r, fields: presentFields?.[idx] ?? {} }))
    .filter(
      (entry) =>
        !assignedSchool ||
        !entry.row.schoolName?.trim() ||
        matchesScopedSchool(entry.row.schoolName, assignedSchool)
    )
    .map((entry) =>
      assignedSchool ? { ...entry, row: { ...entry.row, schoolName: assignedSchool.trim() } } : entry
    );

  if (assignedSchool && rowsWithIdx.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      nextList: existing,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  let nextList: AgendaItem[];

  if (effectiveMode === 'replace') {
    nextList = rowsWithIdx.map(({ row }, idx) => ({
      ...row,
      id: makeImportId('ag', idx),
      createdAt: nowIso,
    }));
    added = nextList.length;
  } else {
    const byKey = new Map<string, number>();
    nextList = [...existing];
    nextList.forEach((item, idx) => {
      byKey.set(`${item.tanggal}|${normImportText(item.judul)}`, idx);
    });
    rowsWithIdx.forEach(({ row, fields }, idx) => {
      const key = `${row.tanggal}|${normImportText(row.judul)}`;
      const existingIdx = byKey.get(key);
      if (existingIdx !== undefined) {
        const cur = nextList[existingIdx];
        nextList[existingIdx] = {
          ...cur,
          tanggal: row.tanggal,
          judul: row.judul,
          waktu: fields.waktu ? row.waktu : cur.waktu,
          kategori: fields.kategori ? row.kategori : cur.kategori,
          catatan: fields.catatan ? row.catatan : cur.catatan,
          selesai: fields.selesai ? row.selesai : cur.selesai,
          schoolName: fields.schoolName ? row.schoolName : cur.schoolName,
        };
        updated++;
      } else {
        byKey.set(key, nextList.length);
        nextList.unshift({
          ...row,
          id: makeImportId('ag', idx),
          createdAt: nowIso,
        });
        added++;
      }
    });
  }

  return {
    emptyForScope: false,
    importedCount: rowsWithIdx.length,
    nextList,
    added,
    updated,
    total: nextList.length,
  };
}

export function mergeSuratImport(params: {
  existing: SuratItem[];
  rows: Array<Omit<SuratItem, 'id'>>;
  presentFields?: Array<Record<string, boolean>>;
  mode: ExcelImportMode;
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  importedCount: number;
  nextList: SuratItem[];
  added: number;
  updated: number;
  total: number;
} {
  const { existing, rows, presentFields, mode, assignedSchool } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;

  const rowsWithIdx = rows
    .map((r, idx) => ({ row: r, fields: presentFields?.[idx] ?? {} }))
    .filter(
      (entry) =>
        !assignedSchool ||
        !entry.row.schoolName?.trim() ||
        matchesScopedSchool(entry.row.schoolName, assignedSchool)
    )
    .map((entry) =>
      assignedSchool ? { ...entry, row: { ...entry.row, schoolName: assignedSchool.trim() } } : entry
    );

  if (assignedSchool && rowsWithIdx.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      nextList: existing,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  let nextList: SuratItem[];

  if (effectiveMode === 'replace') {
    nextList = rowsWithIdx.map(({ row }, idx) => ({
      ...row,
      id: makeImportId('surat', idx),
    }));
    added = nextList.length;
  } else {
    const byKey = new Map<string, number>();
    nextList = [...existing];
    nextList.forEach((item, idx) => {
      const k = `${normImportText(item.nomorSurat)}|${normImportText(item.perihal)}|${item.tanggal}`;
      byKey.set(k, idx);
    });
    rowsWithIdx.forEach(({ row, fields }, idx) => {
      const k = `${normImportText(row.nomorSurat)}|${normImportText(row.perihal)}|${row.tanggal}`;
      const existingIdx = byKey.get(k);
      if (existingIdx !== undefined) {
        const cur = nextList[existingIdx];
        nextList[existingIdx] = {
          ...cur,
          nomorSurat: row.nomorSurat,
          tanggal: row.tanggal,
          perihal: row.perihal,
          jenis: fields.jenis ? row.jenis : cur.jenis,
          tujuanPengirim: fields.tujuanPengirim ? row.tujuanPengirim : cur.tujuanPengirim,
          lampiran: fields.lampiran ? row.lampiran : cur.lampiran,
          isiRingkas: fields.isiRingkas ? row.isiRingkas : cur.isiRingkas,
          schoolName: fields.schoolName ? row.schoolName : cur.schoolName,
        };
        updated++;
      } else {
        byKey.set(k, nextList.length);
        nextList.unshift({ ...row, id: makeImportId('surat', idx) });
        added++;
      }
    });
  }

  return {
    emptyForScope: false,
    importedCount: rowsWithIdx.length,
    nextList,
    added,
    updated,
    total: nextList.length,
  };
}

export function mergeMasaPensiunImport(params: {
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  rows: MasaPensiunImportRow[];
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  importedCount: number;
  nextSekolah: ProfilSekolahItem[];
  nextGuru: ProfilGuruItem[];
  nextTendik: ProfilTendikItem[];
  added: number;
  updated: number;
  total: number;
} {
  const { profilSekolahList, profilGuruList, profilTendikList, rows, assignedSchool } = params;
  const rowsToImport = assignedSchool
    ? rows.filter((r) => !r.unitKerja.trim() || matchesScopedSchool(r.unitKerja, assignedSchool))
    : rows;

  if (assignedSchool && rowsToImport.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      nextSekolah: profilSekolahList,
      nextGuru: profilGuruList,
      nextTendik: profilTendikList,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  const nextSekolah = [...profilSekolahList];
  const nextGuru = [...profilGuruList];
  const nextTendik = [...profilTendikList];

  rowsToImport.forEach((row, idx) => {
    const nipKey = cleanNipDigits(row.nip);
    const nameKey = normImportText(row.nama);
    const unitKey = normalizeSchoolKey(row.unitKerja || assignedSchool || '');

    if (row.kategori === 'Kepala Sekolah') {
      const foundIdx = nextSekolah.findIndex((s) => {
        if (nipKey && cleanNipDigits(s.nipKepalaSekolah) === nipKey) return true;
        if (unitKey && normalizeSchoolKey(s.namaSekolah) === unitKey) return true;
        return nameKey && normImportText(s.namaKepalaSekolah) === nameKey;
      });
      if (foundIdx >= 0) {
        const cur = nextSekolah[foundIdx];
        nextSekolah[foundIdx] = {
          ...cur,
          namaKepalaSekolah: row.nama || cur.namaKepalaSekolah,
          nipKepalaSekolah: row.nip || cur.nipKepalaSekolah,
          kepsekTanggalLahir: row.tanggalLahir ?? cur.kepsekTanggalLahir,
          kepsekBup: row.bup ?? cur.kepsekBup,
          kepsekTmtCpns: row.tmtCpns ?? cur.kepsekTmtCpns,
          kepsekTmtPns: row.tmtPns ?? cur.kepsekTmtPns,
          golonganJabatan: row.golongan || cur.golonganJabatan,
          kepsekTmtGolongan: row.tmtGolonganTerakhir ?? cur.kepsekTmtGolongan,
          kepsekMkgSkTahun: row.mkgSkTahun ?? cur.kepsekMkgSkTahun,
          kepsekMkgSkBulan: row.mkgSkBulan ?? cur.kepsekMkgSkBulan,
          kepsekPmkTahun: row.pmkTahun ?? cur.kepsekPmkTahun,
          kepsekPmkBulan: row.pmkBulan ?? cur.kepsekPmkBulan,
        };
        updated++;
      }
    } else if (row.kategori === 'Tendik ASN') {
      const foundIdx = nextTendik.findIndex((t) => {
        if (nipKey && cleanNipDigits(t.nip) === nipKey) return true;
        return nameKey && normImportText(t.nama) === nameKey;
      });
      if (foundIdx >= 0) {
        const cur = nextTendik[foundIdx];
        nextTendik[foundIdx] = {
          ...cur,
          nama: row.nama || cur.nama,
          status: 'ASN',
          nip: row.nip || cur.nip,
          asalSekolah: row.unitKerja || cur.asalSekolah,
          tanggalLahir: row.tanggalLahir ?? cur.tanggalLahir,
          bup: row.bup ?? cur.bup,
          tmtCpns: row.tmtCpns ?? cur.tmtCpns,
          tmtPns: row.tmtPns ?? cur.tmtPns,
          golongan: row.golongan || cur.golongan,
          tmtGolonganTerakhir: row.tmtGolonganTerakhir ?? cur.tmtGolonganTerakhir,
          mkgSkTahun: row.mkgSkTahun ?? cur.mkgSkTahun,
          mkgSkBulan: row.mkgSkBulan ?? cur.mkgSkBulan,
          pmkTahun: row.pmkTahun ?? cur.pmkTahun,
          pmkBulan: row.pmkBulan ?? cur.pmkBulan,
        };
        updated++;
      } else {
        nextTendik.push({
          id: makeImportId('pt', idx),
          nama: row.nama,
          nip: row.nip,
          asalSekolah: row.unitKerja || assignedSchool || undefined,
          tempatTanggalLahir: row.tanggalLahir || '',
          status: 'ASN',
          agama: 'Islam',
          jenisPtk: 'Tenaga Administrasi',
          pendidikanTerakhir: 'D4 / S1',
          tanggalLahir: row.tanggalLahir,
          bup: row.bup ?? 58,
          tmtCpns: row.tmtCpns,
          tmtPns: row.tmtPns,
          golongan: row.golongan,
          tmtGolonganTerakhir: row.tmtGolonganTerakhir,
          mkgSkTahun: row.mkgSkTahun,
          mkgSkBulan: row.mkgSkBulan,
          pmkTahun: row.pmkTahun,
          pmkBulan: row.pmkBulan,
        });
        added++;
      }
    } else {
      const foundIdx = nextGuru.findIndex((g) => {
        if (nipKey && cleanNipDigits(g.nip) === nipKey) return true;
        return nameKey && normImportText(g.nama) === nameKey;
      });
      if (foundIdx >= 0) {
        const cur = nextGuru[foundIdx];
        nextGuru[foundIdx] = {
          ...cur,
          nama: row.nama || cur.nama,
          status: 'ASN',
          nip: row.nip || cur.nip,
          asalSekolah: row.unitKerja || cur.asalSekolah,
          tanggalLahir: row.tanggalLahir ?? cur.tanggalLahir,
          bup: row.bup ?? cur.bup,
          tmtCpns: row.tmtCpns ?? cur.tmtCpns,
          tmtPns: row.tmtPns ?? cur.tmtPns,
          golongan: row.golongan || cur.golongan,
          tmtGolonganTerakhir: row.tmtGolonganTerakhir ?? cur.tmtGolonganTerakhir,
          mkgSkTahun: row.mkgSkTahun ?? cur.mkgSkTahun,
          mkgSkBulan: row.mkgSkBulan ?? cur.mkgSkBulan,
          pmkTahun: row.pmkTahun ?? cur.pmkTahun,
          pmkBulan: row.pmkBulan ?? cur.pmkBulan,
        };
        updated++;
      } else {
        nextGuru.push({
          id: makeImportId('pg', idx),
          nama: row.nama,
          nip: row.nip,
          asalSekolah: row.unitKerja || assignedSchool || undefined,
          tempatTanggalLahir: row.tanggalLahir || '',
          status: 'ASN',
          agama: 'Islam',
          jenisPtk: 'Guru Kelas',
          pendidikanTerakhir: 'D4 / S1',
          tahunSertifikasi: '',
          tanggalLahir: row.tanggalLahir,
          bup: row.bup ?? 60,
          tmtCpns: row.tmtCpns,
          tmtPns: row.tmtPns,
          golongan: row.golongan,
          tmtGolonganTerakhir: row.tmtGolonganTerakhir,
          mkgSkTahun: row.mkgSkTahun,
          mkgSkBulan: row.mkgSkBulan,
          pmkTahun: row.pmkTahun,
          pmkBulan: row.pmkBulan,
        });
        added++;
      }
    }
  });

  const sortedSekolah = sortByCanonicalSchool(nextSekolah, (item) => item.namaSekolah);
  const total = collectUnifiedAsnRecords(
    assignedSchool
      ? sortedSekolah.filter((i) => matchesScopedSchool(i.namaSekolah, assignedSchool))
      : sortedSekolah,
    assignedSchool
      ? nextGuru.filter((i) => matchesScopedSchool(i.asalSekolah, assignedSchool))
      : nextGuru,
    assignedSchool
      ? nextTendik.filter((i) => matchesScopedSchool(i.asalSekolah, assignedSchool))
      : nextTendik
  ).length;

  return {
    emptyForScope: false,
    importedCount: rowsToImport.length,
    nextSekolah: sortedSekolah,
    nextGuru,
    nextTendik,
    added,
    updated,
    total,
  };
}

export function mergeKeuanganRincianImport(params: {
  baseState: RekapKoranState;
  payload: KeuanganRincianImportPayload;
  mode: ExcelImportMode;
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  inCount: number;
  outCount: number;
  nextState: RekapKoranState;
  added: number;
  updated: number;
  total: number;
} {
  const { baseState, payload, mode, assignedSchool } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;

  const inToImport = assignedSchool
    ? payload.pemasukan.filter((i) =>
        doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)
      )
    : payload.pemasukan;
  const outToImport = assignedSchool ? [] : payload.pengeluaran;

  if (assignedSchool && inToImport.length === 0) {
    return {
      emptyForScope: true,
      inCount: 0,
      outCount: 0,
      nextState: baseState,
      added: 0,
      updated: 0,
      total: baseState.rincianPemasukan.filter((i) =>
        doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)
      ).length,
    };
  }

  let added = 0;
  let nextIn: RekapPemasukanItem[];
  let nextOut: RekapPengeluaranItem[];

  if (effectiveMode === 'replace') {
    nextIn = inToImport.map((item, idx) => ({ ...item, id: makeImportId('in', idx) }));
    nextOut = outToImport.map((item, idx) => ({ ...item, id: makeImportId('out', idx) }));
    added = nextIn.length + nextOut.length;
  } else {
    const existingInKeys = new Set(
      baseState.rincianPemasukan.map(
        (i) =>
          `${i.tanggal}|${normImportText(i.category)}|${i.pemasukan}|${normImportText(i.keterangan)}`
      )
    );
    const existingOutKeys = new Set(
      baseState.rincianPengeluaran.map(
        (i) =>
          `${i.tanggal}|${normImportText(i.category)}|${i.pengeluaran}|${normImportText(i.keterangan)}`
      )
    );
    const newIn: RekapPemasukanItem[] = [];
    inToImport.forEach((item, idx) => {
      const key = `${item.tanggal}|${normImportText(item.category)}|${item.pemasukan}|${normImportText(item.keterangan)}`;
      if (!existingInKeys.has(key)) {
        existingInKeys.add(key);
        newIn.push({ ...item, id: makeImportId('in', idx) });
        added++;
      }
    });
    const newOut: RekapPengeluaranItem[] = [];
    outToImport.forEach((item, idx) => {
      const key = `${item.tanggal}|${normImportText(item.category)}|${item.pengeluaran}|${normImportText(item.keterangan)}`;
      if (!existingOutKeys.has(key)) {
        existingOutKeys.add(key);
        newOut.push({ ...item, id: makeImportId('out', idx) });
        added++;
      }
    });
    nextIn = [...newIn, ...baseState.rincianPemasukan];
    nextOut = [...newOut, ...baseState.rincianPengeluaran];
  }

  const nextState: RekapKoranState = {
    ...baseState,
    rincianPemasukan: nextIn,
    rincianPengeluaran: nextOut,
  };
  const total = assignedSchool
    ? nextIn.filter((i) => doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)).length
    : nextIn.length + nextOut.length;

  return {
    emptyForScope: false,
    inCount: inToImport.length,
    outCount: outToImport.length,
    nextState,
    added,
    updated: 0,
    total,
  };
}

export function mergeKeuanganPenerimaanSdImport(params: {
  baseState: RekapKoranState;
  rows: Array<Omit<RekapPenerimaanSdRow, 'id'>>;
  rowMeta?: RekapPenerimaanSdImportMeta[];
  mode: ExcelImportMode;
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  importedCount: number;
  entriesToImport: Array<{
    row: Omit<RekapPenerimaanSdRow, 'id'>;
    meta?: RekapPenerimaanSdImportMeta;
  }>;
  nextState: RekapKoranState;
  added: number;
  updated: number;
  total: number;
} {
  const { baseState, rows, rowMeta, mode, assignedSchool } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;
  const resolveDefaultTarif = (namaSekolah: string) =>
    findMasterKoranNominal(namaSekolah) ?? 185000;

  const entriesToImport = rows
    .map((row, idx) => ({ row, meta: rowMeta?.[idx] }))
    .filter(({ row }) => !assignedSchool || matchesScopedSchool(row.namaSekolah, assignedSchool));

  if (assignedSchool && entriesToImport.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      entriesToImport: [],
      nextState: baseState,
      added: 0,
      updated: 0,
      total: baseState.penerimaanSd.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool))
        .length,
    };
  }

  let added = 0;
  let updated = 0;
  let nextSd: RekapPenerimaanSdRow[];

  if (effectiveMode === 'replace') {
    nextSd = entriesToImport.map(({ row, meta }, idx) => {
      const canonicalName = canonicalizeSchoolName(row.namaSekolah);
      const tarif =
        meta?.tarifProvided && row.tarifBulanan > 0
          ? row.tarifBulanan
          : row.tarifBulanan > 0
            ? row.tarifBulanan
            : resolveDefaultTarif(canonicalName);
      return {
        namaSekolah: canonicalName,
        tarifBulanan: tarif,
        bulan: { ...row.bulan },
        keterangan:
          meta?.ketProvided && row.keterangan
            ? row.keterangan
            : row.keterangan || `Tarif Rp${tarif.toLocaleString('id-ID')}/bln`,
        id: makeImportId('sd', idx),
      };
    });
    nextSd = sortPenerimaanSdRows(nextSd);
    added = nextSd.length;
  } else {
    const byKey = new Map<string, number>();
    nextSd = [...baseState.penerimaanSd];
    nextSd.forEach((row, idx) => {
      byKey.set(normalizeSchoolKey(row.namaSekolah), idx);
    });
    entriesToImport.forEach(({ row, meta }, idx) => {
      const canonicalName = canonicalizeSchoolName(row.namaSekolah);
      const key = normalizeSchoolKey(canonicalName);
      const existingIdx = byKey.get(key);
      if (existingIdx !== undefined) {
        const cur = nextSd[existingIdx];
        const mergedBulan = { ...cur.bulan };
        MONTH_KEYS.forEach((mKey) => {
          if (!meta || meta.bulanProvided[mKey]) {
            mergedBulan[mKey] = row.bulan[mKey];
          }
        });
        const nextTarif =
          meta?.tarifProvided && row.tarifBulanan > 0 ? row.tarifBulanan : cur.tarifBulanan;
        const nextKet =
          meta?.ketProvided && row.keterangan
            ? row.keterangan
            : cur.keterangan || `Tarif Rp${nextTarif.toLocaleString('id-ID')}/bln`;

        nextSd[existingIdx] = {
          ...cur,
          namaSekolah: canonicalName || canonicalizeSchoolName(cur.namaSekolah),
          tarifBulanan: nextTarif,
          bulan: mergedBulan,
          keterangan: nextKet,
        };
        updated++;
      } else {
        const tarif = row.tarifBulanan > 0 ? row.tarifBulanan : resolveDefaultTarif(canonicalName);
        byKey.set(key, nextSd.length);
        nextSd.push({
          namaSekolah: canonicalName,
          tarifBulanan: tarif,
          bulan: { ...row.bulan },
          keterangan: row.keterangan || `Tarif Rp${tarif.toLocaleString('id-ID')}/bln`,
          id: makeImportId('sd', idx),
        });
        added++;
      }
    });
    nextSd = sortPenerimaanSdRows(nextSd);
  }

  const total = assignedSchool
    ? nextSd.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool)).length
    : nextSd.length;

  return {
    emptyForScope: false,
    importedCount: entriesToImport.length,
    entriesToImport,
    nextState: { ...baseState, penerimaanSd: nextSd },
    added,
    updated,
    total,
  };
}

export function syncSchoolsFromPenerimaanSdImport(
  prevSchools: SchoolItem[],
  entries: Array<{ row: Omit<RekapPenerimaanSdRow, 'id'>; meta?: RekapPenerimaanSdImportMeta }>
): SchoolItem[] {
  const resolveDefaultTarif = (namaSekolah: string) =>
    findMasterKoranNominal(namaSekolah) ?? 185000;
  const map = new Map(
    prevSchools.map((s) => [
      normalizeSchoolKey(s.nama),
      { ...s, nama: canonicalizeSchoolName(s.nama) },
    ])
  );
  entries.forEach(({ row, meta }) => {
    const canonicalName = canonicalizeSchoolName(row.namaSekolah);
    const key = normalizeSchoolKey(canonicalName);
    if (!key) return;
    const existingSchool = map.get(key);
    if (existingSchool) {
      if (meta?.tarifProvided && row.tarifBulanan > 0) {
        map.set(key, { nama: canonicalName, nominal: row.tarifBulanan });
      }
    } else {
      map.set(key, {
        nama: canonicalName,
        nominal: row.tarifBulanan > 0 ? row.tarifBulanan : resolveDefaultTarif(canonicalName),
      });
    }
  });
  return sortSchoolItems(Array.from(map.values()));
}

export function mergeKeuanganPembayaranKoranImport(params: {
  baseState: RekapKoranState;
  rows: Array<Omit<RekapPembayaranKoranRow, 'id'>>;
  rowMeta?: RekapPembayaranKoranImportMeta[];
  mode: ExcelImportMode;
}): {
  importedCount: number;
  entriesToImport: Array<{
    row: Omit<RekapPembayaranKoranRow, 'id'>;
    meta?: RekapPembayaranKoranImportMeta;
  }>;
  nextState: RekapKoranState;
  added: number;
  updated: number;
  total: number;
} {
  const { baseState, rows, rowMeta, mode } = params;
  const entriesToImport = rows.map((row, idx) => ({ row, meta: rowMeta?.[idx] }));
  let added = 0;
  let updated = 0;
  let nextKoran: RekapPembayaranKoranRow[];

  if (mode === 'replace') {
    nextKoran = sortPembayaranKoranRows(
      entriesToImport.map(({ row }, idx) => ({
        ...row,
        namaMedia: canonicalizeMediaName(row.namaMedia),
        id: makeImportId('koran', idx),
      }))
    );
    added = nextKoran.length;
  } else {
    const byKey = new Map<string, number>();
    nextKoran = [...baseState.pembayaranKoran];
    nextKoran.forEach((row, idx) => {
      byKey.set(normalizeSchoolKey(canonicalizeMediaName(row.namaMedia)), idx);
    });
    entriesToImport.forEach(({ row, meta }, idx) => {
      const canonicalMedia = canonicalizeMediaName(row.namaMedia);
      const key = normalizeSchoolKey(canonicalMedia);
      const existingIdx = byKey.get(key);
      if (existingIdx !== undefined) {
        const cur = nextKoran[existingIdx];
        const mergedBulan = { ...cur.bulan };
        MONTH_KEYS.forEach((mKey) => {
          if (!meta || meta.bulanProvided[mKey]) {
            mergedBulan[mKey] = row.bulan[mKey];
          }
        });
        nextKoran[existingIdx] = {
          ...cur,
          namaMedia: canonicalMedia || cur.namaMedia,
          namaPetugas: meta?.petugasProvided ? row.namaPetugas : cur.namaPetugas,
          tarifBulanan:
            meta?.tarifProvided && row.tarifBulanan > 0 ? row.tarifBulanan : cur.tarifBulanan,
          bulan: mergedBulan,
          keterangan: meta?.ketProvided ? row.keterangan : cur.keterangan,
        };
        updated++;
      } else {
        byKey.set(key, nextKoran.length);
        nextKoran.push({
          ...row,
          namaMedia: canonicalMedia,
          id: makeImportId('koran', idx),
        });
        added++;
      }
    });
    nextKoran = sortPembayaranKoranRows(nextKoran);
  }

  return {
    importedCount: entriesToImport.length,
    entriesToImport,
    nextState: { ...baseState, pembayaranKoran: nextKoran },
    added,
    updated,
    total: nextKoran.length,
  };
}

export function syncMediaFromPembayaranKoranImport(
  prevMedia: MediaItem[],
  entries: Array<{ row: Omit<RekapPembayaranKoranRow, 'id'>; meta?: RekapPembayaranKoranImportMeta }>
): MediaItem[] {
  const map = new Map(
    prevMedia.map((m) => [normalizeSchoolKey(canonicalizeMediaName(m.nama)), m])
  );
  entries.forEach(({ row, meta }) => {
    const canonicalMedia = canonicalizeMediaName(row.namaMedia);
    const key = normalizeSchoolKey(canonicalMedia);
    if (key && (meta?.tarifProvided || !map.has(key)) && row.tarifBulanan > 0) {
      map.set(key, { nama: canonicalMedia, nominal: row.tarifBulanan });
    }
  });
  return sortMediaItems(Array.from(map.values()));
}

export function mergeDaftar1Import<
  T extends {
    id: string;
    namaSekolah: string;
    npsn: string;
    bulan?: string;
    tahun?: string;
    tanggalInput?: string;
    noIzinOperasional?: string;
    thPendirian?: string;
  },
>(params: {
  existing: T[];
  rows: Array<Omit<T, 'id'>>;
  mode: ExcelImportMode;
  assignedSchool: string | null;
  idPrefix: string;
  todayIso: string;
  preserveSiswaMeta?: boolean;
}): {
  emptyForScope: boolean;
  importedCount: number;
  nextList: T[];
  added: number;
  updated: number;
  total: number;
} {
  const { existing, rows, mode, assignedSchool, idPrefix, todayIso, preserveSiswaMeta } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;
  const rowsToImport = assignedSchool
    ? rows.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool))
    : rows;

  if (assignedSchool && rowsToImport.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      nextList: existing,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  let nextList: T[];

  if (effectiveMode === 'replace') {
    const importedPeriods = new Set(
      rowsToImport.map((r) => `${(r.bulan ?? '').trim().toLowerCase()}|${(r.tahun ?? '').trim()}`)
    );
    const preservedOtherPeriods = existing.filter(
      (item) =>
        !importedPeriods.has(
          `${(item.bulan ?? '').trim().toLowerCase()}|${(item.tahun ?? '').trim()}`
        )
    );
    const replacedRows = rowsToImport.map(
      (row, idx) =>
        ({
          ...row,
          namaSekolah: canonicalizeSchoolName(row.namaSekolah),
          id: makeImportId(idPrefix, idx),
          tanggalInput: todayIso,
        }) as T
    );
    nextList = sortDaftar1ItemsBySchool([...preservedOtherPeriods, ...replacedRows]);
    added = replacedRows.length;
  } else {
    const byKey = new Map<string, number>();
    nextList = [...existing];
    nextList.forEach((item, idx) => {
      byKey.set(daftar1PeriodKey(item.namaSekolah, item.bulan, item.tahun), idx);
    });
    rowsToImport.forEach((row, idx) => {
      const canonicalName = canonicalizeSchoolName(row.namaSekolah);
      const key = daftar1PeriodKey(canonicalName, row.bulan, row.tahun);
      const existingIdx = byKey.get(key);
      if (existingIdx !== undefined) {
        const cur = nextList[existingIdx];
        const merged = {
          ...row,
          namaSekolah: canonicalName,
          npsn: row.npsn || cur.npsn,
          id: cur.id,
          tanggalInput: todayIso,
        } as T;
        if (preserveSiswaMeta) {
          merged.noIzinOperasional = row.noIzinOperasional || cur.noIzinOperasional;
          merged.thPendirian = row.thPendirian || cur.thPendirian;
        }
        nextList[existingIdx] = merged;
        updated++;
      } else {
        byKey.set(key, nextList.length);
        nextList.push({
          ...row,
          namaSekolah: canonicalName,
          id: makeImportId(idPrefix, idx),
          tanggalInput: todayIso,
        } as T);
        added++;
      }
    });
    nextList = sortDaftar1ItemsBySchool(nextList);
  }

  return {
    emptyForScope: false,
    importedCount: rowsToImport.length,
    nextList,
    added,
    updated,
    total: nextList.length,
  };
}

export function mergeProfilSekolahImport(params: {
  existing: ProfilSekolahItem[];
  rows: Array<Omit<ProfilSekolahItem, 'id'>>;
  presentFields?: Array<Record<string, boolean>>;
  mode: ExcelImportMode;
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  importedCount: number;
  entriesToImport: Array<{ row: Omit<ProfilSekolahItem, 'id'>; fields: Record<string, boolean> }>;
  nextList: ProfilSekolahItem[];
  added: number;
  updated: number;
  total: number;
} {
  const { existing, rows, presentFields, mode, assignedSchool } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;
  const entriesToImport = rows
    .map((row, idx) => ({ row, fields: presentFields?.[idx] ?? {} }))
    .filter(({ row }) => !assignedSchool || matchesScopedSchool(row.namaSekolah, assignedSchool));

  if (assignedSchool && entriesToImport.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      entriesToImport: [],
      nextList: existing,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  let nextList: ProfilSekolahItem[];

  if (effectiveMode === 'replace') {
    nextList = sortByCanonicalSchool(
      entriesToImport.map(({ row }, idx) => ({
        ...row,
        namaSekolah: canonicalizeSchoolName(row.namaSekolah),
        id: makeImportId('ps', idx),
      })),
      (item) => item.namaSekolah
    );
    added = nextList.length;
  } else {
    const byName = new Map<string, number>();
    nextList = [...existing];
    nextList.forEach((item, idx) => {
      byName.set(normalizeSchoolKey(item.namaSekolah), idx);
    });
    entriesToImport.forEach(({ row, fields }, idx) => {
      const canonicalName = canonicalizeSchoolName(row.namaSekolah);
      const key = normalizeSchoolKey(canonicalName);
      const existingIdx = byName.get(key);
      if (existingIdx !== undefined) {
        const cur = nextList[existingIdx];
        nextList[existingIdx] = {
          ...cur,
          namaSekolah: canonicalName || canonicalizeSchoolName(cur.namaSekolah),
          npsn: fields.npsn ? row.npsn : cur.npsn,
          status: fields.status ? row.status : cur.status,
          namaKepalaSekolah: fields.namaKepalaSekolah
            ? row.namaKepalaSekolah
            : cur.namaKepalaSekolah,
          nipKepalaSekolah: fields.nipKepalaSekolah ? row.nipKepalaSekolah : cur.nipKepalaSekolah,
          statusKepalaSekolah: fields.statusKepalaSekolah
            ? row.statusKepalaSekolah
            : cur.statusKepalaSekolah,
          golonganJabatan: fields.golonganJabatan ? row.golonganJabatan : cur.golonganJabatan,
          gugus: fields.gugus ? row.gugus : cur.gugus,
          namaPengawas: fields.namaPengawas ? row.namaPengawas : cur.namaPengawas,
          nipPengawas: fields.nipPengawas ? row.nipPengawas : cur.nipPengawas,
          alamat: fields.alamat ? row.alamat : cur.alamat,
        };
        updated++;
      } else {
        byName.set(key, nextList.length);
        nextList.push({
          ...row,
          namaSekolah: canonicalName,
          id: makeImportId('ps', idx),
        });
        added++;
      }
    });
    nextList = sortByCanonicalSchool(nextList, (item) => item.namaSekolah);
  }

  return {
    emptyForScope: false,
    importedCount: entriesToImport.length,
    entriesToImport,
    nextList,
    added,
    updated,
    total: nextList.length,
  };
}

export function syncSchoolsFromProfilSekolahImport(
  prevSchools: SchoolItem[],
  entries: Array<{ row: Omit<ProfilSekolahItem, 'id'> }>
): SchoolItem[] {
  const map = new Map(
    prevSchools.map((s) => [
      normalizeSchoolKey(s.nama),
      { ...s, nama: canonicalizeSchoolName(s.nama) },
    ])
  );
  entries.forEach(({ row }) => {
    const canonicalName = canonicalizeSchoolName(row.namaSekolah);
    const key = normalizeSchoolKey(canonicalName);
    if (key && !map.has(key)) {
      map.set(key, {
        nama: canonicalName,
        nominal: findMasterKoranNominal(canonicalName) ?? 185000,
      });
    }
  });
  return sortSchoolItems(Array.from(map.values()));
}

export function mergeProfilGuruImport(params: {
  existing: ProfilGuruItem[];
  rows: Array<Omit<ProfilGuruItem, 'id'>>;
  presentFields?: Array<Record<string, boolean>>;
  mode: ExcelImportMode;
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  importedCount: number;
  nextList: ProfilGuruItem[];
  added: number;
  updated: number;
  total: number;
} {
  const { existing, rows, presentFields, mode, assignedSchool } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;
  const entriesToImport = rows
    .map((row, idx) => ({ row, fields: presentFields?.[idx] ?? {} }))
    .filter(
      ({ row }) =>
        !assignedSchool ||
        !row.asalSekolah?.trim() ||
        matchesScopedSchool(row.asalSekolah, assignedSchool)
    )
    .map((entry) =>
      assignedSchool ? { ...entry, row: { ...entry.row, asalSekolah: assignedSchool.trim() } } : entry
    );

  if (assignedSchool && entriesToImport.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      nextList: existing,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  let nextList: ProfilGuruItem[];

  if (effectiveMode === 'replace') {
    nextList = entriesToImport.map(({ row }, idx) => ({ ...row, id: makeImportId('pg', idx) }));
    added = nextList.length;
  } else {
    const byNip = new Map<string, number>();
    const byNameAndSchool = new Map<string, number>();
    const byName = new Map<string, number>();
    nextList = [...existing];
    nextList.forEach((item, idx) => {
      const nipKey = cleanNipDigits(item.nip);
      if (nipKey) byNip.set(nipKey, idx);
      const nKey = normImportText(item.nama);
      byName.set(nKey, idx);
      if (item.asalSekolah?.trim()) {
        byNameAndSchool.set(`${nKey}|${normalizeSchoolKey(item.asalSekolah)}`, idx);
      }
    });
    entriesToImport.forEach(({ row, fields }, idx) => {
      const nipKey = cleanNipDigits(row.nip);
      const nameKey = normImportText(row.nama);
      const nameSchoolKey = row.asalSekolah?.trim()
        ? `${nameKey}|${normalizeSchoolKey(row.asalSekolah)}`
        : '';
      const existingIdx =
        (nipKey ? byNip.get(nipKey) : undefined) ??
        (nameSchoolKey ? byNameAndSchool.get(nameSchoolKey) : undefined) ??
        byName.get(nameKey);
      if (existingIdx !== undefined) {
        const cur = nextList[existingIdx];
        nextList[existingIdx] = {
          ...cur,
          nama: row.nama || cur.nama,
          nip: fields.nip ? row.nip : cur.nip,
          asalSekolah: fields.asalSekolah ? row.asalSekolah : cur.asalSekolah,
          tempatTanggalLahir: fields.tempatTanggalLahir
            ? row.tempatTanggalLahir
            : cur.tempatTanggalLahir,
          status: fields.status ? row.status : cur.status,
          agama: fields.agama ? row.agama : cur.agama,
          jenisPtk: fields.jenisPtk ? row.jenisPtk : cur.jenisPtk,
          pendidikanTerakhir: fields.pendidikanTerakhir
            ? row.pendidikanTerakhir
            : cur.pendidikanTerakhir,
          tahunSertifikasi: fields.tahunSertifikasi ? row.tahunSertifikasi : cur.tahunSertifikasi,
          golongan: fields.golongan ? row.golongan : cur.golongan,
          tanggalLahir: fields.tanggalLahir ? row.tanggalLahir : cur.tanggalLahir,
          bup: fields.bup ? row.bup : cur.bup,
          tmtCpns: fields.tmtCpns ? row.tmtCpns : cur.tmtCpns,
          tmtPns: fields.tmtPns ? row.tmtPns : cur.tmtPns,
          tmtGolonganTerakhir: fields.tmtGolonganTerakhir
            ? row.tmtGolonganTerakhir
            : cur.tmtGolonganTerakhir,
        };
        updated++;
      } else {
        const newIdx = nextList.length;
        if (nipKey) byNip.set(nipKey, newIdx);
        byName.set(nameKey, newIdx);
        if (nameSchoolKey) byNameAndSchool.set(nameSchoolKey, newIdx);
        nextList.push({ ...row, id: makeImportId('pg', idx) });
        added++;
      }
    });
  }

  return {
    emptyForScope: false,
    importedCount: entriesToImport.length,
    nextList,
    added,
    updated,
    total: nextList.length,
  };
}

export function mergeProfilTendikImport(params: {
  existing: ProfilTendikItem[];
  rows: Array<Omit<ProfilTendikItem, 'id'>>;
  presentFields?: Array<Record<string, boolean>>;
  mode: ExcelImportMode;
  assignedSchool: string | null;
}): {
  emptyForScope: boolean;
  importedCount: number;
  nextList: ProfilTendikItem[];
  added: number;
  updated: number;
  total: number;
} {
  const { existing, rows, presentFields, mode, assignedSchool } = params;
  const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;
  const entriesToImport = rows
    .map((row, idx) => ({ row, fields: presentFields?.[idx] ?? {} }))
    .filter(
      ({ row }) =>
        !assignedSchool ||
        !row.asalSekolah?.trim() ||
        matchesScopedSchool(row.asalSekolah, assignedSchool)
    )
    .map((entry) =>
      assignedSchool ? { ...entry, row: { ...entry.row, asalSekolah: assignedSchool.trim() } } : entry
    );

  if (assignedSchool && entriesToImport.length === 0) {
    return {
      emptyForScope: true,
      importedCount: 0,
      nextList: existing,
      added: 0,
      updated: 0,
      total: 0,
    };
  }

  let added = 0;
  let updated = 0;
  let nextList: ProfilTendikItem[];

  if (effectiveMode === 'replace') {
    nextList = entriesToImport.map(({ row }, idx) => ({ ...row, id: makeImportId('pt', idx) }));
    added = nextList.length;
  } else {
    const byNip = new Map<string, number>();
    const byNameAndSchool = new Map<string, number>();
    const byName = new Map<string, number>();
    nextList = [...existing];
    nextList.forEach((item, idx) => {
      const nipKey = cleanNipDigits(item.nip);
      if (nipKey) byNip.set(nipKey, idx);
      const nKey = normImportText(item.nama);
      byName.set(nKey, idx);
      if (item.asalSekolah?.trim()) {
        byNameAndSchool.set(`${nKey}|${normalizeSchoolKey(item.asalSekolah)}`, idx);
      }
    });
    entriesToImport.forEach(({ row, fields }, idx) => {
      const nipKey = cleanNipDigits(row.nip);
      const nameKey = normImportText(row.nama);
      const nameSchoolKey = row.asalSekolah?.trim()
        ? `${nameKey}|${normalizeSchoolKey(row.asalSekolah)}`
        : '';
      const existingIdx =
        (nipKey ? byNip.get(nipKey) : undefined) ??
        (nameSchoolKey ? byNameAndSchool.get(nameSchoolKey) : undefined) ??
        byName.get(nameKey);
      if (existingIdx !== undefined) {
        const cur = nextList[existingIdx];
        nextList[existingIdx] = {
          ...cur,
          nama: row.nama || cur.nama,
          nip: fields.nip ? row.nip : cur.nip,
          asalSekolah: fields.asalSekolah ? row.asalSekolah : cur.asalSekolah,
          tempatTanggalLahir: fields.tempatTanggalLahir
            ? row.tempatTanggalLahir
            : cur.tempatTanggalLahir,
          status: fields.status ? row.status : cur.status,
          agama: fields.agama ? row.agama : cur.agama,
          jenisPtk: fields.jenisPtk ? row.jenisPtk : cur.jenisPtk,
          pendidikanTerakhir: fields.pendidikanTerakhir
            ? row.pendidikanTerakhir
            : cur.pendidikanTerakhir,
          golongan: fields.golongan ? row.golongan : cur.golongan,
          tanggalLahir: fields.tanggalLahir ? row.tanggalLahir : cur.tanggalLahir,
          bup: fields.bup ? row.bup : cur.bup,
          tmtCpns: fields.tmtCpns ? row.tmtCpns : cur.tmtCpns,
          tmtPns: fields.tmtPns ? row.tmtPns : cur.tmtPns,
          tmtGolonganTerakhir: fields.tmtGolonganTerakhir
            ? row.tmtGolonganTerakhir
            : cur.tmtGolonganTerakhir,
        };
        updated++;
      } else {
        const newIdx = nextList.length;
        if (nipKey) byNip.set(nipKey, newIdx);
        byName.set(nameKey, newIdx);
        if (nameSchoolKey) byNameAndSchool.set(nameSchoolKey, newIdx);
        nextList.push({ ...row, id: makeImportId('pt', idx) });
        added++;
      }
    });
  }

  return {
    emptyForScope: false,
    importedCount: entriesToImport.length,
    nextList,
    added,
    updated,
    total: nextList.length,
  };
}

export type { Daftar1GuruItem, Daftar1Item, Daftar1SiswaItem };
