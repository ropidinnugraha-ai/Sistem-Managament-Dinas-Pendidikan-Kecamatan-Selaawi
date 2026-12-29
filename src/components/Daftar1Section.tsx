import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  ListChecks,
  Maximize2,
  Minimize2,
  Pencil,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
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
  PengawasSigner,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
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
  getDaftar1YearOptions,
  getDefaultBulanTahun,
  getPreviousBulanTahun,
  matchesDaftar1Period,
  sortDaftar1ItemsBySchool,
} from '../utils/daftar1Template';
import { getTodayIso } from '../utils/formatters';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';
import { Daftar1DetailModal, type Daftar1DetailTarget } from './Daftar1DetailModal';
import { Daftar1EditModal } from './Daftar1EditModal';
import {
  Daftar1GuruForm,
  Daftar1GuruTable,
  downloadDaftar1GuruOfficialExcel,
  downloadDaftar1GuruOfficialPdf,
} from './Daftar1GuruPanel';
import {
  Daftar1SiswaForm,
  Daftar1SiswaTable,
  downloadDaftar1SiswaOfficialExcel,
  downloadDaftar1SiswaOfficialPdf,
  SISWA_BULAN_OPTIONS,
} from './Daftar1SiswaPanel';
import { SchoolDaftar1SummaryPanel } from './SchoolDaftar1SummaryPanel';
import { Daftar1OfficialExportButton } from './Daftar1OfficialExportButton';
import { Daftar1TemplateUploadButton } from './Daftar1TemplateUploadButton';
import type { StoredDaftar1Template } from '../utils/daftar1TemplateStorage';
import {
  AGAMA_ROWS,
  Daftar1TendikForm,
  JENIS_PTK_ROWS,
  PENDIDIKAN_ROWS,
  STATUS_ASN_ROWS,
  STATUS_NON_ASN_ROWS,
} from './Daftar1TendikForm';
import { normalizeSchoolKey, toDaftar1Status } from '../utils/schoolMasterSync';
import { TopScrollArea } from './TopScrollArea';

