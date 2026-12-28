import {
  parseItemDateMeta,
  type RekapPemasukanItem,
  type RekapPengeluaranItem,
} from './rekapCalculations';

export interface DuplicateTransactionGroup<T> {
  key: string;
  keep: T;
  duplicates: T[];
  allItems: T[];
}

function normalizeTextForSignature(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function getPemasukanSignature(item: RekapPemasukanItem): string {
  const datePart = parseItemDateMeta(item.tanggal).iso || normalizeTextForSignature(item.tanggal);
  const catPart = normalizeTextForSignature(item.category);
  const nominalPart = Math.round(Number(item.pemasukan) || 0);
  const ketPart = normalizeTextForSignature(item.keterangan);
  return `${datePart}|${catPart}|${nominalPart}|${ketPart}`;
}

export function getPengeluaranSignature(item: RekapPengeluaranItem): string {
  const datePart = parseItemDateMeta(item.tanggal).iso || normalizeTextForSignature(item.tanggal);
  const catPart = normalizeTextForSignature(item.category);
  const nominalPart = Math.round(Number(item.pengeluaran) || 0);
  const ketPart = normalizeTextForSignature(item.keterangan);
  return `${datePart}|${catPart}|${nominalPart}|${ketPart}`;
}

function buildDuplicateGroups<T extends { id: string }>(
  items: T[],
  getSignature: (item: T) => string,
  seedPrefix: string
): DuplicateTransactionGroup<T>[] {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const key = getSignature(item);
    const list = grouped.get(key);
    if (list) list.push(item);
    else grouped.set(key, [item]);
  }

  const results: DuplicateTransactionGroup<T>[] = [];
  for (const [key, list] of grouped.entries()) {
    if (list.length < 2) continue;
    // Prioritaskan item seed (atau yang paling awal) untuk dipertahankan,
    // sehingga salinan terbaru (in-... / out-...) terdeteksi sebagai duplikat
    // dan pengurangan saldo rekap bulanan berjalan akurat saat dihapus.
    const sorted = [...list].sort((a, b) => {
      const aSeed = a.id.startsWith(seedPrefix) ? 0 : 1;
      const bSeed = b.id.startsWith(seedPrefix) ? 0 : 1;
      if (aSeed !== bSeed) return aSeed - bSeed;
      const aTs = Number(a.id.match(/^(?:in|out)-(\d+)-/)?.[1] ?? Number.MAX_SAFE_INTEGER);
      const bTs = Number(b.id.match(/^(?:in|out)-(\d+)-/)?.[1] ?? Number.MAX_SAFE_INTEGER);
      return aTs - bTs;
    });
    results.push({
      key,
      keep: sorted[0],
      duplicates: sorted.slice(1),
      allItems: sorted,
    });
  }
  return results;
}

export function findDuplicatePemasukanGroups(
  items: RekapPemasukanItem[]
): DuplicateTransactionGroup<RekapPemasukanItem>[] {
  return buildDuplicateGroups(items, getPemasukanSignature, 'in-seed-');
}

export function findDuplicatePengeluaranGroups(
  items: RekapPengeluaranItem[]
): DuplicateTransactionGroup<RekapPengeluaranItem>[] {
  return buildDuplicateGroups(items, getPengeluaranSignature, 'out-seed-');
}
