import type {
  AsnNonAsnCount,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SchoolStatus,
  Daftar1SiswaItem,
  GenderCount,
} from '../types/finance';
import {
  canonicalizeSchoolName,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from './masterKoranSekolah';

export interface Daftar1SchoolPreset {
  namaSekolah: string;
  statusSekolah: Daftar1SchoolStatus;
  npsn: string;
  thPendirian: string;
}

export const DAFTAR1_SCHOOL_PRESETS: Daftar1SchoolPreset[] = [
  { namaSekolah: 'SDN 1 Selaawi', statusSekolah: 'N', npsn: '20226702', thPendirian: '1927' },
  { namaSekolah: 'SDN 2 Selaawi', statusSekolah: 'N', npsn: '20226703', thPendirian: '1981' },
  { namaSekolah: 'SDN 3 Selaawi', statusSekolah: 'N', npsn: '20226705', thPendirian: '1975' },
  { namaSekolah: 'SDN 1 Cirapuhan', statusSekolah: 'N', npsn: '20225943', thPendirian: '1956' },
  { namaSekolah: 'SDN 2 Cirapuhan', statusSekolah: 'N', npsn: '20225944', thPendirian: '1961' },
  { namaSekolah: 'SDN 3 Cirapuhan', statusSekolah: 'N', npsn: '20225945', thPendirian: '1975' },
  { namaSekolah: 'SDN 4 Cirapuhan', statusSekolah: 'N', npsn: '20225946', thPendirian: '1976/1977' },
  { namaSekolah: 'SDN 5 Cirapuhan', statusSekolah: 'N', npsn: '20225947', thPendirian: '1981' },
  { namaSekolah: 'SDN 6 Cirapuhan', statusSekolah: 'N', npsn: '20225948', thPendirian: '1983' },
  { namaSekolah: 'SDN 1 Samida', statusSekolah: 'N', npsn: '20226675', thPendirian: '1966' },
  { namaSekolah: 'SDN 2 Samida', statusSekolah: 'N', npsn: '20226676', thPendirian: '1949' },
  { namaSekolah: 'SDN 3 Samida', statusSekolah: 'N', npsn: '20226677', thPendirian: '1980' },
  { namaSekolah: 'SDN 1 Putrajawa', statusSekolah: 'N', npsn: '20226623', thPendirian: '1918' },
  { namaSekolah: 'SDN 2 Putrajawa', statusSekolah: 'N', npsn: '20226624', thPendirian: '1976' },
  { namaSekolah: 'SDN 3 Putrajawa', statusSekolah: 'N', npsn: '20226625', thPendirian: '1975' },
  { namaSekolah: 'SDN 4 Putrajawa', statusSekolah: 'N', npsn: '20226626', thPendirian: '1975' },
  { namaSekolah: 'SDN 1 Cigawir', statusSekolah: 'N', npsn: '20225798', thPendirian: '1953' },
  { namaSekolah: 'SDN 2 Cigawir', statusSekolah: 'N', npsn: '20225799', thPendirian: '1967/1975' },
  { namaSekolah: 'SDN 3 Cigawir', statusSekolah: 'N', npsn: '20225800', thPendirian: '1983' },
  { namaSekolah: 'SDN 1 Mekarsari', statusSekolah: 'N', npsn: '20226393', thPendirian: '1953' },
  { namaSekolah: 'SDN 2 Mekarsari', statusSekolah: 'N', npsn: '20226402', thPendirian: '1977' },
  { namaSekolah: 'SDN 3 Mekarsari', statusSekolah: 'N', npsn: '20226406', thPendirian: '1967' },
  { namaSekolah: 'SDN 4 Mekarsari', statusSekolah: 'N', npsn: '20226412', thPendirian: '1983' },
  { namaSekolah: 'SDN 1 Pelitaasih', statusSekolah: 'N', npsn: '20226611', thPendirian: '1963' },
  { namaSekolah: 'SDN 2 Pelitaasih', statusSekolah: 'N', npsn: '20226612', thPendirian: '1977' },
  { namaSekolah: 'SDN 3 Pelitaasih', statusSekolah: 'N', npsn: '20226613', thPendirian: '1868' },
  { namaSekolah: 'SDN 4 Pelitaasih', statusSekolah: 'N', npsn: '20226614', thPendirian: '1968' },
  { namaSekolah: 'SD Linzani Selaawi', statusSekolah: 'S', npsn: '20270427', thPendirian: '2009' },
  { namaSekolah: 'SD Aisyiyah Selaawi', statusSekolah: 'S', npsn: '20276004', thPendirian: '' },
];

export function sortDaftar1ItemsBySchool<T extends { namaSekolah: string }>(
  items: T[]
): T[] {
  return sortByCanonicalSchool(items, (item) => item.namaSekolah);
}

export const emptyGenderCount = (): GenderCount => ({ l: 0, p: 0 });

export const emptyAsnNonAsnCount = (): AsnNonAsnCount => ({
  asn: emptyGenderCount(),
  nonAsn: emptyGenderCount(),
});

const MONTH_NAMES_ID = [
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

export const DAFTAR1_BULAN_LIST = [...MONTH_NAMES_ID];

export const getDefaultBulanTahun = () => {
  const now = new Date();
  return {
    bulan: MONTH_NAMES_ID[now.getMonth()] || 'Januari',
    tahun: String(now.getFullYear()),
  };
};

export function getPreviousBulanTahun(
  bulan: string,
  tahun: string
): { bulan: string; tahun: string } {
  const cleanBulan = bulan.trim().toLowerCase();
  const idx = MONTH_NAMES_ID.findIndex((m) => m.toLowerCase() === cleanBulan);
  const parsedYear = Number.parseInt(tahun.trim(), 10);
  const safeYear = Number.isFinite(parsedYear) ? parsedYear : new Date().getFullYear();

  if (idx <= 0) {
    return {
      bulan: 'Desember',
      tahun: String(safeYear - 1),
    };
  }
  return {
    bulan: MONTH_NAMES_ID[idx - 1],
    tahun: String(safeYear),
  };
}

export function getDaftar1YearOptions(
  itemYears: Array<string | undefined>,
  selectedYear?: string
): string[] {
  const currentYear = new Date().getFullYear();
  const yearSet = new Set<string>();
  for (let y = currentYear - 3; y <= currentYear + 2; y++) {
    yearSet.add(String(y));
  }
  for (const raw of itemYears) {
    const trimmed = raw?.trim();
    if (trimmed && /^\d{4}$/.test(trimmed)) {
      yearSet.add(trimmed);
    }
  }
  if (selectedYear && selectedYear !== 'SEMUA' && /^\d{4}$/.test(selectedYear.trim())) {
    yearSet.add(selectedYear.trim());
  }
  return Array.from(yearSet).sort((a, b) => Number(a) - Number(b));
}

export function matchesDaftar1Period(
  itemBulan: string | undefined,
  itemTahun: string | undefined,
  filterBulan: string,
  filterTahun: string
): boolean {
  const fallback = getDefaultBulanTahun();
  const normalizedBulan = (itemBulan?.trim() || fallback.bulan).toLowerCase();
  const normalizedTahun = itemTahun?.trim() || fallback.tahun;

  if (filterBulan !== 'SEMUA' && normalizedBulan !== filterBulan.trim().toLowerCase()) {
    return false;
  }
  if (filterTahun !== 'SEMUA' && normalizedTahun !== filterTahun.trim()) {
    return false;
  }
  return true;
}

export function createEmptyDaftar1Payload(
  namaSekolah = '',
  statusSekolah: Daftar1SchoolStatus = 'N',
  npsn = '',
  bulan = getDefaultBulanTahun().bulan,
  tahun = getDefaultBulanTahun().tahun
): Omit<Daftar1Item, 'id'> {
  return {
    namaSekolah,
    statusSekolah,
    npsn,
    bulan,
    tahun,
    statusAsn: {
      paruhWaktu: emptyGenderCount(),
      gol1: emptyGenderCount(),
      gol2: emptyGenderCount(),
      gol3: emptyGenderCount(),
      gol4: emptyGenderCount(),
    },
    statusNonAsn: {
      tkk: emptyGenderCount(),
      pty: emptyGenderCount(),
      pttHonorer: emptyGenderCount(),
    },
    agama: {
      islam: emptyGenderCount(),
      kristen: emptyGenderCount(),
      katolik: emptyGenderCount(),
      hindu: emptyGenderCount(),
      budha: emptyGenderCount(),
      konghucu: emptyGenderCount(),
      lainnya: emptyGenderCount(),
    },
    jenisPtk: {
      tenagaAdministrasi: emptyAsnNonAsnCount(),
      penjaga: emptyAsnNonAsnCount(),
      pustakawan: emptyAsnNonAsnCount(),
      operator: emptyAsnNonAsnCount(),
    },
    pendidikan: {
      sd: emptyAsnNonAsnCount(),
      smp: emptyAsnNonAsnCount(),
      sma: emptyAsnNonAsnCount(),
      d2: emptyAsnNonAsnCount(),
      d3: emptyAsnNonAsnCount(),
      d4s1: emptyAsnNonAsnCount(),
      s2: emptyAsnNonAsnCount(),
      s3: emptyAsnNonAsnCount(),
    },
  };
}

export function createEmptyDaftar1SiswaPayload(
  namaSekolah = '',
  statusSekolah: Daftar1SchoolStatus = 'N',
  npsn = '',
  noIzinOperasional = '',
  thPendirian = '',
  bulan = getDefaultBulanTahun().bulan,
  tahun = getDefaultBulanTahun().tahun
): Omit<Daftar1SiswaItem, 'id'> {
  return {
    namaSekolah,
    statusSekolah,
    npsn,
    noIzinOperasional,
    thPendirian,
    bulan,
    tahun,
    kelasJenisKelamin: {
      k1: emptyGenderCount(),
      k2: emptyGenderCount(),
      k3: emptyGenderCount(),
      k4: emptyGenderCount(),
      k5: emptyGenderCount(),
      k6: emptyGenderCount(),
    },
    usia: {
      kurang7: emptyGenderCount(),
      u8: emptyGenderCount(),
      u9: emptyGenderCount(),
      u10: emptyGenderCount(),
      u11: emptyGenderCount(),
      lebih12: emptyGenderCount(),
    },
    agama: {
      islam: emptyGenderCount(),
      kristen: emptyGenderCount(),
      katolik: emptyGenderCount(),
      hindu: emptyGenderCount(),
      budha: emptyGenderCount(),
      konghucu: emptyGenderCount(),
      lainnya: emptyGenderCount(),
    },
    lulusanThSebelumnya: emptyGenderCount(),
    melanjutkan: emptyGenderCount(),
    keluar: {
      mutasi: emptyGenderCount(),
      putusSekolah: emptyGenderCount(),
      wafat: emptyGenderCount(),
      dikeluarkan: emptyGenderCount(),
    },
    abk: {
      kurang7: emptyGenderCount(),
      u7_12: emptyGenderCount(),
      lebih12: emptyGenderCount(),
    },
    rombel: {
      r1: 0,
      r2: 0,
      r3: 0,
      r4: 0,
      r5: 0,
      r6: 0,
    },
  };
}

export function createEmptyDaftar1GuruPayload(
  namaSekolah = '',
  statusSekolah: Daftar1SchoolStatus = 'N',
  npsn = '',
  bulan = getDefaultBulanTahun().bulan,
  tahun = getDefaultBulanTahun().tahun
): Omit<Daftar1GuruItem, 'id'> {
  return {
    namaSekolah,
    statusSekolah,
    npsn,
    bulan,
    tahun,
    statusAsn: {
      paruhWaktu: emptyGenderCount(),
      ix: emptyGenderCount(),
      x: emptyGenderCount(),
      gol1: emptyGenderCount(),
      gol2: emptyGenderCount(),
      gol3: emptyGenderCount(),
      gol4: emptyGenderCount(),
    },
    statusNonAsn: {
      gbdtProv: emptyGenderCount(),
      tkk: emptyGenderCount(),
      gty: emptyGenderCount(),
      gttHonorer: emptyGenderCount(),
    },
    agama: {
      islam: emptyGenderCount(),
      kristen: emptyGenderCount(),
      katolik: emptyGenderCount(),
      hindu: emptyGenderCount(),
      budha: emptyGenderCount(),
      konghucu: emptyGenderCount(),
      lainnya: emptyGenderCount(),
    },
    jenisPtk: {
      guruKelas: emptyAsnNonAsnCount(),
      pai: emptyAsnNonAsnCount(),
      pjok: emptyAsnNonAsnCount(),
      bidStudiLainnya: emptyAsnNonAsnCount(),
    },
    pendidikan: {
      sma: emptyAsnNonAsnCount(),
      d2: emptyAsnNonAsnCount(),
      d3: emptyAsnNonAsnCount(),
      d4s1: emptyAsnNonAsnCount(),
      s2: emptyAsnNonAsnCount(),
      s3: emptyAsnNonAsnCount(),
    },
    sertifikasi: {
      guruKelas: emptyAsnNonAsnCount(),
      pai: emptyAsnNonAsnCount(),
      pjok: emptyAsnNonAsnCount(),
      bidStudiLainnya: emptyAsnNonAsnCount(),
    },
  };
}

function toNonNegInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0
    ? Math.round(val)
    : 0;
}

function normalizeGenderCount(raw: unknown): GenderCount {
  if (!raw || typeof raw !== 'object') return emptyGenderCount();
  const obj = raw as Record<string, unknown>;
  return {
    l: toNonNegInt(obj.l),
    p: toNonNegInt(obj.p),
  };
}

function normalizeAsnNonAsnCount(raw: unknown): AsnNonAsnCount {
  if (!raw || typeof raw !== 'object') return emptyAsnNonAsnCount();
  const obj = raw as Record<string, unknown>;
  return {
    asn: normalizeGenderCount(obj.asn),
    nonAsn: normalizeGenderCount(obj.nonAsn),
  };
}

export function normalizeDaftar1Item(raw: unknown): Daftar1Item | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.namaSekolah !== 'string') {
    return null;
  }

  const cleanedName = canonicalizeSchoolName(obj.namaSekolah);
  if (!cleanedName) return null;

  const targetKey = normalizeSchoolKey(cleanedName);
  const preset = DAFTAR1_SCHOOL_PRESETS.find(
    (p) => normalizeSchoolKey(p.namaSekolah) === targetKey
  );

  const statusSekolah: Daftar1SchoolStatus =
    obj.statusSekolah === 'S'
      ? 'S'
      : obj.statusSekolah === 'N'
        ? 'N'
        : preset?.statusSekolah ?? 'N';

  const npsn =
    typeof obj.npsn === 'string' && obj.npsn.trim().length > 0
      ? obj.npsn.trim()
      : preset?.npsn ?? '';

  const bulan = typeof obj.bulan === 'string' && obj.bulan.trim() ? obj.bulan.trim() : undefined;
  const tahun = typeof obj.tahun === 'string' && obj.tahun.trim() ? obj.tahun.trim() : undefined;
  const tanggalInput =
    typeof obj.tanggalInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.tanggalInput.trim())
      ? obj.tanggalInput.trim()
      : undefined;

  const base = createEmptyDaftar1Payload(cleanedName, statusSekolah, npsn, bulan, tahun);
  const rawAsn = (obj.statusAsn && typeof obj.statusAsn === 'object' ? obj.statusAsn : {}) as Record<string, unknown>;
  const rawNonAsn = (obj.statusNonAsn && typeof obj.statusNonAsn === 'object' ? obj.statusNonAsn : {}) as Record<string, unknown>;
  const rawAgama = (obj.agama && typeof obj.agama === 'object' ? obj.agama : {}) as Record<string, unknown>;
  const rawJenis = (obj.jenisPtk && typeof obj.jenisPtk === 'object' ? obj.jenisPtk : {}) as Record<string, unknown>;
  const rawPend = (obj.pendidikan && typeof obj.pendidikan === 'object' ? obj.pendidikan : {}) as Record<string, unknown>;

  return {
    id: obj.id,
    ...base,
    bulan,
    tahun,
    tanggalInput,
    statusAsn: {
      paruhWaktu: normalizeGenderCount(rawAsn.paruhWaktu),
      gol1: normalizeGenderCount(rawAsn.gol1),
      gol2: normalizeGenderCount(rawAsn.gol2),
      gol3: normalizeGenderCount(rawAsn.gol3),
      gol4: normalizeGenderCount(rawAsn.gol4),
    },
    statusNonAsn: {
      tkk: normalizeGenderCount(rawNonAsn.tkk),
      pty: normalizeGenderCount(rawNonAsn.pty),
      pttHonorer: normalizeGenderCount(rawNonAsn.pttHonorer),
    },
    agama: {
      islam: normalizeGenderCount(rawAgama.islam),
      kristen: normalizeGenderCount(rawAgama.kristen),
      katolik: normalizeGenderCount(rawAgama.katolik),
      hindu: normalizeGenderCount(rawAgama.hindu),
      budha: normalizeGenderCount(rawAgama.budha),
      konghucu: normalizeGenderCount(rawAgama.konghucu),
      lainnya: normalizeGenderCount(rawAgama.lainnya),
    },
    jenisPtk: {
      tenagaAdministrasi: normalizeAsnNonAsnCount(rawJenis.tenagaAdministrasi),
      penjaga: normalizeAsnNonAsnCount(rawJenis.penjaga),
      pustakawan: normalizeAsnNonAsnCount(rawJenis.pustakawan),
      operator: normalizeAsnNonAsnCount(rawJenis.operator),
    },
    pendidikan: {
      sd: normalizeAsnNonAsnCount(rawPend.sd),
      smp: normalizeAsnNonAsnCount(rawPend.smp),
      sma: normalizeAsnNonAsnCount(rawPend.sma),
      d2: normalizeAsnNonAsnCount(rawPend.d2),
      d3: normalizeAsnNonAsnCount(rawPend.d3),
      d4s1: normalizeAsnNonAsnCount(rawPend.d4s1),
      s2: normalizeAsnNonAsnCount(rawPend.s2),
      s3: normalizeAsnNonAsnCount(rawPend.s3),
    },
  };
}

