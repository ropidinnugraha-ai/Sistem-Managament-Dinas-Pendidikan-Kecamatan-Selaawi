import {
  ADMINISTRASI_SUBMENUS,
  KEPEGAWAIAN_SUBMENUS,
  KEUANGAN_SUBMENUS,
  NAV_ITEMS,
  SETTINGS_SUBMENUS,
} from '../components/navItems';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
  SettingsTab,
} from '../types/finance';
import { BUP_OPTIONS, GOLONGAN_ASN_OPTIONS } from './asnCalculations';
import { AVAILABLE_REKAP_YEARS, MONTH_FULL_LABELS, MONTH_KEYS } from './rekapKoranStorage';

export const GUIDE_SNAPSHOT_STORAGE_KEY = 'selaawi_guide_snapshot_v1';

export type GuideTargetRoute =
  | { view: 'dashboard' }
  | { view: 'administrasi'; tab: AdministrasiTab }
  | { view: 'kepegawaian'; tab: KepegawaianTab }
  | { view: 'keuangan'; tab: KeuanganTab }
  | { view: 'pengaturan'; tab: SettingsTab };

export interface GuideChapter {
  id: string;
  moduleId: ActiveView;
  submenuId?: string;
  featureVersionTag: string;
  title: string;
  routeLabel: string;
  targetRoute: GuideTargetRoute;
  purpose: string;
  steps: string[];
  tips: string[];
  liveSpecs?: string[];
  isAutoDiscovered?: boolean;
}

export interface GuideModuleSection {
  id: ActiveView;
  title: string;
  subtitle: string;
  overview: string;
  chapters: GuideChapter[];
}

export interface GuideChangelogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  moduleId: ActiveView;
  moduleLabel: string;
  title: string;
  description: string;
  relatedChapterIds: string[];
  source: 'system-release' | 'auto-detected';
}

export interface GuideFaqItem {
  id: string;
  moduleId: ActiveView;
  question: string;
  answer: string;
}

export interface GuideSnapshotState {
  featureFingerprints: Record<string, string>;
  submenuIdsSnapshot: string[];
  autoDetectedLogs: GuideChangelogEntry[];
  unreadChapterIds: string[];
  lastSyncedAt: string;
}

export interface LiveSystemSpecsSummary {
  totalMenus: number;
  totalSubmenus: number;
  golonganAsnCount: number;
  bupOptionsCount: number;
  rekapYearsLabel: string;
  monthCount: number;
}

export function getLiveSystemSpecsSummary(): LiveSystemSpecsSummary {
  const totalSubmenus =
    ADMINISTRASI_SUBMENUS.length +
    KEPEGAWAIAN_SUBMENUS.length +
    KEUANGAN_SUBMENUS.length +
    SETTINGS_SUBMENUS.length;

  const firstYear = AVAILABLE_REKAP_YEARS[0];
  const lastYear = AVAILABLE_REKAP_YEARS[AVAILABLE_REKAP_YEARS.length - 1];

  return {
    totalMenus: NAV_ITEMS.length,
    totalSubmenus,
    golonganAsnCount: GOLONGAN_ASN_OPTIONS.length,
    bupOptionsCount: BUP_OPTIONS.length,
    rekapYearsLabel:
      firstYear === lastYear ? `${firstYear}` : `${firstYear}–${lastYear}`,
    monthCount: MONTH_KEYS.length,
  };
}

