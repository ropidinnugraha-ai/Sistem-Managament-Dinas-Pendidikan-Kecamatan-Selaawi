import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildDaftar1OfficialWorkbook,
  findProfilSekolahByName,
  inferGenderFromNip,
} from '../src/utils/daftar1OfficialWorkbook';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
} from '../src/utils/daftar1Template';
import type {
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../src/types/finance';

function makeProfilSekolah(overrides?: Partial<ProfilSekolahItem>): ProfilSekolahItem {
  return {
    id: 'ps-1',
    namaSekolah: 'SDN 1 Selaawi',
    npsn: '20201234',
    status: 'Negeri',
    namaKepalaSekolah: 'Drs. Budi Santoso',
    nipKepalaSekolah: '197001011995031001',
    statusKepalaSekolah: 'Depinitip',
    golonganJabatan: 'Pembina / IV-a',
    gugus: 'Gugus I',
    namaPengawas: 'H. Ahmad, M.Pd.',
    nipPengawas: 'NIP. 196805051990021002',
    alamat: 'Jl. Raya Selaawi No. 12, Desa Selaawi, Kec. Selaawi',
    ...overrides,
  };
}

function makeSiswa(
  id: string,
  bulan: string,
  tahun: string,
  k1l: number,
  k1p: number
): Daftar1SiswaItem {
  const base = createEmptyDaftar1SiswaPayload();
  return {
    ...base,
    id,
    namaSekolah: 'SDN 1 Selaawi',
    npsn: '20201234',
    statusSekolah: 'N',
    thPendirian: '1975',
    bulan,
    tahun,
    kelasJenisKelamin: {
      ...base.kelasJenisKelamin,
      k1: { l: k1l, p: k1p },
      k2: { l: 10, p: 12 },
    },
    rombel: { r1: 1, r2: 1, r3: 1, r4: 1, r5: 1, r6: 1 },
    usia: {
      ...base.usia,
      kurang7: { l: k1l, p: k1p },
      u8: { l: 10, p: 12 },
    },
    agama: {
      ...base.agama,
      islam: { l: k1l + 10, p: k1p + 12 },
    },
    abk: {
      kurang7: { l: 1, p: 0 },
      u7_12: { l: 0, p: 1 },
      lebih12: { l: 0, p: 0 },
    },
  };
}

describe('daftar1OfficialWorkbook', () => {
  it('infers gender from 15th digit of 18-digit NIP', () => {
    assert.equal(inferGenderFromNip('198501012010011002'), 'L');
    assert.equal(inferGenderFromNip('19850101 201001 2 002'), 'P');
    assert.equal(inferGenderFromNip('12345'), '');
    assert.equal(inferGenderFromNip(''), '');
    assert.equal(inferGenderFromNip(null), '');
  });

  it('matches exact 93-column CSV coordinates and links Hal 1 to Hal 2', async () => {
    const profil = makeProfilSekolah();
    const guruList: ProfilGuruItem[] = [
      // Duplicate of Kepsek by NIP -> must be deduplicated in Hal 2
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
        nama: 'Siti Rahma, S.Pd.',
        nip: '199002022015032004',
        asalSekolah: 'SDN 1 Selaawi',
        tempatTanggalLahir: 'Garut, 2 Feb 1990',
        status: 'ASN',
        agama: 'Islam',
        jenisPtk: 'Guru Kelas',
        pendidikanTerakhir: 'S1',
        tahunSertifikasi: '2020',
      },
      // Different school -> must NOT appear
      {
        id: 'g-other',
        nama: 'Orang Sekolah Lain',
        nip: '199101012019031005',
        asalSekolah: 'SDN 2 Samida',
        tempatTanggalLahir: 'Garut, 1 Jan 1991',
        status: 'ASN',
        agama: 'Islam',
        jenisPtk: 'Guru Kelas',
        pendidikanTerakhir: 'S1',
        tahunSertifikasi: '',
      },
    ];
    const tendikList: ProfilTendikItem[] = [
      {
        id: 't-1',
        nama: 'Dedi Kurniawan',
        nip: '',
        asalSekolah: 'SDN 1 Selaawi',
        tempatTanggalLahir: 'Garut, 5 Mei 1995',
        status: 'Non ASN',
        agama: 'Islam',
        jenisPtk: 'Operator Sekolah',
        pendidikanTerakhir: 'SMA',
      },
    ];

    const siswaNow = makeSiswa('s-now', 'Mei', '2026', 14, 15);
    const siswaPrev = makeSiswa('s-prev', 'April', '2026', 13, 15);

    const wb = await buildDaftar1OfficialWorkbook({
      schoolName: 'SDN 1 Selaawi',
      bulan: 'Mei',
      tahun: '2026',
      profilSekolah: profil,
      profilGuruList: guruList,
      profilTendikList: tendikList,
      daftar1SiswaList: [siswaNow, siswaPrev],
      daftar1GuruList: [],
      daftar1TendikList: [],
      signer: null,
    });

    assert.deepEqual(
      wb.worksheets.map((s) => s.name),
      ['DAFTAR I Hal 1', 'DAFTAR I Hal 2']
    );

    const ws1 = wb.getWorksheet('DAFTAR I Hal 1')!;
    const ws2 = wb.getWorksheet('DAFTAR I Hal 2')!;

    // Exact CSV reference anchors for profile & sections
    assert.equal(ws1.getCell('B1').value, 'NAMA SD : SDN 1 SELAAWI');
    assert.equal(ws1.getCell('A6').value, 'DAFTAR I');
    assert.equal(ws1.getCell('A7').value, 'Bulan');
    assert.equal(ws1.getCell('A8').value, 'Mei 2026');
    assert.equal(ws1.getCell('O3').value, 'Negeri');
    assert.equal(ws1.getCell('O5').value, '1975');
    assert.equal(ws1.getCell('O7').value, '20201234');
    assert.equal(ws1.getCell('O9').value, 'Selaawi');
    assert.equal(ws1.getCell('O10').value, 'Selaawi');

    assert.equal(ws1.getCell('A12').value, 'A. SISWA');
    assert.equal(ws1.getCell('B14').value, 'Tk. I. A');
    assert.equal(ws1.getCell('F14').value, 'Tk. I.B');
    assert.equal(ws1.getCell('AH14').value, 'Tk. V');
    assert.equal(ws1.getCell('AP14').value, 'Tk. VI.B');
    assert.equal(ws1.getCell('A25').value, 'B. TANAH');
    assert.equal(ws1.getCell('AB25').value, 'C. BANGUNAN');
    assert.equal(ws1.getCell('A32').value, 'D. JENIS RUANG');
    assert.equal(ws1.getCell('AC32').value, 'E. SARANA PENDUKUNG');
    assert.equal(ws1.getCell('AZ1').value, 'F. PERLENGKAPAN');
    assert.equal(ws1.getCell('AZ15').value, 'G. BUKU PEGANGAN');
    assert.match(String(ws1.getCell('AZ19').value), /^H\. ALAT PERAGA/);
    assert.match(String(ws1.getCell('AZ21').value), /^I\. SUMBER DANA/);
    assert.equal(ws1.getCell('AZ23').value, 'J. PENGGUNAAN DANA (Ribuan)');
    assert.equal(ws1.getCell('BW23').value, 'K. ABSENSI MURID');
    assert.equal(ws1.getCell('BW29').value, 'ABSENSI GURU');
    assert.equal(ws1.getCell('BW33').value, 'JUMLAH GURU DAN STAF');

    // Hal 1: Previous & Current month students + exact CSV formula anchors
    assert.equal(ws1.getCell('B16').value, 13);
    assert.equal(ws1.getCell('D16').value, 15);
    assert.equal(ws1.getCell('B19').value, 14);
    assert.equal(ws1.getCell('D19').value, 15);
    assert.deepEqual(ws1.getCell('AT19').value, {
      formula: 'B19+F19+J19+N19+R19+V19+Z19+AD19+AH19+AL19+AP19',
    });
    assert.deepEqual(ws1.getCell('AU19').value, {
      formula: 'D19+H19+L19+P19+T19+X19+AB19+AF19+AJ19+AN19+AR19',
    });
    assert.deepEqual(ws1.getCell('AV19').value, { formula: 'AT19+AU19' });

    // Hal 1: Age totals & Financial formulas at exact CSV anchors
    assert.deepEqual(ws1.getCell('Z21').value, { formula: 'B21+F21+J21+N21+R21+V21' });
    assert.deepEqual(ws1.getCell('AF21').value, { formula: 'D21+H21+L21+P21+T21+X21' });
    assert.deepEqual(ws1.getCell('AT21').value, { formula: 'Z21+AF21' });
    assert.deepEqual(ws1.getCell('CE22').value, { formula: 'SUM(BG22:CD22)' });
    assert.deepEqual(ws1.getCell('BO38').value, { formula: 'SUM(BO25:BO37)' });
    assert.deepEqual(ws1.getCell('BO39').value, { formula: 'CE22-BO38' });

    // Hal 1: Cross-sheet formulas referencing DAFTAR I Hal 2 at CA34..CA36
    const guruLF = ws1.getCell('CA34').value as { formula?: string };
    const guruPF = ws1.getCell('CA35').value as { formula?: string };
    const guruTotF = ws1.getCell('CA36').value as { formula?: string };
    assert.match(guruLF.formula ?? '', /^'DAFTAR I Hal 2'!D\d+$/);
    assert.match(guruPF.formula ?? '', /^'DAFTAR I Hal 2'!D\d+$/);
    assert.match(guruTotF.formula ?? '', /^'DAFTAR I Hal 2'!F\d+$/);

    // Hal 2: Kepsek + 1 deduplicated Guru + 1 Tendik (school-other excluded)
    const namesInHal2: string[] = [];
    ws2.eachRow((row) => {
      const nameVal = row.getCell(2).value;
      if (typeof nameVal === 'string') namesInHal2.push(nameVal);
    });
    assert.ok(namesInHal2.includes('Drs. Budi Santoso'));
    assert.ok(namesInHal2.includes('Siti Rahma, S.Pd.'));
    assert.ok(namesInHal2.includes('Dedi Kurniawan'));
    assert.ok(!namesInHal2.includes('Budi Santoso')); // deduplicated
    assert.ok(!namesInHal2.includes('Orang Sekolah Lain')); // filtered out

    // Print area matches exact 93×39 grid
    assert.equal(ws1.pageSetup.printArea, 'A1:CO39');

    // Verify workbook can serialize to valid xlsx buffer
    const buf = await wb.xlsx.writeBuffer();
    assert.ok(buf.byteLength > 2000);
  });

  it('falls back to Daftar 1 Guru/Tendik aggregates when Hal 2 profiles are empty', async () => {
    const guruBase = createEmptyDaftar1GuruPayload();
    const guruRekap: Daftar1GuruItem = {
      ...guruBase,
      id: 'dg-1',
      namaSekolah: 'SDN 1 Selaawi',
      bulan: 'Mei',
      tahun: '2026',
      statusAsn: { ...guruBase.statusAsn, gol3: { l: 2, p: 3 } },
    };
    const tendikBase = createEmptyDaftar1Payload();
    const tendikRekap: Daftar1Item = {
      ...tendikBase,
      id: 'dt-1',
      namaSekolah: 'SDN 1 Selaawi',
      bulan: 'Mei',
      tahun: '2026',
      statusNonAsn: { ...tendikBase.statusNonAsn, pttHonorer: { l: 1, p: 0 } },
    };

    const wb = await buildDaftar1OfficialWorkbook({
      schoolName: 'SDN 1 Selaawi',
      bulan: 'Mei',
      tahun: '2026',
      profilSekolah: makeProfilSekolah({ namaKepalaSekolah: '', nipKepalaSekolah: 'NIP. 19700101' }),
      profilGuruList: [],
      profilTendikList: [],
      daftar1SiswaList: [],
      daftar1GuruList: [guruRekap],
      daftar1TendikList: [tendikRekap],
      signer: null,
    });

    const ws1 = wb.getWorksheet('DAFTAR I Hal 1')!;
    const ws2 = wb.getWorksheet('DAFTAR I Hal 2')!;

    assert.equal(ws1.getCell('CA34').value, 3); // 2 guru L + 1 tendik L
    assert.equal(ws1.getCell('CA35').value, 3); // 3 guru P + 0 tendik P
    assert.deepEqual(ws1.getCell('CA36').value, { formula: 'CA34+CA35' });

    // Guard against double "NIP. NIP." prefix on signature block
    let foundDoubleNip = false;
    ws2.eachRow((row) => {
      row.eachCell((cell) => {
        if (typeof cell.value === 'string' && cell.value.includes('NIP. NIP.')) {
          foundDoubleNip = true;
        }
      });
    });
    assert.equal(foundDoubleNip, false);
  });

  it('finds matching school profile ignoring case/punctuation variance', () => {
    const list = [makeProfilSekolah({ namaSekolah: 'SDN 1 Selaawi' })];
    assert.ok(findProfilSekolahByName(list, 'sdn 1 selaawi'));
    assert.equal(findProfilSekolahByName(list, 'SDN 9 Tidak Ada'), null);
  });
});
