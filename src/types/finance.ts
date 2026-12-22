export type TransactionType = 'masuk' | 'keluar';

export type ActiveView =
  | 'dashboard'
  | 'administrasi'
  | 'kepegawaian'
  | 'keuangan'
  | 'pengaturan';

export type AdministrasiTab = 'surat' | 'daftar-1' | 'rapat' | 'rekap-pembayaran';

export type KepegawaianTab =
  | 'profil-sekolah'
  | 'profil-guru'
  | 'profil-tendik'
  | 'masa-pensiun'
  | 'persetujuan-data';

export type KeuanganTab =
  | 'rekap-keseluruhan'
  | 'rekap-penerimaan-sd'
  | 'rekap-pembayaran-koran';

export type SettingsTab = 'pengaturan-umum' | 'panduan-bantuan';

export type TypeFilter = 'semua' | TransactionType;

export type ThemeMode = 'light' | 'dark';

export interface SuratItem {
  id: string;
  nomorSurat: string;
  tanggal: string; // YYYY-MM-DD
  jenis: 'keluar' | 'masuk';
  tujuanPengirim: string;
  perihal: string;
  lampiran: string;
  isiRingkas: string;
  schoolName?: string;
}

export type RapatStatus = 'terjadwal' | 'selesai' | 'dibatalkan';

export interface RapatItem {
  id: string;
  tanggal: string; // YYYY-MM-DD
  waktuMulai: string;
  waktuSelesai: string;
  judul: string;
  tempat: string;
  linkDrive: string;
  pimpinan?: string;
  notulis?: string;
  peserta?: string;
  agenda?: string;
  notulen?: string;
  tindakLanjut?: string;
  status?: RapatStatus;
  schoolName?: string;
}

export type Daftar1SchoolStatus = 'N' | 'S';

export interface GenderCount {
  l: number;
  p: number;
}

export interface AsnNonAsnCount {
  asn: GenderCount;
  nonAsn: GenderCount;
}

export type Daftar1Category = 'siswa' | 'guru' | 'tendik';

export interface PengawasSigner {
  nama: string;
  nip: string;
}

export interface Daftar1SiswaItem {
  id: string;
  namaSekolah: string;
  statusSekolah: Daftar1SchoolStatus;
  npsn: string;
  noIzinOperasional: string;
  thPendirian: string;
  bulan?: string;
  tahun?: string;
  tanggalInput?: string;
  kelasJenisKelamin: {
    k1: GenderCount;
    k2: GenderCount;
    k3: GenderCount;
    k4: GenderCount;
    k5: GenderCount;
    k6: GenderCount;
  };
  usia: {
    kurang7: GenderCount;
    u8: GenderCount;
    u9: GenderCount;
    u10: GenderCount;
    u11: GenderCount;
    lebih12: GenderCount;
  };
  agama: {
    islam: GenderCount;
    kristen: GenderCount;
    katolik: GenderCount;
    hindu: GenderCount;
    budha: GenderCount;
    konghucu: GenderCount;
    lainnya: GenderCount;
  };
  lulusanThSebelumnya: GenderCount;
  melanjutkan: GenderCount;
  keluar: {
    mutasi: GenderCount;
    putusSekolah: GenderCount;
    wafat: GenderCount;
    dikeluarkan: GenderCount;
  };
  abk: {
    kurang7: GenderCount;
    u7_12: GenderCount;
    lebih12: GenderCount;
  };
  rombel: {
    r1: number;
    r2: number;
    r3: number;
    r4: number;
    r5: number;
    r6: number;
  };
}

export interface Daftar1GuruItem {
  id: string;
  namaSekolah: string;
  statusSekolah: Daftar1SchoolStatus;
  npsn: string;
  bulan?: string;
  tahun?: string;
  tanggalInput?: string;
  statusAsn: {
    paruhWaktu: GenderCount;
    ix: GenderCount;
    x: GenderCount;
    gol1: GenderCount;
    gol2: GenderCount;
    gol3: GenderCount;
    gol4: GenderCount;
  };
  statusNonAsn: {
    gbdtProv: GenderCount;
    tkk: GenderCount;
    gty: GenderCount;
    gttHonorer: GenderCount;
  };
  agama: {
    islam: GenderCount;
    kristen: GenderCount;
    katolik: GenderCount;
    hindu: GenderCount;
    budha: GenderCount;
    konghucu: GenderCount;
    lainnya: GenderCount;
  };
  jenisPtk: {
    guruKelas: AsnNonAsnCount;
    pai: AsnNonAsnCount;
    pjok: AsnNonAsnCount;
    bidStudiLainnya: AsnNonAsnCount;
  };
  pendidikan: {
    sma: AsnNonAsnCount;
    d2: AsnNonAsnCount;
    d3: AsnNonAsnCount;
    d4s1: AsnNonAsnCount;
    s2: AsnNonAsnCount;
    s3: AsnNonAsnCount;
  };
  sertifikasi: {
    guruKelas: AsnNonAsnCount;
    pai: AsnNonAsnCount;
    pjok: AsnNonAsnCount;
    bidStudiLainnya: AsnNonAsnCount;
  };
}