const BASE_GUIDE_MODULES: GuideModuleSection[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    subtitle: 'Ringkasan utama, agenda harian & pemantauan pensiun ASN',
    overview:
      'Pusat kendali harian untuk memantau ringkasan surat, Daftar 1, kondisi keuangan koran, jadwal pensiun ASN, kalender kerja + hari libur nasional, catatan cepat, dan log aktivitas.',
    chapters: [
      {
        id: 'dashboard-ringkasan',
        moduleId: 'dashboard',
        featureVersionTag: '2026.12.13-v3',
        title: 'Ringkasan Data Utama, Kalender Otomatis & Riwayat Aktivitas Lengkap',
        routeLabel: 'Dashboard → Ringkasan Kerja, Kalender & Riwayat Aktivitas',
        targetRoute: { view: 'dashboard' },
        purpose:
          'Menampilkan statistik real-time Surat, Daftar 1, Rekap Keuangan, Kalender Agenda yang otomatis mencatat seluruh input Keuangan & Administrasi pada tanggalnya, serta Riwayat Aktivitas lengkap berlabel tipe data.',
        steps: [
          'Buka menu Dashboard dari bilah navigasi atas untuk melihat seluruh ringkasan modul dalam satu layar.',
          'Gunakan tombol "Ringkas" atau "Tampilkan" di pojok tiap bagian Dashboard (atau tombol "Ringkas Semua" / "Bentangkan Semua" di kanan atas) untuk menyederhanakan tampilan.',
          'Klik tanggal pada Kalender untuk memeriksa agenda serta panel "3. Catatan Keuangan & Administrasi" yang otomatis menghimpun Penerimaan SD, Pembayaran Koran, Rincian Pemasukan/Pengeluaran, Kas, Surat Masuk/Keluar, dan Daftar 1 sesuai tanggal inputnya.',
          'Klik baris catatan pada panel Kalender untuk langsung membuka modul Keuangan atau Administrasi terkait.',
          'Tinjau bagian "Riwayat Aktivitas" di bawah untuk melihat seluruh pencatatan Keuangan dan Administrasi sesuai tipe data yang diinput, lengkap dengan filter Semua, Keuangan, Administrasi, Surat, Daftar 1, Kepegawaian, dan Agenda.',
        ],
        tips: [
          'Setiap pencatatan baru di Rekap Keuangan, Surat, maupun Daftar 1 (Siswa, Guru, Tendik) langsung bertanda di Kalender dan tercatat ke Riwayat Aktivitas sesuai tipe data serta tanggal input.',
          'Pilihan bagian Dashboard yang diringkas otomatis tersimpan di browser sehingga tetap rapi saat halaman dibuka kembali.',
          'Gunakan panel Catatan Manual untuk menyimpan memo bebas dan menyematkan (Pin) pengingat penting.',
        ],
      },
      {
        id: 'dashboard-pensiun',
        moduleId: 'dashboard',
        featureVersionTag: '2026.12.09-v1',
        title: 'Pengingat Pensiun ASN Otomatis',
        routeLabel: 'Dashboard → Pengingat Pensiun ASN',
        targetRoute: { view: 'dashboard' },
        purpose:
          'Memberikan peringatan dini bagi ASN yang sudah memasuki Batas Usia Pensiun (BUP) atau akan pensiun dalam 12 bulan ke depan.',
        steps: [
          'Periksa tiga angka ringkasan: Total ASN Terdata, Sudah Masuk BUP, dan Pensiun ≤ 12 Bulan.',
          'Tinjau daftar pegawai yang tampil beserta unit kerja, golongan, TMT Pensiun, dan sisa waktu menjelang pensiun.',
          'Klik tombol "Kelola Masa Pensiun" di pojok kanan panel untuk membuka tabel perhitungan lengkap di menu Kepegawaian.',
        ],
        tips: [
          'Untuk Kepala Sekolah, pengingat ini otomatis hanya menghitung Kepala Sekolah berstatus Depinitip (Plt. dikecualikan agar tidak dobel hitung dengan profil guru).',
          'Pastikan NIP 18 digit atau Tanggal Lahir terisi agar TMT Pensiun terhitung akurat.',
        ],
      },
    ],
  },
  {
    id: 'administrasi',
    title: 'Administrasi',
    subtitle: 'Arsip surat masuk/keluar & rekapitulasi bulanan Daftar 1',
    overview:
      'Mengelola persuratan resmi kedinasan serta laporan bulanan Daftar 1 (Siswa, Guru, dan Tenaga Kependidikan) tingkat kecamatan dengan pembekuan kolom agar mudah dibaca.',
    chapters: [
      {
        id: 'admin-surat',
        moduleId: 'administrasi',
        submenuId: 'surat',
        featureVersionTag: '2026.12.01-v1',
        title: 'Administrasi Surat Masuk & Keluar',
        routeLabel: 'Administrasi → Surat',
        targetRoute: { view: 'administrasi', tab: 'surat' },
        purpose:
          'Mencatat, mencari, memfilter, dan mencetak arsip Surat Masuk dan Surat Keluar beserta nomor surat, tujuan/pengirim, perihal, dan lampiran.',
        steps: [
          'Buka Administrasi → Surat lalu klik tombol tambah surat untuk mencatat surat baru.',
          'Pilih jenis surat (Masuk atau Keluar), isi Nomor Surat, Tanggal, Tujuan/Pengirim, Perihal, Lampiran, dan Ringkasan Isi.',
          'Gunakan kotak pencarian atau filter jenis surat untuk menemukan arsip lama dengan cepat.',
          'Gunakan tombol Ubah atau Hapus pada baris surat jika ada revisi data.',
        ],
        tips: [
          'Setiap surat yang dicatat langsung memperbarui angka ringkasan Surat di Dashboard.',
        ],
      },
      {
        id: 'admin-daftar1',
        moduleId: 'administrasi',
        submenuId: 'daftar-1',
        featureVersionTag: '2026.12.13-v2',
        title: 'Daftar 1 Bulanan (Siswa, Guru & Tendik)',
        routeLabel: 'Administrasi → Daftar 1',
        targetRoute: { view: 'administrasi', tab: 'daftar-1' },
        purpose:
          'Menyusun rekap statistik bulanan sekolah (Siswa per kelas/usia/agama/ABK/rombel, Guru ASN/Non-ASN/mapel, dan Tendik) beserta Tanggal Input yang otomatis tersinkron ke Kalender dan Riwayat Aktivitas Dashboard.',
        steps: [
          'Pilih sub-tab kategori yang diinginkan: Siswa, Guru, atau Tendik, serta pilih periode Bulan, Tahun, dan Tanggal Input.',
          'Klik tombol "Isi Template Sekolah" untuk memuat seluruh sekolah binaan, atau gunakan "Salin Bulan Lalu" untuk menyalin data periode sebelumnya.',
          'Saat menggeser tabel ke samping, kolom identitas sekolah (No, Nama Sekolah, Status, NPSN, dll.) tetap diam di kiri; saat digeser ke atas/bawah, judul kolom tetap menempel di atas.',
          'Klik baris atau tombol Detail/Edit untuk mengisi rincian angka L/P atau menyesuaikan Tanggal Input, lalu ekspor ke Excel atau PDF bila diperlukan.',
        ],
        tips: [
          'Setiap entri Daftar 1 Siswa, Guru, maupun Tendik otomatis muncul pada Kalender Dashboard sesuai Tanggal Input dan tercatat di Riwayat Aktivitas.',
          'Data sekolah yang ditambahkan dari Profil Sekolah dapat disinkronkan ke Daftar 1 melalui manajemen data induk sekolah.',
          'Anda juga dapat mengimpor file rekap Daftar 1 (.xlsx) secara massal lewat menu Pengaturan → Impor Data Excel.',
        ],
      },
    ],
  },
  {
    id: 'kepegawaian',
    title: 'Kepegawaian',
    subtitle: 'Profil Sekolah, Profil Guru, Profil Tendik & Masa Kerja Pensiun ASN',
    overview:
      'Basis data kepegawaian kecamatan untuk mendata satuan pendidikan, guru, dan tenaga kependidikan, lengkap dengan Asal Sekolah, Template Excel siap unduh, dan Kalkulator Masa Kerja & Pensiun ASN.',
    chapters: [
      {
        id: 'kepeg-sekolah',
        moduleId: 'kepegawaian',
        submenuId: 'profil-sekolah',
        featureVersionTag: '2026.12.09-v1',
        title: 'Profil Sekolah & Data Kepala Sekolah',
        routeLabel: 'Kepegawaian → Profil Sekolah',
        targetRoute: { view: 'kepegawaian', tab: 'profil-sekolah' },
        purpose:
          'Mendata identitas sekolah (NPSN, Status Negeri/Swasta, Gugus, Alamat), Kepala Sekolah (Nama, NIP, Status Depinitip/Plt., Golongan/Jabatan), Pengawas Pembina, serta TMT kepegawaian.',
        steps: [
          'Klik "Tambah Profil Sekolah" untuk menambah data baru atau klik ikon Edit pada baris sekolah yang sudah ada.',
          'Pada kolom Status Kepala Sekolah, pilih "Depinitip" atau "Plt." sesuai SK terbaru.',
          'Pada kolom Golongan/Jabatan, pilih pangkat/golongan ASN (IX/X PPPK hingga IV/e Pembina Utama) atau "Non ASN".',
          'Klik "Template Excel" untuk mengunduh format .xlsx resmi jika ingin mengisi banyak sekolah sekaligus lalu mengimpornya di menu Pengaturan.',
        ],
        tips: [
          'Perubahan nama sekolah atau tarif ikut diselaraskan dengan master data sekolah di Keuangan dan Daftar 1.',
          'Gunakan tombol Detail (ikon mata) untuk melihat ringkasan lengkap sekolah dan riwayat TMT Kepala Sekolah.',
        ],
        liveSpecs: [
          `Pilihan Golongan/Jabatan ASN aktif: ${GOLONGAN_ASN_OPTIONS.length} golongan (termasuk IX : PPPK, X : PPPK, III/a–IV/e) + Non ASN`,
          'Status Kepala Sekolah: Depinitip · Plt.',
        ],
      },
      {
        id: 'kepeg-guru',
        moduleId: 'kepegawaian',
        submenuId: 'profil-guru',
        featureVersionTag: '2026.12.09-v1',
        title: 'Profil Guru & Asal Sekolah',
        routeLabel: 'Kepegawaian → Profil Guru',
        targetRoute: { view: 'kepegawaian', tab: 'profil-guru' },
        purpose:
          'Mengelola biodata guru (ASN maupun Non-ASN), Asal Sekolah/Unit Kerja, Jenis PTK, Pendidikan Terakhir, Sertifikasi, serta TMT CPNS/Golongan untuk perhitungan pensiun.',
        steps: [
          'Klik "Tambah Data Guru" lalu isi Nama, NIP (18 digit untuk ASN), dan pilih Asal Sekolah / Unit Kerja dari daftar sekolah terpadu.',
          'Pilih Status (ASN / Non ASN), Jenis PTK, Pendidikan Terakhir, serta lengkapi Golongan, TMT CPNS, dan TMT Golongan.',
          'Gunakan filter Status dan filter "Semua Sekolah" di atas tabel untuk menyaring guru per unit kerja tertentu.',
          'Klik "Template Excel" untuk mengunduh format impor Guru yang sudah memuat kolom Asal Sekolah, Golongan, TMT CPNS, dan TMT Golongan.',
        ],
        tips: [
          'Jika NIP 18 digit diisi, aplikasi otomatis membaca Tanggal Lahir dan perkiraan TMT pengangkatan apabila belum diisi manual.',
          'Asal Sekolah yang diisi di sini otomatis tampil sebagai Unit Kerja pada submenu Masa Kerja & Pensiun.',
        ],
      },
      {
        id: 'kepeg-tendik',
        moduleId: 'kepegawaian',
        submenuId: 'profil-tendik',
        featureVersionTag: '2026.12.09-v1',
        title: 'Profil Tendik (Tenaga Kependidikan)',
        routeLabel: 'Kepegawaian → Profil Tendik',
        targetRoute: { view: 'kepegawaian', tab: 'profil-tendik' },
        purpose:
          'Mendata tenaga administrasi, operator sekolah, penjaga sekolah, maupun pustakawan lengkap dengan Asal Sekolah, Status ASN/Non ASN, dan masa kerja.',
        steps: [
          'Buka Kepegawaian → Profil Tendik lalu klik "Tambah Data Tendik".',
          'Isi identitas pegawai beserta pilihan Asal Sekolah / Unit Kerja dan Jenis PTK.',
          'Gunakan filter sekolah atau kotak pencarian untuk menemukan tenaga kependidikan tertentu, lalu ekspor ke Excel/PDF jika diperlukan.',
          'Unduh format terbaru melalui tombol "Template Excel" di bilah aksi tabel.',
        ],
        tips: [
          'Untuk Tendik ASN (misalnya Pelaksana/Administrasi/Penjaga), BUP bawaan disarankan 58 tahun dan tetap bisa disesuaikan per pegawai.',
        ],
      },
      {
        id: 'kepeg-pensiun',
        moduleId: 'kepegawaian',
        submenuId: 'masa-pensiun',
        featureVersionTag: '2026.12.08-v1',
        title: 'Masa Kerja & Pensiun ASN + Simulasi',
        routeLabel: 'Kepegawaian → Masa Kerja & Pensiun',
        targetRoute: { view: 'kepegawaian', tab: 'masa-pensiun' },
        purpose:
          'Menghitung otomatis Tanggal Lahir (dari NIP/TTL), TMT Pensiun berdasarkan BUP, sisa waktu menjelang pensiun, Masa Kerja Golongan (MKG), Masa Kerja PNS, Masa Kerja Pensiun, dan Masa Kerja Kepangkatan Terakhir.',
        steps: [
          'Buka Kepegawaian → Masa Kerja & Pensiun. Sistem otomatis menghimpun ASN dari Kepala Sekolah (khusus Depinitip), Pengawas, Guru ASN, dan Tendik ASN.',
          'Sesuaikan "Tanggal Acuan Hitung" jika ingin memproyeksikan masa kerja ke tanggal tertentu di masa depan.',
          'Klik ikon Edit pada baris ASN untuk melengkapi TMT CPNS, TMT PNS, TMT Golongan Terakhir, MKG SK Terakhir, PMK, atau BUP (58/60/65 Tahun).',
          'Gunakan tombol "Simulasi Hitung" untuk mencoba perhitungan masa kerja & pensiun tanpa mengubah data yang tersimpan.',
        ],
        tips: [
          'Kepala Sekolah berstatus Plt. otomatis tidak ditampilkan di daftar ini agar data Kepala Sekolah fokus pada pejabat Depinitip.',
          'Rumus TMT Pensiun ASN adalah tanggal 1 bulan berikutnya setelah ulang tahun ke-BUP.',
        ],
        liveSpecs: [
          `Opsi BUP tersedia: ${BUP_OPTIONS.map((b) => `${b.value} Th`).join(' / ')}`,
          'Filter otomatis: Kepala Sekolah hanya menampilkan status Depinitip',
        ],
      },
    ],
  },
  {
    id: 'keuangan',
    title: 'Keuangan',
    subtitle: 'Rekap Keseluruhan, Pembayaran Sekolah (SD), dan Pembayaran Koran',
    overview:
      'Mengelola buku pembantu penerimaan iuran koran dari SD dan pembayaran ke pihak media/koran secara saling terhubung, lengkap dengan rincian transaksi bertanggal dan ekspor Excel berumus.',
    chapters: [
      {
        id: 'keu-keseluruhan',
        moduleId: 'keuangan',
        submenuId: 'rekap-keseluruhan',
        featureVersionTag: '2026.12.09-v1',
        title: 'Rekap Keseluruhan (Pemasukan & Pengeluaran)',
        routeLabel: 'Keuangan → Rekap Keseluruhan',
        targetRoute: { view: 'keuangan', tab: 'rekap-keseluruhan' },
        purpose:
          'Menampilkan ringkasan saldo Total Penerimaan SD dikurangi Total Pembayaran Koran beserta rincian kronologis transaksi Pemasukan dan Pengeluaran.',
        steps: [
          'Gunakan panel Tambah Pemasukan atau Tambah Pengeluaran untuk mencatat transaksi baru berdasarkan tanggal.',
          'Pilih Nama Sekolah (untuk pemasukan) atau Nama Media (untuk pengeluaran) serta centang bulan-bulan yang dibayarkan agar nominal terakumulasi otomatis ke tabel rekap.',
          'Gunakan filter bulan atau pencarian untuk menelusuri riwayat transaksi.',
          'Klik "Ekspor Excel (.xlsx)" untuk mengunduh workbook 3 sheet dengan rumus SUM dan selisih antar-sheet yang saling terhubung.',
        ],
        tips: [
          'Setiap transaksi pemasukan sekolah atau pengeluaran media yang dicatat di sini otomatis tersinkron ke tabel Rekap Penerimaan SD / Rekap Pembayaran Koran.',
        ],
        liveSpecs: [
          `Tahun buku tersedia: ${AVAILABLE_REKAP_YEARS.join(', ')} (${MONTH_KEYS.length} bulan: ${MONTH_FULL_LABELS.jan}–${MONTH_FULL_LABELS.des})`,
        ],
      },
      {
        id: 'keu-sd',
        moduleId: 'keuangan',
        submenuId: 'rekap-penerimaan-sd',
        featureVersionTag: '2026.12.09-v1',
        title: 'Pembayaran Sekolah (Rekap Penerimaan SD)',
        routeLabel: 'Keuangan → Rekap Penerimaan SD',
        targetRoute: { view: 'keuangan', tab: 'rekap-penerimaan-sd' },
        purpose:
          'Memantau pembayaran bulanan setiap SD, menghitung status Lunas / Kurang / Belum Bayar (tunggakan), serta melihat rincian tanggal, nominal, dan keterangan di setiap sel bulan.',
        steps: [
          'Klik langsung pada angka nominal di kolom bulan mana saja (Jan–Des) untuk membuka popup rincian berisi Tanggal Transaksi, Nominal, dan Keterangan yang diinput.',
          'Klik tombol "Catat Penerimaan" (atau tombol "Catat Penerimaan di Bulan Ini" dari dalam popup) untuk menginput pembayaran baru per tanggal dan mengakumulasikannya ke bulan yang dipilih.',
          'Gunakan filter Status (Semua / Tunggakan / Lunas) dan filter Bulan untuk melihat sekolah yang belum melunasi iuran.',
          'Gunakan tombol Edit (ikon pensil) di kolom Aksi jika perlu menyesuaikan besaran tarif bulanan atau mengoreksi data baris sekolah.',
        ],
        tips: [
          'Jika dalam satu bulan sebuah sekolah melakukan lebih dari satu kali cicilan/setoran, sel akan menampilkan penanda jumlah transaksi (misalnya 2×) dan seluruh riwayatnya tampil di popup.',
        ],
      },
      {
        id: 'keu-koran',
        moduleId: 'keuangan',
        submenuId: 'rekap-pembayaran-koran',
        featureVersionTag: '2026.12.05-v1',
        title: 'Rekap Pembayaran Koran (Media)',
        routeLabel: 'Keuangan → Rekap Pembayaran Koran',
        targetRoute: { view: 'keuangan', tab: 'rekap-pembayaran-koran' },
        purpose:
          'Mencatat realisasi pembayaran ke masing-masing media/koran dan petugasnya per bulan, lengkap dengan popup histori transaksi dan kontrol tunggakan media.',
        steps: [
          'Klik angka nominal bulan pada baris media untuk melihat riwayat tanggal, nominal, dan catatan pembayarannya.',
          'Klik tombol "Catat Pembayaran" untuk menginput setoran ke media tertentu pada satu atau beberapa bulan sekaligus.',
          'Gunakan tombol Edit untuk memperbarui nama petugas, tarif bulanan, atau rincian manual.',
        ],
        tips: [
          'Seluruh akumulasi pembayaran media di sini otomatis menjadi pengurang saldo di Rekap Keseluruhan.',
        ],
      },
    ],
  },
  {
    id: 'pengaturan',
    title: 'Pengaturan',
    subtitle: 'Kustomisasi sistem, impor Excel, cadangan database & panduan',
    overview:
      'Mengatur akun login, identitas aplikasi (nama, ikon, background, jam, tema terang/gelap), impor massal file Excel, penyimpanan file database lokal (.json), serta Buku Panduan & Bantuan ini.',
    chapters: [
      {
        id: 'set-umum',
        moduleId: 'pengaturan',
        submenuId: 'pengaturan-umum',
        featureVersionTag: '2026.12.13-v3',
        title: 'Identitas Aplikasi, Background & Tema Gelap/Terang',
        routeLabel: 'Pengaturan → Pengaturan Sistem',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Menyesuaikan nama Headbar (tersinkron ke cloud), ikon/logo foto, foto latar belakang Halaman & Layar Login (lengkap dengan drag posisi, zoom & transparansi), format jam, dan tema Gelap/Terang beraksen Ember.',
        steps: [
          'Buka Pengaturan → Pengaturan Sistem.',
          'Pada bagian Nama Headbar & Icon, ubah judul instansi atau unggah logo/foto PNG/JPG dari perangkat.',
          'Pada bagian Background Halaman & Layar Login, unggah foto latar lalu seret posisi, atur zoom, dan transparansi sesuai selera.',
          'Gunakan tombol tema Gelap/Terang di bilah atas (Headbar) untuk beralih antara tampilan Mode Gelap default dan Mode Terang.',
        ],
        tips: [
          'Judul instansi, format jam, dan preferensi tema otomatis tersinkron ke akun Firebase saat Anda membuka aplikasi dari perangkat lain.',
        ],
      },
      {
        id: 'set-impor',
        moduleId: 'pengaturan',
        submenuId: 'pengaturan-umum',
        featureVersionTag: '2026.12.14-v3',
        title: 'Impor Data Format Excel Terpadu untuk Setiap Menu (.xlsx / .csv)',
        routeLabel: 'Pengaturan → Pengaturan Sistem (Impor Data Format Excel Terpadu)',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Memasukkan data massal dari file Excel (.xlsx, .xls, .csv) langsung terhubung ke setiap menu: Dashboard (Agenda Kerja), Administrasi (Surat Masuk/Keluar & Daftar 1 Siswa/Guru/Tendik), Kepegawaian (Profil Sekolah, Guru, Tendik & Masa Kerja Pensiun), dan Keuangan (Rekap Keseluruhan, Rekap Penerimaan SD & Rekap Pembayaran Koran).',
        steps: [
          'Buka Pengaturan → Pengaturan Sistem → panel "Impor Data Format Excel Terpadu".',
          'Pilih Menu Utama (Dashboard, Administrasi, Kepegawaian, atau Keuangan) lalu pilih submenu tujuan yang diinginkan.',
          'Klik "Unduh Format (...)" untuk mendapatkan template .xlsx sesuai menu yang dipilih, atau langsung unggah file ekspor Excel dari menu Keuangan/Kepegawaian.',
          'Pilih mode "Gabungkan" (menambah & memperbarui data yang cocok) atau "Ganti Data Lama", lalu pilih/seret file Excel dan klik "Lihat Data di Menu" untuk langsung membuka hasilnya.',
        ],
        tips: [
          'Untuk file ekspor 3 sheet Buku Penerimaan & Pembayaran Koran, sistem otomatis mendeteksi sheet Rekap Keseluruhan, Rekap Penerimaan SD, maupun Rekap Pembayaran Koran.',
          'Akun operator sekolah hanya mengimpor baris data yang sesuai dengan sekolahnya.',
          'Selalu unduh cadangan JSON terlebih dahulu sebelum memilih mode "Ganti Data Lama".',
        ],
      },
      {
        id: 'set-akun',
        moduleId: 'pengaturan',
        submenuId: 'pengaturan-umum',
        featureVersionTag: '2026.12.14-v2',
        title: 'Login Username & Password, Ubah Kredensial Awal & Kelola Pengguna',
        routeLabel: 'Pengaturan → Pengaturan Sistem (Akun Login, Username & Password)',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Mengamankan akses aplikasi menggunakan Username dan Password (bawaan awal: admin/admin untuk Admin dan user/user untuk Pengguna Non-Admin), memunculkan popup penggantian otomatis saat login pertama, serta menyediakan pengaturan ganti username & password mandiri maupun manajemen akun oleh Admin.',
        steps: [
          'Pada layar masuk, masukkan Username dan Password Anda (akun bawaan Admin: admin / admin, Pengguna Selain Admin: user / user).',
          'Saat pertama kali masuk menggunakan username dan password bawaan, popup "Ubah Username & Password Default" otomatis muncul agar Anda segera menetapkan kredensial pribadi yang aman.',
          'Untuk mengganti username, nama tampilan, atau password kapan saja, buka Pengaturan → Pengaturan Sistem → panel "Akun Login, Username & Password".',
          'Khusus Admin dapat membuat akun pengguna baru (Operator/Admin), menetapkan nama sekolah dari data Profil Sekolah agar data terisolasi per sekolah, mereset password akun pengguna, atau menghapus akun non-aktif.',
        ],
        tips: [
          'Setelah password default diganti, kartu petunjuk username/password bawaan di layar login otomatis disembunyikan.',
          'Operator yang ditetapkan ke satu sekolah otomatis hanya menampilkan dan menyimpan data milik sekolah tersebut.',
        ],
      },
      {
        id: 'set-database',
        moduleId: 'pengaturan',
        submenuId: 'pengaturan-umum',
        featureVersionTag: '2026.12.14-v2',
        title: 'Sinkronisasi Cloud Firebase, Akses Gmail per Sekolah & Cadangan JSON',
        routeLabel: 'Pengaturan → Pengaturan Sistem (Sinkronisasi Cloud & Cadangan)',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Menghubungkan akun Google terdaftar di Pengaturan untuk menyinkronkan data lintas perangkat via Cloud Firestore Firebase, mengatur akses akun Gmail operator berdasarkan nama sekolah yang tersinkron dengan Profil Sekolah, serta menyediakan cadangan file .json lokal.',
        steps: [
          'Setelah masuk menggunakan Username & Password, buka Pengaturan → Sinkronisasi Cloud Firebase lalu klik "Hubungkan Google Cloud" apabila ingin menyinkronkan data ke server Firebase.',
          'Jika memiliki data lama di perangkat sebelum tersambung ke cloud, klik "Unggah Data Lokal ke Cloud" untuk menyinkronkan seluruh catatan.',
          'Admin utama dapat menambahkan banyak alamat Gmail di panel "Kelola Akses Operator" dan memilih nama sekolah dari daftar Profil Sekolah (hanya nama sekolahnya saja), atau memilih "Semua Sekolah (Akses Penuh Dinas)".',
          'Tetap gunakan "Ekspor Cadangan (.json)" atau tautan file lokal sebagai arsip cadangan tambahan di komputer.',
        ],
        tips: [
          'Satu sekolah dapat diberi akses ke banyak akun pengguna sekaligus, baik melalui Username & Password maupun alamat Gmail sinkronisasi cloud.',
          'Nama sekolah pada pilihan akses operator selalu tersinkron otomatis dengan data Profil Sekolah.',
        ],
      },
      {
        id: 'set-panduan',
        moduleId: 'pengaturan',
        submenuId: 'panduan-bantuan',
        featureVersionTag: '2026.12.09-v1',
        title: 'Buku Panduan & Bantuan Otomatis',
        routeLabel: 'Pengaturan → Panduan & Bantuan',
        targetRoute: { view: 'pengaturan', tab: 'panduan-bantuan' },
        purpose:
          'Menyediakan dokumentasi lengkap setiap menu, langkah penggunaan, FAQ kendala umum, serta deteksi otomatis setiap ada penambahan atau perubahan fitur/fungsi di aplikasi.',
        steps: [
          'Gunakan kotak pencarian untuk mencari kata kunci fitur tertentu (misalnya "Pensiun", "Asal Sekolah", "Nominal", atau "Template").',
          'Pilih tab menu di bagian atas untuk memfokuskan panduan pada modul tertentu.',
          'Periksa tab "Pembaruan Fitur Otomatis" untuk melihat daftar fitur dan fungsi terbaru yang baru ditambahkan atau diubah di aplikasi.',
          'Klik tombol "Buka Menu" di setiap bab panduan untuk langsung menuju halaman yang dijelaskan.',
        ],
        tips: [
          'Setiap kali struktur menu, submenu, opsi golongan/BUP, atau versi kapabilitas fitur berubah, Buku Panduan otomatis memperbarui ringkasan dan menandai bab terkait dengan status Baru/Diperbarui.',
        ],
      },
    ],
  },
];

