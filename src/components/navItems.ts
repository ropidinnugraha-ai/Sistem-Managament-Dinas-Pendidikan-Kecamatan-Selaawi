import {
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  ListChecks,
  Mail,
  Newspaper,
  Settings,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
  SettingsTab,
} from '../types/finance';

export interface NavItemConfig {
  id: ActiveView;
  label: string;
  subtitle: string;
  icon: LucideIcon;
}

export interface SubMenuItemConfig<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    subtitle: 'Ringkasan utama',
    icon: LayoutDashboard,
  },
  {
    id: 'administrasi',
    label: 'Administrasi',
    subtitle: 'Surat, Daftar 1 & Rapat',
    icon: ClipboardList,
  },
  {
    id: 'kepegawaian',
    label: 'Kepegawaian',
    subtitle: 'Sekolah, guru & tendik',
    icon: IdCard,
  },
  {
    id: 'keuangan',
    label: 'Keuangan',
    subtitle: 'Rekap keseluruhan, SD & koran',
    icon: Wallet,
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan',
    subtitle: 'Sistem, panduan & bantuan',
    icon: Settings,
  },
];

export const ADMINISTRASI_SUBMENUS: SubMenuItemConfig<AdministrasiTab>[] = [
  {
    id: 'surat',
    label: 'Surat',
    icon: Mail,
  },
  {
    id: 'daftar-1',
    label: 'Daftar 1',
    icon: ListChecks,
  },
  {
    id: 'rapat',
    label: 'Rapat',
    icon: Users,
  },
  {
    id: 'rekap-pembayaran',
    label: 'Rekap Pembayaran',
    icon: Wallet,
  },
];

export const KEPEGAWAIAN_SUBMENUS: SubMenuItemConfig<KepegawaianTab>[] = [
  {
    id: 'profil-sekolah',
    label: 'Profil Sekolah',
    icon: Building2,
  },
  {
    id: 'profil-guru',
    label: 'Profil Guru',
    icon: GraduationCap,
  },
  {
    id: 'profil-tendik',
    label: 'Profil Tendik',
    icon: UserCheck,
  },
  {
    id: 'masa-pensiun',
    label: 'Masa Kerja & Pensiun',
    icon: CalendarClock,
  },
  {
    id: 'persetujuan-data',
    label: 'Persetujuan Data',
    icon: ClipboardCheck,
  },
];

export const KEUANGAN_SUBMENUS: SubMenuItemConfig<KeuanganTab>[] = [
  {
    id: 'rekap-keseluruhan',
    label: 'Rekap Keseluruhan',
    icon: FileSpreadsheet,
  },
  {
    id: 'rekap-penerimaan-sd',
    label: 'Rekap Penerimaan SD',
    icon: Building2,
  },
  {
    id: 'rekap-pembayaran-koran',
    label: 'Rekap Pembayaran Koran',
    icon: Newspaper,
  },
];

export const SETTINGS_SUBMENUS: SubMenuItemConfig<SettingsTab>[] = [
  {
    id: 'pengaturan-umum',
    label: 'Pengaturan Sistem',
    icon: Settings,
  },
  {
    id: 'panduan-bantuan',
    label: 'Panduan & Bantuan',
    icon: BookOpen,
  },
];

export { Users };
