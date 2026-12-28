import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  findDuplicatePemasukanGroups,
  findDuplicatePengeluaranGroups,
  getPemasukanSignature,
  getPengeluaranSignature,
} from '../src/utils/rekapDuplicateDetection.ts';
import {
  buildMissingDaftar1FromPresets,
  buildMissingDaftar1GuruFromSchools,
  buildMissingDaftar1SiswaFromSchools,
  buildMissingDaftar1TendikFromSchools,
  cloneDaftar1ItemsForPeriod,
  collectCanonicalDaftar1SchoolNames,
  getDaftar1PresetsForScope,
  resolveDaftar1SchoolMeta,
} from '../src/utils/daftar1BatchHelpers.ts';
import type { Daftar1SiswaItem } from '../src/types/finance';
import { createEmptyDaftar1SiswaPayload } from '../src/utils/daftar1Template.ts';

describe('rekapDuplicateDetection', () => {
  it('normalizes whitespace, casing, amount rounding, and Indonesian dates in signatures', () => {
    const a = getPemasukanSignature({
      id: 'in-seed-1',
      tanggal: 'Selasa, 18 Agustus 2026',
      category: '  Koran   2 Bulan ',
      pemasukan: 370000.4,
      keterangan: 'SDN   1 Cigawir',
    });
    const b = getPemasukanSignature({
      id: 'in-1700000000000-abc',
      tanggal: '18 Agustus 2026',
      category: 'koran 2 bulan',
      pemasukan: 370000,
      keterangan: 'sdn 1 cigawir',
    });
    assert.equal(a, b);
  });

  it('produces identical signatures for matching pengeluaran rows', () => {
    const a = getPengeluaranSignature({
      id: 'out-seed-1',
      tanggal: '2026-09-01',
      category: 'Pembayaran   Koran',
      pengeluaran: 150000,
      keterangan: 'Pikiran Rakyat',
    });
    const b = getPengeluaranSignature({
      id: 'out-1700000000001-xyz',
      tanggal: 'Selasa, 1 September 2026',
      category: 'pembayaran koran',
      pengeluaran: 149999.7,
      keterangan: ' pikiran   rakyat ',
    });
    assert.equal(a, b);
  });

  it('keeps seed pemasukan item first and marks newer copies as duplicates', () => {
    const groups = findDuplicatePemasukanGroups([
      {
        id: 'in-1700000000002-new',
        tanggal: '18 Agustus 2026',
        category: 'Koran 2 Bulan',
        pemasukan: 370000,
        keterangan: 'SDN 1 Cigawir',
      },
      {
        id: 'in-seed-5',
        tanggal: 'Selasa, 18 Agustus 2026',
        category: 'Koran 2 Bulan',
        pemasukan: 370000,
        keterangan: 'SDN 1 Cigawir',
      },
      {
        id: 'in-1700000000001-mid',
        tanggal: '18 Agustus 2026',
        category: 'Koran 2 Bulan',
        pemasukan: 370000,
        keterangan: 'SDN 1 Cigawir',
      },
      {
        id: 'in-seed-99',
        tanggal: '19 Agustus 2026',
        category: 'Koran 1 Bulan',
        pemasukan: 185000,
        keterangan: 'SDN 1 Samida',
      },
    ]);

    assert.equal(groups.length, 1);
    assert.equal(groups[0].keep.id, 'in-seed-5');
    assert.deepEqual(
      groups[0].duplicates.map((d) => d.id),
      ['in-1700000000001-mid', 'in-1700000000002-new']
    );
  });

  it('orders non-seed pengeluaran duplicates by ascending timestamp', () => {
    const groups = findDuplicatePengeluaranGroups([
      {
        id: 'out-200-b',
        tanggal: '2026-09-10',
        category: 'Media Lokal',
        pengeluaran: 250000,
        keterangan: 'Bulan Sept',
      },
      {
        id: 'out-100-a',
        tanggal: '2026-09-10',
        category: 'media lokal',
        pengeluaran: 250000,
        keterangan: 'bulan sept',
      },
    ]);

    assert.equal(groups.length, 1);
    assert.equal(groups[0].keep.id, 'out-100-a');
    assert.equal(groups[0].duplicates.length, 1);
    assert.equal(groups[0].duplicates[0].id, 'out-200-b');
  });
});

