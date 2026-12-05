import { useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  Check,
  Download,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  KepegawaianStatus,
  KepegawaianTab,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  SchoolItem,
} from '../types/finance';
import { DAFTAR1_SCHOOL_PRESETS } from '../utils/daftar1Template';

interface KepegawaianViewProps {
  activeTab: KepegawaianTab;
  onTabChange: (tab: KepegawaianTab) => void;
  schools: SchoolItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  onSaveProfilSekolah: (payload: Omit<ProfilSekolahItem, 'id'>, editId?: string) => void;
  onDeleteProfilSekolah: (id: string) => void;
  onLoadPresetSekolah: () => void;
  onSaveProfilGuru: (payload: Omit<ProfilGuruItem, 'id'>, editId?: string) => void;
  onDeleteProfilGuru: (id: string) => void;
  onSaveProfilTendik: (payload: Omit<ProfilTendikItem, 'id'>, editId?: string) => void;
  onDeleteProfilTendik: (id: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const AGAMA_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Budha',
  'Konghucu',
  'Lainnya',
];

const JENIS_PTK_GURU_OPTIONS = [
  'Guru Kelas',
  'Guru PAI',
  'Guru PJOK',
  'Guru Mapel Lainnya',
  'Kepala Sekolah',
];

const JENIS_PTK_TENDIK_OPTIONS = [
  'Tenaga Administrasi',
  'Penjaga Sekolah',
  'Pustakawan',
  'Operator Sekolah',
  'Tenaga Teknis Lainnya',
];

const PENDIDIKAN_GURU_OPTIONS = ['SMA / Sederajat', 'D2', 'D3', 'D4 / S1', 'S2', 'S3'];
const PENDIDIKAN_TENDIK_OPTIONS = [
  'SD',
  'SMP',
  'SMA / Sederajat',
  'D2',
  'D3',
  'D4 / S1',
  'S2',
  'S3',
];

function escapeCsvCell(value: string): string {
  const safe = String(value ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

function downloadCsvFile(filename: string, headers: string[], rows: string[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function KepegawaianView({
  activeTab,
  onTabChange,
  schools,
  profilSekolahList,
  profilGuruList,
  profilTendikList,
  onSaveProfilSekolah,
  onDeleteProfilSekolah,
  onLoadPresetSekolah,
  onSaveProfilGuru,
  onDeleteProfilGuru,
  onSaveProfilTendik,
  onDeleteProfilTendik,
  onNotify,
}: KepegawaianViewProps) {
  // --- State Profil Sekolah ---
  const [editingSekolahId, setEditingSekolahId] = useState<string | null>(null);
  const [skNama, setSkNama] = useState('');
  const [skNpsn, setSkNpsn] = useState('');
  const [skStatus, setSkStatus] = useState<'Negeri' | 'Swasta'>('Negeri');
  const [skKepsek, setSkKepsek] = useState('');
  const [skNipKepsek, setSkNipKepsek] = useState('');
  const [skGolonganJabatan, setSkGolonganJabatan] = useState('');
  const [skGugus, setSkGugus] = useState('');
  const [skNamaPengawas, setSkNamaPengawas] = useState('');
  const [skAlamat, setSkAlamat] = useState('');
  const [skSearch, setSkSearch] = useState('');

  // --- State Profil Guru ---
  const [editingGuruId, setEditingGuruId] = useState<string | null>(null);
  const [grNama, setGrNama] = useState('');
  const [grNip, setGrNip] = useState('');
  const [grTtl, setGrTtl] = useState('');
  const [grStatus, setGrStatus] = useState<KepegawaianStatus>('ASN');
  const [grAgama, setGrAgama] = useState('Islam');
  const [grJenisPtk, setGrJenisPtk] = useState('Guru Kelas');
  const [grPendidikan, setGrPendidikan] = useState('D4 / S1');
  const [grSertifikasi, setGrSertifikasi] = useState('');
  const [grSearch, setGrSearch] = useState('');
  const [grStatusFilter, setGrStatusFilter] = useState<'semua' | KepegawaianStatus>('semua');
  const [grJenisPtkFilter, setGrJenisPtkFilter] = useState<string>('semua');
  const [grPendidikanFilter, setGrPendidikanFilter] = useState<string>('semua');
  const [grSertifikasiFilter, setGrSertifikasiFilter] = useState<string>('semua');

  // --- State Profil Tendik ---
  const [editingTendikId, setEditingTendikId] = useState<string | null>(null);
  const [tdNama, setTdNama] = useState('');
  const [tdNip, setTdNip] = useState('');
  const [tdTtl, setTdTtl] = useState('');
  const [tdStatus, setTdStatus] = useState<KepegawaianStatus>('Non ASN');
  const [tdAgama, setTdAgama] = useState('Islam');
  const [tdJenisPtk, setTdJenisPtk] = useState('Tenaga Administrasi');
  const [tdPendidikan, setTdPendidikan] = useState('SMA / Sederajat');
  const [tdSearch, setTdSearch] = useState('');
  const [tdStatusFilter, setTdStatusFilter] = useState<'semua' | KepegawaianStatus>('semua');

  const schoolSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const preset of DAFTAR1_SCHOOL_PRESETS) names.add(preset.namaSekolah);
    for (const s of schools) names.add(s.nama);
    return Array.from(names);
  }, [schools]);

  // --- Sekolah Handlers ---
  const resetSekolahForm = () => {
    setEditingSekolahId(null);
    setSkNama('');
    setSkNpsn('');
    setSkStatus('Negeri');
    setSkKepsek('');
    setSkNipKepsek('');
    setSkGolonganJabatan('');
    setSkGugus('');
    setSkNamaPengawas('');
    setSkAlamat('');
  };

  const handleSekolahNameChange = (value: string) => {
    setSkNama(value);
    const preset = DAFTAR1_SCHOOL_PRESETS.find(
      (p) => p.namaSekolah.toLowerCase() === value.trim().toLowerCase()
    );
    if (preset && !editingSekolahId) {
      if (!skNpsn.trim()) setSkNpsn(preset.npsn);
      setSkStatus(preset.statusSekolah === 'S' ? 'Swasta' : 'Negeri');
    }
  };

  const handleSekolahSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!skNama.trim()) {
      onNotify('Nama sekolah tidak boleh kosong.', 'error');
      return;
    }
    onSaveProfilSekolah(
      {
        namaSekolah: skNama.trim(),
        npsn: skNpsn.trim(),
        status: skStatus,
        namaKepalaSekolah: skKepsek.trim(),
        nipKepalaSekolah: skNipKepsek.trim(),
        golonganJabatan: skGolonganJabatan.trim(),
        gugus: skGugus.trim(),
        namaPengawas: skNamaPengawas.trim(),
        alamat: skAlamat.trim(),
      },
      editingSekolahId ?? undefined
    );
    resetSekolahForm();
  };

