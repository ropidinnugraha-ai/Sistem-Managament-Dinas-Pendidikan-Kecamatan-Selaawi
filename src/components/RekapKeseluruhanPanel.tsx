import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  Check,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import { formatRupiah } from '../utils/formatters';
import {
  AVAILABLE_REKAP_YEARS,
  computeRekapKoranSummary,
  exportRekapKoranWorkbook,
  formatTanggalHariIndo,
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  MONTH_LABELS,
  type MonthKey,
  type RekapKoranState,
  type RekapPemasukanItem,
  type RekapPengeluaranItem,
} from '../utils/rekapKoranStorage';
import { TopScrollArea } from './TopScrollArea';

interface RekapKeseluruhanPanelProps {
  state: RekapKoranState;
  onChangeState: (next: RekapKoranState) => void;
  onOpenSheet: (tab: 'rekap-penerimaan-sd' | 'rekap-pembayaran-koran') => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

const INDO_MONTH_TO_NUM: Record<string, string> = {
  januari: '01',
  februari: '02',
  maret: '03',
  april: '04',
  mei: '05',
  juni: '06',
  juli: '07',
  agustus: '08',
  september: '09',
  oktober: '10',
  november: '11',
  desember: '12',
};

const LABEL_TO_MONTH_KEY = Object.fromEntries(
  MONTH_KEYS.map((k) => [MONTH_LABELS[k].toLowerCase(), k])
) as Record<string, MonthKey>;

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIndoTanggalToIso(label: string): string {
  const trimmed = label.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const cleaned = trimmed.includes(',')
    ? trimmed.slice(trimmed.indexOf(',') + 1).trim()
    : trimmed;
  const match = cleaned.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})$/);
  if (!match) return '';
  const day = match[1].padStart(2, '0');
  const monthNum = INDO_MONTH_TO_NUM[match[2].toLowerCase()];
  if (!monthNum) return '';
  return `${match[3]}-${monthNum}-${day}`;
}

function parseMonthKeysFromCategory(category: string): MonthKey[] {
  const parenMatch = category.match(/\(([^)]+)\)/);
  if (!parenMatch) return [];
  return parenMatch[1]
    .split(/[,\s-]+/)
    .map((part) => LABEL_TO_MONTH_KEY[part.trim().toLowerCase()])
    .filter((k): k is MonthKey => Boolean(k));
}

function parseItemDateMeta(tanggal: string): {
  iso: string;
  year: number | null;
  monthKey: MonthKey | null;
} {
  const iso = parseIndoTanggalToIso(tanggal);
  if (!iso) return { iso: '', year: null, monthKey: null };
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { iso: '', year: null, monthKey: null };
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  return {
    iso,
    year: Number.isFinite(year) ? year : null,
    monthKey: MONTH_KEYS[monthIdx] ?? null,
  };
}

function extractItemRecency(id: string): number {
  const tsMatch = id.match(/^(?:in|out)-(\d+)-/);
  if (tsMatch) return Number(tsMatch[1]) || 0;
  const seedMatch = id.match(/^(?:in|out)-seed-(\d+)$/);
  if (seedMatch) return Number(seedMatch[1]) || 0;
  return 0;
}

function sortNewestFirst<T extends { id: string; tanggal: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const isoA = parseItemDateMeta(a.tanggal).iso;
    const isoB = parseItemDateMeta(b.tanggal).iso;
    if (isoA !== isoB) {
      if (!isoA) return 1;
      if (!isoB) return -1;
      return isoB.localeCompare(isoA);
    }
    return extractItemRecency(b.id) - extractItemRecency(a.id);
  });
}

function sortMonthKeys(keys: MonthKey[]): MonthKey[] {
  const set = new Set(keys);
  return MONTH_KEYS.filter((k) => set.has(k));
}

function openDatePicker(input: HTMLInputElement) {
  try {
    input.showPicker?.();
  } catch {
    // Fallback gracefully if browser disallows programmatic showPicker
  }
}

function formatSignedRupiah(value: number): string {
  if (value < 0) {
    return `-${formatRupiah(Math.abs(value))}`;
  }
  return formatRupiah(value);
}