export const GUIDE_CHANGELOG: GuideChangelogEntry[] = [
  {
    id: 'chg-20261214-impor-semua-menu',
    date: '2026-12-14',
    moduleId: 'pengaturan',
    moduleLabel: 'Pengaturan & Impor Excel',
    title: 'Impor Data Format Excel Terpadu Terhubung ke Setiap Menu',
    description:
      'Panel Impor Data Excel kini terhubung ke seluruh menu dan submenu aplikasi: Dashboard (Agenda Kerja), Administrasi (Surat & Daftar 1), Kepegawaian (Profil Sekolah, Guru, Tendik & Masa Kerja Pensiun), serta Keuangan (Rekap Keseluruhan, Rekap Penerimaan SD & Rekap Pembayaran Koran), lengkap dengan template .xlsx masing-masing.',
    relatedChapterIds: ['set-impor'],
    source: 'system-release',
  },
  {
    id: 'chg-20261214-login-username-password',
    date: '2026-12-14',
    moduleId: 'pengaturan',
    moduleLabel: 'Keamanan & Login',
    title: 'Sistem Login Username & Password + Popup Ubah Kredensial Pertama Kali',
    description:
      'Login kini menggunakan Username dan Password dengan akun default admin/admin (Admin) dan user/user (Pengguna Non-Admin), dilengkapi popup otomatis untuk mengganti username & password pada login pertama serta menu pengaturan akun lengkap di Pengaturan Sistem.',
    relatedChapterIds: ['set-akun', 'set-database'],
    source: 'system-release',
  },
  {
    id: 'chg-20261214-akses-per-sekolah',
    date: '2026-12-14',
    moduleId: 'pengaturan',
    moduleLabel: 'Pengaturan & Akses Sekolah',
    title: 'Pilihan Akses Gmail per Sekolah (Multi-Akun) & Isolasi Data Sekolah',
    description:
      'Admin kini dapat memilih nama sekolah yang tersinkron dari Profil Sekolah (mendukung banyak Gmail untuk satu sekolah) pada panel Kelola Akses Operator. Akun operator sekolah hanya menampilkan dan menyinkronkan data sekolah yang dipilih sehingga data sekolah lain tetap aman dan tersembunyi.',
    relatedChapterIds: ['set-database'],
    source: 'system-release',
  },
  {
    id: 'chg-20261213-firebase-cloud-sync',
    date: '2026-12-13',
    moduleId: 'pengaturan',
    moduleLabel: 'Pengaturan & Cloud Firebase',
    title: 'Sinkronisasi Real-Time Cloud Firestore & Login Google Multi-Perangkat',
    description:
      'Aplikasi kini terhubung ke Cloud Firestore dan Google Authentication sehingga seluruh data Keuangan, Rekap Koran, Surat, Daftar 1, Kepegawaian, Agenda, dan Riwayat tersinkron otomatis lintas perangkat, lengkap dengan manajemen akses Gmail operator dan migrasi data lokal.',
    relatedChapterIds: ['set-database', 'set-umum'],
    source: 'system-release',
  },
  {
    id: 'chg-20261213-kalender-riwayat-otomatis',
    date: '2026-12-13',
    moduleId: 'dashboard',
    moduleLabel: 'Dashboard, Keuangan & Administrasi',
    title: 'Sinkronisasi Otomatis Catatan Kalender & Riwayat Aktivitas per Tipe Data',
    description:
      'Setiap pencatatan Keuangan (Penerimaan SD, Pembayaran Koran, Rincian Pemasukan/Pengeluaran, Kas) dan Administrasi (Surat Masuk/Keluar, Daftar 1 Siswa/Guru/Tendik) kini otomatis muncul di Kalender Dashboard sesuai tanggal input dan tercatat lengkap di Riwayat Aktivitas berdasarkan tipe data yang diinput.',
    relatedChapterIds: ['dashboard-ringkasan', 'admin-daftar1', 'keu-keseluruhan'],
    source: 'system-release',
  },
  {
    id: 'chg-20261213-elegan-simple',
    date: '2026-12-13',
    moduleId: 'dashboard',
    moduleLabel: 'Desain & Dashboard',
    title: 'Penyempurnaan Desain Profesional, Elegan & Ringkas + Mode Lipat Dashboard',
    description:
      'Memadukan Plus Jakarta Sans untuk teks bacaan dengan JetBrains Mono untuk angka dan tabel, menyeragamkan garis batas panel, menyederhanakan tampilan latar dan tombol, serta menambahkan tombol Ringkas/Tampilkan pada setiap bagian Dashboard.',
    relatedChapterIds: ['dashboard-ringkasan', 'set-umum'],
    source: 'system-release',
  },
  {
    id: 'chg-20261211-obsidian-ember',
    date: '2026-12-11',
    moduleId: 'pengaturan',
    moduleLabel: 'Tampilan & Tema',
    title: 'Pembaruan Desain Gelap Modern, Aksen Ember & Tipografi JetBrains Mono',
    description:
      'Memperbarui seluruh antarmuka dengan kanvas gelap obsidian, kartu berbingkai tajam, warna aksen oranye ember, banner peringatan berbingkai tegas, serta huruf monospace JetBrains Mono yang presisi untuk angka dan tabel (tetap mendukung Mode Terang).',
    relatedChapterIds: ['set-umum'],
    source: 'system-release',
  },
  {
    id: 'chg-20261209-panduan',
    date: '2026-12-09',
    moduleId: 'pengaturan',
    moduleLabel: 'Pengaturan',
    title: 'Buku Panduan & Bantuan Otomatis di Menu Pengaturan',
    description:
      'Menambahkan submenu Panduan & Bantuan yang langsung terhubung ke struktur menu, opsi sistem, dan deteksi perubahan fitur otomatis.',
    relatedChapterIds: ['set-panduan'],
    source: 'system-release',
  },
  {
    id: 'chg-20261209-sd-popup',
    date: '2026-12-09',
    moduleId: 'keuangan',
    moduleLabel: 'Keuangan',
    title: 'Popup Rincian Transaksi pada Pembayaran Sekolah (SD)',
    description:
      'Nominal bulanan di tabel Rekap Penerimaan SD kini dapat diklik untuk menampilkan popup Tanggal Transaksi, Nominal, Keterangan, serta tombol Catat Penerimaan.',
    relatedChapterIds: ['keu-sd', 'keu-keseluruhan'],
    source: 'system-release',
  },
  {
    id: 'chg-20261209-dashboard-pensiun',
    date: '2026-12-09',
    moduleId: 'dashboard',
    moduleLabel: 'Dashboard',
    title: 'Pengingat Pensiun ASN di Dashboard',
    description:
      'Menambahkan panel pengingat otomatis ASN yang sudah memasuki BUP atau akan pensiun ≤ 12 bulan ke depan (khusus Kepala Sekolah Depinitip, Pengawas, Guru & Tendik ASN).',
    relatedChapterIds: ['dashboard-pensiun'],
    source: 'system-release',
  },
  {
    id: 'chg-20261209-asal-sekolah-template',
    date: '2026-12-09',
    moduleId: 'kepegawaian',
    moduleLabel: 'Kepegawaian',
    title: 'Kolom Asal Sekolah Guru/Tendik & Template Excel Siap Unduh',
    description:
      'Menambahkan kolom, filter, impor/ekspor Asal Sekolah pada Profil Guru & Tendik (tersambung ke Unit Kerja Masa Pensiun) serta tombol unduh Template Excel langsung di halaman Kepegawaian.',
    relatedChapterIds: ['kepeg-guru', 'kepeg-tendik', 'kepeg-sekolah', 'set-impor'],
    source: 'system-release',
  },
  {
    id: 'chg-20261208-masa-pensiun',
    date: '2026-12-08',
    moduleId: 'kepegawaian',
    moduleLabel: 'Kepegawaian',
    title: 'Submenu Masa Kerja & Pensiun ASN + Filter Kepsek Depinitip',
    description:
      'Menghitung otomatis Masa Kerja Golongan, Masa Kerja PNS, Masa Kerja Pensiun, Masa Kerja Kepangkatan Terakhir, TMT Pensiun, dan menyaring Kepala Sekolah khusus status Depinitip.',
    relatedChapterIds: ['kepeg-pensiun'],
    source: 'system-release',
  },
  {
    id: 'chg-20261207-sticky-daftar1',
    date: '2026-12-07',
    moduleId: 'administrasi',
    moduleLabel: 'Administrasi',
    title: 'Pembekuan Kolom Identitas & Header Tabel Daftar 1',
    description:
      'Menyesuaikan ukuran huruf dan membekukan kolom identitas sekolah di sisi kiri serta judul kolom di bagian atas pada Daftar 1 Siswa, Guru, dan Tendik.',
    relatedChapterIds: ['admin-daftar1'],
    source: 'system-release',
  },
  {
    id: 'chg-20261206-status-kepsek',
    date: '2026-12-06',
    moduleId: 'kepegawaian',
    moduleLabel: 'Kepegawaian',
    title: 'Status Kepala Sekolah (Depinitip/Plt.) & Golongan PPPK / Non ASN',
    description:
      'Menambahkan kolom Status Kepala Sekolah (Depinitip / Plt.) dan pilihan Golongan IX–X PPPK, III/a–IV/e, serta Non ASN pada formulir Profil Sekolah.',
    relatedChapterIds: ['kepeg-sekolah'],
    source: 'system-release',
  },
];

