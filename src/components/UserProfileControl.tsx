import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  loadUserProfile,
  processImageFile,
  saveUserProfile,
  type UserProfile,
} from '../utils/authStorage';
import { ConfirmDialog } from './ConfirmDialog';

interface UserProfileControlProps {
  compact?: boolean;
  onLogout?: () => void;
  onNotify?: (message: string, variant?: 'success' | 'error') => void;
}

export function UserProfileControl({
  compact = false,
  onLogout,
  onNotify,
}: UserProfileControlProps) {
  const [userProfile, setUserProfile] = useState<UserProfile>(() => loadUserProfile());
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const profileFileInputRef = useRef<HTMLInputElement | null>(null);

  const [editNama, setEditNama] = useState(userProfile.nama);
  const [editNip, setEditNip] = useState(userProfile.nip);
  const [editHp, setEditHp] = useState(userProfile.hp);
  const [editEmail, setEditEmail] = useState(userProfile.email);
  const [editAlamat, setEditAlamat] = useState(userProfile.alamat);
  const [editFoto, setEditFoto] = useState(userProfile.foto);

  useEffect(() => {
    const sync = () => setUserProfile(loadUserProfile());
    window.addEventListener('user-profile-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('user-profile-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const handleOpenProfileModal = () => {
    const latest = loadUserProfile();
    setEditNama(latest.nama);
    setEditNip(latest.nip);
    setEditHp(latest.hp);
    setEditEmail(latest.email);
    setEditAlamat(latest.alamat);
    setEditFoto(latest.foto);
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

  return (
    <>
      <div
        className={`flex items-center justify-between gap-1.5 rounded-xl glass-inset border border-black/[0.05] dark:border-white/[0.08] ${
          compact ? 'p-1 pr-1.5' : 'p-1.5'
        }`}
      >
        <button
          type="button"
          onClick={handleOpenProfileModal}
          className="flex items-center gap-2 min-w-0 text-left group cursor-pointer focus-visible:outline-none rounded-lg px-1 py-0.5"
          title="Buka & Edit Profil Pengguna"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg overflow-hidden bg-gradient-to-br from-[#40916C] to-[#1B4332] flex items-center justify-center text-white shrink-0 shadow-xs border border-white/40 dark:border-white/10">
            {userProfile.foto ? (
              <img
                src={userProfile.foto}
                alt={userProfile.nama}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </div>
          <div className={`min-w-0 ${compact ? 'hidden sm:block max-w-[140px]' : 'flex-1'}`}>
            <span className="block text-xs font-semibold text-[#18261E] dark:text-[#ECF4EF] truncate group-hover:text-[#2D6A4F] dark:group-hover:text-emerald-400 transition-colors leading-tight">
              {userProfile.nama}
            </span>
            <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-tight">
              {userProfile.nip ? `NIP. ${userProfile.nip}` : 'Administrator'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setShowLogoutConfirm(true)}
          title="Keluar / Logout dari Sistem"
          aria-label="Keluar / Logout dari Sistem"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {showProfileModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 dark:bg-black/70 backdrop-blur-md overflow-y-auto"
          >
            <div className="relative glass-panel rounded-3xl max-w-md w-full p-6 sm:p-7 border border-white/20 dark:border-white/10 shadow-2xl my-8">
              <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.08] dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#40916C] to-[#1B4332] text-white flex items-center justify-center shadow-xs">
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

              <div className="py-4 flex flex-col items-center justify-center text-center gap-2.5">
                <input
                  ref={profileFileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={handleUploadProfilePhoto}
                  className="hidden"
                />
                <div className="relative group">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden glass-inset bg-gradient-to-br from-[#40916C] to-[#1B4332] shadow-md border-2 border-white/60 dark:border-white/20 flex items-center justify-center text-white">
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
                    className="absolute -bottom-1 -right-1 w-7 h-7 rounded-lg bg-[#2D6A4F] hover:bg-[#1B4332] text-white shadow-md flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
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
          </div>,
          document.body
        )}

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
