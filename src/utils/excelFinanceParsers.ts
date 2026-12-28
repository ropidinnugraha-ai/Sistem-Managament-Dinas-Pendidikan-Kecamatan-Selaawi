import type { AgendaCategory, AgendaItem, BupOption, SuratItem } from '../types/finance';
import {
  cellCurrencyNum,
  cellNum,
  cellStr,
  clampStr,
  findColumnIndex,
  findHeaderRowIndex,
  isCellBlank,
  isSummaryOrEmptyName,
  normalizeHeader,
  parseExcelDateToIso,
} from './excelImportParsers';
import type {
  KeuanganRincianImportPayload,
  MasaPensiunImportRow,
  MonthlyProvidedMap,
  RekapPembayaranKoranImportMeta,
  RekapPenerimaanSdImportMeta,
} from './excelImportTypes';
import { getTodayIso } from './formatters';
import { canonicalizeSchoolName } from './masterKoranSekolah';
import {
  canonicalizeMediaName,
  createEmptyMonthlyAmounts,
  formatTanggalHariIndo,
  MONTH_KEYS,
  MONTH_LABELS,
  type MonthKey,
  type MonthlyAmounts,
  type RekapPemasukanItem,
  type RekapPembayaranKoranRow,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
} from './rekapKoranStorage';

export function parseDashboardAgendaRows(rows: unknown[][]): {
  rows: Array<Omit<AgendaItem, 'id' | 'createdAt'>>;
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    ['tanggal', 'waktu', 'judul agenda', 'judul', 'kategori', 'catatan', 'status'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxTanggal = findColumnIndex(headers, ['tanggal', 'tgl']);
  const idxWaktu = findColumnIndex(headers, ['waktu', 'jam', 'pukul']);
  const idxJudul = findColumnIndex(headers, ['judul agenda', 'judul', 'kegiatan', 'agenda']);
  const idxKategori = findColumnIndex(headers, ['kategori', 'bidang', 'jenis']);
  const idxCatatan = findColumnIndex(headers, ['catatan', 'keterangan', 'uraian', 'deskripsi']);
  const idxStatus = findColumnIndex(headers, ['status', 'selesai']);
  const idxSekolah = findColumnIndex(headers, ['nama sekolah', 'sekolah', 'unit kerja']);

  const colTanggal = idxTanggal >= 0 ? idxTanggal : hasExplicitHeader ? -1 : 1;
  const colWaktu = idxWaktu >= 0 ? idxWaktu : hasExplicitHeader ? -1 : 2;
  const colJudul = idxJudul >= 0 ? idxJudul : 3;
  const colKategori = idxKategori >= 0 ? idxKategori : hasExplicitHeader ? -1 : 4;
  const colCatatan = idxCatatan >= 0 ? idxCatatan : hasExplicitHeader ? -1 : 5;
  const colStatus = idxStatus >= 0 ? idxStatus : hasExplicitHeader ? -1 : 6;
  const todayIso = getTodayIso();

  const normalizeKategori = (raw: string): AgendaCategory => {
    const l = raw.toLowerCase();
    if (l.includes('keu')) return 'Keuangan';
    if (l.includes('rapat') || l.includes('koor')) return 'Rapat';
    if (l.includes('admin') || l.includes('surat') || l.includes('daftar')) return 'Administrasi';
    return 'Lainnya';
  };

  const result: Array<Omit<AgendaItem, 'id' | 'createdAt'>> = [];
  const presentFields: Array<Record<string, boolean>> = [];
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const judul = clampStr(cellStr(row, colJudul), 300);
    if (!judul || isSummaryOrEmptyName(judul)) continue;

    const rawWaktu = colWaktu >= 0 ? cellStr(row, colWaktu) : '';
    const waktuMatch = rawWaktu.match(/(\d{1,2})[:.](\d{2})/);
    const waktu = waktuMatch ? `${waktuMatch[1].padStart(2, '0')}:${waktuMatch[2]}` : '';
    const statusRaw = colStatus >= 0 ? cellStr(row, colStatus).toLowerCase() : '';
    const selesai =
      statusRaw === 'selesai' ||
      statusRaw === 'sudah' ||
      statusRaw === 'ya' ||
      statusRaw === 'done' ||
      statusRaw === 'true';

    const kategoriRaw = colKategori >= 0 ? cellStr(row, colKategori) : '';
    const catatan = colCatatan >= 0 ? clampStr(cellStr(row, colCatatan), 1000) : '';
    const schoolRaw = idxSekolah >= 0 ? clampStr(cellStr(row, idxSekolah), 200) : '';

    presentFields.push({
      waktu: colWaktu >= 0 && !isCellBlank(row, colWaktu),
      kategori: colKategori >= 0 && kategoriRaw !== '',
      catatan: colCatatan >= 0 && !isCellBlank(row, colCatatan),
      selesai: colStatus >= 0 && statusRaw !== '',
      schoolName: idxSekolah >= 0 && schoolRaw !== '',
    });

    result.push({
      tanggal: colTanggal >= 0 ? parseExcelDateToIso(row, colTanggal, todayIso) : todayIso,
      waktu,
      judul,
      kategori: normalizeKategori(kategoriRaw),
      catatan,
      selesai,
      schoolName: schoolRaw || undefined,
    });
  }
  return { rows: result, presentFields };
}

