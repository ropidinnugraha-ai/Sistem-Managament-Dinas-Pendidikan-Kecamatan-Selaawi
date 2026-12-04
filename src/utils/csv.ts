import type { Transaction } from '../types/finance';

export function exportTransactionsToCsv(
  transactions: Transaction[],
  filename = 'laporan-keuangan.csv'
): boolean {
  if (transactions.length === 0) return false;

  const sorted = [...transactions].sort(
    (a, b) =>
      b.tanggal.localeCompare(a.tanggal) || String(b.id).localeCompare(String(a.id))
  );

  const rows: (string | number)[][] = [
    [
      'Tanggal',
      'Jenis',
      'Kategori',
      'Nama Sekolah',
      'Nama Media',
      'Keterangan',
      'Nominal',
    ],
    ...sorted.map((item) => [
      item.tanggal,
      item.jenis === 'masuk' ? 'Uang Masuk' : 'Uang Keluar',
      item.kategori,
      item.jenis === 'masuk' ? item.sekolah ?? '' : '',
      item.jenis === 'keluar' ? item.media ?? '' : '',
      item.keterangan,
      item.nominal,
    ]),
  ];

  const csvContent =
    '\uFEFF' +
    rows
      .map((row) =>
        row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(';')
      )
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}
