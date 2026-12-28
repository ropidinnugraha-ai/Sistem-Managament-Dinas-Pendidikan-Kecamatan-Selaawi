import * as XLSX from 'xlsx';
import type { ExcelImportTarget } from './excelImportTypes';
import { MONTH_KEYS, MONTH_LABELS } from './rekapKoranStorage';

export function downloadExcelTemplateForTarget(target: ExcelImportTarget): void {
  let sheetData: (string | number)[][] = [];
  let sheetTitle = 'Template';
  let filename = 'template-impor.xlsx';

  switch (target) {
    case 'dashboard-agenda':
      sheetTitle = 'Agenda Kerja';
      filename = 'template-agenda-kerja.xlsx';
      sheetData = [
        ['No', 'Tanggal', 'Waktu', 'Judul Agenda', 'Kategori', 'Catatan', 'Status', 'Sekolah'],
        [
          1,
          '2026-12-15',
          '09:00',
          'Rapat Koordinasi Korwil & Kepala Sekolah',
          'Rapat',
          'Membahas sinkronisasi Daftar 1 dan iuran koran',
          'Belum',
          '',
        ],
        [
          2,
          '2026-12-18',
          '13:30',
          'Rekap Penerimaan Koran SD Bulan Desember',
          'Keuangan',
          'Verifikasi bukti setoran sekolah binaan',
          'Belum',
          'SDN 1 Selaawi',
        ],
      ];
      break;

    case 'administrasi-surat':
      sheetTitle = 'Arsip Surat';
      filename = 'template-surat-masuk-keluar.xlsx';
      sheetData = [
        [
          'No',
          'Nomor Surat',
          'Tanggal',
          'Jenis Surat',
          'Tujuan / Pengirim',
          'Perihal',
          'Lampiran',
          'Isi Ringkas',
          'Sekolah',
        ],
        [
          1,
          '421.2/015/Korwil/XII/2026',
          '2026-12-10',
          'Keluar',
          'Seluruh Kepala SD Se-Kecamatan Selaawi',
          'Undangan Rapat Dinas Akhir Semester',
          '1 Berkas',
          'Rapat evaluasi Daftar 1 dan kepegawaian akhir tahun.',
          '',
        ],
        [
          2,
          '421.2/042/SDN1/XII/2026',
          '2026-12-11',
          'Masuk',
          'SDN 1 Selaawi',
          'Pengajuan Usulan Kenaikan Pangkat Guru',
          '2 Lembar',
          'Penyampaian berkas usulan pangkat berkala.',
          'SDN 1 Selaawi',
        ],
      ];
      break;

    case 'masa-pensiun':
      sheetTitle = 'Masa Kerja Pensiun ASN';
      filename = 'template-masa-kerja-pensiun.xlsx';
      sheetData = [
        [
          'No',
          'Kategori',
          'Nama',
          'NIP',
          'Unit Kerja / Sekolah',
          'Tanggal Lahir',
          'BUP',
          'TMT CPNS',
          'TMT PNS',
          'Golongan',
          'TMT Golongan',
          'MKG SK Tahun',
          'MKG SK Bulan',
          'PMK Tahun',
          'PMK Bulan',
        ],
        [
          1,
          'Kepala Sekolah',
          'Contoh Kepala Sekolah, S.Pd.',
          '197501012000031001',
          'SDN 1 Selaawi',
          '1975-01-01',
          60,
          '2000-03-01',
          '2001-06-01',
          'IV/b: Pembina Tingkat I',
          '2022-04-01',
          22,
          1,
          0,
          0,
        ],
        [
          2,
          'Guru ASN',
          'Ahmad Fauzi, S.Pd.',
          '198505122010011012',
          'SDN 1 Selaawi',
          '1985-05-12',
          60,
          '2010-01-01',
          '2011-03-01',
          'III/c: Penata',
          '2022-04-01',
          12,
          3,
          0,
          0,
        ],
      ];
      break;

    case 'keuangan-rincian':
      sheetTitle = 'Rekap Keseluruhan';
      filename = 'template-rekap-keseluruhan.xlsx';
      sheetData = [
        ['No', 'Jenis', 'Tanggal', 'Kategori', 'Nominal', 'Keterangan', 'Tahun'],
        [1, 'Pemasukan', '2026-12-03', 'SDN 1 Selaawi — Koran 1 Bln (Des)', 185000, 'SDN 1 Selaawi', 2026],
        [2, 'Pengeluaran', '2026-12-05', 'Pembayaran Radar Garut (1 Bln: Des)', 515000, 'Setoran Desember', 2026],
      ];
      break;

    case 'keuangan-penerimaan-sd':
      sheetTitle = 'Rekap Penerimaan SD';
      filename = 'template-rekap-penerimaan-sd.xlsx';
      sheetData = [
        ['No', 'Nama Sekolah', 'Tarif/Bln', ...MONTH_KEYS.map((k) => MONTH_LABELS[k]), 'Keterangan'],
        [
          1,
          'SDN 1 Selaawi',
          185000,
          185000, 185000, 185000, 185000, 185000, 185000,
          185000, 185000, 185000, 185000, 185000, 185000,
          'Tarif Rp185.000/bln',
        ],
      ];
      break;

    case 'keuangan-pembayaran-koran':
      sheetTitle = 'Rekap Pembayaran Koran';
      filename = 'template-rekap-pembayaran-koran.xlsx';
      sheetData = [
        ['No', 'Nama Media / Koran', 'Nama Petugas', 'Tarif/Bln', ...MONTH_KEYS.map((k) => MONTH_LABELS[k]), 'Keterangan'],
        [
          1,
          'Jurnal Media',
          'Petugas Media',
          540000,
          540000, 540000, 540000, 540000, 540000, 540000,
          540000, 540000, 540000, 540000, 540000, 540000,
          'Media Cetak',
        ],
      ];
      break;

    case 'profil-sekolah':
      sheetTitle = 'Profil Sekolah';
      filename = 'template-profil-sekolah.xlsx';
      sheetData = [
        [
          'No',
          'Nama Sekolah',
          'NPSN',
          'Status',
          'Nama Kepala Sekolah',
          'NIP Kepala Sekolah',
          'Status Kepala Sekolah',
          'Golongan/Jabatan',
          'Gugus',
          'Nama Pengawas',
          'NIP Pengawas',
          'Alamat',
        ],
        [
          1,
          'SDN 1 Selaawi',
          '20226702',
          'Negeri',
          'Contoh Kepala Sekolah, S.Pd.',
          '197501012000031001',
          'Depinitip',
          'IV/b: Pembina Tingkat I',
          'Gugus I',
          'Contoh Pengawas, M.Pd.',
          '196805151993031004',
          'Jl. Raya Selaawi No. 1',
        ],
        [
          2,
          'SD Linzani Selaawi',
          '20270427',
          'Swasta',
          'Contoh Kepala Sekolah, M.Pd.',
          '',
          'Depinitip',
          'Non ASN',
          'Gugus II',
          'Contoh Pengawas, M.Pd.',
          '196805151993031004',
          'Kec. Selaawi Kab. Garut',
        ],
      ];
      break;

    case 'profil-guru':
      sheetTitle = 'Profil Guru';
      filename = 'template-profil-guru.xlsx';
      sheetData = [
        [
          'No',
          'Nama',
          'NIP',
          'Asal Sekolah',
          'Tempat Tanggal Lahir',
          'Status',
          'Agama',
          'Jenis PTK',
          'Pendidikan Terakhir',
          'Tahun Sertifikasi',
          'Golongan',
          'TMT CPNS',
          'TMT Golongan',
        ],
        [
          1,
          'Ahmad Fauzi, S.Pd.',
          '198505122010011012',
          'SDN 1 Selaawi',
          'Garut, 12 Mei 1985',
          'ASN',
          'Islam',
          'Guru Kelas',
          'D4 / S1',
          '2018',
          'III/c: Penata',
          '2010-01-01',
          '2022-04-01',
        ],
        [
          2,
          'Siti Nurhaliza, S.Pd.I',
          '',
          'SDN 1 Selaawi',
          'Garut, 20 Agustus 1994',
          'Non ASN',
          'Islam',
          'Guru PAI',
          'D4 / S1',
          '',
          '',
          '',
          '',
        ],
      ];
      break;

    case 'profil-tendik':
      sheetTitle = 'Profil Tendik';
      filename = 'template-profil-tendik.xlsx';
      sheetData = [
        [
          'No',
          'Nama',
          'NIP',
          'Asal Sekolah',
          'Tempat Tanggal Lahir',
          'Status',
          'Agama',
          'Jenis PTK',
          'Pendidikan Terakhir',
          'Golongan',
          'TMT CPNS',
          'TMT Golongan',
        ],
        [
          1,
          'Dede Kurniawan',
          '',
          'SDN 1 Selaawi',
          'Garut, 03 April 1992',
          'Non ASN',
          'Islam',
          'Operator Sekolah',
          'D4 / S1',
          '',
          '',
          '',
        ],
        [
          2,
          'Asep Saepudin',
          '197809102007011005',
          'SDN 2 Selaawi',
          'Garut, 10 September 1978',
          'ASN',
          'Islam',
          'Tenaga Administrasi',
          'SMA / Sederajat',
          'II/d: Pengatur Tingkat I',
          '2007-01-01',
          '2021-10-01',
        ],
      ];
      break;

    case 'daftar1-siswa':
      sheetTitle = 'Daftar 1 Siswa';
      filename = 'template-daftar1-siswa.xlsx';
      sheetData = [
        [
          'No', 'Nama Sekolah', 'Status (N/S)', 'NPSN', 'No Izin Operasional', 'Th Pendirian',
          'Kelas 1 L', 'Kelas 1 P', 'Kelas 2 L', 'Kelas 2 P', 'Kelas 3 L', 'Kelas 3 P',
          'Kelas 4 L', 'Kelas 4 P', 'Kelas 5 L', 'Kelas 5 P', 'Kelas 6 L', 'Kelas 6 P',
          'Usia <7 L', 'Usia <7 P', 'Usia 8 L', 'Usia 8 P', 'Usia 9 L', 'Usia 9 P',
          'Usia 10 L', 'Usia 10 P', 'Usia 11 L', 'Usia 11 P', 'Usia >12 L', 'Usia >12 P',
          'Islam L', 'Islam P', 'Kristen L', 'Kristen P', 'Katolik L', 'Katolik P',
          'Hindu L', 'Hindu P', 'Budha L', 'Budha P', 'Konghucu L', 'Konghucu P', 'Agama Lainnya L', 'Agama Lainnya P',
          'Lulusan L', 'Lulusan P', 'Melanjutkan L', 'Melanjutkan P',
          'Mutasi L', 'Mutasi P', 'Putus Sekolah L', 'Putus Sekolah P', 'Wafat L', 'Wafat P', 'Dikeluarkan L', 'Dikeluarkan P',
          'ABK <7 L', 'ABK <7 P', 'ABK 7-12 L', 'ABK 7-12 P', 'ABK >12 L', 'ABK >12 P',
          'Rombel 1', 'Rombel 2', 'Rombel 3', 'Rombel 4', 'Rombel 5', 'Rombel 6',
        ],
        [
          1, 'SDN 1 Selaawi', 'N', '20226702', '', '1927',
          15, 14, 16, 15, 14, 16, 18, 17, 15, 15, 17, 16,
          12, 11, 16, 15, 14, 16, 18, 17, 15, 15, 20, 19,
          95, 93, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          30, 28, 30, 28,
          1, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 1, 0, 0, 0,
          1, 1, 1, 1, 1, 1,
        ],
      ];
      break;

    case 'daftar1-guru':
      sheetTitle = 'Daftar 1 Guru';
      filename = 'template-daftar1-guru.xlsx';
      sheetData = [
        [
          'No', 'Nama Sekolah', 'Status (N/S)', 'NPSN',
          'Paruh Waktu L', 'Paruh Waktu P', 'IX L', 'IX P', 'X L', 'X P',
          'GOL I L', 'GOL I P', 'GOL II L', 'GOL II P', 'GOL III L', 'GOL III P', 'GOL IV L', 'GOL IV P',
          'GBDT PROV L', 'GBDT PROV P', 'TKK L', 'TKK P', 'GTY L', 'GTY P', 'GTT/HONORER L', 'GTT/HONORER P',
          'Islam L', 'Islam P', 'Kristen L', 'Kristen P', 'Katolik L', 'Katolik P',
          'Hindu L', 'Hindu P', 'Budha L', 'Budha P', 'Konghucu L', 'Konghucu P', 'Agama Lainnya L', 'Agama Lainnya P',
          'Guru Kelas ASN L', 'Guru Kelas ASN P', 'Guru Kelas Non ASN L', 'Guru Kelas Non ASN P',
          'PAI ASN L', 'PAI ASN P', 'PAI Non ASN L', 'PAI Non ASN P',
          'PJOK ASN L', 'PJOK ASN P', 'PJOK Non ASN L', 'PJOK Non ASN P',
          'Bid Studi Lainnya ASN L', 'Bid Studi Lainnya ASN P', 'Bid Studi Lainnya Non ASN L', 'Bid Studi Lainnya Non ASN P',
          'SMA ASN L', 'SMA ASN P', 'SMA Non ASN L', 'SMA Non ASN P',
          'D2 ASN L', 'D2 ASN P', 'D2 Non ASN L', 'D2 Non ASN P',
          'D3 ASN L', 'D3 ASN P', 'D3 Non ASN L', 'D3 Non ASN P',
          'D4/S1 ASN L', 'D4/S1 ASN P', 'D4/S1 Non ASN L', 'D4/S1 Non ASN P',
          'S2 ASN L', 'S2 ASN P', 'S2 Non ASN L', 'S2 Non ASN P',
          'S3 ASN L', 'S3 ASN P', 'S3 Non ASN L', 'S3 Non ASN P',
          'Sert Guru Kelas ASN L', 'Sert Guru Kelas ASN P', 'Sert Guru Kelas Non ASN L', 'Sert Guru Kelas Non ASN P',
          'Sert PAI ASN L', 'Sert PAI ASN P', 'Sert PAI Non ASN L', 'Sert PAI Non ASN P',
          'Sert PJOK ASN L', 'Sert PJOK ASN P', 'Sert PJOK Non ASN L', 'Sert PJOK Non ASN P',
          'Sert Bid Studi Lainnya ASN L', 'Sert Bid Studi Lainnya ASN P', 'Sert Bid Studi Lainnya Non ASN L', 'Sert Bid Studi Lainnya Non ASN P',
        ],
        [
          1, 'SDN 1 Selaawi', 'N', '20226702',
          0, 0, 1, 2, 0, 0, 0, 0, 0, 0, 1, 2, 0, 1,
          0, 0, 0, 0, 0, 0, 1, 2,
          3, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          1, 5, 1, 1,
          1, 0, 0, 1,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          2, 5, 1, 2,
          0, 0, 0, 0,
          0, 0, 0, 0,
          1, 3, 0, 0,
          1, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
        ],
      ];
      break;

    case 'daftar1-tendik':
      sheetTitle = 'Daftar 1 Tendik';
      filename = 'template-daftar1-tendik.xlsx';
      sheetData = [
        [
          'No', 'Nama Sekolah', 'Status (N/S)', 'NPSN',
          'Paruh Waktu L', 'Paruh Waktu P', 'GOL I L', 'GOL I P', 'GOL II L', 'GOL II P', 'GOL III L', 'GOL III P', 'GOL IV L', 'GOL IV P',
          'TKK L', 'TKK P', 'PTY L', 'PTY P', 'PTT/HONORER L', 'PTT/HONORER P',
          'Islam L', 'Islam P', 'Kristen L', 'Kristen P', 'Katolik L', 'Katolik P',
          'Hindu L', 'Hindu P', 'Budha L', 'Budha P', 'Konghucu L', 'Konghucu P', 'Agama Lainnya L', 'Agama Lainnya P',
          'Tenaga Administrasi ASN L', 'Tenaga Administrasi ASN P', 'Tenaga Administrasi Non ASN L', 'Tenaga Administrasi Non ASN P',
          'Penjaga ASN L', 'Penjaga ASN P', 'Penjaga Non ASN L', 'Penjaga Non ASN P',
          'Pustakawan ASN L', 'Pustakawan ASN P', 'Pustakawan Non ASN L', 'Pustakawan Non ASN P',
          'Operator ASN L', 'Operator ASN P', 'Operator Non ASN L', 'Operator Non ASN P',
          'SD ASN L', 'SD ASN P', 'SD Non ASN L', 'SD Non ASN P',
          'SMP ASN L', 'SMP ASN P', 'SMP Non ASN L', 'SMP Non ASN P',
          'SMA ASN L', 'SMA ASN P', 'SMA Non ASN L', 'SMA Non ASN P',
          'D2 ASN L', 'D2 ASN P', 'D2 Non ASN L', 'D2 Non ASN P',
          'D3 ASN L', 'D3 ASN P', 'D3 Non ASN L', 'D3 Non ASN P',
          'D4/S1 ASN L', 'D4/S1 ASN P', 'D4/S1 Non ASN L', 'D4/S1 Non ASN P',
          'S2 ASN L', 'S2 ASN P', 'S2 Non ASN L', 'S2 Non ASN P',
          'S3 ASN L', 'S3 ASN P', 'S3 Non ASN L', 'S3 Non ASN P',
        ],
        [
          1, 'SDN 1 Selaawi', 'N', '20226702',
          0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0, 2, 0,
          2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
          0, 0, 1, 0,
          0, 0, 0, 0,
          0, 0, 0, 0,
        ],
      ];
      break;
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  XLSX.writeFile(wb, filename);
}
