import type {
  BupOption,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
} from '../types/finance';
import { getTodayIso } from './formatters';

export const GOLONGAN_ASN_OPTIONS = [
  'IX : PPPK',
  'X : PPPK',
  'I/a: Juru Muda',
  'I/b: Juru Muda Tingkat I',
  'I/c: Juru',
  'I/d: Juru Tingkat I',
  'II/a: Pengatur Muda',
  'II/b: Pengatur Muda Tingkat I',
  'II/c: Pengatur',
  'II/d: Pengatur Tingkat I',
  'III/a: Penata Muda',
  'III/b: Penata Muda Tingkat I',
  'III/c: Penata',
  'III/d: Penata Tingkat I',
  'IV/a: Pembina',
  'IV/b: Pembina Tingkat I',
  'IV/c: Pembina Utama Muda',
  'IV/d: Pembina Utama Madya',
  'IV/e: Pembina Utama',
] as const;

export const BUP_OPTIONS: { value: BupOption; label: string }[] = [
  { value: 58, label: '58 Tahun (Pelaksana / Tendik / Pejabat Pengawas)' },
  { value: 60, label: '60 Tahun (Guru / Kepala Sekolah / Pengawas / Fungsional Madya)' },
  { value: 65, label: '65 Tahun (Fungsional Ahli Utama)' },
];

export interface DurationYMD {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  isNegative: boolean;
}

export interface ParsedNipInfo {
  cleanedDigits: string;
  isValidLength: boolean;
  tanggalLahir: string; // YYYY-MM-DD or ''
  tmtPengangkatan: string; // YYYY-MM-01 or ''
  jenisKelamin: 'Laki-laki' | 'Perempuan' | '';
}

export interface AsnCalculationInput {
  nip?: string;
  tempatTanggalLahir?: string;
  tanggalLahir?: string;
  bup?: BupOption;
  defaultBup?: BupOption;
  tmtCpns?: string;
  tmtPns?: string;
  golongan?: string;
  tmtGolonganTerakhir?: string;
  mkgSkTahun?: number;
  mkgSkBulan?: number;
  pmkTahun?: number;
  pmkBulan?: number;
}

export type RetirementUrgency = 'lewat' | 'segera' | 'menengah' | 'panjang' | 'unknown';

export interface AsnCalculationResult {
  tanggalLahir: string;
  tanggalLahirSource: 'manual' | 'nip' | 'ttl' | 'kosong';
  bup: BupOption;
  tmtPensiun: string; // YYYY-MM-01 or ''
  usiaSaatIni: DurationYMD | null;
  sisaMenjelangPensiun: DurationYMD | null;
  isSudahPensiun: boolean;
  urgency: RetirementUrgency;
  tmtCpnsResolved: string;
  tmtCpnsSource: 'cpns' | 'pns' | 'nip' | 'kosong';
  tmtPns: string;
  golongan: string;
  tmtGolonganTerakhir: string;
  masaKerjaPns: DurationYMD | null;
  masaKerjaKepangkatanTerakhir: DurationYMD | null;
  masaKerjaGolongan: DurationYMD | null;
  masaKerjaGolonganSource: 'sk-terakhir' | 'estimasi-cpns' | 'kosong';
  masaKerjaPensiun: DurationYMD | null;
  proyeksiMkgPensiun: DurationYMD | null;
}

export type AsnSourceCategory = 'Kepala Sekolah' | 'Pengawas' | 'Guru' | 'Tendik';

export interface UnifiedAsnRecord {
  uid: string;
  sourceId: string;
  category: AsnSourceCategory;
  nama: string;
  nip: string;
  unitKerja: string;
  jabatan: string;
  statusJabatan?: string;
  calc: AsnCalculationResult;
  rawSekolah?: ProfilSekolahItem;
  rawGuru?: ProfilGuruItem;
  rawTendik?: ProfilTendikItem;
}

