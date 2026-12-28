import * as XLSX from 'xlsx';
import {
  MONTH_KEYS,
  MONTH_LABELS,
  computeMonthlyColumnTotals,
  computeRekapKoranSummary,
  sumMonthlyAmounts,
  type RekapKoranState,
} from './rekapCalculations';

/**
 * Ekspor workbook Excel (.xlsx) 3 sheet saling terhubung dengan rumus Excel asli:
 * 1. "Rekap Keseluruhan" -> terhubung via rumus ='Rekap Penerimaan SD'!... & ='Rekap Pembayaran Koran'!...
 * 2. "Rekap Penerimaan SD" -> rumus =SUM(Jan:Des) per sekolah & =SUM(...) total per bulan
 * 3. "Rekap Pembayaran Koran" -> rumus =SUM(Jan:Des) per media & =SUM(...) total per bulan
 */
export function exportRekapKoranWorkbook(state: RekapKoranState): void {
  const wb = XLSX.utils.book_new();
  const rpFormat = '"Rp"#,##0;-"Rp"#,##0;"Rp"0';

  // --- SHEET 2: Rekap Penerimaan SD ---
  const sdHeaderRow = [
    'No',
    'Nama Sekolah',
    'Tarif/Bln',
    ...MONTH_KEYS.map((k) => MONTH_LABELS[k]),
    'Jumlah',
    'Keterangan',
  ];
  const sdStartDataRow = 4; // 1-indexed Excel row (Row 1 title, Row 2 blank, Row 3 header)
  const sdEndDataRow = sdStartDataRow + Math.max(0, state.penerimaanSd.length - 1);
  const sdTotalRow = sdEndDataRow + 1;

  const wsSd: XLSX.WorkSheet = {};
  const sdTitleCell = { t: 's', v: `REKAP PENERIMAAN KORAN SD (${state.tahun})` };
  wsSd['A1'] = sdTitleCell;

  sdHeaderRow.forEach((h, c) => {
    wsSd[XLSX.utils.encode_cell({ r: 2, c })] = { t: 's', v: h };
  });

  state.penerimaanSd.forEach((row, idx) => {
    const excelRow = sdStartDataRow + idx;
    const r0 = excelRow - 1;
    wsSd[XLSX.utils.encode_cell({ r: r0, c: 0 })] = { t: 'n', v: idx + 1 };
    wsSd[XLSX.utils.encode_cell({ r: r0, c: 1 })] = { t: 's', v: row.namaSekolah };
    wsSd[XLSX.utils.encode_cell({ r: r0, c: 2 })] = { t: 'n', v: row.tarifBulanan, z: rpFormat };

    MONTH_KEYS.forEach((mKey, mIdx) => {
      wsSd[XLSX.utils.encode_cell({ r: r0, c: 3 + mIdx })] = {
        t: 'n',
        v: row.bulan[mKey] || 0,
        z: rpFormat,
      };
    });

    const rowTotalVal = sumMonthlyAmounts(row.bulan);
    wsSd[XLSX.utils.encode_cell({ r: r0, c: 15 })] = {
      t: 'n',
      f: `SUM(D${excelRow}:O${excelRow})`,
      v: rowTotalVal,
      z: rpFormat,
    };
    wsSd[XLSX.utils.encode_cell({ r: r0, c: 16 })] = { t: 's', v: row.keterangan };
  });

  // Footer total Rekap Penerimaan SD
  const sdSummary = computeMonthlyColumnTotals(state.penerimaanSd);
  const sdTotalR0 = sdTotalRow - 1;
  wsSd[XLSX.utils.encode_cell({ r: sdTotalR0, c: 1 })] = { t: 's', v: 'TOTAL PENERIMAAN' };
  MONTH_KEYS.forEach((mKey, mIdx) => {
    const colLetter = XLSX.utils.encode_col(3 + mIdx);
    wsSd[XLSX.utils.encode_cell({ r: sdTotalR0, c: 3 + mIdx })] = {
      t: 'n',
      f: state.penerimaanSd.length > 0 ? `SUM(${colLetter}${sdStartDataRow}:${colLetter}${sdEndDataRow})` : '0',
      v: sdSummary.perMonth[mKey],
      z: rpFormat,
    };
  });
  wsSd[XLSX.utils.encode_cell({ r: sdTotalR0, c: 15 })] = {
    t: 'n',
    f: state.penerimaanSd.length > 0 ? `SUM(P${sdStartDataRow}:P${sdEndDataRow})` : '0',
    v: sdSummary.grandTotal,
    z: rpFormat,
  };
  wsSd['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: sdTotalR0, c: 16 },
  });
  wsSd['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 14 },
    ...MONTH_KEYS.map(() => ({ wch: 13 })),
    { wch: 16 },
    { wch: 26 },
  ];

  // --- SHEET 3: Rekap Pembayaran Koran ---
  const koranHeaderRow = [
    'No',
    'Nama Media / Koran',
    'Nama Petugas',
    'Tarif/Bln',
    ...MONTH_KEYS.map((k) => MONTH_LABELS[k]),
    'Jumlah',
    'Keterangan',
  ];
  const koranStartDataRow = 4;
  const koranEndDataRow = koranStartDataRow + Math.max(0, state.pembayaranKoran.length - 1);
  const koranTotalRow = koranEndDataRow + 1;

  const wsKoran: XLSX.WorkSheet = {};
  wsKoran['A1'] = { t: 's', v: `REKAP PEMBAYARAN KORAN (${state.tahun})` };

  koranHeaderRow.forEach((h, c) => {
    wsKoran[XLSX.utils.encode_cell({ r: 2, c })] = { t: 's', v: h };
  });

  state.pembayaranKoran.forEach((row, idx) => {
    const excelRow = koranStartDataRow + idx;
    const r0 = excelRow - 1;
    wsKoran[XLSX.utils.encode_cell({ r: r0, c: 0 })] = { t: 'n', v: idx + 1 };
    wsKoran[XLSX.utils.encode_cell({ r: r0, c: 1 })] = { t: 's', v: row.namaMedia };
    wsKoran[XLSX.utils.encode_cell({ r: r0, c: 2 })] = { t: 's', v: row.namaPetugas ?? '' };
    wsKoran[XLSX.utils.encode_cell({ r: r0, c: 3 })] = { t: 'n', v: row.tarifBulanan, z: rpFormat };

    MONTH_KEYS.forEach((mKey, mIdx) => {
      wsKoran[XLSX.utils.encode_cell({ r: r0, c: 4 + mIdx })] = {
        t: 'n',
        v: row.bulan[mKey] || 0,
        z: rpFormat,
      };
    });

    const rowTotalVal = sumMonthlyAmounts(row.bulan);
    wsKoran[XLSX.utils.encode_cell({ r: r0, c: 16 })] = {
      t: 'n',
      f: `SUM(E${excelRow}:P${excelRow})`,
      v: rowTotalVal,
      z: rpFormat,
    };
    wsKoran[XLSX.utils.encode_cell({ r: r0, c: 17 })] = { t: 's', v: row.keterangan };
  });

  const koranSummary = computeMonthlyColumnTotals(state.pembayaranKoran);
  const koranTotalR0 = koranTotalRow - 1;
  wsKoran[XLSX.utils.encode_cell({ r: koranTotalR0, c: 1 })] = { t: 's', v: 'TOTAL PEMBAYARAN' };
  MONTH_KEYS.forEach((mKey, mIdx) => {
    const colLetter = XLSX.utils.encode_col(4 + mIdx);
    wsKoran[XLSX.utils.encode_cell({ r: koranTotalR0, c: 4 + mIdx })] = {
      t: 'n',
      f:
        state.pembayaranKoran.length > 0
          ? `SUM(${colLetter}${koranStartDataRow}:${colLetter}${koranEndDataRow})`
          : '0',
      v: koranSummary.perMonth[mKey],
      z: rpFormat,
    };
  });
  wsKoran[XLSX.utils.encode_cell({ r: koranTotalR0, c: 16 })] = {
    t: 'n',
    f:
      state.pembayaranKoran.length > 0
        ? `SUM(Q${koranStartDataRow}:Q${koranEndDataRow})`
        : '0',
    v: koranSummary.grandTotal,
    z: rpFormat,
  };
  wsKoran['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: koranTotalR0, c: 17 },
  });
  wsKoran['!cols'] = [
    { wch: 5 },
    { wch: 30 },
    { wch: 22 },
    { wch: 14 },
    ...MONTH_KEYS.map(() => ({ wch: 13 })),
    { wch: 16 },
    { wch: 28 },
  ];

  // --- SHEET 1: Rekap Keseluruhan (persis format CSV + rumus antar-sheet) ---
  const summary = computeRekapKoranSummary(state);
  const maxDetailRows = Math.max(
    state.rincianPemasukan.length,
    state.rincianPengeluaran.length,
    1
  );
  const detailStartRow = 10; // 1-indexed
  const detailEndRow = detailStartRow + maxDetailRows - 1;
  const subtotalExcelRow = detailEndRow + 2;

  const wsRekap: XLSX.WorkSheet = {};
  wsRekap['A1'] = { t: 's', v: 'REKAPAN KESELURUHAN' };
  wsRekap['A2'] = { t: 's', v: 'Total Penerimaan' };
  wsRekap['C2'] = { t: 's', v: 'Total Pembayaran' };
  wsRekap['A3'] = {
    t: 'n',
    f: `'Rekap Penerimaan SD'!P${sdTotalRow}`,
    v: summary.totalPenerimaanSd,
    z: rpFormat,
  };
  wsRekap['C3'] = {
    t: 'n',
    f: `'Rekap Pembayaran Koran'!Q${koranTotalRow}`,
    v: summary.totalPembayaranKoran,
    z: rpFormat,
  };
  wsRekap['A4'] = { t: 's', v: 'JUMLAH' };
  wsRekap['C4'] = { t: 's', v: 'JUMLAH' };
  wsRekap['A5'] = {
    t: 'n',
    f: 'A3-C3',
    v: summary.selisihKeseluruhan,
    z: rpFormat,
  };
  wsRekap['C5'] = {
    t: 'n',
    f: `C${subtotalExcelRow}-H${subtotalExcelRow}`,
    v: summary.selisihRincian,
    z: rpFormat,
  };

  wsRekap['A8'] = { t: 's', v: 'RINCIAN PEMASUKAN' };
  wsRekap['F8'] = { t: 's', v: 'RINCIAN PENGELUARAN' };

  const headersLeft = ['Tanggal', 'Category', 'Pemasukan', 'Keterangan'];
  const headersRight = ['Tanggal', 'Category', 'Pengeluaran', 'Keterangan'];
  headersLeft.forEach((h, c) => {
    wsRekap[XLSX.utils.encode_cell({ r: 8, c })] = { t: 's', v: h };
  });
  headersRight.forEach((h, c) => {
    wsRekap[XLSX.utils.encode_cell({ r: 8, c: 5 + c })] = { t: 's', v: h };
  });

  state.rincianPemasukan.forEach((item, idx) => {
    const r0 = detailStartRow - 1 + idx;
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 0 })] = { t: 's', v: item.tanggal };
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 1 })] = { t: 's', v: item.category };
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 2 })] = {
      t: 'n',
      v: item.pemasukan,
      z: rpFormat,
    };
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 3 })] = { t: 's', v: item.keterangan };
  });

  state.rincianPengeluaran.forEach((item, idx) => {
    const r0 = detailStartRow - 1 + idx;
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 5 })] = { t: 's', v: item.tanggal };
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 6 })] = { t: 's', v: item.category };
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 7 })] = {
      t: 'n',
      v: item.pengeluaran,
      z: rpFormat,
    };
    wsRekap[XLSX.utils.encode_cell({ r: r0, c: 8 })] = { t: 's', v: item.keterangan };
  });

  const subR0 = subtotalExcelRow - 1;
  wsRekap[XLSX.utils.encode_cell({ r: subR0, c: 0 })] = { t: 's', v: 'Subtotal' };
  wsRekap[XLSX.utils.encode_cell({ r: subR0, c: 2 })] = {
    t: 'n',
    f: `SUM(C${detailStartRow}:C${detailEndRow})`,
    v: summary.subtotalPemasukan,
    z: rpFormat,
  };
  wsRekap[XLSX.utils.encode_cell({ r: subR0, c: 5 })] = { t: 's', v: 'Subtotal' };
  wsRekap[XLSX.utils.encode_cell({ r: subR0, c: 7 })] = {
    t: 'n',
    f: `SUM(H${detailStartRow}:H${detailEndRow})`,
    v: summary.subtotalPengeluaran,
    z: rpFormat,
  };

  wsRekap['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: subR0, c: 8 },
  });
  wsRekap['!cols'] = [
    { wch: 24 },
    { wch: 24 },
    { wch: 16 },
    { wch: 26 },
    { wch: 4 },
    { wch: 24 },
    { wch: 30 },
    { wch: 16 },
    { wch: 22 },
  ];

  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Keseluruhan');
  XLSX.utils.book_append_sheet(wb, wsSd, 'Rekap Penerimaan SD');
  XLSX.utils.book_append_sheet(wb, wsKoran, 'Rekap Pembayaran Koran');

  XLSX.writeFile(wb, `Buku-Penerimaan-Pembayaran-Koran-${state.tahun}.xlsx`);
}
