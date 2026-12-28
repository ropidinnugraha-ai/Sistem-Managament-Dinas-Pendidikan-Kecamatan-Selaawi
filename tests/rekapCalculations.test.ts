import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeMonthlyColumnTotals,
  computeRekapArrearsSummary,
  computeRekapKoranSummary,
  computeRowArrears,
  createEmptyMonthlyAmounts,
  getRekapDueMonthKeys,
  parseIndoTanggalToIso,
  parseItemDateMeta,
  parseMonthKeysFromText,
  splitAmountAcrossMonths,
  sumMonthlyAmounts,
  type RekapKoranState,
} from '../src/utils/rekapCalculations';

describe('Rekap Keuangan — Ringkasan & Kolom Bulanan', () => {
  it('sumMonthlyAmounts sums all 12 months accurately', () => {
    const m = createEmptyMonthlyAmounts();
    m.jan = 185000;
    m.feb = 185000;
    m.des = 370000;
    assert.equal(sumMonthlyAmounts(m), 740000);
  });

  it('computeMonthlyColumnTotals computes per-month sums and grand total', () => {
    const rowA = createEmptyMonthlyAmounts();
    rowA.jan = 185000;
    rowA.mar = 160000;
    const rowB = createEmptyMonthlyAmounts();
    rowB.jan = 160000;
    rowB.feb = 185000;

    const result = computeMonthlyColumnTotals([{ bulan: rowA }, { bulan: rowB }]);
    assert.equal(result.perMonth.jan, 345000);
    assert.equal(result.perMonth.feb, 185000);
    assert.equal(result.perMonth.mar, 160000);
    assert.equal(result.grandTotal, 690000);
  });

  it('computeRekapKoranSummary calculates selisih keseluruhan & rincian correctly', () => {
    const sdBulan = createEmptyMonthlyAmounts();
    sdBulan.jan = 1000000;
    const koranBulan = createEmptyMonthlyAmounts();
    koranBulan.jan = 750000;

    const state: RekapKoranState = {
      tahun: 2026,
      penerimaanSd: [{ id: 'sd-1', namaSekolah: 'SDN 1 Selaawi', tarifBulanan: 185000, bulan: sdBulan, keterangan: '' }],
      pembayaranKoran: [{ id: 'k-1', namaMedia: 'Mangle', tarifBulanan: 600000, bulan: koranBulan, keterangan: '' }],
      rincianPemasukan: [
        { id: 'in-1', tanggal: 'Senin, 5 Januari 2026', category: 'Koran', pemasukan: 500000, keterangan: '' },
        { id: 'in-2', tanggal: 'Selasa, 6 Januari 2026', category: 'Koran', pemasukan: 300000, keterangan: '' },
      ],
      rincianPengeluaran: [
        { id: 'out-1', tanggal: 'Rabu, 7 Januari 2026', category: 'Galura', pengeluaran: 950000, keterangan: '' },
      ],
    };

    const summary = computeRekapKoranSummary(state);
    assert.equal(summary.totalPenerimaanSd, 1000000);
    assert.equal(summary.totalPembayaranKoran, 750000);
    assert.equal(summary.selisihKeseluruhan, 250000);
    assert.equal(summary.subtotalPemasukan, 800000);
    assert.equal(summary.subtotalPengeluaran, 950000);
    assert.equal(summary.selisihRincian, -150000);
  });
});