  const handleEditSekolah = (item: ProfilSekolahItem) => {
    setEditingSekolahId(item.id);
    setSkNama(item.namaSekolah);
    setSkNpsn(item.npsn);
    setSkStatus(item.status);
    setSkKepsek(item.namaKepalaSekolah);
    setSkNipKepsek(item.nipKepalaSekolah);
    setSkGolonganJabatan(item.golonganJabatan);
    setSkGugus(item.gugus);
    setSkNamaPengawas(item.namaPengawas);
    setSkAlamat(item.alamat);
  };

  const filteredSekolah = useMemo(() => {
    const q = skSearch.trim().toLowerCase();
    if (!q) return profilSekolahList;
    return profilSekolahList.filter((item) =>
      `${item.namaSekolah} ${item.npsn} ${item.status} ${item.namaKepalaSekolah} ${item.nipKepalaSekolah} ${item.golonganJabatan} ${item.gugus} ${item.namaPengawas} ${item.alamat}`
        .toLowerCase()
        .includes(q)
    );
  }, [profilSekolahList, skSearch]);

  // --- Guru Handlers ---
  const resetGuruForm = () => {
    setEditingGuruId(null);
    setGrNama('');
    setGrNip('');
    setGrTtl('');
    setGrStatus('ASN');
    setGrAgama('Islam');
    setGrJenisPtk('Guru Kelas');
    setGrPendidikan('D4 / S1');
    setGrSertifikasi('');
  };