export const GUIDE_FAQS: GuideFaqItem[] = [
  {
    id: 'faq-kepsek-plt',
    moduleId: 'kepegawaian',
    question: 'Mengapa Kepala Sekolah berstatus Plt. tidak muncul di menu Masa Kerja & Pensiun?',
    answer:
      'Sesuai aturan rekap aplikasi, submenu Masa Kerja & Pensiun serta Pengingat Pensiun di Dashboard hanya menampilkan Kepala Sekolah berstatus Depinitip agar pegawai yang merangkap Plt. tidak terhitung ganda dengan profil guru aslinya.',
  },
  {
    id: 'faq-klik-nominal-sd',
    moduleId: 'keuangan',
    question: 'Bagaimana cara melihat tanggal dan keterangan pembayaran di menu Pembayaran Sekolah?',
    answer:
      'Buka Keuangan → Rekap Penerimaan SD, lalu klik langsung angka nominal pada kolom bulan (Jan–Des) di baris sekolah yang ingin dicek. Popup akan menampilkan Tanggal Transaksi, Nominal, dan Keterangan yang telah diinput.',
  },
  {
    id: 'faq-nip-auto',
    moduleId: 'kepegawaian',
    question: 'Apakah Tanggal Lahir dan TMT Pengangkatan ASN harus diisi manual satu per satu?',
    answer:
      'Tidak harus. Jika Anda mengisi NIP 18 digit standar ASN, sistem otomatis membaca Tanggal Lahir (8 digit pertama) dan perkiraan TMT CPNS (6 digit berikutnya). Namun Anda tetap bisa melengkapinya secara manual untuk akurasi SK.',
  },
  {
    id: 'faq-asal-sekolah',
    moduleId: 'kepegawaian',
    question: 'Dari mana daftar pilihan Asal Sekolah pada Profil Guru dan Profil Tendik berasal?',
    answer:
      'Daftar Asal Sekolah otomatis digabung dari Data Induk Sekolah Kecamatan (preset Daftar 1), Profil Sekolah yang sudah Anda input, dan daftar sekolah pada menu Keuangan.',
  },
  {
    id: 'faq-akses-operator-sekolah',
    moduleId: 'pengaturan',
    question: 'Bisakah beberapa akun Gmail memakai satu sekolah yang sama tanpa melihat data sekolah lain?',
    answer:
      'Ya. Pada Pengaturan → Sinkronisasi Cloud Firebase → Kelola Akses Operator, Admin cukup memilih nama sekolah yang sama (tersinkron dari Profil Sekolah) untuk beberapa alamat Gmail berbeda. Saat operator login, seluruh menu otomatis hanya menampilkan dan menyimpan data sekolah tersebut.',
  },
  {
    id: 'faq-login-default',
    moduleId: 'pengaturan',
    question: 'Apa username & password awal saat pertama kali login dan bagaimana cara menggantinya?',
    answer:
      'Username & password bawaan untuk Admin adalah admin / admin, sedangkan untuk pengguna selain Admin (Operator) adalah user / user. Saat pertama kali login memakai kredensial bawaan tersebut, popup ubah username & password langsung muncul; Anda juga dapat mengubahnya kapan saja melalui menu Pengaturan → Pengaturan Sistem → Akun Login, Username & Password.',
  },
  {
    id: 'faq-backup-data',
    moduleId: 'pengaturan',
    question: 'Bagaimana agar data tetap sama saat dibuka dari laptop lain atau HP?',
    answer:
      'Setelah masuk dengan Username & Password, hubungkan akun Google yang terdaftar di Pengaturan → Sinkronisasi Cloud Firebase agar seluruh data tersinkron secara real-time melalui Cloud Firestore. Anda juga tetap bisa mengekspor cadangan (.json) sebagai arsip tambahan.',
  },
  {
    id: 'faq-panduan-auto',
    moduleId: 'pengaturan',
    question: 'Bagaimana Buku Panduan ini menyinkronkan perubahan fitur baru secara otomatis?',
    answer:
      'Buku Panduan membaca langsung konfigurasi menu, submenu, opsi golongan/BUP, dan manifest kapabilitas aplikasi, lalu membandingkannya dengan snapshot terakhir di perangkat Anda. Setiap ada modul, submenu, atau revisi fitur baru, bab terkait otomatis ditandai Baru/Diperbarui dan dicatat di Riwayat Pembaruan.',
  },
];

