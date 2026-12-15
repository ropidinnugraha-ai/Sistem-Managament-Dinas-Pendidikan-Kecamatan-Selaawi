import type { SchoolItem } from '../types/finance';

export const CANONICAL_SCHOOL_ORDER: readonly string[] = [
  'SDN 1 Selaawi',
  'SDN 2 Selaawi',
  'SDN 3 Selaawi',
  'SDN 1 Cirapuhan',
  'SDN 2 Cirapuhan',
  'SDN 3 Cirapuhan',
  'SDN 4 Cirapuhan',
  'SDN 5 Cirapuhan',
  'SDN 6 Cirapuhan',
  'SDN 1 Samida',
  'SDN 2 Samida',
  'SDN 3 Samida',
  'SDN 1 Putrajawa',
  'SDN 2 Putrajawa',
  'SDN 3 Putrajawa',
  'SDN 4 Putrajawa',
  'SDN 1 Cigawir',
  'SDN 2 Cigawir',
  'SDN 3 Cigawir',
  'SDN 1 Mekarsari',
  'SDN 2 Mekarsari',
  'SDN 3 Mekarsari',
  'SDN 4 Mekarsari',
  'SDN 1 Pelitaasih',
  'SDN 2 Pelitaasih',
  'SDN 3 Pelitaasih',
  'SDN 4 Pelitaasih',
  'SD Linzani Selaawi',
  'SD Aisyiyah Selaawi',
] as const;

const SCHOOL_ALIAS_MAP = new Map<string, string>([
  ...CANONICAL_SCHOOL_ORDER.map((name): [string, string] => [name.toLowerCase(), name]),
  ['sd linzani', 'SD Linzani Selaawi'],
  ['sdn linzani', 'SD Linzani Selaawi'],
  ['sdn linzani selaawi', 'SD Linzani Selaawi'],
  ['sd aisyiyah', 'SD Aisyiyah Selaawi'],
  ['sdn aisyiyah', 'SD Aisyiyah Selaawi'],
  ['sdn aisyiyah selaawi', 'SD Aisyiyah Selaawi'],
]);

const CANONICAL_SCHOOL_RANK = new Map<string, number>(
  CANONICAL_SCHOOL_ORDER.map((name, idx) => [name.toLowerCase(), idx])
);

export function canonicalizeSchoolName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return SCHOOL_ALIAS_MAP.get(cleaned.toLowerCase()) ?? cleaned;
}

export function normalizeSchoolKey(name: string): string {
  return canonicalizeSchoolName(name).toLowerCase();
}

export function getSchoolCanonicalRank(name: string): number {
  const canonical = canonicalizeSchoolName(name);
  if (!canonical) return Number.MAX_SAFE_INTEGER;
  const rank = CANONICAL_SCHOOL_RANK.get(canonical.toLowerCase());
  return rank !== undefined ? rank : Number.MAX_SAFE_INTEGER;
}

export function sortByCanonicalSchool<T>(
  items: T[],
  getName: (item: T) => string
): T[] {
  return items
    .map((item, idx) => ({
      item,
      idx,
      rank: getSchoolCanonicalRank(getName(item)),
    }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.idx - b.idx))
    .map((entry) => entry.item);
}

const MASTER_NOMINAL_BY_KEY = new Map<string, number>([
  ['sdn 4 putrajawa', 160000],
  ['sdn 4 mekarsari', 160000],
  ['sdn 2 pelitaasih', 160000],
  ['sdn 3 pelitaasih', 160000],
  ['sdn 4 pelitaasih', 160000],
]);

export const MASTER_KORAN_SEKOLAH: SchoolItem[] = CANONICAL_SCHOOL_ORDER.map((nama) => ({
  nama,
  nominal: MASTER_NOMINAL_BY_KEY.get(nama.toLowerCase()) ?? 185000,
}));

const MASTER_KORAN_NOMINAL_MAP = new Map<string, number>(
  MASTER_KORAN_SEKOLAH.map((item) => [normalizeSchoolKey(item.nama), item.nominal])
);

export function sortSchoolItems(items: SchoolItem[]): SchoolItem[] {
  const deduped: SchoolItem[] = [];
  const indexByKey = new Map<string, number>();

  for (const item of items) {
    const canonicalName = canonicalizeSchoolName(item.nama);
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

  return sortByCanonicalSchool(deduped, (item) => item.nama);
}

export function cloneMasterKoranSekolah(): SchoolItem[] {
  return MASTER_KORAN_SEKOLAH.map((item) => ({ ...item }));
}

export function findMasterKoranNominal(schoolName: string): number | null {
  const key = normalizeSchoolKey(schoolName);
  if (!key) return null;
  return MASTER_KORAN_NOMINAL_MAP.get(key) ?? null;
}