  const handleGuruSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!grNama.trim()) {
      onNotify('Nama guru tidak boleh kosong.', 'error');
      return;
    }
    onSaveProfilGuru(
      {
        nama: grNama.trim(),
        nip: grNip.trim(),
        tempatTanggalLahir: grTtl.trim(),
        status: grStatus,
        agama: grAgama,
        jenisPtk: grJenisPtk,
        pendidikanTerakhir: grPendidikan,
        tahunSertifikasi: grSertifikasi.trim(),
      },
      editingGuruId ?? undefined
    );
    resetGuruForm();
  };

  const handleEditGuru = (item: ProfilGuruItem) => {
    setEditingGuruId(item.id);
    setGrNama(item.nama);
    setGrNip(item.nip);
    setGrTtl(item.tempatTanggalLahir);
    setGrStatus(item.status);
    setGrAgama(item.agama);
    setGrJenisPtk(item.jenisPtk);
    setGrPendidikan(item.pendidikanTerakhir);
    setGrSertifikasi(item.tahunSertifikasi);
  };

  const availableSertifikasiYears = useMemo(() => {
    const years = new Set<string>();
    for (const g of profilGuruList) {
      if (g.tahunSertifikasi.trim()) years.add(g.tahunSertifikasi.trim());
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [profilGuruList]);

  const filteredGuru = useMemo(() => {
    const q = grSearch.trim().toLowerCase();
    return profilGuruList.filter((item) => {
      if (grStatusFilter !== 'semua' && item.status !== grStatusFilter) return false;
      if (grJenisPtkFilter !== 'semua' && item.jenisPtk !== grJenisPtkFilter) return false;
      if (grPendidikanFilter !== 'semua' && item.pendidikanTerakhir !== grPendidikanFilter) return false;
      if (grSertifikasiFilter !== 'semua') {
        if (grSertifikasiFilter === 'sudah' && !item.tahunSertifikasi.trim()) return false;
        if (grSertifikasiFilter === 'belum' && item.tahunSertifikasi.trim()) return false;
        if (grSertifikasiFilter !== 'sudah' && grSertifikasiFilter !== 'belum' && item.tahunSertifikasi.trim() !== grSertifikasiFilter) return false;
      }
      if (!q) return true;
      return `${item.nama} ${item.nip} ${item.tempatTanggalLahir} ${item.status} ${item.agama} ${item.jenisPtk} ${item.pendidikanTerakhir} ${item.tahunSertifikasi}`
        .toLowerCase()
        .includes(q);
    });
  }, [profilGuruList, grSearch, grStatusFilter, grJenisPtkFilter, grPendidikanFilter, grSertifikasiFilter]);

  // --- Tendik Handlers ---
  const resetTendikForm = () => {
    setEditingTendikId(null);
    setTdNama('');
    setTdNip('');
    setTdTtl('');
    setTdStatus('Non ASN');
    setTdAgama('Islam');
    setTdJenisPtk('Tenaga Administrasi');
    setTdPendidikan('SMA / Sederajat');
  };

  const handleTendikSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!tdNama.trim()) {
      onNotify('Nama tendik tidak boleh kosong.', 'error');
      return;
    }
    onSaveProfilTendik(
      {
        nama: tdNama.trim(),
        nip: tdNip.trim(),
        tempatTanggalLahir: tdTtl.trim(),
        status: tdStatus,
        agama: tdAgama,
        jenisPtk: tdJenisPtk,
        pendidikanTerakhir: tdPendidikan,
      },
      editingTendikId ?? undefined
    );
    resetTendikForm();
  };

  const handleEditTendik = (item: ProfilTendikItem) => {
    setEditingTendikId(item.id);
    setTdNama(item.nama);
    setTdNip(item.nip);
    setTdTtl(item.tempatTanggalLahir);
    setTdStatus(item.status);
    setTdAgama(item.agama);
    setTdJenisPtk(item.jenisPtk);
    setTdPendidikan(item.pendidikanTerakhir);
  };

  const filteredTendik = useMemo(() => {
    const q = tdSearch.trim().toLowerCase();
    return profilTendikList.filter((item) => {
      if (tdStatusFilter !== 'semua' && item.status !== tdStatusFilter) return false;
      if (!q) return true;
      return `${item.nama} ${item.nip} ${item.tempatTanggalLahir} ${item.status} ${item.agama} ${item.jenisPtk} ${item.pendidikanTerakhir}`
        .toLowerCase()
        .includes(q);
    });
  }, [profilTendikList, tdSearch, tdStatusFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Submenu Kepegawaian */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Kepegawaian
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Kelola data Profil Sekolah, Profil Guru, dan Profil Tendik Kecamatan Selaawi
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Submenu Kepegawaian"
          className="inline-flex items-center p-1 glass-inset rounded-xl self-start lg:self-center overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profil-sekolah'}
            onClick={() => onTabChange('profil-sekolah')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'profil-sekolah'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Profil Sekolah</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profil-guru'}
            onClick={() => onTabChange('profil-guru')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'profil-guru'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Profil Guru</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profil-tendik'}
            onClick={() => onTabChange('profil-tendik')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'profil-tendik'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Profil Tendik</span>
          </button>
        </div>
      </div>

      {/* TAB 1: PROFIL SEKOLAH */}
      {activeTab === 'profil-sekolah' && (
        <div className="space-y-6">
          <section className="glass-panel rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-white/50 dark:border-white/10">
              <div>
                <h3 className="font-display font-bold text-base text-black dark:text-white">
                  {editingSekolahId ? 'Edit Profil Sekolah' : 'Tambah Profil Sekolah'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Isian data identitas sekolah: Nama Sekolah, NPSN, Status, Kepala Sekolah, Golongan/Jabatan, Gugus, Nama Pengawas, dan Alamat
                </p>
              </div>
              <button
                type="button"
                onClick={onLoadPresetSekolah}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white self-start sm:self-center"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Muat 29 Sekolah Kecamatan</span>
              </button>
            </div>

            <form onSubmit={handleSekolahSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-5">
                <label
                  htmlFor="sk-nama"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Nama Sekolah
                </label>
                <input
                  id="sk-nama"
                  type="text"
                  list="kepegawaian-school-presets"
                  required
                  value={skNama}
                  onChange={(e) => handleSekolahNameChange(e.target.value)}
                  placeholder="Contoh: SDN 1 SELAAWI"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <datalist id="kepegawaian-school-presets">
                  {schoolSuggestions.map((nama) => (
                    <option key={nama} value={nama} />
                  ))}
                </datalist>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="sk-npsn"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  NPSN
                </label>
                <input
                  id="sk-npsn"
                  type="text"
                  value={skNpsn}
                  onChange={(e) => setSkNpsn(e.target.value)}
                  placeholder="Contoh: 20226702"
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="sk-status"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Status
                </label>
                <select
                  id="sk-status"
                  value={skStatus}
                  onChange={(e) => setSkStatus(e.target.value as 'Negeri' | 'Swasta')}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  <option value="Negeri">Negeri</option>
                  <option value="Swasta">Swasta</option>
                </select>
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="sk-kepsek"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Nama Kepala Sekolah
                </label>
                <input
                  id="sk-kepsek"
                  type="text"
                  value={skKepsek}
                  onChange={(e) => setSkKepsek(e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="sk-nip-kepsek"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  NIP Kepala Sekolah
                </label>
                <input
                  id="sk-nip-kepsek"
                  type="text"
                  value={skNipKepsek}
                  onChange={(e) => setSkNipKepsek(e.target.value)}
                  placeholder="Contoh: 19750101..."
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="sk-golongan-jabatan"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Golongan/Jabatan
                </label>
                <input
                  id="sk-golongan-jabatan"
                  type="text"
                  value={skGolonganJabatan}
                  onChange={(e) => setSkGolonganJabatan(e.target.value)}
                  placeholder="Contoh: Pembina Tk. I / IV.b"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="sk-gugus"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Gugus
                </label>
                <input
                  id="sk-gugus"
                  type="text"
                  value={skGugus}
                  onChange={(e) => setSkGugus(e.target.value)}
                  placeholder="Contoh: Gugus I"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="sk-pengawas"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Nama Pengawas
                </label>
                <input
                  id="sk-pengawas"
                  type="text"
                  value={skNamaPengawas}
                  onChange={(e) => setSkNamaPengawas(e.target.value)}
                  placeholder="Nama pengawas pembina"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-5">
                <label
                  htmlFor="sk-alamat"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Alamat
                </label>
                <input
                  id="sk-alamat"
                  type="text"
                  value={skAlamat}
                  onChange={(e) => setSkAlamat(e.target.value)}
                  placeholder="Alamat lengkap sekolah"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-1">
                {editingSekolahId && (
                  <button
                    type="button"
                    onClick={resetSekolahForm}
                    className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  {editingSekolahId ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{editingSekolahId ? 'Simpan Perubahan' : 'Simpan Profil Sekolah'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-black dark:text-white">
                  Daftar Profil Sekolah
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  Menampilkan {filteredSekolah.length} dari {profilSekolahList.length} sekolah
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={skSearch}
                    onChange={(e) => setSkSearch(e.target.value)}
                    placeholder="Cari sekolah, NPSN, kepsek..."
                    className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      'profil-sekolah-selaawi.csv',
                      [
                        'No',
                        'Nama Sekolah',
                        'NPSN',
                        'Status',
                        'Nama Kepala Sekolah',
                        'NIP Kepala Sekolah',
                        'Golongan/Jabatan',
                        'Gugus',
                        'Nama Pengawas',
                        'Alamat',
                      ],
                      filteredSekolah.map((s, idx) => [
                        String(idx + 1),
                        s.namaSekolah,
                        s.npsn,
                        s.status,
                        s.namaKepalaSekolah,
                        s.nipKepalaSekolah,
                        s.golonganJabatan,
                        s.gugus,
                        s.namaPengawas,
                        s.alamat,
                      ])
                    )
                  }
                  disabled={filteredSekolah.length === 0}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              </div>
            </div>

            {filteredSekolah.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/50 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-white/30 dark:bg-white/[0.03]">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama Sekolah</th>
                      <th className="py-3 px-4 font-semibold">NPSN</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Nama Kepala Sekolah</th>
                      <th className="py-3 px-4 font-semibold">NIP Kepala Sekolah</th>
                      <th className="py-3 px-4 font-semibold">Golongan/Jabatan</th>
                      <th className="py-3 px-4 font-semibold">Gugus</th>
                      <th className="py-3 px-4 font-semibold">Nama Pengawas</th>
                      <th className="py-3 px-4 font-semibold">Alamat</th>
                      <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/50 dark:divide-white/10">
                    {filteredSekolah.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.namaSekolah}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.npsn || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.namaKepalaSekolah || '—'}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nipKepalaSekolah || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.golonganJabatan || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.gugus || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.namaPengawas || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs">
                          {item.alamat || '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditSekolah(item)}
                            aria-label={`Edit profil sekolah ${item.namaSekolah}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilSekolah(item.id)}
                            aria-label={`Hapus profil sekolah ${item.namaSekolah}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Belum ada data profil sekolah tersimpan. Silakan tambahkan data atau klik &quot;Muat 29 Sekolah Kecamatan&quot;.
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: PROFIL GURU */}
      {activeTab === 'profil-guru' && (
        <div className="space-y-6">
          <section className="glass-panel rounded-2xl p-6">
            <div className="mb-5 pb-3 border-b border-white/50 dark:border-white/10">
              <h3 className="font-display font-bold text-base text-black dark:text-white">
                {editingGuruId ? 'Edit Data Guru' : 'Tambah Data Guru'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Nama, NIP, Tempat Tanggal Lahir, Status (ASN/Non ASN), Agama, Jenis PTK, Pendidikan Terakhir, dan Tahun Sertifikasi
              </p>
            </div>

            <form onSubmit={handleGuruSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-4">
                <label
                  htmlFor="gr-nama"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Nama
                </label>
                <input
                  id="gr-nama"
                  type="text"
                  required
                  value={grNama}
                  onChange={(e) => setGrNama(e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="gr-nip"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  NIP
                </label>
                <input
                  id="gr-nip"
                  type="text"
                  value={grNip}
                  onChange={(e) => setGrNip(e.target.value)}
                  placeholder="NIP / NUPTK (jika ada)"
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="gr-ttl"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Tempat Tanggal Lahir
                </label>
                <input
                  id="gr-ttl"
                  type="text"
                  value={grTtl}
                  onChange={(e) => setGrTtl(e.target.value)}
                  placeholder="Contoh: Garut, 14 Mei 1985"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="gr-status"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Status
                </label>
                <select
                  id="gr-status"
                  value={grStatus}
                  onChange={(e) => setGrStatus(e.target.value as KepegawaianStatus)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  <option value="ASN">ASN</option>
                  <option value="Non ASN">Non ASN</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="gr-agama"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Agama
                </label>
                <select
                  id="gr-agama"
                  value={grAgama}
                  onChange={(e) => setGrAgama(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {AGAMA_OPTIONS.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="gr-ptk"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Jenis PTK
                </label>
                <select
                  id="gr-ptk"
                  value={grJenisPtk}
                  onChange={(e) => setGrJenisPtk(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {JENIS_PTK_GURU_OPTIONS.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="gr-pendidikan"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Pendidikan Terakhir
                </label>
                <select
                  id="gr-pendidikan"
                  value={grPendidikan}
                  onChange={(e) => setGrPendidikan(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {PENDIDIKAN_GURU_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="gr-sertifikasi"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Tahun Sertifikasi
                </label>
                <input
                  id="gr-sertifikasi"
                  type="text"
                  value={grSertifikasi}
                  onChange={(e) => setGrSertifikasi(e.target.value)}
                  placeholder="Contoh: 2019 / Belum"
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-1">
                {editingGuruId && (
                  <button
                    type="button"
                    onClick={resetGuruForm}
                    className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  {editingGuruId ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{editingGuruId ? 'Simpan Perubahan' : 'Simpan Data Guru'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-black dark:text-white">
                  Daftar Data Guru
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  Menampilkan {filteredGuru.length} dari {profilGuruList.length} guru
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 glass-inset rounded-xl">
                  {(['semua', 'ASN', 'Non ASN'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setGrStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        grStatusFilter === st
                          ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua' : st}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter Jenis PTK"
                  value={grJenisPtkFilter}
                  onChange={(e) => setGrJenisPtkFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Jenis PTK</option>
                  {JENIS_PTK_GURU_OPTIONS.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Pendidikan Terakhir"
                  value={grPendidikanFilter}
                  onChange={(e) => setGrPendidikanFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Pendidikan</option>
                  {PENDIDIKAN_GURU_OPTIONS.map((pend) => (
                    <option key={pend} value={pend}>
                      {pend}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Tahun Sertifikasi"
                  value={grSertifikasiFilter}
                  onChange={(e) => setGrSertifikasiFilter(e.target.value)}
                  className="min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white focus:outline-none"
                >
                  <option value="semua">Semua Sertifikasi</option>
                  <option value="sudah">Sudah Sertifikasi</option>
                  <option value="belum">Belum Sertifikasi</option>
                  {availableSertifikasiYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Tahun {yr}
                    </option>
                  ))}
                </select>

                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={grSearch}
                    onChange={(e) => setGrSearch(e.target.value)}
                    placeholder="Cari nama, NIP..."
                    className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      'profil-guru-selaawi.csv',
                      [
                        'No',
                        'Nama',
                        'NIP',
                        'Tempat Tanggal Lahir',
                        'Status',
                        'Agama',
                        'Jenis PTK',
                        'Pendidikan Terakhir',
                        'Tahun Sertifikasi',
                      ],
                      filteredGuru.map((g, idx) => [
                        String(idx + 1),
                        g.nama,
                        g.nip,
                        g.tempatTanggalLahir,
                        g.status,
                        g.agama,
                        g.jenisPtk,
                        g.pendidikanTerakhir,
                        g.tahunSertifikasi,
                      ])
                    )
                  }
                  disabled={filteredGuru.length === 0}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              </div>
            </div>

            {filteredGuru.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/50 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-white/30 dark:bg-white/[0.03]">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama</th>
                      <th className="py-3 px-4 font-semibold">NIP</th>
                      <th className="py-3 px-4 font-semibold">Tempat Tanggal Lahir</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Agama</th>
                      <th className="py-3 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-3 px-4 font-semibold">Pendidikan Terakhir</th>
                      <th className="py-3 px-4 font-semibold">Th. Sertifikasi</th>
                      <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/50 dark:divide-white/10">
                    {filteredGuru.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.nama}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tempatTanggalLahir || '—'}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.agama}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.jenisPtk}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.pendidikanTerakhir}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tahunSertifikasi || '—'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditGuru(item)}
                            aria-label={`Edit data guru ${item.nama}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilGuru(item.id)}
                            aria-label={`Hapus data guru ${item.nama}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Belum ada data guru yang tersimpan.
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PROFIL TENDIK */}
      {activeTab === 'profil-tendik' && (
        <div className="space-y-6">
          <section className="glass-panel rounded-2xl p-6">
            <div className="mb-5 pb-3 border-b border-white/50 dark:border-white/10">
              <h3 className="font-display font-bold text-base text-black dark:text-white">
                {editingTendikId ? 'Edit Data Tendik' : 'Tambah Data Tendik'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Nama, NIP, Tempat Tanggal Lahir, Status (ASN/Non ASN), Agama, Jenis PTK, dan Pendidikan Terakhir
              </p>
            </div>

            <form onSubmit={handleTendikSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-4">
                <label
                  htmlFor="td-nama"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Nama
                </label>
                <input
                  id="td-nama"
                  type="text"
                  required
                  value={tdNama}
                  onChange={(e) => setTdNama(e.target.value)}
                  placeholder="Nama lengkap tendik"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="td-nip"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  NIP
                </label>
                <input
                  id="td-nip"
                  type="text"
                  value={tdNip}
                  onChange={(e) => setTdNip(e.target.value)}
                  placeholder="NIP / NUPTK (jika ada)"
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="td-ttl"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Tempat Tanggal Lahir
                </label>
                <input
                  id="td-ttl"
                  type="text"
                  value={tdTtl}
                  onChange={(e) => setTdTtl(e.target.value)}
                  placeholder="Contoh: Garut, 08 Juni 1990"
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="td-status"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Status
                </label>
                <select
                  id="td-status"
                  value={tdStatus}
                  onChange={(e) => setTdStatus(e.target.value as KepegawaianStatus)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  <option value="ASN">ASN</option>
                  <option value="Non ASN">Non ASN</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="td-agama"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Agama
                </label>
                <select
                  id="td-agama"
                  value={tdAgama}
                  onChange={(e) => setTdAgama(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {AGAMA_OPTIONS.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="td-ptk"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Jenis PTK
                </label>
                <select
                  id="td-ptk"
                  value={tdJenisPtk}
                  onChange={(e) => setTdJenisPtk(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {JENIS_PTK_TENDIK_OPTIONS.map((ptk) => (
                    <option key={ptk} value={ptk}>
                      {ptk}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="td-pendidikan"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Pendidikan Terakhir
                </label>
                <select
                  id="td-pendidikan"
                  value={tdPendidikan}
                  onChange={(e) => setTdPendidikan(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {PENDIDIKAN_TENDIK_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-1">
                {editingTendikId && (
                  <button
                    type="button"
                    onClick={resetTendikForm}
                    className="min-h-[38px] px-4 py-2 glass-btn-secondary rounded-xl text-xs sm:text-sm font-medium text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Batal</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-2 glass-btn-primary text-white rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  {editingTendikId ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{editingTendikId ? 'Simpan Perubahan' : 'Simpan Data Tendik'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="glass-panel rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/50 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-base text-black dark:text-white">
                  Daftar Tendik
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  Menampilkan {filteredTendik.length} dari {profilTendikList.length} tenaga kependidikan
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 glass-inset rounded-xl">
                  {(['semua', 'ASN', 'Non ASN'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTdStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        tdStatusFilter === st
                          ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                          : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {st === 'semua' ? 'Semua' : st}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={tdSearch}
                    onChange={(e) => setTdSearch(e.target.value)}
                    placeholder="Cari nama, NIP, PTK..."
                    className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      'profil-tendik-selaawi.csv',
                      [
                        'No',
                        'Nama',
                        'NIP',
                        'Tempat Tanggal Lahir',
                        'Status',
                        'Agama',
                        'Jenis PTK',
                        'Pendidikan Terakhir',
                      ],
                      filteredTendik.map((t, idx) => [
                        String(idx + 1),
                        t.nama,
                        t.nip,
                        t.tempatTanggalLahir,
                        t.status,
                        t.agama,
                        t.jenisPtk,
                        t.pendidikanTerakhir,
                      ])
                    )
                  }
                  disabled={filteredTendik.length === 0}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              </div>
            </div>

            {filteredTendik.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/50 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-white/30 dark:bg-white/[0.03]">
                      <th className="py-3 px-4 font-semibold w-12">No</th>
                      <th className="py-3 px-4 font-semibold">Nama</th>
                      <th className="py-3 px-4 font-semibold">NIP</th>
                      <th className="py-3 px-4 font-semibold">Tempat Tanggal Lahir</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Agama</th>
                      <th className="py-3 px-4 font-semibold">Jenis PTK</th>
                      <th className="py-3 px-4 font-semibold">Pendidikan Terakhir</th>
                      <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/50 dark:divide-white/10">
                    {filteredTendik.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-black dark:text-white whitespace-nowrap">
                          {item.nama}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.nip || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.tempatTanggalLahir || '—'}
                        </td>
                        <td className="py-3 px-4 text-black dark:text-white whitespace-nowrap">
                          {item.status}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.agama}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.jenisPtk}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.pendidikanTerakhir}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditTendik(item)}
                            aria-label={`Edit data tendik ${item.nama}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 rounded-lg"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProfilTendik(item.id)}
                            aria-label={`Hapus data tendik ${item.nama}`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 rounded-lg ml-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 px-6 text-center text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Belum ada data tendik yang tersimpan.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