export function normalizeDaftar1SiswaItem(raw: unknown): Daftar1SiswaItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.namaSekolah !== 'string') {
    return null;
  }

  const cleanedName = canonicalizeSchoolName(obj.namaSekolah);
  if (!cleanedName) return null;

  const targetKey = normalizeSchoolKey(cleanedName);
  const preset = DAFTAR1_SCHOOL_PRESETS.find(
    (p) => normalizeSchoolKey(p.namaSekolah) === targetKey
  );

  const statusSekolah: Daftar1SchoolStatus =
    obj.statusSekolah === 'S'
      ? 'S'
      : obj.statusSekolah === 'N'
        ? 'N'
        : preset?.statusSekolah ?? 'N';

  const npsn =
    typeof obj.npsn === 'string' && obj.npsn.trim().length > 0
      ? obj.npsn.trim()
      : preset?.npsn ?? '';

  const noIzinOperasional =
    typeof obj.noIzinOperasional === 'string' ? obj.noIzinOperasional.trim() : '';

  const thPendirian =
    typeof obj.thPendirian === 'string' && obj.thPendirian.trim().length > 0
      ? obj.thPendirian.trim()
      : preset?.thPendirian ?? '';

  const bulan = typeof obj.bulan === 'string' && obj.bulan.trim() ? obj.bulan.trim() : undefined;
  const tahun = typeof obj.tahun === 'string' && obj.tahun.trim() ? obj.tahun.trim() : undefined;
  const tanggalInput =
    typeof obj.tanggalInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.tanggalInput.trim())
      ? obj.tanggalInput.trim()
      : undefined;

  const rawKelas = (obj.kelasJenisKelamin && typeof obj.kelasJenisKelamin === 'object' ? obj.kelasJenisKelamin : {}) as Record<string, unknown>;
  const rawUsia = (obj.usia && typeof obj.usia === 'object' ? obj.usia : {}) as Record<string, unknown>;
  const rawAgama = (obj.agama && typeof obj.agama === 'object' ? obj.agama : {}) as Record<string, unknown>;
  const rawKeluar = (obj.keluar && typeof obj.keluar === 'object' ? obj.keluar : {}) as Record<string, unknown>;
  const rawAbk = (obj.abk && typeof obj.abk === 'object' ? obj.abk : {}) as Record<string, unknown>;
  const rawRombel = (obj.rombel && typeof obj.rombel === 'object' ? obj.rombel : {}) as Record<string, unknown>;

  return {
    id: obj.id,
    namaSekolah: cleanedName,
    statusSekolah,
    npsn,
    noIzinOperasional,
    thPendirian,
    bulan,
    tahun,
    tanggalInput,
    kelasJenisKelamin: {
      k1: normalizeGenderCount(rawKelas.k1),
      k2: normalizeGenderCount(rawKelas.k2),
      k3: normalizeGenderCount(rawKelas.k3),
      k4: normalizeGenderCount(rawKelas.k4),
      k5: normalizeGenderCount(rawKelas.k5),
      k6: normalizeGenderCount(rawKelas.k6),
    },
    usia: {
      kurang7: normalizeGenderCount(rawUsia.kurang7),
      u8: normalizeGenderCount(rawUsia.u8),
      u9: normalizeGenderCount(rawUsia.u9),
      u10: normalizeGenderCount(rawUsia.u10),
      u11: normalizeGenderCount(rawUsia.u11),
      lebih12: normalizeGenderCount(rawUsia.lebih12),
    },
    agama: {
      islam: normalizeGenderCount(rawAgama.islam),
      kristen: normalizeGenderCount(rawAgama.kristen),
      katolik: normalizeGenderCount(rawAgama.katolik),
      hindu: normalizeGenderCount(rawAgama.hindu),
      budha: normalizeGenderCount(rawAgama.budha),
      konghucu: normalizeGenderCount(rawAgama.konghucu),
      lainnya: normalizeGenderCount(rawAgama.lainnya),
    },
    lulusanThSebelumnya: normalizeGenderCount(obj.lulusanThSebelumnya),
    melanjutkan: normalizeGenderCount(obj.melanjutkan),
    keluar: {
      mutasi: normalizeGenderCount(rawKeluar.mutasi),
      putusSekolah: normalizeGenderCount(rawKeluar.putusSekolah),
      wafat: normalizeGenderCount(rawKeluar.wafat),
      dikeluarkan: normalizeGenderCount(rawKeluar.dikeluarkan),
    },
    abk: {
      kurang7: normalizeGenderCount(rawAbk.kurang7),
      u7_12: normalizeGenderCount(rawAbk.u7_12),
      lebih12: normalizeGenderCount(rawAbk.lebih12),
    },
    rombel: {
      r1: toNonNegInt(rawRombel.r1),
      r2: toNonNegInt(rawRombel.r2),
      r3: toNonNegInt(rawRombel.r3),
      r4: toNonNegInt(rawRombel.r4),
      r5: toNonNegInt(rawRombel.r5),
      r6: toNonNegInt(rawRombel.r6),
    },
  };
}

