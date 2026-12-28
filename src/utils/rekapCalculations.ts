export const MONTH_KEYS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'mei',
  'jun',
  'jul',
  'agu',
  'sep',
  'okt',
  'nov',
  'des',
] as const;

export type MonthKey = (typeof MONTH_KEYS)[number];

export const MONTH_LABELS: Record<MonthKey, string> = {
  jan: 'Jan',
  feb: 'Feb',
  mar: 'Mar',
  apr: 'Apr',
  mei: 'Mei',
  jun: 'Jun',
  jul: 'Jul',
  agu: 'Agu',
  sep: 'Sep',
  okt: 'Okt',
  nov: 'Nov',
  des: 'Des',
};

export const MONTH_FULL_LABELS: Record<MonthKey, string> = {
  jan: 'Januari',
  feb: 'Februari',
  mar: 'Maret',
  apr: 'April',
  mei: 'Mei',
  jun: 'Juni',
  jul: 'Juli',
  agu: 'Agustus',
  sep: 'September',
  okt: 'Oktober',
  nov: 'November',
  des: 'Desember',
};

export type MonthlyAmounts = Record<MonthKey, number>;

export interface RekapPemasukanItem {
  id: string;
  tanggal: string;
  category: string;
  pemasukan: number;
  keterangan: string;
}

export interface RekapPengeluaranItem {
  id: string;
  tanggal: string;
  category: string;
  pengeluaran: number;
  keterangan: string;
}

export interface RekapPenerimaanSdRow {
  id: string;
  namaSekolah: string;
  tarifBulanan: number;
  bulan: MonthlyAmounts;
  keterangan: string;
}

export interface RekapPembayaranKoranRow {
  id: string;
  namaMedia: string;
  namaPetugas?: string;
  tarifBulanan: number;
  bulan: MonthlyAmounts;
  keterangan: string;
}

export interface RekapKoranState {
  tahun: number;
  rincianPemasukan: RekapPemasukanItem[];
  rincianPengeluaran: RekapPengeluaranItem[];
  penerimaanSd: RekapPenerimaanSdRow[];
  pembayaranKoran: RekapPembayaranKoranRow[];
}

export interface RekapKoranSummary {
  totalPenerimaanSd: number; // =SUM('Rekap Penerimaan SD'!Jumlah)
  totalPembayaranKoran: number; // =SUM('Rekap Pembayaran Koran'!Jumlah)
  selisihKeseluruhan: number; // = Total Penerimaan - Total Pembayaran
  subtotalPemasukan: number; // =SUM(Rincian Pemasukan)
  subtotalPengeluaran: number; // =SUM(Rincian Pengeluaran)
  selisihRincian: number; // = Subtotal Pemasukan - Subtotal Pengeluaran
}

export function createEmptyMonthlyAmounts(): MonthlyAmounts {
  return {
    jan: 0,
    feb: 0,
    mar: 0,
    apr: 0,
    mei: 0,
    jun: 0,
    jul: 0,
    agu: 0,
    sep: 0,
    okt: 0,
    nov: 0,
    des: 0,
  };
}

export function sumMonthlyAmounts(bulan: MonthlyAmounts): number {
  return MONTH_KEYS.reduce((acc, key) => acc + (Number(bulan[key]) || 0), 0);
}

export function computeMonthlyColumnTotals(
  rows: Array<{ bulan: MonthlyAmounts }>
): { perMonth: MonthlyAmounts; grandTotal: number } {
  const perMonth = createEmptyMonthlyAmounts();
  for (const row of rows) {
    for (const key of MONTH_KEYS) {
      perMonth[key] += Number(row.bulan[key]) || 0;
    }
  }
  const grandTotal = sumMonthlyAmounts(perMonth);
  return { perMonth, grandTotal };
}