const MONTH_NAMES_ID = [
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

const MONTH_SHORT_ID = [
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

const MONTH_ALIASES: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  nopember: 11,
  nop: 11,
  desember: 12,
  des: 12,
  dec: 12,
};

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function daysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

export function formatTanggalIndo(iso: string, shortMonth = false): string {
  if (!isValidIsoDate(iso)) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const monthLabel = shortMonth ? MONTH_SHORT_ID[m - 1] : MONTH_NAMES_ID[m - 1];
  return `${pad2(d)} ${monthLabel} ${y}`;
}

export function parseAsnNipInfo(nipRaw: string | undefined): ParsedNipInfo {
  const digits = (nipRaw ?? '').replace(/\D/g, '');
  const empty: ParsedNipInfo = {
    cleanedDigits: digits,
    isValidLength: digits.length === 18,
    tanggalLahir: '',
    tmtPengangkatan: '',
    jenisKelamin: '',
  };

  if (digits.length < 8) return empty;

  const by = Number(digits.slice(0, 4));
  const bm = Number(digits.slice(4, 6));
  const bd = Number(digits.slice(6, 8));
  let tanggalLahir = '';
  if (by >= 1940 && by <= 2020) {
    const candidate = `${by}-${pad2(bm)}-${pad2(bd)}`;
    if (isValidIsoDate(candidate)) {
      tanggalLahir = candidate;
    }
  }

  let tmtPengangkatan = '';
  if (digits.length >= 14) {
    const ty = Number(digits.slice(8, 12));
    const tm = Number(digits.slice(12, 14));
    if (ty >= 1965 && ty <= 2040 && tm >= 1 && tm <= 12) {
      tmtPengangkatan = `${ty}-${pad2(tm)}-01`;
    }
  }

  let jenisKelamin: 'Laki-laki' | 'Perempuan' | '' = '';
  if (digits.length >= 15) {
    const g = digits[14];
    if (g === '1') jenisKelamin = 'Laki-laki';
    else if (g === '2') jenisKelamin = 'Perempuan';
  }

  return {
    cleanedDigits: digits,
    isValidLength: digits.length === 18,
    tanggalLahir,
    tmtPengangkatan,
    jenisKelamin,
  };
}

export function parseBirthDateFromTtl(ttlRaw: string | undefined): string {
  const text = (ttlRaw ?? '').trim();
  if (!text) return '';

  // ISO YYYY-MM-DD anywhere in text
  const isoMatch = text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const candidate = `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
    if (isValidIsoDate(candidate)) return candidate;
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyNum = text.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyNum) {
    const candidate = `${dmyNum[3]}-${pad2(Number(dmyNum[2]))}-${pad2(Number(dmyNum[1]))}`;
    if (isValidIsoDate(candidate)) return candidate;
  }

  // "Garut, 14 Mei 1985" or "14 Mei 1985"
  const textMatch = text.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
  if (textMatch) {
    const month = MONTH_ALIASES[textMatch[2]];
    if (month) {
      const candidate = `${textMatch[3]}-${pad2(month)}-${pad2(Number(textMatch[1]))}`;
      if (isValidIsoDate(candidate)) return candidate;
    }
  }

  return '';
}

export function diffCalendarYMD(startIso: string, endIso: string): DurationYMD | null {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso)) return null;

  const isNegative = startIso > endIso;
  const fromIso = isNegative ? endIso : startIso;
  const toIso = isNegative ? startIso : endIso;

  const [sy, sm, sd] = fromIso.split('-').map(Number);
  const [ey, em, ed] = toIso.split('-').map(Number);

  let years = ey - sy;
  let months = em - sm;
  let days = ed - sd;

  if (days < 0) {
    months -= 1;
    const prevMonth = em === 1 ? 12 : em - 1;
    const prevYear = em === 1 ? ey - 1 : ey;
    days += daysInMonth(prevYear, prevMonth);
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years,
    months,
    days,
    totalMonths: years * 12 + months,
    isNegative,
  };
}

export function addYearsMonthsToDuration(
  base: DurationYMD | null,
  extraYears = 0,
  extraMonths = 0
): DurationYMD | null {
  if (!base) return null;
  const totalBaseMonths =
    (base.isNegative ? -1 : 1) * (base.years * 12 + base.months) +
    extraYears * 12 +
    extraMonths;
  if (totalBaseMonths < 0) {
    const absMonths = Math.abs(totalBaseMonths);
    return {
      years: Math.floor(absMonths / 12),
      months: absMonths % 12,
      days: base.days,
      totalMonths: absMonths,
      isNegative: true,
    };
  }
  return {
    years: Math.floor(totalBaseMonths / 12),
    months: totalBaseMonths % 12,
    days: base.days,
    totalMonths: totalBaseMonths,
    isNegative: false,
  };
}

export function computeTmtPensiun(tanggalLahirIso: string, bupYears: BupOption): string {
  if (!isValidIsoDate(tanggalLahirIso)) return '';
  const [y, m] = tanggalLahirIso.split('-').map(Number);
  let retireYear = y + bupYears;
  let retireMonth = m + 1;
  if (retireMonth > 12) {
    retireMonth = 1;
    retireYear += 1;
  }
  return `${retireYear}-${pad2(retireMonth)}-01`;
}

export function formatDurationYM(dur: DurationYMD | null): string {
  if (!dur) return '—';
  const prefix = dur.isNegative ? '-' : '';
  return `${prefix}${dur.years} Th ${dur.months} Bln`;
}

export function formatDurationYMD(dur: DurationYMD | null): string {
  if (!dur) return '—';
  const prefix = dur.isNegative ? '-' : '';
  if (dur.days > 0) {
    return `${prefix}${dur.years} Th ${dur.months} Bln ${dur.days} Hr`;
  }
  return `${prefix}${dur.years} Th ${dur.months} Bln`;
}

export function suggestDefaultBup(jenisPtkOrRole: string | undefined): BupOption {
  const lower = (jenisPtkOrRole ?? '').toLowerCase();
  if (
    lower.includes('administrasi') ||
    lower.includes('penjaga') ||
    lower.includes('pustakawan') ||
    lower.includes('operator') ||
    lower.includes('teknis') ||
    lower.includes('pelaksana') ||
    lower.includes('tendik')
  ) {
    return 58;
  }
  return 60;
}

export function calculateAsnMetrics(
  input: AsnCalculationInput,
  referenceDateIso: string = getTodayIso()
): AsnCalculationResult {
  const refDate = isValidIsoDate(referenceDateIso) ? referenceDateIso : getTodayIso();
  const nipInfo = parseAsnNipInfo(input.nip);

  // 1. Tanggal lahir resolution
  let tanggalLahir = '';
  let tanggalLahirSource: AsnCalculationResult['tanggalLahirSource'] = 'kosong';
  if (input.tanggalLahir && isValidIsoDate(input.tanggalLahir)) {
    tanggalLahir = input.tanggalLahir;
    tanggalLahirSource = 'manual';
  } else if (nipInfo.tanggalLahir) {
    tanggalLahir = nipInfo.tanggalLahir;
    tanggalLahirSource = 'nip';
  } else {
    const parsedTtl = parseBirthDateFromTtl(input.tempatTanggalLahir);
    if (parsedTtl) {
      tanggalLahir = parsedTtl;
      tanggalLahirSource = 'ttl';
    }
  }

  const bup: BupOption =
    input.bup === 58 || input.bup === 60 || input.bup === 65
      ? input.bup
      : input.defaultBup ?? 60;

  const tmtPensiun = tanggalLahir ? computeTmtPensiun(tanggalLahir, bup) : '';
  const usiaSaatIni = tanggalLahir ? diffCalendarYMD(tanggalLahir, refDate) : null;

  let sisaMenjelangPensiun: DurationYMD | null = null;
  let isSudahPensiun = false;
  let urgency: RetirementUrgency = 'unknown';

  if (tmtPensiun) {
    if (refDate >= tmtPensiun) {
      isSudahPensiun = true;
      urgency = 'lewat';
      sisaMenjelangPensiun = diffCalendarYMD(tmtPensiun, refDate);
    } else {
      sisaMenjelangPensiun = diffCalendarYMD(refDate, tmtPensiun);
      const remMonths = sisaMenjelangPensiun?.totalMonths ?? 999;
      if (remMonths <= 12) urgency = 'segera';
      else if (remMonths <= 36) urgency = 'menengah';
      else urgency = 'panjang';
    }
  }

  // 2. TMT CPNS / PNS resolution
  let tmtCpnsResolved = '';
  let tmtCpnsSource: AsnCalculationResult['tmtCpnsSource'] = 'kosong';
  if (input.tmtCpns && isValidIsoDate(input.tmtCpns)) {
    tmtCpnsResolved = input.tmtCpns;
    tmtCpnsSource = 'cpns';
  } else if (input.tmtPns && isValidIsoDate(input.tmtPns)) {
    tmtCpnsResolved = input.tmtPns;
    tmtCpnsSource = 'pns';
  } else if (nipInfo.tmtPengangkatan) {
    tmtCpnsResolved = nipInfo.tmtPengangkatan;
    tmtCpnsSource = 'nip';
  }

  const tmtPns = input.tmtPns && isValidIsoDate(input.tmtPns) ? input.tmtPns : '';
  const tmtGolonganTerakhir =
    input.tmtGolonganTerakhir && isValidIsoDate(input.tmtGolonganTerakhir)
      ? input.tmtGolonganTerakhir
      : '';

  const pmkTahun = Math.max(0, Math.floor(input.pmkTahun ?? 0));
  const pmkBulan = Math.max(0, Math.floor(input.pmkBulan ?? 0));

  // Effective end date for active service (if past retirement, cap at tmtPensiun for service history clarity, or refDate)
  const effectiveServiceEnd =
    tmtPensiun && refDate > tmtPensiun ? tmtPensiun : refDate;

  // 3. Masa Kerja PNS (sejak TMT CPNS + PMK hingga tanggal acuan / pensiun)
  let masaKerjaPns: DurationYMD | null = null;
  if (tmtCpnsResolved && tmtCpnsResolved <= effectiveServiceEnd) {
    masaKerjaPns = addYearsMonthsToDuration(
      diffCalendarYMD(tmtCpnsResolved, effectiveServiceEnd),
      pmkTahun,
      pmkBulan
    );
  }

  // 4. Masa Kerja Kepangkatan Terakhir (sejak TMT Golongan/Pangkat Terakhir hingga tanggal acuan)
  let masaKerjaKepangkatanTerakhir: DurationYMD | null = null;
  if (tmtGolonganTerakhir && tmtGolonganTerakhir <= effectiveServiceEnd) {
    masaKerjaKepangkatanTerakhir = diffCalendarYMD(tmtGolonganTerakhir, effectiveServiceEnd);
  }

  // 5. Masa Kerja Golongan (MKG)
  let masaKerjaGolongan: DurationYMD | null = null;
  let masaKerjaGolonganSource: AsnCalculationResult['masaKerjaGolonganSource'] = 'kosong';
  const hasMkgSk =
    (typeof input.mkgSkTahun === 'number' && !Number.isNaN(input.mkgSkTahun)) ||
    (typeof input.mkgSkBulan === 'number' && !Number.isNaN(input.mkgSkBulan));

  if (tmtGolonganTerakhir && hasMkgSk && tmtGolonganTerakhir <= effectiveServiceEnd) {
    const baseDiff = diffCalendarYMD(tmtGolonganTerakhir, effectiveServiceEnd);
    masaKerjaGolongan = addYearsMonthsToDuration(
      baseDiff,
      Math.max(0, Math.floor(input.mkgSkTahun ?? 0)),
      Math.max(0, Math.floor(input.mkgSkBulan ?? 0))
    );
    masaKerjaGolonganSource = 'sk-terakhir';
  } else if (masaKerjaPns) {
    masaKerjaGolongan = masaKerjaPns;
    masaKerjaGolonganSource = 'estimasi-cpns';
  }

  // 6. Masa Kerja Pensiun (sejak TMT CPNS + PMK hingga TMT Pensiun)
  let masaKerjaPensiun: DurationYMD | null = null;
  if (tmtCpnsResolved && tmtPensiun && tmtCpnsResolved <= tmtPensiun) {
    masaKerjaPensiun = addYearsMonthsToDuration(
      diffCalendarYMD(tmtCpnsResolved, tmtPensiun),
      pmkTahun,
      pmkBulan
    );
  }

  // Optional projection of MKG at retirement
  let proyeksiMkgPensiun: DurationYMD | null = null;
  if (tmtGolonganTerakhir && tmtPensiun && hasMkgSk && tmtGolonganTerakhir <= tmtPensiun) {
    proyeksiMkgPensiun = addYearsMonthsToDuration(
      diffCalendarYMD(tmtGolonganTerakhir, tmtPensiun),
      Math.max(0, Math.floor(input.mkgSkTahun ?? 0)),
      Math.max(0, Math.floor(input.mkgSkBulan ?? 0))
    );
  }

  return {
    tanggalLahir,
    tanggalLahirSource,
    bup,
    tmtPensiun,
    usiaSaatIni,
    sisaMenjelangPensiun,
    isSudahPensiun,
    urgency,
    tmtCpnsResolved,
    tmtCpnsSource,
    tmtPns,
    golongan: (input.golongan ?? '').trim(),
    tmtGolonganTerakhir,
    masaKerjaPns,
    masaKerjaKepangkatanTerakhir,
    masaKerjaGolongan,
    masaKerjaGolonganSource,
    masaKerjaPensiun,
    proyeksiMkgPensiun,
  };
}

export function isKepalaSekolahAsn(item: ProfilSekolahItem): boolean {
  const hasNameOrNip = Boolean(item.namaKepalaSekolah.trim() || item.nipKepalaSekolah.trim());
  if (!hasNameOrNip) return false;
  if (item.golonganJabatan.trim().toLowerCase() === 'non asn') return false;
  const digits = item.nipKepalaSekolah.replace(/\D/g, '');
  if (digits.length >= 8) return true;
  return item.golonganJabatan.trim().length > 0 && item.golonganJabatan.trim() !== 'Non ASN';
}

export function collectUnifiedAsnRecords(
  profilSekolahList: ProfilSekolahItem[],
  profilGuruList: ProfilGuruItem[],
  profilTendikList: ProfilTendikItem[],
  referenceDateIso: string = getTodayIso()
): UnifiedAsnRecord[] {
  const records: UnifiedAsnRecord[] = [];
  const seenPengawas = new Set<string>();

  // 1. Kepala Sekolah & Pengawas from Profil Sekolah
  for (const s of profilSekolahList) {
    if (isKepalaSekolahAsn(s)) {
      records.push({
        uid: `ks-${s.id}`,
        sourceId: s.id,
        category: 'Kepala Sekolah',
        nama: s.namaKepalaSekolah.trim() || '(Belum diisi)',
        nip: s.nipKepalaSekolah.trim(),
        unitKerja: s.namaSekolah,
        jabatan: 'Kepala Sekolah',
        statusJabatan: s.statusKepalaSekolah?.trim() || undefined,
        calc: calculateAsnMetrics(
          {
            nip: s.nipKepalaSekolah,
            tanggalLahir: s.kepsekTanggalLahir,
            bup: s.kepsekBup,
            defaultBup: 60,
            tmtCpns: s.kepsekTmtCpns,
            tmtPns: s.kepsekTmtPns,
            golongan: s.golonganJabatan,
            tmtGolonganTerakhir: s.kepsekTmtGolongan,
            mkgSkTahun: s.kepsekMkgSkTahun,
            mkgSkBulan: s.kepsekMkgSkBulan,
            pmkTahun: s.kepsekPmkTahun,
            pmkBulan: s.kepsekPmkBulan,
          },
          referenceDateIso
        ),
        rawSekolah: s,
      });
    }

    const pengawasName = s.namaPengawas.trim();
    const pengawasNip = s.nipPengawas.trim();
    const pengawasDigits = pengawasNip.replace(/\D/g, '');
    if ((pengawasName || pengawasNip) && pengawasDigits.length >= 8) {
      const dedupeKey = pengawasDigits || pengawasName.toLowerCase();
      if (!seenPengawas.has(dedupeKey)) {
        seenPengawas.add(dedupeKey);
        records.push({
          uid: `pw-${dedupeKey}`,
          sourceId: s.id,
          category: 'Pengawas',
          nama: pengawasName || '(Pengawas Pembina)',
          nip: pengawasNip,
          unitKerja: s.gugus ? `Korwil Selaawi (${s.gugus})` : 'Korwil Kec. Selaawi',
          jabatan: 'Pengawas Sekolah',
          calc: calculateAsnMetrics(
            {
              nip: pengawasNip,
              defaultBup: 60,
            },
            referenceDateIso
          ),
          rawSekolah: s,
        });
      }
    }
  }

  // 2. Guru ASN
  for (const g of profilGuruList) {
    if (g.status !== 'ASN') continue;
    records.push({
      uid: `gr-${g.id}`,
      sourceId: g.id,
      category: 'Guru',
      nama: g.nama,
      nip: g.nip,
      unitKerja: g.asalSekolah?.trim() || g.jenisPtk || 'Guru SD',
      jabatan: g.jenisPtk || 'Guru',
      calc: calculateAsnMetrics(
        {
          nip: g.nip,
          tempatTanggalLahir: g.tempatTanggalLahir,
          tanggalLahir: g.tanggalLahir,
          bup: g.bup,
          defaultBup: 60,
          tmtCpns: g.tmtCpns,
          tmtPns: g.tmtPns,
          golongan: g.golongan,
          tmtGolonganTerakhir: g.tmtGolonganTerakhir,
          mkgSkTahun: g.mkgSkTahun,
          mkgSkBulan: g.mkgSkBulan,
          pmkTahun: g.pmkTahun,
          pmkBulan: g.pmkBulan,
        },
        referenceDateIso
      ),
      rawGuru: g,
    });
  }

  // 3. Tendik ASN
  for (const t of profilTendikList) {
    if (t.status !== 'ASN') continue;
    records.push({
      uid: `td-${t.id}`,
      sourceId: t.id,
      category: 'Tendik',
      nama: t.nama,
      nip: t.nip,
      unitKerja: t.asalSekolah?.trim() || t.jenisPtk || 'Tenaga Kependidikan',
      jabatan: t.jenisPtk || 'Tenaga Administrasi',
      calc: calculateAsnMetrics(
        {
          nip: t.nip,
          tempatTanggalLahir: t.tempatTanggalLahir,
          tanggalLahir: t.tanggalLahir,
          bup: t.bup,
          defaultBup: suggestDefaultBup(t.jenisPtk),
          tmtCpns: t.tmtCpns,
          tmtPns: t.tmtPns,
          golongan: t.golongan,
          tmtGolonganTerakhir: t.tmtGolonganTerakhir,
          mkgSkTahun: t.mkgSkTahun,
          mkgSkBulan: t.mkgSkBulan,
          pmkTahun: t.pmkTahun,
          pmkBulan: t.pmkBulan,
        },
        referenceDateIso
      ),
      rawTendik: t,
    });
  }

  // Sort by nearest upcoming retirement (or passed retirement first)
  return records.sort((a, b) => {
    const aTmt = a.calc.tmtPensiun || '9999-12-31';
    const bTmt = b.calc.tmtPensiun || '9999-12-31';
    if (aTmt !== bTmt) return aTmt.localeCompare(bTmt);
    return a.nama.localeCompare(b.nama);
  });
}
