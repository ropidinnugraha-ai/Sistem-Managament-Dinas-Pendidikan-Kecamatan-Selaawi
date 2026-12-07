const BULAN_PENDEK = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const BULAN_PANJANG = [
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

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRibuan(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatTanggalIndo(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  const monthIdx = parseInt(month, 10) - 1;
  return `${day} ${BULAN_PENDEK[monthIdx] ?? month} ${year}`;
}

export function formatBulanIndo(yearMonth: string): string {
  if (!yearMonth) return 'Semua Periode';
  const parts = yearMonth.split('-');
  if (parts.length !== 2) return yearMonth;
  const [year, month] = parts;
  const monthIdx = parseInt(month, 10) - 1;
  return `${BULAN_PANJANG[monthIdx] ?? month} ${year}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function getCurrentMonthIso(): string {
  return getTodayIso().slice(0, 7);
}
