import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  AsnNonAsnCount,
  Daftar1GuruItem,
  GenderCount,
  PengawasSigner,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import {
  computeDaftar1GuruGrandMetrics,
  computeDaftar1GuruSubtotals,
  flattenDaftar1GuruMetrics,
  getDaftar1YearOptions,
  getDefaultBulanTahun,
  getPreviousBulanTahun,
  matchesDaftar1Period,
  sortDaftar1ItemsBySchool,
} from '../utils/daftar1Template';
import { getTodayIso } from '../utils/formatters';
import {
  buildUnifiedSchoolOptions,
  normalizeSchoolKey,
} from '../utils/schoolMasterSync';
import { SISWA_BULAN_OPTIONS } from './Daftar1SiswaPanel';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import { TopScrollArea } from './TopScrollArea';

type GuruFormTab = 'status' | 'agama' | 'jenis-ptk' | 'pendidikan' | 'sertifikasi';

type GuruTableViewMode =
  | 'lengkap'
  | 'ringkas'
  | 'status-agama'
  | 'ptk-pendidikan'
  | 'sertifikasi';

const GURU_ASN_ROWS: {
  key: keyof Daftar1GuruItem['statusAsn'];
  label: string;
}[] = [
  { key: 'paruhWaktu', label: 'Paruh Waktu' },
  { key: 'ix', label: 'IX' },
  { key: 'x', label: 'X' },
  { key: 'gol1', label: 'GOL I' },
  { key: 'gol2', label: 'GOL II' },
  { key: 'gol3', label: 'GOL III' },
  { key: 'gol4', label: 'GOL IV' },
];

const GURU_NON_ASN_ROWS: {
  key: keyof Daftar1GuruItem['statusNonAsn'];
  label: string;
}[] = [
  { key: 'gbdtProv', label: 'GBDT PROV' },
  { key: 'tkk', label: 'TKK' },
  { key: 'gty', label: 'GTY' },
  { key: 'gttHonorer', label: 'GTT/HONORER' },
];

const GURU_AGAMA_ROWS: {
  key: keyof Daftar1GuruItem['agama'];
  label: string;
}[] = [
  { key: 'islam', label: 'ISLAM' },
  { key: 'kristen', label: 'KRISTEN' },
  { key: 'katolik', label: 'KATOLIK' },
  { key: 'hindu', label: 'HINDU' },
  { key: 'budha', label: 'BUDHA' },
  { key: 'konghucu', label: 'KONGHUCU' },
  { key: 'lainnya', label: 'LAINNYA' },
];

const GURU_JENIS_PTK_ROWS: {
  key: keyof Daftar1GuruItem['jenisPtk'];
  label: string;
}[] = [
  { key: 'guruKelas', label: 'GURU KELAS' },
  { key: 'pai', label: 'PAI' },
  { key: 'pjok', label: 'PJOK' },
  { key: 'bidStudiLainnya', label: 'BID. STUDI LAINNYA' },
];

const GURU_PENDIDIKAN_ROWS: {
  key: keyof Daftar1GuruItem['pendidikan'];
  label: string;
}[] = [
  { key: 'sma', label: 'SMA SEDERAJAT' },
  { key: 'd2', label: 'D II' },
  { key: 'd3', label: 'D III' },
  { key: 'd4s1', label: 'D IV/S1' },
  { key: 's2', label: 'S2' },
  { key: 's3', label: 'S3' },
];

const GURU_SERTIFIKASI_ROWS: {
  key: keyof Daftar1GuruItem['sertifikasi'];
  label: string;
}[] = [
  { key: 'guruKelas', label: 'GURU KELAS' },
  { key: 'pai', label: 'PAI' },
  { key: 'pjok', label: 'PJOK' },
  { key: 'bidStudiLainnya', label: 'BID STUDI LAINNYA' },
];

export function downloadDaftar1GuruOfficialExcel(
  items: Daftar1GuruItem[],
  bulanLabel: string,
  tahunLabel: string,
  signer: PengawasSigner
): void {
  const COL_COUNT = 113;
  const row0 = new Array<string | number>(COL_COUNT).fill('');
  row0[0] = 'LAPORAN BULANAN KEADAAN GURU / TENAGA PENDIDIK';

  const row1 = new Array<string | number>(COL_COUNT).fill('');
  row1[0] = 'KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI';

  const row2 = new Array<string | number>(COL_COUNT).fill('');
  row2[0] = `BULAN ${bulanLabel.toUpperCase()} TAHUN ${tahunLabel}`;

  const row3 = new Array<string | number>(COL_COUNT).fill('');

  // Row 4 (h0)
  const h0 = new Array<string | number>(COL_COUNT).fill('');
  h0[0] = 'NO';
  h0[1] = 'NAMA SEKOLAH';
  h0[2] = 'STATUS';
  h0[4] = 'NPSN';
  h0[5] = 'TENAGA PENDIDIK';
  h0[65] = 'TENAGA PENDIDIK';

  // Row 5 (h1)
  const h1 = new Array<string | number>(COL_COUNT).fill('');
  h1[5] = 'STATUS';
  h1[31] = 'AGAMA';
  h1[47] = 'JENIS PTK';
  h1[63] = 'JML';
  h1[65] = 'PENDIDIKAN TERAKHIR';
  h1[89] = 'JML';
  h1[93] = 'SERTIFIKASI';
  h1[109] = 'JML';

  // Row 6 (h2)
  const h2 = new Array<string | number>(COL_COUNT).fill('');
  h2[2] = 'N';
  h2[3] = 'S';
  h2[5] = 'ASN';
  h2[21] = 'NON ASN';
  h2[47] = 'GURU KELAS';
  h2[51] = 'PAI';
  h2[55] = 'PJOK';
  h2[59] = 'BID. STUDI LAINNYA';
  h2[65] = 'SMA SEDERAJAT';
  h2[69] = 'D II';
  h2[73] = 'D III';
  h2[77] = 'D IV/S1';
  h2[81] = 'S2';
  h2[85] = 'S3';
  h2[93] = 'GURU KELAS';
  h2[97] = 'PAI';
  h2[101] = 'PJOK';
  h2[105] = 'BID STUDI LAINNYA';

  // Row 7 (h3)
  const h3 = new Array<string | number>(COL_COUNT).fill('');
  h3[5] = 'Paruh Waktu';
  h3[7] = 'IX';
  h3[9] = 'X';
  h3[11] = 'GOL I';
  h3[13] = 'GOL II';
  h3[15] = 'GOL III';
  h3[17] = 'GOL IV';
  h3[19] = 'JML';
  h3[21] = 'GBDT PROV';
  h3[23] = 'TKK';
  h3[25] = 'GTY';
  h3[27] = 'GTT/HONORER';
  h3[29] = 'JML';
  h3[31] = 'ISLAM';
  h3[33] = 'KRISTEN';
  h3[35] = 'KATOLIK';
  h3[37] = 'HINDU';
  h3[39] = 'BUDHA';
  h3[41] = 'KONGHUCU';
  h3[43] = 'LAINNYA';
  h3[45] = 'JUMLAH';

  for (let c = 47; c < 63; c += 4) {
    h3[c] = 'ASN';
    h3[c + 2] = 'NON ASN';
  }
  for (let c = 65; c < 113; c += 4) {
    h3[c] = 'ASN';
    h3[c + 2] = 'NON ASN';
  }

  // Row 8 (h4)
  const h4 = new Array<string | number>(COL_COUNT).fill('');
  for (let c = 5; c < 113; c += 2) {
    h4[c] = 'L';
    h4[c + 1] = 'P';
  }

  const dataRows: (string | number)[][] = items.map((item, idx) => [
    idx + 1,
    item.namaSekolah,
    item.statusSekolah === 'N' ? 'v' : '-',
    item.statusSekolah === 'S' ? 'v' : '-',
    item.npsn,
    ...flattenDaftar1GuruMetrics(item),
  ]);

  const grandTotals = computeDaftar1GuruGrandMetrics(items);
  const sumRow: (string | number)[] = ['J U M L A H', '', '', '', '', ...grandTotals];

  const emptySep = new Array<string | number>(COL_COUNT).fill('');
  const sigRow0 = new Array<string | number>(COL_COUNT).fill('');
  sigRow0[102] = `Selaawi, ${bulanLabel} ${tahunLabel}`;
  const sigRow1 = new Array<string | number>(COL_COUNT).fill('');
  sigRow1[102] = 'Kelompok Kerja Pengawas Sekolah';
  const sigRow2 = new Array<string | number>(COL_COUNT).fill('');
  sigRow2[102] = 'Kecamatan Selaawi';
  const sigRow3 = new Array<string | number>(COL_COUNT).fill('');
  const sigRow4 = new Array<string | number>(COL_COUNT).fill('');
  const sigRow5 = new Array<string | number>(COL_COUNT).fill('');
  sigRow5[102] = signer.nama;
  const sigRow6 = new Array<string | number>(COL_COUNT).fill('');
  sigRow6[102] = signer.nip;

  const sheetData = [
    row0,
    row1,
    row2,
    row3,
    h0,
    h1,
    h2,
    h3,
    h4,
    ...dataRows,
    sumRow,
    emptySep,
    sigRow0,
    sigRow1,
    sigRow2,
    sigRow3,
    sigRow4,
    sigRow5,
    sigRow6,
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);

  const merges: XLSX.Range[] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 20 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 20 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 20 } },
    // Fixed cols 0..4
    { s: { r: 4, c: 0 }, e: { r: 8, c: 0 } }, // NO
    { s: { r: 4, c: 1 }, e: { r: 8, c: 1 } }, // NAMA SEKOLAH
    { s: { r: 4, c: 2 }, e: { r: 5, c: 3 } }, // STATUS
    { s: { r: 6, c: 2 }, e: { r: 8, c: 2 } }, // N
    { s: { r: 6, c: 3 }, e: { r: 8, c: 3 } }, // S
    { s: { r: 4, c: 4 }, e: { r: 8, c: 4 } }, // NPSN
    // Top TENAGA PENDIDIK blocks (r4)
    { s: { r: 4, c: 5 }, e: { r: 4, c: 64 } },
    { s: { r: 4, c: 65 }, e: { r: 4, c: 112 } },
    // Row 5 (h1)
    { s: { r: 5, c: 5 }, e: { r: 5, c: 30 } }, // STATUS
    { s: { r: 5, c: 31 }, e: { r: 6, c: 46 } }, // AGAMA
    { s: { r: 5, c: 47 }, e: { r: 5, c: 62 } }, // JENIS PTK
    { s: { r: 5, c: 63 }, e: { r: 7, c: 64 } }, // JML JENIS PTK (L/P on r8)
    { s: { r: 5, c: 65 }, e: { r: 5, c: 88 } }, // PENDIDIKAN TERAKHIR
    { s: { r: 5, c: 89 }, e: { r: 6, c: 92 } }, // JML PENDIDIKAN
    { s: { r: 5, c: 93 }, e: { r: 5, c: 108 } }, // SERTIFIKASI
    { s: { r: 5, c: 109 }, e: { r: 6, c: 112 } }, // JML SERTIFIKASI
    // Row 6 (h2)
    { s: { r: 6, c: 5 }, e: { r: 6, c: 20 } }, // ASN
    { s: { r: 6, c: 21 }, e: { r: 6, c: 30 } }, // NON ASN
  ];

  // Row 7 L/P pairs for STATUS & AGAMA (cols 5..46)
  for (let c = 5; c < 47; c += 2) {
    merges.push({ s: { r: 7, c }, e: { r: 7, c: c + 1 } });
  }

  // Row 6 & Row 7 for JENIS PTK (cols 47..62)
  for (let c = 47; c < 63; c += 4) {
    merges.push({ s: { r: 6, c }, e: { r: 6, c: c + 3 } });
    merges.push({ s: { r: 7, c }, e: { r: 7, c: c + 1 } });
    merges.push({ s: { r: 7, c: c + 2 }, e: { r: 7, c: c + 3 } });
  }

  // Row 6 & Row 7 for PENDIDIKAN & SERTIFIKASI (cols 65..112)
  for (let c = 65; c < 113; c += 4) {
    if (c !== 89 && c !== 109) {
      merges.push({ s: { r: 6, c }, e: { r: 6, c: c + 3 } });
    }
    merges.push({ s: { r: 7, c }, e: { r: 7, c: c + 1 } });
    merges.push({ s: { r: 7, c: c + 2 }, e: { r: 7, c: c + 3 } });
  }

  const sumRowIdx = 9 + dataRows.length;
  merges.push({ s: { r: sumRowIdx, c: 0 }, e: { r: sumRowIdx, c: 4 } });

  ws['!merges'] = merges;
  ws['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 4 },
    { wch: 4 },
    { wch: 11 },
    ...new Array(108).fill({ wch: 4.5 }),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DAFTAR 1 GURU');
  XLSX.writeFile(wb, `format-daftar-1-guru-selaawi-${getTodayIso()}.xlsx`);
}

