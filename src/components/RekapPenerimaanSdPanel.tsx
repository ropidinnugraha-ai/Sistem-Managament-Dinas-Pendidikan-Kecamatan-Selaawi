import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import { formatRibuan, formatRupiah } from '../utils/formatters';
import {
  AVAILABLE_REKAP_YEARS,
  computeMonthlyColumnTotals,
  computeRekapArrearsSummary,
  createEmptyMonthlyAmounts,
  exportRekapKoranWorkbook,
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  MONTH_LABELS,
  sumMonthlyAmounts,
  type MonthlyAmounts,
  type MonthKey,
  type RekapKoranState,
  type RekapPenerimaanSdRow,
} from '../utils/rekapKoranStorage';
import { normalizeSchoolKey, type UnifiedSchoolOption } from '../utils/schoolMasterSync';
import { TopScrollArea } from './TopScrollArea';

interface RekapPenerimaanSdPanelProps {
  state: RekapKoranState;
  unifiedSchools?: UnifiedSchoolOption[];
  onChangeState: (next: RekapKoranState) => void;
  onChangeYear: (year: number) => void;
  onSyncSchoolMaster?: (payload: {
    oldName?: string;
    namaSekolah: string;
    tarifBulanan: number;
  }) => void;
  onBackToRekap: () => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function RekapPenerimaanSdPanel({
  state,
  unifiedSchools = [],
  onChangeState,
  onChangeYear,
  onSyncSchoolMaster,
  onBackToRekap,
  onNotify,
}: RekapPenerimaanSdPanelProps) {
  const [search, setSearch] = useState('');
  const [filterBulan, setFilterBulan] = useState<'semua' | MonthKey>('semua');
  const [paymentFilter, setPaymentFilter] = useState<'semua' | 'tunggakan' | 'lunas'>('semua');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [addingRow, setAddingRow] = useState(false);
  const [newNamaSekolah, setNewNamaSekolah] = useState('');
  const [newTarif, setNewTarif] = useState('185.000');
  const [newKeterangan, setNewKeterangan] = useState('');

  // Modal Edit Baris Sekolah
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editingOldName, setEditingOldName] = useState('');
  const [editNamaSekolah, setEditNamaSekolah] = useState('');
  const [editTarif, setEditTarif] = useState('0');
  const [editKeterangan, setEditKeterangan] = useState('');
  const [editBulan, setEditBulan] = useState<MonthlyAmounts>(createEmptyMonthlyAmounts());

