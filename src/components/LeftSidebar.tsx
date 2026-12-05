import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  AdministrasiTab,
  KepegawaianTab,
  KeuanganTab,
} from '../types/finance';
import {
  ADMINISTRASI_SUBMENUS,
  KEPEGAWAIAN_SUBMENUS,
  KEUANGAN_SUBMENUS,
  NAV_ITEMS,
} from './navItems';
import {
  loadUserProfile,
  processImageFile,
  saveUserProfile,
  type UserProfile,
} from '../utils/authStorage';
import { ConfirmDialog } from './ConfirmDialog';

interface LeftSidebarProps {
  activeView: ActiveView;
  administrasiTab: AdministrasiTab;
  kepegawaianTab: KepegawaianTab;
  keuanganTab: KeuanganTab;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (view: ActiveView) => void;
  onSelectAdministrasiTab: (tab: AdministrasiTab) => void;
  onSelectKepegawaianTab: (tab: KepegawaianTab) => void;
  onSelectKeuanganTab: (tab: KeuanganTab) => void;
  onLogout?: () => void;
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
}

export function LeftSidebar({
  activeView,
  administrasiTab,
  kepegawaianTab,
  keuanganTab,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectAdministrasiTab,
  onSelectKepegawaianTab,
  onSelectKeuanganTab,
  onLogout,
  onNotify,
}: LeftSidebarProps) {
  const [adminExpanded, setAdminExpanded] = useState(true);
  const [kepegawaianExpanded, setKepegawaianExpanded] = useState(true);
  const [keuanganExpanded, setKeuanganExpanded] = useState(true);

  // --- Profil Pengguna State ---
  const [userProfile, setUserProfile] = useState<UserProfile>(() => loadUserProfile());
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const profileFileInputRef = useRef<HTMLInputElement | null>(null);

  // Form edit states
  const [editNama, setEditNama] = useState(userProfile.nama);
  const [editNip, setEditNip] = useState(userProfile.nip);
  const [editHp, setEditHp] = useState(userProfile.hp);
  const [editEmail, setEditEmail] = useState(userProfile.email);
  const [editAlamat, setEditAlamat] = useState(userProfile.alamat);
  const [editFoto, setEditFoto] = useState(userProfile.foto);

  useEffect(() => {
    if (activeView === 'administrasi') setAdminExpanded(true);
    if (activeView === 'kepegawaian') setKepegawaianExpanded(true);
    if (activeView === 'keuangan') setKeuanganExpanded(true);
  }, [activeView]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleOpenProfileModal = () => {
    setEditNama(userProfile.nama);
    setEditNip(userProfile.nip);
    setEditHp(userProfile.hp);
    setEditEmail(userProfile.email);
    setEditAlamat(userProfile.alamat);
    setEditFoto(userProfile.foto);
    setShowProfileModal(true);
  };

  const handleUploadProfilePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await processImageFile(file, 256);
      setEditFoto(dataUrl);
      onNotify?.('Foto profil berhasil dimuat. Klik "Simpan Profil" untuk menyimpan.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto profil.';
      onNotify?.(msg, 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editNama.trim()) {
      onNotify?.('Nama pengguna tidak boleh kosong.', 'error');
      return;
    }

    const updated: UserProfile = {
      nama: editNama.trim(),
      nip: editNip.trim(),
      hp: editHp.trim(),
      email: editEmail.trim(),
      alamat: editAlamat.trim(),
      foto: editFoto,
    };

    saveUserProfile(updated);
    setUserProfile(updated);
    setShowProfileModal(false);
    onNotify?.('Profil pengguna berhasil diperbarui!', 'success');
  };

  const navContent = (
    <div className="space-y-4">
      <div>
        <p className="px-2.5 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Menu Utama
        </p>

        <nav aria-label="Menu navigasi kiri" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            const Icon = item.icon;
            const hasSubmenu =
              item.id === 'administrasi' ||
              item.id === 'kepegawaian' ||
              item.id === 'keuangan';
            const isExpanded =
              item.id === 'administrasi'
                ? adminExpanded
                : item.id === 'kepegawaian'
                  ? kepegawaianExpanded
                  : item.id === 'keuangan'
                    ? keuanganExpanded
                    : false;

            const handleMainClick = () => {
              if (item.id === 'administrasi') {
                if (activeView === 'administrasi') {
                  setAdminExpanded((prev) => !prev);
                } else {
                  setAdminExpanded(true);
                  onNavigate('administrasi');
                }
                return;
              }
              if (item.id === 'kepegawaian') {
                if (activeView === 'kepegawaian') {
                  setKepegawaianExpanded((prev) => !prev);
                } else {
                  setKepegawaianExpanded(true);
                  onNavigate('kepegawaian');
                }
                return;
              }
              if (item.id === 'keuangan') {
                if (activeView === 'keuangan') {
                  setKeuanganExpanded((prev) => !prev);
                } else {
                  setKeuanganExpanded(true);
                  onNavigate('keuangan');
                }
                return;
              }
              onNavigate(item.id);
              onCloseMobile();
            };

            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={handleMainClick}
                  aria-current={isActive ? 'page' : undefined}
                  aria-expanded={hasSubmenu ? isExpanded : undefined}
                  className={`group w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                      : 'text-black/85 dark:text-white/85 hover:bg-white/60 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45)]'
                        : 'glass-inset text-slate-700 dark:text-slate-300 group-hover:text-blue-700 dark:group-hover:text-blue-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm leading-tight truncate ${
                        isActive ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="block text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                      {item.subtitle}
                    </span>
                  </span>
                  {hasSubmenu && (
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>

                {/* Submenu Administrasi */}
                {item.id === 'administrasi' && isExpanded && (
                  <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                    {ADMINISTRASI_SUBMENUS.map((sub) => {
                      const subActive =
                        activeView === 'administrasi' && administrasiTab === sub.id;
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectAdministrasiTab(sub.id);
                            onCloseMobile();
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs sm:text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            subActive
                              ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white font-medium'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {sub.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Submenu Kepegawaian */}
                {item.id === 'kepegawaian' && isExpanded && (
                  <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                    {KEPEGAWAIAN_SUBMENUS.map((sub) => {
                      const subActive =
                        activeView === 'kepegawaian' && kepegawaianTab === sub.id;
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectKepegawaianTab(sub.id);
                            onCloseMobile();
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs sm:text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            subActive
                              ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white font-medium'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Submenu Keuangan */}
                {item.id === 'keuangan' && isExpanded && (
                  <div className="ml-4 pl-3 border-l border-white/60 dark:border-white/10 space-y-1">
                    {KEUANGAN_SUBMENUS.map((sub) => {
                      const subActive =
                        activeView === 'keuangan' && keuanganTab === sub.id;
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectKeuanganTab(sub.id);
                            onCloseMobile();
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs sm:text-[13px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            subActive
                              ? 'bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/[0.06] hover:text-black dark:hover:text-white font-medium'
                          }`}
                        >
                          <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Profil Pengguna di Paling Bawah Sidebar */}
      <div className="pt-3 border-t border-black/[0.08] dark:border-white/10">
        <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Profil Pengguna
        </p>
        <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl glass-inset hover:bg-white/70 dark:hover:bg-white/[0.08] transition-all border border-black/[0.04] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={handleOpenProfileModal}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-left group cursor-pointer focus-visible:outline-none"
            title="Buka &amp; Edit Profil Pengguna"
          >
            <div className="w-8 h-8 rounded-lg overflow-hidden glass-inset bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-xs border border-white/40 dark:border-white/10">
              {userProfile.foto ? (
                <img
                  src={userProfile.foto}
                  alt={userProfile.nama}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-black dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                {userProfile.nama}
              </span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {userProfile.nip ? `NIP. ${userProfile.nip}` : 'Administrator'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            title="Keluar / Logout dari Sistem"
            aria-label="Keluar / Logout dari Sistem"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar Kiri Desktop */}
      <aside
        aria-label="Menu Navigasi Kiri"
        className="hidden lg:block lg:w-60 xl:w-64 shrink-0 no-print"
      >
        <div className="sticky top-24 glass-panel rounded-2xl p-3.5 transition-colors">
          {navContent}
        </div>
      </aside>

      {/* Drawer Kiri Seluler & Tablet (< lg) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
          />
          <aside
            aria-label="Menu Navigasi Seluler"
            className="relative z-10 w-72 max-w-[85vw] h-full glass-dropdown p-4 overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/50 dark:border-white/10">
              <span className="font-display font-bold text-sm text-black dark:text-white">
                Menu Navigasi
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup menu navigasi"
                className="w-8 h-8 inline-flex items-center justify-center glass-btn-secondary rounded-lg text-black dark:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      {/* Pop-up Modal Profil Pengguna */}
      {showProfileModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 dark:bg-black/70 backdrop-blur-md overflow-y-auto"
        >
          <div className="relative glass-panel rounded-3xl max-w-md w-full p-6 sm:p-7 border border-white/20 dark:border-white/10 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.08] dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-black dark:text-white">
                    Profil Pengguna
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Informasi identitas akun dan kontak admin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center glass-btn-secondary text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/10"
                aria-label="Tutup modal profil"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile Avatar / Photo Selector */}
            <div className="py-4 flex flex-col items-center justify-center text-center gap-2.5">
              <input
                ref={profileFileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleUploadProfilePhoto}
                className="hidden"
              />
              <div className="relative group">
                <div className="w-20 h-20 rounded-2xl overflow-hidden glass-inset bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md border-2 border-white/60 dark:border-white/20 flex items-center justify-center text-white">
                  {editFoto ? (
                    <img
                      src={editFoto}
                      alt="Foto Profil"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-8 h-8 text-white/90" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => profileFileInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-md flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                  title="Upload / Ganti Foto Profil"
                  aria-label="Upload / Ganti Foto Profil"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => profileFileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold glass-btn-secondary text-black dark:text-white inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3 h-3" />
                  <span>Pilih Foto (JPG, JPEG, PNG)</span>
                </button>
                {editFoto && (
                  <button
                    type="button"
                    onClick={() => setEditFoto('')}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                    title="Hapus foto profil"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            {/* Edit Form */}
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-black dark:text-white mb-1">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={editNama}
                    onChange={(e) => setEditNama(e.target.value)}
                    placeholder="Contoh: Ropidin Nugraha, S.Pd"
                    className="w-full h-9 pl-9 pr-3 rounded-xl glass-input text-xs text-black dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-black dark:text-white mb-1">
                  NIP (Nomor Induk Pegawai)
                </label>
                <input
                  type="text"
                  value={editNip}
                  onChange={(e) => setEditNip(e.target.value)}
                  placeholder="Contoh: 19850712 201001 1 008"
                  className="w-full h-9 px-3 rounded-xl glass-input text-xs text-black dark:text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-black dark:text-white mb-1">
                    Nomor HP / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={editHp}
                      onChange={(e) => setEditHp(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="w-full h-9 pl-9 pr-3 rounded-xl glass-input text-xs text-black dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-black dark:text-white mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="Contoh: ropidinnugraha@gmail.com"
                      className="w-full h-9 pl-9 pr-3 rounded-xl glass-input text-xs text-black dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-black dark:text-white mb-1">
                  Alamat
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                  <textarea
                    rows={2}
                    value={editAlamat}
                    onChange={(e) => setEditAlamat(e.target.value)}
                    placeholder="Contoh: Kecamatan Selaawi, Kabupaten Garut, Jawa Barat"
                    className="w-full p-2.5 pl-9 rounded-xl glass-input text-xs text-black dark:text-white resize-none"
                  />
                </div>
              </div>

              <div className="pt-3.5 border-t border-black/[0.08] dark:border-white/10 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 border border-rose-500/20 inline-flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium glass-btn-secondary text-black dark:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold glass-btn-primary text-white shadow-xs"
                  >
                    Simpan Profil
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Logout */}
      {showLogoutConfirm && (
        <ConfirmDialog
          open={showLogoutConfirm}
          title="Konfirmasi Logout"
          message="Apakah Anda yakin ingin keluar dari sistem? Anda harus memasukkan username dan password atau sidik jari untuk login kembali."
          confirmLabel="Ya, Logout"
          onConfirm={() => {
            setShowLogoutConfirm(false);
            setShowProfileModal(false);
            onLogout?.();
          }}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      )}
    </>
  );
}