describe('daftar1BatchHelpers', () => {
  it('deduplicates canonical school names and falls back to assignedSchool', () => {
    const names = collectCanonicalDaftar1SchoolNames(
      [{ namaSekolah: 'SDN 2 Cigawir' }, { namaSekolah: 'sdn 1 cigawir' }],
      [{ nama: 'SDN 1 CIGAWIR' }],
      null
    );
    assert.equal(names.length, 2);

    const fallback = collectCanonicalDaftar1SchoolNames([], [], 'SDN 3 Samida');
    assert.equal(fallback.length, 1);
    assert.match(fallback[0], /SDN 3 Samida/i);
  });

  it('prefers profil metadata over preset defaults', () => {
    const meta = resolveDaftar1SchoolMeta(
      'SDN Contoh',
      [{ namaSekolah: 'SDN Contoh', status: 'Swasta', npsn: '20209999' }],
      [{ namaSekolah: 'SDN Contoh', statusSekolah: 'N', npsn: '11111111', thPendirian: '1985' }]
    );
    assert.equal(meta.statusSekolah, 'S');
    assert.equal(meta.npsn, '20209999');
    assert.equal(meta.thPendirian, '1985');
  });

  it('returns matching presets or synthesizes an entry for unknown assignedSchool', () => {
    const customPresets = [
      { namaSekolah: 'SDN 1 Selaawi', statusSekolah: 'N' as const, npsn: '101', thPendirian: '1970' },
      { namaSekolah: 'SDN 2 Selaawi', statusSekolah: 'N' as const, npsn: '102', thPendirian: '1975' },
    ];
    const matched = getDaftar1PresetsForScope('SDN 2 Selaawi', customPresets);
    assert.equal(matched.length, 1);
    assert.equal(matched[0].npsn, '102');

    const unknown = getDaftar1PresetsForScope('SD IT Baru', customPresets);
    assert.equal(unknown.length, 1);
    assert.equal(unknown[0].namaSekolah, 'SD IT Baru');
    assert.equal(unknown[0].statusSekolah, 'N');
  });

  it('builds only missing Daftar 1 siswa/guru/tendik rows for target period', () => {
    const existingSiswa: Daftar1SiswaItem[] = [
      {
        id: 'existing-1',
        ...createEmptyDaftar1SiswaPayload('SDN 1 Cigawir', 'N', '101', '', '', 'Januari', '2026'),
        tanggalInput: '2026-01-01',
      },
    ];
    const siswaAdded = buildMissingDaftar1SiswaFromSchools(
      existingSiswa,
      ['SDN 1 Cigawir', 'SDN 2 Cigawir'],
      [],
      'Januari',
      '2026',
      '2026-01-15'
    );
    assert.equal(siswaAdded.length, 1);
    assert.equal(siswaAdded[0].namaSekolah, 'SDN 2 Cigawir');
    assert.equal(siswaAdded[0].tanggalInput, '2026-01-15');

    const guruAdded = buildMissingDaftar1GuruFromSchools(
      [],
      ['SDN 1 Cigawir'],
      [],
      'Januari',
      '2026',
      '2026-01-15'
    );
    assert.equal(guruAdded.length, 1);

    const tendikAdded = buildMissingDaftar1TendikFromSchools(
      [],
      ['SDN 1 Cigawir'],
      [],
      'Januari',
      '2026',
      '2026-01-15'
    );
    assert.equal(tendikAdded.length, 1);

    const presetAdded = buildMissingDaftar1FromPresets(
      existingSiswa,
      [
        { namaSekolah: 'SDN 1 Cigawir', statusSekolah: 'N', npsn: '101', thPendirian: '' },
        { namaSekolah: 'SDN 3 Cigawir', statusSekolah: 'N', npsn: '103', thPendirian: '' },
      ],
      'Januari',
      '2026',
      (preset, idx) => ({
        id: `p-${idx}`,
        ...createEmptyDaftar1SiswaPayload(
          preset.namaSekolah,
          preset.statusSekolah,
          preset.npsn,
          '',
          preset.thPendirian,
          'Januari',
          '2026'
        ),
        tanggalInput: '2026-01-15',
      })
    );
    assert.equal(presetAdded.length, 1);
    assert.equal(presetAdded[0].namaSekolah, 'SDN 3 Cigawir');
  });

  it('deep-clones rows from previous period while skipping schools already present in target', () => {
    const janRow1: Daftar1SiswaItem = {
      id: 'jan-1',
      ...createEmptyDaftar1SiswaPayload('SDN 1 Cigawir', 'N', '101', '', '', 'Januari', '2026'),
      tanggalInput: '2026-01-10',
    };
    janRow1.kelasJenisKelamin.k1.l = 12;

    const janRow2: Daftar1SiswaItem = {
      id: 'jan-2',
      ...createEmptyDaftar1SiswaPayload('SDN 2 Cigawir', 'N', '102', '', '', 'Januari', '2026'),
      tanggalInput: '2026-01-10',
    };

    const febExisting: Daftar1SiswaItem = {
      id: 'feb-1',
      ...createEmptyDaftar1SiswaPayload('SDN 2 Cigawir', 'N', '102', '', '', 'Februari', '2026'),
      tanggalInput: '2026-02-01',
    };

    const res = cloneDaftar1ItemsForPeriod(
      [janRow1, janRow2, febExisting],
      'Januari',
      '2026',
      'Februari',
      '2026',
      '2026-02-15',
      'd1s-copy'
    );
    assert.equal(res.sourceCount, 2);
    assert.equal(res.copied.length, 1);
    assert.equal(res.copied[0].namaSekolah, 'SDN 1 Cigawir');
    assert.equal(res.copied[0].bulan, 'Februari');
    assert.equal(res.copied[0].tanggalInput, '2026-02-15');
    assert.equal(res.copied[0].kelasJenisKelamin.k1.l, 12);

    // Ensure deep clone did not share mutable nested objects
    res.copied[0].kelasJenisKelamin.k1.l = 99;
    assert.equal(janRow1.kelasJenisKelamin.k1.l, 12);

    const emptyRes = cloneDaftar1ItemsForPeriod(
      [janRow1],
      'Maret',
      '2026',
      'April',
      '2026',
      '2026-04-01',
      'd1s-copy'
    );
    assert.equal(emptyRes.sourceCount, 0);
    assert.equal(emptyRes.copied.length, 0);
  });
});