export function sumGenderList(list: GenderCount[]): GenderCount {
  return list.reduce(
    (acc, item) => ({ l: acc.l + item.l, p: acc.p + item.p }),
    { l: 0, p: 0 }
  );
}

export function sumAsnNonAsnList(list: AsnNonAsnCount[]): AsnNonAsnCount {
  return list.reduce(
    (acc, item) => ({
      asn: { l: acc.asn.l + item.asn.l, p: acc.asn.p + item.asn.p },
      nonAsn: { l: acc.nonAsn.l + item.nonAsn.l, p: acc.nonAsn.p + item.nonAsn.p },
    }),
    emptyAsnNonAsnCount()
  );
}

export function computeDaftar1RowSubtotals(item: Omit<Daftar1Item, 'id'> | Daftar1Item) {
  const asnJml = sumGenderList([
    item.statusAsn.paruhWaktu,
    item.statusAsn.gol1,
    item.statusAsn.gol2,
    item.statusAsn.gol3,
    item.statusAsn.gol4,
  ]);
  const nonAsnJml = sumGenderList([
    item.statusNonAsn.tkk,
    item.statusNonAsn.pty,
    item.statusNonAsn.pttHonorer,
  ]);
  const agamaJml = sumGenderList([
    item.agama.islam,
    item.agama.kristen,
    item.agama.katolik,
    item.agama.hindu,
    item.agama.budha,
    item.agama.konghucu,
    item.agama.lainnya,
  ]);
  const jenisPtkJml = sumAsnNonAsnList([
    item.jenisPtk.tenagaAdministrasi,
    item.jenisPtk.penjaga,
    item.jenisPtk.pustakawan,
    item.jenisPtk.operator,
  ]);
  const pendidikanJml = sumAsnNonAsnList([
    item.pendidikan.sd,
    item.pendidikan.smp,
    item.pendidikan.sma,
    item.pendidikan.d2,
    item.pendidikan.d3,
    item.pendidikan.d4s1,
    item.pendidikan.s2,
    item.pendidikan.s3,
  ]);

  const totalTendik =
    asnJml.l + asnJml.p + nonAsnJml.l + nonAsnJml.p;

  return {
    asnJml,
    nonAsnJml,
    agamaJml,
    jenisPtkJml,
    pendidikanJml,
    totalTendik,
  };
}

