import type { SchoolItem } from '../types/finance';

export const MASTER_KORAN_SEKOLAH: SchoolItem[] = [
  { nama: 'SDN 1 SELAAWI', nominal: 185000 },
  { nama: 'SDN 2 SELAAWI', nominal: 185000 },
  { nama: 'SDN 3 SELAAWI', nominal: 185000 },
  { nama: 'SDN 1 CIRAPUHAN', nominal: 185000 },
  { nama: 'SDN 2 CIRAPUHAN', nominal: 185000 },
  { nama: 'SDN 3 CIRAPUHAN', nominal: 185000 },
  { nama: 'SDN 4 CIRAPUHAN', nominal: 185000 },
  { nama: 'SDN 5 CIRAPUHAN', nominal: 185000 },
  { nama: 'SDN 6 CIRAPUHAN', nominal: 185000 },
  { nama: 'SDN 1 SAMIDA', nominal: 185000 },
  { nama: 'SDN 2 SAMIDA', nominal: 185000 },
  { nama: 'SDN 3 SAMIDA', nominal: 185000 },
  { nama: 'SDN 1 PUTRAJAWA', nominal: 185000 },
  { nama: 'SDN 2 PUTRAJAWA', nominal: 185000 },
  { nama: 'SDN 3 PUTRAJAWA', nominal: 185000 },
  { nama: 'SDN 4 PUTRAJAWA', nominal: 160000 },
  { nama: 'SDN 1 CIGAWIR', nominal: 185000 },
  { nama: 'SDN 2 CIGAWIR', nominal: 185000 },
  { nama: 'SDN 3 CIGAWIR', nominal: 185000 },
  { nama: 'SDN 1 MEKARSARI', nominal: 185000 },
  { nama: 'SDN 2 MEKARSARI', nominal: 185000 },
  { nama: 'SDN 3 MEKARSARI', nominal: 185000 },
  { nama: 'SDN 4 MEKARSARI', nominal: 160000 },
  { nama: 'SDN 1 PELITAASIH', nominal: 185000 },
  { nama: 'SDN 2 PELITAASIH', nominal: 160000 },
  { nama: 'SDN 3 PELITAASIH', nominal: 160000 },
  { nama: 'SDN 4 PELITAASIH', nominal: 160000 },
];

const MASTER_KORAN_NOMINAL_MAP = new Map<string, number>(
  MASTER_KORAN_SEKOLAH.map((item) => [item.nama.trim().toLowerCase(), item.nominal])
);

export function cloneMasterKoranSekolah(): SchoolItem[] {
  return MASTER_KORAN_SEKOLAH.map((item) => ({ ...item }));
}

export function findMasterKoranNominal(schoolName: string): number | null {
  const key = schoolName.trim().toLowerCase();
  if (!key) return null;
  return MASTER_KORAN_NOMINAL_MAP.get(key) ?? null;
}