function collectLiveSubmenuEntries(): Array<{
  moduleId: ActiveView;
  submenuId: string;
  label: string;
}> {
  return [
    ...ADMINISTRASI_SUBMENUS.map((s) => ({
      moduleId: 'administrasi' as ActiveView,
      submenuId: s.id,
      label: s.label,
    })),
    ...KEPEGAWAIAN_SUBMENUS.map((s) => ({
      moduleId: 'kepegawaian' as ActiveView,
      submenuId: s.id,
      label: s.label,
    })),
    ...KEUANGAN_SUBMENUS.map((s) => ({
      moduleId: 'keuangan' as ActiveView,
      submenuId: s.id,
      label: s.label,
    })),
    ...SETTINGS_SUBMENUS.map((s) => ({
      moduleId: 'pengaturan' as ActiveView,
      submenuId: s.id,
      label: s.label,
    })),
  ];
}

function buildTargetRouteForSubmenu(
  moduleId: ActiveView,
  submenuId: string
): GuideTargetRoute {
  if (moduleId === 'administrasi') {
    return { view: 'administrasi', tab: submenuId as AdministrasiTab };
  }
  if (moduleId === 'kepegawaian') {
    return { view: 'kepegawaian', tab: submenuId as KepegawaianTab };
  }
  if (moduleId === 'keuangan') {
    return { view: 'keuangan', tab: submenuId as KeuanganTab };
  }
  if (moduleId === 'pengaturan') {
    return { view: 'pengaturan', tab: submenuId as SettingsTab };
  }
  return { view: 'dashboard' };
}

