import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CategoryConfig,
  MediaItem,
  SchoolItem,
  TransactionType,
} from '../types/finance';
import { formatRupiah } from '../utils/formatters';
import {
  canonicalizeSchoolName,
  findMasterKoranNominal,
  MASTER_KORAN_SEKOLAH,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from '../utils/masterKoranSekolah';

interface KategoriTransaksiPanelProps {
  categories: CategoryConfig;
  schools: SchoolItem[];
  daftar1SchoolNames: string[];
  mediaList: MediaItem[];
  onAddCategory: (type: TransactionType, name: string) => boolean;
  onRenameCategory: (
    type: TransactionType,
    oldName: string,
    newName: string
  ) => boolean;
  onDeleteCategory: (type: TransactionType, name: string) => boolean;
  onResetCategories: (type: TransactionType) => void;
  onAddSchool: (nama: string, nominal: number) => boolean;
  onUpdateSchool: (oldName: string, newName: string, newNominal: number) => boolean;
  onDeleteSchool: (nama: string) => void;
  onSyncMasterSchools: () => void;
  onAddMedia: (nama: string, nominal: number) => boolean;
  onUpdateMedia: (oldName: string, newName: string, newNominal: number) => boolean;
  onDeleteMedia: (nama: string) => void;
}

type MasukSubTab = 'sekolah' | 'kategori';
type KeluarSubTab = 'media' | 'kategori';

export function KategoriTransaksiPanel({
  categories,
  schools,
  daftar1SchoolNames,
  mediaList,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onResetCategories,
  onAddSchool,
  onUpdateSchool,
  onDeleteSchool,
  onSyncMasterSchools,
  onAddMedia,
  onUpdateMedia,
  onDeleteMedia,
}: KategoriTransaksiPanelProps) {
  const [activeType, setActiveType] = useState<TransactionType>('masuk');
  const [masukSubTab, setMasukSubTab] = useState<MasukSubTab>('sekolah');
  const [keluarSubTab, setKeluarSubTab] = useState<KeluarSubTab>('media');

  // State Kategori Pemasukan / Pengeluaran
  const [newCategory, setNewCategory] = useState('');
  const [editingCatIndex, setEditingCatIndex] = useState<number | null>(null);
  const [editingCatValue, setEditingCatValue] = useState('');

  // State Tambah Sekolah
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolNominal, setNewSchoolNominal] = useState('');
  const [editingSchoolIndex, setEditingSchoolIndex] = useState<number | null>(null);
  const [editingSchoolName, setEditingSchoolName] = useState('');
  const [editingSchoolNominal, setEditingSchoolNominal] = useState('');

  // State Tambah Media
  const [newMediaName, setNewMediaName] = useState('');
  const [newMediaNominal, setNewMediaNominal] = useState('');
  const [editingMediaIndex, setEditingMediaIndex] = useState<number | null>(null);
  const [editingMediaName, setEditingMediaName] = useState('');
  const [editingMediaNominal, setEditingMediaNominal] = useState('');

  const resetInlineEdits = () => {
    setEditingCatIndex(null);
    setEditingCatValue('');
    setEditingSchoolIndex(null);
    setEditingSchoolName('');
    setEditingSchoolNominal('');
    setEditingMediaIndex(null);
    setEditingMediaName('');
    setEditingMediaNominal('');
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setActiveType(nextType);
    resetInlineEdits();
  };

  // Kategori Pemasukan / Pengeluaran Handlers
  const activeCategoryList = categories[activeType];

  const handleAddCategorySubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onAddCategory(activeType, newCategory)) {
      setNewCategory('');
    }
  };

  const commitCatEdit = (oldName: string) => {
    if (onRenameCategory(activeType, oldName, editingCatValue)) {
      setEditingCatIndex(null);
      setEditingCatValue('');
    }
  };

  // Sekolah Handlers
  const availableSchoolOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const refSchool of MASTER_KORAN_SEKOLAH) {
      const cleaned = canonicalizeSchoolName(refSchool.nama);
      if (!cleaned) continue;
      const key = normalizeSchoolKey(cleaned);
      if (!seen.has(key)) seen.set(key, cleaned);
    }
    for (const d1Name of daftar1SchoolNames) {
      const cleaned = canonicalizeSchoolName(d1Name);
      if (!cleaned) continue;
      const key = normalizeSchoolKey(cleaned);
      if (!seen.has(key)) seen.set(key, cleaned);
    }
    return sortByCanonicalSchool(Array.from(seen.values()), (name) => name);
  }, [daftar1SchoolNames]);

  const totalSchoolNominal = useMemo(
    () => schools.reduce((sum, item) => sum + (item.nominal > 0 ? item.nominal : 0), 0),
    [schools]
  );

  const selectedSchoolValue = availableSchoolOptions.includes(newSchoolName)
    ? newSchoolName
    : '';

  const handleSelectNewSchoolName = (selectedName: string) => {
    setNewSchoolName(selectedName);
    if (!selectedName) {
      setNewSchoolNominal('');
      return;
    }
    const masterNominal = findMasterKoranNominal(selectedName);
    setNewSchoolNominal(masterNominal !== null ? String(masterNominal) : '');
  };

  const handleAddSchoolSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onAddSchool(selectedSchoolValue, Number(newSchoolNominal))) {
      setNewSchoolName('');
      setNewSchoolNominal('');
    }
  };

  const commitSchoolEdit = (oldName: string) => {
    if (onUpdateSchool(oldName, editingSchoolName, Number(editingSchoolNominal))) {
      setEditingSchoolIndex(null);
      setEditingSchoolName('');
      setEditingSchoolNominal('');
    }
  };

  // Media Handlers
  const handleAddMediaSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onAddMedia(newMediaName, Number(newMediaNominal))) {
      setNewMediaName('');
      setNewMediaNominal('');
    }
  };

  const commitMediaEdit = (oldName: string) => {
    if (onUpdateMedia(oldName, editingMediaName, Number(editingMediaNominal))) {
      setEditingMediaIndex(null);
      setEditingMediaName('');
      setEditingMediaNominal('');
    }
  };

  return (
    <section
      aria-label="Kategori Transaksi"
      className="glass-panel rounded-2xl p-6 transition-colors"
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Kategori Transaksi
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Kelola daftar sekolah, media, serta kategori pemasukan dan pengeluaran
          </p>
        </div>
        {((activeType === 'masuk' && masukSubTab === 'kategori') ||
          (activeType === 'keluar' && keluarSubTab === 'kategori')) && (
          <button
            type="button"
            onClick={() => onResetCategories(activeType)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-black dark:text-white glass-btn-secondary rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Pilihan Utama: Uang Masuk & Uang Keluar */}
      <div
        role="tablist"
        aria-label="Pilih Jenis Transaksi"
        className="grid grid-cols-2 gap-1.5 p-1 glass-inset rounded-xl mb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeType === 'masuk'}
          onClick={() => handleTypeChange('masuk')}
          className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
            activeType === 'masuk'
              ? 'glass-tab-active text-black dark:text-white font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
          }`}
        >
          <ArrowDownLeft
            className={`w-4 h-4 shrink-0 ${
              activeType === 'masuk'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
            aria-hidden="true"
          />
          <span>Uang Masuk</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeType === 'keluar'}
          onClick={() => handleTypeChange('keluar')}
          className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
            activeType === 'keluar'
              ? 'glass-tab-active text-black dark:text-white font-semibold'
              : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
          }`}
        >
          <ArrowUpRight
            className={`w-4 h-4 shrink-0 ${
              activeType === 'keluar'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
            aria-hidden="true"
          />
          <span>Uang Keluar</span>
        </button>
      </div>

      {/* Sub-pilihan untuk Uang Masuk: Tambah Sekolah vs Tambah Kategori Pemasukan */}
      {activeType === 'masuk' && (
        <div className="space-y-5">
          <div
            role="tablist"
            aria-label="Kategori Uang Masuk"
            className="grid grid-cols-2 gap-2 border-b border-slate-200 dark:border-[#2A3346] pb-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={masukSubTab === 'sekolah'}
              onClick={() => {
                setMasukSubTab('sekolah');
                resetInlineEdits();
              }}
              className={`min-h-[38px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                masukSubTab === 'sekolah'
                  ? 'glass-btn-primary text-white font-semibold'
                  : 'glass-btn-secondary text-black dark:text-white'
              }`}
            >
              Tambah Sekolah ({schools.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={masukSubTab === 'kategori'}
              onClick={() => {
                setMasukSubTab('kategori');
                resetInlineEdits();
              }}
              className={`min-h-[38px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                masukSubTab === 'kategori'
                  ? 'glass-btn-primary text-white font-semibold'
                  : 'glass-btn-secondary text-black dark:text-white'
              }`}
            >
              Tambah Kategori Pemasukan ({categories.masuk.length})
            </button>
          </div>

          {masukSubTab === 'sekolah' ? (
            <div className="space-y-4">
              <form
                onSubmit={handleAddSchoolSubmit}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
              >
                <div className="sm:col-span-6 relative">
                  <label htmlFor="new-school-name" className="sr-only">
                    Nama Sekolah
                  </label>
                  <select
                    id="new-school-name"
                    value={selectedSchoolValue}
                    onChange={(e) => handleSelectNewSchoolName(e.target.value)}
                    className="w-full min-h-[42px] appearance-none px-3.5 py-2 pr-9 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                  >
                    <option value="">
                      {availableSchoolOptions.length > 0
                        ? 'Pilih nama sekolah...'
                        : 'Belum ada data sekolah'}
                    </option>
                    {availableSchoolOptions.map((namaSekolah) => (
                      <option key={namaSekolah} value={namaSekolah}>
                        {namaSekolah}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 dark:text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
                <div className="sm:col-span-4 relative">
                  <label htmlFor="new-school-nominal" className="sr-only">
                    Besaran Pembayaran Koran
                  </label>
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-medium text-slate-500 dark:text-slate-400 select-none">
                    Rp
                  </span>
                  <input
                    id="new-school-nominal"
                    type="number"
                    min={1}
                    step={1}
                    placeholder="Pembayaran koran"
                    value={newSchoolNominal}
                    onChange={(e) => setNewSchoolNominal(e.target.value)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm font-mono font-semibold tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Tambah</span>
                  </button>
                </div>
              </form>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Rekap Data Sekolah
                    </h4>
                    {schools.length > 0 && (
                      <span className="text-xs font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                        Total: {formatRupiah(totalSchoolNominal)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onSyncMasterSchools}
                    className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 text-xs font-medium text-black dark:text-white glass-btn-secondary rounded-lg transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Muat Data Referensi</span>
                  </button>
                </div>
                {schools.length > 0 ? (
                  <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#2A3346] overflow-hidden">
                    {schools.map((item, idx) => {
                      const isEditing = editingSchoolIndex === idx;
                      return (
                        <div
                          key={`${item.nama}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <input
                                type="text"
                                maxLength={80}
                                autoFocus
                                aria-label={`Edit nama sekolah ${item.nama}`}
                                value={editingSchoolName}
                                onChange={(e) => setEditingSchoolName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitSchoolEdit(item.nama);
                                  } else if (e.key === 'Escape') {
                                    resetInlineEdits();
                                  }
                                }}
                                className="flex-1 min-h-[38px] px-3 py-1.5 text-sm glass-input border-[#EA580C] rounded-lg text-black dark:text-white focus:outline-none"
                              />
                              <div className="relative sm:w-44">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 select-none">
                                  Rp
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  step={1}
                                  aria-label={`Edit pembayaran koran ${item.nama}`}
                                  value={editingSchoolNominal}
                                  onChange={(e) =>
                                    setEditingSchoolNominal(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitSchoolEdit(item.nama);
                                    } else if (e.key === 'Escape') {
                                      resetInlineEdits();
                                    }
                                  }}
                                  className="w-full min-h-[38px] pl-8 pr-2.5 py-1.5 text-sm font-mono font-semibold tabular-nums glass-input border-[#EA580C] rounded-lg text-black dark:text-white focus:outline-none"
                                />
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => commitSchoolEdit(item.nama)}
                                  aria-label="Simpan perubahan sekolah"
                                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-primary text-white rounded-lg"
                                >
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={resetInlineEdits}
                                  aria-label="Batalkan edit sekolah"
                                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-secondary text-black dark:text-white rounded-lg"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0 flex-1 flex items-center justify-between gap-4">
                                <span className="text-sm font-medium text-black dark:text-white truncate">
                                  {item.nama}
                                </span>
                                <span className="text-xs sm:text-sm font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums shrink-0">
                                  {item.nominal > 0 ? formatRupiah(item.nominal) : '—'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSchoolIndex(idx);
                                    setEditingSchoolName(item.nama);
                                    setEditingSchoolNominal(
                                      item.nominal > 0 ? String(item.nominal) : ''
                                    );
                                  }}
                                  aria-label={`Edit sekolah ${item.nama}`}
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#C2410C] dark:hover:text-[#FB923C] hover:bg-[#EA580C]/12 dark:hover:bg-[#EA580C]/20 rounded-lg transition-colors"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteSchool(item.nama)}
                                  aria-label={`Hapus sekolah ${item.nama}`}
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/12 dark:hover:bg-rose-400/15 rounded-lg transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-700 dark:text-slate-300 py-3">
                    Belum ada data sekolah yang ditambahkan.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={handleAddCategorySubmit}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="new-cat-masuk" className="sr-only">
                  Nama kategori pemasukan
                </label>
                <input
                  id="new-cat-masuk"
                  type="text"
                  maxLength={40}
                  placeholder="Tambah kategori pemasukan..."
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="flex-1 min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </form>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Rekap Data Kategori Pemasukan
                </h4>
                <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#2A3346] overflow-hidden">
                  {activeCategoryList.map((categoryName, idx) => {
                    const isEditing = editingCatIndex === idx;
                    return (
                      <div
                        key={`masuk-${categoryName}-${idx}`}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={40}
                              autoFocus
                              aria-label={`Edit kategori ${categoryName}`}
                              value={editingCatValue}
                              onChange={(e) => setEditingCatValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  commitCatEdit(categoryName);
                                } else if (e.key === 'Escape') {
                                  resetInlineEdits();
                                }
                              }}
                              className="flex-1 min-h-[38px] px-3 py-1.5 text-sm glass-input border-[#EA580C] rounded-lg text-black dark:text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitCatEdit(categoryName)}
                              aria-label="Simpan nama kategori"
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-primary text-white rounded-lg"
                            >
                              <Check className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={resetInlineEdits}
                              aria-label="Batalkan edit kategori"
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-secondary text-black dark:text-white rounded-lg"
                            >
                              <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-sm font-medium text-black dark:text-white truncate">
                              {categoryName}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatIndex(idx);
                                  setEditingCatValue(categoryName);
                                }}
                                aria-label={`Edit kategori ${categoryName}`}
                                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 text-xs font-medium text-black dark:text-white hover:text-[#C2410C] dark:hover:text-[#FB923C] hover:bg-[#EA580C]/12 dark:hover:bg-[#EA580C]/20 rounded-lg transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onDeleteCategory('masuk', categoryName)
                                }
                                disabled={activeCategoryList.length <= 1}
                                aria-label={`Hapus kategori ${categoryName}`}
                                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/12 dark:hover:bg-rose-400/15 rounded-lg transition-colors disabled:opacity-35 disabled:pointer-events-none"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-pilihan untuk Uang Keluar: Tambah Media vs Tambah Kategori Pengeluaran */}
      {activeType === 'keluar' && (
        <div className="space-y-5">
          <div
            role="tablist"
            aria-label="Kategori Uang Keluar"
            className="grid grid-cols-2 gap-2 border-b border-slate-200 dark:border-[#2A3346] pb-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={keluarSubTab === 'media'}
              onClick={() => {
                setKeluarSubTab('media');
                resetInlineEdits();
              }}
              className={`min-h-[38px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                keluarSubTab === 'media'
                  ? 'glass-btn-primary text-white font-semibold'
                  : 'glass-btn-secondary text-black dark:text-white'
              }`}
            >
              Tambah Media ({mediaList.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={keluarSubTab === 'kategori'}
              onClick={() => {
                setKeluarSubTab('kategori');
                resetInlineEdits();
              }}
              className={`min-h-[38px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                keluarSubTab === 'kategori'
                  ? 'glass-btn-primary text-white font-semibold'
                  : 'glass-btn-secondary text-black dark:text-white'
              }`}
            >
              Tambah Kategori Pengeluaran ({categories.keluar.length})
            </button>
          </div>

          {keluarSubTab === 'media' ? (
            <div className="space-y-4">
              <form
                onSubmit={handleAddMediaSubmit}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
              >
                <div className="sm:col-span-6">
                  <label htmlFor="new-media-name" className="sr-only">
                    Nama Media
                  </label>
                  <input
                    id="new-media-name"
                    type="text"
                    maxLength={80}
                    placeholder="Nama media"
                    value={newMediaName}
                    onChange={(e) => setNewMediaName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                  />
                </div>
                <div className="sm:col-span-4 relative">
                  <label htmlFor="new-media-nominal" className="sr-only">
                    Besaran Pembayaran Koran
                  </label>
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-medium text-slate-500 dark:text-slate-400 select-none">
                    Rp
                  </span>
                  <input
                    id="new-media-nominal"
                    type="number"
                    min={1}
                    step={1}
                    placeholder="Pembayaran koran"
                    value={newMediaNominal}
                    onChange={(e) => setNewMediaNominal(e.target.value)}
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm font-mono font-semibold tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Tambah</span>
                  </button>
                </div>
              </form>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Rekap Data Media
                </h4>
                {mediaList.length > 0 ? (
                  <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#2A3346] overflow-hidden">
                    {mediaList.map((item, idx) => {
                      const isEditing = editingMediaIndex === idx;
                      return (
                        <div
                          key={`${item.nama}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <input
                                type="text"
                                maxLength={80}
                                autoFocus
                                aria-label={`Edit nama media ${item.nama}`}
                                value={editingMediaName}
                                onChange={(e) => setEditingMediaName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitMediaEdit(item.nama);
                                  } else if (e.key === 'Escape') {
                                    resetInlineEdits();
                                  }
                                }}
                                className="flex-1 min-h-[38px] px-3 py-1.5 text-sm glass-input border-[#EA580C] rounded-lg text-black dark:text-white focus:outline-none"
                              />
                              <div className="relative sm:w-44">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 select-none">
                                  Rp
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  step={1}
                                  aria-label={`Edit pembayaran koran ${item.nama}`}
                                  value={editingMediaNominal}
                                  onChange={(e) =>
                                    setEditingMediaNominal(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitMediaEdit(item.nama);
                                    } else if (e.key === 'Escape') {
                                      resetInlineEdits();
                                    }
                                  }}
                                  className="w-full min-h-[38px] pl-8 pr-2.5 py-1.5 text-sm font-mono font-semibold tabular-nums glass-input border-[#EA580C] rounded-lg text-black dark:text-white focus:outline-none"
                                />
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => commitMediaEdit(item.nama)}
                                  aria-label="Simpan perubahan media"
                                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-primary text-white rounded-lg"
                                >
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={resetInlineEdits}
                                  aria-label="Batalkan edit media"
                                  className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-secondary text-black dark:text-white rounded-lg"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0 flex-1 flex items-center justify-between gap-4">
                                <span className="text-sm font-medium text-black dark:text-white truncate">
                                  {item.nama}
                                </span>
                                <span className="text-xs sm:text-sm font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums shrink-0">
                                  {formatRupiah(item.nominal)}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMediaIndex(idx);
                                    setEditingMediaName(item.nama);
                                    setEditingMediaNominal(String(item.nominal));
                                  }}
                                  aria-label={`Edit media ${item.nama}`}
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-[#C2410C] dark:hover:text-[#FB923C] hover:bg-[#EA580C]/12 dark:hover:bg-[#EA580C]/20 rounded-lg transition-colors"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteMedia(item.nama)}
                                  aria-label={`Hapus media ${item.nama}`}
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/12 dark:hover:bg-rose-400/15 rounded-lg transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-700 dark:text-slate-300 py-3">
                    Belum ada data media yang ditambahkan.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={handleAddCategorySubmit}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="new-cat-keluar" className="sr-only">
                  Nama kategori pengeluaran
                </label>
                <input
                  id="new-cat-keluar"
                  type="text"
                  maxLength={40}
                  placeholder="Tambah kategori pengeluaran..."
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="flex-1 min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </form>

              <div>
                <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Rekap Data Kategori Pengeluaran
                </h4>
                <div className="glass-inset rounded-xl divide-y divide-slate-200 dark:divide-[#2A3346] overflow-hidden">
                  {activeCategoryList.map((categoryName, idx) => {
                    const isEditing = editingCatIndex === idx;
                    return (
                      <div
                        key={`keluar-${categoryName}-${idx}`}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/55 dark:hover:bg-white/[0.06] transition-colors"
                      >
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={40}
                              autoFocus
                              aria-label={`Edit kategori ${categoryName}`}
                              value={editingCatValue}
                              onChange={(e) => setEditingCatValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  commitCatEdit(categoryName);
                                } else if (e.key === 'Escape') {
                                  resetInlineEdits();
                                }
                              }}
                              className="flex-1 min-h-[38px] px-3 py-1.5 text-sm glass-input border-[#EA580C] rounded-lg text-black dark:text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitCatEdit(categoryName)}
                              aria-label="Simpan nama kategori"
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-primary text-white rounded-lg"
                            >
                              <Check className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={resetInlineEdits}
                              aria-label="Batalkan edit kategori"
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center glass-btn-secondary text-black dark:text-white rounded-lg"
                            >
                              <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-sm font-medium text-black dark:text-white truncate">
                              {categoryName}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatIndex(idx);
                                  setEditingCatValue(categoryName);
                                }}
                                aria-label={`Edit kategori ${categoryName}`}
                                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 text-xs font-medium text-black dark:text-white hover:text-[#C2410C] dark:hover:text-[#FB923C] hover:bg-[#EA580C]/12 dark:hover:bg-[#EA580C]/20 rounded-lg transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onDeleteCategory('keluar', categoryName)
                                }
                                disabled={activeCategoryList.length <= 1}
                                aria-label={`Hapus kategori ${categoryName}`}
                                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/12 dark:hover:bg-rose-400/15 rounded-lg transition-colors disabled:opacity-35 disabled:pointer-events-none"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