export function parseAdministrasiSuratRows(rows: unknown[][]): {
  rows: Array<Omit<SuratItem, 'id'>>;
  presentFields: Array<Record<string, boolean>>;
} {
  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nomor surat',
      'format surat',
      'jenis surat',
      'tanggal surat',
      'tanggal',
      'perihal',
      'lampiran',
      'alamat pengirim',
      'tujuan',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxNomor = findColumnIndex(headers, ['nomor surat', 'no surat', 'nomor']);
  const idxTanggal = findColumnIndex(headers, ['tanggal surat', 'tgl surat', 'tanggal', 'tgl']);
  const idxJenis = findColumnIndex(headers, ['format surat', 'jenis surat', 'jenis', 'tipe']);
  const idxTujuan = findColumnIndex(headers, [
    'alamat pengirim tujuan surat',
    'tujuan pengirim',
    'alamat pengirim',
    'tujuan surat',
    'tujuan',
    'pengirim',
  ]);
  const idxPerihal = findColumnIndex(headers, [
    'perihal perihal surat',
    'perihal surat',
    'perihal',
    'pokok surat',
    'hal',
  ]);
  const idxLampiran = findColumnIndex(headers, ['lampiran']);
  const idxIsi = findColumnIndex(headers, ['isi ringkas', 'ringkasan', 'keterangan', 'isi']);
  const idxSekolah = findColumnIndex(headers, ['nama sekolah', 'sekolah', 'unit kerja']);

  const colNomor = idxNomor >= 0 ? idxNomor : 1;
  const colTanggal = idxTanggal >= 0 ? idxTanggal : hasExplicitHeader ? -1 : 2;
  const colJenis = idxJenis >= 0 ? idxJenis : hasExplicitHeader ? -1 : 3;
  const colTujuan = idxTujuan >= 0 ? idxTujuan : hasExplicitHeader ? -1 : 4;
  const colPerihal = idxPerihal >= 0 ? idxPerihal : 5;
  const colLampiran = idxLampiran >= 0 ? idxLampiran : hasExplicitHeader ? -1 : 6;
  const colIsi = idxIsi >= 0 ? idxIsi : hasExplicitHeader ? -1 : 7;
  const todayIso = getTodayIso();

  const result: Array<Omit<SuratItem, 'id'>> = [];
  const presentFields: Array<Record<string, boolean>> = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nomorSurat = clampStr(cellStr(row, colNomor), 160);
    const perihal = clampStr(cellStr(row, colPerihal), 400);
    if (!nomorSurat && !perihal) continue;
    if (isSummaryOrEmptyName(nomorSurat) || isSummaryOrEmptyName(perihal)) continue;

    const jenisRaw = colJenis >= 0 ? cellStr(row, colJenis).toLowerCase() : '';
    const jenis: 'masuk' | 'keluar' = jenisRaw.includes('masuk') ? 'masuk' : 'keluar';
    const rawTujuan = colTujuan >= 0 ? clampStr(cellStr(row, colTujuan), 240) : '';
    const rawLampiran = colLampiran >= 0 ? clampStr(cellStr(row, colLampiran), 240) : '';
    const rawIsi = colIsi >= 0 ? clampStr(cellStr(row, colIsi), 2000) : '';
    const schoolRaw = idxSekolah >= 0 ? clampStr(cellStr(row, idxSekolah), 200) : '';

    presentFields.push({
      jenis: colJenis >= 0 && jenisRaw !== '',
      tujuanPengirim: colTujuan >= 0 && !isCellBlank(row, colTujuan) && rawTujuan !== '-',
      lampiran: colLampiran >= 0 && !isCellBlank(row, colLampiran),
      isiRingkas: colIsi >= 0 && !isCellBlank(row, colIsi) && rawIsi !== '-',
      schoolName: idxSekolah >= 0 && schoolRaw !== '',
    });

    result.push({
      nomorSurat: nomorSurat || '-',
      tanggal: colTanggal >= 0 ? parseExcelDateToIso(row, colTanggal, todayIso) : todayIso,
      jenis,
      tujuanPengirim: rawTujuan || '-',
      perihal: perihal || '-',
      lampiran: rawLampiran || '-',
      isiRingkas: rawIsi === '-' ? '' : rawIsi,
      schoolName: schoolRaw || undefined,
    });
  }
  return { rows: result, presentFields };
}