export function RekapKeseluruhanPanel({
  state,
  onChangeState,
  onOpenSheet,
  onNotify,
}: RekapKeseluruhanPanelProps) {
  const topSectionRef = useRef<HTMLElement | null>(null);
  const [searchIn, setSearchIn] = useState('');
  const [filterInTahun, setFilterInTahun] = useState<'semua' | number>('semua');
  const [filterInBulan, setFilterInBulan] = useState<'semua' | MonthKey>('semua');
  const [searchOut, setSearchOut] = useState('');
  const [filterOutTahun, setFilterOutTahun] = useState<'semua' | number>('semua');
  const [filterOutBulan, setFilterOutBulan] = useState<'semua' | MonthKey>('semua');

  // Form tambah / edit Rincian Pemasukan
  const [addingIn, setAddingIn] = useState(false);
  const [editingInId, setEditingInId] = useState<string | null>(null);
  const [inTanggal, setInTanggal] = useState('');
  const [inSchoolId, setInSchoolId] = useState('');
  const [inSelectedMonths, setInSelectedMonths] = useState<MonthKey[]>([]);
  const [inManualCategory, setInManualCategory] = useState('');
  const [inNominal, setInNominal] = useState('');
  const [inKeterangan, setInKeterangan] = useState('');

  // Form tambah / edit Rincian Pengeluaran
  const [addingOut, setAddingOut] = useState(false);
  const [editingOutId, setEditingOutId] = useState<string | null>(null);
  const [outTanggal, setOutTanggal] = useState('');
  const [outMediaId, setOutMediaId] = useState('');
  const [outSelectedMonths, setOutSelectedMonths] = useState<MonthKey[]>([]);
  const [outManualCategory, setOutManualCategory] = useState('');
  const [outNominal, setOutNominal] = useState('');
  const [outKeterangan, setOutKeterangan] = useState('');

  const summary = useMemo(() => computeRekapKoranSummary(state), [state]);

  const selectedInSchool = useMemo(
    () => state.penerimaanSd.find((s) => s.id === inSchoolId) ?? null,
    [state.penerimaanSd, inSchoolId]
  );

  const selectedOutMedia = useMemo(
    () => state.pembayaranKoran.find((m) => m.id === outMediaId) ?? null,
    [state.pembayaranKoran, outMediaId]
  );

  const availableInYears = useMemo(() => {
    const years = new Set<number>(AVAILABLE_REKAP_YEARS);
    for (const item of state.rincianPemasukan) {
      const y = parseItemDateMeta(item.tanggal).year;
      if (y !== null) years.add(y);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [state.rincianPemasukan]);

  const availableOutYears = useMemo(() => {
    const years = new Set<number>(AVAILABLE_REKAP_YEARS);
    for (const item of state.rincianPengeluaran) {
      const y = parseItemDateMeta(item.tanggal).year;
      if (y !== null) years.add(y);
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [state.rincianPengeluaran]);

  const filteredIn = useMemo(() => {
    const q = searchIn.trim().toLowerCase();
    const list = state.rincianPemasukan.filter((i) => {
      const meta = parseItemDateMeta(i.tanggal);
      if (filterInTahun !== 'semua' && meta.year !== filterInTahun) return false;
      if (filterInBulan !== 'semua' && meta.monthKey !== filterInBulan) return false;
      if (q && !`${i.tanggal} ${i.category} ${i.keterangan} ${i.pemasukan}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return sortNewestFirst(list);
  }, [state.rincianPemasukan, searchIn, filterInTahun, filterInBulan]);

  const filteredOut = useMemo(() => {
    const q = searchOut.trim().toLowerCase();
    const list = state.rincianPengeluaran.filter((i) => {
      const meta = parseItemDateMeta(i.tanggal);
      if (filterOutTahun !== 'semua' && meta.year !== filterOutTahun) return false;
      if (filterOutBulan !== 'semua' && meta.monthKey !== filterOutBulan) return false;
      if (q && !`${i.tanggal} ${i.category} ${i.keterangan} ${i.pengeluaran}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return sortNewestFirst(list);
  }, [state.rincianPengeluaran, searchOut, filterOutTahun, filterOutBulan]);

  const filteredInSubtotal = useMemo(
    () => filteredIn.reduce((sum, item) => sum + (Number(item.pemasukan) || 0), 0),
    [filteredIn]
  );

  const filteredOutSubtotal = useMemo(
    () => filteredOut.reduce((sum, item) => sum + (Number(item.pengeluaran) || 0), 0),
    [filteredOut]
  );

  const resetInForm = () => {
    setAddingIn(false);
    setEditingInId(null);
    setInTanggal('');
    setInSchoolId('');
    setInSelectedMonths([]);
    setInManualCategory('');
    setInNominal('');
    setInKeterangan('');
  };

  const resetOutForm = () => {
    setAddingOut(false);
    setEditingOutId(null);
    setOutTanggal('');
    setOutMediaId('');
    setOutSelectedMonths([]);
    setOutManualCategory('');
    setOutNominal('');
    setOutKeterangan('');
  };

  const handleOpenAddIn = () => {
    resetOutForm();
    resetInForm();
    setInTanggal(getTodayIsoDate());
    setAddingIn(true);
  };

  const handleOpenAddOut = () => {
    resetInForm();
    resetOutForm();
    setOutTanggal(getTodayIsoDate());
    setAddingOut(true);
  };

  const handleSelectInSchool = (nextId: string) => {
    setInSchoolId(nextId);
    if (nextId === '__manual__' || nextId === '') {
      setInSelectedMonths([]);
      if (nextId === '') setInNominal('');
      return;
    }
    const found = state.penerimaanSd.find((s) => s.id === nextId);
    if (!found) return;
    if (inSelectedMonths.length > 0) {
      setInNominal(String(found.tarifBulanan * inSelectedMonths.length));
    } else {
      setInNominal('');
    }
  };

  const handleToggleInMonth = (mKey: MonthKey) => {
    const next = inSelectedMonths.includes(mKey)
      ? inSelectedMonths.filter((k) => k !== mKey)
      : sortMonthKeys([...inSelectedMonths, mKey]);
    setInSelectedMonths(next);
    if (selectedInSchool) {
      setInNominal(next.length > 0 ? String(selectedInSchool.tarifBulanan * next.length) : '');
    }
  };

  const handleSelectOutMedia = (nextId: string) => {
    setOutMediaId(nextId);
    if (nextId === '__manual__' || nextId === '') {
      setOutSelectedMonths([]);
      if (nextId === '') setOutNominal('');
      return;
    }
    const found = state.pembayaranKoran.find((m) => m.id === nextId);
    if (!found) return;
    if (outSelectedMonths.length > 0) {
      setOutNominal(String(found.tarifBulanan * outSelectedMonths.length));
    } else {
      setOutNominal('');
    }
  };

  const handleToggleOutMonth = (mKey: MonthKey) => {
    const next = outSelectedMonths.includes(mKey)
      ? outSelectedMonths.filter((k) => k !== mKey)
      : sortMonthKeys([...outSelectedMonths, mKey]);
    setOutSelectedMonths(next);
    if (selectedOutMedia) {
      setOutNominal(next.length > 0 ? String(selectedOutMedia.tarifBulanan * next.length) : '');
    }
  };

  const handleSubmitIn = (e: FormEvent) => {
    e.preventDefault();
    if (!inTanggal.trim()) {
      onNotify('Pilih tanggal transaksi pemasukan terlebih dahulu.', 'error');
      return;
    }

    const formattedTanggal = /^\d{4}-\d{2}-\d{2}$/.test(inTanggal.trim())
      ? formatTanggalHariIndo(inTanggal.trim())
      : inTanggal.trim();

    const val = Number(inNominal.replace(/[^\d]/g, ''));

    if (inSchoolId !== '__manual__') {
      if (!selectedInSchool) {
        onNotify('Pilih Nama Sekolah dari dropdown terlebih dahulu.', 'error');
        return;
      }
      if (inSelectedMonths.length === 0) {
        onNotify('Pilih minimal 1 bulan pembayaran koran.', 'error');
        return;
      }
      if (!Number.isFinite(val) || val <= 0) {
        onNotify('Nominal pemasukan harus lebih dari nol.', 'error');
        return;
      }

      const monthNames = inSelectedMonths.map((k) => MONTH_LABELS[k]).join(', ');
      const categoryLabel = `${selectedInSchool.namaSekolah} — Koran ${inSelectedMonths.length} Bln (${monthNames})`;
      const ketLabel = inKeterangan.trim();

      const expectedTotal = selectedInSchool.tarifBulanan * inSelectedMonths.length;
      const perMonthVal =
        val === expectedTotal
          ? selectedInSchool.tarifBulanan
          : Math.round(val / inSelectedMonths.length);

      const nextSd = state.penerimaanSd.map((row) => {
        if (row.id !== selectedInSchool.id) return row;
        const nextBulan = { ...row.bulan };
        for (const mKey of inSelectedMonths) {
          nextBulan[mKey] = perMonthVal;
        }
        return { ...row, bulan: nextBulan };
      });

      const nextRincian = editingInId
        ? state.rincianPemasukan.map((item) =>
            item.id === editingInId
              ? {
                  ...item,
                  tanggal: formattedTanggal,
                  category: categoryLabel,
                  pemasukan: val,
                  keterangan: ketLabel,
                }
              : item
          )
        : [
            {
              id: `in-${Date.now()}-${Math.random().toString(16).slice(2)}`,
              tanggal: formattedTanggal,
              category: categoryLabel,
              pemasukan: val,
              keterangan: ketLabel,
            },
            ...state.rincianPemasukan,
          ];

      onChangeState({
        ...state,
        rincianPemasukan: nextRincian,
        penerimaanSd: nextSd,
      });
      onNotify(
        `${editingInId ? 'Pemasukan diperbarui' : 'Pemasukan ditambahkan'} & tersinkron ke ${selectedInSchool.namaSekolah} (${monthNames}).`
      );
      resetInForm();
      return;
    }

    if (!inManualCategory.trim() || !Number.isFinite(val) || val <= 0) {
      onNotify('Lengkapi kategori dan nominal pemasukan yang valid.', 'error');
      return;
    }

    if (editingInId) {
      onChangeState({
        ...state,
        rincianPemasukan: state.rincianPemasukan.map((item) =>
          item.id === editingInId
            ? {
                ...item,
                tanggal: formattedTanggal,
                category: inManualCategory.trim(),
                pemasukan: val,
                keterangan: inKeterangan.trim(),
              }
            : item
        ),
      });
      onNotify('Rincian pemasukan diperbarui.');
    } else {
      const nextItem: RekapPemasukanItem = {
        id: `in-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        tanggal: formattedTanggal,
        category: inManualCategory.trim(),
        pemasukan: val,
        keterangan: inKeterangan.trim(),
      };
      onChangeState({
        ...state,
        rincianPemasukan: [nextItem, ...state.rincianPemasukan],
      });
      onNotify('Rincian pemasukan ditambahkan.');
    }
    resetInForm();
  };

  const handleEditIn = (item: RekapPemasukanItem) => {
    resetOutForm();
    setAddingIn(true);
    setEditingInId(item.id);
    setInTanggal(parseIndoTanggalToIso(item.tanggal) || getTodayIsoDate());

    const catLower = item.category.toLowerCase();
    const ketLower = item.keterangan.toLowerCase();
    const matchedSchool = state.penerimaanSd.find((sd) => {
      const sdLower = sd.namaSekolah.trim().toLowerCase();
      return (
        sdLower.length > 0 &&
        (catLower.includes(sdLower) || ketLower.includes(sdLower))
      );
    });

    if (matchedSchool) {
      setInSchoolId(matchedSchool.id);
      const parsedMonths = parseMonthKeysFromCategory(item.category);
      setInSelectedMonths(parsedMonths);
      setInManualCategory('');
    } else {
      setInSchoolId('__manual__');
      setInSelectedMonths([]);
      setInManualCategory(item.category);
    }

    setInNominal(String(item.pemasukan));
    setInKeterangan(item.keterangan);
    topSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDeleteIn = (id: string) => {
    onChangeState({
      ...state,
      rincianPemasukan: state.rincianPemasukan.filter((i) => i.id !== id),
    });
    if (editingInId === id) resetInForm();
    onNotify('Baris rincian pemasukan dihapus.');
  };

  const handleSubmitOut = (e: FormEvent) => {
    e.preventDefault();
    if (!outTanggal.trim()) {
      onNotify('Pilih tanggal transaksi pengeluaran terlebih dahulu.', 'error');
      return;
    }

    const formattedTanggal = /^\d{4}-\d{2}-\d{2}$/.test(outTanggal.trim())
      ? formatTanggalHariIndo(outTanggal.trim())
      : outTanggal.trim();

    const val = Number(outNominal.replace(/[^\d]/g, ''));

    if (outMediaId !== '__manual__') {
      if (!selectedOutMedia) {
        onNotify('Pilih Nama Media dari dropdown terlebih dahulu.', 'error');
        return;
      }
      if (outSelectedMonths.length === 0) {
        onNotify('Pilih minimal 1 bulan pembayaran koran.', 'error');
        return;
      }
      if (!Number.isFinite(val) || val <= 0) {
        onNotify('Nominal pengeluaran harus lebih dari nol.', 'error');
        return;
      }

      const monthNames = outSelectedMonths.map((k) => MONTH_LABELS[k]).join(', ');
      const categoryLabel = `Pembayaran ${selectedOutMedia.namaMedia} (${outSelectedMonths.length} Bln: ${monthNames})`;
      const ketLabel = outKeterangan.trim();

      const expectedTotal = selectedOutMedia.tarifBulanan * outSelectedMonths.length;
      const perMonthVal =
        val === expectedTotal
          ? selectedOutMedia.tarifBulanan
          : Math.round(val / outSelectedMonths.length);

      const nextKoran = state.pembayaranKoran.map((row) => {
        if (row.id !== selectedOutMedia.id) return row;
        const nextBulan = { ...row.bulan };
        for (const mKey of outSelectedMonths) {
          nextBulan[mKey] = perMonthVal;
        }
        return { ...row, bulan: nextBulan };
      });

      const nextRincian = editingOutId
        ? state.rincianPengeluaran.map((item) =>
            item.id === editingOutId
              ? {
                  ...item,
                  tanggal: formattedTanggal,
                  category: categoryLabel,
                  pengeluaran: val,
                  keterangan: ketLabel,
                }
              : item
          )
        : [
            {
              id: `out-${Date.now()}-${Math.random().toString(16).slice(2)}`,
              tanggal: formattedTanggal,
              category: categoryLabel,
              pengeluaran: val,
              keterangan: ketLabel,
            },
            ...state.rincianPengeluaran,
          ];

      onChangeState({
        ...state,
        rincianPengeluaran: nextRincian,
        pembayaranKoran: nextKoran,
      });
      onNotify(
        `${editingOutId ? 'Pengeluaran diperbarui' : 'Pengeluaran ditambahkan'} & tersinkron ke ${selectedOutMedia.namaMedia} (${monthNames}).`
      );
      resetOutForm();
      return;
    }

    if (!outManualCategory.trim() || !Number.isFinite(val) || val <= 0) {
      onNotify('Lengkapi kategori dan nominal pengeluaran yang valid.', 'error');
      return;
    }

    if (editingOutId) {
      onChangeState({
        ...state,
        rincianPengeluaran: state.rincianPengeluaran.map((item) =>
          item.id === editingOutId
            ? {
                ...item,
                tanggal: formattedTanggal,
                category: outManualCategory.trim(),
                pengeluaran: val,
                keterangan: outKeterangan.trim(),
              }
            : item
        ),
      });
      onNotify('Rincian pengeluaran diperbarui.');
    } else {
      const nextItem: RekapPengeluaranItem = {
        id: `out-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        tanggal: formattedTanggal,
        category: outManualCategory.trim(),
        pengeluaran: val,
        keterangan: outKeterangan.trim(),
      };
      onChangeState({
        ...state,
        rincianPengeluaran: [nextItem, ...state.rincianPengeluaran],
      });
      onNotify('Rincian pengeluaran ditambahkan.');
    }
    resetOutForm();
  };

  const handleEditOut = (item: RekapPengeluaranItem) => {
    resetInForm();
    setAddingOut(true);
    setEditingOutId(item.id);
    setOutTanggal(parseIndoTanggalToIso(item.tanggal) || getTodayIsoDate());

    const catLower = item.category.toLowerCase();
    const matchedMedia = state.pembayaranKoran.find((m) => {
      const mLower = m.namaMedia.trim().toLowerCase();
      return mLower.length > 0 && catLower.includes(mLower);
    });

    if (matchedMedia) {
      setOutMediaId(matchedMedia.id);
      const parsedMonths = parseMonthKeysFromCategory(item.category);
      setOutSelectedMonths(parsedMonths);
      setOutManualCategory('');
    } else {
      setOutMediaId('__manual__');
      setOutSelectedMonths([]);
      setOutManualCategory(item.category);
    }

    setOutNominal(String(item.pengeluaran));
    setOutKeterangan(item.keterangan);
    topSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDeleteOut = (id: string) => {
    onChangeState({
      ...state,
      rincianPengeluaran: state.rincianPengeluaran.filter((i) => i.id !== id),
    });
    if (editingOutId === id) resetOutForm();
    onNotify('Baris rincian pengeluaran dihapus.');
  };

  const handleExportWorkbook = () => {
    exportRekapKoranWorkbook(state);
    onNotify('Workbook Excel 3 sheet dengan rumus antar-sheet berhasil diunduh.');
  };

  return (
    <div className="space-y-5">
      {/* Header & Aksi Utama */}
      <section ref={topSectionRef} className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-white/50 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white tracking-tight">
                REKAPAN KESELURUHAN
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                <Sigma className="w-3 h-3" aria-hidden="true" />
                Rumus Antar-Sheet Aktif
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Terhubung otomatis dengan sheet Rekap Penerimaan SD &amp; Rekap Pembayaran Koran beserta rincian pemasukan dan pengeluaran harian.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleOpenAddIn}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah Pemasukan</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddOut}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={handleExportWorkbook}
              className="min-h-[36px] px-3.5 py-1.5 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ekspor Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {addingIn && (
          <form
            onSubmit={handleSubmitIn}
            className="glass-inset rounded-xl p-4 space-y-3.5 border border-emerald-500/20"
          >
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                {editingInId ? 'Edit Rincian Pemasukan' : 'Tambah Pemasukan Baru'}
              </h5>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Tersinkron otomatis ke Rekap Penerimaan SD
              </span>
            </div>

            {/* Baris 1: Tanggal Transaksi & Nama Sekolah berdampingan */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rekap-in-tanggal"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Tanggal Transaksi
                </label>
                <div className="relative">
                  <Calendar
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="rekap-in-tanggal"
                    type="date"
                    required
                    value={inTanggal}
                    onClick={(e) => openDatePicker(e.currentTarget)}
                    onFocus={(e) => openDatePicker(e.currentTarget)}
                    onChange={(e) => setInTanggal(e.target.value)}
                    className="w-full min-h-[36px] pl-9 pr-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="rekap-in-sekolah"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Nama Sekolah (Rekap Penerimaan SD)
                </label>
                <select
                  id="rekap-in-sekolah"
                  required
                  value={inSchoolId}
                  onChange={(e) => handleSelectInSchool(e.target.value)}
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white bg-white/80 dark:bg-slate-900/90"
                >
                  <option value="">-- Pilih Nama Sekolah --</option>
                  {state.penerimaanSd.map((sd) => (
                    <option key={sd.id} value={sd.id}>
                      {sd.namaSekolah} — Tarif {formatRupiah(sd.tarifBulanan)}/bln
                    </option>
                  ))}
                  <option value="__manual__">Lainnya (Kategori Manual)</option>
                </select>
              </div>
            </div>

            {inSchoolId === '__manual__' && (
              <div>
                <label
                  htmlFor="rekap-in-manual-cat"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Kategori Pemasukan Manual
                </label>
                <input
                  id="rekap-in-manual-cat"
                  type="text"
                  required
                  value={inManualCategory}
                  onChange={(e) => setInManualCategory(e.target.value)}
                  placeholder="Contoh: Sumbangan / Lainnya"
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                />
              </div>
            )}

            {selectedInSchool && (
              <div className="space-y-2 rounded-xl bg-white/50 dark:bg-white/[0.04] p-3 border border-emerald-500/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Pilihan Bulan Pembayaran (Bisa pilih lebih dari 1 bulan)
                    </span>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono mt-0.5">
                      Tarif/bln: {formatRupiah(selectedInSchool.tarifBulanan)} ×{' '}
                      {inSelectedMonths.length} bulan ={' '}
                      <span className="font-bold">
                        {formatRupiah(
                          selectedInSchool.tarifBulanan * inSelectedMonths.length
                        )}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const emptyMonths = MONTH_KEYS.filter(
                          (k) => !(selectedInSchool.bulan[k] > 0)
                        );
                        setInSelectedMonths(emptyMonths);
                        setInNominal(
                          emptyMonths.length > 0
                            ? String(selectedInSchool.tarifBulanan * emptyMonths.length)
                            : ''
                        );
                      }}
                      className="px-2 py-1 text-[10px] font-semibold rounded-md glass-btn-secondary text-slate-700 dark:text-slate-200"
                    >
                      Pilih Bulan Kosong
                    </button>
                    {inSelectedMonths.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setInSelectedMonths([]);
                          setInNominal('');
                        }}
                        className="px-2 py-1 text-[10px] font-semibold rounded-md glass-btn-secondary text-rose-600 dark:text-rose-300"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
                  {MONTH_KEYS.map((mKey) => {
                    const isSelected = inSelectedMonths.includes(mKey);
                    const alreadyFilled = (selectedInSchool.bulan[mKey] || 0) > 0;
                    return (
                      <button
                        key={mKey}
                        type="button"
                        onClick={() => handleToggleInMonth(mKey)}
                        title={
                          alreadyFilled
                            ? `${MONTH_LABELS[mKey]} sudah terisi ${formatRupiah(selectedInSchool.bulan[mKey])}`
                            : `Pilih bulan ${MONTH_LABELS[mKey]}`
                        }
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center justify-center gap-1 ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : alreadyFilled
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                              : 'bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-emerald-400'
                        }`}
                      >
                        <span>{MONTH_LABELS[mKey]}</span>
                        {alreadyFilled && !isSelected && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Baris 2: Nominal & Keterangan manual */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rekap-in-nominal"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Nominal Pemasukan (Rp)
                </label>
                <input
                  id="rekap-in-nominal"
                  type="number"
                  min={0}
                  required
                  value={inNominal}
                  onChange={(e) => setInNominal(e.target.value)}
                  placeholder={
                    selectedInSchool
                      ? 'Otomatis = Tarif/bln × jumlah bulan'
                      : 'Nominal (Rp)'
                  }
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs font-mono font-semibold glass-input rounded-lg text-emerald-700 dark:text-emerald-300"
                />
              </div>
              <div>
                <label
                  htmlFor="rekap-in-keterangan"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Keterangan (Diisi Manual)
                </label>
                <input
                  id="rekap-in-keterangan"
                  type="text"
                  value={inKeterangan}
                  onChange={(e) => setInKeterangan(e.target.value)}
                  placeholder="Isi keterangan manual (mis. Nama penyetor / catatan)"
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetInForm}
                className="px-3 py-1.5 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Batal
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 glass-btn-primary text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {editingInId ? 'Simpan Perubahan' : 'Simpan & Sinkronkan'}
              </button>
            </div>
          </form>
        )}

        {addingOut && (
          <form
            onSubmit={handleSubmitOut}
            className="glass-inset rounded-xl p-4 space-y-3.5 border border-rose-500/20"
          >
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                {editingOutId ? 'Edit Rincian Pengeluaran' : 'Tambah Pengeluaran Baru'}
              </h5>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Tersinkron otomatis ke Rekap Pembayaran Koran
              </span>
            </div>

            {/* Baris 1: Tanggal Transaksi & Nama Media berdampingan */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rekap-out-tanggal"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Tanggal Transaksi
                </label>
                <div className="relative">
                  <Calendar
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="rekap-out-tanggal"
                    type="date"
                    required
                    value={outTanggal}
                    onClick={(e) => openDatePicker(e.currentTarget)}
                    onFocus={(e) => openDatePicker(e.currentTarget)}
                    onChange={(e) => setOutTanggal(e.target.value)}
                    className="w-full min-h-[36px] pl-9 pr-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="rekap-out-media"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Nama Media (Rekap Pembayaran Koran)
                </label>
                <select
                  id="rekap-out-media"
                  required
                  value={outMediaId}
                  onChange={(e) => handleSelectOutMedia(e.target.value)}
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white bg-white/80 dark:bg-slate-900/90"
                >
                  <option value="">-- Pilih Nama Media --</option>
                  {state.pembayaranKoran.map((media) => (
                    <option key={media.id} value={media.id}>
                      {media.namaMedia} — Tarif {formatRupiah(media.tarifBulanan)}/bln
                    </option>
                  ))}
                  <option value="__manual__">Lainnya (Kategori Manual)</option>
                </select>
              </div>
            </div>

            {outMediaId === '__manual__' && (
              <div>
                <label
                  htmlFor="rekap-out-manual-cat"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Kategori Pengeluaran Manual
                </label>
                <input
                  id="rekap-out-manual-cat"
                  type="text"
                  required
                  value={outManualCategory}
                  onChange={(e) => setOutManualCategory(e.target.value)}
                  placeholder="Contoh: Silaturahmi / Admin Transfer"
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                />
              </div>
            )}

            {selectedOutMedia && (
              <div className="space-y-2 rounded-xl bg-white/50 dark:bg-white/[0.04] p-3 border border-rose-500/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Pilihan Bulan Pembayaran (Bisa pilih lebih dari 1 bulan)
                    </span>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300 font-mono mt-0.5">
                      Tarif/bln: {formatRupiah(selectedOutMedia.tarifBulanan)} ×{' '}
                      {outSelectedMonths.length} bulan ={' '}
                      <span className="font-bold">
                        {formatRupiah(
                          selectedOutMedia.tarifBulanan * outSelectedMonths.length
                        )}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const emptyMonths = MONTH_KEYS.filter(
                          (k) => !(selectedOutMedia.bulan[k] > 0)
                        );
                        setOutSelectedMonths(emptyMonths);
                        setOutNominal(
                          emptyMonths.length > 0
                            ? String(selectedOutMedia.tarifBulanan * emptyMonths.length)
                            : ''
                        );
                      }}
                      className="px-2 py-1 text-[10px] font-semibold rounded-md glass-btn-secondary text-slate-700 dark:text-slate-200"
                    >
                      Pilih Bulan Kosong
                    </button>
                    {outSelectedMonths.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOutSelectedMonths([]);
                          setOutNominal('');
                        }}
                        className="px-2 py-1 text-[10px] font-semibold rounded-md glass-btn-secondary text-rose-600 dark:text-rose-300"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
                  {MONTH_KEYS.map((mKey) => {
                    const isSelected = outSelectedMonths.includes(mKey);
                    const alreadyFilled = (selectedOutMedia.bulan[mKey] || 0) > 0;
                    return (
                      <button
                        key={mKey}
                        type="button"
                        onClick={() => handleToggleOutMonth(mKey)}
                        title={
                          alreadyFilled
                            ? `${MONTH_LABELS[mKey]} sudah terisi ${formatRupiah(selectedOutMedia.bulan[mKey])}`
                            : `Pilih bulan ${MONTH_LABELS[mKey]}`
                        }
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center justify-center gap-1 ${
                          isSelected
                            ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                            : alreadyFilled
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/20'
                              : 'bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-rose-400'
                        }`}
                      >
                        <span>{MONTH_LABELS[mKey]}</span>
                        {alreadyFilled && !isSelected && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-rose-500"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Baris 2: Nominal & Keterangan manual */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rekap-out-nominal"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Nominal Pengeluaran (Rp)
                </label>
                <input
                  id="rekap-out-nominal"
                  type="number"
                  min={0}
                  required
                  value={outNominal}
                  onChange={(e) => setOutNominal(e.target.value)}
                  placeholder={
                    selectedOutMedia
                      ? 'Otomatis = Tarif/bln × jumlah bulan'
                      : 'Nominal (Rp)'
                  }
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs font-mono font-semibold glass-input rounded-lg text-rose-700 dark:text-rose-300"
                />
              </div>
              <div>
                <label
                  htmlFor="rekap-out-keterangan"
                  className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Keterangan (Diisi Manual)
                </label>
                <input
                  id="rekap-out-keterangan"
                  type="text"
                  value={outKeterangan}
                  onChange={(e) => setOutKeterangan(e.target.value)}
                  placeholder="Isi keterangan manual (mis. 2 Bulan / No. Kwitansi)"
                  className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetOutForm}
                className="px-3 py-1.5 glass-btn-secondary rounded-lg text-xs font-medium text-black dark:text-white inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Batal
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 glass-btn-primary text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {editingOutId ? 'Simpan Perubahan' : 'Simpan & Sinkronkan'}
              </button>
            </div>
          </form>
        )}

        {/* Blok Ringkasan Atas Persis Format Sheet REKAPAN KESELURUHAN */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="glass-inset rounded-xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Total Penerimaan
              </span>
              <button
                type="button"
                onClick={() => onOpenSheet('rekap-penerimaan-sd')}
                className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-1"
              >
                <span>Buka Sheet SD</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
            <p className="font-mono font-bold text-lg sm:text-xl tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatRupiah(summary.totalPenerimaanSd)}
            </p>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
              fx = &apos;Rekap Penerimaan SD&apos;!Total
            </p>
          </div>

          <div className="glass-inset rounded-xl p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Total Pembayaran
              </span>
              <button
                type="button"
                onClick={() => onOpenSheet('rekap-pembayaran-koran')}
                className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-1"
              >
                <span>Buka Sheet Koran</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
            <p className="font-mono font-bold text-lg sm:text-xl tabular-nums text-rose-700 dark:text-rose-300">
              {formatRupiah(summary.totalPembayaranKoran)}
            </p>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
              fx = &apos;Rekap Pembayaran Koran&apos;!Total
            </p>
          </div>

          <div className="glass-inset rounded-xl p-4 flex flex-col justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              JUMLAH (Selisih SD - Koran)
            </span>
            <p
              className={`font-mono font-bold text-lg sm:text-xl tabular-nums ${
                summary.selisihKeseluruhan >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {formatSignedRupiah(summary.selisihKeseluruhan)}
            </p>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
              fx = Total Penerimaan - Total Pembayaran
            </p>
          </div>

          <div className="glass-inset rounded-xl p-4 flex flex-col justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              JUMLAH (Saldo Rincian Harian)
            </span>
            <p
              className={`font-mono font-bold text-lg sm:text-xl tabular-nums ${
                summary.selisihRincian >= 0
                  ? 'text-blue-700 dark:text-blue-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {formatSignedRupiah(summary.selisihRincian)}
            </p>
            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
              fx = Subtotal Pemasukan - Subtotal Pengeluaran
            </p>
          </div>
        </div>
      </section>

      {/* Side-by-Side Grid Layout: RINCIAN PEMASUKAN (Kiri) & RINCIAN PENGELUARAN (Kanan) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* TOP FULL-WIDTH TABLE: RINCIAN PEMASUKAN */}
        <section className="glass-panel rounded-2xl overflow-hidden w-full">
          <div className="px-5 py-4 border-b border-white/50 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
                  RINCIAN PEMASUKAN
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  {filteredIn.length} catatan · Subtotal:{' '}
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                    {formatRupiah(filteredInSubtotal)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchIn}
                  onChange={(e) => setSearchIn(e.target.value)}
                  placeholder="Cari tanggal, kategori, atau sekolah..."
                  className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                />
              </div>

              <div className="inline-flex items-center gap-1.5 glass-inset rounded-xl px-2.5 py-1">
                <CalendarDays className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Filter Tahunan Rincian Pemasukan"
                  value={filterInTahun}
                  onChange={(e) =>
                    setFilterInTahun(e.target.value === 'semua' ? 'semua' : Number(e.target.value))
                  }
                  className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
                >
                  <option value="semua" className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    Semua Tahun
                  </option>
                  {availableInYears.map((yr) => (
                    <option key={yr} value={yr} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                      Tahun {yr}
                    </option>
                  ))}
                </select>
                <span className="text-slate-400 dark:text-slate-500 text-xs">·</span>
                <select
                  aria-label="Filter Bulanan Rincian Pemasukan"
                  value={filterInBulan}
                  onChange={(e) => setFilterInBulan(e.target.value as 'semua' | MonthKey)}
                  className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
                >
                  <option value="semua" className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    Semua Bulan (Tahunan)
                  </option>
                  {MONTH_KEYS.map((mKey) => (
                    <option key={mKey} value={mKey} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                      Bulan {MONTH_FULL_LABELS[mKey]}
                    </option>
                  ))}
                </select>
              </div>

              {(filterInTahun !== 'semua' || filterInBulan !== 'semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterInTahun('semua');
                    setFilterInBulan('semua');
                  }}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-[#1B4332] dark:text-emerald-300"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          <TopScrollArea className="max-h-[540px] overflow-y-auto" hasVerticalScroll>
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-white/90 dark:bg-slate-900/95 backdrop-blur-md">
                <tr className="border-b border-white/50 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-4 font-semibold">Category</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Pemasukan</th>
                  <th className="py-2.5 px-4 font-semibold">Keterangan</th>
                  <th className="py-2.5 px-4 font-semibold text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50 dark:divide-white/10">
                {filteredIn.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.tanggal}
                    </td>
                    <td className="py-2 px-4 font-medium text-black dark:text-white">
                      {item.category}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                      {formatRupiah(item.pemasukan)}
                    </td>
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300">
                      {item.keterangan || '—'}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => handleEditIn(item)}
                        aria-label={`Edit pemasukan ${item.category}`}
                        className="p-1 text-slate-500 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteIn(item.id)}
                        aria-label={`Hapus pemasukan ${item.category}`}
                        className="p-1 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredIn.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Tidak ada catatan rincian pemasukan untuk filter yang dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="sticky bottom-0 bg-emerald-50/95 dark:bg-emerald-950/80 backdrop-blur-md border-t border-emerald-200/70 dark:border-emerald-500/30">
                <tr>
                  <td colSpan={2} className="py-2.5 px-4 font-bold text-black dark:text-white">
                    Subtotal Pemasukan
                    {(filterInBulan !== 'semua' || filterInTahun !== 'semua') && (
                      <span className="ml-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        ({filterInBulan !== 'semua' ? `${MONTH_FULL_LABELS[filterInBulan]} ` : ''}
                        {filterInTahun !== 'semua' ? filterInTahun : 'Semua Tahun'})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                    {formatRupiah(filteredInSubtotal)}
                  </td>
                  <td colSpan={2} className="py-2.5 px-4 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    fx =SUM(Pemasukan)
                  </td>
                </tr>
              </tfoot>
            </table>
          </TopScrollArea>
        </section>

        {/* BOTTOM FULL-WIDTH TABLE: RINCIAN PENGELUARAN */}
        <section className="glass-panel rounded-2xl overflow-hidden w-full">
          <div className="px-5 py-4 border-b border-white/50 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-bold text-sm sm:text-base text-black dark:text-white">
                  RINCIAN PENGELUARAN
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                  {filteredOut.length} catatan · Subtotal:{' '}
                  <span className="font-mono font-semibold text-rose-700 dark:text-rose-300">
                    {formatRupiah(filteredOutSubtotal)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchOut}
                  onChange={(e) => setSearchOut(e.target.value)}
                  placeholder="Cari tanggal, media, atau keterangan..."
                  className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
                />
              </div>

              <div className="inline-flex items-center gap-1.5 glass-inset rounded-xl px-2.5 py-1">
                <CalendarDays className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <select
                  aria-label="Filter Tahunan Rincian Pengeluaran"
                  value={filterOutTahun}
                  onChange={(e) =>
                    setFilterOutTahun(e.target.value === 'semua' ? 'semua' : Number(e.target.value))
                  }
                  className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
                >
                  <option value="semua" className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    Semua Tahun
                  </option>
                  {availableOutYears.map((yr) => (
                    <option key={yr} value={yr} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                      Tahun {yr}
                    </option>
                  ))}
                </select>
                <span className="text-slate-400 dark:text-slate-500 text-xs">·</span>
                <select
                  aria-label="Filter Bulanan Rincian Pengeluaran"
                  value={filterOutBulan}
                  onChange={(e) => setFilterOutBulan(e.target.value as 'semua' | MonthKey)}
                  className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
                >
                  <option value="semua" className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    Semua Bulan (Tahunan)
                  </option>
                  {MONTH_KEYS.map((mKey) => (
                    <option key={mKey} value={mKey} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                      Bulan {MONTH_FULL_LABELS[mKey]}
                    </option>
                  ))}
                </select>
              </div>

              {(filterOutTahun !== 'semua' || filterOutBulan !== 'semua') && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterOutTahun('semua');
                    setFilterOutBulan('semua');
                  }}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-[#1B4332] dark:text-emerald-300"
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          <TopScrollArea className="max-h-[540px] overflow-y-auto" hasVerticalScroll>
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-white/90 dark:bg-slate-900/95 backdrop-blur-md">
                <tr className="border-b border-white/50 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-4 font-semibold">Category</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Pengeluaran</th>
                  <th className="py-2.5 px-4 font-semibold">Keterangan</th>
                  <th className="py-2.5 px-4 font-semibold text-right no-print">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50 dark:divide-white/10">
                {filteredOut.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {item.tanggal}
                    </td>
                    <td className="py-2 px-4 font-medium text-black dark:text-white">
                      {item.category}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap">
                      {formatRupiah(item.pengeluaran)}
                    </td>
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-300">
                      {item.keterangan || '—'}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => handleEditOut(item)}
                        aria-label={`Edit pengeluaran ${item.category}`}
                        className="p-1 text-slate-500 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOut(item.id)}
                        aria-label={`Hapus pengeluaran ${item.category}`}
                        className="p-1 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredOut.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      Tidak ada catatan rincian pengeluaran untuk filter yang dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="sticky bottom-0 bg-rose-50/95 dark:bg-rose-950/80 backdrop-blur-md border-t border-rose-200/70 dark:border-rose-500/30">
                <tr>
                  <td colSpan={2} className="py-2.5 px-4 font-bold text-black dark:text-white">
                    Subtotal Pengeluaran
                    {(filterOutBulan !== 'semua' || filterOutTahun !== 'semua') && (
                      <span className="ml-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                        ({filterOutBulan !== 'semua' ? `${MONTH_FULL_LABELS[filterOutBulan]} ` : ''}
                        {filterOutTahun !== 'semua' ? filterOutTahun : 'Semua Tahun'})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-300 whitespace-nowrap">
                    {formatRupiah(filteredOutSubtotal)}
                  </td>
                  <td colSpan={2} className="py-2.5 px-4 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    fx =SUM(Pengeluaran)
                  </td>
                </tr>
              </tfoot>
            </table>
          </TopScrollArea>
        </section>
      </div>
    </div>
  );
}