  useEffect(() => {
    if (!editingRowId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingRowId(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [editingRowId]);

  const arrearsSummary = useMemo(
    () => computeRekapArrearsSummary(state.penerimaanSd, state.tahun, filterBulan),
    [state.penerimaanSd, state.tahun, filterBulan]
  );

  const dueMonthSet = useMemo(
    () => new Set<MonthKey>(arrearsSummary.checkMonthKeys),
    [arrearsSummary.checkMonthKeys]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.penerimaanSd.filter((r) => {
      const info = arrearsSummary.byRowId[r.id];
      if (paymentFilter === 'tunggakan' && info?.status === 'lunas') return false;
      if (paymentFilter === 'lunas' && info?.status !== 'lunas') return false;
      if (!q) return true;
      return `${r.namaSekolah} ${r.keterangan}`.toLowerCase().includes(q);
    });
  }, [state.penerimaanSd, search, paymentFilter, arrearsSummary.byRowId]);

  const totals = useMemo(
    () => computeMonthlyColumnTotals(state.penerimaanSd),
    [state.penerimaanSd]
  );

  const editRowTotal = useMemo(() => sumMonthlyAmounts(editBulan), [editBulan]);

  const handleUpdateKeterangan = (rowId: string, value: string) => {
    onChangeState({
      ...state,
      penerimaanSd: state.penerimaanSd.map((row) =>
        row.id === rowId ? { ...row, keterangan: value } : row
      ),
    });
  };

  const handleNewSchoolNameChange = (value: string) => {
    setNewNamaSekolah(value);
    const match = unifiedSchools.find(
      (opt) => normalizeSchoolKey(opt.namaSekolah) === normalizeSchoolKey(value)
    );
    if (match && match.nominal > 0) {
      setNewTarif(formatRibuan(match.nominal));
    }
  };

  const handleAddRow = (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = newNamaSekolah.trim();
    if (!cleanedName) {
      onNotify('Nama sekolah tidak boleh kosong.', 'error');
      return;
    }
    const tarif = Number(newTarif.replace(/[^\d]/g, '')) || 0;
    const row: RekapPenerimaanSdRow = {
      id: `sd-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      namaSekolah: cleanedName,
      tarifBulanan: tarif,
      bulan: createEmptyMonthlyAmounts(),
      keterangan: newKeterangan.trim(),
    };
    onChangeState({
      ...state,
      penerimaanSd: [...state.penerimaanSd, row],
    });
    onSyncSchoolMaster?.({
      namaSekolah: cleanedName,
      tarifBulanan: tarif,
    });
    setNewNamaSekolah('');
    setNewTarif('185.000');
    setNewKeterangan('');
    setAddingRow(false);
    onNotify(`Sekolah "${row.namaSekolah}" ditambahkan & disinkronkan ke data induk.`);
  };

  const handleOpenEditModal = (row: RekapPenerimaanSdRow) => {
    setEditingRowId(row.id);
    setEditingOldName(row.namaSekolah);
    setEditNamaSekolah(row.namaSekolah);
    setEditTarif(row.tarifBulanan > 0 ? formatRibuan(row.tarifBulanan) : '');
    setEditKeterangan(row.keterangan);
    setEditBulan({ ...row.bulan });
  };

  const handleSaveEditModal = (e: FormEvent) => {
    e.preventDefault();
    if (!editingRowId) return;
    const cleanedName = editNamaSekolah.trim();
    if (!cleanedName) {
      onNotify('Nama sekolah tidak boleh kosong.', 'error');
      return;
    }
    const tarif = Number(editTarif.replace(/[^\d]/g, '')) || 0;
    onChangeState({
      ...state,
      penerimaanSd: state.penerimaanSd.map((row) =>
        row.id === editingRowId
          ? {
              ...row,
              namaSekolah: cleanedName,
              tarifBulanan: tarif,
              bulan: { ...editBulan },
              keterangan: editKeterangan.trim(),
            }
          : row
      ),
    });
    onSyncSchoolMaster?.({
      oldName: editingOldName,
      namaSekolah: cleanedName,
      tarifBulanan: tarif,
    });
    onNotify(`Data "${cleanedName}" diperbarui.`);
    setEditingRowId(null);
  };

  const handleDeleteRow = (row: RekapPenerimaanSdRow) => {
    onChangeState({
      ...state,
      penerimaanSd: state.penerimaanSd.filter((r) => r.id !== row.id),
    });
    if (editingRowId === row.id) setEditingRowId(null);
    onNotify(`Baris "${row.namaSekolah}" dihapus.`);
  };

  return (
    <section className="glass-panel rounded-2xl overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-white/50 dark:border-white/10 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
                REKAP PENERIMAAN SD ({state.tahun})
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                <Sigma className="w-3 h-3" aria-hidden="true" />
                Terhubung ke Total Penerimaan
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Nominal transaksi pada tabel bersifat terkunci; gunakan tombol Edit di kolom Aksi untuk memperbarui data dan menyinkronkan ke Rekap Keseluruhan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={onBackToRekap}
              className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rekap Keseluruhan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exportRekapKoranWorkbook(state);
                onNotify('Workbook Excel dengan rumus antar-sheet berhasil diunduh.');
              }}
              className="min-h-[36px] px-3 py-1.5 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ekspor Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama sekolah..."
                className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 glass-inset rounded-xl px-2.5 py-1">
              <CalendarDays className="w-3.5 h-3.5 text-[#2D6A4F] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter Rekap Tahunan SD"
                value={state.tahun}
                onChange={(e) => onChangeYear(Number(e.target.value))}
                className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
              >
                {AVAILABLE_REKAP_YEARS.map((yr) => (
                  <option key={yr} value={yr} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    Tahun {yr}
                  </option>
                ))}
              </select>
              <span className="text-slate-400 dark:text-slate-500 text-xs">·</span>
              <select
                aria-label="Filter Rekap Bulanan SD"
                value={filterBulan}
                onChange={(e) => setFilterBulan(e.target.value as 'semua' | MonthKey)}
                className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="semua" className="bg-white dark:bg-slate-900 text-black dark:text-white">
                  Semua Bulan (Rekap Tahunan)
                </option>
                {MONTH_KEYS.map((mKey) => (
                  <option key={mKey} value={mKey} className="bg-white dark:bg-slate-900 text-black dark:text-white">
                    Bulan {MONTH_FULL_LABELS[mKey]}
                  </option>
                ))}
              </select>
            </div>

            {filterBulan !== 'semua' && (
              <button
                type="button"
                onClick={() => setFilterBulan('semua')}
                className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-[#1B4332] dark:text-emerald-300"
              >
                Tampilkan 12 Bulan
              </button>
            )}

            <button
              type="button"
              onClick={() => setAddingRow((v) => !v)}
              className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Tambah Sekolah</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="glass-inset rounded-xl px-3.5 py-2 flex items-center gap-2.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {filterBulan === 'semua'
                  ? `TOTAL PENERIMAAN (${state.tahun}):`
                  : `TOTAL ${MONTH_FULL_LABELS[filterBulan].toUpperCase()} ${state.tahun}:`}
              </span>
              <span className="font-mono font-bold text-sm sm:text-base tabular-nums text-emerald-700 dark:text-emerald-300">
                {formatRupiah(
                  filterBulan === 'semua'
                    ? totals.grandTotal
                    : totals.perMonth[filterBulan]
                )}
              </span>
            </div>

            {arrearsSummary.totalTunggakan > 0 ? (
              <div className="rounded-xl px-3.5 py-2 flex items-center gap-2 bg-rose-500/10 border border-rose-500/25">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                  Tunggakan ({arrearsSummary.arrearsRowCount} SD):
                </span>
                <span className="font-mono font-bold text-xs sm:text-sm tabular-nums text-rose-700 dark:text-rose-300">
                  {formatRupiah(arrearsSummary.totalTunggakan)}
                </span>
              </div>
            ) : (
              <div className="rounded-xl px-3.5 py-2 flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/25">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  Semua SD Lunas
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Filter Status Pembayaran / Tunggakan */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 no-print">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl">
            <button
              type="button"
              onClick={() => setPaymentFilter('semua')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                paymentFilter === 'semua'
                  ? 'glass-tab-active text-black dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              Semua ({state.penerimaanSd.length})
            </button>
            <button
              type="button"
              onClick={() => setPaymentFilter('tunggakan')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                paymentFilter === 'tunggakan'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-rose-700 dark:text-rose-300 hover:bg-rose-500/10'
              }`}
            >
              <span>Belum Lunas / Tunggakan</span>
              <span
                className={`px-1.5 py-0.2 rounded-md font-mono text-[10px] ${
                  paymentFilter === 'tunggakan'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {arrearsSummary.arrearsRowCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentFilter('lunas')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                paymentFilter === 'lunas'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10'
              }`}
            >
              <span>Lunas</span>
              <span
                className={`px-1.5 py-0.2 rounded-md font-mono text-[10px] ${
                  paymentFilter === 'lunas'
                    ? 'bg-white/20 text-white'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {arrearsSummary.paidRowCount}
              </span>
            </button>
          </div>

          <span className="text-[11px] text-slate-600 dark:text-slate-400">
            Sel merah = belum bayar · Sel kuning = kurang bayar (
            {arrearsSummary.checkMonthKeys.length > 0
              ? `acuan ${arrearsSummary.checkMonthKeys.map((k) => MONTH_LABELS[k]).join('–')}`
              : 'belum ada tagihan aktif'}
            )
          </span>
        </div>

        <datalist id="sd-master-school-options">
          {unifiedSchools.map((opt) => (
            <option key={opt.namaSekolah} value={opt.namaSekolah}>
              {opt.npsn ? `NPSN ${opt.npsn} · ` : ''}
              Rp{formatRibuan(opt.nominal)}/bln
            </option>
          ))}
        </datalist>

        {addingRow && (
          <form
            onSubmit={handleAddRow}
            className="glass-inset rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Nama Sekolah (Terhubung Data Induk)
              </label>
              <input
                type="text"
                list="sd-master-school-options"
                required
                value={newNamaSekolah}
                onChange={(e) => handleNewSchoolNameChange(e.target.value)}
                placeholder="Pilih atau ketik nama sekolah..."
                className="w-full min-h-[34px] px-2.5 py-1 text-xs glass-input rounded-lg text-black dark:text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Besaran (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={newTarif}
                onChange={(e) => {
                  const num = Number(e.target.value.replace(/[^\d]/g, '')) || 0;
                  setNewTarif(num > 0 ? formatRibuan(num) : '');
                }}
                placeholder="0"
                className="w-full min-h-[34px] px-2.5 py-1 text-xs font-mono glass-input rounded-lg text-black dark:text-white text-right"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Keterangan
              </label>
              <input
                type="text"
                value={newKeterangan}
                onChange={(e) => setNewKeterangan(e.target.value)}
                placeholder="Opsional"
                className="w-full min-h-[34px] px-2.5 py-1 text-xs glass-input rounded-lg text-black dark:text-white"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAddingRow(false)}
                className="min-h-[34px] px-2.5 py-1 glass-btn-secondary rounded-lg text-xs"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="submit"
                className="min-h-[34px] px-3 py-1 glass-btn-primary text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Simpan
              </button>
            </div>
          </form>
        )}
      </div>

      <TopScrollArea className="max-h-[65vh] overflow-y-auto" hasVerticalScroll>
        <table className="w-full text-left border-collapse text-[11px]">
          <thead className="sticky top-0 z-30 bg-[#EDF3E6] dark:bg-[#14251D]">
            <tr className="border-b border-[#C3D4BD]/80 dark:border-white/15 text-[10px] uppercase tracking-wider text-slate-700 dark:text-emerald-100/80 bg-[#EDF3E6] dark:bg-[#14251D]">
              <th className="py-2 px-1 font-semibold text-center w-[30px] min-w-[30px] max-w-[30px] sticky top-0 left-0 bg-[#EDF3E6] dark:bg-[#14251D] z-40">
                No
              </th>
              <th className="py-2 px-1.5 font-semibold w-[136px] min-w-[136px] max-w-[136px] sticky top-0 left-[30px] bg-[#EDF3E6] dark:bg-[#14251D] z-40">
                Nama Sekolah
              </th>
              <th className="py-2 px-1.5 font-semibold text-right w-[72px] min-w-[72px] max-w-[72px] sticky top-0 left-[166px] bg-[#EDF3E6] dark:bg-[#14251D] z-40 border-r border-[#C3D4BD]/70 dark:border-emerald-400/20 shadow-[2px_0_6px_-2px_rgba(24,38,30,0.08)]">
                Besaran
              </th>
              {(filterBulan === 'semua' ? MONTH_KEYS : [filterBulan]).map((key) => (
                <th
                  key={key}
                  className="py-2 px-1 font-semibold text-right w-[63px] min-w-[63px] sticky top-0 bg-[#EDF3E6] dark:bg-[#14251D] z-30"
                >
                  {filterBulan === 'semua' ? MONTH_LABELS[key] : MONTH_FULL_LABELS[key]}
                </th>
              ))}
              <th className="py-2 px-1.5 font-semibold text-right w-[82px] min-w-[82px] sticky top-0 bg-[#DCF0E4] dark:bg-[#163326] text-emerald-800 dark:text-emerald-200 z-30">
                {filterBulan === 'semua' ? 'Jumlah' : `Total ${state.tahun}`}
              </th>
              <th className="py-2 px-1.5 font-semibold text-center w-[108px] min-w-[108px] sticky top-0 bg-[#EDF3E6] dark:bg-[#14251D] z-30">
                Status
              </th>
              <th className="py-2 px-1.5 font-semibold w-[76px] min-w-[76px] sticky top-0 bg-[#EDF3E6] dark:bg-[#14251D] z-30">
                Keterangan
              </th>
              <th className="py-2 px-1.5 font-semibold text-right w-[44px] min-w-[44px] sticky top-0 bg-[#EDF3E6] dark:bg-[#14251D] z-30 no-print">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D7E2D0]/70 dark:divide-white/10">
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={
                    (filterBulan === 'semua' ? MONTH_KEYS.length : 1) + 7
                  }
                  className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {paymentFilter === 'tunggakan'
                    ? 'Tidak ada sekolah yang memiliki tunggakan pada periode ini.'
                    : 'Tidak ada data sekolah yang sesuai filter.'}
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => {
                const rowTotal = sumMonthlyAmounts(row.bulan);
                const visibleMonths = filterBulan === 'semua' ? MONTH_KEYS : [filterBulan];
                const isSelected = selectedRowId === row.id;
                const rowArrears = arrearsSummary.byRowId[row.id];
                const stickyBg = isSelected
                  ? 'bg-slate-200 dark:bg-slate-700'
                  : 'bg-[#FAFBF6] dark:bg-[#101F18] group-hover:bg-[#F0F5EA] dark:group-hover:bg-[#162920]';
                const rowCellBg = isSelected
                  ? 'bg-slate-200/85 dark:bg-slate-700/80'
                  : '';
                return (
                  <tr
                    key={row.id}
                    className={`group transition-colors ${
                      isSelected
                        ? 'bg-slate-200/85 dark:bg-slate-700/80'
                        : 'hover:bg-[#F0F5EA]/80 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <td
                      className={`py-1.5 px-1 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 w-[30px] min-w-[30px] max-w-[30px] sticky left-0 z-20 ${stickyBg} ${
                        isSelected ? 'border-l-[3px] border-l-slate-500 dark:border-l-slate-400' : ''
                      }`}
                    >
                      {idx + 1}
                    </td>
                    <td
                      title={`${row.namaSekolah} — Klik untuk menyorot baris`}
                      className={`py-1.5 px-1.5 font-semibold text-[#18261E] dark:text-[#ECF4EF] w-[136px] min-w-[136px] max-w-[136px] sticky left-[30px] z-20 ${stickyBg}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedRowId((prev) => (prev === row.id ? null : row.id))
                        }
                        aria-pressed={isSelected}
                        className="w-full text-left block truncate cursor-pointer focus:outline-none"
                      >
                        {row.namaSekolah}
                      </button>
                    </td>
                    <td
                      title="Gunakan tombol Edit di kolom Aksi untuk mengubah besaran"
                      className={`py-1.5 px-1.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap w-[72px] min-w-[72px] max-w-[72px] sticky left-[166px] z-20 border-r border-[#C3D4BD]/70 dark:border-emerald-400/20 shadow-[2px_0_6px_-2px_rgba(24,38,30,0.08)] ${stickyBg}`}
                    >
                      {row.tarifBulanan > 0 ? formatRibuan(row.tarifBulanan) : '0'}
                    </td>
                    {visibleMonths.map((mKey) => {
                      const paid = Number(row.bulan[mKey]) || 0;
                      const isDue = dueMonthSet.has(mKey) && row.tarifBulanan > 0;
                      const isUnpaid = isDue && paid === 0;
                      const isUnderpaid = isDue && paid > 0 && paid < row.tarifBulanan;
                      const cellTooltip = isUnpaid
                        ? `Belum bayar ${MONTH_FULL_LABELS[mKey]} (Tagihan ${formatRupiah(row.tarifBulanan)}). Klik Edit di kolom Aksi untuk mencatat.`
                        : isUnderpaid
                          ? `Kurang bayar ${MONTH_FULL_LABELS[mKey]} sebesar ${formatRupiah(row.tarifBulanan - paid)}.`
                          : 'Nominal terkunci. Klik tombol Edit di kolom Aksi untuk mengubah.';

                      return (
                        <td
                          key={mKey}
                          title={cellTooltip}
                          className={`py-1.5 px-1 text-right font-mono tabular-nums whitespace-nowrap w-[63px] min-w-[63px] ${
                            isUnpaid
                              ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 font-semibold'
                              : isUnderpaid
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold'
                                : `${rowCellBg} ${
                                    paid > 0
                                      ? 'text-[#18261E] dark:text-[#ECF4EF] font-medium'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }`
                          }`}
                        >
                          {paid > 0 ? formatRibuan(paid) : '0'}
                        </td>
                      );
                    })}
                    <td
                      className={`py-1.5 px-1.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap w-[82px] min-w-[82px] ${
                        isSelected ? 'bg-slate-200/95 dark:bg-slate-700/90' : 'bg-emerald-500/5'
                      }`}
                    >
                      {formatRibuan(rowTotal)}
                    </td>
                    <td
                      className={`py-1 px-1.5 text-center whitespace-nowrap w-[108px] min-w-[108px] ${rowCellBg}`}
                    >
                      {!rowArrears || rowArrears.status === 'lunas' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Lunas</span>
                        </span>
                      ) : (
                        <div className="inline-flex flex-col items-center leading-tight">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                              rowArrears.status === 'belum'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {rowArrears.status === 'belum' ? 'Belum' : 'Kurang'}{' '}
                            ({rowArrears.unpaidMonths.length + rowArrears.partialMonths.length} bln)
                          </span>
                          <span className="font-mono text-[10px] font-bold text-rose-700 dark:text-rose-300 tabular-nums mt-0.5">
                            -{formatRibuan(rowArrears.tunggakan)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className={`py-1 px-1 w-[76px] min-w-[76px] ${rowCellBg}`}>
                      <input
                        type="text"
                        aria-label={`Keterangan ${row.namaSekolah}`}
                        value={row.keterangan}
                        onChange={(e) => handleUpdateKeterangan(row.id, e.target.value)}
                        placeholder="—"
                        className="w-full px-1.5 py-0.5 text-[11px] glass-input rounded-md text-slate-700 dark:text-slate-200"
                      />
                    </td>
                    <td className={`py-1.5 px-1.5 text-right whitespace-nowrap w-[44px] min-w-[44px] no-print ${rowCellBg}`}>
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(row)}
                        aria-label={`Edit ${row.namaSekolah}`}
                        title={`Edit ${row.namaSekolah}`}
                        className="p-0.5 text-slate-500 hover:text-[#2D6A4F] dark:text-slate-300 dark:hover:text-emerald-400"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row)}
                        aria-label={`Hapus ${row.namaSekolah}`}
                        title={`Hapus ${row.namaSekolah}`}
                        className="p-0.5 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 ml-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot className="sticky bottom-0 z-30 bg-[#E7F5EC] dark:bg-[#122D21] border-t-2 border-emerald-300/70 dark:border-emerald-500/30 font-bold text-[11px]">
            <tr>
              <td
                colSpan={3}
                className="py-2.5 px-2 text-[#18261E] dark:text-white sticky left-0 bg-[#E7F5EC] dark:bg-[#122D21] z-40 border-r border-[#C3D4BD]/70 dark:border-emerald-400/20 shadow-[2px_0_6px_-2px_rgba(24,38,30,0.08)]"
              >
                {filterBulan === 'semua'
                  ? `TOTAL PENERIMAAN (${state.tahun})`
                  : `TOTAL ${MONTH_FULL_LABELS[filterBulan].toUpperCase()} (${state.tahun})`}
              </td>
              {(filterBulan === 'semua' ? MONTH_KEYS : [filterBulan]).map((key) => (
                <td
                  key={key}
                  className="py-2.5 px-1 text-right font-mono tabular-nums text-emerald-800 dark:text-emerald-200 whitespace-nowrap bg-[#E7F5EC] dark:bg-[#122D21]"
                >
                  {formatRibuan(totals.perMonth[key])}
                </td>
              ))}
              <td className="py-2.5 px-1.5 text-right font-mono tabular-nums text-emerald-800 dark:text-emerald-200 bg-[#D7EEDF] dark:bg-[#15392A] whitespace-nowrap">
                {formatRibuan(totals.grandTotal)}
              </td>
              <td className="py-2.5 px-1.5 text-center font-mono tabular-nums text-rose-700 dark:text-rose-300 whitespace-nowrap bg-[#E7F5EC] dark:bg-[#122D21]">
                {arrearsSummary.totalTunggakan > 0
                  ? `-${formatRibuan(arrearsSummary.totalTunggakan)}`
                  : 'Lunas'}
              </td>
              <td colSpan={2} className="py-2.5 px-1.5 text-[10px] font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap bg-[#E7F5EC] dark:bg-[#122D21]">
                =SUM(Penerimaan)
              </td>
            </tr>
          </tfoot>
        </table>
      </TopScrollArea>

      {editingRowId &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-sd-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingRowId(null);
            }}
          >
            <div className="w-full max-w-2xl glass-panel rounded-2xl shadow-2xl border border-white/60 dark:border-white/15 overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h4
                    id="edit-sd-modal-title"
                    className="font-display font-bold text-base text-black dark:text-white"
                  >
                    Edit Data Rekap Penerimaan SD
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Perbarui nama sekolah, besaran bulanan, rincian per bulan, atau keterangan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRowId(null)}
                  aria-label="Tutup modal edit"
                  className="p-1.5 rounded-lg glass-btn-secondary text-slate-600 dark:text-slate-300"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSaveEditModal} className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Nama Sekolah
                    </label>
                    <input
                      type="text"
                      list="sd-master-school-options"
                      required
                      value={editNamaSekolah}
                      onChange={(e) => setEditNamaSekolah(e.target.value)}
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Besaran (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={editTarif}
                      onChange={(e) => {
                        const num = Number(e.target.value.replace(/[^\d]/g, '')) || 0;
                        setEditTarif(num > 0 ? formatRibuan(num) : '');
                      }}
                      placeholder="0"
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs font-mono glass-input rounded-lg text-black dark:text-white text-right"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Nominal Pembayaran per Bulan (Total:{' '}
                      <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                        {formatRupiah(editRowTotal)}
                      </span>
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const tarifVal = Number(editTarif.replace(/[^\d]/g, '')) || 0;
                        if (tarifVal <= 0) return;
                        setEditBulan((prev) => {
                          const next = { ...prev };
                          for (const k of MONTH_KEYS) {
                            if (!next[k]) next[k] = tarifVal;
                          }
                          return next;
                        });
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg glass-btn-secondary text-emerald-700 dark:text-emerald-300"
                    >
                      Isi Bulan Kosong sesuai Besaran
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {MONTH_KEYS.map((mKey) => (
                      <div key={mKey} className="glass-inset rounded-lg p-2">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          {MONTH_LABELS[mKey]}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={editBulan[mKey] > 0 ? formatRibuan(editBulan[mKey]) : ''}
                          placeholder="0"
                          onChange={(e) => {
                            const val = Number(e.target.value.replace(/[^\d]/g, '')) || 0;
                            setEditBulan((prev) => ({ ...prev, [mKey]: val }));
                          }}
                          className="w-full min-h-[32px] px-2 py-1 text-right font-mono tabular-nums text-xs glass-input rounded-md text-black dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    value={editKeterangan}
                    onChange={(e) => setEditKeterangan(e.target.value)}
                    placeholder="Opsional"
                    className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-white/50 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setEditingRowId(null)}
                    className="px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