interface Daftar1SectionProps {
  isAdmin?: boolean;
  assignedSchool?: string | null;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  profilGuruList?: ProfilGuruItem[];
  profilTendikList?: ProfilTendikItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  onSaveDaftar1: (payload: Omit<Daftar1Item, 'id'>, editId?: string) => void;
  onDeleteDaftar1: (id: string) => void;
  onSaveDaftar1Siswa: (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => void;
  onDeleteDaftar1Siswa: (id: string) => void;
  onSaveDaftar1Guru: (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => void;
  onDeleteDaftar1Guru: (id: string) => void;
  onImportSchoolsToDaftar1: (
    category: Daftar1Category,
    targetBulan?: string,
    targetTahun?: string
  ) => void;
  onLoadDaftar1Template: (
    category: Daftar1Category,
    targetBulan?: string,
    targetTahun?: string
  ) => void;
  onCopyDaftar1PreviousMonth: (
    category: Daftar1Category,
    targetBulan: string,
    targetTahun: string
  ) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
  activeCategory?: Daftar1Category;
  onCategoryChange?: (category: Daftar1Category) => void;
}

type TableViewMode = 'lengkap' | 'ringkas' | 'status-agama' | 'jenis-ptk' | 'pendidikan';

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

export function Daftar1Section({
  isAdmin = false,
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  profilGuruList = [],
  profilTendikList = [],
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
  onCopyDaftar1PreviousMonth,
  onNotify,
  activeCategory,
  onCategoryChange,
}: Daftar1SectionProps) {
  const now = new Date();
  const [internalCategory, setInternalCategory] = useState<Daftar1Category>('siswa');
  const category = activeCategory ?? internalCategory;
  const categorySlideClass = useDirectionalSlide(
    category,
    ['siswa', 'guru', 'tendik'] as const,
    'subtab'
  );
  const [bulanLabel, setBulanLabel] = useState(
    SISWA_BULAN_OPTIONS[now.getMonth()] ?? 'Januari'
  );
  const [tahunLabel, setTahunLabel] = useState(String(now.getFullYear()));
  const [selectedPengawasIdx, setSelectedPengawasIdx] = useState(0);
  const [detailTarget, setDetailTarget] = useState<Daftar1DetailTarget | null>(null);
  const [editTarget, setEditTarget] = useState<Daftar1DetailTarget | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<StoredDaftar1Template | null>(null);

  const defaultPeriod = getDefaultBulanTahun();
  const activeTargetBulan = bulanLabel === 'SEMUA' ? defaultPeriod.bulan : bulanLabel;
  const activeTargetTahun = tahunLabel === 'SEMUA' ? defaultPeriod.tahun : tahunLabel;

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

  // State form input baru Siswa (edit ditangani lewat popup modal)
  const [siswaFormData, setSiswaFormData] = useState<Omit<Daftar1SiswaItem, 'id'>>(() =>
    createEmptyDaftar1SiswaPayload()
  );

  // State form input baru Guru / Tenaga Pendidik (113 kolom)
  const [guruFormData, setGuruFormData] = useState<Omit<Daftar1GuruItem, 'id'>>(() =>
    createEmptyDaftar1GuruPayload()
  );

  // State form input baru Non Guru / Tendik (97 kolom)
  const [formData, setFormData] = useState<Omit<Daftar1Item, 'id'>>(() =>
    createEmptyDaftar1Payload()
  );

  const [tableSearch, setTableSearch] = useState('');
  const [tableViewMode, setTableViewMode] = useState<TableViewMode>('lengkap');
  const [isTendikTableExpanded, setIsTendikTableExpanded] = useState(false);

  const categoryPill = useSlidingPill<Daftar1Category>(category, [
    daftar1SiswaList.length,
    daftar1GuruList.length,
    daftar1List.length,
  ]);
  const tendikTableModePill = useSlidingPill<TableViewMode>(
    category === 'tendik' ? tableViewMode : null,
    [category, isTendikTableExpanded]
  );

  useEffect(() => {
    if (!isTendikTableExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTendikTableExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTendikTableExpanded]);

  const handlePeriodBulanChange = (nextBulan: string) => {
    setBulanLabel(nextBulan);
    if (nextBulan !== 'SEMUA') {
      setSiswaFormData((prev) => ({ ...prev, bulan: nextBulan }));
      setGuruFormData((prev) => ({ ...prev, bulan: nextBulan }));
      setFormData((prev) => ({ ...prev, bulan: nextBulan }));
    }
  };

  const handlePeriodTahunChange = (nextTahun: string) => {
    setTahunLabel(nextTahun);
    if (nextTahun !== 'SEMUA') {
      setSiswaFormData((prev) => ({ ...prev, tahun: nextTahun }));
      setGuruFormData((prev) => ({ ...prev, tahun: nextTahun }));
      setFormData((prev) => ({ ...prev, tahun: nextTahun }));
    }
  };

  const scopedSchoolMeta = useMemo(() => {
    if (!assignedSchool) return null;
    const key = normalizeSchoolKey(assignedSchool);
    const profil = profilSekolahList.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === key
    );
    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => normalizeSchoolKey(p.namaSekolah) === key
    );
    return {
      namaSekolah: assignedSchool.trim(),
      statusSekolah: (profil
        ? toDaftar1Status(profil.status)
        : (preset?.statusSekolah ?? 'N')) as Daftar1SchoolStatus,
      npsn: profil?.npsn.trim() || preset?.npsn || '',
      thPendirian: preset?.thPendirian ?? '',
    };
  }, [assignedSchool, profilSekolahList]);

  useEffect(() => {
    if (!scopedSchoolMeta) return;
    setSiswaFormData((prev) => ({
      ...prev,
      namaSekolah: scopedSchoolMeta.namaSekolah,
      statusSekolah: scopedSchoolMeta.statusSekolah,
      npsn: prev.npsn || scopedSchoolMeta.npsn,
      thPendirian: prev.thPendirian || scopedSchoolMeta.thPendirian,
    }));
    setGuruFormData((prev) => ({
      ...prev,
      namaSekolah: scopedSchoolMeta.namaSekolah,
      statusSekolah: scopedSchoolMeta.statusSekolah,
      npsn: prev.npsn || scopedSchoolMeta.npsn,
    }));
    setFormData((prev) => ({
      ...prev,
      namaSekolah: scopedSchoolMeta.namaSekolah,
      statusSekolah: scopedSchoolMeta.statusSekolah,
      npsn: prev.npsn || scopedSchoolMeta.npsn,
    }));
  }, [scopedSchoolMeta]);

  const resetForm = () => {
    setFormData(
      createEmptyDaftar1Payload(
        scopedSchoolMeta?.namaSekolah ?? '',
        scopedSchoolMeta?.statusSekolah ?? 'N',
        scopedSchoolMeta?.npsn ?? '',
        activeTargetBulan,
        activeTargetTahun
      )
    );
  };

  const resetSiswaForm = () => {
    setSiswaFormData(
      createEmptyDaftar1SiswaPayload(
        scopedSchoolMeta?.namaSekolah ?? '',
        scopedSchoolMeta?.statusSekolah ?? 'N',
        scopedSchoolMeta?.npsn ?? '',
        '',
        scopedSchoolMeta?.thPendirian ?? '',
        activeTargetBulan,
        activeTargetTahun
      )
    );
  };

  const resetGuruForm = () => {
    setGuruFormData(
      createEmptyDaftar1GuruPayload(
        scopedSchoolMeta?.namaSekolah ?? '',
        scopedSchoolMeta?.statusSekolah ?? 'N',
        scopedSchoolMeta?.npsn ?? '',
        activeTargetBulan,
        activeTargetTahun
      )
    );
  };

  const handleCategorySwitch = (nextCategory: Daftar1Category) => {
    setInternalCategory(nextCategory);
    onCategoryChange?.(nextCategory);
    setFormData(
      createEmptyDaftar1Payload(
        scopedSchoolMeta?.namaSekolah ?? '',
        scopedSchoolMeta?.statusSekolah ?? 'N',
        scopedSchoolMeta?.npsn ?? '',
        activeTargetBulan,
        activeTargetTahun
      )
    );
    setSiswaFormData(
      createEmptyDaftar1SiswaPayload(
        scopedSchoolMeta?.namaSekolah ?? '',
        scopedSchoolMeta?.statusSekolah ?? 'N',
        scopedSchoolMeta?.npsn ?? '',
        '',
        scopedSchoolMeta?.thPendirian ?? '',
        activeTargetBulan,
        activeTargetTahun
      )
    );
    setGuruFormData(
      createEmptyDaftar1GuruPayload(
        scopedSchoolMeta?.namaSekolah ?? '',
        scopedSchoolMeta?.statusSekolah ?? 'N',
        scopedSchoolMeta?.npsn ?? '',
        activeTargetBulan,
        activeTargetTahun
      )
    );
    setTableSearch('');
  };

  const tendikYearOptions = useMemo(
    () => getDaftar1YearOptions(daftar1List.map((item) => item.tahun), tahunLabel),
    [daftar1List, tahunLabel]
  );

  const tendikPeriodHeading = `${bulanLabel === 'SEMUA' ? 'SEMUA BULAN' : `BULAN ${bulanLabel.toUpperCase()}`} · ${tahunLabel === 'SEMUA' ? 'SEMUA TAHUN' : `TAHUN ${tahunLabel}`}`;
  const tendikPrevPeriod =
    bulanLabel !== 'SEMUA' && tahunLabel !== 'SEMUA'
      ? getPreviousBulanTahun(bulanLabel, tahunLabel)
      : null;

  const filteredRows = useMemo(() => {
    const q = tableSearch.toLowerCase().trim();
    return sortDaftar1ItemsBySchool(
      daftar1List.filter((item) => {
        if (!matchesDaftar1Period(item.bulan, item.tahun, bulanLabel, tahunLabel)) {
          return false;
        }
        if (!q) return true;
        return `${item.namaSekolah} ${item.npsn} ${item.bulan ?? ''} ${item.tahun ?? ''} ${item.statusSekolah === 'N' ? 'negeri n' : 'swasta s'}`
          .toLowerCase()
          .includes(q);
      })
    );
  }, [daftar1List, bulanLabel, tahunLabel, tableSearch]);

  const grandMetrics = useMemo(
    () => computeDaftar1GrandMetrics(filteredRows),
    [filteredRows]
  );

  const totalTendikSemua =
    grandMetrics[10] + grandMetrics[11] + grandMetrics[18] + grandMetrics[19];

  const renderMetricPairCells = (a: number, b: number, keyPrefix: string) => (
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

  const renderSubtotalPairCells = (a: number, b: number, keyPrefix: string) => (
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

  const showStatusAgamaCols =
    tableViewMode === 'lengkap' || tableViewMode === 'status-agama';
  const showJenisPtkCols =
    tableViewMode === 'lengkap' || tableViewMode === 'jenis-ptk';
  const showPendidikanCols =
    tableViewMode === 'lengkap' || tableViewMode === 'pendidikan';

  const headerTitle =
    category === 'siswa'
      ? 'Formulir Format Daftar 1 — Siswa'
      : category === 'guru'
        ? 'Formulir Format Daftar 1 — Guru / Tenaga Pendidik'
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
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-200 dark:border-[#4B6073]">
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
            ref={categoryPill.containerRef}
            role="tablist"
            aria-label="Kategori Format Daftar 1"
            className="relative flex flex-wrap items-center gap-1.5 p-1 glass-inset rounded-xl self-start xl:self-center"
          >
            <SlidingPillBackdrop pillStyle={categoryPill.pillStyle} roundedClass="rounded-lg" />
            <button
              ref={categoryPill.setItemRef('siswa')}
              type="button"
              role="tab"
              aria-selected={category === 'siswa'}
              onClick={() => handleCategorySwitch('siswa')}
              className={`relative z-10 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 whitespace-nowrap ${
                category === 'siswa'
                  ? `${categoryPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Siswa ({daftar1SiswaList.length})</span>
            </button>

            <button
              ref={categoryPill.setItemRef('guru')}
              type="button"
              role="tab"
              aria-selected={category === 'guru'}
              onClick={() => handleCategorySwitch('guru')}
              className={`relative z-10 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 whitespace-nowrap ${
                category === 'guru'
                  ? `${categoryPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Guru / Tenaga Pendidik ({daftar1GuruList.length})</span>
            </button>

            <button
              ref={categoryPill.setItemRef('tendik')}
              type="button"
              role="tab"
              aria-selected={category === 'tendik'}
              onClick={() => handleCategorySwitch('tendik')}
              className={`relative z-10 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 whitespace-nowrap ${
                category === 'tendik'
                  ? `${categoryPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Non Guru / Tenaga Kependidikan ({daftar1List.length})</span>
            </button>
          </div>
        </div>

        {/* Keterangan kolom Format Daftar 1 sesuai kategori aktif */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {category === 'siswa'
              ? 'Format Daftar 1 Siswa (82 kolom: Identitas, Kelas & JK, Usia, Agama, Lulusan, Keluar, ABK, Rombel)'
              : category === 'guru'
                ? 'Format Daftar 1 Guru / Tenaga Pendidik (113 kolom: Status ASN/Non ASN, Agama, Jenis PTK, Pendidikan, Sertifikasi)'
                : 'Format Daftar 1 Non Guru / Tenaga Kependidikan (97 kolom: Status ASN/Non ASN, Agama, Jenis PTK, Pendidikan)'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && !assignedSchool && (
              <Daftar1TemplateUploadButton
                onNotify={onNotify}
                onTemplateChange={setActiveTemplate}
              />
            )}
            <Daftar1OfficialExportButton
              assignedSchool={assignedSchool}
              schools={schools}
              profilSekolahList={profilSekolahList}
              profilGuruList={profilGuruList}
              profilTendikList={profilTendikList}
              daftar1SiswaList={daftar1SiswaList}
              daftar1GuruList={daftar1GuruList}
              daftar1TendikList={daftar1List}
              bulan={activeTargetBulan}
              tahun={activeTargetTahun}
              signer={activeSigner}
              activeTemplateName={activeTemplate?.fileName ?? null}
              onNotify={onNotify}
            />
          </div>
        </div>

        <div key={`form-${category}`} className={categorySlideClass}>
        {category === 'siswa' ? (
          <Daftar1SiswaForm
            assignedSchool={assignedSchool}
            schools={schools}
            profilSekolahList={profilSekolahList}
            editingId={null}
            formData={siswaFormData}
            onChangeFormData={setSiswaFormData}
            onResetForm={resetSiswaForm}
            onSave={onSaveDaftar1Siswa}
            onNotify={onNotify}
          />
        ) : category === 'guru' ? (
          <Daftar1GuruForm
            assignedSchool={assignedSchool}
            schools={schools}
            profilSekolahList={profilSekolahList}
            editingId={null}
            formData={guruFormData}
            onChangeFormData={setGuruFormData}
            onResetForm={resetGuruForm}
            onSave={onSaveDaftar1Guru}
            onNotify={onNotify}
          />
        ) : (
          <Daftar1TendikForm
            assignedSchool={assignedSchool}
            schools={schools}
            profilSekolahList={profilSekolahList}
            editingId={null}
            formData={formData}
            onChangeFormData={setFormData}
            onResetForm={resetForm}
            onSave={onSaveDaftar1}
            onNotify={onNotify}
          />
        )}
        </div>
      </section>

      {/* Tabel Rekap Resmi Format Daftar 1 */}
      <div key={`table-${category}`} className={categorySlideClass}>
      {assignedSchool ? (
        <SchoolDaftar1SummaryPanel
          category={category}
          assignedSchool={assignedSchool}
          npsn={scopedSchoolMeta?.npsn}
          statusSekolah={scopedSchoolMeta?.statusSekolah}
          siswaItems={daftar1SiswaList}
          guruItems={daftar1GuruList}
          tendikItems={daftar1List}
          bulanLabel={bulanLabel}
          tahunLabel={tahunLabel}
          onBulanChange={handlePeriodBulanChange}
          onTahunChange={handlePeriodTahunChange}
          onViewSiswa={(item) => setDetailTarget({ type: 'siswa', item })}
          onEditSiswa={(item) => setEditTarget({ type: 'siswa', item })}
          onDeleteSiswa={onDeleteDaftar1Siswa}
          onViewGuru={(item) => setDetailTarget({ type: 'guru', item })}
          onEditGuru={(item) => setEditTarget({ type: 'guru', item })}
          onDeleteGuru={onDeleteDaftar1Guru}
          onViewTendik={(item) => setDetailTarget({ type: 'tendik', item })}
          onEditTendik={(item) => setEditTarget({ type: 'tendik', item })}
          onDeleteTendik={onDeleteDaftar1}
          onExportExcel={() => {
            const def = getDefaultBulanTahun();
            const expBulan = bulanLabel === 'SEMUA' ? def.bulan : bulanLabel;
            const expTahun = tahunLabel === 'SEMUA' ? def.tahun : tahunLabel;
            if (category === 'siswa') {
              const rows = daftar1SiswaList.filter((i) =>
                matchesDaftar1Period(i.bulan, i.tahun, bulanLabel, tahunLabel)
              );
              downloadDaftar1SiswaOfficialExcel(
                rows.length > 0 ? rows : daftar1SiswaList,
                expBulan,
                expTahun,
                activeSigner
              );
            } else if (category === 'guru') {
              const rows = daftar1GuruList.filter((i) =>
                matchesDaftar1Period(i.bulan, i.tahun, bulanLabel, tahunLabel)
              );
              downloadDaftar1GuruOfficialExcel(
                rows.length > 0 ? rows : daftar1GuruList,
                expBulan,
                expTahun,
                activeSigner
              );
            } else {
              downloadDaftar1OfficialExcel(
                filteredRows.length > 0 ? filteredRows : daftar1List,
                expBulan,
                expTahun,
                'tendik',
                activeSigner
              );
            }
          }}
          onExportPdf={() => {
            const def = getDefaultBulanTahun();
            const expBulan = bulanLabel === 'SEMUA' ? def.bulan : bulanLabel;
            const expTahun = tahunLabel === 'SEMUA' ? def.tahun : tahunLabel;
            if (category === 'siswa') {
              const rows = daftar1SiswaList.filter((i) =>
                matchesDaftar1Period(i.bulan, i.tahun, bulanLabel, tahunLabel)
              );
              downloadDaftar1SiswaOfficialPdf(
                rows.length > 0 ? rows : daftar1SiswaList,
                expBulan,
                expTahun,
                activeSigner
              );
            } else if (category === 'guru') {
              const rows = daftar1GuruList.filter((i) =>
                matchesDaftar1Period(i.bulan, i.tahun, bulanLabel, tahunLabel)
              );
              downloadDaftar1GuruOfficialPdf(
                rows.length > 0 ? rows : daftar1GuruList,
                expBulan,
                expTahun,
                activeSigner
              );
            } else {
              downloadDaftar1OfficialPdf(
                filteredRows.length > 0 ? filteredRows : daftar1List,
                expBulan,
                expTahun,
                'tendik',
                activeSigner
              );
            }
          }}
          onPrint={() => window.print()}
          onLoadTemplate={() =>
            onLoadDaftar1Template(category, activeTargetBulan, activeTargetTahun)
          }
          onCopyPreviousMonth={() =>
            onCopyDaftar1PreviousMonth(category, bulanLabel, tahunLabel)
          }
        />
      ) : category === 'siswa' ? (
        <Daftar1SiswaTable
          items={daftar1SiswaList}
          bulanLabel={bulanLabel}
          tahunLabel={tahunLabel}
          signer={activeSigner}
          pengawasList={pengawasList}
          selectedPengawasIdx={safePengawasIdx}
          onChangePengawasIdx={setSelectedPengawasIdx}
          onBulanChange={handlePeriodBulanChange}
          onTahunChange={handlePeriodTahunChange}
          onViewRow={(item) => setDetailTarget({ type: 'siswa', item })}
          onEditRow={(item) => setEditTarget({ type: 'siswa', item })}
          onDeleteRow={onDeleteDaftar1Siswa}
          onLoadTemplate={() =>
            onLoadDaftar1Template('siswa', activeTargetBulan, activeTargetTahun)
          }
          onCopyPreviousMonth={() =>
            onCopyDaftar1PreviousMonth('siswa', bulanLabel, tahunLabel)
          }
          showAdminExports={isAdmin && !assignedSchool}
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
          onBulanChange={handlePeriodBulanChange}
          onTahunChange={handlePeriodTahunChange}
          onViewRow={(item) => setDetailTarget({ type: 'guru', item })}
          onEditRow={(item) => setEditTarget({ type: 'guru', item })}
          onDeleteRow={onDeleteDaftar1Guru}
          onLoadTemplate={() =>
            onLoadDaftar1Template('guru', activeTargetBulan, activeTargetTahun)
          }
          onCopyPreviousMonth={() =>
            onCopyDaftar1PreviousMonth('guru', bulanLabel, tahunLabel)
          }
          showAdminExports={isAdmin && !assignedSchool}
        />
      ) : (
        <div
          className={
            isTendikTableExpanded
              ? 'fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm p-3 sm:p-6 flex flex-col'
              : ''
          }
        >
        <section
          className={`glass-panel rounded-2xl overflow-hidden print-surface ${
            isTendikTableExpanded ? 'flex-1 min-h-0 flex flex-col shadow-2xl' : ''
          }`}
        >
          <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-3 shrink-0">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-sm sm:text-base text-black dark:text-white uppercase">
                  LAPORAN BULANAN KEADAAN TENDIK — KORWIL BIDANG PENDIDIKAN KECAMATAN SELAAWI
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                  {tendikPeriodHeading} · {filteredRows.length} sekolah · Total Tendik:{' '}
                  <span className="font-semibold text-black dark:text-white">
                    {totalTendikSemua}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <select
                  aria-label="Filter Bulan Laporan Tendik"
                  value={bulanLabel}
                  onChange={(e) => handlePeriodBulanChange(e.target.value)}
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
                  aria-label="Filter Tahun Laporan Tendik"
                  value={tahunLabel}
                  onChange={(e) => handlePeriodTahunChange(e.target.value)}
                  className="min-h-[36px] px-2.5 py-1 text-xs font-mono tabular-nums glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0A7B8A]/35"
                >
                  <option value="SEMUA">Semua Tahun</option>
                  {tendikYearOptions.map((y) => (
                    <option key={y} value={y}>
                      Tahun {y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onCopyDaftar1PreviousMonth('tendik', bulanLabel, tahunLabel)}
                  title={
                    tendikPrevPeriod
                      ? `Salin data dari ${tendikPrevPeriod.bulan} ${tendikPrevPeriod.tahun} ke ${bulanLabel} ${tahunLabel}`
                      : 'Pilih bulan dan tahun tertentu untuk menyalin data bulan sebelumnya'
                  }
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold glass-btn-secondary text-[#F2B880] rounded-xl whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin Bulan Sebelumnya</span>
                </button>
                {isAdmin && !assignedSchool && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadDaftar1OfficialExcel(
                          filteredRows,
                          activeTargetBulan,
                          activeTargetTahun,
                          'tendik',
                          activeSigner
                        )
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
                        downloadDaftar1OfficialPdf(
                          filteredRows,
                          activeTargetBulan,
                          activeTargetTahun,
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
                  </>
                )}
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
                  onClick={() => setIsTendikTableExpanded((prev) => !prev)}
                  title={isTendikTableExpanded ? 'Keluar layar penuh (Esc)' : 'Perluas tabel ke layar penuh'}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium glass-btn-secondary text-black dark:text-white rounded-xl"
                >
                  {isTendikTableExpanded ? (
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
                ref={tendikTableModePill.containerRef}
                className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl self-start"
              >
                <SlidingPillBackdrop
                  pillStyle={tendikTableModePill.pillStyle}
                  roundedClass="rounded-lg"
                />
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
                    ref={tendikTableModePill.setItemRef(mode.id)}
                    type="button"
                    onClick={() => setTableViewMode(mode.id)}
                    className={`relative z-10 min-h-[30px] px-2.5 py-1 text-xs font-medium rounded-lg transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                      tableViewMode === mode.id
                        ? `${tendikTableModePill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13] font-bold`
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
                    isTendikTableExpanded
                      ? 'flex-1 min-h-0 overflow-y-auto print:max-h-none print:overflow-visible'
                      : 'max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible'
                  }
                  hasVerticalScroll
                >
                  <table className="w-full text-left border-collapse min-w-[740px] text-[10.5px] sm:text-[11px]">
                    <thead className="sticky top-0 z-30 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                      <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px] uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-200 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                        <th className="py-2 px-1.5 text-center w-[30px] min-w-[30px] max-w-[30px] sticky top-0 md:left-0 z-30 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                          NO
                        </th>
                        <th className="py-2 px-1.5 w-[136px] min-w-[136px] max-w-[136px] sticky top-0 left-0 md:left-[30px] z-40 bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/96 md:dark:bg-[#1A232D]/96 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                          NAMA SEKOLAH
                        </th>
                        <th className="py-2 px-1 text-center w-[46px] min-w-[46px] max-w-[46px] sticky top-0 md:left-[166px] z-30 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                          STATUS
                        </th>
                        <th className="py-2 px-1.5 text-center w-[66px] min-w-[66px] max-w-[66px] sticky top-0 md:left-[212px] z-30 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                          NPSN
                        </th>
                        <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                          ASN (L/P)
                        </th>
                        <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                          NON ASN (L/P)
                        </th>
                        <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                          AGAMA (L/P)
                        </th>
                        <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                          PTK (ASN/Non)
                        </th>
                        <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                          PDD (ASN/Non)
                        </th>
                        <th className="py-2 px-1.5 text-center sticky top-0 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 z-30">
                          TOTAL
                        </th>
                        <th className="py-2 px-1.5 text-center w-[72px] min-w-[72px] sticky top-0 md:right-0 z-30 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                          AKSI
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                      {filteredRows.map((item, idx) => {
                        const sub = computeDaftar1RowSubtotals(item);
                        return (
                          <tr
                            key={item.id}
                            className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D]/80 transition-colors"
                          >
                            <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300 w-[30px] min-w-[30px] max-w-[30px] md:sticky md:left-0 md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-1.5 font-medium text-black dark:text-white leading-snug break-words w-[136px] min-w-[136px] max-w-[136px] sticky left-0 z-20 md:left-[30px] bg-[#FFFFFF]/95 dark:bg-[#141A20]/95 md:bg-[#FFFFFF]/96 md:dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                              <div>{item.namaSekolah}</div>
                              {(item.bulan || item.tahun) && (
                                <span className="text-[9.5px] font-normal text-slate-500 dark:text-slate-400">
                                  {[item.bulan, item.tahun].filter(Boolean).join(' ')}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1 text-center font-semibold w-[46px] min-w-[46px] max-w-[46px] md:sticky md:left-[166px] md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95">
                              {item.statusSekolah}
                            </td>
                            <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap w-[66px] min-w-[66px] max-w-[66px] md:sticky md:left-[212px] md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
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
                              {sub.jenisPtkJml.asn.l + sub.jenisPtkJml.asn.p}/
                              {sub.jenisPtkJml.nonAsn.l + sub.jenisPtkJml.nonAsn.p}
                            </td>
                            <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                              {sub.pendidikanJml.asn.l + sub.pendidikanJml.asn.p}/
                              {sub.pendidikanJml.nonAsn.l + sub.pendidikanJml.nonAsn.p}
                            </td>
                            <td className="py-2 px-1.5 text-center font-mono font-bold text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                              {sub.totalTendik}
                            </td>
                            <td className="py-1.5 px-1.5 text-center whitespace-nowrap w-[72px] min-w-[72px] md:sticky md:right-0 md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailTarget({ type: 'tendik', item })}
                                  aria-label={`Lihat detail ${item.namaSekolah}`}
                                  title="Lihat Detail"
                                  className="p-1 inline-flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 rounded-lg transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: 'tendik', item })}
                                  aria-label={`Edit ${item.namaSekolah}`}
                                  title="Edit"
                                  className="p-1 inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteDaftar1(item.id)}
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
                    <tfoot className="sticky bottom-0 z-30 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                      <tr className="bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 border-t-2 border-[#B6BDC4] dark:border-[#566E83] text-[10.5px] font-bold text-black dark:text-white">
                        <td
                          colSpan={4}
                          className="py-2 px-2.5 md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
                        >
                          J U M L A H ({filteredRows.length} sekolah)
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300">{grandMetrics[10]}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300">{grandMetrics[11]}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300">{grandMetrics[18]}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300">{grandMetrics[19]}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          <span className="text-sky-700 dark:text-sky-300">{grandMetrics[34]}</span>
                          <span className="text-slate-400 mx-0.5">/</span>
                          <span className="text-rose-700 dark:text-rose-300">{grandMetrics[35]}</span>
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          {grandMetrics[52] + grandMetrics[53]}/
                          {grandMetrics[54] + grandMetrics[55]}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono tabular-nums whitespace-nowrap">
                          {grandMetrics[88] + grandMetrics[89]}/
                          {grandMetrics[90] + grandMetrics[91]}
                        </td>
                        <td className="py-2 px-1.5 text-center font-mono text-[#075A66] dark:text-[#4BE3F2] tabular-nums">
                          {totalTendikSemua}
                        </td>
                        <td className="md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print" />
                      </tr>
                    </tfoot>
                  </table>
                </TopScrollArea>
              ) : (
                <TopScrollArea
                  className={
                    isTendikTableExpanded
                      ? 'flex-1 min-h-0 overflow-y-auto print:max-h-none print:overflow-visible'
                      : 'max-h-[65vh] overflow-y-auto print:max-h-none print:overflow-visible'
                  }
                  hasVerticalScroll
                >
                  <table className="w-full text-left border-collapse text-[10px]">
                    <thead className="sticky top-0 z-30 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 text-slate-800 dark:text-slate-200 font-semibold">
                      <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px]">
                        <th
                          rowSpan={5}
                          className="py-1.5 px-1 text-center w-[28px] min-w-[28px] max-w-[28px] md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                        >
                          NO
                        </th>
                        <th
                          rowSpan={5}
                          className="py-1.5 px-1.5 w-[132px] min-w-[132px] max-w-[132px] sticky left-0 z-40 md:left-[28px] bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/96 md:dark:bg-[#1A232D]/96 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-[#B6BDC4]/70 md:shadow-none"
                        >
                          NAMA SEKOLAH
                        </th>
                        <th
                          colSpan={2}
                          rowSpan={2}
                          className="py-1 px-1 text-center w-[44px] min-w-[44px] max-w-[44px] md:sticky md:left-[160px] md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                        >
                          STATUS
                        </th>
                        <th
                          rowSpan={5}
                          className="py-1.5 px-1 text-center w-[62px] min-w-[62px] max-w-[62px] md:sticky md:left-[204px] md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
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
                            className="py-1.5 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 bg-[#0A7B8A]/10 dark:bg-[#143640]/75"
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
                          className="py-1.5 px-1.5 text-center w-[68px] min-w-[68px] md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print"
                        >
                          AKSI
                        </th>
                      </tr>

                      <tr className="border-b border-slate-200 dark:border-[#4B6073]">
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
                              className="py-1 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40"
                            >
                              JENIS PTK
                            </th>
                            <th
                              colSpan={4}
                              rowSpan={2}
                              className="py-1 px-2 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 bg-[#0A7B8A]/15 dark:bg-[#17414D]/80"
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

                      <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9px]">
                        <th
                          rowSpan={3}
                          className="py-1 px-1 text-center w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[160px] md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
                        >
                          N
                        </th>
                        <th
                          rowSpan={3}
                          className="py-1 px-1 text-center w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[182px] md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 border-r border-[#B6BDC4]/70 dark:border-[#566E83]"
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
                              className="py-1 px-1.5 text-center border-l border-[#0A7B8A]/35 dark:border-[#4BE3F2]/40 whitespace-nowrap"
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

                      <tr className="border-b border-slate-200 dark:border-[#4B6073] text-[9px]">
                        {showStatusAgamaCols && (
                          <>
                            {STATUS_ASN_ROWS.map((f) => (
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
                            {STATUS_NON_ASN_ROWS.map((f) => (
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
                            {AGAMA_ROWS.map((f) => (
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
                        {showJenisPtkCols &&
                          [...JENIS_PTK_ROWS, { key: 'jml', label: 'JML' }].map((f) => (
                            <FragmentPairHeader key={`ptk-${f.key}`} />
                          ))}
                        {showPendidikanCols &&
                          [...PENDIDIKAN_ROWS, { key: 'jml', label: 'JML' }].map((f) => (
                            <FragmentPairHeader key={`pdd-${f.key}`} />
                          ))}
                      </tr>

                      <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9px]">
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

                    <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
                      {filteredRows.map((item, idx) => {
                        const sub = computeDaftar1RowSubtotals(item);
                        return (
                          <tr
                            key={item.id}
                            className="group hover:bg-[#E3E5E7] dark:hover:bg-[#23303D]/80 transition-colors"
                          >
                            <td className="py-1.5 px-1 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300 w-[28px] min-w-[28px] max-w-[28px] md:sticky md:left-0 md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                              {idx + 1}
                            </td>
                            <td className="py-1.5 px-1.5 font-medium text-black dark:text-white leading-tight break-words w-[132px] min-w-[132px] max-w-[132px] sticky left-0 z-20 md:left-[28px] bg-[#FFFFFF]/95 dark:bg-[#141A20]/95 md:bg-[#FFFFFF]/96 md:dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-[#B6BDC4]/70 md:shadow-none">
                              <span>{item.namaSekolah}</span>
                              {(item.bulan || item.tahun) && (
                                <span className="ml-1 text-[9px] font-normal text-slate-500 dark:text-slate-400">
                                  ({[item.bulan, item.tahun].filter(Boolean).join(' ')})
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[160px] md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                              {item.statusSekolah === 'N' ? 'v' : '-'}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono w-[22px] min-w-[22px] max-w-[22px] md:sticky md:left-[182px] md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 border-r border-[#B6BDC4]/70 dark:border-[#566E83]">
                              {item.statusSekolah === 'S' ? 'v' : '-'}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono tabular-nums whitespace-nowrap w-[62px] min-w-[62px] max-w-[62px] md:sticky md:left-[204px] md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]">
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

                            <td className="py-1.5 px-1 text-center whitespace-nowrap w-[68px] min-w-[68px] md:sticky md:right-0 md:z-20 bg-[#FFFFFF]/96 dark:bg-[#141A20]/96 group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print">
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailTarget({ type: 'tendik', item })}
                                  aria-label={`Lihat detail ${item.namaSekolah}`}
                                  title="Lihat Detail"
                                  className="p-1 inline-flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-500/15 rounded-lg transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: 'tendik', item })}
                                  aria-label={`Edit ${item.namaSekolah}`}
                                  title="Edit"
                                  className="p-1 inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#0A7B8A] dark:hover:text-[#4BE3F2] rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteDaftar1(item.id)}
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

                    <tfoot className="sticky bottom-0 z-30 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96">
                      <tr className="bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 border-t-2 border-[#B6BDC4] dark:border-[#566E83] font-bold text-black dark:text-white">
                        <td
                          colSpan={5}
                          className="py-2 px-3 text-center tracking-widest md:sticky md:left-0 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_-1px_0_0_rgba(148,163,184,0.35),2px_0_6px_-2px_rgba(15,23,42,0.12)]"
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
                        <td className="md:sticky md:right-0 md:z-40 bg-[#F4F6F8]/96 dark:bg-[#1A232D]/96 md:border-l md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[inset_1px_0_0_rgba(148,163,184,0.35),-2px_0_6px_-2px_rgba(15,23,42,0.12)] no-print" />
                      </tr>
                    </tfoot>
                  </table>
                </TopScrollArea>
              )}

              {/* Footer Keterangan & Penandatangan Resmi Format Daftar 1 */}
              <div className="px-3 sm:px-6 py-4 sm:py-5 border-t border-slate-200 dark:border-[#4B6073] flex flex-col sm:flex-row sm:items-start justify-between gap-6 text-xs text-slate-700 dark:text-slate-300">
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
                    Selaawi, {activeTargetBulan} {activeTargetTahun}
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
              <div className="w-11 h-11 rounded-xl glass-inset text-[#0A7B8A] dark:text-[#4BE3F2] flex items-center justify-center mx-auto mb-3.5">
                <ListChecks className="w-5 h-5" aria-hidden="true" />
              </div>
              <h4 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
                Belum ada data Daftar 1 Tendik untuk{' '}
                {bulanLabel === 'SEMUA' ? 'Semua Bulan' : bulanLabel}{' '}
                {tahunLabel === 'SEMUA' ? 'Semua Tahun' : tahunLabel}
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-lg mx-auto">
                {tendikPrevPeriod
                  ? `Anda dapat menyalin data dari ${tendikPrevPeriod.bulan} ${tendikPrevPeriod.tahun} ke periode ini, atau menambahkan data baru melalui formulir di atas.`
                  : 'Silakan tambahkan data sekolah melalui formulir Format Daftar 1 di atas.'}
              </p>
              {tendikPrevPeriod && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() =>
                      onCopyDaftar1PreviousMonth('tendik', bulanLabel, tahunLabel)
                    }
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 glass-btn-secondary text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-semibold rounded-xl"
                  >
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Salin Data {tendikPrevPeriod.bulan} {tendikPrevPeriod.tahun}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
        </div>
      )}
      </div>

      <Daftar1DetailModal
        detail={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEdit={(target) => {
          setEditTarget(target);
        }}
      />

      <Daftar1EditModal
        target={editTarget}
        assignedSchool={assignedSchool}
        schools={schools}
        profilSekolahList={profilSekolahList}
        onClose={() => setEditTarget(null)}
        onSaveSiswa={onSaveDaftar1Siswa}
        onSaveGuru={onSaveDaftar1Guru}
        onSaveTendik={onSaveDaftar1}
        onNotify={onNotify}
      />
    </div>
  );
}

function FragmentPairHeader() {
  return (
    <>
      <th
        colSpan={2}
        className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
      >
        ASN
      </th>
      <th
        colSpan={2}
        className="py-1 px-1 text-center border-l border-slate-200 dark:border-[#4B6073] whitespace-nowrap"
      >
        NON ASN
      </th>
    </>
  );
}

function GenderLpHeaders() {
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
