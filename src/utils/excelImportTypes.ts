import type {
  AgendaItem,
  BupOption,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SuratItem,
} from '../types/finance';
import type {
  MonthKey,
  RekapPemasukanItem,
  RekapPembayaranKoranRow,
  RekapPenerimaanSdRow,
  RekapPengeluaranItem,
} from './rekapKoranStorage';

export type ExcelImportTarget =
  | 'dashboard-agenda'
  | 'administrasi-surat'
  | 'daftar1-siswa'
  | 'daftar1-guru'
  | 'daftar1-tendik'
  | 'profil-sekolah'
  | 'profil-guru'
  | 'profil-tendik'
  | 'masa-pensiun'
  | 'keuangan-rincian'
  | 'keuangan-penerimaan-sd'
  | 'keuangan-pembayaran-koran';

export type ExcelImportMode = 'merge' | 'replace';

export interface MasaPensiunImportRow {
  kategori: 'Kepala Sekolah' | 'Guru ASN' | 'Tendik ASN';
  nama: string;
  nip: string;
  unitKerja: string;
  tanggalLahir?: string;
  bup?: BupOption;
  tmtCpns?: string;
  tmtPns?: string;
  golongan?: string;
  tmtGolonganTerakhir?: string;
  mkgSkTahun?: number;
  mkgSkBulan?: number;
  pmkTahun?: number;
  pmkBulan?: number;
}

export interface KeuanganRincianImportPayload {
  tahun?: number;
  pemasukan: Array<Omit<RekapPemasukanItem, 'id'>>;
  pengeluaran: Array<Omit<RekapPengeluaranItem, 'id'>>;
}

export type MonthlyProvidedMap = Record<MonthKey, boolean>;

export interface RekapPenerimaanSdImportMeta {
  tarifProvided: boolean;
  ketProvided: boolean;
  bulanProvided: MonthlyProvidedMap;
}

export interface RekapPembayaranKoranImportMeta {
  petugasProvided: boolean;
  tarifProvided: boolean;
  ketProvided: boolean;
  bulanProvided: MonthlyProvidedMap;
}

export type ExcelImportResult =
  | {
      target: 'dashboard-agenda';
      rows: Array<Omit<AgendaItem, 'id' | 'createdAt'>>;
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | {
      target: 'administrasi-surat';
      rows: Array<Omit<SuratItem, 'id'>>;
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | { target: 'daftar1-siswa'; rows: Omit<Daftar1SiswaItem, 'id'>[]; sheetName: string }
  | { target: 'daftar1-guru'; rows: Omit<Daftar1GuruItem, 'id'>[]; sheetName: string }
  | { target: 'daftar1-tendik'; rows: Omit<Daftar1Item, 'id'>[]; sheetName: string }
  | {
      target: 'profil-sekolah';
      rows: Omit<ProfilSekolahItem, 'id'>[];
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | {
      target: 'profil-guru';
      rows: Omit<ProfilGuruItem, 'id'>[];
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | {
      target: 'profil-tendik';
      rows: Omit<ProfilTendikItem, 'id'>[];
      presentFields?: Array<Record<string, boolean>>;
      sheetName: string;
    }
  | { target: 'masa-pensiun'; rows: MasaPensiunImportRow[]; sheetName: string }
  | { target: 'keuangan-rincian'; payload: KeuanganRincianImportPayload; sheetName: string }
  | {
      target: 'keuangan-penerimaan-sd';
      tahun?: number;
      rows: Array<Omit<RekapPenerimaanSdRow, 'id'>>;
      rowMeta?: RekapPenerimaanSdImportMeta[];
      sheetName: string;
    }
  | {
      target: 'keuangan-pembayaran-koran';
      tahun?: number;
      rows: Array<Omit<RekapPembayaranKoranRow, 'id'>>;
      rowMeta?: RekapPembayaranKoranImportMeta[];
      sheetName: string;
    };
