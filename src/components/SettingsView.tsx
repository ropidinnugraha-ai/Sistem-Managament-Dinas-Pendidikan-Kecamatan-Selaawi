import { Award, BookOpen, Building2, Check, Clock, Edit3, Fingerprint, GraduationCap, Image, KeyRound, Landmark, Mail, Moon, Phone, Shield, Sun, Trash2, Upload, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { ThemeMode } from '../types/finance';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from '../utils/excelImport';
import { loadAuthConfig, processImageFile, saveAuthConfig } from '../utils/authStorage';
import { registerDeviceBiometric } from '../utils/biometricAuth';
import {
  loadClockFormat,
  loadCustomIcon,
  loadCustomTitle,
  saveClockFormat,
  saveCustomIcon,
  saveCustomTitle,
} from '../utils/storage';
import { DatabaseStorageSection } from './DatabaseStorageSection';
import { ExcelImportSection } from './ExcelImportSection';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  theme: ThemeMode;
  schoolCount: number;
  mediaCount: number;
  onThemeChange: (theme: ThemeMode) => void;
  transactionCount: number;
  boundFileName: string | null;
  lastFileSyncAt: string | null;
  onBindLocalFile: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onUnbindLocalFile: () => Promise<void>;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => Promise<void>;
  excelCounts: {
    daftar1Siswa: number;
    daftar1Guru: number;
    daftar1Tendik: number;
    profilSekolah: number;
    profilGuru: number;
    profilTendik: number;
  };
  onImportExcelComplete: (
    result: ExcelImportResult,
    mode: ExcelImportMode
  ) => { added: number; updated: number; total: number };
  onNavigateAfterImport: (target: ExcelImportTarget) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const ICON_OPTIONS = [
  { id: 'building', label: 'Gedung / Kantor' },
  { id: 'graduation', label: 'Toga / Pendidikan' },
  { id: 'award', label: 'Penghargaan / Lencana' },
  { id: 'shield', label: 'Perisai Keamanan' },
  { id: 'book', label: 'Buku / Catatan' },
  { id: 'landmark', label: 'Gedung Resmi / Pemerintahan' },
];

export function SettingsView({
  theme,
  schoolCount,
  mediaCount,
  onThemeChange,
  transactionCount,
  boundFileName,
  lastFileSyncAt,
  onBindLocalFile,
  onSyncNow,
  onUnbindLocalFile,
  onExportBackup,
  onRestoreBackup,
  excelCounts,
  onImportExcelComplete,
  onNavigateAfterImport,
  onNotify,
}: SettingsViewProps) {
  const { isInstalled } = usePWAInstall();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [swReady, setSwReady] = useState(false);

  const [titleInput, setTitleInput] = useState(() => loadCustomTitle());
  const [clockFormat, setClockFormat] = useState<'24h' | '12h'>(() => loadClockFormat());
  const [selectedIcon, setSelectedIcon] = useState(() => loadCustomIcon());
  const iconFileInputRef = useRef<HTMLInputElement | null>(null);

  // --- Auth & Credentials Settings State ---
  const [authConfig, setAuthConfig] = useState(() => loadAuthConfig());
  const [newUsername, setNewUsername] = useState(authConfig.username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [hpInput, setHpInput] = useState(authConfig.hp);
  const [emailInput, setEmailInput] = useState(authConfig.email);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleSaveTitle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleInput.trim();
    if (!trimmed) {
      onNotify('Nama Headbar tidak boleh kosong.', 'error');
      return;
    }
    saveCustomTitle(trimmed);
    onNotify('Nama Headbar dan layar utama berhasil diperbarui.', 'success');
  };

  const handleClockChange = (format: '24h' | '12h') => {
    setClockFormat(format);
    saveClockFormat(format);
    onNotify(`Format jam berhasil diubah ke ${format === '12h' ? '12 Jam (AM/PM)' : '24 Jam'}.`, 'success');
  };

  const handleIconChange = (iconKey: string) => {
    setSelectedIcon(iconKey);
    saveCustomIcon(iconKey);
    onNotify('Icon Headbar & layar login berhasil diperbarui.', 'success');
  };

  const handleUploadIconFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await processImageFile(file, 256);
      setSelectedIcon(dataUrl);
      saveCustomIcon(dataUrl);
      onNotify('Foto icon Headbar & Layar Login dari perangkat berhasil diunggah dan disimpan!', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      onNotify(msg, 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleUpdateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) {
      onNotify('Username tidak boleh kosong.', 'error');
      return;
    }

    let updatedPass = authConfig.passwordHash;
    if (newPassword.trim()) {
      if (currentPassword !== authConfig.passwordHash) {
        onNotify('Password saat ini salah. Masukkan password yang benar untuk mengubah password.', 'error');
        return;
      }
      updatedPass = newPassword.trim();
    }

    const updated = {
      ...authConfig,
      username: newUsername.trim(),
      passwordHash: updatedPass,
      hp: hpInput.trim(),
      email: emailInput.trim(),
    };
    saveAuthConfig(updated);
    setAuthConfig(updated);
    setCurrentPassword('');
    setNewPassword('');
    onNotify('Informasi akun (username, password, nomor HP & email) berhasil diperbarui!', 'success');
  };

  const handleToggleFingerprint = async () => {
    if (authConfig.hasFingerprint) {
      const updated = {
        ...authConfig,
        hasFingerprint: false,
        fingerprintCredentialId: undefined,
      };
      saveAuthConfig(updated);
      setAuthConfig(updated);
      onNotify('Login sidik jari perangkat dinonaktifkan.', 'success');
      return;
    }

    onNotify('Mempersiapkan sensor... Sentuh sensor sidik jari perangkat Anda saat dialog sistem muncul.', 'success');
    const res = await registerDeviceBiometric(authConfig.username);
    if (res.success) {
      setAuthConfig(loadAuthConfig());
      onNotify(res.message, 'success');
    } else {
      onNotify(res.message, 'error');
    }
  };

  const appStatusLabel = isInstalled
    ? 'Terpasang sebagai WebApp'
    : swReady
      ? 'Siap offline'
      : 'Siap dipasang';

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header Ringkas */}
      <header className="px-1">
        <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight text-black dark:text-white">
          Pengaturan
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Preferensi tampilan, akun login, fingerprint, nama headbar, icon, format jam, dan data lokal
        </p>
      </header>

      {/* Panel Preferensi Kustomisasi */}
      <div className="glass-panel rounded-2xl divide-y divide-black/[0.06] dark:divide-white/10 transition-colors">
        {/* Akun Login (Username, Password, Fingerprint, HP, Email) */}
        <section aria-label="Pengaturan Akun & Login" className="px-6 py-5 space-y-4">
          <div>
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Akun Login, Keamanan &amp; Fingerprint</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Kelola username, password, nomor HP dan email untuk pemulihan, serta aktifkan login sidik jari
            </p>
          </div>

          <form onSubmit={handleUpdateAccount} className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Username Login
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Nomor HP (untuk Reset Password)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={hpInput}
                  onChange={(e) => setHpInput(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Email (untuk Reset Password)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@selaawi.go.id"
                  className="w-full min-h-[40px] pl-10 pr-3 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Password Saat Ini (Diperlukan jika ubah password)
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Kosongkan jika tidak mengubah password"
                className="w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Password Baru
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kosongkan jika tetap menggunakan password lama"
                className="w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2 flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl glass-inset flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                  <Fingerprint className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-black dark:text-white">
                    Login Biometrik Fingerprint (Sidik Jari)
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {authConfig.hasFingerprint ? 'Aktif · Dapat digunakan pada halaman login' : 'Nonaktif'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleFingerprint}
                className={`min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  authConfig.hasFingerprint
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/25'
                    : 'glass-btn-primary text-white'
                }`}
              >
                {authConfig.hasFingerprint ? 'Nonaktifkan Fingerprint' : 'Tambah / Aktifkan Fingerprint'}
              </button>
            </div>

            <div className="md:col-span-2 flex justify-end pt-3">
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm"
              >
                Simpan Perubahan Akun
              </button>
            </div>
          </form>
        </section>

        {/* Rubah Nama di Headbar & Login */}
        <section aria-label="Ubah Nama Aplikasi" className="px-6 py-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Nama Headbar &amp; Halaman Utama</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Sesuaikan nama instansi atau judul sistem yang tampil di bilah atas (Headbar) dan layar utama
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveTitle} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              required
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Contoh: Sistem Management Dinas Pendidikan Kecamatan Selaawi"
              className="flex-1 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[40px] px-4 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold shrink-0 shadow-sm"
            >
              Simpan Nama
            </button>
          </form>
        </section>

        {/* Ganti Icon di Headbar & Layar Utama (Dukungan Upload Foto JPG/JPEG/PNG) */}
        <section aria-label="Ganti Icon Aplikasi" className="px-6 py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
                <Image className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <span>Icon Headbar &amp; Layar Utama</span>
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Pilih simbol ikon resmi atau upload foto/logo dari penyimpanan internal (format JPG, JPEG, PNG)
              </p>
            </div>

            {/* Hidden file input */}
            <input
              ref={iconFileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={handleUploadIconFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => iconFileInputRef.current?.click()}
              className="min-h-[38px] px-3.5 py-2 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 shrink-0 self-start sm:self-center shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload Foto (JPG, JPEG, PNG)</span>
            </button>
          </div>

          {/* Jika icon saat ini berupa foto kustom hasil upload */}
          {selectedIcon && (selectedIcon.startsWith('data:image/') || selectedIcon.startsWith('http')) && (
            <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden glass-inset border border-blue-500/40 shadow-xs shrink-0">
                  <img
                    src={selectedIcon}
                    alt="Foto Kustom Terpilih"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <p className="text-xs sm:text-sm font-semibold text-blue-700 dark:text-blue-300">
                      Foto Kustom Aktif
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    Foto dari penyimpanan lokal sedang diterapkan pada Headbar dan Layar Login
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => iconFileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold glass-btn-secondary text-black dark:text-white"
                >
                  Ganti Foto
                </button>
                <button
                  type="button"
                  onClick={() => handleIconChange('building')}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 transition-colors"
                  title="Kembalikan ke ikon bawaan"
                  aria-label="Kembalikan ke ikon bawaan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              Atau pilih ikon bawaan:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {ICON_OPTIONS.map((opt) => {
                const isSelected = selectedIcon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleIconChange(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col items-center justify-center gap-2 ${
                      isSelected
                        ? 'bg-blue-500/15 border-blue-600 text-blue-700 dark:text-blue-300 font-semibold shadow-xs'
                        : 'border-black/[0.08] dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg glass-inset flex items-center justify-center">
                      {opt.id === 'graduation' ? (
                        <GraduationCap className="w-4 h-4" />
                      ) : opt.id === 'award' ? (
                        <Award className="w-4 h-4" />
                      ) : opt.id === 'shield' ? (
                        <Shield className="w-4 h-4" />
                      ) : opt.id === 'book' ? (
                        <BookOpen className="w-4 h-4" />
                      ) : opt.id === 'landmark' ? (
                        <Landmark className="w-4 h-4" />
                      ) : (
                        <Building2 className="w-4 h-4" />
                      )}
                    </span>
                    <span className="text-[11px] text-center truncate w-full">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Format Jam (12 Jam AM/PM atau 24 Jam) */}
        <section aria-label="Format Jam Realtime" className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Format Jam Realtime</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Pilih tampilan penunjuk waktu di bilah atas antara format 24 Jam atau 12 Jam (AM/PM)
            </p>
          </div>

          <div className="inline-flex items-center p-1 glass-inset rounded-xl shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={() => handleClockChange('24h')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                clockFormat === '24h'
                  ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              24 Jam
            </button>
            <button
              type="button"
              onClick={() => handleClockChange('12h')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                clockFormat === '12h'
                  ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              12 Jam (AM/PM)
            </button>
          </div>
        </section>

        {/* Tampilan Aplikasi (Tema) */}
        <section
          aria-label="Pengaturan Tema Tampilan"
          className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              Tampilan Aplikasi
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {theme === 'dark'
                ? 'Mode gelap aktif untuk kenyamanan di pencahayaan redup.'
                : 'Mode terang aktif dengan kontras tinggi dan bersih.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center shrink-0">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              className={`inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium transition-colors ${
                theme === 'light'
                  ? 'text-black dark:text-white font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Terang</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={
                theme === 'dark'
                  ? 'Geser untuk mengaktifkan Mode Terang'
                  : 'Geser untuk mengaktifkan Mode Gelap'
              }
              onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
              className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
                theme === 'dark'
                  ? 'bg-blue-600'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
                  theme === 'dark' ? 'translate-x-6' : 'translate-x-0'
                }`}
              >
                {theme === 'dark' ? (
                  <Moon className="w-3 h-3 text-blue-600" />
                ) : (
                  <Sun className="w-3 h-3 text-amber-500" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium transition-colors ${
                theme === 'dark'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-black dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gelap</span>
            </button>
          </div>
        </section>

        {/* Status WebApp & Pemasangan */}
        <section
          aria-label="Aplikasi WebApp dan Mode Offline"
          className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm sm:text-base text-black dark:text-white">
              Aplikasi WebApp
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {appStatusLabel}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className={isOnline ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                {isOnline ? 'Terhubung ke jaringan' : 'Mode offline'}
              </span>
            </p>
          </div>

          <div className="shrink-0 self-start sm:self-center">
            <PWAInstallButton />
          </div>
        </section>
      </div>

      {/* Impor Data Excel */}
      <ExcelImportSection
        counts={excelCounts}
        onImportComplete={onImportExcelComplete}
        onNavigateToTarget={onNavigateAfterImport}
        onNotify={onNotify}
      />

      {/* Penyimpanan & Cadangan */}
      <DatabaseStorageSection
        transactionCount={transactionCount}
        schoolCount={schoolCount}
        mediaCount={mediaCount}
        boundFileName={boundFileName}
        lastFileSyncAt={lastFileSyncAt}
        onBindLocalFile={onBindLocalFile}
        onSyncNow={onSyncNow}
        onUnbindLocalFile={onUnbindLocalFile}
        onExportBackup={onExportBackup}
        onRestoreBackup={onRestoreBackup}
      />
    </div>
  );
}
