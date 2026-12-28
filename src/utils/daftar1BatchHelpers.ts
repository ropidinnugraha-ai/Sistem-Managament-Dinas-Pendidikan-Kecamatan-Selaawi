import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SchoolStatus,
  Daftar1SiswaItem,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import {
  DAFTAR1_SCHOOL_PRESETS,
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  matchesDaftar1Period,
  type Daftar1SchoolPreset,
} from './daftar1Template';
import {
  canonicalizeSchoolName,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from './masterKoranSekolah';
import { matchesScopedSchool } from './schoolMasterSync';

function toDaftar1Status(status: ProfilSekolahItem['status']): Daftar1SchoolStatus {
  return status === 'Swasta' ? 'S' : 'N';
}

export interface Daftar1SchoolMeta {
  statusSekolah: Daftar1SchoolStatus;
  npsn: string;
  thPendirian: string;
}

export function collectCanonicalDaftar1SchoolNames(
  profilSekolahList: Pick<ProfilSekolahItem, 'namaSekolah'>[],
  schools: Pick<SchoolItem, 'nama'>[],
  assignedSchool?: string | null
): string[] {
  const baseNames = [
    ...profilSekolahList.map((p) => canonicalizeSchoolName(p.namaSekolah)),
    ...schools.map((s) => canonicalizeSchoolName(s.nama)),
  ].filter(Boolean);

  if (assignedSchool && baseNames.length === 0) {
    baseNames.push(canonicalizeSchoolName(assignedSchool));
  }

  return sortByCanonicalSchool(
    Array.from(new Map(baseNames.map((nama) => [normalizeSchoolKey(nama), nama])).values()),
    (nama) => nama
  );
}

export function resolveDaftar1SchoolMeta(
  nama: string,
  profilSekolahList: Pick<ProfilSekolahItem, 'namaSekolah' | 'status' | 'npsn'>[],
  presets: Daftar1SchoolPreset[] = DAFTAR1_SCHOOL_PRESETS
): Daftar1SchoolMeta {
  const key = normalizeSchoolKey(nama);
  const profil = profilSekolahList.find((p) => normalizeSchoolKey(p.namaSekolah) === key);
  const preset = presets.find((p) => normalizeSchoolKey(p.namaSekolah) === key);
  return {
    statusSekolah: profil ? toDaftar1Status(profil.status) : (preset?.statusSekolah ?? 'N'),
    npsn: profil?.npsn.trim() || preset?.npsn || '',
    thPendirian: preset?.thPendirian ?? '',
  };
}

export function getDaftar1PresetsForScope(
  assignedSchool?: string | null,
  presets: Daftar1SchoolPreset[] = DAFTAR1_SCHOOL_PRESETS
): Daftar1SchoolPreset[] {
  const matchingPresets = assignedSchool
    ? presets.filter((p) => matchesScopedSchool(p.namaSekolah, assignedSchool))
    : presets;

  if (assignedSchool && matchingPresets.length === 0) {
    return [
      {
        namaSekolah: assignedSchool.trim(),
        statusSekolah: 'N',
        npsn: '',
        thPendirian: '',
      },
    ];
  }
  return matchingPresets;
}

function getExistingSchoolKeysForPeriod<
  T extends { namaSekolah: string; bulan?: string; tahun?: string },
>(items: T[], bulan: string, tahun: string): Set<string> {
  return new Set(
    items
      .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
      .map((item) => normalizeSchoolKey(item.namaSekolah))
  );
}

export function buildMissingDaftar1SiswaFromSchools(
  existing: Daftar1SiswaItem[],
  sourceSchoolNames: string[],
  profilSekolahList: Pick<ProfilSekolahItem, 'namaSekolah' | 'status' | 'npsn'>[],
  bulan: string,
  tahun: string,
  todayIso: string,
  idPrefix = 'd1s'
): Daftar1SiswaItem[] {
  const existingNames = getExistingSchoolKeysForPeriod(existing, bulan, tahun);
  const now = Date.now();
  return sourceSchoolNames
    .filter((nama) => !existingNames.has(normalizeSchoolKey(nama)))
    .map((nama, idx) => {
      const meta = resolveDaftar1SchoolMeta(nama, profilSekolahList);
      return {
        id: `${idPrefix}-${now}-${idx}-${Math.random().toString(16).slice(2)}`,
        ...createEmptyDaftar1SiswaPayload(
          nama,
          meta.statusSekolah,
          meta.npsn,
          '',
          meta.thPendirian,
          bulan,
          tahun
        ),
        tanggalInput: todayIso,
      };
    });
}

export function buildMissingDaftar1GuruFromSchools(
  existing: Daftar1GuruItem[],
  sourceSchoolNames: string[],
  profilSekolahList: Pick<ProfilSekolahItem, 'namaSekolah' | 'status' | 'npsn'>[],
  bulan: string,
  tahun: string,
  todayIso: string,
  idPrefix = 'd1-guru'
): Daftar1GuruItem[] {
  const existingNames = getExistingSchoolKeysForPeriod(existing, bulan, tahun);
  const now = Date.now();
  return sourceSchoolNames
    .filter((nama) => !existingNames.has(normalizeSchoolKey(nama)))
    .map((nama, idx) => {
      const meta = resolveDaftar1SchoolMeta(nama, profilSekolahList);
      return {
        id: `${idPrefix}-${now}-${idx}-${Math.random().toString(16).slice(2)}`,
        ...createEmptyDaftar1GuruPayload(
          nama,
          meta.statusSekolah,
          meta.npsn,
          bulan,
          tahun
        ),
        tanggalInput: todayIso,
      };
    });
}

export function buildMissingDaftar1TendikFromSchools(
  existing: Daftar1Item[],
  sourceSchoolNames: string[],
  profilSekolahList: Pick<ProfilSekolahItem, 'namaSekolah' | 'status' | 'npsn'>[],
  bulan: string,
  tahun: string,
  todayIso: string,
  idPrefix = 'd1-tendik'
): Daftar1Item[] {
  const existingNames = getExistingSchoolKeysForPeriod(existing, bulan, tahun);
  const now = Date.now();
  return sourceSchoolNames
    .filter((nama) => !existingNames.has(normalizeSchoolKey(nama)))
    .map((nama, idx) => {
      const meta = resolveDaftar1SchoolMeta(nama, profilSekolahList);
      return {
        id: `${idPrefix}-${now}-${idx}-${Math.random().toString(16).slice(2)}`,
        ...createEmptyDaftar1Payload(
          nama,
          meta.statusSekolah,
          meta.npsn,
          bulan,
          tahun
        ),
        tanggalInput: todayIso,
      };
    });
}

export function buildMissingDaftar1FromPresets<
  T extends { id: string; namaSekolah: string; bulan?: string; tahun?: string },
>(
  existing: T[],
  presets: Daftar1SchoolPreset[],
  bulan: string,
  tahun: string,
  createItem: (preset: Daftar1SchoolPreset, idx: number, now: number) => T
): T[] {
  const existingNames = getExistingSchoolKeysForPeriod(existing, bulan, tahun);
  const now = Date.now();
  return presets
    .filter((preset) => !existingNames.has(normalizeSchoolKey(preset.namaSekolah)))
    .map((preset, idx) => createItem(preset, idx, now));
}

export function cloneDaftar1ItemsForPeriod<
  T extends {
    id: string;
    namaSekolah: string;
    bulan?: string;
    tahun?: string;
    tanggalInput?: string;
  },
>(
  existing: T[],
  sourceBulan: string,
  sourceTahun: string,
  targetBulan: string,
  targetTahun: string,
  todayIso: string,
  idPrefix: string
): { sourceCount: number; copied: T[] } {
  const sourceRows = existing.filter((item) =>
    matchesDaftar1Period(item.bulan, item.tahun, sourceBulan, sourceTahun)
  );
  if (sourceRows.length === 0) {
    return { sourceCount: 0, copied: [] };
  }

  const existingInTarget = getExistingSchoolKeysForPeriod(existing, targetBulan, targetTahun);
  const now = Date.now();
  const copied = sourceRows
    .filter((item) => !existingInTarget.has(normalizeSchoolKey(item.namaSekolah)))
    .map((item, idx) => {
      const cloned = JSON.parse(JSON.stringify(item)) as T;
      return {
        ...cloned,
        namaSekolah: canonicalizeSchoolName(cloned.namaSekolah),
        id: `${idPrefix}-${now}-${idx}-${Math.random().toString(16).slice(2)}`,
        bulan: targetBulan,
        tahun: targetTahun,
        tanggalInput: todayIso,
      };
    });

  return { sourceCount: sourceRows.length, copied };
}