export function flattenDaftar1Metrics(item: Omit<Daftar1Item, 'id'> | Daftar1Item): number[] {
  const sub = computeDaftar1RowSubtotals(item);
  const g = (c: GenderCount) => [c.l, c.p];
  const a = (c: AsnNonAsnCount) => [c.asn.l, c.asn.p, c.nonAsn.l, c.nonAsn.p];

  return [
    ...g(item.statusAsn.paruhWaktu),
    ...g(item.statusAsn.gol1),
    ...g(item.statusAsn.gol2),
    ...g(item.statusAsn.gol3),
    ...g(item.statusAsn.gol4),
    ...g(sub.asnJml),
    ...g(item.statusNonAsn.tkk),
    ...g(item.statusNonAsn.pty),
    ...g(item.statusNonAsn.pttHonorer),
    ...g(sub.nonAsnJml),
    ...g(item.agama.islam),
    ...g(item.agama.kristen),
    ...g(item.agama.katolik),
    ...g(item.agama.hindu),
    ...g(item.agama.budha),
    ...g(item.agama.konghucu),
    ...g(item.agama.lainnya),
    ...g(sub.agamaJml),
    ...a(item.jenisPtk.tenagaAdministrasi),
    ...a(item.jenisPtk.penjaga),
    ...a(item.jenisPtk.pustakawan),
    ...a(item.jenisPtk.operator),
    ...a(sub.jenisPtkJml),
    ...a(item.pendidikan.sd),
    ...a(item.pendidikan.smp),
    ...a(item.pendidikan.sma),
    ...a(item.pendidikan.d2),
    ...a(item.pendidikan.d3),
    ...a(item.pendidikan.d4s1),
    ...a(item.pendidikan.s2),
    ...a(item.pendidikan.s3),
    ...a(sub.pendidikanJml),
  ];
}

