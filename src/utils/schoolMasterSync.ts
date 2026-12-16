import type {
  Daftar1SchoolStatus,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import { DAFTAR1_SCHOOL_PRESETS } from './daftar1Template';
import {
  canonicalizeSchoolName,
  findMasterKoranNominal,
  getSchoolCanonicalRank,
  normalizeSchoolKey,
  sortByCanonicalSchool,
  sortSchoolItems,
} from './masterKoranSekolah';

export {
  canonicalizeSchoolName,
  getSchoolCanonicalRank,
  normalizeSchoolKey,
  sortByCanonicalSchool,
  sortSchoolItems,
};

export interface UnifiedSchoolOption {
  namaSekolah: string;
  statusSekolah: Daftar1SchoolStatus;
  npsn: string;
  thPendirian: string;
  nominal: number;
  namaKepalaSekolah: string;
  gugus: string;
  alamat: string;
  source: 'profil' | 'keuangan' | 'preset';
}

export function toDaftar1Status(status: 'Negeri' | 'Swasta' | Daftar1SchoolStatus): Daftar1SchoolStatus {
  return status === 'Swasta' || status === 'S' ? 'S' : 'N';
}

export function toProfilStatus(status: Daftar1SchoolStatus | 'Negeri' | 'Swasta'): 'Negeri' | 'Swasta' {
  return status === 'S' || status === 'Swasta' ? 'Swasta' : 'Negeri';
}

export function matchesScopedSchool(
  candidate: string | undefined | null,
  assignedSchool?: string | null
): boolean {
  const scopeKey = normalizeSchoolKey(assignedSchool ?? '');
  if (!scopeKey) return true;
  if (!candidate) return false;
  return normalizeSchoolKey(candidate) === scopeKey;
}

export function buildUnifiedSchoolOptions(
  profilSekolahList: ProfilSekolahItem[] = [],
  schools: SchoolItem[] = [],
  extraRecords: Array<{
    namaSekolah: string;
    statusSekolah?: Daftar1SchoolStatus;
    npsn?: string;
    thPendirian?: string;
  }> = []
): UnifiedSchoolOption[] {
  const map = new Map<string, UnifiedSchoolOption>();

  const presetByKey = new Map(
    DAFTAR1_SCHOOL_PRESETS.map((p) => [normalizeSchoolKey(p.namaSekolah), p])
  );
  const schoolByKey = new Map(
    schools.map((s) => [normalizeSchoolKey(s.nama), s])
  );

  // 1. Seed dari Preset Format Daftar 1 (29 sekolah kecamatan dalam urutan kanonik)
  for (const p of DAFTAR1_SCHOOL_PRESETS) {
    const key = normalizeSchoolKey(p.namaSekolah);
    const financeSchool = schoolByKey.get(key);
    const fallbackNominal = financeSchool?.nominal ?? findMasterKoranNominal(p.namaSekolah) ?? 185000;
    map.set(key, {
      namaSekolah: p.namaSekolah,
      statusSekolah: p.statusSekolah,
      npsn: p.npsn,
      thPendirian: p.thPendirian,
      nominal: fallbackNominal,
      namaKepalaSekolah: '',
      gugus: '',
      alamat: '',
      source: 'preset',
    });
  }

  // 2. Gabungkan / prioritaskan data master Keuangan (nominal & sekolah tambahan)
  for (const s of schools) {
    const cleaned = canonicalizeSchoolName(s.nama);
    if (!cleaned) continue;
    const key = normalizeSchoolKey(cleaned);
    const existing = map.get(key);
    if (existing) {
      map.set(key, {
        ...existing,
        namaSekolah: cleaned,
        nominal: s.nominal,
        source: existing.source === 'preset' ? 'keuangan' : existing.source,
      });
    } else {
      const preset = presetByKey.get(key);
      map.set(key, {
        namaSekolah: cleaned,
        statusSekolah: preset?.statusSekolah ?? 'N',
        npsn: preset?.npsn ?? '',
        thPendirian: preset?.thPendirian ?? '',
        nominal: s.nominal,
        namaKepalaSekolah: '',
        gugus: '',
        alamat: '',
        source: 'keuangan',
      });
    }
  }

  // 3. Prioritaskan Profil Sekolah (data induk Kepegawaian: NPSN, Status N/S, Kepsek, Gugus, Alamat)
  for (const p of profilSekolahList) {
    const cleaned = canonicalizeSchoolName(p.namaSekolah);
    if (!cleaned) continue;
    const key = normalizeSchoolKey(cleaned);
    const existing = map.get(key);
    const preset = presetByKey.get(key);
    const financeSchool = schoolByKey.get(key);
    map.set(key, {
      namaSekolah: cleaned,
      statusSekolah: toDaftar1Status(p.status),
      npsn: p.npsn.trim() || existing?.npsn || preset?.npsn || '',
      thPendirian: existing?.thPendirian || preset?.thPendirian || '',
      nominal: financeSchool?.nominal ?? existing?.nominal ?? findMasterKoranNominal(cleaned) ?? 185000,
      namaKepalaSekolah: p.namaKepalaSekolah.trim(),
      gugus: p.gugus.trim(),
      alamat: p.alamat.trim(),
      source: 'profil',
    });
  }

  // 4. Pastikan record kustom yang sedang diedit/dipakai tetap tampil
  for (const extra of extraRecords) {
    const cleaned = canonicalizeSchoolName(extra.namaSekolah);
    if (!cleaned) continue;
    const key = normalizeSchoolKey(cleaned);
    if (!map.has(key)) {
      map.set(key, {
        namaSekolah: cleaned,
        statusSekolah: extra.statusSekolah ?? 'N',
        npsn: extra.npsn ?? '',
        thPendirian: extra.thPendirian ?? '',
        nominal: findMasterKoranNominal(cleaned) ?? 185000,
        namaKepalaSekolah: '',
        gugus: '',
        alamat: '',
        source: 'keuangan',
      });
    }
  }

  return sortByCanonicalSchool(Array.from(map.values()), (opt) => opt.namaSekolah);
}