export interface Daftar1Item {
  id: string;
  namaSekolah: string;
  statusSekolah: Daftar1SchoolStatus;
  npsn: string;
  bulan?: string;
  tahun?: string;
  tanggalInput?: string;
  statusAsn: {
    paruhWaktu: GenderCount;
    gol1: GenderCount;
    gol2: GenderCount;
    gol3: GenderCount;
    gol4: GenderCount;
  };
  statusNonAsn: {
    tkk: GenderCount;
    pty: GenderCount;
    pttHonorer: GenderCount;
  };
  agama: {
    islam: GenderCount;
    kristen: GenderCount;
    katolik: GenderCount;
    hindu: GenderCount;
    budha: GenderCount;
    konghucu: GenderCount;
    lainnya: GenderCount;
  };
  jenisPtk: {
    tenagaAdministrasi: AsnNonAsnCount;
    penjaga: AsnNonAsnCount;
    pustakawan: AsnNonAsnCount;
    operator: AsnNonAsnCount;
  };
  pendidikan: {
    sd: AsnNonAsnCount;
    smp: AsnNonAsnCount;
    sma: AsnNonAsnCount;
    d2: AsnNonAsnCount;
    d3: AsnNonAsnCount;
    d4s1: AsnNonAsnCount;
    s2: AsnNonAsnCount;
    s3: AsnNonAsnCount;
  };
}

export interface Transaction {
  id: string;
  tanggal: string; // YYYY-MM-DD
  jenis: TransactionType;
  kategori: string;
  sekolah?: string;
  media?: string;
  keterangan: string;
  nominal: number;
  selectedMonthKeys?: string[];
}

export interface TransactionDraft {
  id?: string;
  tanggal: string;
  jenis: TransactionType;
  kategori: string;
  sekolah?: string;
  media?: string;
  keterangan: string;
  nominal: string;
}

export interface SchoolItem {
  nama: string;
  nominal: number;
}

export interface MediaItem {
  nama: string;
  nominal: number;
}

export interface CategoryConfig {
  masuk: string[];
  keluar: string[];
}

export const DEFAULT_CATEGORIES: CategoryConfig = {
  masuk: ['Gaji / Honor', 'Iuran', 'Sumbangan', 'Lainnya'],
  keluar: ['Operasional', 'Konsumsi', 'Transportasi', 'Perlengkapan', 'Lainnya'],
};

export type AgendaCategory = 'Administrasi' | 'Keuangan' | 'Rapat' | 'Lainnya';

export interface AgendaItem {
  id: string;
  tanggal: string; // YYYY-MM-DD
  waktu: string; // HH:mm atau kosong
  judul: string;
  kategori: AgendaCategory;
  catatan: string;
  selesai: boolean;
  createdAt: string;
  schoolName?: string;
}

export type ActivityModule =
  | 'keuangan'
  | 'surat'
  | 'daftar-1'
  | 'rapat'
  | 'kepegawaian'
  | 'agenda'
  | 'pengaturan';

export interface ActivityLogItem {
  id: string;
  timestamp: string; // ISO string
  module: ActivityModule;
  dataType?: string;
  inputDate?: string; // YYYY-MM-DD
  action: string;
  detail: string;
  schoolName?: string;
}

export interface DashboardNoteItem {
  id: string;
  judul: string;
  isi: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  schoolName?: string;
}

export type KepegawaianStatus = 'ASN' | 'Non ASN';

export type BupOption = 58 | 60 | 65;

export interface ProfilSekolahItem {
  id: string;
  namaSekolah: string;
  npsn: string;
  status: 'Negeri' | 'Swasta';
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  statusKepalaSekolah?: string;
  golonganJabatan: string;
  gugus: string;
  namaPengawas: string;
  nipPengawas: string;
  alamat: string;
  kepsekTanggalLahir?: string;
  kepsekBup?: BupOption;
  kepsekTmtCpns?: string;
  kepsekTmtPns?: string;
  kepsekTmtGolongan?: string;
  kepsekMkgSkTahun?: number;
  kepsekMkgSkBulan?: number;
  kepsekPmkTahun?: number;
  kepsekPmkBulan?: number;
}

export interface ProfilGuruItem {
  id: string;
  nama: string;
  nip: string;
  asalSekolah?: string;
  tempatTanggalLahir: string;
  status: KepegawaianStatus;
  agama: string;
  jenisPtk: string;
  pendidikanTerakhir: string;
  tahunSertifikasi: string;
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

export interface ProfilTendikItem {
  id: string;
  nama: string;
  nip: string;
  asalSekolah?: string;
  tempatTanggalLahir: string;
  status: KepegawaianStatus;
  agama: string;
  jenisPtk: string;
  pendidikanTerakhir: string;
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

