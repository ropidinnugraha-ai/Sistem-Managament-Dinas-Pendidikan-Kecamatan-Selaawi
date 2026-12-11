import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import type {
  CategoryConfig,
  MediaItem,
  SchoolItem,
  Transaction,
  TransactionType,
} from '../types/finance';
import { formatRupiah, getTodayIso } from '../utils/formatters';

interface TransactionFormProps {
  categories: CategoryConfig;
  schools: SchoolItem[];
  daftar1SchoolNames: string[];
  mediaList: MediaItem[];
  editingTransaction: Transaction | null;
  descriptionInputRef: React.RefObject<HTMLInputElement | null>;
  onSave: (payload: Omit<Transaction, 'id'>, editId?: string) => void;
  onCancelEdit: () => void;
  onValidationError: (message: string) => void;
}

type KeluarCategoryMode = 'media' | 'kategori';

const MONTH_OPTIONS = [
  { num: 1, short: 'Jan', label: 'Januari' },
  { num: 2, short: 'Feb', label: 'Februari' },
  { num: 3, short: 'Mar', label: 'Maret' },
  { num: 4, short: 'Apr', label: 'April' },
  { num: 5, short: 'Mei', label: 'Mei' },
  { num: 6, short: 'Jun', label: 'Juni' },
  { num: 7, short: 'Jul', label: 'Juli' },
  { num: 8, short: 'Agu', label: 'Agustus' },
  { num: 9, short: 'Sep', label: 'September' },
  { num: 10, short: 'Okt', label: 'Oktober' },
  { num: 11, short: 'Nov', label: 'November' },
  { num: 12, short: 'Des', label: 'Desember' },
] as const;