export function computeRekapKoranSummary(state: RekapKoranState): RekapKoranSummary {
  const totalPenerimaanSd = state.penerimaanSd.reduce(
    (sum, row) => sum + sumMonthlyAmounts(row.bulan),
    0
  );
  const totalPembayaranKoran = state.pembayaranKoran.reduce(
    (sum, row) => sum + sumMonthlyAmounts(row.bulan),
    0
  );
  const selisihKeseluruhan = totalPenerimaanSd - totalPembayaranKoran;

  const subtotalPemasukan = state.rincianPemasukan.reduce(
    (sum, item) => sum + (Number(item.pemasukan) || 0),
    0
  );
  const subtotalPengeluaran = state.rincianPengeluaran.reduce(
    (sum, item) => sum + (Number(item.pengeluaran) || 0),
    0
  );
  const selisihRincian = subtotalPemasukan - subtotalPengeluaran;

  return {
    totalPenerimaanSd,
    totalPembayaranKoran,
    selisihKeseluruhan,
    subtotalPemasukan,
    subtotalPengeluaran,
    selisihRincian,
  };
}

export type ArrearsStatus = 'lunas' | 'belum' | 'kurang';

export interface RowArrearsInfo {
  status: ArrearsStatus;
  tunggakan: number;
  unpaidMonths: MonthKey[];
  partialMonths: MonthKey[];
  paidMonths: MonthKey[];
}

export interface RekapArrearsSummary {
  checkMonthKeys: MonthKey[];
  unpaidRowCount: number;
  partialRowCount: number;
  arrearsRowCount: number;
  paidRowCount: number;
  totalTunggakan: number;
  byRowId: Record<string, RowArrearsInfo>;
}

export function getRekapDueMonthKeys(
  rows: Array<{ bulan: MonthlyAmounts }>,
  tahun: number,
  filterBulan: 'semua' | MonthKey = 'semua'
): MonthKey[] {
  if (filterBulan !== 'semua') {
    return [filterBulan];
  }
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  let latestActiveIdx = -1;
  MONTH_KEYS.forEach((key, idx) => {
    if (rows.some((r) => (Number(r.bulan[key]) || 0) > 0)) {
      latestActiveIdx = idx;
    }
  });

  if (tahun === currentYear) {
    latestActiveIdx = Math.max(latestActiveIdx, currentMonthIdx);
  } else if (latestActiveIdx < 0) {
    if (tahun < currentYear) {
      latestActiveIdx = MONTH_KEYS.length - 1;
    } else {
      return [];
    }
  }

  return MONTH_KEYS.slice(0, latestActiveIdx + 1);
}

export function computeRowArrears(
  row: { tarifBulanan: number; bulan: MonthlyAmounts },
  checkMonthKeys: MonthKey[]
): RowArrearsInfo {
  const tarif = Math.max(0, Number(row.tarifBulanan) || 0);
  const unpaidMonths: MonthKey[] = [];
  const partialMonths: MonthKey[] = [];
  const paidMonths: MonthKey[] = [];

  if (checkMonthKeys.length === 0 || tarif <= 0) {
    for (const k of checkMonthKeys) {
      if ((Number(row.bulan[k]) || 0) > 0) paidMonths.push(k);
    }
    return {
      status: 'lunas',
      tunggakan: 0,
      unpaidMonths,
      partialMonths,
      paidMonths,
    };
  }

  let tunggakan = 0;
  for (const key of checkMonthKeys) {
    const paid = Math.max(0, Number(row.bulan[key]) || 0);
    if (paid === 0) {
      unpaidMonths.push(key);
      tunggakan += tarif;
    } else if (paid < tarif) {
      partialMonths.push(key);
      tunggakan += tarif - paid;
    } else {
      paidMonths.push(key);
    }
  }

  let status: ArrearsStatus = 'lunas';
  if (tunggakan > 0) {
    status = unpaidMonths.length === checkMonthKeys.length ? 'belum' : 'kurang';
  }

  return {
    status,
    tunggakan,
    unpaidMonths,
    partialMonths,
    paidMonths,
  };
}

export function computeRekapArrearsSummary<
  T extends { id: string; tarifBulanan: number; bulan: MonthlyAmounts },
