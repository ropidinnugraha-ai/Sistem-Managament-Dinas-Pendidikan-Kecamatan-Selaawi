import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPieSlice3DSkirtPath,
  buildPieSlice3DTopPath,
  formatSignedRupiah,
  toIsoDate,
} from '../src/utils/dashboardHelpers';
import {
  formatTempatTanggalLahir,
  parseOptInt,
  sanitizeNipInput,
  splitTempatTanggalLahir,
  validateNipField,
} from '../src/utils/kepegawaianHelpers';

describe('Helper Kepegawaian & Dashboard', () => {
  it('sanitizes and validates 18-digit NIP inputs', () => {
    assert.equal(sanitizeNipInput('19800514 200801 1 004'), '198005142008011004');
    assert.equal(sanitizeNipInput(' - '), '-');
    assert.equal(validateNipField('198005142008011004', 'NIP'), null);
    assert.equal(validateNipField('-', 'NIP'), null);
    assert.ok(validateNipField('12345', 'NIP')?.includes('18 digit'));
  });

  it('splits and formats Tempat Tanggal Lahir consistently', () => {
    assert.deepEqual(splitTempatTanggalLahir('Garut, 14 Mei 1980'), {
      tempat: 'Garut',
      tanggalIso: '1980-05-14',
    });
    assert.equal(formatTempatTanggalLahir('Garut', '1980-05-14'), 'Garut, 14 Mei 1980');
  });

  it('formats signed Rupiah and calendar ISO dates accurately', () => {
    assert.equal(formatSignedRupiah(250000).replace(/\u00a0/g, ' '), 'Rp 250.000');
    assert.equal(formatSignedRupiah(-250000).replace(/\u00a0/g, ' '), '-Rp 250.000');
    assert.equal(toIsoDate(2026, 0, 5), '2026-01-05');
    assert.equal(toIsoDate(2026, 11, 27), '2026-12-27');
  });

  it('generates valid SVG 3D pie paths and suppresses back-half skirts', () => {
    const top = buildPieSlice3DTopPath(50, 42, 43, 33, 0, Math.PI);
    assert.ok(top.startsWith('M 50 42 L'));
    assert.ok(top.endsWith('Z'));
    assert.ok(buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, 0, Math.PI));
    assert.equal(buildPieSlice3DSkirtPath(50, 42, 43, 33, 11, Math.PI, Math.PI * 2), null);
  });

  it('parses optional non-negative integers with upper-bound clamping', () => {
    assert.equal(parseOptInt('', 50), undefined);
    assert.equal(parseOptInt('   ', 50), undefined);
    assert.equal(parseOptInt('abc', 50), undefined);
    assert.equal(parseOptInt('-3', 50), undefined);
    assert.equal(parseOptInt('12.9', 50), 12);
    assert.equal(parseOptInt('99', 50), 50);
    assert.equal(parseOptInt('0', 50), 0);
  });
});
