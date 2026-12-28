import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseKeuanganPenerimaanSdRows,
  parseKeuanganRincianRows,
} from '../src/utils/excelFinanceParsers';
import {
  mergeAgendaImport,
  mergeDaftar1Import,
  mergeKeuanganPenerimaanSdImport,
  mergeProfilGuruImport,
} from '../src/utils/excelImportMerge';
import { parseProfilSekolahRows } from '../src/utils/excelKepegawaianParsers';
import { createEmptyMonthlyAmounts, type RekapKoranState } from '../src/utils/rekapKoranStorage';
import type { AgendaItem, Daftar1SiswaItem, ProfilGuruItem } from '../src/types/finance';
import { createEmptyDaftar1SiswaPayload } from '../src/utils/daftar1Template';

function makeBaseRekapState(tahun = 2026): RekapKoranState {
  return {
    tahun,
    rincianPemasukan: [],
    rincianPengeluaran: [],
    penerimaanSd: [],
    pembayaranKoran: [],
  };
}

describe('Excel Row Parsers (Kepegawaian & Keuangan)', () => {
  it('parses Profil Sekolah rows and flags presentFields accurately', () => {
    const parsed = parseProfilSekolahRows([
      ['No', 'Nama Sekolah', 'NPSN', 'Status', 'Nama Kepala Sekolah', 'Alamat'],
      [1, 'SDN 1 Selaawi', '20226702', 'Negeri', '', 'Jl. Raya Selaawi No. 1'],
      [2, 'TOTAL', '', '', '', ''],
    ]);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].namaSekolah, 'SDN 1 Selaawi');
    assert.equal(parsed.rows[0].npsn, '20226702');
    assert.equal(parsed.presentFields[0].namaKepalaSekolah, false);
    assert.equal(parsed.presentFields[0].alamat, true);
  });

  it('parses Rekap Penerimaan SD rows with year detection and per-month metadata', () => {
    const parsed = parseKeuanganPenerimaanSdRows([
      ['REKAP PENERIMAAN KORAN SD TAHUN 2026'],
      ['No', 'Nama Sekolah', 'Tarif/Bln', 'Jan', 'Feb', 'Mar', 'Keterangan'],
      [1, 'SDN 1 Selaawi', 185000, 185000, '', 185000, 'Lunas Q1'],
    ]);
    assert.equal(parsed.tahun, 2026);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].bulan.jan, 185000);
    assert.equal(parsed.rows[0].bulan.feb, 0);
    assert.equal(parsed.rowMeta[0].tarifProvided, true);
    assert.equal(parsed.rowMeta[0].bulanProvided.jan, true);
    assert.equal(parsed.rowMeta[0].bulanProvided.feb, false);
    assert.equal(parsed.rowMeta[0].bulanProvided.mar, true);
  });

  it('parses flat Rekap Keseluruhan rows into pemasukan and pengeluaran', () => {
    const parsed = parseKeuanganRincianRows([
      ['No', 'Jenis', 'Tanggal', 'Kategori', 'Nominal', 'Keterangan', 'Tahun'],
      [1, 'Pemasukan', '2026-12-03', 'SDN 1 Selaawi — Koran', 'Rp 185.000', 'SDN 1 Selaawi', 2026],
      [2, 'Pengeluaran', '2026-12-05', 'Pembayaran Media', 515000, 'Radar Garut', 2026],
      ['TOTAL', '', '', '', 700000, '', ''],
    ]);
    assert.equal(parsed.tahun, 2026);
    assert.equal(parsed.pemasukan.length, 1);
    assert.equal(parsed.pengeluaran.length, 1);
    assert.equal(parsed.pemasukan[0].pemasukan, 185000);
    assert.equal(parsed.pengeluaran[0].pengeluaran, 515000);
  });
});