export function computeDaftar1GrandMetrics(items: Daftar1Item[]): number[] {
  const totals = new Array<number>(92).fill(0);
  for (const item of items) {
    const flat = flattenDaftar1Metrics(item);
    for (let i = 0; i < flat.length; i++) {
      totals[i] += flat[i];
    }
  }
  return totals;
}

export function computeDaftar1SiswaSubtotals(
  item: Omit<Daftar1SiswaItem, 'id'> | Daftar1SiswaItem
) {
  const kelasJml = sumGenderList([
    item.kelasJenisKelamin.k1,
    item.kelasJenisKelamin.k2,
    item.kelasJenisKelamin.k3,
    item.kelasJenisKelamin.k4,
    item.kelasJenisKelamin.k5,
    item.kelasJenisKelamin.k6,
  ]);
  const kelasTotal = kelasJml.l + kelasJml.p;

  const usiaJml = sumGenderList([
    item.usia.kurang7,
    item.usia.u8,
    item.usia.u9,
    item.usia.u10,
    item.usia.u11,
    item.usia.lebih12,
  ]);
  const usiaTotal = usiaJml.l + usiaJml.p;

  const agamaJml = sumGenderList([
    item.agama.islam,
    item.agama.kristen,
    item.agama.katolik,
    item.agama.hindu,
    item.agama.budha,
    item.agama.konghucu,
    item.agama.lainnya,
  ]);

  const keluarJml = sumGenderList([
    item.keluar.mutasi,
    item.keluar.putusSekolah,
    item.keluar.wafat,
    item.keluar.dikeluarkan,
  ]);

  const abkJml = sumGenderList([
    item.abk.kurang7,
    item.abk.u7_12,
    item.abk.lebih12,
  ]);

  const rombelJml =
    item.rombel.r1 +
    item.rombel.r2 +
    item.rombel.r3 +
    item.rombel.r4 +
    item.rombel.r5 +
    item.rombel.r6;

  return {
    kelasJml,
    kelasTotal,
    usiaJml,
    usiaTotal,
    agamaJml,
    keluarJml,
    abkJml,
    rombelJml,
  };
}

