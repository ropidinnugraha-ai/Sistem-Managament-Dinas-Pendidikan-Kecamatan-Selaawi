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
  Daftar1SiswaItem,
  GenderCount,
  PengawasSigner,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import {
  computeDaftar1SiswaGrandMetrics,
  computeDaftar1SiswaSubtotals,
  flattenDaftar1SiswaMetrics,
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
import { TopScrollArea } from './TopScrollArea';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

export const SISWA_BULAN_OPTIONS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

type SiswaFormTab =
  | 'kelas'
  | 'usia'
  | 'agama'
  | 'lulusan'
  | 'keluar-abk'
  | 'rombel';

type SiswaTableViewMode =
  | 'lengkap'
  | 'ringkas'
  | 'kelas-usia'
  | 'agama-mutasi'
  | 'abk-rombel';

const KELAS_ROWS: {
  key: keyof Daftar1SiswaItem['kelasJenisKelamin'];
  label: string;
}[] = [
  { key: 'k1', label: 'Kelas 1' },
  { key: 'k2', label: 'Kelas 2' },
  { key: 'k3', label: 'Kelas 3' },
  { key: 'k4', label: 'Kelas 4' },
  { key: 'k5', label: 'Kelas 5' },
  { key: 'k6', label: 'Kelas 6' },
];

const USIA_ROWS: {
  key: keyof Daftar1SiswaItem['usia'];
  label: string;
}[] = [
  { key: 'kurang7', label: '< 7 TH' },
  { key: 'u8', label: '8 TH' },
  { key: 'u9', label: '9 TH' },
  { key: 'u10', label: '10 TH' },
  { key: 'u11', label: '11 TH' },
  { key: 'lebih12', label: '> 12 TH' },
];

const AGAMA_SISWA_ROWS: {
  key: keyof Daftar1SiswaItem['agama'];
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

const KELUAR_ROWS: {
  key: keyof Daftar1SiswaItem['keluar'];
  label: string;
}[] = [
  { key: 'mutasi', label: 'MUTASI' },
  { key: 'putusSekolah', label: 'PUTUS SEKOLAH' },
  { key: 'wafat', label: 'WAFAT' },
  { key: 'dikeluarkan', label: 'DIKELUARKAN' },
];

const ABK_ROWS: {
  key: keyof Daftar1SiswaItem['abk'];
  label: string;
}[] = [
  { key: 'kurang7', label: '< 7 TH' },
  { key: 'u7_12', label: '7 - 12 TH' },
  { key: 'lebih12', label: '> 12 TH' },
];

const ROMBEL_ROWS: {
  key: keyof Daftar1SiswaItem['rombel'];
  label: string;
}[] = [
  { key: 'r1', label: 'Rombel 1' },
  { key: 'r2', label: 'Rombel 2' },
  { key: 'r3', label: 'Rombel 3' },
  { key: 'r4', label: 'Rombel 4' },
  { key: 'r5', label: 'Rombel 5' },
  { key: 'r6', label: 'Rombel 6' },
];

export function downloadDaftar1SiswaOfficialExcel(
  items: Daftar1SiswaItem[],
  bulanLabel: string,
  tahunLabel: string,
  signer: PengawasSigner
): void {
  const COL_COUNT = 82;
  const row0 = new Array<string | number>(COL_COUNT).fill('');
  row0[0] = 'LAPORAN BULANAN KEADAAN SISWA';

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
  h0[5] = 'NO IZIN OPERASIONAL';
  h0[6] = 'TH PENDIRIAN';
  h0[7] = 'SISWA';
  h0[75] = 'ROMBEL';

  // Row 5 (h1)
  const h1 = new Array<string | number>(COL_COUNT).fill('');
  h1[7] = 'KELAS DAN JENIS KELAMIN';
  h1[22] = 'USIA';
  h1[37] = 'AGAMA';
  h1[53] = 'LULUSAN TH SEBELUMNYA';
  h1[55] = 'MELANJUTKAN';
  h1[57] = 'KELUAR';
  h1[67] = 'ANAK BERKEBUTUHAN KHUSUS';

  // Row 6 (h2)
  const h2 = new Array<string | number>(COL_COUNT).fill('');
  h2[2] = 'N';
  h2[3] = 'S';
  h2[6] = '(DD/MM/YYYY)';
  h2[7] = '1';
  h2[9] = '2';
  h2[11] = '3';
  h2[13] = '4';
  h2[15] = '5';
  h2[17] = '6';
  h2[19] = 'JUMLAH';
  h2[21] = 'JUMLAH TOTAL';
  h2[22] = '< 7 TH';
  h2[24] = '8 TH';
  h2[26] = '9 TH';
  h2[28] = '10 TH';
  h2[30] = '11 TH';
  h2[32] = '> 12 TH';
  h2[34] = 'JUMLAH';
  h2[36] = 'JUMLAH TOTAL';
  h2[37] = 'ISLAM';
  h2[39] = 'KRISTEN';
  h2[41] = 'KATOLIK';
  h2[43] = 'HINDU';
  h2[45] = 'BUDHA';
  h2[47] = 'KONGHUCU';
  h2[49] = 'LAINNYA';
  h2[51] = 'JUMLAH';
  h2[57] = 'MUTASI';
  h2[59] = 'PUTUS SEKOLAH';
  h2[61] = 'WAFAT';
  h2[63] = 'DIKELUARKAN';
  h2[65] = 'JUMLAH';
  h2[67] = '< 7 TH';
  h2[69] = '7 - 12 TH';
  h2[71] = '> 12 TH';
  h2[73] = 'JML';
  h2[75] = '1';
  h2[76] = '2';
  h2[77] = '3';
  h2[78] = '4';
  h2[79] = '5';
  h2[80] = '6';
  h2[81] = 'JML';

  // Row 7 (h3)
  const h3 = new Array<string | number>(COL_COUNT).fill('');
  const lpPairs = [
    7, 9, 11, 13, 15, 17, 19,
    22, 24, 26, 28, 30, 32, 34,
    37, 39, 41, 43, 45, 47, 49, 51,
    53, 55,
    57, 59, 61, 63, 65,
    67, 69, 71, 73,
  ];
  for (const c of lpPairs) {
    h3[c] = 'L';
    h3[c + 1] = 'P';
  }

  const dataRows: (string | number)[][] = items.map((item, idx) => [
    idx + 1,
    item.namaSekolah,
    item.statusSekolah === 'N' ? 'v' : '-',
    item.statusSekolah === 'S' ? 'v' : '-',
    item.npsn,
    item.noIzinOperasional,
    item.thPendirian,
    ...flattenDaftar1SiswaMetrics(item),
  ]);

  const grandTotals = computeDaftar1SiswaGrandMetrics(items);
  const sumRow: (string | number)[] = [
    'J U M L A H',
    '',
    '',
    '',
    '',
    '',
    '',
    ...grandTotals,
  ];

  const emptySep = new Array<string | number>(COL_COUNT).fill('');
  const sigRow0 = new Array<string | number>(COL_COUNT).fill('');
  sigRow0[73] = `Selaawi, ${bulanLabel} ${tahunLabel}`;
  const sigRow1 = new Array<string | number>(COL_COUNT).fill('');
  sigRow1[73] = 'Kelompok Kerja Pengawas Sekolah';
  const sigRow2 = new Array<string | number>(COL_COUNT).fill('');
  sigRow2[73] = 'Kecamatan Selaawi';
  const sigRow3 = new Array<string | number>(COL_COUNT).fill('');
  const sigRow4 = new Array<string | number>(COL_COUNT).fill('');
  const sigRow5 = new Array<string | number>(COL_COUNT).fill('');
  sigRow5[73] = signer.nama;
  const sigRow6 = new Array<string | number>(COL_COUNT).fill('');
  sigRow6[73] = signer.nip;

  const sheetData = [
    row0,
    row1,
    row2,
    row3,
    h0,
    h1,
    h2,
    h3,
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
    { s: { r: 4, c: 0 }, e: { r: 7, c: 0 } }, // NO
    { s: { r: 4, c: 1 }, e: { r: 7, c: 1 } }, // NAMA SEKOLAH
    { s: { r: 4, c: 2 }, e: { r: 5, c: 3 } }, // STATUS
    { s: { r: 6, c: 2 }, e: { r: 7, c: 2 } }, // N
    { s: { r: 6, c: 3 }, e: { r: 7, c: 3 } }, // S
    { s: { r: 4, c: 4 }, e: { r: 7, c: 4 } }, // NPSN
    { s: { r: 4, c: 5 }, e: { r: 7, c: 5 } }, // NO IZIN OPERASIONAL
    { s: { r: 4, c: 6 }, e: { r: 5, c: 6 } }, // TH PENDIRIAN
    { s: { r: 6, c: 6 }, e: { r: 7, c: 6 } }, // (DD/MM/YYYY)
    { s: { r: 4, c: 7 }, e: { r: 4, c: 74 } }, // SISWA
    { s: { r: 4, c: 75 }, e: { r: 5, c: 81 } }, // ROMBEL
    { s: { r: 5, c: 7 }, e: { r: 5, c: 21 } }, // KELAS DAN JENIS KELAMIN
    { s: { r: 5, c: 22 }, e: { r: 5, c: 36 } }, // USIA
    { s: { r: 5, c: 37 }, e: { r: 5, c: 52 } }, // AGAMA
    { s: { r: 5, c: 53 }, e: { r: 6, c: 54 } }, // LULUSAN TH SEBELUMNYA
    { s: { r: 5, c: 55 }, e: { r: 6, c: 56 } }, // MELANJUTKAN
    { s: { r: 5, c: 57 }, e: { r: 5, c: 66 } }, // KELUAR
    { s: { r: 5, c: 67 }, e: { r: 5, c: 74 } }, // ANAK BERKEBUTUHAN KHUSUS
    { s: { r: 6, c: 21 }, e: { r: 7, c: 21 } }, // JUMLAH TOTAL kelas
    { s: { r: 6, c: 36 }, e: { r: 7, c: 36 } }, // JUMLAH TOTAL usia
  ];

  // Merge 2-col headings in row 6 (excluding 53 & 55 which are already r5..r6)
  for (const c of lpPairs) {
    if (c !== 53 && c !== 55) {
      merges.push({ s: { r: 6, c }, e: { r: 6, c: c + 1 } });
    }
  }
  // Merge single-col rombel headings (r6..r7)
  for (let c = 75; c <= 81; c++) {
    merges.push({ s: { r: 6, c }, e: { r: 7, c } });
  }

  const sumRowIdx = 8 + dataRows.length;
  merges.push({ s: { r: sumRowIdx, c: 0 }, e: { r: sumRowIdx, c: 6 } });

  ws['!merges'] = merges;
  ws['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 4 },
    { wch: 4 },
    { wch: 11 },
    { wch: 16 },
    { wch: 12 },
    ...new Array(75).fill({ wch: 5 }),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'DAFTAR 1 SISWA');
  XLSX.writeFile(wb, `format-daftar-1-siswa-selaawi-${getTodayIso()}.xlsx`);
}

export function downloadDaftar1SiswaOfficialPdf(
  items: Daftar1SiswaItem[],
  bulanLabel: string,
  tahunLabel: string,
  signer: PengawasSigner
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const grand = computeDaftar1SiswaGrandMetrics(items);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('LAPORAN BULANAN KEADAAN SISWA — DAFTAR 1', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI · BULAN ${bulanLabel.toUpperCase()} TAHUN ${tahunLabel}`,
    14,
    18.5
  );

  // Halaman 1: Identitas + Kelas & Jenis Kelamin + Usia
  autoTable(doc, {
    startY: 23,
    margin: { left: 8, right: 8 },
    head: [
      [
        'No',
        'Nama Sekolah',
        'Sts',
        'NPSN',
        'Th\nBerdiri',
        'Kls 1\nL/P',
        'Kls 2\nL/P',
        'Kls 3\nL/P',
        'Kls 4\nL/P',
        'Kls 5\nL/P',
        'Kls 6\nL/P',
        'Jml Kls\nL/P',
        'Total\nSiswa',
        '<7 Th\nL/P',
        '8-11 Th\nL/P',
        '>12 Th\nL/P',
        'Jml Usia\nL/P',
      ],
    ],
    body:
      items.length > 0
        ? items.map((item, idx) => {
            const sub = computeDaftar1SiswaSubtotals(item);
            const u8_11L =
              item.usia.u8.l + item.usia.u9.l + item.usia.u10.l + item.usia.u11.l;
            const u8_11P =
              item.usia.u8.p + item.usia.u9.p + item.usia.u10.p + item.usia.u11.p;
            return [
              String(idx + 1),
              item.namaSekolah,
              item.statusSekolah,
              item.npsn || '-',
              item.thPendirian || '-',
              `${item.kelasJenisKelamin.k1.l}/${item.kelasJenisKelamin.k1.p}`,
              `${item.kelasJenisKelamin.k2.l}/${item.kelasJenisKelamin.k2.p}`,
              `${item.kelasJenisKelamin.k3.l}/${item.kelasJenisKelamin.k3.p}`,
              `${item.kelasJenisKelamin.k4.l}/${item.kelasJenisKelamin.k4.p}`,
              `${item.kelasJenisKelamin.k5.l}/${item.kelasJenisKelamin.k5.p}`,
              `${item.kelasJenisKelamin.k6.l}/${item.kelasJenisKelamin.k6.p}`,
              `${sub.kelasJml.l}/${sub.kelasJml.p}`,
              String(sub.kelasTotal),
              `${item.usia.kurang7.l}/${item.usia.kurang7.p}`,
              `${u8_11L}/${u8_11P}`,
              `${item.usia.lebih12.l}/${item.usia.lebih12.p}`,
              `${sub.usiaJml.l}/${sub.usiaJml.p}`,
            ];
          })
        : [
            [
              '-',
              'Belum ada data Daftar 1 Siswa',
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
              '',
              `${grand[0]}/${grand[1]}`,
              `${grand[2]}/${grand[3]}`,
              `${grand[4]}/${grand[5]}`,
              `${grand[6]}/${grand[7]}`,
              `${grand[8]}/${grand[9]}`,
              `${grand[10]}/${grand[11]}`,
              `${grand[12]}/${grand[13]}`,
              String(grand[14]),
              `${grand[15]}/${grand[16]}`,
              `${grand[17] + grand[19] + grand[21] + grand[23]}/${grand[18] + grand[20] + grand[22] + grand[24]}`,
              `${grand[25]}/${grand[26]}`,
              `${grand[27]}/${grand[28]}`,
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 6.5,
      cellPadding: 1.4,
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

  // Halaman 2: Agama, Lulusan, Keluar, ABK & Rombel
  doc.addPage('a4', 'landscape');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('DAFTAR 1 SISWA — AGAMA, LULUSAN, KELUAR, ABK & ROMBEL', 14, 13);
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
        'Islam\nL/P',
        'Agama Lain\nL/P',
        'Jml Agm\nL/P',
        'Lulusan\nL/P',
        'Lanjut\nL/P',
        'Keluar\nL/P',
        'ABK\nL/P',
        'R1',
        'R2',
        'R3',
        'R4',
        'R5',
        'R6',
        'Jml\nRombel',
      ],
    ],
    body:
      items.length > 0
        ? items.map((item, idx) => {
            const sub = computeDaftar1SiswaSubtotals(item);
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
              `${item.agama.islam.l}/${item.agama.islam.p}`,
              `${agmLainL}/${agmLainP}`,
              `${sub.agamaJml.l}/${sub.agamaJml.p}`,
              `${item.lulusanThSebelumnya.l}/${item.lulusanThSebelumnya.p}`,
              `${item.melanjutkan.l}/${item.melanjutkan.p}`,
              `${sub.keluarJml.l}/${sub.keluarJml.p}`,
              `${sub.abkJml.l}/${sub.abkJml.p}`,
              String(item.rombel.r1),
              String(item.rombel.r2),
              String(item.rombel.r3),
              String(item.rombel.r4),
              String(item.rombel.r5),
              String(item.rombel.r6),
              String(sub.rombelJml),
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
            ],
          ],
    foot:
      items.length > 0
        ? [
            [
              '',
              'J U M L A H',
              `${grand[30]}/${grand[31]}`,
              `${grand[32] + grand[34] + grand[36] + grand[38] + grand[40] + grand[42]}/${grand[33] + grand[35] + grand[37] + grand[39] + grand[41] + grand[43]}`,
              `${grand[44]}/${grand[45]}`,
              `${grand[46]}/${grand[47]}`,
              `${grand[48]}/${grand[49]}`,
              `${grand[58]}/${grand[59]}`,
              `${grand[66]}/${grand[67]}`,
              String(grand[68]),
              String(grand[69]),
              String(grand[70]),
              String(grand[71]),
              String(grand[72]),
              String(grand[73]),
              String(grand[74]),
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 6.5,
      cellPadding: 1.4,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      halign: 'center',
    },
    columnStyles: {
      1: { halign: 'left', cellWidth: 36 },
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

  doc.save(`format-daftar-1-siswa-selaawi-${getTodayIso()}.pdf`);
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

interface Daftar1SiswaFormProps {
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  editingId: string | null;
  formData: Omit<Daftar1SiswaItem, 'id'>;
  onChangeFormData: React.Dispatch<React.SetStateAction<Omit<Daftar1SiswaItem, 'id'>>>;
  onResetForm: () => void;
  onSave: (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  idPrefix?: string;
}

export function Daftar1SiswaForm({
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  editingId,
  formData,
  onChangeFormData,
  onResetForm,
  onSave,
  onNotify,
  idPrefix = 'd1s',
}: Daftar1SiswaFormProps) {
  const [formTab, setFormTab] = useState<SiswaFormTab>('kelas');
  const formTabSlideClass = useDirectionalSlide(
    formTab,
    ['kelas', 'usia', 'agama', 'lulusan', 'keluar-abk', 'rombel'] as const,
    'subtab'
  );
  const statusSekolahPill = useSlidingPill<'N' | 'S'>(formData.statusSekolah);

  const schoolOptions = useMemo(() => {
    const all = buildUnifiedSchoolOptions(profilSekolahList, schools, [
      {
        namaSekolah: formData.namaSekolah,
        statusSekolah: formData.statusSekolah,
        npsn: formData.npsn,
        thPendirian: formData.thPendirian,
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
        thPendirian: formData.thPendirian ?? '',
      },
    ];
  }, [
    assignedSchool,
    profilSekolahList,
    schools,
    formData.namaSekolah,
    formData.statusSekolah,
    formData.npsn,
    formData.thPendirian,
  ]);

  const currentSubtotals = useMemo(
    () => computeDaftar1SiswaSubtotals(formData),
    [formData]
  );
  const formTabPill = useSlidingPill<SiswaFormTab>(formTab, [
    currentSubtotals.kelasTotal,
    currentSubtotals.usiaTotal,
    currentSubtotals.agamaJml.l,
    currentSubtotals.agamaJml.p,
    formData.lulusanThSebelumnya.l,
    formData.lulusanThSebelumnya.p,
    formData.melanjutkan.l,
    formData.melanjutkan.p,
    currentSubtotals.keluarJml.l,
    currentSubtotals.keluarJml.p,
    currentSubtotals.abkJml.l,
    currentSubtotals.abkJml.p,
    currentSubtotals.rombelJml,
  ]);

  const handleSelectSchoolPreset = (selectedName: string) => {
    if (assignedSchool) return;
    if (!selectedName) {
      onChangeFormData((prev) => ({
        ...prev,
        namaSekolah: '',
        npsn: '',
        thPendirian: '',
      }));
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
        thPendirian: found.thPendirian || prev.thPendirian,
      }));
    } else {
      onChangeFormData((prev) => ({ ...prev, namaSekolah: selectedName }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedName = (assignedSchool ?? formData.namaSekolah).trim();
    if (!cleanedName) {
      onNotify('Nama sekolah pada Format Daftar 1 Siswa wajib diisi.', 'error');
      return;
    }
    const defaultPeriode = getDefaultBulanTahun();
    onSave(
      {
        ...formData,
        namaSekolah: cleanedName,
        npsn: formData.npsn.trim(),
        noIzinOperasional: formData.noIzinOperasional.trim(),
        thPendirian: formData.thPendirian.trim(),
        bulan: formData.bulan?.trim() || defaultPeriode.bulan,
        tahun: formData.tahun?.trim() || defaultPeriode.tahun,
        tanggalInput: formData.tanggalInput?.trim() || getTodayIso(),
      },
      editingId ?? undefined
    );
    onResetForm();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Baris Identitas Sekolah Format Daftar 1 Siswa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="lg:col-span-6">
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
            {!assignedSchool && <option value="">-- Pilih Sekolah --</option>}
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

        <div className="lg:col-span-2">
          <label
            htmlFor={`${idPrefix}-thpendirian`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            TH PENDIRIAN <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Tersinkron)</span>
          </label>
          <input
            id={`${idPrefix}-thpendirian`}
            type="text"
            maxLength={30}
            readOnly
            tabIndex={-1}
            title="Tersinkron otomatis dari Data Profil Sekolah"
            placeholder="DD/MM/YYYY atau Tahun"
            value={formData.thPendirian}
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/50 cursor-not-allowed opacity-85 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-5">
          <label
            htmlFor={`${idPrefix}-izin`}
            className="block text-xs font-semibold text-black dark:text-white mb-1"
          >
            NO IZIN OPERASIONAL <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">(Tersinkron)</span>
          </label>
          <input
            id={`${idPrefix}-izin`}
            type="text"
            maxLength={80}
            readOnly
            tabIndex={-1}
            title="Tersinkron otomatis dari Data Profil Sekolah"
            placeholder="Tersinkron dari Data Profil Sekolah"
            value={formData.noIzinOperasional}
            className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/50 cursor-not-allowed opacity-85 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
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

        <div className="lg:col-span-2">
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

        <div className="lg:col-span-3">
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

      {/* Pilihan Kategori Isian Siswa */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            ref={formTabPill.containerRef}
            role="tablist"
            aria-label="Bagian Isian Format Daftar 1 Siswa"
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop pillStyle={formTabPill.pillStyle} roundedClass="rounded-lg" />
            {(
              [
                { id: 'kelas', label: `1. Kelas & JK (${currentSubtotals.kelasTotal})` },
                { id: 'usia', label: `2. Usia (${currentSubtotals.usiaTotal})` },
                {
                  id: 'agama',
                  label: `3. Agama (${currentSubtotals.agamaJml.l + currentSubtotals.agamaJml.p})`,
                },
                {
                  id: 'lulusan',
                  label: `4. Lulusan & Melanjutkan (${formData.lulusanThSebelumnya.l + formData.lulusanThSebelumnya.p}/${formData.melanjutkan.l + formData.melanjutkan.p})`,
                },
                {
                  id: 'keluar-abk',
                  label: `5. Keluar & ABK (${currentSubtotals.keluarJml.l + currentSubtotals.keluarJml.p + currentSubtotals.abkJml.l + currentSubtotals.abkJml.p})`,
                },
                { id: 'rombel', label: `6. Rombel (${currentSubtotals.rombelJml})` },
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
            Total Siswa:{' '}
            <span className="font-mono font-bold text-[#075A66] dark:text-[#4BE3F2]">
              {currentSubtotals.kelasTotal}
            </span>{' '}
            · Rombel:{' '}
            <span className="font-mono font-bold text-[#0A7B8A] dark:text-[#4BE3F2]">
              {currentSubtotals.rombelJml}
            </span>
          </div>
        </div>

        <div key={formTab} className={formTabSlideClass}>
        {formTab === 'kelas' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                SISWA — KELAS DAN JENIS KELAMIN
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH:{' '}
                <span className="text-sky-700 dark:text-sky-300">
                  L {currentSubtotals.kelasJml.l}
                </span>{' '}
                ·{' '}
                <span className="text-rose-700 dark:text-rose-300">
                  P {currentSubtotals.kelasJml.p}
                </span>{' '}
                · JUMLAH TOTAL: {currentSubtotals.kelasTotal}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {KELAS_ROWS.map((field) => (
                <GenderInputCard
                  key={field.key}
                  label={field.label}
                  value={formData.kelasJenisKelamin[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      kelasJenisKelamin: { ...prev.kelasJenisKelamin, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}

        {formTab === 'usia' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                SISWA — USIA
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH: L {currentSubtotals.usiaJml.l} · P {currentSubtotals.usiaJml.p} ·
                JUMLAH TOTAL: {currentSubtotals.usiaTotal}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {USIA_ROWS.map((field) => (
                <GenderInputCard
                  key={field.key}
                  label={field.label}
                  value={formData.usia[field.key]}
                  onChange={(next) =>
                    onChangeFormData((prev) => ({
                      ...prev,
                      usia: { ...prev.usia, [field.key]: next },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        )}

        {formTab === 'agama' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                SISWA — AGAMA
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JUMLAH AGAMA: L {currentSubtotals.agamaJml.l} · P{' '}
                {currentSubtotals.agamaJml.p}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {AGAMA_SISWA_ROWS.map((field) => (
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

        {formTab === 'lulusan' && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
              SISWA — LULUSAN TAHUN SEBELUMNYA & MELANJUTKAN
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <GenderInputCard
                label="LULUSAN TH SEBELUMNYA"
                value={formData.lulusanThSebelumnya}
                onChange={(next) =>
                  onChangeFormData((prev) => ({ ...prev, lulusanThSebelumnya: next }))
                }
              />
              <GenderInputCard
                label="MELANJUTKAN"
                value={formData.melanjutkan}
                onChange={(next) =>
                  onChangeFormData((prev) => ({ ...prev, melanjutkan: next }))
                }
              />
            </div>
          </div>
        )}

        {formTab === 'keluar-abk' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                  SISWA — KELUAR
                </h4>
                <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                  JUMLAH: L {currentSubtotals.keluarJml.l} · P {currentSubtotals.keluarJml.p}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {KELUAR_ROWS.map((field) => (
                  <GenderInputCard
                    key={field.key}
                    label={field.label}
                    value={formData.keluar[field.key]}
                    onChange={(next) =>
                      onChangeFormData((prev) => ({
                        ...prev,
                        keluar: { ...prev.keluar, [field.key]: next },
                      }))
                    }
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                  ANAK BERKEBUTUHAN KHUSUS
                </h4>
                <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                  JML ABK: L {currentSubtotals.abkJml.l} · P {currentSubtotals.abkJml.p}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {ABK_ROWS.map((field) => (
                  <GenderInputCard
                    key={field.key}
                    label={field.label}
                    value={formData.abk[field.key]}
                    onChange={(next) =>
                      onChangeFormData((prev) => ({
                        ...prev,
                        abk: { ...prev.abk, [field.key]: next },
                      }))
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {formTab === 'rombel' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#075A66] dark:text-[#4BE3F2]">
                ROMBEL (ROMBONGAN BELAJAR KELAS 1 – 6)
              </h4>
              <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                JML ROMBEL: {currentSubtotals.rombelJml}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {ROMBEL_ROWS.map((field) => (
                <div key={field.key} className="glass-inset rounded-xl p-3">
                  <label className="block">
                    <span className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                      {field.label}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={formData.rombel[field.key]}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const parsed =
                          e.target.value === ''
                            ? 0
                            : Math.max(0, Math.floor(Number(e.target.value) || 0));
                        onChangeFormData((prev) => ({
                          ...prev,
                          rombel: { ...prev.rombel, [field.key]: parsed },
                        }));
                      }}
                      className="w-full min-h-[36px] px-2.5 py-1 text-xs font-mono font-semibold tabular-nums glass-input rounded-lg text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                    />
                  </label>
                </div>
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
          <span>{editingId ? 'Simpan Perubahan' : 'Simpan ke Daftar 1 Siswa'}</span>
        </button>
      </div>
    </form>
  );
}

interface Daftar1SiswaTableProps {
  items: Daftar1SiswaItem[];
  bulanLabel: string;
  tahunLabel: string;
  signer: PengawasSigner;
  pengawasList?: PengawasSigner[];
  selectedPengawasIdx?: number;
  onChangePengawasIdx?: (idx: number) => void;
  onBulanChange: (val: string) => void;
  onTahunChange: (val: string) => void;
  onViewRow: (item: Daftar1SiswaItem) => void;
  onEditRow: (item: Daftar1SiswaItem) => void;
  onDeleteRow: (id: string) => void;
  onLoadTemplate: () => void;
  onCopyPreviousMonth: () => void;
}

export function Daftar1SiswaTable({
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
}: Daftar1SiswaTableProps) {
  const [tableSearch, setTableSearch] = useState('');
  const [tableViewMode, setTableViewMode] = useState<SiswaTableViewMode>('lengkap');
  const [isTableExpanded, setIsTableExpanded] = useState(false);
  const tableModePill = useSlidingPill<SiswaTableViewMode>(tableViewMode, [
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
        return `${item.namaSekolah} ${item.npsn} ${item.noIzinOperasional} ${item.thPendirian} ${item.bulan ?? ''} ${item.tahun ?? ''} ${item.statusSekolah === 'N' ? 'negeri n' : 'swasta s'}`
          .toLowerCase()
          .includes(q);
      })
    );
  }, [items, bulanLabel, tahunLabel, tableSearch]);

  const grandMetrics = useMemo(
    () => computeDaftar1SiswaGrandMetrics(filteredRows),
    [filteredRows]
  );

  const totalSiswaSemua = grandMetrics[14] ?? 0;
  const totalRombelSemua = grandMetrics[74] ?? 0;

  const showKelasUsia =
    tableViewMode === 'lengkap' || tableViewMode === 'kelas-usia';
  const showAgamaMutasi =
    tableViewMode === 'lengkap' || tableViewMode === 'agama-mutasi';
  const showAbkRombel =
    tableViewMode === 'lengkap' || tableViewMode === 'abk-rombel';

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
              LAPORAN BULANAN KEADAAN SISWA — KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {periodHeading} · {filteredRows.length} sekolah · Total Siswa:{' '}
              <span className="font-semibold text-black dark:text-white">
                {totalSiswaSemua}
              </span>{' '}
              · Total Rombel:{' '}
              <span className="font-semibold text-black dark:text-white">
                {totalRombelSemua}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              aria-label="Filter Bulan Laporan Siswa"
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
              aria-label="Filter Tahun Laporan Siswa"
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
                downloadDaftar1SiswaOfficialExcel(filteredRows, exportBulan, exportTahun, signer)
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
                downloadDaftar1SiswaOfficialPdf(filteredRows, exportBulan, exportTahun, signer)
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
                { id: 'kelas-usia', label: 'Kelas & Usia' },
                { id: 'agama-mutasi', label: 'Agama & Mutasi' },
                { id: 'abk-rombel', label: 'ABK & Rombel' },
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
                    <th className="py-2 px-1 text-center w-[36px] min-w-[36px] max-w-[36px] sticky top-0 md:left-[166px] z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                      STS
                    </th>
                    <th className="py-2 px-1.5 text-center w-[66px] min-w-[66px] max-w-[66px] sticky top-0 md:left-[202px] z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
                      NPSN
                    </th>
                    <th className="py-2 px-1.5 text-center w-[64px] min-w-[64px] max-w-[64px] sticky top-0 md:left-[268px] z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                      TH BERDIRI
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      SISWA (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      TOTAL SISWA
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      LULUS/LANJUT
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      KELUAR (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      ABK (L/P)
                    </th>
                    <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                      ROMBEL
                    </th>
                    <th className="py-2 px-1.5 text-center w-[72px] min-w-[72px] sticky top-0 md:right-0 z-30 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                      AKSI
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                  {filteredRows.map((item, idx) => {
                    const sub = computeDaftar1SiswaSubtotals(item);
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
                        <td className="py-2 px-1 text-center font-semibold w-[36px] min-w-[36px] max-w-[36px] md:sticky md:left-[166px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95">
                          {item.statusSekolah}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[66px] min-w-[66px] max-w-[66px] md:sticky md:left-[202px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95">
                          {item.npsn || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[64px] min-w-[64px] max-w-[64px] md:sticky md:left-[268px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          {item.thPendirian || '—'}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.kelasJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.kelasJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                          {sub.kelasTotal}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          {item.lulusanThSebelumnya.l + item.lulusanThSebelumnya.p}/
                          {item.melanjutkan.l + item.melanjutkan.p}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.keluarJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.keluarJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.abkJml.l}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.abkJml.p}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono font-bold text-[#0A7B8A] dark:text-[#4BE3F2] tabular-nums">
                          {sub.rombelJml}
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
                      colSpan={5}
                      className="py-2 px-2.5 md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                    >
                      J U M L A H ({filteredRows.length} sekolah)
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[12]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[13]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                      {totalSiswaSemua}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      {grandMetrics[46] + grandMetrics[47]}/
                      {grandMetrics[48] + grandMetrics[49]}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[58]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[59]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                      <span className="text-sky-700 dark:text-sky-300">{grandMetrics[66]}</span>
                      <span className="text-slate-400 mx-0.5">/</span>
                      <span className="text-rose-700 dark:text-rose-300">{grandMetrics[67]}</span>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono text-[#0A7B8A] dark:text-[#4BE3F2] tabular-nums">
                      {totalRombelSemua}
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
                  {/* Header Baris 1 */}
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px]">
                    <th
                      rowSpan={4}
                      className="py-1.5 px-1 text-center w-[28px] min-w-[28px] max-w-[28px] md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      NO
                    </th>
                    <th
                      rowSpan={4}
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
                      rowSpan={4}
                      className="py-1.5 px-1 text-center w-[62px] min-w-[62px] max-w-[62px] md:sticky md:left-[204px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      NPSN
                    </th>
                    <th
                      rowSpan={4}
                      className="py-1.5 px-1 text-center w-[88px] min-w-[88px] max-w-[88px] md:sticky md:left-[266px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83] leading-tight"
                    >
                      NO IZIN OPERASIONAL
                    </th>
                    <th
                      rowSpan={2}
                      className="py-1 px-1 text-center w-[68px] min-w-[68px] max-w-[68px] md:sticky md:left-[354px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)] leading-tight"
                    >
                      TH PENDIRIAN
                    </th>
                    {showKelasUsia && (
                      <th
                        colSpan={30}
                        className="py-1.5 px-2 text-center border-l border-blue-400/30 bg-blue-500/10"
                      >
                        SISWA
                      </th>
                    )}
                    {showAgamaMutasi && (
                      <th
                        colSpan={30}
                        className="py-1.5 px-2 text-center border-l border-indigo-400/30 bg-indigo-500/10"
                      >
                        SISWA
                      </th>
                    )}
                    {showAbkRombel && (
                      <>
                        <th
                          colSpan={8}
                          className="py-1.5 px-2 text-center border-l border-amber-400/30 bg-amber-500/10"
                        >
                          SISWA
                        </th>
                        <th
                          colSpan={7}
                          rowSpan={2}
                          className="py-1.5 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 bg-[#0A7B8A]/10 dark:bg-[#143640]/75"
                        >
                          ROMBEL
                        </th>
                      </>
                    )}
                    <th
                      rowSpan={4}
                      className="py-1.5 px-1.5 text-center w-[68px] min-w-[68px] md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print"
                    >
                      AKSI
                    </th>
                  </tr>

                  {/* Header Baris 2 */}
                  <tr className="border-b border-slate-200 dark:border-[#4B6073]">
                    {showKelasUsia && (
                      <>
                        <th
                          colSpan={15}
                          className="py-1 px-2 text-center border-l border-blue-400/30"
                        >
                          KELAS DAN JENIS KELAMIN
                        </th>
                        <th
                          colSpan={15}
                          className="py-1 px-2 text-center border-l border-blue-400/30"
                        >
                          USIA
                        </th>
                      </>
                    )}
                    {showAgamaMutasi && (
                      <>
                        <th
                          colSpan={16}
                          className="py-1 px-2 text-center border-l border-indigo-400/30"
                        >
                          AGAMA
                        </th>
                        <th
                          colSpan={2}
                          rowSpan={2}
                          className="py-1 px-1.5 text-center border-l border-indigo-400/30 whitespace-nowrap"
                        >
                          LULUSAN TH SEBELUMNYA
                        </th>
                        <th
                          colSpan={2}
                          rowSpan={2}
                          className="py-1 px-1.5 text-center border-l border-indigo-400/30 whitespace-nowrap"
                        >
                          MELANJUTKAN
                        </th>
                        <th
                          colSpan={10}
                          className="py-1 px-2 text-center border-l border-rose-400/30"
                        >
                          KELUAR
                        </th>
                      </>
                    )}
                    {showAbkRombel && (
                      <th
                        colSpan={8}
                        className="py-1 px-2 text-center border-l border-amber-400/30"
                      >
                        ANAK BERKEBUTUHAN KHUSUS
                      </th>
                    )}
                  </tr>

                  {/* Header Baris 3 */}
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9px]">
                    <th
                      rowSpan={2}
                      className="py-1 px-1 text-center w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[160px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      N
                    </th>
                    <th
                      rowSpan={2}
                      className="py-1 px-1 text-center w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[182px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                    >
                      S
                    </th>
                    <th
                      rowSpan={2}
                      className="py-1 px-1 text-center w-[68px] min-w-[68px] max-w-[68px] md:sticky md:left-[354px] md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)] whitespace-nowrap"
                    >
                      (DD/MM/YYYY)
                    </th>

                    {showKelasUsia && (
                      <>
                        {['1', '2', '3', '4', '5', '6'].map((k) => (
                          <th
                            key={`hk-${k}`}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073]"
                          >
                            {k}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-blue-400/30 bg-blue-500/10"
                        >
                          JUMLAH
                        </th>
                        <th
                          rowSpan={2}
                          className="py-1 px-1.5 text-center border-l border-blue-400/30 bg-blue-500/15 leading-tight"
                        >
                          JUMLAH
                          <br />
                          TOTAL
                        </th>
                        {USIA_ROWS.map((u) => (
                          <th
                            key={`hu-${u.key}`}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {u.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-blue-400/30 bg-blue-500/10"
                        >
                          JUMLAH
                        </th>
                        <th
                          rowSpan={2}
                          className="py-1 px-1.5 text-center border-l border-blue-400/30 bg-blue-500/15 leading-tight"
                        >
                          JUMLAH
                          <br />
                          TOTAL
                        </th>
                      </>
                    )}

                    {showAgamaMutasi && (
                      <>
                        {AGAMA_SISWA_ROWS.map((a) => (
                          <th
                            key={`ha-${a.key}`}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {a.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-indigo-400/30 bg-blue-500/10"
                        >
                          JUMLAH
                        </th>
                        {KELUAR_ROWS.map((k) => (
                          <th
                            key={`hkl-${k.key}`}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {k.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-rose-400/30 bg-blue-500/10"
                        >
                          JUMLAH
                        </th>
                      </>
                    )}

                    {showAbkRombel && (
                      <>
                        {ABK_ROWS.map((a) => (
                          <th
                            key={`habk-${a.key}`}
                            colSpan={2}
                            className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
                          >
                            {a.label}
                          </th>
                        ))}
                        <th
                          colSpan={2}
                          className="py-1 px-1 text-center border-l border-amber-400/30 bg-blue-500/10"
                        >
                          JML
                        </th>
                        {['1', '2', '3', '4', '5', '6'].map((r) => (
                          <th
                            key={`hr-${r}`}
                            rowSpan={2}
                            className="py-1 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40"
                          >
                            {r}
                          </th>
                        ))}
                        <th
                          rowSpan={2}
                          className="py-1 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 bg-[#0A7B8A]/15 dark:bg-[#17414D]/80"
                        >
                          JML
                        </th>
                      </>
                    )}
                  </tr>

                  {/* Header Baris 4 (L / P) */}
                  <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9px]">
                    {showKelasUsia &&
                      Array.from({ length: 14 }).map((_, i) => (
                        <SiswaLpHeader key={`ku-lp-${i}`} />
                      ))}
                    {showAgamaMutasi &&
                      Array.from({ length: 15 }).map((_, i) => (
                        <SiswaLpHeader key={`am-lp-${i}`} />
                      ))}
                    {showAbkRombel &&
                      Array.from({ length: 4 }).map((_, i) => (
                        <SiswaLpHeader key={`abk-lp-${i}`} />
                      ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                  {filteredRows.map((item, idx) => {
                    const sub = computeDaftar1SiswaSubtotals(item);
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
                        <td className="py-1.5 px-1 text-center font-mono tabular-nums whitespace-nowrap w-[62px] min-w-[62px] max-w-[62px] md:sticky md:left-[204px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                          {item.npsn || '—'}
                        </td>
                        <td className="py-1.5 px-1 text-center font-mono text-[9.5px] leading-tight break-words w-[88px] min-w-[88px] max-w-[88px] md:sticky md:left-[266px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                          {item.noIzinOperasional || '—'}
                        </td>
                        <td className="py-1.5 px-1 text-center font-mono tabular-nums whitespace-nowrap w-[68px] min-w-[68px] max-w-[68px] md:sticky md:left-[354px] md:z-20 bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          {item.thPendirian || '—'}
                        </td>

                        {showKelasUsia && (
                          <>
                            {KELAS_ROWS.map((k) =>
                              renderPair(
                                item.kelasJenisKelamin[k.key].l,
                                item.kelasJenisKelamin[k.key].p,
                                `${item.id}-${k.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.kelasJml.l,
                              sub.kelasJml.p,
                              `${item.id}-kelas-jml`
                            )}
                            <td className="py-2 px-2 text-center font-mono text-[11px] font-bold tabular-nums border-l border-blue-300/40 dark:border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-300">
                              {sub.kelasTotal}
                            </td>
                            {USIA_ROWS.map((u) =>
                              renderPair(
                                item.usia[u.key].l,
                                item.usia[u.key].p,
                                `${item.id}-${u.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.usiaJml.l,
                              sub.usiaJml.p,
                              `${item.id}-usia-jml`
                            )}
                            <td className="py-2 px-2 text-center font-mono text-[11px] font-bold tabular-nums border-l border-blue-300/40 dark:border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-300">
                              {sub.usiaTotal}
                            </td>
                          </>
                        )}

                        {showAgamaMutasi && (
                          <>
                            {AGAMA_SISWA_ROWS.map((a) =>
                              renderPair(
                                item.agama[a.key].l,
                                item.agama[a.key].p,
                                `${item.id}-agm-${a.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.agamaJml.l,
                              sub.agamaJml.p,
                              `${item.id}-agm-jml`
                            )}
                            {renderPair(
                              item.lulusanThSebelumnya.l,
                              item.lulusanThSebelumnya.p,
                              `${item.id}-lulus`
                            )}
                            {renderPair(
                              item.melanjutkan.l,
                              item.melanjutkan.p,
                              `${item.id}-lanjut`
                            )}
                            {KELUAR_ROWS.map((k) =>
                              renderPair(
                                item.keluar[k.key].l,
                                item.keluar[k.key].p,
                                `${item.id}-klr-${k.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.keluarJml.l,
                              sub.keluarJml.p,
                              `${item.id}-klr-jml`
                            )}
                          </>
                        )}

                        {showAbkRombel && (
                          <>
                            {ABK_ROWS.map((a) =>
                              renderPair(
                                item.abk[a.key].l,
                                item.abk[a.key].p,
                                `${item.id}-abk-${a.key}`
                              )
                            )}
                            {renderSubtotalPair(
                              sub.abkJml.l,
                              sub.abkJml.p,
                              `${item.id}-abk-jml`
                            )}
                            {ROMBEL_ROWS.map((r) => (
                              <td
                                key={`${item.id}-${r.key}`}
                                className="py-2 px-1.5 text-center font-mono text-[11px] tabular-nums border-l border-slate-200 dark:border-[#4B6073] text-black dark:text-white"
                              >
                                {item.rombel[r.key]}
                              </td>
                            ))}
                            <td className="py-2 px-2 text-center font-mono text-[11px] font-bold tabular-nums border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 bg-[#0A7B8A]/10 dark:bg-[#143640]/75 text-[#075A66] dark:text-[#8AF4FF]">
                              {sub.rombelJml}
                            </td>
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
                      colSpan={7}
                      className="py-2 px-3 text-center tracking-widest md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                    >
                      J U M L A H
                    </td>
                    {showKelasUsia &&
                      grandMetrics.slice(0, 30).map((val, idx) => {
                        const isTotalCol = idx === 14 || idx === 29;
                        const isL = idx < 14 ? idx % 2 === 0 : idx > 14 && (idx - 15) % 2 === 0;
                        return (
                          <td
                            key={`gts-ku-${idx}`}
                            className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                              isTotalCol
                                ? 'border-blue-300/60 dark:border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-300'
                                : isL
                                  ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                                  : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    {showAgamaMutasi &&
                      grandMetrics.slice(30, 60).map((val, idx) => {
                        const isL = idx % 2 === 0;
                        return (
                          <td
                            key={`gts-am-${idx}`}
                            className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                              isL
                                ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                                : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    {showAbkRombel &&
                      grandMetrics.slice(60, 75).map((val, idx) => {
                        const isAbkPair = idx < 8;
                        const isL = isAbkPair && idx % 2 === 0;
                        return (
                          <td
                            key={`gts-ar-${idx}`}
                            className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                              isAbkPair
                                ? isL
                                  ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                                  : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                                : 'border-[#0A7B8A]/35 text-[#075A66] dark:text-[#4BE3F2]'
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    <td className="md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print" />
                  </tr>
                </tfoot>
              </table>
            </TopScrollArea>
          )}

          {/* Penandatangan Resmi Format Daftar 1 Siswa */}
          <div className="px-3 sm:px-6 py-4 sm:py-5 border-t border-slate-200 dark:border-[#4B6073] flex flex-col sm:flex-row sm:items-start justify-between gap-6 text-xs text-slate-700 dark:text-slate-300">
            <div className="space-y-2">
              <p className="italic">
                Format Daftar 1 Keadaan Siswa — Korwil Bidang Pendidikan Kecamatan Selaawi
              </p>
              {pengawasList && pengawasList.length > 1 && onChangePengawasIdx && (
                <div className="flex items-center gap-2 no-print">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Pilih Pengawas Penandatangan:
                  </span>
                  <select
                    aria-label="Pilih Pengawas Penandatangan Siswa"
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
            Belum ada data Daftar 1 Siswa untuk {bulanLabel === 'SEMUA' ? 'Semua Bulan' : bulanLabel}{' '}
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
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 glass-btn-secondary text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-semibold rounded-xl"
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

function SiswaLpHeader() {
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
