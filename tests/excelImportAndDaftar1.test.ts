import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeDaftar1GuruSubtotals,
  computeDaftar1RowSubtotals,
  computeDaftar1SiswaSubtotals,
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  matchesDaftar1Period,
} from '../src/utils/daftar1Template';
import {
  cellCurrencyNum,
  cellNum,
  cellStr,
  detectDaftar1PeriodFromRows,
  detectSchoolStatus,
  findColumnIndex,
  findHeaderRowIndex,
  isCellBlank,
  isSummaryOrEmptyName,
  normalizeBulanLabel,
  normalizeHeader,
  normalizeKepegawaianStatusValue,
  parseExcelDateToIso,
  readAsnNonAsn,
  readGender,
} from '../src/utils/excelImportParsers';

describe('Impor Excel — Parsing Sel, Angka, Tanggal & Header', () => {
  it('treats Excel formula error tokens as blank/empty', () => {
    const row = ['#REF!', '#N/A', '#VALUE!', '#DIV/0!', '  SDN 1 Selaawi  '];
    assert.equal(cellStr(row, 0), '');
    assert.equal(cellStr(row, 1), '');
    assert.equal(isCellBlank(row, 2), true);
    assert.equal(isCellBlank(row, 3), true);
    assert.equal(cellStr(row, 4), 'SDN 1 Selaawi');
    assert.equal(isCellBlank(row, 4), false);
  });

  it('parses numbers and Indonesian currency formats accurately', () => {
    assert.equal(cellNum([12, '1.250', -5, 'abc'], 0), 12);
    assert.equal(cellNum([12, '1.250', -5, 'abc'], 1), 1250);
    assert.equal(cellNum([12, '1.250', -5, 'abc'], 2), 0);

    assert.equal(cellCurrencyNum(['Rp 185.000', 'Rp. 1.250.000,00', '370000.00', 555000], 0), 185000);
    assert.equal(cellCurrencyNum(['Rp 185.000', 'Rp. 1.250.000,00', '370000.00', 555000], 1), 1250000);
    assert.equal(cellCurrencyNum(['Rp 185.000', 'Rp. 1.250.000,00', '370000.00', 555000], 2), 370000);
    assert.equal(cellCurrencyNum(['Rp 185.000', 'Rp. 1.250.000,00', '370000.00', 555000], 3), 555000);
  });

  it('parses Excel serial dates, ISO, DD/MM/YYYY, and Indonesian date text', () => {
    // Excel serial 46023 -> 2026-01-01
    assert.equal(parseExcelDateToIso([46023], 0), '2026-01-01');
    assert.equal(parseExcelDateToIso(['2026-08-17'], 0), '2026-08-17');
    assert.equal(parseExcelDateToIso(['17/08/2026'], 0), '2026-08-17');
    assert.equal(parseExcelDateToIso(['Senin, 14 Agustus 2026'], 0), '2026-08-14');
    assert.equal(parseExcelDateToIso(['-'], 0, '2026-01-01'), '2026-01-01');
  });

  it('normalizes headers and filters summary rows', () => {
    assert.equal(normalizeHeader('Nama\nSekolah / Unit!'), 'nama sekolah unit');
    assert.equal(isSummaryOrEmptyName('JUMLAH'), true);
    assert.equal(isSummaryOrEmptyName('Total'), true);
    assert.equal(isSummaryOrEmptyName('SDN 1 Cigawir'), false);
    assert.equal(detectSchoolStatus('v', ''), 'N');
    assert.equal(detectSchoolStatus('', '✓'), 'S');
    assert.equal(normalizeKepegawaianStatusValue('Honorer'), 'Non ASN');
    assert.equal(normalizeKepegawaianStatusValue('PNS'), 'ASN');
  });

  it('locates header rows and excludes forbidden substrings when finding columns', () => {
    const rows = [
      ['DAFTAR PROFIL SEKOLAH'],
      ['No', 'Nama Sekolah', 'NPSN', 'Jumlah Guru'],
      [1, 'SDN 1 Selaawi', '20201001', 12],
    ];
    assert.equal(findHeaderRowIndex(rows, ['nama sekolah', 'npsn'], 2), 1);
    const headers = rows[1].map(normalizeHeader);
    assert.equal(findColumnIndex(headers, ['nama sekolah']), 1);
    assert.equal(findColumnIndex(headers, ['guru'], ['jumlah']), -1);
  });

  it('reads gender and ASN/Non-ASN tuples accurately', () => {
    assert.deepEqual(readGender([10, 12], 0), { l: 10, p: 12 });
    assert.deepEqual(readAsnNonAsn([2, 3, 1, 4], 0), {
      asn: { l: 2, p: 3 },
      nonAsn: { l: 1, p: 4 },
    });
  });

  it('normalizes Indonesian months and detects Daftar 1 period banners', () => {
    assert.equal(normalizeBulanLabel('agu'), 'Agustus');
    assert.equal(normalizeBulanLabel('Desember'), 'Desember');
    assert.equal(normalizeBulanLabel(''), null);
    assert.deepEqual(
      detectDaftar1PeriodFromRows([['REKAPITULASI BULAN NOVEMBER TAHUN 2026']]),
      { bulan: 'November', tahun: '2026' }
    );
  });
});

describe('Daftar 1 — Subtotal Siswa, Guru, Tendik & Filter Periode', () => {
  it('computes Daftar 1 Siswa subtotals and rombel total', () => {
    const item = createEmptyDaftar1SiswaPayload();
    item.kelasJenisKelamin.k1 = { l: 15, p: 13 };
    item.kelasJenisKelamin.k2 = { l: 12, p: 14 };
    item.rombel.r1 = 1;
    item.rombel.r2 = 1;
    const sub = computeDaftar1SiswaSubtotals(item);
    assert.equal(sub.kelasJml.l, 27);
    assert.equal(sub.kelasJml.p, 27);
    assert.equal(sub.kelasTotal, 54);
    assert.equal(sub.rombelJml, 2);
  });

  it('computes Daftar 1 Guru ASN & Non-ASN subtotals', () => {
    const item = createEmptyDaftar1GuruPayload();
    item.statusAsn.gol3 = { l: 2, p: 3 };
    item.statusNonAsn.gttHonorer = { l: 1, p: 2 };
    const sub = computeDaftar1GuruSubtotals(item);
    assert.deepEqual(sub.asnJml, { l: 2, p: 3 });
    assert.deepEqual(sub.nonAsnJml, { l: 1, p: 2 });
    assert.equal(sub.totalGuru, 8);
  });

  it('computes Daftar 1 Tendik ASN & Non-ASN subtotals', () => {
    const item = createEmptyDaftar1Payload();
    item.statusAsn.gol2 = { l: 1, p: 0 };
    item.statusNonAsn.pttHonorer = { l: 1, p: 1 };
    const sub = computeDaftar1RowSubtotals(item);
    assert.deepEqual(sub.asnJml, { l: 1, p: 0 });
    assert.deepEqual(sub.nonAsnJml, { l: 1, p: 1 });
    assert.equal(sub.totalTendik, 3);
  });

  it('matches Daftar 1 period filter accurately', () => {
    assert.equal(matchesDaftar1Period('November', '2026', 'November', '2026'), true);
    assert.equal(matchesDaftar1Period('November', '2026', 'Desember', '2026'), false);
    assert.equal(matchesDaftar1Period('November', '2026', 'SEMUA', '2026'), true);
    assert.equal(matchesDaftar1Period('November', '2026', 'SEMUA', 'SEMUA'), true);
  });
});