export function parseMasaPensiunRows(rows: unknown[][]): MasaPensiunImportRow[] {
  const headerIdx = findHeaderRowIndex(
    rows,
    ['tmt cpns', 'tmt pns', 'bup', 'mkg sk', 'tmt pangkat terakhir', 'tmt golongan', 'nip'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxKategori = findColumnIndex(headers, ['kategori', 'jabatan asn', 'unsur']);
  const idxNama = findColumnIndex(headers, ['nama pegawai', 'nama asn', 'nama']);
  const idxNip = findColumnIndex(headers, ['nip']);
  const idxUnit = findColumnIndex(headers, [
    'unit kerja sekolah',
    'unit kerja',
    'unit jabatan',
    'asal sekolah',
    'sekolah',
  ]);
  const idxTglLahir = findColumnIndex(headers, ['tanggal lahir', 'tgl lahir']);
  const idxBup = findColumnIndex(headers, ['bup th', 'bup', 'usia pensiun']);
  const idxTmtCpns = findColumnIndex(headers, ['tmt cpns', 'cpns']);
  const idxTmtPns = findColumnIndex(headers, ['tmt pns', 'pns'], ['cpns']);
  const idxGol = findColumnIndex(headers, ['golongan', 'pangkat', 'gol'], ['tmt', 'masa kerja']);
  const idxTmtGol = findColumnIndex(headers, [
    'tmt golongan terakhir',
    'tmt golongan',
    'tmt pangkat terakhir',
    'tmt pangkat',
    'tmt kepangkatan',
  ]);
  const idxMkgTh = findColumnIndex(headers, ['mkg sk tahun', 'mkg tahun', 'mkg th']);
  const idxMkgBln = findColumnIndex(headers, ['mkg sk bulan', 'mkg bulan', 'mkg bln']);
  const idxPmkTh = findColumnIndex(headers, ['pmk tahun', 'pmk th']);
  const idxPmkBln = findColumnIndex(headers, ['pmk bulan', 'pmk bln']);

  const hasExplicitHeader = headerIdx >= 0;
  const colKategori = idxKategori >= 0 ? idxKategori : 1;
  const colNama = idxNama >= 0 ? idxNama : 2;
  const colNip = idxNip >= 0 ? idxNip : 3;
  const colUnit = idxUnit >= 0 ? idxUnit : 4;
  const colTglLahir = idxTglLahir >= 0 ? idxTglLahir : 5;
  const colBup = idxBup >= 0 ? idxBup : 6;
  const colTmtCpns = idxTmtCpns >= 0 ? idxTmtCpns : 7;
  const colTmtPns = idxTmtPns >= 0 ? idxTmtPns : hasExplicitHeader ? -1 : 8;
  const colGol = idxGol >= 0 ? idxGol : 9;
  const colTmtGol = idxTmtGol >= 0 ? idxTmtGol : 10;
  const colMkgTh = idxMkgTh >= 0 ? idxMkgTh : hasExplicitHeader ? -1 : 11;
  const colMkgBln = idxMkgBln >= 0 ? idxMkgBln : hasExplicitHeader ? -1 : 12;
  const colPmkTh = idxPmkTh >= 0 ? idxPmkTh : hasExplicitHeader ? -1 : 13;
  const colPmkBln = idxPmkBln >= 0 ? idxPmkBln : hasExplicitHeader ? -1 : 14;

  const result: MasaPensiunImportRow[] = [];
  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const nama = clampStr(cellStr(row, colNama), 200);
    if (isSummaryOrEmptyName(nama)) continue;

    const katRaw = cellStr(row, colKategori).toLowerCase();
    const kategori: MasaPensiunImportRow['kategori'] = katRaw.includes('kepala')
      ? 'Kepala Sekolah'
      : katRaw.includes('tendik')
        ? 'Tendik ASN'
        : 'Guru ASN';

    const bupNum = cellNum(row, colBup);
    const bup: BupOption | undefined =
      bupNum === 58 || bupNum === 60 || bupNum === 65 ? bupNum : undefined;

    const rawNip = cellStr(row, colNip);
    const rawGol = cellStr(row, colGol);
    const tglLahirIso = parseExcelDateToIso(row, colTglLahir, '');
    const tmtCpnsIso = parseExcelDateToIso(row, colTmtCpns, '');
    const tmtPnsIso = colTmtPns >= 0 ? parseExcelDateToIso(row, colTmtPns, '') : '';
    const tmtGolIso = parseExcelDateToIso(row, colTmtGol, '');

    result.push({
      kategori,
      nama,
      nip: rawNip === '-' ? '' : rawNip,
      unitKerja: canonicalizeSchoolName(cellStr(row, colUnit)),
      tanggalLahir: tglLahirIso || undefined,
      bup,
      tmtCpns: tmtCpnsIso || undefined,
      tmtPns: tmtPnsIso || undefined,
      golongan: rawGol && rawGol !== '-' ? rawGol : undefined,
      tmtGolonganTerakhir: tmtGolIso || undefined,
      mkgSkTahun: colMkgTh >= 0 && cellStr(row, colMkgTh) ? cellNum(row, colMkgTh) : undefined,
      mkgSkBulan: colMkgBln >= 0 && cellStr(row, colMkgBln) ? cellNum(row, colMkgBln) : undefined,
      pmkTahun: colPmkTh >= 0 && cellStr(row, colPmkTh) ? cellNum(row, colPmkTh) : undefined,
      pmkBulan: colPmkBln >= 0 && cellStr(row, colPmkBln) ? cellNum(row, colPmkBln) : undefined,
    });
  }
  return result;
}

export function parseKeuanganRincianRows(rows: unknown[][]): KeuanganRincianImportPayload {
  const pemasukan: Array<Omit<RekapPemasukanItem, 'id'>> = [];
  const pengeluaran: Array<Omit<RekapPengeluaranItem, 'id'>> = [];
  let detectedYear: number | undefined;

  const yearCell = rows
    .slice(0, 6)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ')
    .match(/\b(202[4-9]|203\d)\b/);
  if (yearCell) {
    detectedYear = Number(yearCell[1]);
  }

  // Format 1: Side-by-side sheet exported by "Rekap Keseluruhan"
  const sideBySideIdx = rows.findIndex((row) => {
    const cells = (row ?? []).map(normalizeHeader);
    const inAmtCol = cells.indexOf('pemasukan');
    const outAmtCol = cells.indexOf('pengeluaran');
    const outDateCol = cells.lastIndexOf('tanggal');
    return inAmtCol >= 0 && outAmtCol > inAmtCol && outDateCol > inAmtCol;
  });

  if (sideBySideIdx >= 0) {
    const hdr = rows[sideBySideIdx].map(normalizeHeader);
    const inDateCol = hdr.indexOf('tanggal');
    const inCatCol = hdr.findIndex((h, idx) => idx >= inDateCol && (h === 'category' || h === 'kategori'));
    const inAmtCol = hdr.indexOf('pemasukan');
    const inKetCol = hdr.findIndex((h, idx) => idx > inAmtCol && (h === 'keterangan' || h === 'catatan'));

    const outDateCol = hdr.lastIndexOf('tanggal');
    const outCatCol = hdr.findIndex((h, idx) => idx >= outDateCol && (h === 'category' || h === 'kategori'));
    const outAmtCol = hdr.indexOf('pengeluaran');
    const outKetCol = hdr.findIndex((h, idx) => idx > outAmtCol && (h === 'keterangan' || h === 'catatan'));

    for (let r = sideBySideIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row) continue;

      const leftLabel = cellStr(row, inDateCol >= 0 ? inDateCol : 0).toLowerCase();
      const rightLabel = cellStr(row, outDateCol).toLowerCase();
      const leftStop = leftLabel === 'subtotal' || leftLabel === 'jumlah' || leftLabel === 'total';
      const rightStop =
        rightLabel === 'subtotal' || rightLabel === 'jumlah' || rightLabel === 'total';

      if (leftStop && rightStop) break;

      if (!leftStop) {
        const inVal = cellCurrencyNum(row, inAmtCol);
        const inCat = cellStr(row, inCatCol >= 0 ? inCatCol : inDateCol + 1);
        const inKet = cellStr(row, inKetCol >= 0 ? inKetCol : inAmtCol + 1);
        const inIso = parseExcelDateToIso(row, inDateCol >= 0 ? inDateCol : 0, '');
        if (inVal > 0 && (inCat || inKet)) {
          if (!detectedYear && inIso) detectedYear = Number(inIso.slice(0, 4));
          pemasukan.push({
            tanggal: inIso ? formatTanggalHariIndo(inIso) : cellStr(row, inDateCol >= 0 ? inDateCol : 0),
            category: clampStr(inCat || 'Pemasukan', 200),
            pemasukan: inVal,
            keterangan: clampStr(inKet, 500),
          });
        }
      }

      if (!rightStop) {
        const outVal = cellCurrencyNum(row, outAmtCol);
        const outCat = cellStr(row, outCatCol >= 0 ? outCatCol : outAmtCol - 1);
        const outKet = cellStr(row, outKetCol >= 0 ? outKetCol : outAmtCol + 1);
        const outIso = parseExcelDateToIso(row, outDateCol >= 0 ? outDateCol : outAmtCol - 2, '');
        if (outVal > 0 && (outCat || outKet)) {
          if (!detectedYear && outIso) detectedYear = Number(outIso.slice(0, 4));
          pengeluaran.push({
            tanggal: outIso ? formatTanggalHariIndo(outIso) : cellStr(row, outDateCol),
            category: clampStr(outCat || 'Pengeluaran', 200),
            pengeluaran: outVal,
            keterangan: clampStr(outKet, 500),
          });
        }
      }
    }
    return { tahun: detectedYear, pemasukan, pengeluaran };
  }

  // Format 2: Clean flat template or flat single-table export
  const headerIdx = findHeaderRowIndex(
    rows,
    ['jenis', 'tanggal', 'kategori', 'category', 'nominal', 'pemasukan', 'pengeluaran', 'keterangan'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const idxJenis = findColumnIndex(headers, ['jenis', 'tipe']);
  const idxTanggal = findColumnIndex(headers, ['tanggal', 'tgl']);
  const idxKategori = findColumnIndex(headers, ['kategori', 'category', 'uraian']);
  const idxPemasukanCol = findColumnIndex(headers, ['pemasukan']);
  const idxPengeluaranCol = findColumnIndex(headers, ['pengeluaran']);
  const idxNominal = findColumnIndex(headers, ['nominal', 'jumlah', 'nilai']);
  const idxKet = findColumnIndex(headers, ['keterangan', 'catatan', 'sekolah media']);
  const idxTahun = findColumnIndex(headers, ['tahun']);

  const colJenis = idxJenis >= 0 ? idxJenis : 1;
  const colTanggal = idxTanggal >= 0 ? idxTanggal : 2;
  const colKategori = idxKategori >= 0 ? idxKategori : 3;
  const colNominal = idxNominal >= 0 ? idxNominal : 4;
  const colKet = idxKet >= 0 ? idxKet : 5;
  const todayIso = getTodayIso();

  const hasSplitAmountCols = idxPemasukanCol >= 0 && idxPengeluaranCol >= 0;

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    const firstText = cellStr(row, 0).toLowerCase();
    const kategori = clampStr(cellStr(row, colKategori), 200);
    if (
      firstText === 'subtotal' ||
      firstText === 'total' ||
      firstText === 'jumlah' ||
      isSummaryOrEmptyName(kategori)
    ) {
      continue;
    }

    const iso = colTanggal >= 0 ? parseExcelDateToIso(row, colTanggal, todayIso) : todayIso;
    const rowYear = idxTahun >= 0 ? cellNum(row, idxTahun) : 0;
    if (!detectedYear && rowYear >= 2024 && rowYear <= 2035) {
      detectedYear = rowYear;
    } else if (!detectedYear && iso) {
      const y = Number(iso.slice(0, 4));
      if (y >= 2024 && y <= 2035) detectedYear = y;
    }

    const tanggalLabel = formatTanggalHariIndo(iso);
    const keterangan = colKet >= 0 ? clampStr(cellStr(row, colKet), 500) : '';

    if (hasSplitAmountCols) {
      const inVal = cellCurrencyNum(row, idxPemasukanCol);
      const outVal = cellCurrencyNum(row, idxPengeluaranCol);
      if (inVal > 0) {
        pemasukan.push({
          tanggal: tanggalLabel,
          category: kategori || 'Pemasukan',
          pemasukan: inVal,
          keterangan,
        });
      }
      if (outVal > 0) {
        pengeluaran.push({
          tanggal: tanggalLabel,
          category: kategori || 'Pengeluaran',
          pengeluaran: outVal,
          keterangan,
        });
      }
      continue;
    }

    const jenisRaw = idxJenis >= 0 ? cellStr(row, colJenis).toLowerCase() : '';
    const resolvedNominalCol =
      idxNominal >= 0
        ? idxNominal
        : idxPemasukanCol >= 0
          ? idxPemasukanCol
          : idxPengeluaranCol >= 0
            ? idxPengeluaranCol
            : colNominal;
    const nominal = cellCurrencyNum(row, resolvedNominalCol);
    if (nominal <= 0) continue;

    const isOutflow =
      jenisRaw.includes('keluar') ||
      jenisRaw.includes('pengeluaran') ||
      jenisRaw.includes('pembayaran') ||
      jenisRaw.includes('beban') ||
      (idxPengeluaranCol >= 0 && idxPemasukanCol < 0 && !jenisRaw.includes('masuk'));

    if (isOutflow) {
      pengeluaran.push({
        tanggal: tanggalLabel,
        category: kategori || 'Pengeluaran',
        pengeluaran: nominal,
        keterangan,
      });
    } else {
      pemasukan.push({
        tanggal: tanggalLabel,
        category: kategori || 'Pemasukan',
        pemasukan: nominal,
        keterangan,
      });
    }
  }

  return { tahun: detectedYear, pemasukan, pengeluaran };
}

export function readMonthlyColumnsFromRow(
  row: unknown[],
  headers: string[],
  fallbackStartIdx: number
): { bulan: MonthlyAmounts; bulanProvided: MonthlyProvidedMap } {
  const bulan = createEmptyMonthlyAmounts();
  const bulanProvided: MonthlyProvidedMap = {
    jan: false,
    feb: false,
    mar: false,
    apr: false,
    mei: false,
    jun: false,
    jul: false,
    agu: false,
    sep: false,
    okt: false,
    nov: false,
    des: false,
  };

  const fullLabels: Record<MonthKey, string> = {
    jan: 'januari',
    feb: 'februari',
    mar: 'maret',
    apr: 'april',
    mei: 'mei',
    jun: 'juni',
    jul: 'juli',
    agu: 'agustus',
    sep: 'september',
    okt: 'oktober',
    nov: 'november',
    des: 'desember',
  };

  const resolvedCols = MONTH_KEYS.map((mKey) => {
    const shortLower = MONTH_LABELS[mKey].toLowerCase();
    const fullLower = fullLabels[mKey];
    const exactIdx = headers.findIndex(
      (h) => h === mKey || h === shortLower || h === fullLower
    );
    if (exactIdx >= 0) return exactIdx;
    return headers.findIndex(
      (h) => h.startsWith(`${shortLower} `) || h.startsWith(`${fullLower} `)
    );
  });

  const anyHeaderMatched = resolvedCols.some((c) => c >= 0);

  MONTH_KEYS.forEach((mKey, mIdx) => {
    const colIdx = anyHeaderMatched ? resolvedCols[mIdx] : fallbackStartIdx + mIdx;
    if (colIdx >= 0 && !isCellBlank(row, colIdx)) {
      bulanProvided[mKey] = true;
      bulan[mKey] = cellCurrencyNum(row, colIdx);
    }
  });

  return { bulan, bulanProvided };
}

export function parseKeuanganPenerimaanSdRows(rows: unknown[][]): {
  tahun?: number;
  rows: Array<Omit<RekapPenerimaanSdRow, 'id'>>;
  rowMeta: RekapPenerimaanSdImportMeta[];
} {
  let detectedYear: number | undefined;
  const yearMatch = rows
    .slice(0, 5)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ')
    .match(/\b(202[4-9]|203\d)\b/);
  if (yearMatch) detectedYear = Number(yearMatch[1]);

  const headerIdx = findHeaderRowIndex(
    rows,
    ['nama sekolah', 'tarif bln', 'tarif bulanan', 'tarif', 'jan', 'feb', 'mar', 'keterangan'],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxNama = findColumnIndex(headers, ['nama sekolah', 'sekolah']);
  const idxTarif = findColumnIndex(headers, ['tarif bln', 'tarif bulanan', 'tarif']);
  const idxKet = findColumnIndex(headers, ['keterangan', 'catatan']);

  const colNama = idxNama >= 0 ? idxNama : 1;
  const colTarif = idxTarif >= 0 ? idxTarif : hasExplicitHeader ? -1 : 2;
  const colKet = idxKet >= 0 ? idxKet : hasExplicitHeader ? -1 : 16;

  const result: Array<Omit<RekapPenerimaanSdRow, 'id'>> = [];
  const rowMeta: RekapPenerimaanSdImportMeta[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawNamaSekolah = clampStr(cellStr(row, colNama), 200);
    if (
      !rawNamaSekolah ||
      isSummaryOrEmptyName(rawNamaSekolah) ||
      rawNamaSekolah.toUpperCase().includes('TOTAL PENERIMAAN')
    ) {
      continue;
    }
    const namaSekolah = canonicalizeSchoolName(rawNamaSekolah);

    const tarifProvided = colTarif >= 0 && !isCellBlank(row, colTarif);
    const parsedTarif = colTarif >= 0 ? cellCurrencyNum(row, colTarif) : 0;
    const tarifBulanan = parsedTarif > 0 ? parsedTarif : 0;

    const { bulan, bulanProvided } = readMonthlyColumnsFromRow(
      row,
      headers,
      (colTarif >= 0 ? colTarif : colNama) + 1
    );
    const ketProvided = colKet >= 0 && !isCellBlank(row, colKet);
    const keterangan = colKet >= 0 ? clampStr(cellStr(row, colKet), 500) : '';

    rowMeta.push({ tarifProvided: tarifProvided && tarifBulanan > 0, ketProvided, bulanProvided });
    result.push({
      namaSekolah,
      tarifBulanan,
      bulan,
      keterangan,
    });
  }
  return { tahun: detectedYear, rows: result, rowMeta };
}

export function parseKeuanganPembayaranKoranRows(rows: unknown[][]): {
  tahun?: number;
  rows: Array<Omit<RekapPembayaranKoranRow, 'id'>>;
  rowMeta: RekapPembayaranKoranImportMeta[];
} {
  let detectedYear: number | undefined;
  const yearMatch = rows
    .slice(0, 5)
    .flat()
    .map((v) => String(v ?? ''))
    .join(' ')
    .match(/\b(202[4-9]|203\d)\b/);
  if (yearMatch) detectedYear = Number(yearMatch[1]);

  const headerIdx = findHeaderRowIndex(
    rows,
    [
      'nama media koran',
      'nama media',
      'nama petugas',
      'tarif bln',
      'tarif bulanan',
      'jan',
      'feb',
      'keterangan',
    ],
    2
  );
  const headers =
    headerIdx >= 0 ? rows[headerIdx].map(normalizeHeader) : rows[0]?.map(normalizeHeader) ?? [];
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const hasExplicitHeader = headerIdx >= 0;

  const idxMedia = findColumnIndex(headers, [
    'nama media koran',
    'nama media',
    'media koran',
    'media',
    'koran',
  ]);
  const idxPetugas = findColumnIndex(headers, ['nama petugas', 'petugas']);
  const idxTarif = findColumnIndex(headers, ['tarif bln', 'tarif bulanan', 'tarif']);
  const idxKet = findColumnIndex(headers, ['keterangan', 'catatan']);

  const colMedia = idxMedia >= 0 ? idxMedia : 1;
  const colPetugas = idxPetugas >= 0 ? idxPetugas : hasExplicitHeader ? -1 : 2;
  const colTarif = idxTarif >= 0 ? idxTarif : hasExplicitHeader ? -1 : 3;
  const colKet = idxKet >= 0 ? idxKet : hasExplicitHeader ? -1 : 17;

  const result: Array<Omit<RekapPembayaranKoranRow, 'id'>> = [];
  const rowMeta: RekapPembayaranKoranImportMeta[] = [];

  for (let r = startRow; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    const rawMedia = cellStr(row, colMedia);
    const namaMedia = clampStr(canonicalizeMediaName(rawMedia), 200);
    if (
      !namaMedia ||
      isSummaryOrEmptyName(namaMedia) ||
      namaMedia.toUpperCase().includes('TOTAL PEMBAYARAN')
    ) {
      continue;
    }

    const petugasProvided = colPetugas >= 0 && !isCellBlank(row, colPetugas);
    const tarifProvided = colTarif >= 0 && !isCellBlank(row, colTarif);
    const tarifBulanan = colTarif >= 0 ? cellCurrencyNum(row, colTarif) : 0;
    const { bulan, bulanProvided } = readMonthlyColumnsFromRow(
      row,
      headers,
      (colTarif >= 0 ? colTarif : colMedia) + 1
    );
    const namaPetugas = colPetugas >= 0 ? clampStr(cellStr(row, colPetugas), 200) : '';
    const ketProvided = colKet >= 0 && !isCellBlank(row, colKet);
    const keterangan = colKet >= 0 ? clampStr(cellStr(row, colKet), 500) : '';

    rowMeta.push({
      petugasProvided,
      tarifProvided: tarifProvided && tarifBulanan > 0,
      ketProvided,
      bulanProvided,
    });
    result.push({
      namaMedia,
      namaPetugas,
      tarifBulanan,
      bulan,
      keterangan,
    });
  }
  return { tahun: detectedYear, rows: result, rowMeta };
}
