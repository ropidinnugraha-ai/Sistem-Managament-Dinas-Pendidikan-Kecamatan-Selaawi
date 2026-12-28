import type { MediaItem, SchoolItem, Transaction } from '../types/finance';
import {
  canonicalizeSchoolName,
  getSchoolCanonicalRank,
  MASTER_KORAN_SEKOLAH,
  normalizeSchoolKey,
} from './masterKoranSekolah';
import {
  findDuplicatePemasukanGroups,
  findDuplicatePengeluaranGroups,
  getPemasukanSignature,
  getPengeluaranSignature,
  type DuplicateTransactionGroup,
} from './rekapDuplicateDetection';
import { exportRekapKoranWorkbook } from './rekapWorkbookExport';

export {
  exportRekapKoranWorkbook,
  findDuplicatePemasukanGroups,
  findDuplicatePengeluaranGroups,
  getPemasukanSignature,
  getPengeluaranSignature,
  type DuplicateTransactionGroup,
};

export const REKAP_KORAN_STORAGE_KEY = 'catatan_keuangan_rekap_koran_v1';
export const REKAP_KORAN_YEAR_MAP_KEY = 'catatan_keuangan_rekap_koran_by_year_v1';
export const REKAP_KORAN_UPDATED_EVENT = 'rekap-koran-updated';

export const AVAILABLE_REKAP_YEARS = [2024, 2025, 2026, 2027, 2028, 2029, 2030] as const;

import {
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  MONTH_LABELS,
  TEXT_TO_MONTH_KEY,
  computeMonthlyColumnTotals,
  computeRekapArrearsSummary,
  computeRekapKoranSummary,
  computeRowArrears,
  createEmptyMonthlyAmounts,
  formatTanggalHariIndo,
  getRekapDueMonthKeys,
  parseIndoTanggalToIso,
  parseItemDateMeta,
  parseMonthKeysFromText,
  splitAmountAcrossMonths,
  sumMonthlyAmounts,
  type ArrearsStatus,
  type MonthKey,
  type MonthlyAmounts,
  type RekapArrearsSummary,
  type RekapKoranState,
  type RekapKoranSummary,
  type RekapPemasukanItem,
  type RekapPembayaranKoranRow,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
  type RowArrearsInfo,
} from './rekapCalculations';

export {
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  MONTH_LABELS,
  computeMonthlyColumnTotals,
  computeRekapArrearsSummary,
  computeRekapKoranSummary,
  computeRowArrears,
  createEmptyMonthlyAmounts,
  formatTanggalHariIndo,
  getRekapDueMonthKeys,
  parseIndoTanggalToIso,
  parseItemDateMeta,
  parseMonthKeysFromText,
  splitAmountAcrossMonths,
  sumMonthlyAmounts,
  type ArrearsStatus,
  type MonthKey,
  type MonthlyAmounts,
  type RekapArrearsSummary,
  type RekapKoranState,
  type RekapKoranSummary,
  type RekapPemasukanItem,
  type RekapPembayaranKoranRow,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
  type RowArrearsInfo,
};