export function downloadDaftar1GuruOfficialPdf(
  items: Daftar1GuruItem[],
  bulanLabel: string,
  tahunLabel: string,
  signer: PengawasSigner
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const grand = computeDaftar1GuruGrandMetrics(items);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN BULANAN KEADAAN GURU / TENAGA PENDIDIK — DAFTAR 1', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · BULAN ${bulanLabel.toUpperCase()} TAHUN ${tahunLabel}`,
    14,
    18.5
  );

  // Halaman 1: Status ASN, Status Non ASN, dan Agama
  autoTable(doc, {
    startY: 23,
    margin: { left: 8, right: 8 },
    head: [
      [
        'No',
        'Nama Sekolah',
        'Sts',
        'NPSN',
        'PW\nL/P',
        'IX\nL/P',
        'X\nL/P',
        'Gol I-II\nL/P',
        'Gol III-IV\nL/P',
        'Jml ASN\nL/P',
        'GBDT\nL/P',
        'TKK\nL/P',
        'GTY\nL/P',
        'GTT\nL/P',
        'Jml Non\nL/P',
        'Islam\nL/P',
        'Agm Lain\nL/P',
        'Jml Agm\nL/P',
      ],
    ],
    body:
      items.length > 0
        ? items.map((item, idx) => {
            const sub = computeDaftar1GuruSubtotals(item);
            const g12L = item.statusAsn.gol1.l + item.statusAsn.gol2.l;
            const g12P = item.statusAsn.gol1.p + item.statusAsn.gol2.p;
            const g34L = item.statusAsn.gol3.l + item.statusAsn.gol4.l;
            const g34P = item.statusAsn.gol3.p + item.statusAsn.gol4.p;
            const agmLainL =
              item.agama.kristen.l +
              item.agama.katolik.l +
              item.agama.hindu.l +
              item.agama.budha.l +
              item.agama.konghucu.l +
              item.agama.lainnya.l;
            const agmLainP =
              item.agama.kristen.p +
              item.agama.katolik.p +
              item.agama.hindu.p +
              item.agama.budha.p +
              item.agama.konghucu.p +
              item.agama.lainnya.p;
            return [
              String(idx + 1),
              item.namaSekolah,
              item.statusSekolah,
              item.npsn || '-',
              `${item.statusAsn.paruhWaktu.l}/${item.statusAsn.paruhWaktu.p}`,
              `${item.statusAsn.ix.l}/${item.statusAsn.ix.p}`,
              `${item.statusAsn.x.l}/${item.statusAsn.x.p}`,
              `${g12L}/${g12P}`,
              `${g34L}/${g34P}`,
              `${sub.asnJml.l}/${sub.asnJml.p}`,
              `${item.statusNonAsn.gbdtProv.l}/${item.statusNonAsn.gbdtProv.p}`,
              `${item.statusNonAsn.tkk.l}/${item.statusNonAsn.tkk.p}`,
              `${item.statusNonAsn.gty.l}/${item.statusNonAsn.gty.p}`,
              `${item.statusNonAsn.gttHonorer.l}/${item.statusNonAsn.gttHonorer.p}`,
              `${sub.nonAsnJml.l}/${sub.nonAsnJml.p}`,
              `${item.agama.islam.l}/${item.agama.islam.p}`,
              `${agmLainL}/${agmLainP}`,
              `${sub.agamaJml.l}/${sub.agamaJml.p}`,
            ];
          })
        : [
            [
              '-',
              'Belum ada data Daftar 1 Guru',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ],
    foot:
      items.length > 0
        ? [
            [
              '',
              'J U M L A H',
              '',
              '',
              `${grand[0]}/${grand[1]}`,
              `${grand[2]}/${grand[3]}`,
              `${grand[4]}/${grand[5]}`,
              `${grand[6] + grand[8]}/${grand[7] + grand[9]}`,
              `${grand[10] + grand[12]}/${grand[11] + grand[13]}`,
              `${grand[14]}/${grand[15]}`,
              `${grand[16]}/${grand[17]}`,
              `${grand[18]}/${grand[19]}`,
              `${grand[20]}/${grand[21]}`,
              `${grand[22]}/${grand[23]}`,
              `${grand[24]}/${grand[25]}`,
              `${grand[26]}/${grand[27]}`,
              `${grand[28] + grand[30] + grand[32] + grand[34] + grand[36] + grand[38]}/${grand[29] + grand[31] + grand[33] + grand[35] + grand[37] + grand[39]}`,
              `${grand[40]}/${grand[41]}`,
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 6.3,
      cellPadding: 1.3,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      halign: 'center',
    },
    columnStyles: {
      1: { halign: 'left', cellWidth: 34 },
    },
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
  });

  // Halaman 2: Jenis PTK, Pendidikan Terakhir, & Sertifikasi
  doc.addPage('a4', 'landscape');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    'DAFTAR 1 GURU — JENIS PTK, PENDIDIKAN TERAKHIR & SERTIFIKASI',
    14,
    13
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · BULAN ${bulanLabel.toUpperCase()} TAHUN ${tahunLabel}`,
    14,
    18.5
  );

  autoTable(doc, {
    startY: 23,
    margin: { left: 8, right: 8 },
    head: [
      [
        'No',
        'Nama Sekolah',
        'GK\nA/N',
        'PAI\nA/N',
        'PJOK\nA/N',
        'Bid.St\nA/N',
        'Jml PTK\nL/P',
        'SMA\nA/N',
        'D II\nA/N',
        'D III\nA/N',
        'D4/S1\nA/N',
        'S2\nA/N',
        'S3\nA/N',
        'Jml Pdd\nA/N',
        'Sert GK\nA/N',
        'Sert PAI\nA/N',
        'Sert PJOK\nA/N',
        'Sert Bid\nA/N',
        'Jml Sert\nA/N',
      ],
    ],
    body:
      items.length > 0
        ? items.map((item, idx) => {
            const sub = computeDaftar1GuruSubtotals(item);
            const fmtPair = (c: AsnNonAsnCount) =>
              `${c.asn.l + c.asn.p}/${c.nonAsn.l + c.nonAsn.p}`;
            return [
              String(idx + 1),
              item.namaSekolah,
              fmtPair(item.jenisPtk.guruKelas),
              fmtPair(item.jenisPtk.pai),
              fmtPair(item.jenisPtk.pjok),
              fmtPair(item.jenisPtk.bidStudiLainnya),
              `${sub.jenisPtkJml.l}/${sub.jenisPtkJml.p}`,
              fmtPair(item.pendidikan.sma),
              fmtPair(item.pendidikan.d2),
              fmtPair(item.pendidikan.d3),
              fmtPair(item.pendidikan.d4s1),
              fmtPair(item.pendidikan.s2),
              fmtPair(item.pendidikan.s3),
              fmtPair(sub.pendidikanJml),
              fmtPair(item.sertifikasi.guruKelas),
              fmtPair(item.sertifikasi.pai),
              fmtPair(item.sertifikasi.pjok),
              fmtPair(item.sertifikasi.bidStudiLainnya),
              fmtPair(sub.sertifikasiJml),
            ];
          })
        : [
            [
              '-',
              'Belum ada data',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
              '-',
            ],
          ],
    foot:
      items.length > 0
        ? [
            [
              '',
              'J U M L A H',
              `${grand[42] + grand[43]}/${grand[44] + grand[45]}`,
              `${grand[46] + grand[47]}/${grand[48] + grand[49]}`,
              `${grand[50] + grand[51]}/${grand[52] + grand[53]}`,
              `${grand[54] + grand[55]}/${grand[56] + grand[57]}`,
              `${grand[58]}/${grand[59]}`,
              `${grand[60] + grand[61]}/${grand[62] + grand[63]}`,
              `${grand[64] + grand[65]}/${grand[66] + grand[67]}`,
              `${grand[68] + grand[69]}/${grand[70] + grand[71]}`,
              `${grand[72] + grand[73]}/${grand[74] + grand[75]}`,
              `${grand[76] + grand[77]}/${grand[78] + grand[79]}`,
              `${grand[80] + grand[81]}/${grand[82] + grand[83]}`,
              `${grand[84] + grand[85]}/${grand[86] + grand[87]}`,
              `${grand[88] + grand[89]}/${grand[90] + grand[91]}`,
              `${grand[92] + grand[93]}/${grand[94] + grand[95]}`,
              `${grand[96] + grand[97]}/${grand[98] + grand[99]}`,
              `${grand[100] + grand[101]}/${grand[102] + grand[103]}`,
              `${grand[104] + grand[105]}/${grand[106] + grand[107]}`,
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 6.1,
      cellPadding: 1.2,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      halign: 'center',
    },
    columnStyles: {
      1: { halign: 'left', cellWidth: 32 },
    },
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;
  doc.setFontSize(8);
  const sigY = Math.min(finalY, 170);
  doc.text(`Selaawi, ${bulanLabel} ${tahunLabel}`, 215, sigY);
  doc.text('Kelompok Kerja Pengawas Sekolah', 215, sigY + 4.5);
  doc.text('Kecamatan Selaawi', 215, sigY + 9);
  doc.setFont('helvetica', 'bold');
  doc.text(signer.nama, 215, sigY + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(signer.nip, 215, sigY + 27.5);

  doc.save(`format-daftar-1-guru-selaawi-${getTodayIso()}.pdf`);
}

interface GenderInputCardProps {
  label: string;
  value: GenderCount;
  onChange: (next: GenderCount) => void;
}

function GenderInputCard({ label, value, onChange }: GenderInputCardProps) {
  const handleNum = (field: 'l' | 'p', raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
    onChange({ ...value, [field]: parsed });
  };

  return (
    <div className="glass-inset rounded-xl p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-black dark:text-white">{label}</span>
        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          Total: {value.l + value.p}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block rounded-lg bg-sky-50/85 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-0.5">
            L (Laki-laki)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.l}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('l', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
          />
        </label>
        <label className="block rounded-lg bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300 mb-0.5">
            P (Perempuan)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.p}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('p', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
      </div>
    </div>
  );
}

interface AsnNonAsnInputCardProps {
  label: string;
  value: AsnNonAsnCount;
  onChange: (next: AsnNonAsnCount) => void;
}

function AsnNonAsnInputCard({ label, value, onChange }: AsnNonAsnInputCardProps) {
  const handleNum = (group: 'asn' | 'nonAsn', field: 'l' | 'p', raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
    onChange({
      ...value,
      [group]: { ...value[group], [field]: parsed },
    });
  };

  return (
    <div className="glass-inset rounded-xl p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-black dark:text-white">{label}</span>
        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          ASN {value.asn.l + value.asn.p} · Non ASN {value.nonAsn.l + value.nonAsn.p}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className="block rounded-lg bg-sky-50/85 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-0.5">
            ASN (L)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.asn.l}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('asn', 'l', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
          />
        </label>
        <label className="block rounded-lg bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300 mb-0.5">
            ASN (P)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.asn.p}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('asn', 'p', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
        <label className="block rounded-lg bg-sky-50/85 dark:bg-sky-950/35 border border-sky-200/80 dark:border-sky-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-sky-700 dark:text-sky-300 mb-0.5">
            NON ASN (L)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.nonAsn.l}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('nonAsn', 'l', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
          />
        </label>
        <label className="block rounded-lg bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200/80 dark:border-rose-500/30 p-1.5">
          <span className="block text-[10px] font-bold text-rose-700 dark:text-rose-300 mb-0.5">
            NON ASN (P)
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={value.nonAsn.p}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleNum('nonAsn', 'p', e.target.value)}
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-[#1A232D]/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
      </div>
    </div>
  );
}

interface Daftar1GuruFormProps {
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  editingId: string | null;
  formData: Omit<Daftar1GuruItem, 'id'>;
  onChangeFormData: React.Dispatch<React.SetStateAction<Omit<Daftar1GuruItem, 'id'>>>;
  onResetForm: () => void;
  onSave: (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  idPrefix?: string;
}

export function Daftar1GuruForm({
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  editingId,
  formData,
  onChangeFormData,
  onResetForm,
  onSave,
  onNotify,
  idPrefix = 'd1g',
}: Daftar1GuruFormProps) {
  const [formTab, setFormTab] = useState<GuruFormTab>('status');
  const formTabSlideClass = useDirectionalSlide(
    formTab,
    ['status', 'agama', 'jenis-ptk', 'pendidikan', 'sertifikasi'] as const,
    'subtab'
  );
  const statusSekolahPill = useSlidingPill<'N' | 'S'>(formData.statusSekolah);

  const schoolOptions = useMemo(() => {
    const all = buildUnifiedSchoolOptions(profilSekolahList, schools, [
      {
        namaSekolah: formData.namaSekolah,
        statusSekolah: formData.statusSekolah,
        npsn: formData.npsn,
      },
    ]);
    if (!assignedSchool) return all;
    const normAssigned = assignedSchool.trim().toLowerCase().replace(/\s+/g, ' ');
    const filtered = all.filter(
      (opt) => opt.namaSekolah.trim().toLowerCase().replace(/\s+/g, ' ') === normAssigned
    );
    if (filtered.length > 0) return filtered;
    return [
      {
        namaSekolah: assignedSchool.trim(),
        statusSekolah: formData.statusSekolah ?? 'N',
        npsn: formData.npsn ?? '',
        thPendirian: '',
      },
    ];
  }, [
    assignedSchool,
    profilSekolahList,
    schools,
    formData.namaSekolah,
    formData.statusSekolah,
    formData.npsn,
  ]);

  const currentSubtotals = useMemo(
    () => computeDaftar1GuruSubtotals(formData),
    [formData]
  );

  const handleSelectSchoolPreset = (selectedName: string) => {
    if (assignedSchool) return;
    if (!selectedName) {
      onChangeFormData((prev) => ({ ...prev, namaSekolah: '', npsn: '' }));
      return;
    }
    const targetKey = normalizeSchoolKey(selectedName);
    const found = schoolOptions.find(
      (opt) => normalizeSchoolKey(opt.namaSekolah) === targetKey
    );
    if (found) {
      onChangeFormData((prev) => ({
        ...prev,
        namaSekolah: found.namaSekolah,
        statusSekolah: found.statusSekolah,
        npsn: found.npsn || prev.npsn,
      }));
    } else {
      onChangeFormData((prev) => ({ ...prev, namaSekolah: selectedName }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedName = (assignedSchool ?? formData.namaSekolah).trim();
    if (!cleanedName) {
      onNotify('Nama sekolah pada Format Daftar 1 Guru wajib diisi.', 'error');
      return;
    }
    const defaultPeriode = getDefaultBulanTahun();
    onSave(
      {
        ...formData,
        namaSekolah: cleanedName,
        npsn: formData.npsn.trim(),
        bulan: formData.bulan?.trim() || defaultPeriode.bulan,
        tahun: formData.tahun?.trim() || defaultPeriode.tahun,
        tanggalInput: formData.tanggalInput?.trim() || getTodayIso(),
      },
      editingId ?? undefined
    );
    onResetForm();
  };

  const pendTotal =
    currentSubtotals.pendidikanJml.asn.l +
    currentSubtotals.pendidikanJml.asn.p +
    currentSubtotals.pendidikanJml.nonAsn.l +
    currentSubtotals.pendidikanJml.nonAsn.p;

  const sertTotal =
    currentSubtotals.sertifikasiJml.asn.l +
    currentSubtotals.sertifikasiJml.asn.p +
    currentSubtotals.sertifikasiJml.nonAsn.l +
    currentSubtotals.sertifikasiJml.nonAsn.p;

  const formTabPill = useSlidingPill<GuruFormTab>(formTab, [
    currentSubtotals.asnJml.l,
    currentSubtotals.asnJml.p,
    currentSubtotals.nonAsnJml.l,
    currentSubtotals.nonAsnJml.p,
    currentSubtotals.agamaJml.l,
    currentSubtotals.agamaJml.p,
    currentSubtotals.jenisPtkJml.l,
    currentSubtotals.jenisPtkJml.p,
    pendTotal,
    sertTotal,
  ]);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Baris Identitas Sekolah */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-8">
          <label
            htmlFor={`${idPrefix}-preset-select`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            Pilihan Sekolah (Format Daftar 1)
          </label>
          <select
            id={`${idPrefix}-preset-select`}
            required
            disabled={Boolean(assignedSchool)}
            value={
              assignedSchool
                ? schoolOptions[0]?.namaSekolah ?? assignedSchool
                : schoolOptions.find(
                    (opt) =>
                      normalizeSchoolKey(opt.namaSekolah) ===
                      normalizeSchoolKey(formData.namaSekolah)
                  )?.namaSekolah ?? ''
            }
            onChange={(e) => handleSelectSchoolPreset(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35 disabled:opacity-80"
          >
            {!assignedSchool && <option value="">-- Pilih dari 29 Sekolah --</option>}
            {schoolOptions.map((opt) => (
              <option key={opt.namaSekolah} value={opt.namaSekolah}>
                {opt.namaSekolah} ({opt.statusSekolah})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <span className="block text-xs font-semibold text-black dark:text-white mb-1">
            STATUS (N / S) <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Tersinkron)</span>
          </span>
          <div
            ref={statusSekolahPill.containerRef}
            title="Tersinkron otomatis dari Data Profil Sekolah"
            className="relative grid grid-cols-2 gap-1 p-1 glass-inset rounded-xl min-h-[40px] opacity-80 cursor-not-allowed bg-slate-100/70 dark:bg-slate-800/50"
          >
            <SlidingPillBackdrop
              pillStyle={statusSekolahPill.pillStyle}
              roundedClass="rounded-lg"
            />
            <button
              ref={statusSekolahPill.setItemRef('N')}
              type="button"
              disabled
              aria-disabled="true"
              className={`relative z-10 rounded-lg text-xs font-semibold transition-all duration-250 cursor-not-allowed ${
                formData.statusSekolah === 'N'
                  ? `${statusSekolahPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              N
            </button>
            <button
              ref={statusSekolahPill.setItemRef('S')}
              type="button"
              disabled
              aria-disabled="true"
              className={`relative z-10 rounded-lg text-xs font-semibold transition-all duration-250 cursor-not-allowed ${
                formData.statusSekolah === 'S'
                  ? `${statusSekolahPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              S
            </button>
          </div>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor={`${idPrefix}-npsn`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            NPSN <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Tersinkron)</span>
          </label>
          <input
            id={`${idPrefix}-npsn`}
            type="text"
            maxLength={20}
            readOnly
            tabIndex={-1}
            title="Tersinkron otomatis dari Data Profil Sekolah"
            placeholder="20226702"
            value={formData.npsn}
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/50 cursor-not-allowed opacity-85 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-bulan`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            BULAN DATA
          </label>
          <select
            id={`${idPrefix}-bulan`}
            value={formData.bulan || getDefaultBulanTahun().bulan}
            onChange={(e) =>
              onChangeFormData((prev) => ({ ...prev, bulan: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
          >
            {SISWA_BULAN_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-tahun`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            TAHUN
          </label>
          <input
            id={`${idPrefix}-tahun`}
            type="number"
            min={2020}
            max={2100}
            value={formData.tahun || getDefaultBulanTahun().tahun}
            onChange={(e) =>
              onChangeFormData((prev) => ({ ...prev, tahun: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
          />
        </div>

        <div className="lg:col-span-4">
          <label
            htmlFor={`${idPrefix}-tanggal-input`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            TANGGAL INPUT
          </label>
          <input
            id={`${idPrefix}-tanggal-input`}
            type="date"
            value={formData.tanggalInput || getTodayIso()}
            onChange={(e) =>
              onChangeFormData((prev) => ({ ...prev, tanggalInput: e.target.value }))
            }
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
          />
        </div>
      </div>

      {/* Pilihan Kategori Isian Guru / Tenaga Pendidik (5 Bagian Format Daftar 1 Guru) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            ref={formTabPill.containerRef}
            role="tablist"
            aria-label="Bagian Isian Format Daftar 1 Guru"
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={formTabPill.pillStyle} roundedClass="rounded-lg" />
            {(
              [
                {
                  id: 'status',
                  label: `1. Status (ASN ${currentSubtotals.asnJml.l + currentSubtotals.asnJml.p} · Non ASN ${currentSubtotals.nonAsnJml.l + currentSubtotals.nonAsnJml.p})`,
                },
                {
                  id: 'agama',
                  label: `2. Agama (${currentSubtotals.agamaJml.l + currentSubtotals.agamaJml.p})`,
                },
                {
                  id: 'jenis-ptk',
                  label: `3. Jenis PTK (${currentSubtotals.jenisPtkJml.l + currentSubtotals.jenisPtkJml.p})`,
                },
                {
                  id: 'pendidikan',
                  label: `4. Pendidikan Terakhir (${pendTotal})`,
                },
                {
                  id: 'sertifikasi',
                  label: `5. Sertifikasi (${sertTotal})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                ref={formTabPill.setItemRef(tab.id)}
                type="button"
                role="tab"
                aria-selected={formTab === tab.id}
                onClick={() => setFormTab(tab.id)}
                className={`relative z-10 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                  formTab === tab.id
                    ? `${formTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                    : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            Total Guru Sekolah Ini:{' '}
            <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2]">
              {currentSubtotals.totalGuru}
            </span>
          </div>
        </div>

        <div key={formTab} className={formTabSlideClass}>
        {formTab === 'status' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                  TENAGA PENDIDIK — STATUS ASN
                </h4>
                <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                  JML ASN: L {currentSubtotals.asnJml.l} · P {currentSubtotals.asnJml.p}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {GURU_ASN_ROWS.map((field) => (
                  <GenderInputCard
                    key={field.key}
                    label={field.label}
                    value={formData.statusAsn[field.key]}
                    onChange={(next) =>
                      onChangeFormData((prev) => ({
                        ...prev,
                        statusAsn: { ...prev.statusAsn, [field.key]: next },
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                  TENAGA PENDIDIK — STATUS NON ASN
                </h4>
                <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                  JML NON ASN: L {currentSubtotals.nonAsnJml.l} · P{' '}
                  {currentSubtotals.nonAsnJml.p}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GURU_NON_ASN_ROWS.map((field) => (
                  <GenderInputCard
                    key={field.key}
                    label={field.label}
                    value={formData.statusNonAsn[field.key]}
                    onChange={(next) =>
                      onChangeFormData((prev) => ({
                        ...prev,
                        statusNonAsn: { ...prev.statusNonAsn, [field.key]: next },
                      }))
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {formTab === 'agama' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                TENAGA PENDIDIK — AGAMA
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH AGAMA: L {currentSubtotals.agamaJml.l} · P {currentSubtotals.agamaJml.p}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GURU_AGAMA_ROWS.map((field) => (
                <GenderInputCard
                  key={field.key}
                  label={field.label}
                  value={formData.agama[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      agama: { ...prev.agama, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}

        {formTab === 'jenis-ptk' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                TENAGA PENDIDIKAN — JENIS PTK
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JML JENIS PTK: L {currentSubtotals.jenisPtkJml.l} · P{' '}
                {currentSubtotals.jenisPtkJml.p} (ASN {currentSubtotals.jenisPtkAsnNon.asn.l + currentSubtotals.jenisPtkAsnNon.asn.p} · Non ASN {currentSubtotals.jenisPtkAsnNon.nonAsn.l + currentSubtotals.jenisPtkAsnNon.nonAsn.p})
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {GURU_JENIS_PTK_ROWS.map((field) => (
                <AsnNonAsnInputCard
                  key={field.key}
                  label={field.label}
                  value={formData.jenisPtk[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      jenisPtk: { ...prev.jenisPtk, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}

        {formTab === 'pendidikan' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                TENAGA PENDIDIK — PENDIDIKAN TERAKHIR
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JML: ASN (L {currentSubtotals.pendidikanJml.asn.l} / P{' '}
                {currentSubtotals.pendidikanJml.asn.p}) · NON ASN (L{' '}
                {currentSubtotals.pendidikanJml.nonAsn.l} / P{' '}
                {currentSubtotals.pendidikanJml.nonAsn.p})
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {GURU_PENDIDIKAN_ROWS.map((field) => (
                <AsnNonAsnInputCard
                  key={field.key}
                  label={field.label}
                  value={formData.pendidikan[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      pendidikan: { ...prev.pendidikan, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}

        {formTab === 'sertifikasi' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                TENAGA PENDIDIK — SERTIFIKASI
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JML: ASN (L {currentSubtotals.sertifikasiJml.asn.l} / P{' '}
                {currentSubtotals.sertifikasiJml.asn.p}) · NON ASN (L{' '}
                {currentSubtotals.sertifikasiJml.nonAsn.l} / P{' '}
                {currentSubtotals.sertifikasiJml.nonAsn.p})
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {GURU_SERTIFIKASI_ROWS.map((field) => (
                <AsnNonAsnInputCard
                  key={field.key}
                  label={field.label}
                  value={formData.sertifikasi[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      sertifikasi: { ...prev.sertifikasi, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-[#4B6073]">
        <button
          type="button"
          onClick={onResetForm}
          className="min-h-[40px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-xs sm:text-sm font-medium rounded-xl inline-flex items-center gap-1.5"
        >
          {editingId ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Batalkan Edit</span>
            </>
          ) : (
            <>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Isian</span>
            </>
          )}
        </button>
        <button
          type="submit"
          className="min-h-[40px] px-5 py-2 glass-btn-primary text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5"
        >
          {editingId ? (
            <Check className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Plus className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{editingId ? 'Simpan Perubahan' : 'Simpan ke Daftar 1 Guru'}</span>
        </button>
      </div>
    </form>
  );
}

interface Daftar1GuruTableProps {
  items: Daftar1GuruItem[];
  bulanLabel: string;
  tahunLabel: string;
  signer: PengawasSigner;
  pengawasList?: PengawasSigner[];
  selectedPengawasIdx?: number;
  onChangePengawasIdx?: (idx: number) => void;
  onBulanChange: (val: string) => void;
  onTahunChange: (val: string) => void;
  onViewRow: (item: Daftar1GuruItem) => void;
  onEditRow: (item: Daftar1GuruItem) => void;
  onDeleteRow: (id: string) => void;
  onLoadTemplate: () => void;
  onCopyPreviousMonth: () => void;
}

export function Daftar1GuruTable({
  items,
  bulanLabel,
  tahunLabel,
  signer,
  pengawasList,
  selectedPengawasIdx,
  onChangePengawasIdx,
  onBulanChange,
  onTahunChange,
  onViewRow,
  onEditRow,
  onDeleteRow,
  onLoadTemplate,
  onCopyPreviousMonth,
}: Daftar1GuruTableProps) {
  const [tableSearch, setTableSearch] = useState('');
  const [tableViewMode, setTableViewMode] = useState<GuruTableViewMode>('lengkap');
  const [isTableExpanded, setIsTableExpanded] = useState(false);
  const tableModePill = useSlidingPill<GuruTableViewMode>(tableViewMode, [
    isTableExpanded,
  ]);

  useEffect(() => {
    if (!isTableExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTableExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTableExpanded]);

  const yearOptions = useMemo(
    () => getDaftar1YearOptions(items.map((item) => item.tahun), tahunLabel),
    [items, tahunLabel]
  );

  const defaultPeriod = getDefaultBulanTahun();
  const exportBulan = bulanLabel === 'SEMUA' ? defaultPeriod.bulan : bulanLabel;
  const exportTahun = tahunLabel === 'SEMUA' ? defaultPeriod.tahun : tahunLabel;
  const periodHeading = `${bulanLabel === 'SEMUA' ? 'SEMUA BULAN' : `BULAN ${bulanLabel.toUpperCase()}`} · ${tahunLabel === 'SEMUA' ? 'SEMUA TAHUN' : `TAHUN ${tahunLabel}`}`;
  const prevPeriod =
    bulanLabel !== 'SEMUA' && tahunLabel !== 'SEMUA'
      ? getPreviousBulanTahun(bulanLabel, tahunLabel)
      : null;

  const filteredRows = useMemo(() => {
    const q = tableSearch.toLowerCase().trim();
    return sortDaftar1ItemsBySchool(
      items.filter((item) => {
        if (!matchesDaftar1Period(item.bulan, item.tahun, bulanLabel, tahunLabel)) {
          return false;
        }
        if (!q) return true;
        return `${item.namaSekolah} ${item.npsn} ${item.bulan ?? ''} ${item.tahun ?? ''} ${item.statusSekolah === 'N' ? 'negeri n' : 'swasta s'}`
          .toLowerCase()
          .includes(q);
      })
    );
  }, [items, bulanLabel, tahunLabel, tableSearch]);

  const grandMetrics = useMemo(
    () => computeDaftar1GuruGrandMetrics(filteredRows),
    [filteredRows]
  );

  const totalGuruSemua =
    grandMetrics[14] + grandMetrics[15] + grandMetrics[24] + grandMetrics[25];

  const showStatusAgama =
    tableViewMode === 'lengkap' || tableViewMode === 'status-agama';
  const showJenisPtk =
    tableViewMode === 'lengkap' || tableViewMode === 'ptk-pendidikan';
  const showPendidikan =
    tableViewMode === 'lengkap' || tableViewMode === 'ptk-pendidikan';
  const showSertifikasi =
    tableViewMode === 'lengkap' || tableViewMode === 'sertifikasi';

  const renderPair = (a: number, b: number, keyPrefix: string) => (
    <Fragment key={keyPrefix}>
      <td
        key={`${keyPrefix}-l`}
        className="py-1.5 px-1 text-center font-mono text-[10px] tabular-nums border-l border-sky-200/70 dark:border-sky-500/20 bg-sky-50/60 dark:bg-sky-950/25 text-sky-800 dark:text-sky-200"
      >
        {a}
      </td>
      <td
        key={`${keyPrefix}-p`}
        className="py-1.5 px-1 text-center font-mono text-[10px] tabular-nums border-l border-rose-200/70 dark:border-rose-500/20 bg-rose-50/60 dark:bg-rose-950/25 text-rose-800 dark:text-rose-200"
      >
        {b}
      </td>
    </Fragment>
  );

  const renderSubtotalPair = (a: number, b: number, keyPrefix: string) => (
    <Fragment key={keyPrefix}>
      <td
        key={`${keyPrefix}-l`}
        className="py-1.5 px-1 text-center font-mono text-[10px] font-bold tabular-nums border-l border-sky-300/70 dark:border-sky-500/35 bg-sky-100/80 dark:bg-sky-900/40 text-sky-900 dark:text-sky-200"
      >
        {a}
      </td>
      <td
        key={`${keyPrefix}-p`}
        className="py-1.5 px-1 text-center font-mono text-[10px] font-bold tabular-nums border-l border-rose-300/70 dark:border-rose-500/35 bg-rose-100/80 dark:bg-rose-900/40 text-rose-900 dark:text-rose-200"
      >
        {b}
      </td>
    </Fragment>
  );

  return (
    <div
      className={
        isTableExpanded
          ? 'fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm p-3 sm:p-6 flex flex-col'
          : ''
      }
    >
    <section
      className={`glass-panel rounded-2xl overflow-hidden print-surface ${
        isTableExpanded ? 'flex-1 min-h-0 flex flex-col shadow-2xl' : ''
      }`}
    >
      <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-3 shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-sm sm:text-base text-black dark:text-white uppercase">
              LAPORAN BULANAN KEADAAN GURU / TENAGA PENDIDIK — KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {periodHeading} · {filteredRows.length} sekolah · Total Guru:{' '}
              <span className="font-semibold text-black dark:text-white">
                {totalGuruSemua}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              aria-label="Filter Bulan Laporan Guru"
              value={bulanLabel}
              onChange={(e) => onBulanChange(e.target.value)}
              className="min-h-[36px] px-2.5 py-1 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              <option value="SEMUA">Semua Bulan</option>
              {SISWA_BULAN_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter Tahun Laporan Guru"
              value={tahunLabel}
              onChange={(e) => onTahunChange(e.target.value)}
              className="min-h-[36px] px-2.5 py-1 text-xs font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            >
              <option value="SEMUA">Semua Tahun</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onCopyPreviousMonth}
              title={
                prevPeriod
                  ? `Salin data dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${bulanLabel} ${tahunLabel}`
                  : 'Pilih bulan dan tahun tertentu untuk menyalin data bulan sebelumnya'
              }
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold glass-btn-secondary text-[#F2B880] rounded-xl whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Salin Bulan Sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadDaftar1GuruOfficialExcel(filteredRows, exportBulan, exportTahun, signer)
              }
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl"
            >
              <FileSpreadsheet
                className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                aria-hidden="true"
              />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadDaftar1GuruOfficialPdf(filteredRows, exportBulan, exportTahun, signer)
              }
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl"
            >
              <FileText
                className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl"
            >
              <Printer
                className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]"
                aria-hidden="true"
              />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => setIsTableExpanded((prev) => !prev)}
              title={isTableExpanded ? 'Keluar layar penuh (Esc)' : 'Perluas tabel ke layar penuh'}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl"
            >
              {isTableExpanded ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                  <span>Tutup Penuh</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Layar Penuh</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 no-print">
          <div
            ref={tableModePill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl self-start"
          >
            <SlidingPillBackdrop
              pillStyle={tableModePill.pillStyle}
              roundedClass="rounded-lg"
            />
            {(
              [
                { id: 'lengkap', label: 'Format Lengkap' },
                { id: 'ringkas', label: 'Ringkas' },
                { id: 'status-agama', label: 'Status & Agama' },
                { id: 'ptk-pendidikan', label: 'Jenis PTK & Pendidikan' },
                { id: 'sertifikasi', label: 'Sertifikasi' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                ref={tableModePill.setItemRef(mode.id)}
                type="button"
                onClick={() => setTableViewMode(mode.id)}
                className={`relative z-10 min-h-[30px] px-2.5 py-1 text-xs font-medium rounded-lg transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                  tableViewMode === mode.id
                    ? `${tableModePill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Cari nama sekolah atau NPSN..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full min-h-[36px] pl-8 pr-3 py-1 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
            />
          </div>
        </div>
      </div>

      {filteredRows.length > 0 ? (
        <>
          {tableViewMode === 'ringkas' ? (
            <TopScrollArea
              className={
                isTableExpanded
                  ? 'flex-1 min-h-0 overflow-y-auto print:max-h-none print:overflow-visible'
                  : 'max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible'
              }
              hasVerticalScroll
            >
              <table className="w-full text-left border-collapse min-w-[780px] text-[10.5px] sm:text-[11px]">
                <thead className="sticky top-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px] uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-200 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                    <th className="py-2 px-1.5 text-center w-[30px] min-w-[30px] max-w-[30px] sticky top-0 md:left-0 z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                      NO
                    </th>
                    <th className="py-2 px-1.5 w-[136px] min-w-[136px] max-w-[136px] sticky top-0 left-0 md:left-[30px] z-40 bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/88 md:dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                      NAMA SEKOLAH
                    </th>
                    <th className="py-2 px-1 text-center w-[46px] min-w-[46px] max-w-[46px] sticky top-0 md:left-[166px] z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                      STATUS
                    </th>
                    <th className="py-2 px-1.5 text-center w-[66px] min-w-[66px] max-w-[66px] sticky top-0 md:left-[212px] z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                      NPSN
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      ASN (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      NON ASN (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      AGAMA (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      PTK (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      PDD (ASN/Non)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      SERTIFIKASI (ASN/Non)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      TOTAL
                    </th>
                    <th className="py-2 px-1.5 text-center w-[72px] min-w-[72px] sticky top-0 md:right-0 z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                      AKSI
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                  {filteredRows.map((item, idx) => {
                    const sub = computeDaftar1GuruSubtotals(item);
                    return (
                      <tr
                        key={item.id}
                        className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D]/80 transition-colors"
                      >
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300 w-[30px] min-w-[30px] max-w-[30px] md:sticky md:left-0 md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-1.5 font-medium text-black dark:text-white leading-snug break-words w-[136px] min-w-[136px] max-w-[136px] sticky left-0 z-20 md:left-[30px] bg-[#FFFFFF]/95 dark:bg-[#141A20]/95 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                          <div>{item.namaSekolah}</div>
                          {(item.bulan || item.tahun) && (
                            <span className="text-[9.5px] font-normal text-slate-500 dark:text-slate-400">
                              {[item.bulan, item.tahun].filter(Boolean).join(' ')}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-1 text-center font-semibold w-[46px] min-w-[46px] max-w-[46px] md:sticky md:left-[166px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95">
                          {item.statusSekolah}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[66px] min-w-[66px] max-w-[66px] md:sticky md:left-[212px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          {item.npsn || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.asnJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.asnJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.nonAsnJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.nonAsnJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.agamaJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.agamaJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.jenisPtkJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.jenisPtkJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          {sub.pendidikanJml.asn.l + sub.pendidikanJml.asn.p}/
                          {sub.pendidikanJml.nonAsn.l + sub.pendidikanJml.nonAsn.p}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          {sub.sertifikasiJml.asn.l + sub.sertifikasiJml.asn.p}/
                          {sub.sertifikasiJml.nonAsn.l + sub.sertifikasiJml.nonAsn.p}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                          {sub.totalGuru}
                        </td>
                        <td className="py-1.5 px-1.5 text-center whitespace-nowrap w-[72px] min-w-[72px] md:sticky md:right-0 md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onViewRow(item)}
                              aria-label={`Lihat detail ${item.namaSekolah}`}
                              title="Lihat Detail"
                              className="p-1 inline-flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 rounded-lg transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditRow(item)}
                              aria-label={`Edit ${item.namaSekolah}`}
                              title="Edit"
                              className="p-1 inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRow(item.id)}
                              aria-label={`Hapus ${item.namaSekolah}`}
                              title="Hapus"
                              className="p-1 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="sticky bottom-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                  <tr className="bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-t-2 border-[#B6BDC4] dark:border-[#566E83] text-[10.5px] font-bold text-black dark:text-white">
                    <td
                      colSpan={4}
                      className="py-2 px-2.5 md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                    >
                      J U M L A H ({filteredRows.length} sekolah)
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[14]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[15]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[24]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[25]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[40]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[41]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[58]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[59]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      {grandMetrics[84] + grandMetrics[85]}/
                      {grandMetrics[86] + grandMetrics[87]}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      {grandMetrics[104] + grandMetrics[105]}/
                      {grandMetrics[106] + grandMetrics[107]}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                      {totalGuruSemua}
                    </td>
                    <td className="md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print" />
                  </tr>
                </tfoot>
              </table>
            </TopScrollArea>
          ) : (
            <TopScrollArea
              className={
                isTableExpanded
                  ? 'flex-1 min-h-0 overflow-y-auto print:max-h-none print:overflow-visible'
                  : 'max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible'
              }
              hasVerticalScroll
            >
              <table className="w-full text-left border-collapse text-[10px]">
                <thead className="sticky top-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md text-slate-800 dark:text-slate-200 font-semibold">
                  {/* Row 1 Header: Fixed Identity + TENAGA PENDIDIK blocks */}
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px]">
                    <th
                      rowSpan={5}
                      className="py-1.5 px-1 text-center w-[28px] min-w-[28px] max-w-[28px] md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      NO
                    </th>
                    <th
                      rowSpan={5}
                      className="py-1.5 px-1.5 w-[132px] min-w-[132px] max-w-[132px] sticky left-0 z-40 md:left-[28px] bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/88 md:dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-[#B6BDC4]/70 md:shadow-none"
                    >
                      NAMA SEKOLAH
                    </th>
                    <th
                      colSpan={2}
                      rowSpan={2}
                      className="py-1 px-1 text-center w-[44px] min-w-[44px] max-w-[44px] md:sticky md:left-[160px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      STATUS
                    </th>
                    <th
                      rowSpan={5}
                      className="py-1.5 px-1 text-center w-[62px] min-w-[62px] max-w-[62px] md:sticky md:left-[204px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                    >
                      NPSN
                    </th>

                    {(showStatusAgama || showJenisPtk) && (
                      <th
                        colSpan={(showStatusAgama ? 42 : 0) + (showJenisPtk ? 18 : 0)}
                        className="py-1.5 px-2 text-center border-l border-blue-400/30 bg-blue-500/10"
                      >
                        TENAGA PENDIDIK
                      </th>
                    )}

                    {(showPendidikan || showSertifikasi) && (
                      <th
                        colSpan={(showPendidikan ? 28 : 0) + (showSertifikasi ? 20 : 0)}
                        className="py-1.5 px-2 text-center border-l border-indigo-400/30 bg-indigo-500/10"
                      >
                        TENAGA PENDIDIK
                      </th>
                    )}

                    <th
                      rowSpan={5}
                      className="py-1.5 px-1.5 text-center w-[68px] min-w-[68px] md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print"
                    >
                      AKSI
                    </th>
                  </tr>

                  {/* Row 2 Header */}
                  <tr className="border-b border-slate-200 dark:border-[#4B6073]">
                    {showStatusAgama && (
                      <>
                        <th
                          colSpan={26}
                          className="py-1 px-2 text-center border-l border-blue-400/30"
                        >
                          STATUS
                        </th>
                        <th
                          colSpan={16}
                          rowSpan={2}
                          className="py-1 px-2 text-center border-l border-blue-400/30"
                        >
                          AGAMA
                        </th>
                      </>
                    )}
                    {showJenisPtk && (
                      <>
                        <th
                          colSpan={16}
                          className="py-1 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40"
                        >
                          JENIS PTK
                        </th>
                        <th
                          colSpan={2}
                          rowSpan={3}
                          className="py-1 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 bg-[#0A7B8A]/15 dark:bg-[#17414D]/80"
                        >
                          JML
                        </th>
                      </>
                    )}
                    {showPendidikan && (
                      <>
                        <th
                          colSpan={24}
                          className="py-1 px-2 text-center border-l border-indigo-400/30"
                        >
                          PENDIDIKAN TERAKHIR
                        </th>
                        <th
                          colSpan={4}
                          rowSpan={2}
                          className="py-1 px-2 text-center border-l border-indigo-400/30 bg-blue-500/10"
                        >
                          JML
                        </th>
                      </>
                    )}
                    {showSertifikasi && (
                      <>
                        <th
                          colSpan={16}
                          className="py-1 px-2 text-center border-l border-amber-400/30"
                        >
                          SERTIFIKASI
                        </th>
                        <th
                          colSpan={4}
                          rowSpan={2}
                          className="py-1 px-2 text-center border-l border-amber-400/30 bg-blue-500/10"
                        >
                          JML
                        </th>
                      </>
                    )}
                  </tr>

                  {/* Row 3 Header */}
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9px]">
                    <th
                      rowSpan={3}
                      className="py-1 px-1 text-center w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[160px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      N
                    </th>
                    <th
                      rowSpan={3}
                      className="py-1 px-1 text-center w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[182px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      S
                    </th>
                    {showStatusAgama && (
                      <>
                        <th
                          colSpan={16}
                          className="py-1 px-1.5 text-center border-l border-blue-400/30"
                        >
                          ASN
                        </th>
                        <th
                          colSpan={10}
                          className="py-1 px-1.5 text-center border-l border-blue-400/30"
                        >
                          NON ASN
                        </th>
                      </>
                    )}
                    {showJenisPtk &&
                      GURU_JENIS_PTK_ROWS.map((row) => (
                        <th
                          key={row.key}
                          colSpan={4}
                          className="py-1 px-1.5 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 whitespace-nowrap"
                        >
                          {row.label}
                        </th>
                      ))}
                    {showPendidikan &&
                      GURU_PENDIDIKAN_ROWS.map((row) => (
                        <th
                          key={row.key}
                          colSpan={4}
                          className="py-1 px-1.5 text-center border-l border-indigo-400/30 whitespace-nowrap"
                        >
                          {row.label}
                        </th>
                      ))}
                    {showSertifikasi &&
                      GURU_SERTIFIKASI_ROWS.map((row) => (
                        <th
                          key={row.key}
                          colSpan={4}
                          className="py-1 px-1.5 text-center border-l border-amber-400/30 whitespace-nowrap"
                        >
                          {row.label}
                        </th>
                      ))}
                  </tr>

                  {/* Row 4 Header */}
                  <tr className="border-b border-slate-200 dark:border-[#4B6073] text-[9px]">
                    {showStatusAgama && (
                      <>
                        {GURU_ASN_ROWS.map((f) => (
                          <th
                            key={f.key}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {f.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-blue-400/30 bg-blue-500/10"
                        >
                          JML
                        </th>
                        {GURU_NON_ASN_ROWS.map((f) => (
                          <th
                            key={f.key}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {f.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-blue-400/30 bg-blue-500/10"
                        >
                          JML
                        </th>
                        {GURU_AGAMA_ROWS.map((f) => (
                          <th
                            key={f.key}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {f.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-blue-400/30 bg-blue-500/10"
                        >
                          JUMLAH
                        </th>
                      </>
                    )}
                    {showJenisPtk &&
                      GURU_JENIS_PTK_ROWS.map((f) => (
                        <AsnNonAsnSubHeader key={`gptk-${f.key}`} />
                      ))}
                    {showPendidikan &&
                      [...GURU_PENDIDIKAN_ROWS, { key: 'jml', label: 'JML' }].map((f) => (
                        <AsnNonAsnSubHeader key={`gpdd-${f.key}`} />
                      ))}
                    {showSertifikasi &&
                      [...GURU_SERTIFIKASI_ROWS, { key: 'jml', label: 'JML' }].map((f) => (
                        <AsnNonAsnSubHeader key={`gsert-${f.key}`} />
                      ))}
                  </tr>

                  {/* Row 5 Header: L / P */}
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9px]">
                    {showStatusAgama &&
                      Array.from({ length: 21 }).map((_, i) => (
                        <LpHeaderPair key={`gsa-lp-${i}`} />
                      ))}
                    {showJenisPtk &&
                      Array.from({ length: 9 }).map((_, i) => (
                        <LpHeaderPair key={`gptk-lp-${i}`} />
                      ))}
                    {showPendidikan &&
                      Array.from({ length: 14 }).map((_, i) => (
                        <LpHeaderPair key={`gpdd-lp-${i}`} />
                      ))}
                    {showSertifikasi &&
                      Array.from({ length: 10 }).map((_, i) => (
                        <LpHeaderPair key={`gsert-lp-${i}`} />
                      ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                  {filteredRows.map((item, idx) => {
                    const sub = computeDaftar1GuruSubtotals(item);
                    return (
                      <tr
                        key={item.id}
                        className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D]/80 transition-colors"
                      >
                        <td className="py-1.5 px-1 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300 w-[28px] min-w-[28px] max-w-[28px] md:sticky md:left-0 md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-1.5 font-medium text-black dark:text-white leading-tight break-words w-[132px] min-w-[132px] max-w-[132px] sticky left-0 z-20 md:left-[28px] bg-[#FFFFFF]/95 dark:bg-[#141A20]/95 md:bg-[#FFFFFF]/90 md:dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-[#B6BDC4]/70 md:shadow-none">
                          <span>{item.namaSekolah}</span>
                          {(item.bulan || item.tahun) && (
                            <span className="ml-1 text-[9px] font-normal text-slate-500 dark:text-slate-400">
                              ({[item.bulan, item.tahun].filter(Boolean).join(' ')})
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-1 text-center font-mono w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[160px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                          {item.statusSekolah === 'N' ? 'v' : '-'}
                        </td>
                        <td className="py-1.5 px-1 text-center font-mono w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[182px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                          {item.statusSekolah === 'S' ? 'v' : '-'}
                        </td>
                        <td className="py-1.5 px-1 text-center font-mono tabular-nums whitespace-nowrap w-[62px] min-w-[62px] max-w-[62px] md:sticky md:left-[204px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          {item.npsn || '—'}
                        </td>

                        {showStatusAgama && (
                          <>
                            {GURU_ASN_ROWS.map((f) =>
                              renderPair(
                                item.statusAsn[f.key].l,
                                item.statusAsn[f.key].p,
                                `${item.id}-${f.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.asnJml.l,
                              sub.asnJml.p,
                              `${item.id}-asnjml`
                            )}
                            {GURU_NON_ASN_ROWS.map((f) =>
                              renderPair(
                                item.statusNonAsn[f.key].l,
                                item.statusNonAsn[f.key].p,
                                `${item.id}-${f.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.nonAsnJml.l,
                              sub.nonAsnJml.p,
                              `${item.id}-nonasnjml`
                            )}
                            {GURU_AGAMA_ROWS.map((f) =>
                              renderPair(
                                item.agama[f.key].l,
                                item.agama[f.key].p,
                                `${item.id}-${f.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.agamaJml.l,
                              sub.agamaJml.p,
                              `${item.id}-agmjml`
                            )}
                          </>
                        )}

                        {showJenisPtk && (
                          <>
                            {GURU_JENIS_PTK_ROWS.map((f) => (
                              <Fragment key={`${item.id}-gptk-${f.key}`}>
                                {renderPair(
                                  item.jenisPtk[f.key].asn.l,
                                  item.jenisPtk[f.key].asn.p,
                                  `${item.id}-gptk-${f.key}-asn`
                                )}
                                {renderPair(
                                  item.jenisPtk[f.key].nonAsn.l,
                                  item.jenisPtk[f.key].nonAsn.p,
                                  `${item.id}-gptk-${f.key}-non`
                                )}
                              </Fragment>
                            ))}
                            {renderSubtotalPair(
                              sub.jenisPtkJml.l,
                              sub.jenisPtkJml.p,
                              `${item.id}-gptk-jml`
                            )}
                          </>
                        )}

                        {showPendidikan && (
                          <>
                            {GURU_PENDIDIKAN_ROWS.map((f) => (
                              <Fragment key={`${item.id}-gpdd-${f.key}`}>
                                {renderPair(
                                  item.pendidikan[f.key].asn.l,
                                  item.pendidikan[f.key].asn.p,
                                  `${item.id}-gpdd-${f.key}-asn`
                                )}
                                {renderPair(
                                  item.pendidikan[f.key].nonAsn.l,
                                  item.pendidikan[f.key].nonAsn.p,
                                  `${item.id}-gpdd-${f.key}-non`
                                )}
                              </Fragment>
                            ))}
                            {renderSubtotalPair(
                              sub.pendidikanJml.asn.l,
                              sub.pendidikanJml.asn.p,
                              `${item.id}-gpdd-jml-asn`
                            )}
                            {renderSubtotalPair(
                              sub.pendidikanJml.nonAsn.l,
                              sub.pendidikanJml.nonAsn.p,
                              `${item.id}-gpdd-jml-non`
                            )}
                          </>
                        )}

                        {showSertifikasi && (
                          <>
                            {GURU_SERTIFIKASI_ROWS.map((f) => (
                              <Fragment key={`${item.id}-gsert-${f.key}`}>
                                {renderPair(
                                  item.sertifikasi[f.key].asn.l,
                                  item.sertifikasi[f.key].asn.p,
                                  `${item.id}-gsert-${f.key}-asn`
                                )}
                                {renderPair(
                                  item.sertifikasi[f.key].nonAsn.l,
                                  item.sertifikasi[f.key].nonAsn.p,
                                  `${item.id}-gsert-${f.key}-non`
                                )}
                              </Fragment>
                            ))}
                            {renderSubtotalPair(
                              sub.sertifikasiJml.asn.l,
                              sub.sertifikasiJml.asn.p,
                              `${item.id}-gsert-jml-asn`
                            )}
                            {renderSubtotalPair(
                              sub.sertifikasiJml.nonAsn.l,
                              sub.sertifikasiJml.nonAsn.p,
                              `${item.id}-gsert-jml-non`
                            )}
                          </>
                        )}

                        <td className="py-1.5 px-1 text-center whitespace-nowrap w-[68px] min-w-[68px] md:sticky md:right-0 md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onViewRow(item)}
                              aria-label={`Lihat detail ${item.namaSekolah}`}
                              title="Lihat Detail"
                              className="p-1 inline-flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 rounded-lg transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditRow(item)}
                              aria-label={`Edit ${item.namaSekolah}`}
                              title="Edit"
                              className="p-1 inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRow(item.id)}
                              aria-label={`Hapus ${item.namaSekolah}`}
                              title="Hapus"
                              className="p-1 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot className="sticky bottom-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                  <tr className="bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-t-2 border-[#B6BDC4] dark:border-[#566E83] font-bold text-black dark:text-white">
                    <td
                      colSpan={5}
                      className="py-2 px-3 text-center tracking-widest md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                    >
                      J U M L A H
                    </td>
                    {showStatusAgama &&
                      grandMetrics.slice(0, 42).map((val, idx) => (
                        <td
                          key={`gt-gsa-${idx}`}
                          className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                            idx % 2 === 0
                              ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                              : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    {showJenisPtk &&
                      grandMetrics.slice(42, 60).map((val, idx) => (
                        <td
                          key={`gt-gptk-${idx}`}
                          className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                            idx % 2 === 0
                              ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                              : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    {showPendidikan &&
                      grandMetrics.slice(60, 88).map((val, idx) => (
                        <td
                          key={`gt-gpdd-${idx}`}
                          className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                            idx % 2 === 0
                              ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                              : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    {showSertifikasi &&
                      grandMetrics.slice(88, 108).map((val, idx) => (
                        <td
                          key={`gt-gsert-${idx}`}
                          className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                            idx % 2 === 0
                              ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                              : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                          }`}
                        >
                          {val}
                        </td>
                      ))}
                    <td className="md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print" />
                  </tr>
                </tfoot>
              </table>
            </TopScrollArea>
          )}

          {/* Footer Penandatangan Resmi Format Daftar 1 */}
          <div className="px-3 sm:px-6 py-4 sm:py-5 border-t border-slate-200 dark:border-[#4B6073] flex flex-col sm:flex-row sm:items-start justify-between gap-6 text-xs text-slate-700 dark:text-slate-300">
            <div className="space-y-2">
              <p className="italic">Format Daftar 1 Guru / Tenaga Pendidik (113 kolom)</p>
              {pengawasList && pengawasList.length > 1 && onChangePengawasIdx && (
                <div className="flex items-center gap-2 no-print">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Pilih Pengawas Penandatangan:
                  </span>
                  <select
                    aria-label="Pilih Pengawas Penandatangan Guru"
                    value={selectedPengawasIdx ?? 0}
                    onChange={(e) => onChangePengawasIdx(Number(e.target.value))}
                    className="min-h-[32px] px-2.5 py-1 text-xs glass-input rounded-lg text-black dark:text-white"
                  >
                    {pengawasList.map((p, idx) => (
                      <option key={`${p.nama}-${idx}`} value={idx}>
                        {p.nama} ({p.nip})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="sm:text-left sm:min-w-[240px]">
              <p>
                Selaawi, {exportBulan} {exportTahun}
              </p>
              <p className="font-medium text-black dark:text-white">
                Kelompok Kerja Pengawas Sekolah
              </p>
              <p>Kecamatan Selaawi</p>
              <div className="mt-10">
                <p className="font-bold text-black dark:text-white underline">
                  {signer.nama}
                </p>
                <p className="font-mono text-[11px] tabular-nums">
                  {signer.nip}
                </p>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="py-16 px-6 text-center">
          <div className="w-11 h-11 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto mb-3.5">
            <ListChecks className="w-5 h-5" aria-hidden="true" />
          </div>
          <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
            Belum ada data Daftar 1 Guru untuk {bulanLabel === 'SEMUA' ? 'Semua Bulan' : bulanLabel}{' '}
            {tahunLabel === 'SEMUA' ? 'Semua Tahun' : tahunLabel}
          </h4>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-lg mx-auto">
            {prevPeriod
              ? `Anda dapat menyalin data dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke periode ini, atau menambahkan data baru melalui formulir di atas.`
              : 'Silakan tambahkan data sekolah melalui formulir Format Daftar 1 di atas.'}
          </p>
          {prevPeriod && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 no-print">
              <button
                type="button"
                onClick={onCopyPreviousMonth}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 glass-btn-secondary text-[#F2B880] text-xs sm:text-sm font-semibold rounded-xl"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>
                  Salin Data {prevPeriod.bulan} {prevPeriod.tahun}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
    </div>
  );
}

function AsnNonAsnSubHeader() {
  return (
    <>
      <th
        colSpan={2}
        className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] text-blue-700 dark:text-blue-400"
      >
        ASN
      </th>
      <th
        colSpan={2}
        className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] text-[#075A66] dark:text-[#4BE3F2]"
      >
        NON ASN
      </th>
    </>
  );
}

function LpHeaderPair() {
  return (
    <>
      <th className="py-1 px-1 text-center border-l border-sky-300/70 dark:border-sky-500/30 bg-sky-100/80 dark:bg-sky-900/40 text-sky-800 dark:text-sky-200 font-bold">
        L
      </th>
      <th className="py-1 px-1 text-center border-l border-rose-300/70 dark:border-rose-500/30 bg-rose-100/80 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200 font-bold">
        P
      </th>
    </>
  );
}
