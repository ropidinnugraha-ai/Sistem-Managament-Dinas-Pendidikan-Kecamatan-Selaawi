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
    subtitle: 'Arsip surat masuk/keluar, rekap Daftar 1 & notulen rapat',
    overview:
      'Mengelola persuratan resmi kedinasan, laporan bulanan Daftar 1 (Siswa, Guru, dan Tenaga Kependidikan) tingkat kecamatan, serta jadwal dan notulen rapat.',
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
        featureVersionTag: '2026.12.18-v4',
        title: 'Daftar 1 Bulanan (Siswa, Guru & Tendik) + Mode Layar Penuh & Portal Sekolah',
        routeLabel: 'Administrasi → Daftar 1',
        targetRoute: { view: 'administrasi', tab: 'daftar-1' },
        purpose:
          'Menyusun rekap statistik bulanan sekolah (Siswa, Guru, dan Tendik) beserta Tanggal Input yang tersinkron ke Kalender Dashboard, dilengkapi mode tabel Layar Penuh dan pengajuan perubahan dari Operator 29 Sekolah.',
        steps: [
          'Pilih sub-tab kategori yang diinginkan: Siswa, Guru, atau Tendik, serta pilih periode Bulan, Tahun, dan Tanggal Input.',
          'Klik "Isi Template Sekolah" untuk memuat sekolah binaan, atau "Salin Bulan Lalu" untuk menyalin data periode sebelumnya.',
          'Gunakan tombol "Layar Penuh" di kanan atas tabel untuk memperluas tabel ratusan kolom Daftar 1 ke seluruh layar (tekan Esc atau "Tutup Penuh" untuk kembali). Kolom identitas kiri, header atas, dan baris jumlah tampil dengan efek kaca transparan (frosted glass).',
          'Khusus akun Operator Sekolah pada mode Cloud Supabase hanya melihat dan mengajukan laporan Daftar 1 sekolahnya, lalu Admin Utama menyetujuinya lewat Kepegawaian → Persetujuan Data.',
        ],
        tips: [
          'Setiap entri Daftar 1 Siswa, Guru, maupun Tendik otomatis muncul pada Kalender Dashboard sesuai Tanggal Input dan tercatat di Riwayat Aktivitas.',
          'Submenu Persuratan (Surat Masuk/Keluar) tetap eksklusif untuk Admin Utama.',
          'Anda juga dapat mengimpor file rekap Daftar 1 (.xlsx) secara massal lewat menu Pengaturan → Pengaturan Sistem → Kategori Impor Excel.',
        ],
      },
      {
        id: 'admin-rapat',
        moduleId: 'administrasi',
        submenuId: 'rapat',
        featureVersionTag: '2026.12.21-v2',
        title: 'Administrasi Rapat & Link Google Drive',
        routeLabel: 'Administrasi → Rapat',
        targetRoute: { view: 'administrasi', tab: 'rapat' },
        purpose:
          'Mencatat jadwal rapat, waktu pelaksanaan, tempat, serta tautan berkas Google Drive terkait rapat beserta ekspor PDF dan Excel.',
        steps: [
          'Buka Administrasi → Rapat lalu isi Judul Rapat, Tanggal, Jam Mulai/Selesai, Tempat/Lokasi, dan Link Google Drive.',
          'Gunakan kotak pencarian untuk menyaring arsip rapat berdasarkan judul, lokasi, atau tautan Drive.',
          'Klik tombol Buka Drive untuk membuka berkas rapat di Google Drive, PDF untuk mengunduh ringkasan rapat, atau Ekspor Excel untuk rekap seluruh rapat.',
        ],
        tips: [
          'Setiap rapat otomatis tampil di Kalender Dashboard pada tanggal pelaksanaannya dan tercatat pada Riwayat Aktivitas.',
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
        featureVersionTag: '2026.12.18-v4',
        title: 'Pengaturan Sistem Berkategori, Glassmorphism & Tema Gelap/Terang',
        routeLabel: 'Pengaturan → Pengaturan Sistem',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Menata Pengaturan Sistem ke dalam 4 kategori rapi (Akun & Akses, Tampilan & Identitas, Database & Cadangan, serta Impor Excel), lengkap dengan efek papan transparan glass blur di Mode Terang & Gelap (termasuk Layar Login).',
        steps: [
          'Buka Pengaturan → Pengaturan Sistem lalu pilih salah satu dari 4 tab kategori: Akun & Akses, Tampilan & Identitas, Database & Cadangan, atau Impor Excel.',
          'Pada kategori Tampilan & Identitas, ubah Nama Headbar, unggah logo/ikon instansi, atur Background Halaman & Layar Login (posisi, zoom, dan transparansi), serta format jam.',
          'Gunakan tombol tema Gelap/Terang di bilah atas (maupun di pojok kanan atas Layar Login & Pemulihan Akun) untuk beralih antara Mode Terang dan Mode Gelap.',
        ],
        tips: [
          'Seluruh papan, kartu, header/footer tabel, dan kolom beku menggunakan lapisan kaca frosted glass blur yang menyesuaikan kontras Mode Terang dan Gelap secara otomatis.',
          'Pada panel menu samping (sidebar), seluruh submenu berada dalam posisi tertutup awal dan cukup 1 kali klik untuk membuka atau menutup.',
        ],
      },
      {
        id: 'set-impor',
        moduleId: 'pengaturan',
        submenuId: 'pengaturan-umum',
        featureVersionTag: '2026.12.14-v3',
        title: 'Impor Data Format Excel Terpadu untuk Setiap Menu (.xlsx / .csv)',
        routeLabel: 'Pengaturan → Pengaturan Sistem → Kategori Impor Excel',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Memasukkan data massal dari file Excel (.xlsx, .xls, .csv) langsung terhubung ke setiap menu: Dashboard (Agenda Kerja), Administrasi (Surat Masuk/Keluar & Daftar 1 Siswa/Guru/Tendik), Kepegawaian (Profil Sekolah, Guru, Tendik & Masa Kerja Pensiun), dan Keuangan (Rekap Keseluruhan, Rekap Penerimaan SD & Rekap Pembayaran Koran).',
        steps: [
          'Buka Pengaturan → Pengaturan Sistem → tab kategori "Impor Excel".',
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
        featureVersionTag: '2026.12.18-v4',
        title: 'Portal Cloud 29 Sekolah, Lupa/Reset Password & Persetujuan Massal',
        routeLabel: 'Pengaturan → Pengaturan Sistem → Akun & Akses',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Mengelola login Cloud Supabase (Email & Password) untuk Admin Utama dan 29 Operator Sekolah, reset/lupa password, filter & impor/ekspor CSV daftar email 29 sekolah, panduan batas email gratis Supabase, serta persetujuan massal pengajuan sekolah.',
        steps: [
          'Login Cloud memakai Email dan Password (pengaturan awal operator sekolah menggunakan password default "user" yang terisi otomatis saat penyiapan awal dan dapat di-reset ulang kapan saja). Jika lupa password, gunakan tombol "Lupa Password?" di layar login.',
          'Pada Pengaturan → Pengaturan Sistem → kategori "Akun & Akses", Admin dapat mengisi email operator untuk masing-masing 29 sekolah, menyaring status (Semua / Terisi / Belum Diisi / Terverifikasi), maupun mengimpor/mengekspor daftar CSV.',
          'Apabila muncul kendala batas pengiriman email gratis Supabase (~2 email/jam), ikuti panduan Custom SMTP atau penyesuaian Confirm Email yang tersedia di panel Akses Email 29 Sekolah.',
          'Perubahan Profil Sekolah, Profil Guru, Profil Tendik, dan Daftar 1 dari operator sekolah masuk ke Kepegawaian → Persetujuan Data. Admin dapat menyetujui/menolak satu per satu, memakai "Pilih Semua" untuk Persetujuan Massal, atau mengekspor riwayat ke CSV.',
        ],
        tips: [
          'Untuk mode offline/lokal tanpa Cloud, aplikasi tetap mendukung login lokal default (admin/admin dan user/user) dengan popup pengubah kredensial saat login pertama.',
          'Pastikan nama sekolah operator sesuai dengan 29 sekolah agar isolasi Row Level Security (RLS) bekerja ketat per sekolah.',
        ],
      },
      {
        id: 'set-database',
        moduleId: 'pengaturan',
        submenuId: 'pengaturan-umum',
        featureVersionTag: '2026.12.18-v2',
        title: 'Database Cloud Supabase, Multi-Perangkat & Cadangan Lokal JSON',
        routeLabel: 'Pengaturan → Pengaturan Sistem → Database & Cadangan',
        targetRoute: { view: 'pengaturan', tab: 'pengaturan-umum' },
        purpose:
          'Menyinkronkan data aplikasi secara real-time antar-perangkat melalui Cloud Supabase (PostgreSQL + RLS) sekaligus menyimpan salinan lokal di IndexedDB dan file cadangan .json di perangkat Anda.',
        steps: [
          'Buka Pengaturan → Pengaturan Sistem → kategori "Database & Cadangan".',
          'Saat masuk memakai akun Cloud Supabase yang aktif, data disinkronkan real-time antar-perangkat Admin dan 29 Operator Sekolah.',
          'Untuk cadangan ekstra di komputer/laptop, klik "Tautkan File Baru" atau "Ekspor (.json)" agar seluruh modul tersimpan aman ke harddisk/SSD.',
          'Gunakan "Pulihkan (.json)" kapan saja bila ingin memulihkan arsip dari file cadangan lokal.',
        ],
        tips: [
          'Jika koneksi internet sedang terputus, data lokal di IndexedDB tetap menjaga tampilan Anda tetap aman hingga koneksi tersambung kembali.',
          'File cadangan .json mencakup seluruh transaksi, rekap keuangan koran, surat, Daftar 1, data kepegawaian, agenda, catatan, dan pengaturan tampilan.',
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
    id: 'chg-20261218-cloud-portal-glass-polish',
    date: '2026-12-18',
    moduleId: 'pengaturan',
    moduleLabel: 'Portal Cloud, Persetujuan & Glassmorphism',
    title: 'Portal Daftar 1 untuk 29 Sekolah, Persetujuan Massal, Glass Blur & Layar Penuh Tabel',
    description:
      'Memperluas akses 29 operator sekolah ke Daftar 1 (Siswa/Guru/Tendik) dengan alur persetujuan Admin, menambahkan Persetujuan Massal & ekspor CSV, filter/impor CSV 29 email sekolah + panduan batas email Supabase, tampilan papan transparan frosted glass di Mode Terang & Gelap (termasuk Login & sticky tabel), serta tombol Layar Penuh untuk tabel lebar.',
    relatedChapterIds: ['set-akun', 'set-umum', 'set-database', 'admin-daftar1'],
    source: 'system-release',
  },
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
    id: 'chg-20261216-local-laptop-db',
    date: '2026-12-16',
    moduleId: 'pengaturan',
    moduleLabel: 'Pengaturan & Database Laptop',
    title: 'Mode Pribadi Offline Penuh & Database Penyimpanan Internal Laptop',
    description:
      'Seluruh koneksi server eksternal telah dihapus sehingga aplikasi berjalan 100% pribadi di perangkat Anda. Database lokal kini menyimpan seluruh modul lengkap (termasuk Rekap Keuangan tahunan) ke IndexedDB dan dapat ditautkan otomatis ke file .json di penyimpanan internal laptop.',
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
    id: 'faq-login-default',
    moduleId: 'pengaturan',
    question: 'Apa password awal operator sekolah dan bagaimana jika lupa password?',
    answer:
      'Pada mode Cloud Supabase, Admin dapat menautkan email 29 sekolah dengan password awal default "user" yang terisi otomatis (atau tombol Reset Password jika operator meminta reset). Operator juga dapat menekan "Lupa Password?" di layar login untuk mengirim tautan reset ke emailnya. Pada mode lokal offline, kredensial awal adalah admin/admin (Admin) dan user/user (Operator).',
  },
  {
    id: 'faq-email-limit',
    moduleId: 'pengaturan',
    question: 'Mengapa terkadang muncul pesan batas pengiriman email saat mendaftarkan banyak akun 29 sekolah?',
    answer:
      'Supabase paket gratis membatasi pengiriman email bawaan (~2 email per jam). Anda dapat mengatasinya dengan memasang Custom SMTP (misal Resend/Brevo) di Supabase Dashboard → Project Settings → Auth → SMTP, atau menyesuaikan opsi Confirm Email sesuai panduan di panel Akses Email 29 Sekolah.',
  },
  {
    id: 'faq-29-sekolah',
    moduleId: 'administrasi',
    question: 'Menu apa saja yang bisa diakses oleh Operator 29 Sekolah di Portal Cloud?',
    answer:
      'Operator sekolah dapat melihat Dashboard sekolahnya, mengelola Kepegawaian (Profil Sekolah, Profil Guru, Profil Tendik, Status Pengajuan), dan mengisi Administrasi → Daftar 1 (Siswa, Guru, Tendik). Semua perubahan diajukan ke Admin Utama lewat Persetujuan Data (bisa disetujui massal).',
  },
  {
    id: 'faq-backup-data',
    moduleId: 'pengaturan',
    question: 'Bagaimana cadangan data lokal bekerja bersama Cloud Supabase?',
    answer:
      'Saat terhubung ke Cloud Supabase, seluruh data tersinkron real-time antar-perangkat. Anda tetap bisa membuka Pengaturan → Pengaturan Sistem → kategori "Database & Cadangan" untuk menautkan file .json ke laptop atau mengekspor/memulihkan cadangan lokal kapan saja.',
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