// Data referensi tepat dari file Buku_Penerimaan_Pembayaran_Koran.csv (61 baris pemasukan, total Rp22.140.000)
const SEED_RINCIAN_PEMASUKAN: Array<[string, string, number, string]> = [
  ['Jumat, 14 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 3 Samida'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Cigawir'],
  ['Selasa, 18 Agustus 2026', 'Koran 5 Bulan', 925000, 'SDN 2 Cigawir'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Pelitaasih'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 2 Cirapuhan'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 3 Cirapuhan'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Putrajawa'],
  ['Selasa, 18 Agustus 2026', 'Koran 6 Bulan', 1110000, 'SDN 2 Putrajawa'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 3 Selaawi'],
  ['Selasa, 18 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 4 Putrajawa'],
  ['Rabu, 19 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Samida'],
  ['Rabu, 19 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 2 Selaawi'],
  ['Kamis, 30 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 3 Cigawir'],
  ['Kamis, 30 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 2 Mekarsari'],
  ['Kamis, 30 Agustus 2026', 'Koran 2 Bulan', 370000, 'SDN 2 Samida'],
  ['Kamis, 30 Agustus 2026', 'Koran 2 Bulan', 320000, 'SDN 4 Pelitaasih'],
  ['Senin, 31 Agustus 2026', 'Koran 2 Bulan', 360000, 'SDN 6 Cirapuhan'],
  ['Selasa, 1 September 2026', 'Koran 6 Bulan', 1100000, 'SDN 4 Cirapuhan'],
  ['Selasa, 1 September 2026', 'Koran 6 Bulan', 1100000, 'SDN 5 Cirapuhan'],
  ['Kamis, 3 September 2026', 'Koran 3 Bulan', 560000, 'SDN 3 Putrajawa'],
  ['Jumat, 4 September 2026', 'Koran 1 Bulan', 160000, 'SDN 4 Putrajawa'],
  ['Jumat, 4 September 2026', 'Koran 1 Bulan', 185000, 'SDN 1 Pelitaasih'],
  ['Senin, 7 September 2026', 'Koran 1 Bulan', 185000, 'SDN 3 Cirapuhan'],
  ['Senin, 7 September 2026', 'Koran 3 Bulan', 500000, 'SDN 3 Pelitaasih (sisa 20 Ribu)'],
  ['Senin, 7 September 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Mekarsari'],
  ['Jumat, 11 September 2026', 'Koran 1 Bulan', 185000, 'SDN 2 Samida'],
  ['Kamis, 17 September 2026', 'Koran 1 Bulan', 185000, 'SDN 1 Putrajawa'],
  ['Kamis, 24 September 2026', 'Koran 1 Bulan', 160000, 'SDN 4 Pelitaasih'],
  ['Kamis, 1 Oktober 2026', 'Koran 4 Bulan', 740000, 'SDN 2 Selaawi'],
  ['Kamis, 1 Oktober 2026', 'Koran 1 Bulan', 185000, 'SDN 2 Mekarsari'],
  ['Jumat, 2 Oktober 2026', 'Koran 1 Bulan', 160000, 'SDN 4 Putrajawa'],
  ['Senin, 5 Oktober 2026', 'Koran 3 Bulan', 555000, 'SDN 1 Cirapuhan'],
  ['Senin, 5 Oktober 2026', 'Koran 3 Bulan', 555000, 'SDN 3 Selaawi'],
  ['Senin, 5 Oktober 2026', 'Koran 2 Bulan', 370000, 'SDN 2 Cirapuhan'],
  ['Selasa, 6 Oktober 2026', 'Koran 1 Bulan', 185000, 'SDN 2 Samida'],
  ['Selasa, 6 Oktober 2026', 'Koran 1 Bulan', 185000, 'SDN 3 Cigawir'],
  ['Jumat, 9 Oktober 2026', 'Koran 4 Bulan', 740000, 'SDN 1 Selaawi'],
  ['Jumat, 9 Oktober 2026', 'Koran 1 Bulan', 185000, 'SDN 1 Pelitaasih'],
  ['Senin, 12 Oktober 2026', 'Koran 4 Bulan', 640000, 'SDN 2 Pelitaasih'],
  ['Senin, 12 Oktober 2026', 'Koran 2 Bulan', 370000, 'SDN 6 Cirapuhan'],
  ['Rabu, 14 Oktober 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Samida'],
  ['Kamis, 15 Oktober 2026', 'Koran 1 Bulan', 185000, 'SDN 2 Mekarsari'],
  ['Jumat, 16 Oktober 2026', 'Koran 2 Bulan', 370000, 'SDN 1 Cigawir'],
  ['Jumat, 16 Oktober 2026', 'Koran 1 Bulan', 160000, 'SDN 4 Pelitaasih'],
  ['Senin, 2 November 2026', 'Koran 1 Bulan', 185000, 'SDN 1 Putrajawa'],
  ['Rabu, 4 November 2026', 'Koran 1 Bulan', 185000, 'SDN 3 Cigawir'],
  ['Rabu, 4 November 2026', 'Koran 1 Bulan', 160000, 'SDN 4 Putrajawa'],
  ['Kamis, 5 November 2026', 'Koran 2 Bulan (Nov-Des)', 370000, 'SDN 1 Mekarsari'],
  ['Kamis, 5 November 2026', 'Koran 2 Bulan (Okt-Nov)', 320000, 'SDN 4 Mekarsari'],
  ['Kamis, 5 November 2026', 'Koran Desember', 185000, 'SDN 2 Samida'],
  ['Kamis, 5 November 2026', 'Koran November', 185000, 'SDN 1 Pelitaasih'],
  ['Jumat, 6 November 2026', 'Koran 2 Bulan (Okt-Nov)', 370000, 'SDN 1 Cirapuhan'],
  ['Senin, 9 November 2026', 'Koran November', 185000, 'SDN 1 Selaawi'],
  ['Senin, 9 November 2026', 'Koran November', 185000, 'SDN 3 Samida'],
  ['Senin, 9 November 2026', 'Koran November', 185000, 'SDN 2 Cirapuhan'],
  ['Selasa, 10 November 2026', 'Koran November', 160000, 'SDN 4 Pelitaasih'],
  ['Kamis, 19 November 2026', 'Koran November', 185000, 'SDN 2 Mekarsari'],
  ['Rabu, 3 Desember 2026', 'Koran Desember', 185000, 'SDN 2 Samida'],
  ['Rabu, 3 Desember 2026', 'Koran Desember', 185000, 'SDN 1 Cirapuhan'],
  ['Rabu, 3 Desember 2026', 'Koran Desember', 185000, 'SDN 1 Putrajawa'],
  ['Rabu, 3 Desember 2026', 'Koran Desember', 555000, 'SDN 3 Cirapuhan'],
];

// Data referensi tepat dari file Buku_Penerimaan_Pembayaran_Koran.csv (60 baris pengeluaran, total Rp20.635.000)
const SEED_RINCIAN_PENGELUARAN: Array<[string, string, number, string]> = [
  ['Selasa, 18 Agustus 2026', 'Pembayaran Galura', 100000, '2 Bulan'],
  ['Rabu, 19 Agustus 2026', 'Silaturahmi', 100000, 'Ajo dan Undang'],
  ['Rabu, 19 Agustus 2026', 'Pembayaran Medicom', 60000, '2 Bulan'],
  ['Rabu, 19 Agustus 2026', 'Pembayaran Suara Pendidikan', 60000, '2 Bulan'],
  ['Kamis, 20 Agustus 2026', 'Pembayaran Bhineka Karya', 600000, '3 Bulan'],
  ['Kamis, 20 Agustus 2026', 'Silaturahmi', 100000, ''],
  ['Kamis, 20 Agustus 2026', 'Pembayaran Jurnal Media', 1080000, '2 Bulan'],
  ['Kamis, 20 Agustus 2026', 'Pembayaran Teropong', 1200000, '3 Bulan'],
  ['Kamis, 20 Agustus 2026', 'Admin TF Teropong', 16000, ''],
  ['Jumat, 21 Agustus 2026', 'Silaturahmi', 100000, ''],
  ['Jumat, 21 Agustus 2026', 'Pembayaran Locus', 250000, '1 Bulan'],
  ['Jumat, 21 Agustus 2026', 'Admin TF Locus', 25000, ''],
  ['Senin, 24 Agustus 2026', 'Pembayaran Radar Garut', 1030000, '2 Bulan'],
  ['Senin, 24 Agustus 2026', 'Pembayaran Garut Pos', 800000, '2 Bulan'],
  ['Senin, 24 Agustus 2026', 'Admin TF Garut Pos', 10000, ''],
  ['Rabu, 26 Agustus 2026', 'Pembayaran Mangle', 1200000, '2 Bulan'],
  ['Kamis, 27 Agustus 2026', 'Silaturahmi', 100000, ''],
  ['Selasa, 1 September 2026', 'Pembayaran Garut Express', 476000, '1 Bulan'],
  ['Selasa, 1 September 2026', 'Pembayaran Kandaga', 714000, '1 Bulan'],
  ['Selasa, 1 September 2026', 'Adm TF Garut Express dan Kandaga', 7000, ''],
  ['Kamis, 3 September 2026', 'Pembayaran Bhineka Karya', 600000, '3 Bulan'],
  ['Jumat, 4 September 2026', 'Silaturahmi', 100000, ''],
  ['Senin, 7 September 2026', 'Silaturahmi', 75000, ''],
  ['Selasa, 8 September 2026', 'Pembayaran Jurnal Media', 540000, '1 Bulan'],
  ['Selasa, 8 September 2026', 'Pembayaran Garut Express dan Kandaga', 1190000, '1 Bulan'],
  ['Selasa, 8 September 2026', 'Pembayaran Teropong', 400000, '1 Bulan'],
  ['Selasa, 8 September 2026', 'Adm Transfer', 10000, ''],
  ['Selasa, 8 September 2026', 'Pembayaran Radar Garut', 515000, '1 Bulan'],
  ['Selasa, 8 September 2026', 'Pembayaran Garut Pos', 400000, '1 Bulan'],
  ['Rabu, 9 September 2026', 'Pembayaran Mangle', 600000, '1 Bulan'],
  ['Rabu, 9 September 2026', 'Adm Transfer', 7000, ''],
  ['Kamis, 10 September 2026', 'Pembayaran Medicom', 30000, '1 Bulan'],
  ['Kamis, 10 September 2026', 'Pembayaran Suara Pendidikan', 30000, '1 Bulan'],
  ['Senin, 14 September 2026', 'Pembayaran Galura', 50000, '1 Bulan'],
  ['Jumat, 9 Oktober 2026', 'Silaturahmi', 100000, ''],
  ['Senin, 12 Oktober 2026', 'Pembayaran Jurnal Media', 540000, '1 Bulan'],
  ['Senin, 12 Oktober 2026', 'Pembayaran Radar Garut', 515000, '1 Bulan'],
  ['Senin, 12 Oktober 2026', 'Pembayaran Galura', 50000, '1 Bulan'],
  ['Senin, 12 Oktober 2026', 'Silaturahmi', 100000, 'Ajo dan Undang'],
  ['Senin, 12 Oktober 2026', 'Pembayaran Garut Pos', 400000, '1 Bulan'],
  ['Senin, 12 Oktober 2026', 'Adm TF', 10000, ''],
  ['Senin, 12 Oktober 2026', 'Pembayaran Mangle', 600000, '1 Bulan'],
  ['Senin, 12 Oktober 2026', 'Pembayaran Kandaga', 714000, '1 Bulan'],
  ['Senin, 12 Oktober 2026', 'Pembayaran Garut Express', 476000, '1 Bulan'],
  ['Selasa, 13 Oktober 2026', 'Pembayaran Locus', 250000, '1 Bulan'],
  ['Senin, 19 Oktober 2026', 'Pembayaran Suara Pendidikan', 30000, '1 Bulan'],
  ['Selasa, 20 Oktober 2026', 'Pembayaran Medicom', 30000, '1 Bulan'],
  ['Kamis, 5 November 2026', 'Pembayaran Medicom', 30000, '1 Bulan (November)'],
  ['Senin, 9 November 2026', 'Pembayaran Locus', 250000, '1 Bulan (November)'],
  ['Selasa, 10 November 2026', 'Adm TF', 10000, ''],
  ['Selasa, 10 November 2026', 'Pembayaran Kandaga', 714000, '1 Bulan (November)'],
  ['Selasa, 10 November 2026', 'Pembayaran Garut Express', 476000, '1 Bulan (November)'],
  ['Selasa, 10 November 2026', 'Pembayaran Garut Pos', 400000, '1 Bulan (November)'],
  ['Selasa, 10 November 2026', 'Pembayaran Teropong', 400000, '1 Bulan (November)'],
  ['Selasa, 10 November 2026', 'Pembayaran Jurnal Media', 540000, '1 Bulan (November)'],
  ['Rabu, 11 November 2026', 'Pembayaran Radar Garut', 515000, '1 Bulan (November)'],
  ['Rabu, 11 November 2026', 'Pembayaran Galura', 50000, '1 Bulan (November)'],
  ['Rabu, 11 November 2026', 'Silaturahmi', 250000, ''],
  ['Kamis, 12 November 2026', 'Pembayaran Mangle', 600000, '1 Bulan (November)'],
  ['Kamis, 12 November 2026', 'Adm TF', 10000, ''],
];

export const CANONICAL_MEDIA_ORDER = [
  'Jurnal Media',
  'Radar Garut',
  'Garut Pos',
  'Garut Express',
  'Kandaga',
  'Mangle',
  'Bhineka Karya',
  'Teropong',
  'Locus',
  'Suara Pendidikan',
  'Medicom',
  'Galura',
  'Silaturahmi',
  'Adm Transfer',
] as const;

const CANONICAL_MEDIA_RANK = new Map<string, number>(
  CANONICAL_MEDIA_ORDER.map((name, idx) => [name.toLowerCase(), idx])
);

const MEDIA_ALIAS_MAP: Record<string, string> = {
  'jurnal media': 'Jurnal Media',
  'radar garut': 'Radar Garut',
  'garut pos': 'Garut Pos',
  'garut express': 'Garut Express',
  kandaga: 'Kandaga',
  mangle: 'Mangle',
  'bhineka karya': 'Bhineka Karya',
  'bhinneka karya': 'Bhineka Karya',
  teropong: 'Teropong',
  locus: 'Locus',
  'suara pendidikan': 'Suara Pendidikan',
  medicom: 'Medicom',
  medikom: 'Medicom',
  galura: 'Galura',
  silaturahmi: 'Silaturahmi',
  silaturahami: 'Silaturahmi',
  'silaturahmi & koordinasi media': 'Silaturahmi',
  'silaturahmi dan koordinasi media': 'Silaturahmi',
  'silaturahmi koordinasi media': 'Silaturahmi',
  'adm transfer': 'Adm Transfer',
  'admin transfer': 'Adm Transfer',
  'adm tf': 'Adm Transfer',
  'admin tf': 'Adm Transfer',
  'biaya admin transfer & operasional lainnya': 'Adm Transfer',
  'biaya admin transfer dan operasional lainnya': 'Adm Transfer',
  'biaya admin transfer': 'Adm Transfer',
};

export function canonicalizeMediaName(rawName: string): string {
  const cleaned = rawName.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return MEDIA_ALIAS_MAP[cleaned.toLowerCase()] ?? cleaned;
}

export function getMediaCanonicalRank(name: string): number {
  const canonical = canonicalizeMediaName(name).toLowerCase();
  const rank = CANONICAL_MEDIA_RANK.get(canonical);
  return rank !== undefined ? rank : Number.MAX_SAFE_INTEGER;
}

export function sortPembayaranKoranRows(
  rows: RekapPembayaranKoranRow[]
): RekapPembayaranKoranRow[] {
  const deduped: RekapPembayaranKoranRow[] = [];
  const indexByKey = new Map<string, number>();

  for (const row of rows) {
    const canonicalName = canonicalizeMediaName(row.namaMedia);
    const normalizedRow: RekapPembayaranKoranRow = {
      ...row,
      namaMedia: canonicalName,
      bulan: normalizeMonthly(row.bulan),
    };
    const key = canonicalName.toLowerCase();
    if (!key) {
      deduped.push(normalizedRow);
      continue;
    }
    const existingIdx = indexByKey.get(key);
    if (existingIdx !== undefined) {
      const existing = deduped[existingIdx];
      const mergedBulan = createEmptyMonthlyAmounts();
      for (const mKey of MONTH_KEYS) {
        mergedBulan[mKey] = (existing.bulan[mKey] || 0) + (normalizedRow.bulan[mKey] || 0);
      }
      deduped[existingIdx] = {
        ...existing,
        namaPetugas: existing.namaPetugas?.trim() || normalizedRow.namaPetugas?.trim() || '',
        tarifBulanan:
          existing.tarifBulanan > 0 ? existing.tarifBulanan : normalizedRow.tarifBulanan,
        bulan: mergedBulan,
        keterangan: existing.keterangan?.trim() || normalizedRow.keterangan?.trim() || '',
      };
    } else {
      indexByKey.set(key, deduped.length);
      deduped.push(normalizedRow);
    }
  }

  return deduped
    .map((row, idx) => ({ row, idx, rank: getMediaCanonicalRank(row.namaMedia) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
    .map((entry) => entry.row);
}

export function sortMediaItems(items: MediaItem[]): MediaItem[] {
  const deduped: MediaItem[] = [];
  const indexByKey = new Map<string, number>();

  for (const item of items) {
    const canonicalName = canonicalizeMediaName(item.nama);
    if (!canonicalName) continue;
    const key = canonicalName.toLowerCase();
    const existingIdx = indexByKey.get(key);
    if (existingIdx !== undefined) {
      if (item.nominal > 0) {
        deduped[existingIdx] = { nama: canonicalName, nominal: item.nominal };
      }
    } else {
      indexByKey.set(key, deduped.length);
      deduped.push({ nama: canonicalName, nominal: item.nominal });
    }
  }

  return deduped
    .map((item, idx) => ({ item, idx, rank: getMediaCanonicalRank(item.nama) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
    .map((entry) => entry.item);
}

export function sortPenerimaanSdRows(
  rows: RekapPenerimaanSdRow[]
): RekapPenerimaanSdRow[] {
  const deduped: RekapPenerimaanSdRow[] = [];
  const indexByKey = new Map<string, number>();

  for (const row of rows) {
    const canonicalName = canonicalizeSchoolName(row.namaSekolah);
    const normalizedRow: RekapPenerimaanSdRow = {
      ...row,
      namaSekolah: canonicalName,
      bulan: normalizeMonthly(row.bulan),
    };
    const key = normalizeSchoolKey(canonicalName);
    if (!key) {
      deduped.push(normalizedRow);
      continue;
    }
    const existingIdx = indexByKey.get(key);
    if (existingIdx !== undefined) {
      const existing = deduped[existingIdx];
      const mergedBulan = createEmptyMonthlyAmounts();
      for (const mKey of MONTH_KEYS) {
        mergedBulan[mKey] = (existing.bulan[mKey] || 0) + (normalizedRow.bulan[mKey] || 0);
      }
      deduped[existingIdx] = {
        ...existing,
        tarifBulanan:
          existing.tarifBulanan > 0 ? existing.tarifBulanan : normalizedRow.tarifBulanan,
        bulan: mergedBulan,
        keterangan: existing.keterangan?.trim() || normalizedRow.keterangan?.trim() || '',
      };
    } else {
      indexByKey.set(key, deduped.length);
      deduped.push(normalizedRow);
    }
  }

  return deduped
    .map((row, idx) => ({ row, idx, rank: getSchoolCanonicalRank(row.namaSekolah) }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
    .map((entry) => entry.row);
}

// Media/Koran referensi dengan total keseluruhan tepat Rp64.680.000
const SEED_MEDIA_KORAN: Array<{
  namaMedia: string;
  tarifBulanan: number;
  monthsActive: number;
  extraDes?: number;
  keterangan: string;
}> = [
  { namaMedia: 'Jurnal Media', tarifBulanan: 540000, monthsActive: 12, keterangan: 'Media Cetak' },
  { namaMedia: 'Radar Garut', tarifBulanan: 515000, monthsActive: 12, keterangan: 'Koran Harian' },
  { namaMedia: 'Garut Pos', tarifBulanan: 400000, monthsActive: 12, keterangan: 'Media Daerah' },
  { namaMedia: 'Garut Express', tarifBulanan: 476000, monthsActive: 12, keterangan: 'Media Lokal' },
  { namaMedia: 'Kandaga', tarifBulanan: 714000, monthsActive: 12, keterangan: 'Koran Daerah' },
  { namaMedia: 'Mangle', tarifBulanan: 600000, monthsActive: 12, keterangan: 'Majalah Sunda' },
  { namaMedia: 'Bhineka Karya', tarifBulanan: 200000, monthsActive: 12, keterangan: 'Paket Triwulan' },
  { namaMedia: 'Teropong', tarifBulanan: 400000, monthsActive: 12, keterangan: 'Media Berita' },
  { namaMedia: 'Locus', tarifBulanan: 250000, monthsActive: 12, keterangan: 'Tabloid Pendidikan' },
  { namaMedia: 'Suara Pendidikan', tarifBulanan: 30000, monthsActive: 12, keterangan: 'Media Pendidikan' },
  { namaMedia: 'Medicom', tarifBulanan: 30000, monthsActive: 12, keterangan: 'Media Pendidikan' },
  { namaMedia: 'Galura', tarifBulanan: 50000, monthsActive: 12, keterangan: 'Koran Mingguan' },
  {
    namaMedia: 'Silaturahmi',
    tarifBulanan: 1000000,
    monthsActive: 12,
    keterangan: 'Operasional koordinasi media & Ajo/Undang',
  },
  {
    namaMedia: 'Adm Transfer',
    tarifBulanan: 185000,
    monthsActive: 12,
    keterangan: 'Admin bank & kekurangan periode sebelumnya',
  },
];

function fillMonths(tarif: number, activeCount: number): MonthlyAmounts {
  const result = createEmptyMonthlyAmounts();
  MONTH_KEYS.forEach((key, idx) => {
    result[key] = idx < activeCount ? tarif : 0;
  });
  return result;
}

export function createSeedRekapKoranState(): RekapKoranState {
  // 22 SD @ Rp185.000 × (20 SD * 11 bln + 2 SD * 12 bln = 244 bln) = Rp45.140.000
  // 5 SD  @ Rp160.000 × (3 SD * 7 bln + 2 SD * 6 bln = 33 bln)   = Rp5.280.000
  // Total Penerimaan SD = Rp50.420.000 (tepat sama dengan Total Penerimaan pada CSV referensi!)
  let idx185 = 0;
  let idx160 = 0;
  const penerimaanSd: RekapPenerimaanSdRow[] = MASTER_KORAN_SEKOLAH.map((school, idx) => {
    const isSwasta =
      school.nama === 'SD Linzani Selaawi' || school.nama === 'SD Aisyiyah Selaawi';
    let activeMonths = 0;
    if (!isSwasta) {
      if (school.nominal === 185000) {
        activeMonths = idx185 < 2 ? 12 : 11;
        idx185++;
      } else {
        activeMonths = idx160 < 3 ? 7 : 6;
        idx160++;
      }
    }
    return {
      id: `sd-seed-${idx + 1}`,
      namaSekolah: school.nama,
      tarifBulanan: school.nominal,
      bulan: fillMonths(school.nominal, activeMonths),
      keterangan:
        school.nama === 'SDN 3 Pelitaasih'
          ? 'Tarif Rp160.000/bln'
          : `Tarif Rp${school.nominal.toLocaleString('id-ID')}/bln`,
    };
  });

  // Total Pembayaran Koran = Rp50.460.000 + Rp12.000.000 + Rp2.220.000 = Rp64.680.000 (tepat sama dengan CSV!)
  const pembayaranKoran: RekapPembayaranKoranRow[] = SEED_MEDIA_KORAN.map((item, idx) => ({
    id: `koran-seed-${idx + 1}`,
    namaMedia: item.namaMedia,
    namaPetugas: '',
    tarifBulanan: item.tarifBulanan,
    bulan: fillMonths(item.tarifBulanan, item.monthsActive),
    keterangan: item.keterangan,
  }));

  const rincianPemasukan: RekapPemasukanItem[] = SEED_RINCIAN_PEMASUKAN.map(
    ([tanggal, category, pemasukan, keterangan], idx) => ({
      id: `in-seed-${idx + 1}`,
      tanggal,
      category,
      pemasukan,
      keterangan,
    })
  );

  const rincianPengeluaran: RekapPengeluaranItem[] = SEED_RINCIAN_PENGELUARAN.map(
    ([tanggal, category, pengeluaran, keterangan], idx) => ({
      id: `out-seed-${idx + 1}`,
      tanggal,
      category,
      pengeluaran,
      keterangan,
    })
  );

  return {
    tahun: 2026,
    rincianPemasukan,
    rincianPengeluaran,
    penerimaanSd,
    pembayaranKoran,
  };
}

function normalizeMonthly(raw: unknown): MonthlyAmounts {
  const out = createEmptyMonthlyAmounts();
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const key of MONTH_KEYS) {
    const val = Number(obj[key]);
    out[key] = Number.isFinite(val) && val >= 0 ? Math.round(val) : 0;
  }
  return out;
}

export function normalizeRekapKoranState(
  parsed: Partial<RekapKoranState>,
  fallbackYear: number = 2026
): RekapKoranState {
  const seed = createSeedRekapKoranState();
  const tahun =
    typeof parsed.tahun === 'number' && Number.isFinite(parsed.tahun)
      ? parsed.tahun
      : fallbackYear;

  const rincianPemasukan: RekapPemasukanItem[] = Array.isArray(parsed.rincianPemasukan)
    ? parsed.rincianPemasukan
        .filter((i): i is RekapPemasukanItem => Boolean(i && typeof i === 'object'))
        .map((i, idx) => ({
          id: typeof i.id === 'string' ? i.id : `in-${idx}`,
          tanggal: typeof i.tanggal === 'string' ? i.tanggal : '',
          category: typeof i.category === 'string' ? i.category : '',
          pemasukan: Number.isFinite(Number(i.pemasukan)) ? Math.max(0, Number(i.pemasukan)) : 0,
          keterangan: typeof i.keterangan === 'string' ? i.keterangan : '',
        }))
    : tahun === 2026
      ? seed.rincianPemasukan
      : [];

  const rincianPengeluaran: RekapPengeluaranItem[] = Array.isArray(parsed.rincianPengeluaran)
    ? parsed.rincianPengeluaran
        .filter((i): i is RekapPengeluaranItem => Boolean(i && typeof i === 'object'))
        .map((i, idx) => ({
          id: typeof i.id === 'string' ? i.id : `out-${idx}`,
          tanggal: typeof i.tanggal === 'string' ? i.tanggal : '',
          category: typeof i.category === 'string' ? i.category : '',
          pengeluaran: Number.isFinite(Number(i.pengeluaran))
            ? Math.max(0, Number(i.pengeluaran))
            : 0,
          keterangan: typeof i.keterangan === 'string' ? i.keterangan : '',
        }))
    : tahun === 2026
      ? seed.rincianPengeluaran
      : [];

  const rawPenerimaanSd: RekapPenerimaanSdRow[] = Array.isArray(parsed.penerimaanSd)
    ? parsed.penerimaanSd
        .filter((i): i is RekapPenerimaanSdRow => Boolean(i && typeof i === 'object'))
        .map((i, idx) => ({
          id: typeof i.id === 'string' ? i.id : `sd-${idx}`,
          namaSekolah: typeof i.namaSekolah === 'string' ? i.namaSekolah : '',
          tarifBulanan: Number.isFinite(Number(i.tarifBulanan))
            ? Math.max(0, Number(i.tarifBulanan))
            : 0,
          bulan: normalizeMonthly(i.bulan),
          keterangan: typeof i.keterangan === 'string' ? i.keterangan : '',
        }))
    : seed.penerimaanSd.map((r) => ({ ...r, bulan: createEmptyMonthlyAmounts() }));

  const penerimaanSd = sortPenerimaanSdRows(rawPenerimaanSd);

  const rawPembayaranKoran: RekapPembayaranKoranRow[] = Array.isArray(parsed.pembayaranKoran)
    ? parsed.pembayaranKoran
        .filter((i): i is RekapPembayaranKoranRow => Boolean(i && typeof i === 'object'))
        .map((i, idx) => ({
          id: typeof i.id === 'string' ? i.id : `koran-${idx}`,
          namaMedia: typeof i.namaMedia === 'string' ? i.namaMedia : '',
          namaPetugas: typeof i.namaPetugas === 'string' ? i.namaPetugas.trim() : '',
          tarifBulanan: Number.isFinite(Number(i.tarifBulanan))
            ? Math.max(0, Number(i.tarifBulanan))
            : 0,
          bulan: normalizeMonthly(i.bulan),
          keterangan: typeof i.keterangan === 'string' ? i.keterangan : '',
        }))
    : seed.pembayaranKoran.map((r) => ({ ...r, bulan: createEmptyMonthlyAmounts() }));

  const pembayaranKoran = sortPembayaranKoranRows(rawPembayaranKoran);

  return {
    tahun,
    rincianPemasukan,
    rincianPengeluaran,
    penerimaanSd,
    pembayaranKoran,
  };
}

let memoryActiveRekapState: RekapKoranState | null = null;
let memoryRekapYearMap: Record<string, RekapKoranState> | null = null;
let rekapDbPersister:
  | ((active: RekapKoranState, yearMap: Record<string, RekapKoranState>) => void)
  | null = null;

export function registerRekapIndexedDbSync(
  persister: (active: RekapKoranState, yearMap: Record<string, RekapKoranState>) => void
): void {
  rekapDbPersister = persister;
}

function safeWriteLocalStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore localStorage quota error; in-memory + IndexedDB still hold canonical data
  }
}

function safeRemoveLocalStorage(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

function loadYearMap(): Record<string, RekapKoranState> {
  if (memoryRekapYearMap !== null) {
    return { ...memoryRekapYearMap };
  }
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(REKAP_KORAN_YEAR_MAP_KEY)
        : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<RekapKoranState>> | null;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, RekapKoranState> = {};
    for (const [key, val] of Object.entries(parsed)) {
      const y = Number(key);
      if (val && typeof val === 'object' && Number.isFinite(y)) {
        out[key] = normalizeRekapKoranState(val, y);
      }
    }
    memoryRekapYearMap = out;
    return { ...out };
  } catch {
    return {};
  }
}

function saveYearMap(map: Record<string, RekapKoranState>): void {
  memoryRekapYearMap = { ...map };
  if (rekapDbPersister) {
    // IndexedDB holds the canonical multi-year map; avoid duplicating all years in 5MB localStorage.
    safeRemoveLocalStorage(REKAP_KORAN_YEAR_MAP_KEY);
    return;
  }
  safeWriteLocalStorage(REKAP_KORAN_YEAR_MAP_KEY, JSON.stringify(map));
}

function notifyRekapUpdated(source: 'local' | 'restore'): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(REKAP_KORAN_UPDATED_EVENT, { detail: { source } })
    );
  }
}

export function hydrateRekapKoranFromDB(
  dbActive: RekapKoranState | null,
  dbYearMap: Record<string, RekapKoranState> | null
): { active: RekapKoranState; yearMap: Record<string, RekapKoranState>; restoredFromDb: boolean } {
  const localMap = loadYearMap();
  const normalizedDbMap: Record<string, RekapKoranState> = {};
  if (dbYearMap && typeof dbYearMap === 'object') {
    for (const [key, val] of Object.entries(dbYearMap)) {
      const y = Number(key);
      if (val && typeof val === 'object' && Number.isFinite(y)) {
        normalizedDbMap[key] = normalizeRekapKoranState(val, y);
      }
    }
  }

  const hasDbData =
    Boolean(dbActive && typeof dbActive === 'object') ||
    Object.keys(normalizedDbMap).length > 0;

  if (hasDbData) {
    const mergedMap: Record<string, RekapKoranState> = {
      ...localMap,
      ...normalizedDbMap,
    };
    const resolvedActive = dbActive
      ? normalizeRekapKoranState(dbActive, dbActive.tahun || 2026)
      : mergedMap[String(loadRekapKoranState().tahun)] ??
        Object.values(mergedMap).sort((a, b) => b.tahun - a.tahun)[0] ??
        createSeedRekapKoranState();
    mergedMap[String(resolvedActive.tahun)] = resolvedActive;

    memoryActiveRekapState = resolvedActive;
    memoryRekapYearMap = mergedMap;
    safeWriteLocalStorage(REKAP_KORAN_STORAGE_KEY, JSON.stringify(resolvedActive));
    if (rekapDbPersister) {
      rekapDbPersister(resolvedActive, mergedMap);
      safeRemoveLocalStorage(REKAP_KORAN_YEAR_MAP_KEY);
    } else {
      safeWriteLocalStorage(REKAP_KORAN_YEAR_MAP_KEY, JSON.stringify(mergedMap));
    }
    notifyRekapUpdated('restore');
    return { active: resolvedActive, yearMap: mergedMap, restoredFromDb: true };
  }

  const currentActive = loadRekapKoranState();
  const currentMap = loadYearMap();
  currentMap[String(currentActive.tahun)] = currentActive;
  memoryActiveRekapState = currentActive;
  memoryRekapYearMap = currentMap;
  return { active: currentActive, yearMap: currentMap, restoredFromDb: false };
}

export function loadRekapKoranState(): RekapKoranState {
  if (memoryActiveRekapState) {
    return memoryActiveRekapState;
  }
  try {
    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(REKAP_KORAN_STORAGE_KEY)
        : null;
    if (!raw) {
      const seed = createSeedRekapKoranState();
      saveRekapKoranState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<RekapKoranState> | null;
    if (!parsed || typeof parsed !== 'object') {
      const seed = createSeedRekapKoranState();
      saveRekapKoranState(seed);
      return seed;
    }

    const normalized = normalizeRekapKoranState(parsed, 2026);
    memoryActiveRekapState = normalized;
    const map = loadYearMap();
    if (!map[String(normalized.tahun)]) {
      map[String(normalized.tahun)] = normalized;
      saveYearMap(map);
      rekapDbPersister?.(normalized, map);
    }
    return normalized;
  } catch {
    return createSeedRekapKoranState();
  }
}

export function loadAllRekapKoranStates(): RekapKoranState[] {
  const active = loadRekapKoranState();
  const map = loadYearMap();
  map[String(active.tahun)] = active;
  return Object.values(map).sort((a, b) => b.tahun - a.tahun);
}

export function loadRekapKoranStateForYear(
  year: number,
  template?: RekapKoranState,
  isScoped: boolean = false
): RekapKoranState {
  const active = loadRekapKoranState();
  const map = loadYearMap();
  map[String(active.tahun)] = active;

  const existing = map[String(year)];
  if (existing) {
    saveRekapKoranState(existing);
    return existing;
  }

  let fresh: RekapKoranState;
  if (year === 2026 && !isScoped) {
    fresh = createSeedRekapKoranState();
  } else {
    const base = template ?? active;
    fresh = {
      tahun: year,
      rincianPemasukan: [],
      rincianPengeluaran: [],
      penerimaanSd: sortPenerimaanSdRows(
        base.penerimaanSd.map((row, idx) => ({
          id: `sd-${year}-${idx + 1}`,
          namaSekolah: row.namaSekolah,
          tarifBulanan: row.tarifBulanan,
          bulan: createEmptyMonthlyAmounts(),
          keterangan: row.keterangan,
        }))
      ),
      pembayaranKoran: isScoped
        ? []
        : sortPembayaranKoranRows(
            base.pembayaranKoran.map((row, idx) => ({
              id: `koran-${year}-${idx + 1}`,
              namaMedia: row.namaMedia,
              namaPetugas: row.namaPetugas ?? '',
              tarifBulanan: row.tarifBulanan,
              bulan: createEmptyMonthlyAmounts(),
              keterangan: row.keterangan,
            }))
          ),
    };
  }

  saveRekapKoranState(fresh);
  return fresh;
}

export function saveRekapKoranState(state: RekapKoranState): void {
  const orderedState: RekapKoranState = {
    ...state,
    penerimaanSd: sortPenerimaanSdRows(state.penerimaanSd),
    pembayaranKoran: sortPembayaranKoranRows(state.pembayaranKoran),
  };
  memoryActiveRekapState = orderedState;
  const map = loadYearMap();
  map[String(orderedState.tahun)] = orderedState;
  saveYearMap(map);
  safeWriteLocalStorage(REKAP_KORAN_STORAGE_KEY, JSON.stringify(orderedState));
  rekapDbPersister?.(orderedState, map);
  notifyRekapUpdated('local');
}

export function applyRekapKoranStatesFromBackup(
  states: RekapKoranState[],
  preferredActiveYear?: number,
  options?: { replaceEmpty?: boolean }
): void {
  if (states.length === 0) {
    if (options?.replaceEmpty) {
      const emptyState: RekapKoranState = {
        tahun: preferredActiveYear ?? 2026,
        rincianPemasukan: [],
        rincianPengeluaran: [],
        penerimaanSd: [],
        pembayaranKoran: [],
      };
      const emptyMap: Record<string, RekapKoranState> = {};
      memoryActiveRekapState = emptyState;
      saveYearMap(emptyMap);
      safeWriteLocalStorage(REKAP_KORAN_STORAGE_KEY, JSON.stringify(emptyState));
      rekapDbPersister?.(emptyState, emptyMap);
      notifyRekapUpdated('restore');
    }
    return;
  }
  const map: Record<string, RekapKoranState> = {};
  for (const st of states) {
    map[String(st.tahun)] = normalizeRekapKoranState(st, st.tahun);
  }
  saveYearMap(map);

  const currentActive = loadRekapKoranState();
  const targetYear =
    preferredActiveYear && map[String(preferredActiveYear)]
      ? preferredActiveYear
      : map[String(currentActive.tahun)]
        ? currentActive.tahun
        : states[0].tahun;

  const nextActive = map[String(targetYear)] ?? states[0];
  if (nextActive) {
    memoryActiveRekapState = nextActive;
    safeWriteLocalStorage(REKAP_KORAN_STORAGE_KEY, JSON.stringify(nextActive));
    rekapDbPersister?.(nextActive, map);
  }

  notifyRekapUpdated('restore');
}

export function syncSchoolInRekapKoranStorage(
  oldName: string,
  newName: string,
  nominal?: number,
  upsertIfMissing: boolean = false
): void {
  const cleanedNew = canonicalizeSchoolName(newName);
  const newKey = normalizeSchoolKey(cleanedNew);
  const oldKey = normalizeSchoolKey(oldName || cleanedNew);
  if (!newKey) return;

  const updateStateRowList = (
    state: RekapKoranState,
    allowInsert: boolean
  ): { next: RekapKoranState; changed: boolean } => {
    let changed = false;
    let matched = false;
    const nextSd = state.penerimaanSd.map((row) => {
      const rowKey = normalizeSchoolKey(row.namaSekolah);
      if (rowKey !== oldKey && rowKey !== newKey) return row;
      matched = true;
      let rowChanged = false;
      const nextRow: RekapPenerimaanSdRow = { ...row };
      if (row.namaSekolah !== cleanedNew) {
        nextRow.namaSekolah = cleanedNew;
        rowChanged = true;
      }
      if (typeof nominal === 'number' && Number.isFinite(nominal) && nominal > 0) {
        if (nextRow.tarifBulanan !== nominal) {
          nextRow.tarifBulanan = nominal;
          if (!nextRow.keterangan || /^Tarif Rp[\d.]+\/bln$/i.test(nextRow.keterangan.trim())) {
            nextRow.keterangan = `Tarif Rp${nominal.toLocaleString('id-ID')}/bln`;
          }
          rowChanged = true;
        }
      }
      if (rowChanged) changed = true;
      return nextRow;
    });

    if (!matched && allowInsert) {
      const tarif = typeof nominal === 'number' && nominal > 0 ? nominal : 185000;
      nextSd.push({
        id: `sd-sync-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        namaSekolah: cleanedNew,
        tarifBulanan: tarif,
        bulan: createEmptyMonthlyAmounts(),
        keterangan: `Tarif Rp${tarif.toLocaleString('id-ID')}/bln`,
      });
      changed = true;
    }

    return {
      next: changed ? { ...state, penerimaanSd: sortPenerimaanSdRows(nextSd) } : state,
      changed,
    };
  };

  let anyChanged = false;
  const active = loadRekapKoranState();
  const activeResult = updateStateRowList(active, upsertIfMissing);
  const nextActive = activeResult.next;
  if (activeResult.changed) {
    memoryActiveRekapState = nextActive;
    safeWriteLocalStorage(REKAP_KORAN_STORAGE_KEY, JSON.stringify(nextActive));
    anyChanged = true;
  }

  const map = loadYearMap();
  let mapChanged = false;
  for (const [yearKey, yearState] of Object.entries(map)) {
    const res = updateStateRowList(yearState, false);
    if (res.changed) {
      map[yearKey] = res.next;
      mapChanged = true;
      anyChanged = true;
    }
  }
  if (activeResult.changed) {
    map[String(nextActive.tahun)] = nextActive;
    mapChanged = true;
  }
  if (mapChanged) {
    saveYearMap(map);
  }
  if (anyChanged) {
    rekapDbPersister?.(nextActive, map);
    notifyRekapUpdated('local');
  }
}


export function findMatchingMediaForCategory(
  category: string,
  pembayaranKoran: RekapPembayaranKoranRow[]
): RekapPembayaranKoranRow | null {
  const catLower = category.replace(/\s+/g, ' ').trim().toLowerCase();
  if (!catLower) return null;

  // Prioritaskan kecocokan untuk Adm Transfer / Admin TF agar "Admin TF Teropong" dll.
  // masuk ke baris Adm Transfer dan tidak salah menempel ke media lain.
  if (
    /\badm(?:in)?\s*(?:tf|transfer)\b/i.test(catLower) ||
    catLower.includes('biaya admin transfer')
  ) {
    return (
      pembayaranKoran.find(
        (m) => canonicalizeMediaName(m.namaMedia).toLowerCase() === 'adm transfer'
      ) ?? null
    );
  }

  // Tangani variasi ejaan lama seperti "Medikom" -> "Medicom" dan "Silaturahami" -> "Silaturahmi"
  if (/\bsilaturah?mi\b/i.test(catLower)) {
    const silaturahmiRow = pembayaranKoran.find(
      (m) => canonicalizeMediaName(m.namaMedia).toLowerCase() === 'silaturahmi'
    );
    if (silaturahmiRow) return silaturahmiRow;
  }

  if (/\bmedik?com\b|\bmedikom\b/i.test(catLower)) {
    const medicomRow = pembayaranKoran.find(
      (m) => canonicalizeMediaName(m.namaMedia).toLowerCase() === 'medicom'
    );
    if (medicomRow) return medicomRow;
  }

  const sortedCandidates = [...pembayaranKoran].sort(
    (a, b) => b.namaMedia.trim().length - a.namaMedia.trim().length
  );
  return (
    sortedCandidates.find((m) => {
      const mLower = m.namaMedia.trim().toLowerCase();
      const canonicalLower = canonicalizeMediaName(m.namaMedia).toLowerCase();
      return (
        (mLower.length > 0 && catLower.includes(mLower)) ||
        (canonicalLower.length > 0 && catLower.includes(canonicalLower))
      );
    }) ?? null
  );
}

export function applyMediaPaymentTransaction(
  state: RekapKoranState,
  params: {
    editingId?: string | null;
    tanggalInput: string;
    mediaId: string;
    selectedMonths: MonthKey[];
    manualCategory: string;
    amount: number;
    keterangan: string;
  }
): RekapKoranState {
  const formattedTanggal = /^\d{4}-\d{2}-\d{2}$/.test(params.tanggalInput.trim())
    ? formatTanggalHariIndo(params.tanggalInput.trim())
    : params.tanggalInput.trim();
  const val = Math.max(0, Math.round(params.amount));
  const ketLabel = params.keterangan.trim();

  let nextKoran = state.pembayaranKoran.map((row) => ({
    ...row,
    bulan: { ...row.bulan },
  }));

  // Jika sedang mengedit transaksi yang sebelumnya sudah terakumulasi ke media, kurangi dulu kontribusi lamanya
  if (params.editingId) {
    const prevItem = state.rincianPengeluaran.find((i) => i.id === params.editingId);
    if (prevItem && !prevItem.id.startsWith('out-seed-')) {
      const prevMedia = findMatchingMediaForCategory(prevItem.category, nextKoran);
      let prevMonths = parseMonthKeysFromText(prevItem.category);
      if (prevMonths.length === 0) {
        prevMonths = parseMonthKeysFromText(prevItem.keterangan);
      }
      if (prevMedia && prevMonths.length > 0) {
        const prevAlloc = splitAmountAcrossMonths(
          prevItem.pengeluaran,
          prevMonths,
          prevMedia.tarifBulanan
        );
        nextKoran = nextKoran.map((row) => {
          if (row.id !== prevMedia.id) return row;
          const nextBulan = { ...row.bulan };
          for (const mKey of prevMonths) {
            nextBulan[mKey] = Math.max(0, (nextBulan[mKey] || 0) - (prevAlloc[mKey] || 0));
          }
          return { ...row, bulan: nextBulan };
        });
      }
    }
  }

  let categoryLabel = params.manualCategory.trim();

  if (params.mediaId !== '__manual__') {
    const targetMedia = nextKoran.find((m) => m.id === params.mediaId);
    if (targetMedia && params.selectedMonths.length > 0) {
      const monthNames = params.selectedMonths.map((k) => MONTH_LABELS[k]).join(', ');
      categoryLabel = `Pembayaran ${targetMedia.namaMedia} (${params.selectedMonths.length} Bln: ${monthNames})`;
      const addAlloc = splitAmountAcrossMonths(
        val,
        params.selectedMonths,
        targetMedia.tarifBulanan
      );
      nextKoran = nextKoran.map((row) => {
        if (row.id !== targetMedia.id) return row;
        const nextBulan = { ...row.bulan };
        for (const mKey of params.selectedMonths) {
          nextBulan[mKey] = (nextBulan[mKey] || 0) + (addAlloc[mKey] || 0);
        }
        return { ...row, bulan: nextBulan };
      });
    }
  }

  const nextRincian: RekapPengeluaranItem[] = params.editingId
    ? state.rincianPengeluaran.map((item) =>
        item.id === params.editingId
          ? {
              ...item,
              tanggal: formattedTanggal,
              category: categoryLabel,
              pengeluaran: val,
              keterangan: ketLabel,
            }
          : item
      )
    : [
        {
          id: `out-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          tanggal: formattedTanggal,
          category: categoryLabel,
          pengeluaran: val,
          keterangan: ketLabel,
        },
        ...state.rincianPengeluaran,
      ];

  return {
    ...state,
    rincianPengeluaran: nextRincian,
    pembayaranKoran: nextKoran,
  };
}

export function deletePengeluaranTransaction(
  state: RekapKoranState,
  id: string
): RekapKoranState {
  const targetItem = state.rincianPengeluaran.find((i) => i.id === id);
  const nextRincian = state.rincianPengeluaran.filter((i) => i.id !== id);
  let nextKoran = state.pembayaranKoran;

  if (targetItem && !targetItem.id.startsWith('out-seed-')) {
    const linkedMedia = findMatchingMediaForCategory(
      targetItem.category,
      state.pembayaranKoran
    );
    let linkedMonths = parseMonthKeysFromText(targetItem.category);
    if (linkedMonths.length === 0) {
      linkedMonths = parseMonthKeysFromText(targetItem.keterangan);
    }
    if (linkedMedia && linkedMonths.length > 0) {
      const alloc = splitAmountAcrossMonths(
        targetItem.pengeluaran,
        linkedMonths,
        linkedMedia.tarifBulanan
      );
      nextKoran = state.pembayaranKoran.map((row) => {
        if (row.id !== linkedMedia.id) return row;
        const nextBulan = { ...row.bulan };
        for (const mKey of linkedMonths) {
          nextBulan[mKey] = Math.max(0, (nextBulan[mKey] || 0) - (alloc[mKey] || 0));
        }
        return { ...row, bulan: nextBulan };
      });
    }
  }

  return {
    ...state,
    rincianPengeluaran: nextRincian,
    pembayaranKoran: nextKoran,
  };
}

export interface MediaMonthTransactionDetail {
  item: RekapPengeluaranItem;
  allocatedAmount: number;
  isoDate: string;
}

export function buildMediaMonthlyTransactionIndex(
  state: RekapKoranState
): Record<string, MediaMonthTransactionDetail[]> {
  const index: Record<string, MediaMonthTransactionDetail[]> = {};

  for (const item of state.rincianPengeluaran) {
    const media = findMatchingMediaForCategory(item.category, state.pembayaranKoran);
    if (!media) continue;

    const dateMeta = parseItemDateMeta(item.tanggal);

    let months = parseMonthKeysFromText(item.category);
    if (months.length === 0) {
      months = parseMonthKeysFromText(item.keterangan);
    }
    if (months.length === 0 && dateMeta.monthKey) {
      months = [dateMeta.monthKey];
    }
    if (months.length === 0) continue;

    const alloc = splitAmountAcrossMonths(item.pengeluaran, months, media.tarifBulanan);
    for (const mKey of months) {
      const key = `${media.id}:${mKey}`;
      if (!index[key]) index[key] = [];
      index[key].push({
        item,
        allocatedAmount: alloc[mKey] ?? 0,
        isoDate: dateMeta.iso,
      });
    }
  }

    for (const key of Object.keys(index)) {
    index[key].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  }

  return index;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractStandaloneMonthKeys(text: string): MonthKey[] {
  const tokens = text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];
  const found = new Set<MonthKey>();
  for (const tok of tokens) {
    const k = TEXT_TO_MONTH_KEY[tok];
    if (k) found.add(k);
  }
  return MONTH_KEYS.filter((k) => found.has(k));
}

function textMatchesSchool(haystackLower: string, schoolLower: string): boolean {
  if (!haystackLower || !schoolLower) return false;
  const boundaryRe = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(schoolLower)}(?:$|[^a-z0-9])`);
  if (boundaryRe.test(haystackLower)) return true;
  return haystackLower.includes(schoolLower);
}

export function doesTextMatchSchoolName(
  category: string,
  keterangan: string,
  schoolName: string
): boolean {
  const canonical = canonicalizeSchoolName(schoolName);
  const targetLower = canonical.toLowerCase();
  if (!targetLower) return false;
  const catLower = category.replace(/\s+/g, ' ').trim().toLowerCase();
  const ketLower = keterangan.replace(/\s+/g, ' ').trim().toLowerCase();
  const boundaryRe = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(targetLower)}(?:$|[^a-z0-9])`);
  if (boundaryRe.test(catLower) || boundaryRe.test(ketLower)) return true;
  const rawLower = schoolName.replace(/\s+/g, ' ').trim().toLowerCase();
  if (rawLower && rawLower !== targetLower) {
    const rawRe = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(rawLower)}(?:$|[^a-z0-9])`);
    if (rawRe.test(catLower) || rawRe.test(ketLower)) return true;
  }
  return false;
}

export function findMatchingSdForText(
  category: string,
  keterangan: string,
  penerimaanSd: RekapPenerimaanSdRow[]
): RekapPenerimaanSdRow | null {
  const catLower = category.trim().toLowerCase();
  const ketLower = keterangan.trim().toLowerCase();
  if (!catLower && !ketLower) return null;

  const sortedCandidates = [...penerimaanSd].sort(
    (a, b) => b.namaSekolah.trim().length - a.namaSekolah.trim().length
  );

  const exactMatch =
    sortedCandidates.find((sd) => {
      const sdLower = sd.namaSekolah.trim().toLowerCase();
      return (
        sdLower.length > 0 &&
        (textMatchesSchool(catLower, sdLower) || textMatchesSchool(ketLower, sdLower))
      );
    }) ?? null;
  if (exactMatch) return exactMatch;

  if (/\bsd\s+linzani\b/i.test(catLower) || /\bsd\s+linzani\b/i.test(ketLower)) {
    const linzani = sortedCandidates.find(
      (sd) => normalizeSchoolKey(sd.namaSekolah) === 'sd linzani selaawi'
    );
    if (linzani) return linzani;
  }
  if (/\bsd\s+aisyiyah\b/i.test(catLower) || /\bsd\s+aisyiyah\b/i.test(ketLower)) {
    const aisyiyah = sortedCandidates.find(
      (sd) => normalizeSchoolKey(sd.namaSekolah) === 'sd aisyiyah selaawi'
    );
    if (aisyiyah) return aisyiyah;
  }

  return null;
}

function extractSdMonthKeys(
  item: Pick<RekapPemasukanItem, 'category' | 'keterangan' | 'tanggal'>,
  matchedSd?: RekapPenerimaanSdRow | null
): MonthKey[] {
  let months = parseMonthKeysFromText(item.category);
  if (months.length === 0) {
    let cleanedCat = item.category;
    if (matchedSd?.namaSekolah.trim()) {
      cleanedCat = cleanedCat.replace(
        new RegExp(escapeRegExp(matchedSd.namaSekolah.trim()), 'gi'),
        ' '
      );
    }
    months = extractStandaloneMonthKeys(cleanedCat);
  }
  if (months.length === 0) {
    months = parseMonthKeysFromText(item.keterangan);
  }
  if (months.length === 0) {
    const dateMeta = parseItemDateMeta(item.tanggal);
    if (dateMeta.monthKey) months = [dateMeta.monthKey];
  }
  return months;
}

export function applySdPaymentTransaction(
  state: RekapKoranState,
  params: {
    editingId?: string | null;
    tanggalInput: string;
    schoolId: string;
    selectedMonths: MonthKey[];
    manualCategory: string;
    amount: number;
    keterangan: string;
  }
): RekapKoranState {
  const formattedTanggal = /^\d{4}-\d{2}-\d{2}$/.test(params.tanggalInput.trim())
    ? formatTanggalHariIndo(params.tanggalInput.trim())
    : params.tanggalInput.trim();
  const val = Math.max(0, Math.round(params.amount));
  const ketLabel = params.keterangan.trim();

  let nextSd = state.penerimaanSd.map((row) => ({
    ...row,
    bulan: { ...row.bulan },
  }));

  if (params.editingId) {
    const prevItem = state.rincianPemasukan.find((i) => i.id === params.editingId);
    if (prevItem && !prevItem.id.startsWith('in-seed-')) {
      const prevSd = findMatchingSdForText(prevItem.category, prevItem.keterangan, nextSd);
      const prevMonths = extractSdMonthKeys(prevItem, prevSd);
      if (prevSd && prevMonths.length > 0) {
        const prevAlloc = splitAmountAcrossMonths(
          prevItem.pemasukan,
          prevMonths,
          prevSd.tarifBulanan
        );
        nextSd = nextSd.map((row) => {
          if (row.id !== prevSd.id) return row;
          const nextBulan = { ...row.bulan };
          for (const mKey of prevMonths) {
            nextBulan[mKey] = Math.max(0, (nextBulan[mKey] || 0) - (prevAlloc[mKey] || 0));
          }
          return { ...row, bulan: nextBulan };
        });
      }
    }
  }

  let categoryLabel = params.manualCategory.trim();

  if (params.schoolId !== '__manual__') {
    const targetSd = nextSd.find((s) => s.id === params.schoolId);
    if (targetSd && params.selectedMonths.length > 0) {
      const monthNames = params.selectedMonths.map((k) => MONTH_LABELS[k]).join(', ');
      categoryLabel = `${targetSd.namaSekolah} — Koran ${params.selectedMonths.length} Bln (${monthNames})`;
      const addAlloc = splitAmountAcrossMonths(
        val,
        params.selectedMonths,
        targetSd.tarifBulanan
      );
      nextSd = nextSd.map((row) => {
        if (row.id !== targetSd.id) return row;
        const nextBulan = { ...row.bulan };
        for (const mKey of params.selectedMonths) {
          nextBulan[mKey] = (nextBulan[mKey] || 0) + (addAlloc[mKey] || 0);
        }
        return { ...row, bulan: nextBulan };
      });
    }
  }

  const nextRincian: RekapPemasukanItem[] = params.editingId
    ? state.rincianPemasukan.map((item) =>
        item.id === params.editingId
          ? {
              ...item,
              tanggal: formattedTanggal,
              category: categoryLabel,
              pemasukan: val,
              keterangan: ketLabel,
            }
          : item
      )
    : [
        {
          id: `in-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          tanggal: formattedTanggal,
          category: categoryLabel,
          pemasukan: val,
          keterangan: ketLabel,
        },
        ...state.rincianPemasukan,
      ];

  return {
    ...state,
    rincianPemasukan: nextRincian,
    penerimaanSd: nextSd,
  };
}

export function deletePemasukanTransaction(
  state: RekapKoranState,
  id: string
): RekapKoranState {
  const targetItem = state.rincianPemasukan.find((i) => i.id === id);
  const nextRincian = state.rincianPemasukan.filter((i) => i.id !== id);
  let nextSd = state.penerimaanSd;

  if (targetItem && !targetItem.id.startsWith('in-seed-')) {
    const linkedSd = findMatchingSdForText(
      targetItem.category,
      targetItem.keterangan,
      state.penerimaanSd
    );
    let linkedMonths = parseMonthKeysFromText(targetItem.category);
    if (linkedMonths.length === 0) {
      linkedMonths = parseMonthKeysFromText(targetItem.keterangan);
    }
    if (linkedSd && linkedMonths.length > 0) {
      const alloc = splitAmountAcrossMonths(
        targetItem.pemasukan,
        linkedMonths,
        linkedSd.tarifBulanan
      );
      nextSd = state.penerimaanSd.map((row) => {
        if (row.id !== linkedSd.id) return row;
        const nextBulan = { ...row.bulan };
        for (const mKey of linkedMonths) {
          nextBulan[mKey] = Math.max(0, (nextBulan[mKey] || 0) - (alloc[mKey] || 0));
        }
        return { ...row, bulan: nextBulan };
      });
    }
  }

  return {
    ...state,
    rincianPemasukan: nextRincian,
    penerimaanSd: nextSd,
  };
}

export interface SdMonthTransactionDetail {
  item: RekapPemasukanItem;
  allocatedAmount: number;
  isoDate: string;
}

export function buildSdMonthlyTransactionIndex(
  state: RekapKoranState
): Record<string, SdMonthTransactionDetail[]> {
  const index: Record<string, SdMonthTransactionDetail[]> = {};

  for (const item of state.rincianPemasukan) {
    const sd = findMatchingSdForText(item.category, item.keterangan, state.penerimaanSd);
    if (!sd) continue;

    const dateMeta = parseItemDateMeta(item.tanggal);
    const months = extractSdMonthKeys(item, sd);
    if (months.length === 0) continue;

    const alloc = splitAmountAcrossMonths(item.pemasukan, months, sd.tarifBulanan);
    for (const mKey of months) {
      const key = `${sd.id}:${mKey}`;
      if (!index[key]) index[key] = [];
      index[key].push({
        item,
        allocatedAmount: alloc[mKey] ?? 0,
        isoDate: dateMeta.iso,
      });
    }
  }

  for (const key of Object.keys(index)) {
    index[key].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  }

  return index;
}

export function syncBukuKasToRekapState(
  current: RekapKoranState,
  transactions: Transaction[],
  schools: SchoolItem[],
  mediaList: MediaItem[]
): { nextState: RekapKoranState; syncedCount: number } {
  const nextSd = current.penerimaanSd.map((r) => ({
    ...r,
    bulan: { ...r.bulan },
  }));
  const nextKoran = current.pembayaranKoran.map((r) => ({
    ...r,
    bulan: { ...r.bulan },
  }));

  // Pastikan semua sekolah & media terdaftar ada barisnya
  for (const s of schools) {
    const canonicalName = canonicalizeSchoolName(s.nama);
    const schoolKey = normalizeSchoolKey(canonicalName);
    const exists = nextSd.some((r) => normalizeSchoolKey(r.namaSekolah) === schoolKey);
    if (!exists && canonicalName) {
      nextSd.push({
        id: `sd-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        namaSekolah: canonicalName,
        tarifBulanan: s.nominal,
        bulan: createEmptyMonthlyAmounts(),
        keterangan: `Tarif Rp${s.nominal.toLocaleString('id-ID')}/bln`,
      });
    }
  }
  for (const m of mediaList) {
    const canonicalName = canonicalizeMediaName(m.nama);
    const exists = nextKoran.some(
      (r) =>
        canonicalizeMediaName(r.namaMedia).toLowerCase() === canonicalName.toLowerCase()
    );
    if (!exists) {
      nextKoran.push({
        id: `koran-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        namaMedia: canonicalName,
        namaPetugas: '',
        tarifBulanan: m.nominal,
        bulan: createEmptyMonthlyAmounts(),
        keterangan: '',
      });
    }
  }

  let syncedCount = 0;

  // Reset lalu isi dari transaksi Buku Kas yang punya sekolah / media jika tersedia
  const txMasukSekolah = transactions.filter((t) => t.jenis === 'masuk' && t.sekolah);
  const txKeluarMedia = transactions.filter((t) => t.jenis === 'keluar' && t.media);

  if (txMasukSekolah.length > 0) {
    for (const row of nextSd) {
      row.bulan = createEmptyMonthlyAmounts();
    }
    for (const tx of txMasukSekolah) {
      const txSchoolKey = normalizeSchoolKey(tx.sekolah ?? '');
      const target = nextSd.find((r) => normalizeSchoolKey(r.namaSekolah) === txSchoolKey);
      if (!target) continue;
      const monthKeys =
        tx.selectedMonthKeys && tx.selectedMonthKeys.length > 0
          ? tx.selectedMonthKeys
          : [tx.tanggal.slice(0, 7)];
      const perPart = Math.round(tx.nominal / monthKeys.length);
      for (const ym of monthKeys) {
        const mNum = Number(ym.slice(5, 7));
        const key = MONTH_KEYS[mNum - 1];
        if (key) {
          target.bulan[key] += perPart;
        }
      }
      syncedCount++;
    }
  }

  if (txKeluarMedia.length > 0) {
    for (const row of nextKoran) {
      row.bulan = createEmptyMonthlyAmounts();
    }
    for (const tx of txKeluarMedia) {
      const txMediaKey = canonicalizeMediaName(tx.media ?? '').toLowerCase();
      const target = nextKoran.find(
        (r) => canonicalizeMediaName(r.namaMedia).toLowerCase() === txMediaKey
      );
      if (!target) continue;
      const monthKeys =
        tx.selectedMonthKeys && tx.selectedMonthKeys.length > 0
          ? tx.selectedMonthKeys
          : [tx.tanggal.slice(0, 7)];
      const perPart = Math.round(tx.nominal / monthKeys.length);
      for (const ym of monthKeys) {
        const mNum = Number(ym.slice(5, 7));
        const key = MONTH_KEYS[mNum - 1];
        if (key) {
          target.bulan[key] += perPart;
        }
      }
      syncedCount++;
    }
  }

  // Tambahkan rincian transaksi dari Buku Kas jika ada
  const existingKeys = new Set(
    [
      ...current.rincianPemasukan.map((i) => `in|${i.tanggal}|${i.category}|${i.pemasukan}|${i.keterangan}`),
      ...current.rincianPengeluaran.map((i) => `out|${i.tanggal}|${i.category}|${i.pengeluaran}|${i.keterangan}`),
    ]
  );

  const nextIn = [...current.rincianPemasukan];
  const nextOut = [...current.rincianPengeluaran];

  for (const tx of transactions) {
    const tglLabel = formatTanggalHariIndo(tx.tanggal);
    if (tx.jenis === 'masuk') {
      const ket = tx.sekolah ? `${tx.sekolah}${tx.keterangan ? ` - ${tx.keterangan}` : ''}` : tx.keterangan;
      const key = `in|${tglLabel}|${tx.kategori}|${tx.nominal}|${ket}`;
      if (!existingKeys.has(key)) {
        nextIn.push({
          id: `in-bk-${tx.id}`,
          tanggal: tglLabel,
          category: tx.kategori,
          pemasukan: tx.nominal,
          keterangan: ket,
        });
        existingKeys.add(key);
        syncedCount++;
      }
    } else {
      const ket = tx.media ? `${tx.media}${tx.keterangan ? ` - ${tx.keterangan}` : ''}` : tx.keterangan;
      const key = `out|${tglLabel}|${tx.kategori}|${tx.nominal}|${ket}`;
      if (!existingKeys.has(key)) {
        nextOut.push({
          id: `out-bk-${tx.id}`,
          tanggal: tglLabel,
          category: tx.kategori,
          pengeluaran: tx.nominal,
          keterangan: ket,
        });
        existingKeys.add(key);
        syncedCount++;
      }
    }
  }

  return {
    nextState: {
      ...current,
      rincianPemasukan: nextIn,
      rincianPengeluaran: nextOut,
      penerimaanSd: sortPenerimaanSdRows(nextSd),
      pembayaranKoran: sortPembayaranKoranRows(nextKoran),
    },
    syncedCount,
  };
}


export function deletePemasukanTransactionsBatch(
  state: RekapKoranState,
  ids: string[]
): RekapKoranState {
  const uniqueIds = Array.from(new Set(ids));
  return uniqueIds.reduce((acc, id) => deletePemasukanTransaction(acc, id), state);
}

export function deletePengeluaranTransactionsBatch(
  state: RekapKoranState,
  ids: string[]
): RekapKoranState {
  const uniqueIds = Array.from(new Set(ids));
  return uniqueIds.reduce((acc, id) => deletePengeluaranTransaction(acc, id), state);
}

export interface SchoolPaymentTransactionItem {
  id: string;
  tanggal: string;
  isoDate: string;
  bulanKey: MonthKey;
  nominal: number;
  keterangan: string;
  category: string;
}

export interface SchoolPaymentRecord {
  tahun: number;
  schoolKey: string;
  namaSekolah: string;
  tarifBulanan: number;
  bulan: MonthlyAmounts;
  keterangan: string;
  transactions: SchoolPaymentTransactionItem[];
}

export function buildSchoolPaymentRecordsFromRekapState(
  state: RekapKoranState
): SchoolPaymentRecord[] {
  const txIndex = buildSdMonthlyTransactionIndex(state);
  const results: SchoolPaymentRecord[] = [];

  for (const row of state.penerimaanSd) {
    const namaSekolah = canonicalizeSchoolName(row.namaSekolah);
    const schoolKey = normalizeSchoolKey(namaSekolah);
    if (!namaSekolah || !schoolKey) continue;

    const transactions: SchoolPaymentTransactionItem[] = [];
    for (const mKey of MONTH_KEYS) {
      const details = txIndex[`${row.id}:${mKey}`] ?? [];
      for (const detail of details) {
        transactions.push({
          id: `${detail.item.id}:${mKey}`,
          tanggal: detail.item.tanggal || '',
          isoDate: detail.isoDate || '',
          bulanKey: mKey,
          nominal: Math.max(0, Math.round(detail.allocatedAmount || 0)),
          keterangan: detail.item.keterangan || '',
          category: detail.item.category || '',
        });
      }
    }

    transactions.sort(
      (a, b) =>
        b.isoDate.localeCompare(a.isoDate) ||
        MONTH_KEYS.indexOf(b.bulanKey) - MONTH_KEYS.indexOf(a.bulanKey)
    );

    results.push({
      tahun: state.tahun,
      schoolKey,
      namaSekolah,
      tarifBulanan: Math.max(0, Math.round(row.tarifBulanan || 0)),
      bulan: { ...createEmptyMonthlyAmounts(), ...row.bulan },
      keterangan: row.keterangan || '',
      transactions,
    });
  }

  return results;
}

export function buildSchoolPaymentRecordsForSchool(
  states: RekapKoranState[],
  assignedSchool: string
): SchoolPaymentRecord[] {
  const targetKey = normalizeSchoolKey(canonicalizeSchoolName(assignedSchool));
  if (!targetKey) return [];

  const records: SchoolPaymentRecord[] = [];
  for (const state of states) {
    const fromYear = buildSchoolPaymentRecordsFromRekapState(state);
    const matched = fromYear.find((r) => r.schoolKey === targetKey);
    if (matched) {
      records.push(matched);
    }
  }

  return records.sort((a, b) => b.tahun - a.tahun);
}