export function getEffectiveGuideModules(): GuideModuleSection[] {
  const navMap = new Map(NAV_ITEMS.map((item) => [item.id, item]));
  const liveSubmenus = collectLiveSubmenuEntries();

  const modules: GuideModuleSection[] = BASE_GUIDE_MODULES.map((mod) => {
    const nav = navMap.get(mod.id);
    const chapters = [...mod.chapters];

    // Otomatis tambahkan bab panduan jika ada submenu baru di navItems.ts yang belum tercatat manual
    for (const sub of liveSubmenus) {
      if (sub.moduleId !== mod.id) continue;
      const alreadyDocumented = chapters.some((c) => c.submenuId === sub.submenuId);
      if (!alreadyDocumented) {
        chapters.push({
          id: `auto-${mod.id}-${sub.submenuId}`,
          moduleId: mod.id,
          submenuId: sub.submenuId,
          featureVersionTag: `auto-${mod.id}-${sub.submenuId}`,
          title: sub.label,
          routeLabel: `${nav?.label ?? mod.title} → ${sub.label}`,
          targetRoute: buildTargetRouteForSubmenu(mod.id, sub.submenuId),
          purpose: `Submenu ${sub.label} yang terdeteksi otomatis pada modul ${nav?.label ?? mod.title}.`,
          steps: [
            `Buka menu ${nav?.label ?? mod.title} lalu pilih submenu ${sub.label}.`,
            'Gunakan formulir atau kontrol yang tersedia pada halaman untuk mengelola data terkait.',
          ],
          tips: [
            'Bab panduan ini dibuat otomatis karena submenu baru terdeteksi pada struktur navigasi aplikasi.',
          ],
          isAutoDiscovered: true,
        });
      }
    }

    return {
      ...mod,
      title: nav?.label ?? mod.title,
      subtitle: nav?.subtitle ?? mod.subtitle,
      chapters,
    };
  });

  // Jika ada menu utama baru di NAV_ITEMS yang belum ada di BASE_GUIDE_MODULES
  for (const nav of NAV_ITEMS) {
    if (!modules.some((m) => m.id === nav.id)) {
      modules.push({
        id: nav.id,
        title: nav.label,
        subtitle: nav.subtitle,
        overview: `Modul ${nav.label} (${nav.subtitle}) terdeteksi otomatis dari konfigurasi navigasi aplikasi.`,
        chapters: [
          {
            id: `auto-mod-${nav.id}`,
            moduleId: nav.id,
            featureVersionTag: `auto-mod-${nav.id}`,
            title: nav.label,
            routeLabel: nav.label,
            targetRoute: { view: 'dashboard' },
            purpose: nav.subtitle,
            steps: [`Pilih menu ${nav.label} di bilah navigasi utama untuk menggunakan fitur ini.`],
            tips: ['Ditambahkan otomatis dari struktur menu utama aplikasi.'],
            isAutoDiscovered: true,
          },
        ],
      });
    }
  }

  return modules;
}