export function flattenDaftar1SiswaMetrics(
  item: Omit<Daftar1SiswaItem, 'id'> | Daftar1SiswaItem
): number[] {
  const sub = computeDaftar1SiswaSubtotals(item);
  const g = (c: GenderCount) => [c.l, c.p];

  return [
    // KELAS DAN JENIS KELAMIN (cols 7..21 -> 15)
    ...g(item.kelasJenisKelamin.k1),
    ...g(item.kelasJenisKelamin.k2),
    ...g(item.kelasJenisKelamin.k3),
    ...g(item.kelasJenisKelamin.k4),
    ...g(item.kelasJenisKelamin.k5),
    ...g(item.kelasJenisKelamin.k6),
    ...g(sub.kelasJml),
    sub.kelasTotal,
    // USIA (cols 22..36 -> 15)
    ...g(item.usia.kurang7),
    ...g(item.usia.u8),
    ...g(item.usia.u9),
    ...g(item.usia.u10),
    ...g(item.usia.u11),
    ...g(item.usia.lebih12),
    ...g(sub.usiaJml),
    sub.usiaTotal,
    // AGAMA (cols 37..52 -> 16)
    ...g(item.agama.islam),
    ...g(item.agama.kristen),
    ...g(item.agama.katolik),
    ...g(item.agama.hindu),
    ...g(item.agama.budha),
    ...g(item.agama.konghucu),
    ...g(item.agama.lainnya),
    ...g(sub.agamaJml),
    // LULUSAN & MELANJUTKAN (cols 53..56 -> 4)
    ...g(item.lulusanThSebelumnya),
    ...g(item.melanjutkan),
    // KELUAR (cols 57..66 -> 10)
    ...g(item.keluar.mutasi),
    ...g(item.keluar.putusSekolah),
    ...g(item.keluar.wafat),
    ...g(item.keluar.dikeluarkan),
    ...g(sub.keluarJml),
    // ANAK BERKEBUTUHAN KHUSUS (cols 67..74 -> 8)
    ...g(item.abk.kurang7),
    ...g(item.abk.u7_12),
    ...g(item.abk.lebih12),
    ...g(sub.abkJml),
    // ROMBEL (cols 75..81 -> 7)
    item.rombel.r1,
    item.rombel.r2,
    item.rombel.r3,
    item.rombel.r4,
    item.rombel.r5,
    item.rombel.r6,
    sub.rombelJml,
  ];
}

