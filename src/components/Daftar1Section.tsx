import { Fragment, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  ListChecks,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  AsnNonAsnCount,
  Daftar1Category,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SchoolStatus,
  Daftar1SiswaItem,
  GenderCount,
  PengawasSigner,
  ProfilSekolahItem,
  SchoolItem,
} from '../types/finance';
import {
  computeDaftar1GrandMetrics,
  computeDaftar1RowSubtotals,
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  DAFTAR1_SCHOOL_PRESETS,
  flattenDaftar1Metrics,
  getDefaultBulanTahun,
} from '../utils/daftar1Template';
import { getTodayIso } from '../utils/formatters';
import { Daftar1DetailModal, type Daftar1DetailTarget } from './Daftar1DetailModal';
import { Daftar1GuruForm, Daftar1GuruTable } from './Daftar1GuruPanel';
import {
  Daftar1SiswaForm,
  Daftar1SiswaTable,
  SISWA_BULAN_OPTIONS,
} from './Daftar1SiswaPanel';
import { TopScrollArea } from './TopScrollArea';

interface Daftar1SectionProps {
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  onSaveDaftar1: (payload: Omit<Daftar1Item, 'id'>, editId?: string) => void;
  onDeleteDaftar1: (id: string) => void;
  onSaveDaftar1Siswa: (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => void;
  onDeleteDaftar1Siswa: (id: string) => void;
  onSaveDaftar1Guru: (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => void;
  onDeleteDaftar1Guru: (id: string) => void;
  onImportSchoolsToDaftar1: (category: Daftar1Category) => void;
  onLoadDaftar1Template: (category: Daftar1Category) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  activeCategory?: Daftar1Category;
  onCategoryChange?: (category: Daftar1Category) => void;
}

type FormSectionTab = 'status' | 'agama' | 'jenis-ptk' | 'pendidikan';
type TableViewMode = 'lengkap' | 'ringkas' | 'status-agama' | 'jenis-ptk' | 'pendidikan';

const STATUS_ASN_ROWS: {
  key: keyof Daftar1Item['statusAsn'];
  label: string;
}[] = [
  { key: 'paruhWaktu', label: 'Paruh Waktu' },
  { key: 'gol1', label: 'GOL I' },
  { key: 'gol2', label: 'GOL II' },
  { key: 'gol3', label: 'GOL III' },
  { key: 'gol4', label: 'GOL IV' },
];

const STATUS_NON_ASN_ROWS: {
  key: keyof Daftar1Item['statusNonAsn'];
  label: string;
}[] = [
  { key: 'tkk', label: 'TKK' },
  { key: 'pty', label: 'PTY' },
  { key: 'pttHonorer', label: 'PTT/HONORER' },
];

const AGAMA_ROWS: {
  key: keyof Daftar1Item['agama'];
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

const JENIS_PTK_ROWS: {
  key: keyof Daftar1Item['jenisPtk'];
  label: string;
}[] = [
  { key: 'tenagaAdministrasi', label: 'TENAGA ADMINISTRASI' },
  { key: 'penjaga', label: 'PENJAGA' },
  { key: 'pustakawan', label: 'PUSTAKAWAN' },
  { key: 'operator', label: 'OPERATOR *' },
];

const PENDIDIKAN_ROWS: {
  key: keyof Daftar1Item['pendidikan'];
  label: string;
}[] = [
  { key: 'sd', label: 'SD SEDERAJAT' },
  { key: 'smp', label: 'SMP SEDERAJAT' },
  { key: 'sma', label: 'SMA SEDERAJAT' },
  { key: 'd2', label: 'D II' },
  { key: 'd3', label: 'D III' },
  { key: 'd4s1', label: 'D IV/S1' },
  { key: 's2', label: 'S2' },
  { key: 's3', label: 'S3' },
];

function downloadDaftar1OfficialExcel(
  items: Daftar1Item[],
  bulanLabel: string,
  tahunLabel: string,
  category: 'guru' | 'tendik',
  signer: PengawasSigner
): void {
  const row0 = new Array<string | number>(97).fill('');
  row0[0] =
    category === 'guru'
      ? 'LAPORAN BULANAN KEADAAN GURU / TENAGA PENDIDIK'
      : 'LAPORAN BULANAN KEADAAN TENDIK';

  const row1 = new Array<string | number>(97).fill('');
  row1[0] = 'KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI';

  const row2 = new Array<string | number>(97).fill('');
  row2[0] = `BULAN ${bulanLabel.toUpperCase()} TAHUN ${tahunLabel}`;

  const row3 = new Array<string | number>(97).fill('');

  const groupHeading = 'TENAGA KEPENDIDIKAN';

  const h0 = new Array<string | number>(97).fill('');
  h0[0] = 'NO';
  h0[1] = 'NAMA SEKOLAH';
  h0[2] = 'STATUS';
  h0[4] = 'NPSN';
  h0[5] = groupHeading;
  h0[41] = groupHeading;

  const h1 = new Array<string | number>(97).fill('');
  h1[5] = 'STATUS';
  h1[25] = 'AGAMA';
  h1[41] = 'JENIS PTK';
  h1[57] = 'JUMLAH';
  h1[61] = 'PENDIDIKAN TERAKHIR';
  h1[93] = 'JUMLAH';

  const h2 = new Array<string | number>(97).fill('');
  h2[2] = 'N';
  h2[3] = 'S';
  h2[5] = 'ASN';
  h2[17] = 'NON ASN';
  h2[41] = 'TENAGA ADMINISTRASI';
  h2[45] = 'PENJAGA';
  h2[49] = 'PUSTAKAWAN';
  h2[53] = 'OPERATOR *';
  h2[61] = 'SD SEDERAJAT';
  h2[65] = 'SMP SEDERAJAT';
  h2[69] = 'SMA SEDERAJAT';
  h2[73] = 'D II';
  h2[77] = 'D III';
  h2[81] = 'D IV/S1';
  h2[85] = 'S2';
  h2[89] = 'S3';

  const h3 = new Array<string | number>(97).fill('');
  h3[5] = 'Paruh Waktu';
  h3[7] = 'GOL I';
  h3[9] = 'GOL II';
  h3[11] = 'GOL III';
  h3[13] = 'GOL IV';
  h3[15] = 'JML';
  h3[17] = 'TKK';
  h3[19] = 'PTY';
  h3[21] = 'PTT/HONORER';
  h3[23] = 'JML';
  h3[25] = 'ISLAM';
  h3[27] = 'KRISTEN';
  h3[29] = 'KATOLIK';
  h3[31] = 'HINDU';
  h3[33] = 'BUDHA';
  h3[35] = 'KONGHUCU';
  h3[37] = 'LAINNYA';
  h3[39] = 'JUMLAH';
  for (let c = 41; c <= 96; c += 4) {
    h3[c] = 'ASN';
    h3[c + 2] = 'NON ASN';
  }

  const h4 = new Array<string | number>(97).fill('');
  for (let c = 5; c < 97; c += 2) {
    h4[c] = 'L';
    h4[c + 1] = 'P';
  }

  const dataRows: (string | number)[][] = items.map((item, idx) => [
    idx + 1,
    item.namaSekolah,
    item.statusSekolah === 'N' ? 'v' : '-',
    item.statusSekolah === 'S' ? 'v' : '-',
    item.npsn,
    ...flattenDaftar1Metrics(item),
  ]);

  const grandTotals = computeDaftar1GrandMetrics(items);
  const sumRow: (string | number)[] = ['J U M L A H', '', '', '', '', ...grandTotals];

  const emptySep = new Array<string | number>(97).fill('');

  const noteRow = new Array<string | number>(97).fill('');
  noteRow[0] = '* Operator yang tidak merangkap dengan guru';
  noteRow[87] = `Selaawi, ${bulanLabel} ${tahunLabel}`;

  const sigRow1 = new Array<string | number>(97).fill('');
  sigRow1[87] = 'Kelompok Kerja Pengawas Sekolah';

  const sigRow2 = new Array<string | number>(97).fill('');
  sigRow2[87] = 'Kecamatan Selaawi';

  const sigRow3 = new Array<string | number>(97).fill('');
  const sigRow4 = new Array<string | number>(97).fill('');

  const sigRow5 = new Array<string | number>(97).fill('');
  sigRow5[87] = signer.nama;

  const sigRow6 = new Array<string | number>(97).fill('');
  sigRow6[87] = signer.nip;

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
    noteRow,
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
    { s: { r: 4, c: 0 }, e: { r: 8, c: 0 } },
    { s: { r: 4, c: 1 }, e: { r: 8, c: 1 } },
    { s: { r: 4, c: 2 }, e: { r: 5, c: 3 } },
    { s: { r: 6, c: 2 }, e: { r: 8, c: 2 } },
    { s: { r: 6, c: 3 }, e: { r: 8, c: 3 } },
    { s: { r: 4, c: 4 }, e: { r: 8, c: 4 } },
    { s: { r: 4, c: 5 }, e: { r: 4, c: 40 } },
    { s: { r: 4, c: 41 }, e: { r: 4, c: 96 } },
    { s: { r: 5, c: 5 }, e: { r: 5, c: 24 } },
    { s: { r: 5, c: 25 }, e: { r: 6, c: 40 } },
    { s: { r: 5, c: 41 }, e: { r: 5, c: 56 } },
    { s: { r: 5, c: 57 }, e: { r: 6, c: 60 } },
    { s: { r: 5, c: 61 }, e: { r: 5, c: 92 } },
    { s: { r: 5, c: 93 }, e: { r: 6, c: 96 } },
    { s: { r: 6, c: 5 }, e: { r: 6, c: 16 } },
    { s: { r: 6, c: 17 }, e: { r: 6, c: 24 } },
  ];

  for (let c = 5; c < 41; c += 2) {
    merges.push({ s: { r: 7, c }, e: { r: 7, c: c + 1 } });
  }
  for (let c = 41; c < 97; c += 4) {
    if (c !== 57 && c !== 93) {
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
    ...new Array(92).fill({ wch: 4.5 }),
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    ws,
    category === 'guru' ? 'DAFTAR 1 GURU' : 'DAFTAR 1 TENDIK'
  );
  XLSX.writeFile(wb, `format-daftar-1-${category}-selaawi-${getTodayIso()}.xlsx`);
}

function downloadDaftar1OfficialPdf(
  items: Daftar1Item[],
  bulanLabel: string,
  tahunLabel: string,
  category: 'guru' | 'tendik',
  signer: PengawasSigner
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const grandTotals = computeDaftar1GrandMetrics(items);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    category === 'guru'
      ? 'LAPORAN BULANAN KEADAAN GURU / TENAGA PENDIDIK — DAFTAR 1'
      : 'LAPORAN BULANAN KEADAAN TENDIK — DAFTAR 1',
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
    margin: { left: 10, right: 10 },
    head: [
      [
        'No',
        'Nama Sekolah',
        'Sts',
        'NPSN',
        'PW\nL/P',
        'Gol I\nL/P',
        'Gol II\nL/P',
        'Gol III\nL/P',
        'Gol IV\nL/P',
        'Jml ASN\nL/P',
        'TKK\nL/P',
        'PTY\nL/P',
        'PTT/Hon\nL/P',
        'Jml Non\nL/P',
        'Islam\nL/P',
        'Agama Lain\nL/P',
        'Jml Agm\nL/P',
      ],
    ],
    body:
      items.length > 0
        ? items.map((item, idx) => {
            const sub = computeDaftar1RowSubtotals(item);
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
              `${item.statusAsn.gol1.l}/${item.statusAsn.gol1.p}`,
              `${item.statusAsn.gol2.l}/${item.statusAsn.gol2.p}`,
              `${item.statusAsn.gol3.l}/${item.statusAsn.gol3.p}`,
              `${item.statusAsn.gol4.l}/${item.statusAsn.gol4.p}`,
              `${sub.asnJml.l}/${sub.asnJml.p}`,
              `${item.statusNonAsn.tkk.l}/${item.statusNonAsn.tkk.p}`,
              `${item.statusNonAsn.pty.l}/${item.statusNonAsn.pty.p}`,
              `${item.statusNonAsn.pttHonorer.l}/${item.statusNonAsn.pttHonorer.p}`,
              `${sub.nonAsnJml.l}/${sub.nonAsnJml.p}`,
              `${item.agama.islam.l}/${item.agama.islam.p}`,
              `${agmLainL}/${agmLainP}`,
              `${sub.agamaJml.l}/${sub.agamaJml.p}`,
            ];
          })
        : [
            [
              '-',
              'Belum ada data sekolah pada Daftar 1',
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
              `${grandTotals[0]}/${grandTotals[1]}`,
              `${grandTotals[2]}/${grandTotals[3]}`,
              `${grandTotals[4]}/${grandTotals[5]}`,
              `${grandTotals[6]}/${grandTotals[7]}`,
              `${grandTotals[8]}/${grandTotals[9]}`,
              `${grandTotals[10]}/${grandTotals[11]}`,
              `${grandTotals[12]}/${grandTotals[13]}`,
              `${grandTotals[14]}/${grandTotals[15]}`,
              `${grandTotals[16]}/${grandTotals[17]}`,
              `${grandTotals[18]}/${grandTotals[19]}`,
              `${grandTotals[20]}/${grandTotals[21]}`,
              `${grandTotals[22] + grandTotals[24] + grandTotals[26] + grandTotals[28] + grandTotals[30] + grandTotals[32]}/${grandTotals[23] + grandTotals[25] + grandTotals[27] + grandTotals[29] + grandTotals[31] + grandTotals[33]}`,
              `${grandTotals[34]}/${grandTotals[35]}`,
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.5,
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

  doc.addPage('a4', 'landscape');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    category === 'guru'
      ? 'DAFTAR 1 — JENIS PTK & PENDIDIKAN TERAKHIR GURU / TENAGA PENDIDIK'
      : 'DAFTAR 1 — JENIS PTK & PENDIDIKAN TERAKHIR TENDIK',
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
    margin: { left: 10, right: 10 },
    head: [
      [
        'No',
        'Nama Sekolah',
        'Adm\nASN/Non',
        'Penjaga\nASN/Non',
        'Pustaka\nASN/Non',
        'Operator*\nASN/Non',
        'Jml PTK\nASN/Non',
        'SD\nA/N',
        'SMP\nA/N',
        'SMA\nA/N',
        'D II\nA/N',
        'D III\nA/N',
        'D4/S1\nA/N',
        'S2\nA/N',
        'S3\nA/N',
        'Jml Pdd\nASN/Non',
      ],
    ],
    body:
      items.length > 0
        ? items.map((item, idx) => {
            const sub = computeDaftar1RowSubtotals(item);
            const fmtPair = (c: AsnNonAsnCount) =>
              `${c.asn.l + c.asn.p}/${c.nonAsn.l + c.nonAsn.p}`;
            return [
              String(idx + 1),
              item.namaSekolah,
              fmtPair(item.jenisPtk.tenagaAdministrasi),
              fmtPair(item.jenisPtk.penjaga),
              fmtPair(item.jenisPtk.pustakawan),
              fmtPair(item.jenisPtk.operator),
              fmtPair(sub.jenisPtkJml),
              fmtPair(item.pendidikan.sd),
              fmtPair(item.pendidikan.smp),
              fmtPair(item.pendidikan.sma),
              fmtPair(item.pendidikan.d2),
              fmtPair(item.pendidikan.d3),
              fmtPair(item.pendidikan.d4s1),
              fmtPair(item.pendidikan.s2),
              fmtPair(item.pendidikan.s3),
              fmtPair(sub.pendidikanJml),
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
              `${grandTotals[36] + grandTotals[37]}/${grandTotals[38] + grandTotals[39]}`,
              `${grandTotals[40] + grandTotals[41]}/${grandTotals[42] + grandTotals[43]}`,
              `${grandTotals[44] + grandTotals[45]}/${grandTotals[46] + grandTotals[47]}`,
              `${grandTotals[48] + grandTotals[49]}/${grandTotals[50] + grandTotals[51]}`,
              `${grandTotals[52] + grandTotals[53]}/${grandTotals[54] + grandTotals[55]}`,
              `${grandTotals[56] + grandTotals[57]}/${grandTotals[58] + grandTotals[59]}`,
              `${grandTotals[60] + grandTotals[61]}/${grandTotals[62] + grandTotals[63]}`,
              `${grandTotals[64] + grandTotals[65]}/${grandTotals[66] + grandTotals[67]}`,
              `${grandTotals[68] + grandTotals[69]}/${grandTotals[70] + grandTotals[71]}`,
              `${grandTotals[72] + grandTotals[73]}/${grandTotals[74] + grandTotals[75]}`,
              `${grandTotals[76] + grandTotals[77]}/${grandTotals[78] + grandTotals[79]}`,
              `${grandTotals[80] + grandTotals[81]}/${grandTotals[82] + grandTotals[83]}`,
              `${grandTotals[84] + grandTotals[85]}/${grandTotals[86] + grandTotals[87]}`,
              `${grandTotals[88] + grandTotals[89]}/${grandTotals[90] + grandTotals[91]}`,
            ],
          ]
        : undefined,
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.5,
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

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;
  doc.setFontSize(8);
  doc.text('* Operator yang tidak merangkap dengan guru', 14, Math.min(finalY, 175));
  const sigY = Math.min(finalY, 170);
  doc.text(`Selaawi, ${bulanLabel} ${tahunLabel}`, 215, sigY);
  doc.text('Kelompok Kerja Pengawas Sekolah', 215, sigY + 4.5);
  doc.text('Kecamatan Selaawi', 215, sigY + 9);
  doc.setFont('helvetica', 'bold');
  doc.text(signer.nama, 215, sigY + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(signer.nip, 215, sigY + 27.5);

  doc.save(`format-daftar-1-${category}-selaawi-${getTodayIso()}.pdf`);
}

interface GenderInputRowProps {
  label: string;
  value: GenderCount;
  onChange: (next: GenderCount) => void;
}

function GenderInputRow({ label, value, onChange }: GenderInputRowProps) {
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
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-slate-900/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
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
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-slate-900/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
      </div>
    </div>
  );
}

interface AsnNonAsnInputRowProps {
  label: string;
  value: AsnNonAsnCount;
  onChange: (next: AsnNonAsnCount) => void;
}

function AsnNonAsnInputRow({ label, value, onChange }: AsnNonAsnInputRowProps) {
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
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-slate-900/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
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
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-slate-900/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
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
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-slate-900/70 border border-sky-200 dark:border-sky-500/30 rounded-md text-sky-800 dark:text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500/35"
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
            className="w-full min-h-[32px] px-2 py-1 text-xs font-mono font-bold tabular-nums bg-white/90 dark:bg-slate-900/70 border border-rose-200 dark:border-rose-500/30 rounded-md text-rose-800 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500/35"
          />
        </label>
      </div>
    </div>
  );
}

export function Daftar1Section({
  schools,
  profilSekolahList = [],
  daftar1List,
  daftar1SiswaList,
  daftar1GuruList,
  onSaveDaftar1,
  onDeleteDaftar1,
  onSaveDaftar1Siswa,
  onDeleteDaftar1Siswa,
  onSaveDaftar1Guru,
  onDeleteDaftar1Guru,
  onImportSchoolsToDaftar1,
  onLoadDaftar1Template,
  onNotify,
  activeCategory,
  onCategoryChange,
}: Daftar1SectionProps) {
  const now = new Date();
  const [internalCategory, setInternalCategory] = useState<Daftar1Category>('siswa');
  const category = activeCategory ?? internalCategory;
  const [bulanLabel, setBulanLabel] = useState(
    SISWA_BULAN_OPTIONS[now.getMonth()] ?? 'Januari'
  );
  const [tahunLabel, setTahunLabel] = useState(String(now.getFullYear()));
  const [selectedPengawasIdx, setSelectedPengawasIdx] = useState(0);
  const [detailTarget, setDetailTarget] = useState<Daftar1DetailTarget | null>(null);

  const pengawasList = useMemo<PengawasSigner[]>(() => {
    const map = new Map<string, PengawasSigner>();
    for (const item of profilSekolahList) {
      const nama = item.namaPengawas.trim();
      if (!nama) continue;
      const key = nama.toLowerCase();
      const rawNip = item.nipPengawas.trim();
      const formattedNip = rawNip
        ? rawNip.toUpperCase().startsWith('NIP')
          ? rawNip
          : `NIP. ${rawNip}`
        : 'NIP. -';
      const existing = map.get(key);
      if (!existing || (existing.nip === 'NIP. -' && formattedNip !== 'NIP. -')) {
        map.set(key, { nama, nip: formattedNip });
      }
    }
    return Array.from(map.values());
  }, [profilSekolahList]);

  const safePengawasIdx =
    pengawasList.length > 0 ? Math.min(selectedPengawasIdx, pengawasList.length - 1) : 0;

  const activeSigner: PengawasSigner =
    pengawasList[safePengawasIdx] ?? {
      nama: '(Belum ada Pengawas di Profil Sekolah)',
      nip: 'NIP. -',
    };

  // State form Siswa
  const [editingSiswaId, setEditingSiswaId] = useState<string | null>(null);
  const [siswaFormData, setSiswaFormData] = useState<Omit<Daftar1SiswaItem, 'id'>>(() =>
    createEmptyDaftar1SiswaPayload()
  );

  // State form Guru / Tenaga Pendidik (113 kolom)
  const [editingGuruId, setEditingGuruId] = useState<string | null>(null);
  const [guruFormData, setGuruFormData] = useState<Omit<Daftar1GuruItem, 'id'>>(() =>
    createEmptyDaftar1GuruPayload()
  );

  // State form Non Guru / Tendik (97 kolom)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTab, setFormTab] = useState<FormSectionTab>('status');
  const [formData, setFormData] = useState<Omit<Daftar1Item, 'id'>>(() =>
    createEmptyDaftar1Payload()
  );

  const [tableSearch, setTableSearch] = useState('');
  const [tableViewMode, setTableViewMode] = useState<TableViewMode>('lengkap');

  const schoolOptions = useMemo(() => {
    const map = new Map<
      string,
      { namaSekolah: string; statusSekolah: Daftar1SchoolStatus; npsn: string }
    >();
    for (const p of DAFTAR1_SCHOOL_PRESETS) {
      map.set(p.namaSekolah.toLowerCase(), p);
    }
    for (const s of schools) {
      const key = s.nama.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, { namaSekolah: s.nama.trim(), statusSekolah: 'N', npsn: '' });
      }
    }
    return Array.from(map.values());
  }, [schools]);

  const currentSubtotals = useMemo(() => computeDaftar1RowSubtotals(formData), [formData]);

  const resetForm = () => {
    setEditingId(null);
    setFormData(createEmptyDaftar1Payload());
  };

  const resetSiswaForm = () => {
    setEditingSiswaId(null);
    setSiswaFormData(createEmptyDaftar1SiswaPayload());
  };

  const resetGuruForm = () => {
    setEditingGuruId(null);
    setGuruFormData(createEmptyDaftar1GuruPayload());
  };

  const handleCategorySwitch = (nextCategory: Daftar1Category) => {
    setInternalCategory(nextCategory);
    onCategoryChange?.(nextCategory);
    setEditingId(null);
    setFormData(createEmptyDaftar1Payload());
    setEditingSiswaId(null);
    setSiswaFormData(createEmptyDaftar1SiswaPayload());
    setEditingGuruId(null);
    setGuruFormData(createEmptyDaftar1GuruPayload());
    setTableSearch('');
  };

  const handleSelectSchoolPreset = (selectedName: string) => {
    if (!selectedName) {
      setFormData((prev) => ({ ...prev, namaSekolah: '', npsn: '' }));
      return;
    }
    const found = schoolOptions.find(
      (opt) => opt.namaSekolah.toLowerCase() === selectedName.toLowerCase()
    );
    if (found) {
      setFormData((prev) => ({
        ...prev,
        namaSekolah: found.namaSekolah,
        statusSekolah: found.statusSekolah,
        npsn: found.npsn || prev.npsn,
      }));
    } else {
      setFormData((prev) => ({ ...prev, namaSekolah: selectedName }));
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedName = formData.namaSekolah.trim();
    if (!cleanedName) {
      onNotify('Nama sekolah pada Format Daftar 1 wajib diisi.', 'error');
      return;
    }
    const defaultPeriode = getDefaultBulanTahun();
    onSaveDaftar1(
      {
        ...formData,
        namaSekolah: cleanedName,
        npsn: formData.npsn.trim(),
        bulan: formData.bulan?.trim() || defaultPeriode.bulan,
        tahun: formData.tahun?.trim() || defaultPeriode.tahun,
      },
      editingId ?? undefined
    );
    resetForm();
  };

  const handleEditRow = (item: Daftar1Item) => {
    setEditingId(item.id);
    const { id: _ignored, ...rest } = item;
    setFormData(rest);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditSiswaRow = (item: Daftar1SiswaItem) => {
    setEditingSiswaId(item.id);
    const { id: _ignored, ...rest } = item;
    setSiswaFormData(rest);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditGuruRow = (item: Daftar1GuruItem) => {
    setEditingGuruId(item.id);
    const { id: _ignored, ...rest } = item;
    setGuruFormData(rest);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredRows = useMemo(() => {
    const q = tableSearch.toLowerCase().trim();
    if (!q) return daftar1List;
    return daftar1List.filter((item) =>
      `${item.namaSekolah} ${item.npsn} ${item.bulan ?? ''} ${item.tahun ?? ''} ${item.statusSekolah === 'N' ? 'negeri n' : 'swasta s'}`
        .toLowerCase()
        .includes(q)
    );
  }, [daftar1List, tableSearch]);

  const grandMetrics = useMemo(
    () => computeDaftar1GrandMetrics(filteredRows),
    [filteredRows]
  );

  const totalTendikSemua =
    grandMetrics[10] + grandMetrics[11] + grandMetrics[18] + grandMetrics[19];

  const renderMetricPairCells = (a: number, b: number, keyPrefix: string) => (
    <>
      <td
        key={`${keyPrefix}-l`}
        className="py-2 px-1.5 text-center font-mono text-[11px] tabular-nums border-l border-sky-200/70 dark:border-sky-500/20 bg-sky-50/60 dark:bg-sky-950/25 text-sky-800 dark:text-sky-200"
      >
        {a}
      </td>
      <td
        key={`${keyPrefix}-p`}
        className="py-2 px-1.5 text-center font-mono text-[11px] tabular-nums border-l border-rose-200/70 dark:border-rose-500/20 bg-rose-50/60 dark:bg-rose-950/25 text-rose-800 dark:text-rose-200"
      >
        {b}
      </td>
    </>
  );

  const renderSubtotalPairCells = (a: number, b: number, keyPrefix: string) => (
    <>
      <td
        key={`${keyPrefix}-l`}
        className="py-2 px-1.5 text-center font-mono text-[11px] font-bold tabular-nums border-l border-sky-300/70 dark:border-sky-500/35 bg-sky-100/80 dark:bg-sky-900/40 text-sky-900 dark:text-sky-200"
      >
        {a}
      </td>
      <td
        key={`${keyPrefix}-p`}
        className="py-2 px-1.5 text-center font-mono text-[11px] font-bold tabular-nums border-l border-rose-300/70 dark:border-rose-500/35 bg-rose-100/80 dark:bg-rose-900/40 text-rose-900 dark:text-rose-200"
      >
        {b}
      </td>
    </>
  );

  const showStatusAgamaCols =
    tableViewMode === 'lengkap' || tableViewMode === 'status-agama';
  const showJenisPtkCols =
    tableViewMode === 'lengkap' || tableViewMode === 'jenis-ptk';
  const showPendidikanCols =
    tableViewMode === 'lengkap' || tableViewMode === 'pendidikan';

  const headerTitle =
    category === 'siswa'
      ? editingSiswaId
        ? `Edit Data Daftar 1 Siswa — ${siswaFormData.namaSekolah}`
        : 'Formulir Format Daftar 1 — Siswa'
      : category === 'guru'
        ? editingGuruId
          ? `Edit Data Daftar 1 Guru — ${guruFormData.namaSekolah}`
          : 'Formulir Format Daftar 1 — Guru / Tenaga Pendidik'
        : editingId
          ? `Edit Data Daftar 1 Tendik — ${formData.namaSekolah}`
          : 'Formulir Format Daftar 1 — Non Guru / Tenaga Kependidikan';

  const headerSubtitle =
    category === 'siswa'
      ? 'Laporan Bulanan Keadaan Siswa · Korwil Bidang Pendidikan Kecamatan Selaawi'
      : category === 'guru'
        ? 'Laporan Bulanan Keadaan Guru / Tenaga Pendidik · Korwil Bidang Pendidikan Kecamatan Selaawi'
        : 'Laporan Bulanan Keadaan Non Guru / Tenaga Kependidikan · Korwil Bidang Pendidikan Kecamatan Selaawi';

  return (
    <div className="space-y-6">
      {/* Formulir Pilihan Isian Format Daftar 1 */}
      <section aria-label="Formulir Format Daftar 1" className="glass-panel rounded-2xl p-6 no-print">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-4 pb-4 border-b border-white/50 dark:border-white/10">
          <div>
            <h3 className="font-display font-bold text-base text-black dark:text-white">
              {headerTitle}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {headerSubtitle}
            </p>
          </div>

          {/* 3 Tombol Kategori Format Daftar 1 */}
          <div
            role="tablist"
            aria-label="Kategori Format Daftar 1"
            className="flex flex-wrap items-center gap-1.5 p-1 glass-inset rounded-xl self-start xl:self-center"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === 'siswa'}
              onClick={() => handleCategorySwitch('siswa')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                category === 'siswa'
                  ? 'glass-tab-active text-[#1B4332] dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Siswa ({daftar1SiswaList.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={category === 'guru'}
              onClick={() => handleCategorySwitch('guru')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                category === 'guru'
                  ? 'glass-tab-active text-[#1B4332] dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Guru / Tenaga Pendidik ({daftar1GuruList.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={category === 'tendik'}
              onClick={() => handleCategorySwitch('tendik')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
                category === 'tendik'
                  ? 'glass-tab-active text-[#1B4332] dark:text-emerald-300'
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Non Guru / Tenaga Kependidikan ({daftar1List.length})</span>
            </button>
          </div>
        </div>

        {/* Tombol Cepat Muat 29 Sekolah / Impor Data Sekolah sesuai kategori aktif */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {category === 'siswa'
              ? 'Format Daftar 1 Siswa (82 kolom: Identitas, Kelas & JK, Usia, Agama, Lulusan, Keluar, ABK, Rombel)'
              : category === 'guru'
                ? 'Format Daftar 1 Guru / Tenaga Pendidik (113 kolom: Status ASN/Non ASN, Agama, Jenis PTK, Pendidikan, Sertifikasi)'
                : 'Format Daftar 1 Non Guru / Tenaga Kependidikan (97 kolom: Status ASN/Non ASN, Agama, Jenis PTK, Pendidikan)'}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onLoadDaftar1Template(category)}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 glass-btn-secondary text-blue-700 dark:text-blue-300 text-xs font-semibold rounded-xl whitespace-nowrap"
            >
              <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Muat 29 Sekolah Format Daftar 1</span>
            </button>
            {schools.length > 0 && (
              <button
                type="button"
                onClick={() => onImportSchoolsToDaftar1(category)}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 glass-btn-secondary text-emerald-700 dark:text-emerald-300 text-xs font-semibold rounded-xl whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Isi dari Data Sekolah ({schools.length})</span>
              </button>
            )}
          </div>
        </div>

        {category === 'siswa' ? (
          <Daftar1SiswaForm
            schools={schools}
            editingId={editingSiswaId}
            formData={siswaFormData}
            onChangeFormData={setSiswaFormData}
            onResetForm={resetSiswaForm}
            onSave={onSaveDaftar1Siswa}
            onNotify={onNotify}
          />
        ) : category === 'guru' ? (
          <Daftar1GuruForm
            schools={schools}
            editingId={editingGuruId}
            formData={guruFormData}
            onChangeFormData={setGuruFormData}
            onResetForm={resetGuruForm}
            onSave={onSaveDaftar1Guru}
            onNotify={onNotify}
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Baris Identitas Sekolah */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3">
                <label
                  htmlFor="d1-preset-select"
                  className="block text-xs font-semibold text-black dark:text-white mb-1"
                >
                  Pilihan Sekolah (Format Daftar 1)
                </label>
                <select
                  id="d1-preset-select"
                  value={
                    schoolOptions.some(
                      (opt) => opt.namaSekolah.toLowerCase() === formData.namaSekolah.toLowerCase()
                    )
                      ? schoolOptions.find(
                          (opt) =>
                            opt.namaSekolah.toLowerCase() === formData.namaSekolah.toLowerCase()
                        )?.namaSekolah ?? ''
                      : ''
                  }
                  onChange={(e) => handleSelectSchoolPreset(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  <option value="">-- Pilih dari 29 Sekolah --</option>
                  {schoolOptions.map((opt) => (
                    <option key={opt.namaSekolah} value={opt.namaSekolah}>
                      {opt.namaSekolah} ({opt.statusSekolah})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="d1-sekolah"
                  className="block text-xs font-semibold text-black dark:text-white mb-1"
                >
                  NAMA SEKOLAH
                </label>
                <input
                  id="d1-sekolah"
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Contoh: SDN 1 SELAAWI"
                  value={formData.namaSekolah}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, namaSekolah: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="lg:col-span-2">
                <span className="block text-xs font-semibold text-black dark:text-white mb-1">
                  STATUS (N / S)
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 glass-inset rounded-xl min-h-[40px]">
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, statusSekolah: 'N' }))}
                    className={`rounded-lg text-xs font-semibold transition-all ${
                      formData.statusSekolah === 'N'
                        ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    N
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, statusSekolah: 'S' }))}
                    className={`rounded-lg text-xs font-semibold transition-all ${
                      formData.statusSekolah === 'S'
                        ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    S
                  </button>
                </div>
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="d1-npsn"
                  className="block text-xs font-semibold text-black dark:text-white mb-1"
                >
                  NPSN
                </label>
                <input
                  id="d1-npsn"
                  type="text"
                  maxLength={20}
                  placeholder="20226702"
                  value={formData.npsn}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, npsn: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="lg:col-span-1">
                <label
                  htmlFor="d1-bulan"
                  className="block text-xs font-semibold text-black dark:text-white mb-1"
                >
                  BULAN DATA
                </label>
                <select
                  id="d1-bulan"
                  value={formData.bulan || getDefaultBulanTahun().bulan}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, bulan: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-2 py-2 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {SISWA_BULAN_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-1">
                <label
                  htmlFor="d1-tahun"
                  className="block text-xs font-semibold text-black dark:text-white mb-1"
                >
                  TAHUN
                </label>
                <input
                  id="d1-tahun"
                  type="number"
                  min={2020}
                  max={2100}
                  value={formData.tahun || getDefaultBulanTahun().tahun}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, tahun: e.target.value }))
                  }
                  className="w-full min-h-[40px] px-2 py-2 text-xs font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            {/* Pilihan Kategori Isian Guru / Tendik (4 Bagian Format Daftar 1) */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Bagian Isian Daftar 1"
                  className="inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
                >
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
                        label: `3. Jenis PTK (${currentSubtotals.jenisPtkJml.asn.l + currentSubtotals.jenisPtkJml.asn.p + currentSubtotals.jenisPtkJml.nonAsn.l + currentSubtotals.jenisPtkJml.nonAsn.p})`,
                      },
                      {
                        id: 'pendidikan',
                        label: `4. Pendidikan Terakhir (${currentSubtotals.pendidikanJml.asn.l + currentSubtotals.pendidikanJml.asn.p + currentSubtotals.pendidikanJml.nonAsn.l + currentSubtotals.pendidikanJml.nonAsn.p})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={formTab === tab.id}
                      onClick={() => setFormTab(tab.id)}
                      className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                        formTab === tab.id
                          ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  Total Tendik Sekolah Ini:{' '}
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    {currentSubtotals.totalTendik}
                  </span>
                </div>
              </div>

              {formTab === 'status' && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                        STATUS — ASN
                      </h4>
                      <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                        JML ASN: L {currentSubtotals.asnJml.l} · P {currentSubtotals.asnJml.p}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {STATUS_ASN_ROWS.map((field) => (
                        <GenderInputRow
                          key={field.key}
                          label={field.label}
                          value={formData.statusAsn[field.key]}
                          onChange={(next) =>
                            setFormData((prev) => ({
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
                      <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        STATUS — NON ASN
                      </h4>
                      <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                        JML NON ASN: L {currentSubtotals.nonAsnJml.l} · P{' '}
                        {currentSubtotals.nonAsnJml.p}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {STATUS_NON_ASN_ROWS.map((field) => (
                        <GenderInputRow
                          key={field.key}
                          label={field.label}
                          value={formData.statusNonAsn[field.key]}
                          onChange={(next) =>
                            setFormData((prev) => ({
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
                    <h4 className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      TENAGA KEPENDIDIKAN — AGAMA
                    </h4>
                    <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                      JUMLAH AGAMA: L {currentSubtotals.agamaJml.l} · P{' '}
                      {currentSubtotals.agamaJml.p}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {AGAMA_ROWS.map((field) => (
                      <GenderInputRow
                        key={field.key}
                        label={field.label}
                        value={formData.agama[field.key]}
                        onChange={(next) =>
                          setFormData((prev) => ({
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
                    <h4 className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      TENAGA KEPENDIDIKAN — JENIS PTK
                    </h4>
                    <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                      JUMLAH: ASN (L {currentSubtotals.jenisPtkJml.asn.l} / P{' '}
                      {currentSubtotals.jenisPtkJml.asn.p}) · NON ASN (L{' '}
                      {currentSubtotals.jenisPtkJml.nonAsn.l} / P{' '}
                      {currentSubtotals.jenisPtkJml.nonAsn.p})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {JENIS_PTK_ROWS.map((field) => (
                      <AsnNonAsnInputRow
                        key={field.key}
                        label={field.label}
                        value={formData.jenisPtk[field.key]}
                        onChange={(next) =>
                          setFormData((prev) => ({
                            ...prev,
                            jenisPtk: { ...prev.jenisPtk, [field.key]: next },
                          }))
                        }
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                    * Operator yang tidak merangkap dengan guru
                  </p>
                </div>
              )}

              {formTab === 'pendidikan' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      TENAGA KEPENDIDIKAN — PENDIDIKAN TERAKHIR
                    </h4>
                    <span className="text-xs font-mono font-semibold text-black dark:text-white tabular-nums">
                      JUMLAH: ASN (L {currentSubtotals.pendidikanJml.asn.l} / P{' '}
                      {currentSubtotals.pendidikanJml.asn.p}) · NON ASN (L{' '}
                      {currentSubtotals.pendidikanJml.nonAsn.l} / P{' '}
                      {currentSubtotals.pendidikanJml.nonAsn.p})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {PENDIDIKAN_ROWS.map((field) => (
                      <AsnNonAsnInputRow
                        key={field.key}
                        label={field.label}
                        value={formData.pendidikan[field.key]}
                        onChange={(next) =>
                          setFormData((prev) => ({
                            ...prev,
                            pendidikan: { ...prev.pendidikan, [field.key]: next },
                          }))
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-white/50 dark:border-white/10">
              <button
                type="button"
                onClick={resetForm}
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
                className="min-h-[40px] px-5 py-2 glass-btn-primary text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-1.5"
              >
                {editingId ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {editingId ? 'Simpan Perubahan' : 'Simpan ke Daftar 1 Tendik'}
                </span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Tabel Rekap Resmi Format Daftar 1 */}
      {category === 'siswa' ? (
        <Daftar1SiswaTable
          items={daftar1SiswaList}
          bulanLabel={bulanLabel}
          tahunLabel={tahunLabel}
          signer={activeSigner}
          pengawasList={pengawasList}
          selectedPengawasIdx={safePengawasIdx}
          onChangePengawasIdx={setSelectedPengawasIdx}
          onBulanChange={setBulanLabel}
          onTahunChange={setTahunLabel}
          onViewRow={(item) => setDetailTarget({ type: 'siswa', item })}
          onEditRow={handleEditSiswaRow}
          onDeleteRow={onDeleteDaftar1Siswa}
          onLoadTemplate={() => onLoadDaftar1Template('siswa')}
        />
      ) : category === 'guru' ? (
        <Daftar1GuruTable
          items={daftar1GuruList}
          bulanLabel={bulanLabel}
          tahunLabel={tahunLabel}
          signer={activeSigner}
          pengawasList={pengawasList}
          selectedPengawasIdx={safePengawasIdx}
          onChangePengawasIdx={setSelectedPengawasIdx}
          onBulanChange={setBulanLabel}
          onTahunChange={setTahunLabel}
          onViewRow={(item) => setDetailTarget({ type: 'guru', item })}
          onEditRow={handleEditGuruRow}
          onDeleteRow={onDeleteDaftar1Guru}
          onLoadTemplate={() => onLoadDaftar1Template('guru')}
        />
      ) : (
        <section className="glass-panel rounded-2xl overflow-hidden print-surface">
          <div className="px-6 py-4 border-b border-white/60 dark:border-white/10 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base text-black dark:text-white uppercase">
                  LAPORAN BULANAN KEADAAN TENDIK — KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                  BULAN {bulanLabel.toUpperCase()} TAHUN {tahunLabel} · {filteredRows.length}{' '}
                  sekolah · Total Tendik:{' '}
                  <span className="font-semibold text-black dark:text-white">
                    {totalTendikSemua}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <select
                  aria-label="Pilih Bulan Laporan"
                  value={bulanLabel}
                  onChange={(e) => setBulanLabel(e.target.value)}
                  className="min-h-[36px] px-2.5 py-1 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {SISWA_BULAN_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Tahun Laporan"
                  min={2020}
                  max={2100}
                  value={tahunLabel}
                  onChange={(e) => setTahunLabel(e.target.value)}
                  className="min-h-[36px] w-20 px-2.5 py-1 text-xs font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  type="button"
                  onClick={() =>
                    downloadDaftar1OfficialExcel(
                      filteredRows,
                      bulanLabel,
                      tahunLabel,
                      'tendik',
                      activeSigner
                    )
                  }
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl"
                >
                  <FileSpreadsheet
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadDaftar1OfficialPdf(
                      filteredRows,
                      bulanLabel,
                      tahunLabel,
                      'tendik',
                      activeSigner
                    )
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
                    className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <span>Cetak</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 no-print">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl self-start">
                {(
                  [
                    { id: 'lengkap', label: 'Format Lengkap' },
                    { id: 'ringkas', label: 'Ringkas' },
                    { id: 'status-agama', label: 'Status & Agama' },
                    { id: 'jenis-ptk', label: 'Jenis PTK' },
                    { id: 'pendidikan', label: 'Pendidikan' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setTableViewMode(mode.id)}
                    className={`min-h-[30px] px-2.5 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                      tableViewMode === mode.id
                        ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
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
                  className="w-full min-h-[36px] pl-8 pr-3 py-1 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>
          </div>

          {filteredRows.length > 0 ? (
            <>
              {tableViewMode === 'ringkas' ? (
                <TopScrollArea>
                  <table className="w-full text-left border-collapse min-w-[760px]">
                    <thead>
                      <tr className="bg-white/40 dark:bg-white/[0.04] border-b border-white/60 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <th className="py-3 px-3 text-center w-12">NO</th>
                        <th className="py-3 px-3">NAMA SEKOLAH</th>
                        <th className="py-3 px-2 text-center">STATUS</th>
                        <th className="py-3 px-3 text-center">NPSN</th>
                        <th className="py-3 px-2 text-center">ASN (L/P)</th>
                        <th className="py-3 px-2 text-center">NON ASN (L/P)</th>
                        <th className="py-3 px-2 text-center">AGAMA (L/P)</th>
                        <th className="py-3 px-2 text-center">PTK (ASN/Non)</th>
                        <th className="py-3 px-2 text-center">PDD (ASN/Non)</th>
                        <th className="py-3 px-3 text-center">TOTAL</th>
                        <th className="py-3 px-3 text-center no-print">AKSI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/50 dark:divide-white/10 text-xs">
                      {filteredRows.map((item, idx) => {
                        const sub = computeDaftar1RowSubtotals(item);
                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                          >
                            <td className="py-2.5 px-3 text-center tabular-nums text-slate-600 dark:text-slate-300">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-black dark:text-white">
                              <div>{item.namaSekolah}</div>
                              {(item.bulan || item.tahun) && (
                                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                                  {[item.bulan, item.tahun].filter(Boolean).join(' ')}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center font-semibold">
                              {item.statusSekolah}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {item.npsn || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                              <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.asnJml.l}</span>
                              <span className="text-slate-400 mx-0.5">/</span>
                              <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.asnJml.p}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                              <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.nonAsnJml.l}</span>
                              <span className="text-slate-400 mx-0.5">/</span>
                              <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.nonAsnJml.p}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                              <span className="text-sky-700 dark:text-sky-300 font-semibold">{sub.agamaJml.l}</span>
                              <span className="text-slate-400 mx-0.5">/</span>
                              <span className="text-rose-700 dark:text-rose-300 font-semibold">{sub.agamaJml.p}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                              {sub.jenisPtkJml.asn.l + sub.jenisPtkJml.asn.p}/
                              {sub.jenisPtkJml.nonAsn.l + sub.jenisPtkJml.nonAsn.p}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                              {sub.pendidikanJml.asn.l + sub.pendidikanJml.asn.p}/
                              {sub.pendidikanJml.nonAsn.l + sub.pendidikanJml.nonAsn.p}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                              {sub.totalTendik}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setDetailTarget({ type: 'tendik', item })}
                                  aria-label={`Lihat detail ${item.namaSekolah}`}
                                  title="Lihat Detail"
                                  className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 rounded-lg transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditRow(item)}
                                  aria-label={`Edit ${item.namaSekolah}`}
                                  title="Edit"
                                  className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteDaftar1(item.id)}
                                  aria-label={`Hapus ${item.namaSekolah}`}
                                  title="Hapus"
                                  className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-white/45 dark:bg-white/[0.05] border-t border-white/60 dark:border-white/10 text-xs font-bold text-black dark:text-white">
                        <td colSpan={4} className="py-3 px-4">
                          J U M L A H ({filteredRows.length} sekolah)
                        </td>
                        <td className="py-3 px-2 text-center font-mono tabular-nums">
                          <span className="text-sky-700 dark:text-sky-300">{grandMetrics[10]}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300">{grandMetrics[11]}</span>
                        </td>
                        <td className="py-3 px-2 text-center font-mono tabular-nums">
                          <span className="text-sky-700 dark:text-sky-300">{grandMetrics[18]}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300">{grandMetrics[19]}</span>
                        </td>
                        <td className="py-3 px-2 text-center font-mono tabular-nums">
                          <span className="text-sky-700 dark:text-sky-300">{grandMetrics[34]}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300">{grandMetrics[35]}</span>
                        </td>
                        <td className="py-3 px-2 text-center font-mono tabular-nums">
                          {grandMetrics[52] + grandMetrics[53]}/
                          {grandMetrics[54] + grandMetrics[55]}
                        </td>
                        <td className="py-3 px-2 text-center font-mono tabular-nums">
                          {grandMetrics[88] + grandMetrics[89]}/
                          {grandMetrics[90] + grandMetrics[91]}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-blue-700 dark:text-blue-400 tabular-nums">
                          {totalTendikSemua}
                        </td>
                        <td className="no-print" />
                      </tr>
                    </tfoot>
                  </table>
                </TopScrollArea>
              ) : (
                <TopScrollArea>
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-white/45 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 font-semibold">
                      <tr className="border-b border-white/60 dark:border-white/15">
                        <th
                          rowSpan={5}
                          className="py-2 px-2 text-center w-9 sticky left-0 z-20 bg-slate-100/95 dark:bg-slate-900/95 border-r border-white/60 dark:border-white/15"
                        >
                          NO
                        </th>
                        <th
                          rowSpan={5}
                          className="py-2 px-3 min-w-[165px] sticky left-9 z-20 bg-slate-100/95 dark:bg-slate-900/95 border-r border-white/60 dark:border-white/15"
                        >
                          NAMA SEKOLAH
                        </th>
                        <th
                          colSpan={2}
                          rowSpan={2}
                          className="py-1.5 px-2 text-center border-l border-white/50 dark:border-white/10"
                        >
                          STATUS
                        </th>
                        <th
                          rowSpan={5}
                          className="py-2 px-2.5 text-center border-l border-white/50 dark:border-white/10"
                        >
                          NPSN
                        </th>
                        {showStatusAgamaCols && (
                          <th
                            colSpan={36}
                            className="py-1.5 px-2 text-center border-l border-blue-400/30 bg-blue-500/10"
                          >
                            TENAGA KEPENDIDIKAN
                          </th>
                        )}
                        {showJenisPtkCols && (
                          <th
                            colSpan={20}
                            className="py-1.5 px-2 text-center border-l border-emerald-400/30 bg-emerald-500/10"
                          >
                            TENAGA KEPENDIDIKAN
                          </th>
                        )}
                        {showPendidikanCols && (
                          <th
                            colSpan={36}
                            className="py-1.5 px-2 text-center border-l border-indigo-400/30 bg-indigo-500/10"
                          >
                            TENAGA KEPENDIDIKAN
                          </th>
                        )}
                        <th
                          rowSpan={5}
                          className="py-2 px-2.5 text-center sticky right-0 z-20 bg-slate-100/95 dark:bg-slate-900/95 border-l border-white/60 dark:border-white/15 no-print"
                        >
                          AKSI
                        </th>
                      </tr>

                      <tr className="border-b border-white/60 dark:border-white/15">
                        {showStatusAgamaCols && (
                          <>
                            <th
                              colSpan={20}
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
                        {showJenisPtkCols && (
                          <>
                            <th
                              colSpan={16}
                              className="py-1 px-2 text-center border-l border-emerald-400/30"
                            >
                              JENIS PTK
                            </th>
                            <th
                              colSpan={4}
                              rowSpan={2}
                              className="py-1 px-2 text-center border-l border-emerald-400/30 bg-blue-500/10"
                            >
                              JUMLAH
                            </th>
                          </>
                        )}
                        {showPendidikanCols && (
                          <>
                            <th
                              colSpan={32}
                              className="py-1 px-2 text-center border-l border-indigo-400/30"
                            >
                              PENDIDIKAN TERAKHIR
                            </th>
                            <th
                              colSpan={4}
                              rowSpan={2}
                              className="py-1 px-2 text-center border-l border-indigo-400/30 bg-blue-500/10"
                            >
                              JUMLAH
                            </th>
                          </>
                        )}
                      </tr>

                      <tr className="border-b border-white/60 dark:border-white/15">
                        <th
                          rowSpan={3}
                          className="py-1 px-1.5 text-center border-l border-white/50 dark:border-white/10"
                        >
                          N
                        </th>
                        <th
                          rowSpan={3}
                          className="py-1 px-1.5 text-center border-l border-white/50 dark:border-white/10"
                        >
                          S
                        </th>
                        {showStatusAgamaCols && (
                          <>
                            <th
                              colSpan={12}
                              className="py-1 px-1.5 text-center border-l border-blue-400/30"
                            >
                              ASN
                            </th>
                            <th
                              colSpan={8}
                              className="py-1 px-1.5 text-center border-l border-blue-400/30"
                            >
                              NON ASN
                            </th>
                          </>
                        )}
                        {showJenisPtkCols &&
                          JENIS_PTK_ROWS.map((row) => (
                            <th
                              key={row.key}
                              colSpan={4}
                              className="py-1 px-1.5 text-center border-l border-emerald-400/30 whitespace-nowrap"
                            >
                              {row.label}
                            </th>
                          ))}
                        {showPendidikanCols &&
                          PENDIDIKAN_ROWS.map((row) => (
                            <th
                              key={row.key}
                              colSpan={4}
                              className="py-1 px-1.5 text-center border-l border-indigo-400/30 whitespace-nowrap"
                            >
                              {row.label}
                            </th>
                          ))}
                      </tr>

                      <tr className="border-b border-white/60 dark:border-white/15 text-[10px]">
                        {showStatusAgamaCols && (
                          <>
                            {STATUS_ASN_ROWS.map((f) => (
                              <th
                                key={f.key}
                                colSpan={2}
                                className="py-1 px-1 text-center border-l border-white/40 dark:border-white/10 whitespace-nowrap"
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
                            {STATUS_NON_ASN_ROWS.map((f) => (
                              <th
                                key={f.key}
                                colSpan={2}
                                className="py-1 px-1 text-center border-l border-white/40 dark:border-white/10 whitespace-nowrap"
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
                            {AGAMA_ROWS.map((f) => (
                              <th
                                key={f.key}
                                colSpan={2}
                                className="py-1 px-1 text-center border-l border-white/40 dark:border-white/10 whitespace-nowrap"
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
                        {showJenisPtkCols &&
                          [...JENIS_PTK_ROWS, { key: 'jml', label: 'JML' }].map((f) => (
                            <FragmentPairHeader key={`ptk-${f.key}`} />
                          ))}
                        {showPendidikanCols &&
                          [...PENDIDIKAN_ROWS, { key: 'jml', label: 'JML' }].map((f) => (
                            <FragmentPairHeader key={`pdd-${f.key}`} />
                          ))}
                      </tr>

                      <tr className="border-b border-white/60 dark:border-white/15 text-[10px]">
                        {showStatusAgamaCols &&
                          Array.from({ length: 18 }).map((_, i) => (
                            <GenderLpHeaders key={`sa-lp-${i}`} />
                          ))}
                        {showJenisPtkCols &&
                          Array.from({ length: 10 }).map((_, i) => (
                            <GenderLpHeaders key={`ptk-lp-${i}`} />
                          ))}
                        {showPendidikanCols &&
                          Array.from({ length: 18 }).map((_, i) => (
                            <GenderLpHeaders key={`pdd-lp-${i}`} />
                          ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-white/50 dark:divide-white/10">
                      {filteredRows.map((item, idx) => {
                        const sub = computeDaftar1RowSubtotals(item);
                        return (
                          <tr
                            key={item.id}
                            className="hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                          >
                            <td className="py-2 px-2 text-center tabular-nums sticky left-0 z-10 bg-white/85 dark:bg-slate-900/90 border-r border-white/60 dark:border-white/15">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3 font-medium text-black dark:text-white sticky left-9 z-10 bg-white/85 dark:bg-slate-900/90 border-r border-white/60 dark:border-white/15 whitespace-nowrap">
                              <span>{item.namaSekolah}</span>
                              {(item.bulan || item.tahun) && (
                                <span className="ml-1.5 text-[10px] font-normal text-slate-500 dark:text-slate-400">
                                  ({[item.bulan, item.tahun].filter(Boolean).join(' ')})
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1.5 text-center font-mono border-l border-white/40 dark:border-white/10">
                              {item.statusSekolah === 'N' ? 'v' : '-'}
                            </td>
                            <td className="py-2 px-1.5 text-center font-mono border-l border-white/40 dark:border-white/10">
                              {item.statusSekolah === 'S' ? 'v' : '-'}
                            </td>
                            <td className="py-2 px-2 text-center font-mono tabular-nums border-l border-white/40 dark:border-white/10">
                              {item.npsn || '—'}
                            </td>

                            {showStatusAgamaCols && (
                              <>
                                {STATUS_ASN_ROWS.map((f) =>
                                  renderMetricPairCells(
                                    item.statusAsn[f.key].l,
                                    item.statusAsn[f.key].p,
                                    `${item.id}-${f.key}`
                                  )
                                )}
                                {renderSubtotalPairCells(
                                  sub.asnJml.l,
                                  sub.asnJml.p,
                                  `${item.id}-asnjml`
                                )}
                                {STATUS_NON_ASN_ROWS.map((f) =>
                                  renderMetricPairCells(
                                    item.statusNonAsn[f.key].l,
                                    item.statusNonAsn[f.key].p,
                                    `${item.id}-${f.key}`
                                  )
                                )}
                                {renderSubtotalPairCells(
                                  sub.nonAsnJml.l,
                                  sub.nonAsnJml.p,
                                  `${item.id}-nonasnjml`
                                )}
                                {AGAMA_ROWS.map((f) =>
                                  renderMetricPairCells(
                                    item.agama[f.key].l,
                                    item.agama[f.key].p,
                                    `${item.id}-${f.key}`
                                  )
                                )}
                                {renderSubtotalPairCells(
                                  sub.agamaJml.l,
                                  sub.agamaJml.p,
                                  `${item.id}-agmjml`
                                )}
                              </>
                            )}

                            {showJenisPtkCols && (
                              <>
                                {JENIS_PTK_ROWS.map((f) => (
                                  <Fragment key={`${item.id}-ptk-${f.key}`}>
                                    {renderMetricPairCells(
                                      item.jenisPtk[f.key].asn.l,
                                      item.jenisPtk[f.key].asn.p,
                                      `${item.id}-${f.key}-asn`
                                    )}
                                    {renderMetricPairCells(
                                      item.jenisPtk[f.key].nonAsn.l,
                                      item.jenisPtk[f.key].nonAsn.p,
                                      `${item.id}-${f.key}-non`
                                    )}
                                  </Fragment>
                                ))}
                                {renderSubtotalPairCells(
                                  sub.jenisPtkJml.asn.l,
                                  sub.jenisPtkJml.asn.p,
                                  `${item.id}-ptk-jml-asn`
                                )}
                                {renderSubtotalPairCells(
                                  sub.jenisPtkJml.nonAsn.l,
                                  sub.jenisPtkJml.nonAsn.p,
                                  `${item.id}-ptk-jml-non`
                                )}
                              </>
                            )}

                            {showPendidikanCols && (
                              <>
                                {PENDIDIKAN_ROWS.map((f) => (
                                  <Fragment key={`${item.id}-pdd-${f.key}`}>
                                    {renderMetricPairCells(
                                      item.pendidikan[f.key].asn.l,
                                      item.pendidikan[f.key].asn.p,
                                      `${item.id}-${f.key}-asn`
                                    )}
                                    {renderMetricPairCells(
                                      item.pendidikan[f.key].nonAsn.l,
                                      item.pendidikan[f.key].nonAsn.p,
                                      `${item.id}-${f.key}-non`
                                    )}
                                  </Fragment>
                                ))}
                                {renderSubtotalPairCells(
                                  sub.pendidikanJml.asn.l,
                                  sub.pendidikanJml.asn.p,
                                  `${item.id}-pdd-jml-asn`
                                )}
                                {renderSubtotalPairCells(
                                  sub.pendidikanJml.nonAsn.l,
                                  sub.pendidikanJml.nonAsn.p,
                                  `${item.id}-pdd-jml-non`
                                )}
                              </>
                            )}

                            <td className="py-1.5 px-2 text-center whitespace-nowrap sticky right-0 z-10 bg-white/85 dark:bg-slate-900/90 border-l border-white/60 dark:border-white/15 no-print">
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailTarget({ type: 'tendik', item })}
                                  aria-label={`Lihat detail ${item.namaSekolah}`}
                                  title="Lihat Detail"
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 rounded-lg transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditRow(item)}
                                  aria-label={`Edit ${item.namaSekolah}`}
                                  title="Edit"
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteDaftar1(item.id)}
                                  aria-label={`Hapus ${item.namaSekolah}`}
                                  title="Hapus"
                                  className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>

                    <tfoot>
                      <tr className="bg-white/60 dark:bg-white/[0.06] border-t-2 border-white/70 dark:border-white/15 font-bold text-black dark:text-white">
                        <td
                          colSpan={5}
                          className="py-2.5 px-4 text-center tracking-widest sticky left-0 z-10 bg-slate-100/95 dark:bg-slate-900/95 border-r border-white/60 dark:border-white/15"
                        >
                          J U M L A H
                        </td>
                        {showStatusAgamaCols &&
                          grandMetrics.slice(0, 36).map((val, idx) => (
                            <td
                              key={`gt-sa-${idx}`}
                              className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                                idx % 2 === 0
                                  ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                                  : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                              }`}
                            >
                              {val}
                            </td>
                          ))}
                        {showJenisPtkCols &&
                          grandMetrics.slice(36, 56).map((val, idx) => (
                            <td
                              key={`gt-ptk-${idx}`}
                              className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                                idx % 2 === 0
                                  ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                                  : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                              }`}
                            >
                              {val}
                            </td>
                          ))}
                        {showPendidikanCols &&
                          grandMetrics.slice(56, 92).map((val, idx) => (
                            <td
                              key={`gt-pdd-${idx}`}
                              className={`py-2.5 px-1.5 text-center font-mono tabular-nums border-l ${
                                idx % 2 === 0
                                  ? 'border-sky-200/70 dark:border-sky-500/20 bg-sky-50/80 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200'
                                  : 'border-rose-200/70 dark:border-rose-500/20 bg-rose-50/80 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                              }`}
                            >
                              {val}
                            </td>
                          ))}
                        <td className="sticky right-0 z-10 bg-slate-100/95 dark:bg-slate-900/95 border-l border-white/60 dark:border-white/15 no-print" />
                      </tr>
                    </tfoot>
                  </table>
                </TopScrollArea>
              )}

              {/* Footer Keterangan & Penandatangan Resmi Format Daftar 1 */}
              <div className="px-6 py-5 border-t border-white/50 dark:border-white/10 flex flex-col sm:flex-row sm:items-start justify-between gap-6 text-xs text-slate-700 dark:text-slate-300">
                <div className="space-y-2">
                  <p className="italic">* Operator yang tidak merangkap dengan guru</p>
                  {pengawasList.length > 1 && (
                    <div className="flex items-center gap-2 no-print">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Pilih Pengawas Penandatangan:
                      </span>
                      <select
                        aria-label="Pilih Pengawas Penandatangan Tendik"
                        value={safePengawasIdx}
                        onChange={(e) => setSelectedPengawasIdx(Number(e.target.value))}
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
                    Selaawi, {bulanLabel} {tahunLabel}
                  </p>
                  <p className="font-medium text-black dark:text-white">
                    Kelompok Kerja Pengawas Sekolah
                  </p>
                  <p>Kecamatan Selaawi</p>
                  <div className="mt-10">
                    <p className="font-bold text-black dark:text-white underline">
                      {activeSigner.nama}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums">
                      {activeSigner.nip}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="py-16 px-6 text-center">
              <div className="w-11 h-11 rounded-xl glass-inset text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3.5">
                <ListChecks className="w-5 h-5" aria-hidden="true" />
              </div>
              <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
                Belum ada data pada Daftar 1 Non Guru / Tenaga Kependidikan
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-md mx-auto">
                Klik tombol &ldquo;Muat 29 Sekolah Format Daftar 1&rdquo; untuk langsung mengisi daftar sekolah Kecamatan Selaawi beserta NPSN sesuai format resmi.
              </p>
              <button
                type="button"
                onClick={() => onLoadDaftar1Template(category)}
                className="mt-4 inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 glass-btn-primary text-white text-xs sm:text-sm font-semibold rounded-xl no-print"
              >
                <ListChecks className="w-4 h-4" aria-hidden="true" />
                <span>Muat 29 Sekolah Format Daftar 1</span>
              </button>
            </div>
          )}
        </section>
      )}

      <Daftar1DetailModal
        detail={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEdit={(target) => {
          if (target.type === 'siswa') {
            handleEditSiswaRow(target.item);
          } else if (target.type === 'guru') {
            handleEditGuruRow(target.item);
          } else {
            handleEditRow(target.item);
          }
        }}
      />
    </div>
  );
}

function FragmentPairHeader() {
  return (
    <>
      <th
        colSpan={2}
        className="py-1 px-1 text-center border-l border-white/40 dark:border-white/10 whitespace-nowrap"
      >
        ASN
      </th>
      <th
        colSpan={2}
        className="py-1 px-1 text-center border-l border-white/40 dark:border-white/10 whitespace-nowrap"
      >
        NON ASN
      </th>
    </>
  );
}

function GenderLpHeaders() {
  return (
    <>
      <th className="py-1 px-1.5 text-center border-l border-sky-300/70 dark:border-sky-500/30 bg-sky-100/80 dark:bg-sky-900/40 text-sky-800 dark:text-sky-200 font-bold">
        L
      </th>
      <th className="py-1 px-1.5 text-center border-l border-rose-300/70 dark:border-rose-500/30 bg-rose-100/80 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200 font-bold">
        P
      </th>
    </>
  );
}