export function TransactionForm({
  categories,
  schools,
  daftar1SchoolNames,
  mediaList,
  editingTransaction,
  descriptionInputRef,
  onSave,
  onCancelEdit,
  onValidationError,
}: TransactionFormProps) {
  const [jenis, setJenis] = useState<TransactionType>('masuk');
  const [keluarMode, setKeluarMode] = useState<KeluarCategoryMode>('media');

  const [tanggal, setTanggal] = useState<string>(getTodayIso);
  const [kategori, setKategori] = useState<string>(categories.masuk[0] ?? 'Lainnya');
  const [sekolah, setSekolah] = useState<string>('');
  const [media, setMedia] = useState<string>('');
  const [keterangan, setKeterangan] = useState<string>('');
  const [nominalRaw, setNominalRaw] = useState<string>('');
  const [selectedMonthKeys, setSelectedMonthKeys] = useState<string[]>([]);
  const [pickerYear, setPickerYear] = useState<number>(() => new Date().getFullYear());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [popupPos, setPopupPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 280 });
  const monthPickerRef = useRef<HTMLDivElement | null>(null);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);

  const availableCategories = useMemo(() => {
    const typeList = categories[jenis];
    if (
      editingTransaction &&
      editingTransaction.jenis === jenis &&
      !editingTransaction.sekolah &&
      !editingTransaction.media &&
      !typeList.includes(editingTransaction.kategori)
    ) {
      return [editingTransaction.kategori, ...typeList];
    }
    return typeList;
  }, [categories, jenis, editingTransaction]);

  const availableSchoolNames = useMemo(() => {
    const names = [...daftar1SchoolNames];
    if (
      editingTransaction &&
      editingTransaction.jenis === 'masuk' &&
      editingTransaction.sekolah
    ) {
      const editName = editingTransaction.sekolah.trim();
      if (
        editName &&
        !names.some((name) => name.toLowerCase() === editName.toLowerCase())
      ) {
        return [editName, ...names];
      }
    }
    return names;
  }, [daftar1SchoolNames, editingTransaction]);

  const availableMedia = useMemo(() => {
    if (
      editingTransaction &&
      editingTransaction.jenis === 'keluar' &&
      editingTransaction.media &&
      !mediaList.some((item) => item.nama === editingTransaction.media)
    ) {
      return [
        { nama: editingTransaction.media, nominal: editingTransaction.nominal },
        ...mediaList,
      ];
    }
    return mediaList;
  }, [mediaList, editingTransaction]);

  useEffect(() => {
    if (editingTransaction) {
      setJenis(editingTransaction.jenis);
      setTanggal(editingTransaction.tanggal);
      setKategori(editingTransaction.kategori);
      setKeterangan(editingTransaction.keterangan);
      setNominalRaw(String(editingTransaction.nominal));

      if (editingTransaction.jenis === 'masuk') {
        setSekolah(editingTransaction.sekolah ?? '');
        setMedia('');
      } else {
        if (editingTransaction.media) {
          setKeluarMode('media');
          setMedia(editingTransaction.media);
        } else {
          setKeluarMode('kategori');
          setMedia('');
        }
        setSekolah('');
      }
    } else {
      setJenis('masuk');
      setKeluarMode(mediaList.length > 0 ? 'media' : 'kategori');
      setTanggal(getTodayIso());
      setKategori(categories.masuk[0] ?? 'Lainnya');
      setSekolah('');
      setMedia('');
      setKeterangan('');
      setNominalRaw('');
    }
    const parsedInitialYear = parseInt(
      (editingTransaction ? editingTransaction.tanggal : getTodayIso()).slice(0, 4),
      10
    );
    setPickerYear(
      Number.isFinite(parsedInitialYear) ? parsedInitialYear : new Date().getFullYear()
    );
    setSelectedMonthKeys(editingTransaction?.selectedMonthKeys ?? []);
    setMonthPickerOpen(false);
  }, [editingTransaction, categories, mediaList.length]);

  useLayoutEffect(() => {
    if (!monthPickerOpen) return;

    const updatePopupPosition = () => {
      const trigger = triggerButtonRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const popupWidth = Math.min(288, window.innerWidth - 16);
      const measuredHeight = popupRef.current?.offsetHeight ?? 285;
      const gap = 8;

      const spaceBelow = window.innerHeight - rect.bottom - gap;
      const spaceAbove = rect.top - gap;
      const openAbove = spaceBelow < measuredHeight && spaceAbove > spaceBelow;

      const left = Math.min(
        Math.max(8, rect.right - popupWidth),
        window.innerWidth - popupWidth - 8
      );

      if (openAbove) {
        setPopupPos({
          bottom: Math.max(8, window.innerHeight - rect.top + gap),
          left,
          width: popupWidth,
        });
      } else {
        setPopupPos({
          top: Math.max(
            8,
            Math.min(rect.bottom + gap, window.innerHeight - measuredHeight - 8)
          ),
          left,
          width: popupWidth,
        });
      }
    };

    updatePopupPosition();
    window.addEventListener('resize', updatePopupPosition);
    window.addEventListener('scroll', updatePopupPosition, true);
    return () => {
      window.removeEventListener('resize', updatePopupPosition);
      window.removeEventListener('scroll', updatePopupPosition, true);
    };
  }, [monthPickerOpen, selectedMonthKeys.length]);

  useEffect(() => {
    if (!monthPickerOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideTrigger = monthPickerRef.current?.contains(target) ?? false;
      const insidePopup = popupRef.current?.contains(target) ?? false;
      if (!insideTrigger && !insidePopup) {
        setMonthPickerOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMonthPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [monthPickerOpen]);

  const handleJenisChange = (nextJenis: TransactionType) => {
    setJenis(nextJenis);
    const nextList = categories[nextJenis];
    if (!nextList.includes(kategori)) {
      setKategori(nextList[0] ?? 'Lainnya');
    }
    if (nextJenis === 'keluar') {
      setSekolah('');
    } else {
      setMedia('');
    }
  };

  const handleKeluarModeChange = (mode: KeluarCategoryMode) => {
    setKeluarMode(mode);
    if (mode === 'kategori') {
      setMedia('');
      if (!availableCategories.includes(kategori)) {
        setKategori(availableCategories[0] ?? 'Lainnya');
      }
    }
  };

  const handleSchoolSelect = (selectedName: string) => {
    setSekolah(selectedName);
    if (!selectedName) return;
    setKategori('Pembayaran Sekolah');
    const found = schools.find(
      (item) => item.nama.trim().toLowerCase() === selectedName.trim().toLowerCase()
    );
    if (found && found.nominal > 0) {
      setNominalRaw(String(found.nominal));
    }
  };

  const handleMediaSelect = (selectedName: string) => {
    setMedia(selectedName);
    if (!selectedName) return;
    const found = availableMedia.find((item) => item.nama === selectedName);
    if (found && found.nominal > 0) {
      setNominalRaw(String(found.nominal));
    }
  };

  const parsedNominal = Number(nominalRaw);
  const hasValidBaseNominal = Number.isSafeInteger(parsedNominal) && parsedNominal > 0;
  const monthMultiplier = selectedMonthKeys.length > 0 ? selectedMonthKeys.length : 1;
  const totalNominal = hasValidBaseNominal ? parsedNominal * monthMultiplier : 0;

  const baseYear = useMemo(() => {
    const parsed = parseInt(tanggal.slice(0, 4), 10);
    return Number.isFinite(parsed) ? parsed : new Date().getFullYear();
  }, [tanggal]);

  const selectedMonthLabels = useMemo(() => {
    const sorted = [...selectedMonthKeys].sort();
    const spansMultipleYears = sorted.some((key) => Number(key.slice(0, 4)) !== baseYear);
    return sorted.map((key) => {
      const [yStr, mStr] = key.split('-');
      const mNum = parseInt(mStr, 10);
      const short = MONTH_OPTIONS[mNum - 1]?.short ?? mStr;
      return spansMultipleYears ? `${short} ${yStr}` : short;
    });
  }, [selectedMonthKeys, baseYear]);

  const monthSummaryLabel = useMemo(() => {
    if (selectedMonthLabels.length === 0) return '1 Bulan';
    if (selectedMonthLabels.length <= 2) {
      return `${selectedMonthLabels.join(', ')} (×${selectedMonthLabels.length})`;
    }
    return `${selectedMonthLabels.length} Bulan (×${selectedMonthLabels.length})`;
  }, [selectedMonthLabels]);

  const toggleMonthKey = (year: number, monthNum: number) => {
    const key = `${year}-${String(monthNum).padStart(2, '0')}`;
    setSelectedMonthKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key].sort()
    );
  };

  const selectedCountInCurrentPickerYear = useMemo(
    () => selectedMonthKeys.filter((k) => k.startsWith(`${pickerYear}-`)).length,
    [selectedMonthKeys, pickerYear]
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedDesc = keterangan.trim();

    if (!tanggal || !cleanedDesc) {
      onValidationError('Lengkapi tanggal dan keterangan terlebih dahulu.');
      return;
    }

    if (jenis === 'masuk' && !sekolah.trim()) {
      onValidationError('Pilih nama sekolah terlebih dahulu.');
      return;
    }

    if (jenis === 'keluar' && keluarMode === 'media' && !media.trim()) {
      onValidationError('Pilih nama media terlebih dahulu.');
      return;
    }

    if (!Number.isSafeInteger(parsedNominal) || parsedNominal <= 0) {
      onValidationError('Nominal harus berupa bilangan bulat lebih dari nol.');
      return;
    }

    const finalNominal = parsedNominal * monthMultiplier;
    if (!Number.isSafeInteger(finalNominal) || finalNominal <= 0) {
      onValidationError('Hasil total nominal tidak valid.');
      return;
    }

    const monthSuffix =
      selectedMonthLabels.length > 0
        ? ` (${selectedMonthLabels.join(', ')})`
        : '';
    const finalKeterangan =
      monthSuffix && !cleanedDesc.includes(monthSuffix)
        ? `${cleanedDesc}${monthSuffix}`.slice(0, 140)
        : cleanedDesc;

    const finalKategori =
      jenis === 'masuk'
        ? 'Pembayaran Sekolah'
        : keluarMode === 'media'
          ? 'Pembayaran Media'
          : kategori;

    onSave(
      {
        tanggal,
        jenis,
        kategori: finalKategori,
        sekolah: jenis === 'masuk' ? sekolah.trim() : undefined,
        media: jenis === 'keluar' && keluarMode === 'media' ? media.trim() : undefined,
        keterangan: finalKeterangan,
        nominal: finalNominal,
        selectedMonthKeys: selectedMonthKeys.length > 0 ? selectedMonthKeys : undefined,
      },
      editingTransaction?.id
    );

    if (!editingTransaction) {
      setKeterangan('');
      setNominalRaw('');
      setSekolah('');
      setMedia('');
      setTanggal(getTodayIso());
      setSelectedMonthKeys([]);
      setMonthPickerOpen(false);
    }
  };

  return (
    <aside
      aria-label="Formulir Transaksi"
      className="glass-panel rounded-2xl p-6 lg:sticky lg:top-24 no-print transition-colors"
    >
      <div className="flex items-start justify-between gap-3 mb-5 pb-3.5 border-b border-slate-200 dark:border-[#2A3346]">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            {editingTransaction ? 'Edit Transaksi' : 'Tambah Transaksi'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {editingTransaction
              ? 'Perbarui rincian transaksi terpilih'
              : 'Catat pemasukan atau pengeluaran baru'}
          </p>
        </div>
        {editingTransaction && (
          <span className="text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C] shrink-0 mt-0.5">
            Menyunting
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented Control Jenis Transaksi */}
        <div>
          <span className="block text-xs font-semibold text-black dark:text-white mb-1.5">
            Jenis Transaksi
          </span>
          <div
            role="group"
            aria-label="Pilih Jenis Transaksi"
            className="grid grid-cols-2 gap-1 p-1 glass-inset rounded-xl"
          >
            <button
              type="button"
              onClick={() => handleJenisChange('masuk')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap ${
                jenis === 'masuk'
                  ? 'glass-tab-active text-black dark:text-white font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <ArrowDownLeft
                className={`w-3.5 h-3.5 ${
                  jenis === 'masuk'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>Uang Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => handleJenisChange('keluar')}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap ${
                jenis === 'keluar'
                  ? 'glass-tab-active text-black dark:text-white font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <ArrowUpRight
                className={`w-3.5 h-3.5 ${
                  jenis === 'keluar'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>Uang Keluar</span>
            </button>
          </div>
        </div>

        {/* Tanggal */}
        <div>
          <label
            htmlFor="tx-tanggal"
            className="block text-xs font-semibold text-black dark:text-white mb-1.5"
          >
            Tanggal
          </label>
          <input
            id="tx-tanggal"
            type="date"
            required
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
          />
        </div>

        {/* Pilihan Nama Sekolah untuk Uang Masuk */}
        {jenis === 'masuk' && (
          <div>
            <label
              htmlFor="tx-sekolah"
              className="block text-xs font-semibold text-black dark:text-white mb-1.5"
            >
              Nama Sekolah
            </label>
            <div className="relative">
              <select
                id="tx-sekolah"
                value={sekolah}
                onChange={(e) => handleSchoolSelect(e.target.value)}
                className="w-full min-h-[42px] appearance-none px-3.5 py-2 pr-9 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
              >
                <option value="">
                  {availableSchoolNames.length > 0
                    ? 'Pilih nama sekolah...'
                    : 'Belum ada data sekolah di Daftar 1'}
                </option>
                {availableSchoolNames.map((namaSekolah) => (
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
          </div>
        )}

        {/* Kategori Dinamis: Uang Keluar (Media vs Kategori Pengeluaran) */}
        {jenis === 'keluar' && (
          <div className="space-y-3">
            <div>
              <span className="block text-xs font-semibold text-black dark:text-white mb-1.5">
                Kategori Uang Keluar
              </span>
              <div
                role="group"
                aria-label="Pilih kategori uang keluar"
                className="grid grid-cols-2 gap-1 p-1 glass-inset rounded-xl"
              >
                <button
                  type="button"
                  onClick={() => handleKeluarModeChange('media')}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    keluarMode === 'media'
                      ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  Media
                </button>
                <button
                  type="button"
                  onClick={() => handleKeluarModeChange('kategori')}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    keluarMode === 'kategori'
                      ? 'glass-tab-active text-[#C2410C] dark:text-[#FB923C] font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
                  }`}
                >
                  Kategori Pengeluaran
                </button>
              </div>
            </div>

            {keluarMode === 'media' ? (
              <div>
                <label
                  htmlFor="tx-media"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Pilih Media
                </label>
                <div className="relative">
                  <select
                    id="tx-media"
                    value={media}
                    onChange={(e) => handleMediaSelect(e.target.value)}
                    className="w-full min-h-[42px] appearance-none px-3.5 py-2 pr-9 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                  >
                    <option value="">
                      {availableMedia.length > 0
                        ? 'Pilih nama media...'
                        : 'Belum ada data media (tambah di Pengaturan)'}
                    </option>
                    {availableMedia.map((item) => (
                      <option key={item.nama} value={item.nama}>
                        {item.nama} ({formatRupiah(item.nominal)})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 dark:text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="tx-kategori-keluar"
                  className="block text-xs font-semibold text-black dark:text-white mb-1.5"
                >
                  Pilih Kategori Pengeluaran
                </label>
                <div className="relative">
                  <select
                    id="tx-kategori-keluar"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full min-h-[42px] appearance-none px-3.5 py-2 pr-9 text-sm glass-input rounded-xl text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                  >
                    {availableCategories.map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 dark:text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Keterangan */}
        <div>
          <label
            htmlFor="tx-keterangan"
            className="block text-xs font-semibold text-black dark:text-white mb-1.5"
          >
            Keterangan
          </label>
          <input
            ref={descriptionInputRef}
            id="tx-keterangan"
            type="text"
            maxLength={100}
            required
            placeholder="Contoh: Pembayaran langganan koran bulan ini"
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            className="w-full min-h-[42px] px-3.5 py-2 text-sm glass-input rounded-xl text-black dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
          />
        </div>

        {/* Nominal & Pilihan Lebih Dari Satu Bulan */}
        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-2.5 items-end">
            <div className="col-span-7">
              <label
                htmlFor="tx-nominal"
                className="block text-xs font-semibold text-black dark:text-white mb-1.5"
              >
                Nominal (Rp)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 select-none">
                  Rp
                </span>
                <input
                  id="tx-nominal"
                  type="number"
                  min={1}
                  step={1}
                  required
                  placeholder="150000"
                  value={nominalRaw}
                  onChange={(e) => setNominalRaw(e.target.value)}
                  className="w-full min-h-[42px] pl-9 pr-2.5 py-2 text-sm font-mono font-semibold tabular-nums glass-input rounded-xl text-black dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] transition-colors"
                />
              </div>
            </div>

            <div className="col-span-5 relative" ref={monthPickerRef}>
              <span className="block text-xs font-semibold text-black dark:text-white mb-1.5 truncate">
                Jumlah Bulan
              </span>
              <button
                ref={triggerButtonRef}
                type="button"
                aria-expanded={monthPickerOpen}
                aria-haspopup="listbox"
                onClick={() => setMonthPickerOpen((prev) => !prev)}
                className={`w-full min-h-[42px] px-2.5 py-2 text-xs font-medium glass-input rounded-xl flex items-center justify-between gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C] ${
                  selectedMonthKeys.length > 0
                    ? 'text-[#C2410C] dark:text-[#FB923C] font-semibold'
                    : 'text-black dark:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <CalendarDays className="w-3.5 h-3.5 shrink-0 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                  <span className="truncate tabular-nums">{monthSummaryLabel}</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400 transition-transform ${
                    monthPickerOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {monthPickerOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={popupRef}
                    role="listbox"
                    aria-label="Pilih bulan dan tahun pembayaran (bisa lebih dari satu)"
                    aria-multiselectable="true"
                    style={{
                      position: 'fixed',
                      top: popupPos.top !== undefined ? `${popupPos.top}px` : undefined,
                      bottom:
                        popupPos.bottom !== undefined ? `${popupPos.bottom}px` : undefined,
                      left: `${popupPos.left}px`,
                      width: `${popupPos.width}px`,
                      zIndex: 9999,
                    }}
                    className="p-3.5 rounded-2xl glass-dropdown shadow-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-black dark:text-white">
                        Pilih Bulan (bisa &gt; 1)
                      </span>
                      {selectedMonthKeys.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedMonthKeys([])}
                          className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          Reset ({selectedMonthKeys.length})
                        </button>
                      )}
                    </div>

                    {/* Navigasi Tahun ke Belakang & ke Depan */}
                    <div className="flex items-center justify-between gap-2 p-1 rounded-xl glass-inset">
                      <button
                        type="button"
                        onClick={() => setPickerYear((y) => y - 1)}
                        aria-label="Tahun sebelumnya"
                        className="w-8 h-8 rounded-lg glass-btn-secondary flex items-center justify-center text-black dark:text-white"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-black dark:text-white tabular-nums">
                          {pickerYear}
                        </span>
                        {selectedCountInCurrentPickerYear > 0 && (
                          <span className="text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                            · {selectedCountInCurrentPickerYear} bln
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setPickerYear((y) => y + 1)}
                        aria-label="Tahun berikutnya"
                        className="w-8 h-8 rounded-lg glass-btn-secondary flex items-center justify-center text-black dark:text-white"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {MONTH_OPTIONS.map((m) => {
                        const key = `${pickerYear}-${String(m.num).padStart(2, '0')}`;
                        const active = selectedMonthKeys.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => toggleMonthKey(pickerYear, m.num)}
                            className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition-all ${
                              active
                                ? 'glass-btn-primary text-white font-semibold'
                                : 'glass-inset text-black dark:text-white hover:bg-white/70 dark:hover:bg-white/10'
                            }`}
                          >
                            {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                            <span>{m.short}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-[#2A3346] flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-600 dark:text-slate-300 tabular-nums truncate">
                        {selectedMonthKeys.length > 0
                          ? `Total ${selectedMonthKeys.length} bulan (×${monthMultiplier})`
                          : 'Default 1 bulan (×1)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMonthPickerOpen(false)}
                        className="font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline shrink-0"
                      >
                        Selesai
                      </button>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          </div>

          {hasValidBaseNominal && (
            <div className="flex items-center justify-between gap-2 text-xs px-1 tabular-nums">
              <span className="text-slate-600 dark:text-slate-300 truncate">
                {selectedMonthLabels.length > 1
                  ? `${formatRupiah(parsedNominal)} × ${monthMultiplier} bulan (${selectedMonthLabels.join(', ')})`
                  : selectedMonthLabels.length === 1
                    ? `Bulan ${selectedMonthLabels[0]}`
                    : 'Total tersimpan'}
              </span>
              <span className="font-mono font-semibold text-[#C2410C] dark:text-[#FB923C] shrink-0">
                {formatRupiah(totalNominal)}
              </span>
            </div>
          )}
        </div>

        {/* Submit & Cancel */}
        <div className="pt-2 space-y-2">
          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2.5 glass-btn-primary text-white text-sm font-semibold rounded-xl transition-all duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B0E14]"
          >
            {editingTransaction ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}</span>
          </button>

          {editingTransaction && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="w-full min-h-[42px] px-4 py-2 glass-btn-secondary text-black dark:text-white text-sm font-medium rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Batalkan Edit
            </button>
          )}
        </div>
      </form>

      <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#2A3346] text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        Data tersimpan otomatis secara offline di penyimpanan lokal perangkat ini.
      </div>
    </aside>
  );
}