export function computeDaftar1SiswaGrandMetrics(items: Daftar1SiswaItem[]): number[] {
  const totals = new Array<number>(75).fill(0);
  for (const item of items) {
    const flat = flattenDaftar1SiswaMetrics(item);
    for (let i = 0; i < flat.length; i++) {
      totals[i] += flat[i];
    }
  }
  return totals;
}

export function normalizeDaftar1GuruItem(raw: unknown): Daftar1GuruItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.namaSekolah !== 'string') {
    return null;
  }

  const cleanedName = canonicalizeSchoolName(obj.namaSekolah);
  if (!cleanedName) return null;

  const targetKey = normalizeSchoolKey(cleanedName);
  const preset = DAFTAR1_SCHOOL_PRESETS.find(
    (p) => normalizeSchoolKey(p.namaSekolah) === targetKey
  );

  const statusSekolah: Daftar1SchoolStatus =
    obj.statusSekolah === 'S'
      ? 'S'
      : obj.statusSekolah === 'N'
        ? 'N'
        : preset?.statusSekolah ?? 'N';

  const npsn =
    typeof obj.npsn === 'string' && obj.npsn.trim().length > 0
      ? obj.npsn.trim()
      : preset?.npsn ?? '';

  const bulan = typeof obj.bulan === 'string' && obj.bulan.trim() ? obj.bulan.trim() : undefined;
  const tahun = typeof obj.tahun === 'string' && obj.tahun.trim() ? obj.tahun.trim() : undefined;
  const tanggalInput =
    typeof obj.tanggalInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.tanggalInput.trim())
      ? obj.tanggalInput.trim()
      : undefined;

  const rawAsn = (obj.statusAsn && typeof obj.statusAsn === 'object' ? obj.statusAsn : {}) as Record<string, unknown>;
  const rawNonAsn = (obj.statusNonAsn && typeof obj.statusNonAsn === 'object' ? obj.statusNonAsn : {}) as Record<string, unknown>;
  const rawAgama = (obj.agama && typeof obj.agama === 'object' ? obj.agama : {}) as Record<string, unknown>;
  const rawJenis = (obj.jenisPtk && typeof obj.jenisPtk === 'object' ? obj.jenisPtk : {}) as Record<string, unknown>;
  const rawPend = (obj.pendidikan && typeof obj.pendidikan === 'object' ? obj.pendidikan : {}) as Record<string, unknown>;
  const rawSert = (obj.sertifikasi && typeof obj.sertifikasi === 'object' ? obj.sertifikasi : {}) as Record<string, unknown>;

  return {
    id: obj.id,
    namaSekolah: cleanedName,
    statusSekolah,
    npsn,
    bulan,
    tahun,
    tanggalInput,
    statusAsn: {
      paruhWaktu: normalizeGenderCount(rawAsn.paruhWaktu),
      ix: normalizeGenderCount(rawAsn.ix),
      x: normalizeGenderCount(rawAsn.x),
      gol1: normalizeGenderCount(rawAsn.gol1),
      gol2: normalizeGenderCount(rawAsn.gol2),
      gol3: normalizeGenderCount(rawAsn.gol3),
      gol4: normalizeGenderCount(rawAsn.gol4),
    },
    statusNonAsn: {
      gbdtProv: normalizeGenderCount(rawNonAsn.gbdtProv),
      tkk: normalizeGenderCount(rawNonAsn.tkk),
      gty: normalizeGenderCount(rawNonAsn.gty ?? rawNonAsn.pty),
      gttHonorer: normalizeGenderCount(rawNonAsn.gttHonorer ?? rawNonAsn.pttHonorer),
    },
    agama: {
      islam: normalizeGenderCount(rawAgama.islam),
      kristen: normalizeGenderCount(rawAgama.kristen),
      katolik: normalizeGenderCount(rawAgama.katolik),
      hindu: normalizeGenderCount(rawAgama.hindu),
      budha: normalizeGenderCount(rawAgama.budha),
      konghucu: normalizeGenderCount(rawAgama.konghucu),
      lainnya: normalizeGenderCount(rawAgama.lainnya),
    },
    jenisPtk: {
      guruKelas: normalizeAsnNonAsnCount(rawJenis.guruKelas),
      pai: normalizeAsnNonAsnCount(rawJenis.pai),
      pjok: normalizeAsnNonAsnCount(rawJenis.pjok),
      bidStudiLainnya: normalizeAsnNonAsnCount(rawJenis.bidStudiLainnya),
    },
    pendidikan: {
      sma: normalizeAsnNonAsnCount(rawPend.sma),
      d2: normalizeAsnNonAsnCount(rawPend.d2),
      d3: normalizeAsnNonAsnCount(rawPend.d3),
      d4s1: normalizeAsnNonAsnCount(rawPend.d4s1),
      s2: normalizeAsnNonAsnCount(rawPend.s2),
      s3: normalizeAsnNonAsnCount(rawPend.s3),
    },
    sertifikasi: {
      guruKelas: normalizeAsnNonAsnCount(rawSert.guruKelas),
      pai: normalizeAsnNonAsnCount(rawSert.pai),
      pjok: normalizeAsnNonAsnCount(rawSert.pjok),
      bidStudiLainnya: normalizeAsnNonAsnCount(rawSert.bidStudiLainnya),
    },
  };
}

