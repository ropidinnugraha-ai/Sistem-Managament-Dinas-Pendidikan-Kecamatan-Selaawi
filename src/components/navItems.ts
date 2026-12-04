import {
  BookOpen,
  Building2,
  ClipboardList,
  FileText,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  ListChecks,
  Mail,
  PieChart,
  Settings,
  Tags,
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
    subtitle: 'Surat & Daftar 1',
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
    subtitle: 'Buku kas, ringkasan, laporan & kategori',
    icon: Wallet,
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan',
    subtitle: 'Tema & database lokal',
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
];

export const KEUANGAN_SUBMENUS: SubMenuItemConfig<KeuanganTab>[] = [
  {
    id: 'buku-kas',
    label: 'Buku Kas',
    icon: BookOpen,
  },
  {
    id: 'ringkasan',
    label: 'Ringkasan',
    icon: PieChart,
  },
  {
    id: 'laporan',
    label: 'Laporan',
    icon: FileText,
  },
  {
    id: 'kategori-transaksi',
    label: 'Kategori Transaksi',
    icon: Tags,
  },
];

export { Users };