describe('Rekap Keuangan — Perhitungan Tunggakan', () => {
  it('marks row lunas when all due months meet or exceed tarif', () => {
    const bulan = createEmptyMonthlyAmounts();
    bulan.jan = 185000;
    bulan.feb = 200000;
    const info = computeRowArrears({ tarifBulanan: 185000, bulan }, ['jan', 'feb']);
    assert.equal(info.status, 'lunas');
    assert.equal(info.tunggakan, 0);
    assert.deepEqual(info.paidMonths, ['jan', 'feb']);
    assert.deepEqual(info.unpaidMonths, []);
    assert.deepEqual(info.partialMonths, []);
  });

  it('marks row belum when all due months are zero', () => {
    const info = computeRowArrears(
      { tarifBulanan: 185000, bulan: createEmptyMonthlyAmounts() },
      ['jan', 'feb', 'mar']
    );
    assert.equal(info.status, 'belum');
    assert.equal(info.tunggakan, 555000);
    assert.deepEqual(info.unpaidMonths, ['jan', 'feb', 'mar']);
  });

  it('marks row kurang when partially paid or missing some months', () => {
    const bulan = createEmptyMonthlyAmounts();
    bulan.jan = 185000;
    bulan.feb = 100000;
    bulan.mar = 0;
    const info = computeRowArrears({ tarifBulanan: 185000, bulan }, ['jan', 'feb', 'mar']);
    assert.equal(info.status, 'kurang');
    assert.equal(info.tunggakan, 85000 + 185000);
    assert.deepEqual(info.paidMonths, ['jan']);
    assert.deepEqual(info.partialMonths, ['feb']);
    assert.deepEqual(info.unpaidMonths, ['mar']);
  });

  it('aggregates arrears summary correctly for explicit month filter', () => {
    const b1 = createEmptyMonthlyAmounts();
    b1.jan = 185000;
    const b2 = createEmptyMonthlyAmounts();
    b2.jan = 85000;
    const b3 = createEmptyMonthlyAmounts();

    const summary = computeRekapArrearsSummary(
      [
        { id: '1', tarifBulanan: 185000, bulan: b1 },
        { id: '2', tarifBulanan: 185000, bulan: b2 },
        { id: '3', tarifBulanan: 185000, bulan: b3 },
      ],
      2026,
      'jan'
    );
    assert.deepEqual(summary.checkMonthKeys, ['jan']);
    assert.equal(summary.paidRowCount, 1);
    assert.equal(summary.partialRowCount, 1);
    assert.equal(summary.unpaidRowCount, 1);
    assert.equal(summary.arrearsRowCount, 2);
    assert.equal(summary.totalTunggakan, 100000 + 185000);
  });

  it('returns empty due months for future year without payments', () => {
    const due = getRekapDueMonthKeys([{ bulan: createEmptyMonthlyAmounts() }], 2099, 'semua');
    assert.deepEqual(due, []);
  });
});

describe('Rekap Keuangan — Parsing Tanggal & Pembagian Nominal', () => {
  it('parseIndoTanggalToIso converts Indonesian date labels and ISO strings', () => {
    assert.equal(parseIndoTanggalToIso('Jumat, 14 Agustus 2026'), '2026-08-14');
    assert.equal(parseIndoTanggalToIso('3 Desember 2026'), '2026-12-03');
    assert.equal(parseIndoTanggalToIso('2026-01-05'), '2026-01-05');
    assert.equal(parseIndoTanggalToIso('invalid'), '');
  });

  it('parseMonthKeysFromText extracts ordered month keys from parentheses', () => {
    assert.deepEqual(parseMonthKeysFromText('Koran 2 Bulan (Nov-Des)'), ['nov', 'des']);
    assert.deepEqual(parseMonthKeysFromText('Pembayaran (Des, Jan, Mar)'), ['jan', 'mar', 'des']);
    assert.deepEqual(parseMonthKeysFromText('Tanpa bulan'), []);
  });

  it('parseItemDateMeta extracts iso, year, and monthKey', () => {
    assert.deepEqual(parseItemDateMeta('Senin, 5 Oktober 2026'), {
      iso: '2026-10-05',
      year: 2026,
      monthKey: 'okt',
    });
  });

  it('splitAmountAcrossMonths preserves exact sum including remainders', () => {
    assert.deepEqual(splitAmountAcrossMonths(370000, ['nov', 'des'], 185000), {
      nov: 185000,
      des: 185000,
    });
    const split = splitAmountAcrossMonths(1000, ['jan', 'feb', 'mar']);
    assert.deepEqual(split, { jan: 334, feb: 333, mar: 333 });
    assert.equal((split.jan ?? 0) + (split.feb ?? 0) + (split.mar ?? 0), 1000);
  });
});
