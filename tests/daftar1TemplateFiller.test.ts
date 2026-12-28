import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ExcelJS from 'exceljs';
import {
  fillUploadedDaftar1Template,
  inspectDaftar1TemplateSheets,
} from '../src/utils/daftar1TemplateFiller';
import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
} from '../src/utils/daftar1TemplateStorage';
import { createEmptyDaftar1SiswaPayload } from '../src/utils/daftar1Template';
import type {
  Daftar1SiswaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../src/types/finance';

function getWorkbookCtor() {
  return (
    ExcelJS.Workbook ??
    (ExcelJS as unknown as { default: { Workbook: typeof ExcelJS.Workbook } }).default.Workbook
  );
}

async function makeCustomAdminTemplate(includeHal2: boolean): Promise<ArrayBuffer> {
  const WorkbookCtor = getWorkbookCtor();
  const wb = new WorkbookCtor();
  const ws1 = wb.addWorksheet('DAFTAR I Hal 1');
  ws1.getColumn(1).width = 23.5;

  // Custom styled title (distinct yellow fill + red bold font to prove styles are preserved verbatim)
  ws1.mergeCells('B1:AY2');
  const title = ws1.getCell('B1');
  title.value = 'NAMA SD : ???????';
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF59D' } };
  title.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFB71C1C' } };

  ws1.getCell('A7').value = 'Bulan';
  ws1.getCell('A8').value = '?????????.';

  ws1.getCell('B3').value = 'a. Status Sekolah';
  ws1.getCell('N3').value = ':';
  ws1.getCell('O3').value = '????';
  ws1.getCell('B5').value = 'c. Tahun Pendirian';
  ws1.getCell('N5').value = ':';
  ws1.getCell('B7').value = 'e. NPSN';
  ws1.getCell('N7').value = ':';
  ws1.getCell('B8').value = 'f. Alamat';
  ws1.getCell('N8').value = ':';
  ws1.getCell('B9').value = 'g. Desa';
  ws1.getCell('N9').value = ':';

  // Exact class/rombel layout
  ws1.mergeCells('B14:E14');
  ws1.getCell('B14').value = 'Tk. I. A';
  ws1.mergeCells('F14:I14');
  ws1.getCell('F14').value = 'Tk. I.B';
  ws1.mergeCells('J14:M14');
  ws1.getCell('J14').value = 'Tk. II.A';
  ws1.mergeCells('R14:U14');
  ws1.getCell('R14').value = 'Tk. III.A';
  ws1.mergeCells('Z14:AC14');
  ws1.getCell('Z14').value = 'Tk. IV.A';
  ws1.mergeCells('AH14:AK14');
  ws1.getCell('AH14').value = 'Tk. V';
  ws1.mergeCells('AL14:AO14');
  ws1.getCell('AL14').value = 'Tk. VI.A';

  ws1.getCell('B15').value = 'L';
  ws1.getCell('D15').value = 'P';
  ws1.getCell('J15').value = 'L';
  ws1.getCell('L15').value = 'P';
  ws1.getCell('R15').value = 'L';
  ws1.getCell('T15').value = 'P';
  ws1.getCell('Z15').value = 'L';
  ws1.getCell('AB15').value = 'P';
  ws1.getCell('AH15').value = 'L';
  ws1.getCell('AJ15').value = 'P';
  ws1.getCell('AL15').value = 'L';
  ws1.getCell('AN15').value = 'P';

  ws1.getCell('A16').value = 'Data bulan lalu';
  ws1.getCell('A19').value = 'Jumlah Akhir';
  // Formula that MUST be preserved intact
  ws1.getCell('AT19').value = { formula: 'B19+J19' };

  // Age row
  ws1.getCell('A20').value = 'Siswa Menurut Umur';
  ws1.mergeCells('B20:E20');
  ws1.getCell('B20').value = '<=7 th';
  ws1.mergeCells('F20:I20');
  ws1.getCell('F20').value = '8 th';

  // Putus Sekolah
  ws1.getCell('A23').value = 'Putus Sekolah';

  // Guru & Staf box
  ws1.getCell('BW33').value = 'JUMLAH GURU DAN STAF';
  ws1.mergeCells('BW34:BZ34');
  ws1.getCell('BW34').value = 'L';
  ws1.mergeCells('BW35:BZ35');
  ws1.getCell('BW35').value = 'P';
  ws1.mergeCells('BW36:BZ36');
  ws1.getCell('BW36').value = 'Total';
  ws1.getCell('CA36').value = { formula: 'CA34+CA35' };

  if (includeHal2) {
    const ws2 = wb.addWorksheet('DAFTAR I Hal 2');
    ws2.getCell('A1').value = 'Nama Sekolah';
    ws2.getCell('A5').value = 'No';
    ws2.getCell('B5').value = 'Nama Lengkap';
    ws2.getCell('C5').value = 'NIP';
    ws2.getCell('D5').value = 'L/P';
    ws2.getCell('E5').value = 'Status';
    ws2.getCell('F5').value = 'Jabatan';
    ws2.getCell('B6').font = { name: 'Times New Roman', size: 10, italic: true };
  }

  const out = await wb.xlsx.writeBuffer();
  return out instanceof ArrayBuffer ? out : new Uint8Array(out).buffer;
}

function makeSampleParams() {
  const baseSiswa = createEmptyDaftar1SiswaPayload();
  const siswaNow: Daftar1SiswaItem = {
    ...baseSiswa,
    id: 's-now',
    namaSekolah: 'SDN 1 Selaawi',
    npsn: '20201234',
    statusSekolah: 'N',
    thPendirian: '1980',
    bulan: 'Juni',
    tahun: '2026',
    kelasJenisKelamin: {
      ...baseSiswa.kelasJenisKelamin,
      k1: { l: 12, p: 11 },
      k2: { l: 9, p: 10 },
    },
    usia: {
      ...baseSiswa.usia,
      kurang7: { l: 7, p: 6 },
      u8: { l: 5, p: 5 },
    },
    keluar: {
      ...baseSiswa.keluar,
      putusSekolah: { l: 1, p: 0 },
    },
  };
  const siswaPrev: Daftar1SiswaItem = {
    ...baseSiswa,
    id: 's-prev',
    namaSekolah: 'SDN 1 Selaawi',
    bulan: 'Mei',
    tahun: '2026',
    kelasJenisKelamin: {
      ...baseSiswa.kelasJenisKelamin,
      k1: { l: 11, p: 11 },
    },
  };
  const profilSekolah: ProfilSekolahItem = {
    id: 'ps-1',
    namaSekolah: 'SDN 1 Selaawi',
    npsn: '20201234',
    status: 'Negeri',
    namaKepalaSekolah: 'Drs. Budi Santoso',
    nipKepalaSekolah: '197001011995031001',
    golonganJabatan: 'Pembina / IV-a',
    gugus: 'Gugus I',
    namaPengawas: 'H. Ahmad',
    nipPengawas: '196805051990021002',
    alamat: 'Jl. Merdeka No. 1, Desa Selaawi',
  };
  const profilGuruList: ProfilGuruItem[] = [
    {
      id: 'g-dup',
      nama: 'Budi Santoso',
      nip: '197001011995031001',
      asalSekolah: 'SDN 1 Selaawi',
      tempatTanggalLahir: 'Garut, 1 Jan 1970',
      status: 'ASN',
      agama: 'Islam',
      jenisPtk: 'Kepala Sekolah',
      pendidikanTerakhir: 'S1',
      tahunSertifikasi: '2012',
    },
    {
      id: 'g-1',
      nama: 'Rina Marlina',
      nip: '199203042019032001',
      asalSekolah: 'SDN 1 Selaawi',
      tempatTanggalLahir: 'Garut, 4 Mar 1992',
      status: 'ASN',
      agama: 'Islam',
      jenisPtk: 'Guru Kelas',
      pendidikanTerakhir: 'S1',
      tahunSertifikasi: '2022',
    },
  ];
  const profilTendikList: ProfilTendikItem[] = [
    {
      id: 't-1',
      nama: 'Agus Setiawan',
      nip: '198801012020121003',
      asalSekolah: 'SDN 1 Selaawi',
      tempatTanggalLahir: 'Garut, 1 Jan 1988',
      status: 'ASN',
      agama: 'Islam',
      jenisPtk: 'Operator',
      pendidikanTerakhir: 'S1',
    },
  ];

  return {
    schoolName: 'SDN 1 Selaawi',
    bulan: 'Juni',
    tahun: '2026',
    profilSekolah,
    profilGuruList,
    profilTendikList,
    daftar1SiswaList: [siswaNow, siswaPrev],
    daftar1GuruList: [],
    daftar1TendikList: [],
  };
}

describe('daftar1TemplateFiller & storage helpers', () => {
  it('round-trips ArrayBuffer through base64 accurately', () => {
    const src = new Uint8Array([0, 1, 2, 127, 128, 254, 255]).buffer;
    const encoded = arrayBufferToBase64(src);
    const decoded = new Uint8Array(base64ToArrayBuffer(encoded));
    assert.deepEqual(Array.from(decoded), [0, 1, 2, 127, 128, 254, 255]);
  });

  it('preserves admin template styles, widths, merges, and formulas while filling app data', async () => {
    const tplBuf = await makeCustomAdminTemplate(true);
    const sheets = await inspectDaftar1TemplateSheets(tplBuf);
    assert.deepEqual(sheets, ['DAFTAR I Hal 1', 'DAFTAR I Hal 2']);

    const filled = await fillUploadedDaftar1Template(tplBuf, makeSampleParams());
    const ws1 = filled.getWorksheet('DAFTAR I Hal 1')!;
    const ws2 = filled.getWorksheet('DAFTAR I Hal 2')!;

    // Data injected into exact template cells
    assert.equal(ws1.getCell('B1').value, 'NAMA SD : SDN 1 SELAAWI');
    assert.equal(ws1.getCell('A8').value, 'Juni 2026');
    assert.equal(ws1.getCell('O3').value, 'Negeri');
    assert.equal(ws1.getCell('O5').value, '1980');
    assert.equal(ws1.getCell('O7').value, '20201234');
    assert.equal(ws1.getCell('O9').value, 'Selaawi');
    assert.equal(ws1.getCell('B16').value, 11);
    assert.equal(ws1.getCell('D16').value, 11);
    assert.equal(ws1.getCell('B19').value, 12);
    assert.equal(ws1.getCell('D19').value, 11);
    assert.equal(ws1.getCell('J19').value, 9);
    assert.equal(ws1.getCell('L19').value, 10);
    assert.equal(ws1.getCell('B21').value, 7);
    assert.equal(ws1.getCell('D21').value, 6);
    assert.equal(ws1.getCell('B23').value, 1);

    // Teacher & staff totals written, formula preserved in CA36
    assert.equal(ws1.getCell('CA34').value, 2); // Kepsek (L) + Tendik (L)
    assert.equal(ws1.getCell('CA35').value, 1); // Guru Rina (P)
    assert.deepEqual(ws1.getCell('CA36').value, { formula: 'CA34+CA35' });

    // Original custom formatting MUST remain intact
    assert.equal(ws1.getColumn(1).width, 23.5);
    assert.equal(ws1.getCell('B1').font?.name, 'Calibri');
    assert.equal(ws1.getCell('B1').font?.color?.argb, 'FFB71C1C');
    assert.equal(
      (ws1.getCell('B1').fill as ExcelJS.FillPattern | undefined)?.fgColor?.argb,
      'FFFFF59D'
    );
    assert.deepEqual(ws1.getCell('AT19').value, { formula: 'B19+J19' });

    // Hal 2 populated in place with deduplicated Kepsek + Guru + Tendik & cloned font
    assert.equal(ws2.getCell('B6').value, 'Drs. Budi Santoso');
    assert.equal(ws2.getCell('B7').value, 'Rina Marlina');
    assert.equal(ws2.getCell('B8').value, 'Agus Setiawan');
    assert.equal(ws2.getCell('B7').font?.name, 'Times New Roman');
    assert.equal(ws2.getCell('B7').font?.italic, true);
  });

  it('keeps Sheet 1 untouched and appends DAFTAR I Hal 2 when uploaded template has only 1 sheet', async () => {
    const tplBuf = await makeCustomAdminTemplate(false);
    const filled = await fillUploadedDaftar1Template(tplBuf, makeSampleParams());
    assert.deepEqual(
      filled.worksheets.map((ws) => ws.name),
      ['DAFTAR I Hal 1', 'DAFTAR I Hal 2']
    );
    const ws2 = filled.getWorksheet('DAFTAR I Hal 2')!;
    assert.equal(ws2.getCell('B7').value, 'Drs. Budi Santoso');
    assert.equal(ws2.getCell('B8').value, 'Rina Marlina');
    assert.equal(ws2.getCell('B9').value, 'Agus Setiawan');
  });
});
