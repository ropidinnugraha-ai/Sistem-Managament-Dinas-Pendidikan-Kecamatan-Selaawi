import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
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
  computeMonthlyColumnTotals,
  createEmptyMonthlyAmounts,
  exportRekapKoranWorkbook,
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  MONTH_LABELS,
  sumMonthlyAmounts,
  type MonthlyAmounts,
  type MonthKey,
  type RekapKoranState,
  type RekapPembayaranKoranRow,
} from '../utils/rekapKoranStorage';
import { TopScrollArea } from './TopScrollArea';

interface RekapPembayaranKoranPanelProps {
  state: RekapKoranState;
  onChangeState: (next: RekapKoranState) => void;
  onChangeYear: (year: number) => void;
  onBackToRekap: () => void;
  onNotify: (message: string, variant?: 'success' | 'error') => void;
}

export function RekapPembayaranKoranPanel({
  state,
  onChangeState,
  onChangeYear,
  onBackToRekap,
  onNotify,
}: RekapPembayaranKoranPanelProps) {
  const [search, setSearch] = useState('');
  const [filterBulan, setFilterBulan] = useState<'semua' | MonthKey>('semua');
  const [addingRow, setAddingRow] = useState(false);
  const [newNamaMedia, setNewNamaMedia] = useState('');
  const [newTarif, setNewTarif] = useState('400000');
  const [newKeterangan, setNewKeterangan] = useState('');

  // Modal Edit Baris Media
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editNamaMedia, setEditNamaMedia] = useState('');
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

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.pembayaranKoran;
    return state.pembayaranKoran.filter((r) =>
      `${r.namaMedia} ${r.keterangan}`.toLowerCase().includes(q)
    );
  }, [state.pembayaranKoran, search]);

  const totals = useMemo(
    () => computeMonthlyColumnTotals(state.pembayaranKoran),
    [state.pembayaranKoran]
  );

  const editRowTotal = useMemo(() => sumMonthlyAmounts(editBulan), [editBulan]);

  const handleUpdateCell = (rowId: string, month: MonthKey, rawVal: string) => {
    const clean = Number(rawVal.replace(/[^\d]/g, '')) || 0;
    onChangeState({
      ...state,
      pembayaranKoran: state.pembayaranKoran.map((row) =>
        row.id === rowId
          ? { ...row, bulan: { ...row.bulan, [month]: clean } }
          : row
      ),
    });
  };

  const handleUpdateField = (
    rowId: string,
    field: 'tarifBulanan' | 'keterangan',
    value: string
  ) => {
    onChangeState({
      ...state,
      pembayaranKoran: state.pembayaranKoran.map((row) => {
        if (row.id !== rowId) return row;
        if (field === 'tarifBulanan') {
          return { ...row, tarifBulanan: Number(value.replace(/[^\d]/g, '')) || 0 };
        }
        return { ...row, keterangan: value };
      }),
    });
  };

  const handleAddRow = (e: FormEvent) => {
    e.preventDefault();
    if (!newNamaMedia.trim()) {
      onNotify('Nama media/koran tidak boleh kosong.', 'error');
      return;
    }
    const tarif = Number(newTarif.replace(/[^\d]/g, '')) || 0;
    const row: RekapPembayaranKoranRow = {
      id: `koran-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      namaMedia: newNamaMedia.trim(),
      tarifBulanan: tarif,
      bulan: createEmptyMonthlyAmounts(),
      keterangan: newKeterangan.trim(),
    };
    onChangeState({
      ...state,
      pembayaranKoran: [...state.pembayaranKoran, row],
    });
    setNewNamaMedia('');
    setNewTarif('400000');
    setNewKeterangan('');
    setAddingRow(false);
    onNotify(`Media "${row.namaMedia}" ditambahkan ke Rekap Pembayaran Koran.`);
  };

  const handleOpenEditModal = (row: RekapPembayaranKoranRow) => {
    setEditingRowId(row.id);
    setEditNamaMedia(row.namaMedia);
    setEditTarif(String(row.tarifBulanan));
    setEditKeterangan(row.keterangan);
    setEditBulan({ ...row.bulan });
  };

  const handleSaveEditModal = (e: FormEvent) => {
    e.preventDefault();
    if (!editingRowId) return;
    if (!editNamaMedia.trim()) {
      onNotify('Nama media/koran tidak boleh kosong.', 'error');
      return;
    }
    const tarif = Number(editTarif.replace(/[^\d]/g, '')) || 0;
    onChangeState({
      ...state,
      pembayaranKoran: state.pembayaranKoran.map((row) =>
        row.id === editingRowId
          ? {
              ...row,
              namaMedia: editNamaMedia.trim(),
              tarifBulanan: tarif,
              bulan: { ...editBulan },
              keterangan: editKeterangan.trim(),
            }
          : row
      ),
    });
    onNotify(`Data "${editNamaMedia.trim()}" diperbarui.`);
    setEditingRowId(null);
  };

  const handleDeleteRow = (row: RekapPembayaranKoranRow) => {
    onChangeState({
      ...state,
      pembayaranKoran: state.pembayaranKoran.filter((r) => r.id !== row.id),
    });
    if (editingRowId === row.id) setEditingRowId(null);
    onNotify(`Baris "${row.namaMedia}" dihapus.`);
  };

  return (
    <section className="glass-panel rounded-2xl overflow-hidden">
      <div className="px-5 sm:px-6 py-4 border-b border-white/50 dark:border-white/10 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
                REKAP PEMBAYARAN KORAN ({state.tahun})
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
                <Sigma className="w-3 h-3" aria-hidden="true" />
                Terhubung ke Total Pembayaran
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Setiap perubahan nominal pembayaran media otomatis memperbarui Total Pembayaran dan Selisih pada sheet Rekap Keseluruhan.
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
                placeholder="Cari nama media/koran..."
                className="min-h-[36px] pl-8 pr-3 py-1.5 text-xs glass-input rounded-xl text-black dark:text-white placeholder:text-slate-400"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 glass-inset rounded-xl px-2.5 py-1">
              <CalendarDays className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter Rekap Tahunan Koran"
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
                aria-label="Filter Rekap Bulanan Koran"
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
                className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                Tampilkan 12 Bulan
              </button>
            )}

            <button
              type="button"
              onClick={() => setAddingRow((v) => !v)}
              className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              <span>Tambah Media / Koran</span>
            </button>
          </div>

          <div className="glass-inset rounded-xl px-4 py-2 flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {filterBulan === 'semua'
                ? `TOTAL PEMBAYARAN (${state.tahun}):`
                : `TOTAL ${MONTH_FULL_LABELS[filterBulan].toUpperCase()} ${state.tahun}:`}
            </span>
            <span className="font-mono font-bold text-sm sm:text-base tabular-nums text-rose-700 dark:text-rose-300">
              {formatRupiah(
                filterBulan === 'semua'
                  ? totals.grandTotal
                  : totals.perMonth[filterBulan]
              )}
            </span>
          </div>
        </div>

        {addingRow && (
          <form
            onSubmit={handleAddRow}
            className="glass-inset rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Nama Media / Koran
              </label>
              <input
                type="text"
                required
                value={newNamaMedia}
                onChange={(e) => setNewNamaMedia(e.target.value)}
                placeholder="Contoh: Radar Garut"
                className="w-full min-h-[34px] px-2.5 py-1 text-xs glass-input rounded-lg text-black dark:text-white"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Tarif / Bulan (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={newTarif}
                onChange={(e) => setNewTarif(e.target.value)}
                className="w-full min-h-[34px] px-2.5 py-1 text-xs font-mono glass-input rounded-lg text-black dark:text-white"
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

      <TopScrollArea>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-white/50 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-white/30 dark:bg-white/[0.03]">
              <th className="py-2.5 px-3 font-semibold w-10">No</th>
              <th className="py-2.5 px-3 font-semibold min-w-[200px] sticky left-0 bg-slate-100/95 dark:bg-slate-900/95 z-10">
                Nama Media / Koran
              </th>
              <th className="py-2.5 px-2.5 font-semibold text-right min-w-[105px]">Tarif/Bln</th>
              {(filterBulan === 'semua' ? MONTH_KEYS : [filterBulan]).map((key) => (
                <th key={key} className="py-2.5 px-2 font-semibold text-right min-w-[104px]">
                  {filterBulan === 'semua' ? MONTH_LABELS[key] : MONTH_FULL_LABELS[key]}
                </th>
              ))}
              <th className="py-2.5 px-3 font-semibold text-right min-w-[125px] bg-rose-500/10 text-rose-800 dark:text-rose-200">
                {filterBulan === 'semua' ? 'Jumlah' : `Total ${state.tahun}`}
              </th>
              <th className="py-2.5 px-3 font-semibold min-w-[160px]">Keterangan</th>
              <th className="py-2.5 px-2.5 font-semibold text-right no-print">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/50 dark:divide-white/10">
            {filteredRows.map((row, idx) => {
              const rowTotal = sumMonthlyAmounts(row.bulan);
              const visibleMonths = filterBulan === 'semua' ? MONTH_KEYS : [filterBulan];
              return (
                <tr
                  key={row.id}
                  className="hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                >
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 font-semibold text-black dark:text-white whitespace-nowrap sticky left-0 bg-white/80 dark:bg-slate-900/85 backdrop-blur-sm z-10">
                    {row.namaMedia}
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      aria-label={`Tarif bulanan ${row.namaMedia}`}
                      value={row.tarifBulanan || ''}
                      onChange={(e) => handleUpdateField(row.id, 'tarifBulanan', e.target.value)}
                      className="w-24 px-2 py-1 text-right font-mono tabular-nums text-xs glass-input rounded-lg text-slate-700 dark:text-slate-200"
                    />
                  </td>
                  {visibleMonths.map((mKey) => (
                    <td key={mKey} className="py-1.5 px-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        aria-label={`${row.namaMedia} ${MONTH_LABELS[mKey]}`}
                        value={row.bulan[mKey] || ''}
                        placeholder="0"
                        onChange={(e) => handleUpdateCell(row.id, mKey, e.target.value)}
                        onDoubleClick={() => {
                          if (!row.bulan[mKey] && row.tarifBulanan > 0) {
                            handleUpdateCell(row.id, mKey, String(row.tarifBulanan));
                          }
                        }}
                        title="Ketik nominal atau klik ganda untuk isi sesuai tarif"
                        className="w-[86px] px-1.5 py-1 text-right font-mono tabular-nums text-xs glass-input rounded-lg text-black dark:text-white placeholder:text-slate-400"
                      />
                    </td>
                  ))}
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-300 bg-rose-500/5 whitespace-nowrap">
                    {formatRupiah(rowTotal)}
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      type="text"
                      aria-label={`Keterangan ${row.namaMedia}`}
                      value={row.keterangan}
                      onChange={(e) => handleUpdateField(row.id, 'keterangan', e.target.value)}
                      placeholder="—"
                      className="w-full min-w-[140px] px-2 py-1 text-xs glass-input rounded-lg text-slate-700 dark:text-slate-200"
                    />
                  </td>
                  <td className="py-2 px-2.5 text-right whitespace-nowrap no-print">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(row)}
                      aria-label={`Edit ${row.namaMedia}`}
                      title={`Edit ${row.namaMedia}`}
                      className="p-1 text-slate-500 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row)}
                      aria-label={`Hapus ${row.namaMedia}`}
                      title={`Hapus ${row.namaMedia}`}
                      className="p-1 text-slate-500 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-rose-50/90 dark:bg-rose-950/60 border-t-2 border-rose-200/80 dark:border-rose-500/30 font-bold">
            <tr>
              <td colSpan={3} className="py-3 px-3 text-black dark:text-white sticky left-0 bg-rose-50/95 dark:bg-rose-950/90 z-10">
                {filterBulan === 'semua'
                  ? `TOTAL PEMBAYARAN (${state.tahun})`
                  : `TOTAL BULAN ${MONTH_FULL_LABELS[filterBulan].toUpperCase()} (${state.tahun})`}
              </td>
              {(filterBulan === 'semua' ? MONTH_KEYS : [filterBulan]).map((key) => (
                <td
                  key={key}
                  className="py-3 px-2 text-right font-mono tabular-nums text-rose-800 dark:text-rose-200 whitespace-nowrap"
                >
                  {formatRupiah(totals.perMonth[key])}
                </td>
              ))}
              <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-800 dark:text-rose-200 bg-rose-500/15 whitespace-nowrap">
                {formatRupiah(totals.grandTotal)}
              </td>
              <td colSpan={2} className="py-3 px-3 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                fx =SUM(Pembayaran)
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
            aria-labelledby="edit-koran-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditingRowId(null);
            }}
          >
            <div className="w-full max-w-2xl glass-panel rounded-2xl shadow-2xl border border-white/60 dark:border-white/15 overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-white/50 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h4
                    id="edit-koran-modal-title"
                    className="font-display font-bold text-base text-black dark:text-white"
                  >
                    Edit Data Rekap Pembayaran Koran
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Perbarui nama media/koran, tarif bulanan, rincian per bulan, atau keterangan.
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
                      Nama Media / Koran
                    </label>
                    <input
                      type="text"
                      required
                      value={editNamaMedia}
                      onChange={(e) => setEditNamaMedia(e.target.value)}
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Tarif / Bulan (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={editTarif}
                      onChange={(e) => setEditTarif(e.target.value)}
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs font-mono glass-input rounded-lg text-black dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Nominal Pembayaran per Bulan (Total:{' '}
                      <span className="font-mono text-rose-700 dark:text-rose-300 font-bold">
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
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg glass-btn-secondary text-rose-700 dark:text-rose-300"
                    >
                      Isi Bulan Kosong sesuai Tarif
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {MONTH_KEYS.map((mKey) => (
                      <div key={mKey} className="glass-inset rounded-lg p-2">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                          {MONTH_LABELS[mKey]}
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          value={editBulan[mKey] || ''}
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