export function computeDaftar1GuruSubtotals(
  item: Omit<Daftar1GuruItem, 'id'> | Daftar1GuruItem
) {
  const asnJml = sumGenderList([
    item.statusAsn.paruhWaktu,
    item.statusAsn.ix,
    item.statusAsn.x,
    item.statusAsn.gol1,
    item.statusAsn.gol2,
    item.statusAsn.gol3,
    item.statusAsn.gol4,
  ]);
  const nonAsnJml = sumGenderList([
    item.statusNonAsn.gbdtProv,
    item.statusNonAsn.tkk,
    item.statusNonAsn.gty,
    item.statusNonAsn.gttHonorer,
  ]);
  const agamaJml = sumGenderList([
    item.agama.islam,
    item.agama.kristen,
    item.agama.katolik,
    item.agama.hindu,
    item.agama.budha,
    item.agama.konghucu,
    item.agama.lainnya,
  ]);
  const jenisPtkAsnNon = sumAsnNonAsnList([
    item.jenisPtk.guruKelas,
    item.jenisPtk.pai,
    item.jenisPtk.pjok,
    item.jenisPtk.bidStudiLainnya,
  ]);
  const jenisPtkJml: GenderCount = {
    l: jenisPtkAsnNon.asn.l + jenisPtkAsnNon.nonAsn.l,
    p: jenisPtkAsnNon.asn.p + jenisPtkAsnNon.nonAsn.p,
  };
  const pendidikanJml = sumAsnNonAsnList([
    item.pendidikan.sma,
    item.pendidikan.d2,
    item.pendidikan.d3,
    item.pendidikan.d4s1,
    item.pendidikan.s2,
    item.pendidikan.s3,
  ]);
  const sertifikasiJml = sumAsnNonAsnList([
    item.sertifikasi.guruKelas,
    item.sertifikasi.pai,
    item.sertifikasi.pjok,
    item.sertifikasi.bidStudiLainnya,
  ]);

  const totalGuru = asnJml.l + asnJml.p + nonAsnJml.l + nonAsnJml.p;

  return {
    asnJml,
    nonAsnJml,
    agamaJml,
    jenisPtkAsnNon,
    jenisPtkJml,
    pendidikanJml,
    sertifikasiJml,
    totalGuru,
  };
}

export function flattenDaftar1GuruMetrics(
  item: Omit<Daftar1GuruItem, 'id'> | Daftar1GuruItem
): number[] {
  const sub = computeDaftar1GuruSubtotals(item);
  const g = (c: GenderCount) => [c.l, c.p];
  const a = (c: AsnNonAsnCount) => [c.asn.l, c.asn.p, c.nonAsn.l, c.nonAsn.p];

  return [
    // STATUS ASN (cols 5..20 -> 16)
    ...g(item.statusAsn.paruhWaktu),
    ...g(item.statusAsn.ix),
    ...g(item.statusAsn.x),
    ...g(item.statusAsn.gol1),
    ...g(item.statusAsn.gol2),
    ...g(item.statusAsn.gol3),
    ...g(item.statusAsn.gol4),
    ...g(sub.asnJml),
    // STATUS NON ASN (cols 21..30 -> 10)
    ...g(item.statusNonAsn.gbdtProv),
    ...g(item.statusNonAsn.tkk),
    ...g(item.statusNonAsn.gty),
    ...g(item.statusNonAsn.gttHonorer),
    ...g(sub.nonAsnJml),
    // AGAMA (cols 31..46 -> 16)
    ...g(item.agama.islam),
    ...g(item.agama.kristen),
    ...g(item.agama.katolik),
    ...g(item.agama.hindu),
    ...g(item.agama.budha),
    ...g(item.agama.konghucu),
    ...g(item.agama.lainnya),
    ...g(sub.agamaJml),
    // JENIS PTK (cols 47..64 -> 18)
    ...a(item.jenisPtk.guruKelas),
    ...a(item.jenisPtk.pai),
    ...a(item.jenisPtk.pjok),
    ...a(item.jenisPtk.bidStudiLainnya),
    sub.jenisPtkJml.l,
    sub.jenisPtkJml.p,
    // PENDIDIKAN TERAKHIR (cols 65..92 -> 28)
    ...a(item.pendidikan.sma),
    ...a(item.pendidikan.d2),
    ...a(item.pendidikan.d3),
    ...a(item.pendidikan.d4s1),
    ...a(item.pendidikan.s2),
    ...a(item.pendidikan.s3),
    ...a(sub.pendidikanJml),
    // SERTIFIKASI (cols 93..112 -> 20)
    ...a(item.sertifikasi.guruKelas),
    ...a(item.sertifikasi.pai),
    ...a(item.sertifikasi.pjok),
    ...a(item.sertifikasi.bidStudiLainnya),
    ...a(sub.sertifikasiJml),
  ];
}

export function computeDaftar1GuruGrandMetrics(items: Daftar1GuruItem[]): number[] {
  const totals = new Array<number>(108).fill(0);
  for (const item of items) {
    const flat = flattenDaftar1GuruMetrics(item);
    for (let i = 0; i < flat.length; i++) {
      totals[i] += flat[i];
    }
  }
  return totals;
}