function buildFeatureFingerprints(modules: GuideModuleSection[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const mod of modules) {
    for (const ch of mod.chapters) {
      map[ch.id] = [
        ch.featureVersionTag,
        ch.title,
        String(ch.steps.length),
        String(ch.tips.length),
        (ch.liveSpecs ?? []).join('|'),
      ].join('::');
    }
  }
  return map;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function syncGuideFeatureSnapshot(): {
  modules: GuideModuleSection[];
  snapshot: GuideSnapshotState;
  changelog: GuideChangelogEntry[];
} {
  const modules = getEffectiveGuideModules();
  const currentFingerprints = buildFeatureFingerprints(modules);
  const currentSubmenuKeys = collectLiveSubmenuEntries().map(
    (s) => `${s.moduleId}:${s.submenuId}:${s.label}`
  );
  const chapterIndex = new Map<string, { mod: GuideModuleSection; ch: GuideChapter }>();
  for (const mod of modules) {
    for (const ch of mod.chapters) {
      chapterIndex.set(ch.id, { mod, ch });
    }
  }

  let stored: GuideSnapshotState | null = null;
  try {
    const raw = localStorage.getItem(GUIDE_SNAPSHOT_STORAGE_KEY);
    if (raw) {
      stored = JSON.parse(raw) as GuideSnapshotState;
    }
  } catch {
    stored = null;
  }

  const nowIso = new Date().toISOString();
  const todayDate = getTodayIsoDate();

  if (!stored || !stored.featureFingerprints) {
    const latestDate = GUIDE_CHANGELOG[0]?.date ?? todayDate;
    const latestIds = Array.from(
      new Set(
        GUIDE_CHANGELOG.filter((c) => c.date === latestDate).flatMap(
          (c) => c.relatedChapterIds
        )
      )
    );
    const initial: GuideSnapshotState = {
      featureFingerprints: currentFingerprints,
      submenuIdsSnapshot: currentSubmenuKeys,
      autoDetectedLogs: [],
      unreadChapterIds: latestIds,
      lastSyncedAt: nowIso,
    };
    try {
      localStorage.setItem(GUIDE_SNAPSHOT_STORAGE_KEY, JSON.stringify(initial));
    } catch {
      // Ignore storage quota errors
    }
    return {
      modules,
      snapshot: initial,
      changelog: GUIDE_CHANGELOG,
    };
  }

  const changedIds: string[] = [];
  const newLogs: GuideChangelogEntry[] = [];

  for (const [id, fp] of Object.entries(currentFingerprints)) {
    const prevFp = stored.featureFingerprints[id];
    if (!prevFp || prevFp !== fp) {
      changedIds.push(id);
      const entry = chapterIndex.get(id);
      if (entry) {
        newLogs.push({
          id: `auto-${id}-${Date.now()}`,
          date: todayDate,
          moduleId: entry.mod.id,
          moduleLabel: entry.mod.title,
          title: prevFp
            ? `Pembaruan Fungsi: ${entry.ch.title}`
            : `Fitur Baru Terdeteksi: ${entry.ch.title}`,
          description: entry.ch.purpose,
          relatedChapterIds: [id],
          source: 'auto-detected',
        });
      }
    }
  }

  const unreadSet = new Set([...(stored.unreadChapterIds ?? []), ...changedIds]);
  const mergedAutoLogs = [...newLogs, ...(stored.autoDetectedLogs ?? [])].slice(0, 25);

  const nextSnapshot: GuideSnapshotState = {
    featureFingerprints: currentFingerprints,
    submenuIdsSnapshot: currentSubmenuKeys,
    autoDetectedLogs: mergedAutoLogs,
    unreadChapterIds: Array.from(unreadSet).filter((id) => chapterIndex.has(id)),
    lastSyncedAt: nowIso,
  };

  if (changedIds.length > 0 || !stored.lastSyncedAt) {
    try {
      localStorage.setItem(GUIDE_SNAPSHOT_STORAGE_KEY, JSON.stringify(nextSnapshot));
    } catch {
      // Ignore storage quota errors
    }
  }

  const combinedChangelog = [...mergedAutoLogs, ...GUIDE_CHANGELOG].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  return {
    modules,
    snapshot: nextSnapshot,
    changelog: combinedChangelog,
  };
}

export function markAllGuideUpdatesRead(): GuideSnapshotState | null {
  try {
    const raw = localStorage.getItem(GUIDE_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuideSnapshotState;
    const next: GuideSnapshotState = {
      ...parsed,
      unreadChapterIds: [],
      lastSyncedAt: new Date().toISOString(),
    };
    localStorage.setItem(GUIDE_SNAPSHOT_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}