>(
  rows: T[],
  tahun: number,
  filterBulan: 'semua' | MonthKey = 'semua'
): RekapArrearsSummary {
  const checkMonthKeys = getRekapDueMonthKeys(rows, tahun, filterBulan);
  const byRowId: Record<string, RowArrearsInfo> = {};
  let unpaidRowCount = 0;
  let partialRowCount = 0;
  let paidRowCount = 0;
  let totalTunggakan = 0;

  for (const row of rows) {
    const info = computeRowArrears(row, checkMonthKeys);
    byRowId[row.id] = info;
    if (info.status === 'belum') unpaidRowCount += 1;
    else if (info.status === 'kurang') partialRowCount += 1;
    else paidRowCount += 1;
    totalTunggakan += info.tunggakan;
  }

  return {
    checkMonthKeys,
    unpaidRowCount,
    partialRowCount,
    arrearsRowCount: unpaidRowCount + partialRowCount,
    paidRowCount,
    totalTunggakan,
    byRowId,
  };
}

export function formatTanggalHariIndo(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const INDO_MONTH_TO_NUM: Record<string, string> = {
  januari: '01',
  februari: '02',
  maret: '03',
  april: '04',
  mei: '05',
  juni: '06',
  juli: '07',
  agustus: '08',
  september: '09',
  oktober: '10',
  november: '11',
  desember: '12',
};

export const TEXT_TO_MONTH_KEY: Record<string, MonthKey> = {
  ...Object.fromEntries(MONTH_KEYS.map((k) => [MONTH_LABELS[k].toLowerCase(), k])),
  ...Object.fromEntries(MONTH_KEYS.map((k) => [MONTH_FULL_LABELS[k].toLowerCase(), k])),
};

export function parseIndoTanggalToIso(label: string): string {
  const trimmed = label.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const cleaned = trimmed.includes(',')
    ? trimmed.slice(trimmed.indexOf(',') + 1).trim()
    : trimmed;
  const match = cleaned.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
  if (!match) return '';
  const day = match[1].padStart(2, '0');
  const monthNum = INDO_MONTH_TO_NUM[match[2].toLowerCase()];
  if (!monthNum) return '';
  return `${match[3]}-${monthNum}-${day}`;
}

export function parseMonthKeysFromText(text: string): MonthKey[] {
  const matches = Array.from(text.matchAll(/\(([^)]+)\)/g));
  if (matches.length === 0) return [];
  const found = new Set<MonthKey>();
  for (const m of matches) {
    const parts = m[1].split(/[,:\s-]+/);
    for (const part of parts) {
      const k = TEXT_TO_MONTH_KEY[part.trim().toLowerCase()];
      if (k) found.add(k);
    }
  }
  return MONTH_KEYS.filter((k) => found.has(k));
}

export function parseItemDateMeta(tanggal: string): {
  iso: string;
  year: number | null;
  monthKey: MonthKey | null;
} {
  const iso = parseIndoTanggalToIso(tanggal);
  if (!iso) return { iso: '', year: null, monthKey: null };
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { iso: '', year: null, monthKey: null };
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  return {
    iso,
    year: Number.isFinite(year) ? year : null,
    monthKey: MONTH_KEYS[monthIdx] ?? null,
  };
}

export function splitAmountAcrossMonths(
  totalAmount: number,
  months: MonthKey[],
  tarifBulanan?: number
): Partial<Record<MonthKey, number>> {
  const result: Partial<Record<MonthKey, number>> = {};
  if (months.length === 0) return result;
  const cleanTotal = Math.max(0, Math.round(totalAmount));
  if (tarifBulanan && tarifBulanan > 0 && cleanTotal === tarifBulanan * months.length) {
    for (const m of months) {
      result[m] = tarifBulanan;
    }
    return result;
  }
  const base = Math.floor(cleanTotal / months.length);
  const rem = cleanTotal - base * months.length;
  months.forEach((m, idx) => {
    result[m] = base + (idx < rem ? 1 : 0);
  });
  return result;
}