describe('Excel Import Merge Helpers', () => {
  it('merges Agenda rows preserving unprovided fields and scoping school users', () => {
    const existing: AgendaItem[] = [
      {
        id: 'ag-1',
        tanggal: '2026-12-15',
        waktu: '09:00',
        judul: 'Rapat Koordinasi',
        kategori: 'Rapat',
        catatan: 'Catatan lama',
        selesai: false,
        schoolName: 'SDN 1 Selaawi',
        createdAt: '2026-12-01T00:00:00Z',
      },
    ];
    const res = mergeAgendaImport({
      existing,
      rows: [
        {
          tanggal: '2026-12-15',
          waktu: '',
          judul: 'Rapat Koordinasi',
          kategori: 'Lainnya',
          catatan: 'Catatan baru',
          selesai: true,
          schoolName: 'SDN 1 Selaawi',
        },
        {
          tanggal: '2026-12-16',
          waktu: '10:00',
          judul: 'Agenda Sekolah Lain',
          kategori: 'Administrasi',
          catatan: '',
          selesai: false,
          schoolName: 'SDN 2 Selaawi',
        },
      ],
      presentFields: [
        { waktu: false, kategori: false, catatan: true, selesai: true, schoolName: true },
        { waktu: true, kategori: true, catatan: false, selesai: true, schoolName: true },
      ],
      mode: 'replace',
      assignedSchool: 'SDN 1 Selaawi',
      nowIso: '2026-12-27T00:00:00Z',
    });

    assert.equal(res.emptyForScope, false);
    assert.equal(res.importedCount, 1);
    assert.equal(res.updated, 1);
    assert.equal(res.added, 0);
    assert.equal(res.nextList[0].waktu, '09:00');
    assert.equal(res.nextList[0].kategori, 'Rapat');
    assert.equal(res.nextList[0].catatan, 'Catatan baru');
    assert.equal(res.nextList[0].selesai, true);
  });

  it('merges Rekap Penerimaan SD months without overwriting unprovided months', () => {
    const baseBulan = createEmptyMonthlyAmounts();
    baseBulan.jan = 185000;
    baseBulan.feb = 185000;
    const baseState = makeBaseRekapState(2026);
    baseState.penerimaanSd = [
      {
        id: 'sd-1',
        namaSekolah: 'SDN 1 Selaawi',
        tarifBulanan: 185000,
        bulan: baseBulan,
        keterangan: 'Tarif Rp185.000/bln',
      },
    ];

    const importBulan = createEmptyMonthlyAmounts();
    importBulan.mar = 190000;
    const bulanProvided = Object.fromEntries(
      Object.keys(importBulan).map((k) => [k, k === 'mar'])
    ) as Record<keyof typeof importBulan, boolean>;

    const res = mergeKeuanganPenerimaanSdImport({
      baseState,
      rows: [
        {
          namaSekolah: 'sdn 1 selaawi',
          tarifBulanan: 0,
          bulan: importBulan,
          keterangan: '',
        },
      ],
      rowMeta: [{ tarifProvided: false, ketProvided: false, bulanProvided }],
      mode: 'merge',
      assignedSchool: null,
    });

    assert.equal(res.updated, 1);
    assert.equal(res.nextState.penerimaanSd[0].bulan.jan, 185000);
    assert.equal(res.nextState.penerimaanSd[0].bulan.feb, 185000);
    assert.equal(res.nextState.penerimaanSd[0].bulan.mar, 190000);
    assert.equal(res.nextState.penerimaanSd[0].tarifBulanan, 185000);
  });

  it('preserves other periods during Daftar 1 replace mode and keeps metadata on merge', () => {
    const oldItem: Daftar1SiswaItem = {
      ...createEmptyDaftar1SiswaPayload('SDN 1 Selaawi', 'N', '20226702', 'IZIN-1', '1950'),
      id: 'd1s-old',
      bulan: 'November',
      tahun: '2026',
    };
    const samePeriodItem: Daftar1SiswaItem = {
      ...createEmptyDaftar1SiswaPayload('SDN 1 Selaawi', 'N', '20226702', 'IZIN-2', '1950'),
      id: 'd1s-dec',
      bulan: 'Desember',
      tahun: '2026',
    };
    const incomingPayload = {
      ...createEmptyDaftar1SiswaPayload('SDN 1 Selaawi', 'N', '', '', ''),
      bulan: 'Desember',
      tahun: '2026',
    };

    const replaced = mergeDaftar1Import<Daftar1SiswaItem>({
      existing: [oldItem, samePeriodItem],
      rows: [incomingPayload],
      mode: 'replace',
      assignedSchool: null,
      idPrefix: 'd1s',
      todayIso: '2026-12-27',
      preserveSiswaMeta: true,
    });
    assert.equal(replaced.total, 2);
    assert.ok(replaced.nextList.some((r) => r.bulan === 'November'));

    const merged = mergeDaftar1Import<Daftar1SiswaItem>({
      existing: [oldItem, samePeriodItem],
      rows: [incomingPayload],
      mode: 'merge',
      assignedSchool: null,
      idPrefix: 'd1s',
      todayIso: '2026-12-27',
      preserveSiswaMeta: true,
    });
    assert.equal(merged.updated, 1);
    const updatedDec = merged.nextList.find((r) => r.bulan === 'Desember');
    assert.equal(updatedDec?.npsn, '20226702');
    assert.equal(updatedDec?.noIzinOperasional, 'IZIN-2');
    assert.equal(updatedDec?.thPendirian, '1950');
  });

  it('matches Profil Guru by normalized NIP digits and updates only provided fields', () => {
    const existing: ProfilGuruItem[] = [
      {
        id: 'pg-1',
        nama: 'Ahmad Fauzi, S.Pd.',
        nip: '198505122010011012',
        asalSekolah: 'SDN 1 Selaawi',
        tempatTanggalLahir: 'Garut, 12 Mei 1985',
        status: 'ASN',
        agama: 'Islam',
        jenisPtk: 'Guru Kelas',
        pendidikanTerakhir: 'D4 / S1',
        tahunSertifikasi: '2018',
      },
    ];
    const res = mergeProfilGuruImport({
      existing,
      rows: [
        {
          nama: 'Ahmad Fauzi, S.Pd.',
          nip: '19850512 201001 1 012',
          asalSekolah: undefined,
          tempatTanggalLahir: '',
          status: 'Non ASN',
          agama: 'Islam',
          jenisPtk: 'Guru Kelas',
          pendidikanTerakhir: 'S2',
          tahunSertifikasi: '',
        },
      ],
      presentFields: [
        {
          nip: false,
          asalSekolah: false,
          tempatTanggalLahir: false,
          status: false,
          agama: false,
          jenisPtk: false,
          pendidikanTerakhir: true,
          tahunSertifikasi: false,
        },
      ],
      mode: 'merge',
      assignedSchool: null,
    });

    assert.equal(res.updated, 1);
    assert.equal(res.added, 0);
    assert.equal(res.nextList[0].status, 'ASN');
    assert.equal(res.nextList[0].pendidikanTerakhir, 'S2');
    assert.equal(res.nextList[0].tahunSertifikasi, '2018');
  });
});
