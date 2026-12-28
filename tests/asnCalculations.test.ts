import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addYearsMonthsToDuration,
  calculateAsnMetrics,
  computeTmtPensiun,
  diffCalendarYMD,
  formatDurationYM,
  isValidIsoDate,
  parseAsnNipInfo,
  parseBirthDateFromTtl,
  suggestDefaultBup,
} from '../src/utils/asnCalculations';

describe('Kepegawaian — Validasi & Parsing NIP / TTL', () => {
  it('validates real and invalid ISO dates including leap years', () => {
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2026-13-01'), false);
    assert.equal(isValidIsoDate('2026-08-17'), true);
  });

  it('parses birth date, TMT CPNS, and gender from 18-digit NIP', () => {
    const male = parseAsnNipInfo('19800514 200801 1 004');
    assert.equal(male.isValidLength, true);
    assert.equal(male.tanggalLahir, '1980-05-14');
    assert.equal(male.tmtPengangkatan, '2008-01-01');
    assert.equal(male.jenisKelamin, 'Laki-laki');

    const female = parseAsnNipInfo('197512252005032001');
    assert.equal(female.tanggalLahir, '1975-12-25');
    assert.equal(female.tmtPengangkatan, '2005-03-01');
    assert.equal(female.jenisKelamin, 'Perempuan');
  });

  it('returns empty info for short or placeholder NIP', () => {
    const empty = parseAsnNipInfo('-');
    assert.equal(empty.isValidLength, false);
    assert.equal(empty.tanggalLahir, '');
    assert.equal(empty.tmtPengangkatan, '');
  });

  it('parses birth dates from Indonesian TTL strings', () => {
    assert.equal(parseBirthDateFromTtl('Garut, 14 Mei 1980'), '1980-05-14');
    assert.equal(parseBirthDateFromTtl('Bandung, 1985-11-02'), '1985-11-02');
    assert.equal(parseBirthDateFromTtl(''), '');
  });
});

describe('Kepegawaian — Durasi Masa Kerja & Pensiun ASN', () => {
  it('computes calendar difference accurately across month/year borrows', () => {
    const diff = diffCalendarYMD('2008-01-01', '2026-01-01');
    assert.deepEqual(diff, {
      years: 18,
      months: 0,
      days: 0,
      totalMonths: 216,
      isNegative: false,
    });
    assert.equal(formatDurationYM(diff), '18 Th 0 Bln');

    const neg = diffCalendarYMD('2026-05-01', '2026-03-01');
    assert.equal(neg?.isNegative, true);
    assert.equal(neg?.months, 2);
  });

  it('adds MKG/PMK years and months to base duration', () => {
    const base = diffCalendarYMD('2020-01-01', '2025-07-01');
    const total = addYearsMonthsToDuration(base, 2, 8);
    assert.equal(total?.years, 8);
    assert.equal(total?.months, 2);
    assert.equal(total?.totalMonths, 98);
  });

  it('rolls TMT Pensiun to 1st of next month including December -> January', () => {
    assert.equal(computeTmtPensiun('1966-05-14', 60), '2026-06-01');
    assert.equal(computeTmtPensiun('1966-12-31', 60), '2027-01-01');
    assert.equal(computeTmtPensiun('1968-03-10', 58), '2026-04-01');
  });

  it('suggests BUP 58 for tendik/pelaksana and 60 for guru/kepsek', () => {
    assert.equal(suggestDefaultBup('Penjaga Sekolah'), 58);
    assert.equal(suggestDefaultBup('Tenaga Administrasi'), 58);
    assert.equal(suggestDefaultBup('Operator Sekolah'), 58);
    assert.equal(suggestDefaultBup('Guru Kelas'), 60);
    assert.equal(suggestDefaultBup('Kepala Sekolah'), 60);
  });

  it('calculates ASN metrics and urgency tiers deterministically', () => {
    const retired = calculateAsnMetrics(
      { nip: '196501101986031001', bup: 60 },
      '2026-12-27'
    );
    assert.equal(retired.tmtPensiun, '2025-02-01');
    assert.equal(retired.urgency, 'lewat');

    const soon = calculateAsnMetrics(
      { nip: '196706151990032002', bup: 60 },
      '2026-12-27'
    );
    assert.equal(soon.tmtPensiun, '2027-07-01');
    assert.equal(soon.urgency, 'segera');

    const safe = calculateAsnMetrics(
      { nip: '198805202015031005', bup: 60 },
      '2026-12-27'
    );
    assert.equal(safe.tmtPensiun, '2048-06-01');
    assert.equal(safe.urgency, 'panjang');

    const unknown = calculateAsnMetrics({ nip: '-' }, '2026-12-27');
    assert.equal(unknown.urgency, 'unknown');
    assert.equal(unknown.tmtPensiun, '');
  });
});
