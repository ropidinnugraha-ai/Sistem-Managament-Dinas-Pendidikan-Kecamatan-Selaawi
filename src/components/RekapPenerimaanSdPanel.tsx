import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  History,
  Pencil,
  Plus,
  Search,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import type { ActivityModule } from '../types/finance';
import { formatRibuan, formatRupiah } from '../utils/formatters';
import {
  applySdPaymentTransaction,
  AVAILABLE_REKAP_YEARS,
  buildSdMonthlyTransactionIndex,
  computeMonthlyColumnTotals,
  computeRekapArrearsSummary,
  createEmptyMonthlyAmounts,
  deletePemasukanTransaction,
  deletePemasukanTransactionsBatch,
  exportRekapKoranWorkbook,
  findDuplicatePemasukanGroups,
  getPemasukanSignature,
  MONTH_FULL_LABELS,
  MONTH_KEYS,
  MONTH_LABELS,
  parseItemDateMeta,
  sortPenerimaanSdRows,
  sumMonthlyAmounts,
  type MonthlyAmounts,
  type MonthKey,
  type RekapKoranState,
  type RekapPemasukanItem,
  type RekapPenerimaanSdRow,
  type SdMonthTransactionDetail,
} from '../utils/rekapKoranStorage';
import {
  canonicalizeSchoolName,
  normalizeSchoolKey,
  type UnifiedSchoolOption,
} from '../utils/schoolMasterSync';
import { DuplicateTransactionsModal } from './DuplicateTransactionsModal';
import { TopScrollArea } from './TopScrollArea';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

interface RekapPenerimaanSdPanelProps {
  state: RekapKoranState;
  assignedSchool?: string | null;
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
  onLogActivity?: (
    module: ActivityModule,
    action: string,
    detail: string,
    meta?: { dataType?: string; inputDate?: string }
  ) => void;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

export function RekapPenerimaanSdPanel({
  state,
  assignedSchool = null,
  unifiedSchools = [],
  onChangeState,
  onChangeYear,
  onSyncSchoolMaster,
  onBackToRekap,
  onNotify,
  onLogActivity,
}: RekapPenerimaanSdPanelProps) {
  const [search, setSearch] = useState('');
  const [filterBulan, setFilterBulan] = useState<'semua' | MonthKey>('semua');
  const [paymentFilter, setPaymentFilter] = useState<'semua' | 'tunggakan' | 'lunas'>('semua');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [addingRow, setAddingRow] = useState(false);
  const [newNamaSekolah, setNewNamaSekolah] = useState(() => assignedSchool ?? '');
  const [newTarif, setNewTarif] = useState('185.000');
  const [newKeterangan, setNewKeterangan] = useState('');

  // Modal Edit Baris Sekolah
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editingOldName, setEditingOldName] = useState('');
  const [editNamaSekolah, setEditNamaSekolah] = useState('');
  const [editTarif, setEditTarif] = useState('0');
  const [editKeterangan, setEditKeterangan] = useState('');
  const [editBulan, setEditBulan] = useState<MonthlyAmounts>(createEmptyMonthlyAmounts());

  // Modal Catat Transaksi Penerimaan Sekolah
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payTanggal, setPayTanggal] = useState(getTodayIsoDate());
  const [paySchoolId, setPaySchoolId] = useState('');
  const [paySelectedMonths, setPaySelectedMonths] = useState<MonthKey[]>([]);
  const [payNominal, setPayNominal] = useState('');
  const [payKeterangan, setPayKeterangan] = useState('');

  // Modal Rincian Transaksi per Sel Bulan
  const [detailModal, setDetailModal] = useState<{
    rowId: string;
    monthKey: MonthKey;
  } | null>(null);

  // Modal Deteksi & Hapus Transaksi Double
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);

  const arrearsSummary = useMemo(
    () => computeRekapArrearsSummary(state.penerimaanSd, state.tahun, filterBulan),
    [state.penerimaanSd, state.tahun, filterBulan]
  );

  const dueMonthSet = useMemo(
    () => new Set<MonthKey>(arrearsSummary.checkMonthKeys),
    [arrearsSummary.checkMonthKeys]
  );

  const paymentFilterPill = useSlidingPill<'semua' | 'tunggakan' | 'lunas'>(paymentFilter, [
    state.penerimaanSd.length,
    arrearsSummary.arrearsRowCount,
    arrearsSummary.paidRowCount,
  ]);
  const paymentFilterPillClass =
    paymentFilter === 'tunggakan'
      ? 'bg-rose-600 shadow-sm border border-rose-700'
      : paymentFilter === 'lunas'
        ? 'bg-emerald-600 shadow-sm border border-emerald-700'
        : 'glass-tab-active';

  const sdMonthTxMap = useMemo(
    () => buildSdMonthlyTransactionIndex(state),
    [state]
  );

  const pemasukanDupCount = useMemo(
    () =>
      findDuplicatePemasukanGroups(state.rincianPemasukan).reduce(
        (sum, g) => sum + g.duplicates.length,
        0
      ),
    [state.rincianPemasukan]
  );

  const selectedPaySchool = useMemo(
    () => state.penerimaanSd.find((s) => s.id === paySchoolId) ?? null,
    [state.penerimaanSd, paySchoolId]
  );

  const detailRow = useMemo(
    () =>
      detailModal
        ? state.penerimaanSd.find((s) => s.id === detailModal.rowId) ?? null
        : null,
    [state.penerimaanSd, detailModal]
  );

  const detailTxList = useMemo<SdMonthTransactionDetail[]>(
    () =>
      detailModal
        ? sdMonthTxMap[`${detailModal.rowId}:${detailModal.monthKey}`] ?? []
        : [],
    [sdMonthTxMap, detailModal]
  );

  const detailDupInfo = useMemo(() => {
    const exactDupIds = new Set<string>();
    const sameAmountDupIds = new Set<string>();
    if (detailTxList.length < 2) {
      return { exactDupIds, sameAmountDupIds };
    }

    const bySig = new Map<string, SdMonthTransactionDetail[]>();
    for (const entry of detailTxList) {
      const sig = getPemasukanSignature(entry.item);
      const list = bySig.get(sig);
      if (list) list.push(entry);
      else bySig.set(sig, [entry]);
    }
    for (const list of bySig.values()) {
      if (list.length < 2) continue;
      const sorted = [...list].sort((a, b) => {
        const aSeed = a.item.id.startsWith('in-seed-') ? 0 : 1;
        const bSeed = b.item.id.startsWith('in-seed-') ? 0 : 1;
        return aSeed - bSeed;
      });
      for (let i = 1; i < sorted.length; i++) {
        exactDupIds.add(sorted[i].item.id);
      }
    }

    const byAmount = new Map<number, SdMonthTransactionDetail[]>();
    for (const entry of detailTxList) {
      if (entry.allocatedAmount <= 0 || exactDupIds.has(entry.item.id)) continue;
      const list = byAmount.get(entry.allocatedAmount);
      if (list) list.push(entry);
      else byAmount.set(entry.allocatedAmount, [entry]);
    }
    for (const list of byAmount.values()) {
      if (list.length < 2) continue;
      for (let i = 1; i < list.length; i++) {
        sameAmountDupIds.add(list[i].item.id);
      }
    }

    return { exactDupIds, sameAmountDupIds };
  }, [detailTxList]);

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
    const cleanedName = canonicalizeSchoolName(assignedSchool ?? newNamaSekolah);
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
      penerimaanSd: sortPenerimaanSdRows([...state.penerimaanSd, row]),
    });
    onSyncSchoolMaster?.({
      namaSekolah: cleanedName,
      tarifBulanan: tarif,
    });
    onLogActivity?.(
      'keuangan',
      'Tambah Sekolah Penerimaan SD',
      `${row.namaSekolah} · Tarif ${formatRupiah(tarif)}/bln`,
      { dataType: 'Master Penerimaan SD', inputDate: getTodayIsoDate() }
    );
    setNewNamaSekolah(assignedSchool ?? '');
    setNewTarif('185.000');
    setNewKeterangan('');
    setAddingRow(false);
    onNotify(`Sekolah "${row.namaSekolah}" ditambahkan & disinkronkan ke data induk.`);
  };

  const handleOpenEditModal = (row: RekapPenerimaanSdRow) => {
    setEditingRowId(row.id);
    setEditingOldName(row.namaSekolah);
    setEditNamaSekolah(assignedSchool ?? row.namaSekolah);
    setEditTarif(row.tarifBulanan > 0 ? formatRibuan(row.tarifBulanan) : '');
    setEditKeterangan(row.keterangan);
    setEditBulan({ ...row.bulan });
  };

  const handleSaveEditModal = (e: FormEvent) => {
    e.preventDefault();
    if (!editingRowId) return;
    const cleanedName = canonicalizeSchoolName(assignedSchool ?? editNamaSekolah);
    if (!cleanedName) {
      onNotify('Nama sekolah tidak boleh kosong.', 'error');
      return;
    }
    const tarif = Number(editTarif.replace(/[^\d]/g, '')) || 0;
    onChangeState({
      ...state,
      penerimaanSd: sortPenerimaanSdRows(
        state.penerimaanSd.map((row) =>
          row.id === editingRowId
            ? {
                ...row,
                namaSekolah: cleanedName,
                tarifBulanan: tarif,
                bulan: { ...editBulan },
                keterangan: editKeterangan.trim(),
              }
            : row
        )
      ),
    });
    onSyncSchoolMaster?.({
      oldName: editingOldName,
      namaSekolah: cleanedName,
      tarifBulanan: tarif,
    });
    onLogActivity?.(
      'keuangan',
      'Perbarui Rekap Penerimaan SD',
      `${cleanedName} · Tarif ${formatRupiah(tarif)}/bln`,
      { dataType: 'Rekap Penerimaan SD', inputDate: getTodayIsoDate() }
    );
    onNotify(`Data "${cleanedName}" diperbarui.`);
    setEditingRowId(null);
  };

  const handleDeleteRow = (row: RekapPenerimaanSdRow) => {
    onChangeState({
      ...state,
      penerimaanSd: state.penerimaanSd.filter((r) => r.id !== row.id),
    });
    onLogActivity?.(
      'keuangan',
      'Hapus Sekolah Penerimaan SD',
      row.namaSekolah,
      { dataType: 'Master Penerimaan SD', inputDate: getTodayIsoDate() }
    );
    if (editingRowId === row.id) setEditingRowId(null);
    if (detailModal?.rowId === row.id) setDetailModal(null);
    onNotify(`Baris "${row.namaSekolah}" dihapus.`);
  };

  const handleOpenPayModal = (preSchoolId?: string, preMonth?: MonthKey) => {
    const targetId = preSchoolId ?? selectedRowId ?? state.penerimaanSd[0]?.id ?? '';
    const targetSchool = state.penerimaanSd.find((s) => s.id === targetId) ?? null;
    const months = preMonth ? [preMonth] : [];
    setPayTanggal(getTodayIsoDate());
    setPaySchoolId(targetId);
    setPaySelectedMonths(months);
    setPayNominal(
      targetSchool && months.length > 0 && targetSchool.tarifBulanan > 0
        ? formatRibuan(targetSchool.tarifBulanan * months.length)
        : ''
    );
    setPayKeterangan('');
    setPayModalOpen(true);
  };

  const handleSelectPaySchool = (nextId: string) => {
    setPaySchoolId(nextId);
    const found = state.penerimaanSd.find((s) => s.id === nextId);
    if (!found) {
      setPayNominal('');
      return;
    }
    if (paySelectedMonths.length > 0 && found.tarifBulanan > 0) {
      setPayNominal(formatRibuan(found.tarifBulanan * paySelectedMonths.length));
    }
  };

  const handleTogglePayMonth = (mKey: MonthKey) => {
    const next = paySelectedMonths.includes(mKey)
      ? paySelectedMonths.filter((k) => k !== mKey)
      : sortMonthKeys([...paySelectedMonths, mKey]);
    setPaySelectedMonths(next);
    if (selectedPaySchool && selectedPaySchool.tarifBulanan > 0) {
      setPayNominal(
        next.length > 0 ? formatRibuan(selectedPaySchool.tarifBulanan * next.length) : ''
      );
    }
  };

  const handleSubmitPayModal = (e: FormEvent) => {
    e.preventDefault();
    if (!payTanggal.trim()) {
      onNotify('Pilih tanggal transaksi terlebih dahulu.', 'error');
      return;
    }
    if (!selectedPaySchool) {
      onNotify('Pilih nama sekolah terlebih dahulu.', 'error');
      return;
    }
    if (paySelectedMonths.length === 0) {
      onNotify('Pilih minimal 1 bulan penerimaan.', 'error');
      return;
    }
    const val = Number(payNominal.replace(/[^\d]/g, '')) || 0;
    if (val <= 0) {
      onNotify('Nominal penerimaan harus lebih dari nol.', 'error');
      return;
    }

    const nextState = applySdPaymentTransaction(state, {
      tanggalInput: payTanggal.trim(),
      schoolId: selectedPaySchool.id,
      selectedMonths: paySelectedMonths,
      manualCategory: '',
      amount: val,
      keterangan: payKeterangan,
    });
    onChangeState(nextState);
    const monthNames = paySelectedMonths.map((k) => MONTH_LABELS[k]).join(', ');
    onLogActivity?.(
      'keuangan',
      'Catat Penerimaan SD',
      `${selectedPaySchool.namaSekolah} (${monthNames}) · ${formatRupiah(val)}${payKeterangan.trim() ? ` · ${payKeterangan.trim()}` : ''}`,
      { dataType: 'Penerimaan SD', inputDate: payTanggal.trim() }
    );
    onNotify(
      `Penerimaan ${selectedPaySchool.namaSekolah} (${monthNames}) Rp${formatRibuan(val)} dicatat & diakumulasikan.`
    );
    setPayModalOpen(false);
  };

  const handleDeletePemasukanItem = (item: RekapPemasukanItem) => {
    onChangeState(deletePemasukanTransaction(state, item.id));
    onLogActivity?.(
      'keuangan',
      'Hapus Transaksi Penerimaan SD',
      `${item.category} · ${formatRupiah(item.pemasukan)}`,
      {
        dataType: 'Penerimaan SD',
        inputDate: parseItemDateMeta(item.tanggal).iso || undefined,
      }
    );
    onNotify(
      item.id.startsWith('in-seed-')
        ? 'Catatan riwayat transaksi dihapus.'
        : 'Transaksi penerimaan dihapus & nominal bulan pada tabel disesuaikan.'
    );
  };

  const handleDeleteDetailExactDuplicates = () => {
    const ids = Array.from(detailDupInfo.exactDupIds);
    if (ids.length === 0) return;
    onChangeState(deletePemasukanTransactionsBatch(state, ids));
    onLogActivity?.(
      'keuangan',
      'Hapus Transaksi Double Penerimaan SD',
      `${detailRow?.namaSekolah ?? 'SD'} (${detailModal ? MONTH_FULL_LABELS[detailModal.monthKey] : ''}) · ${ids.length} transaksi double dihapus`,
      { dataType: 'Penerimaan SD', inputDate: getTodayIsoDate() }
    );
    onNotify(`${ids.length} transaksi double berhasil dihapus & total bulan disesuaikan.`);
  };

  const handleDeleteAllExactDuplicates = (pemasukanIds: string[]) => {
    if (pemasukanIds.length === 0) return;
    onChangeState(deletePemasukanTransactionsBatch(state, pemasukanIds));
    onLogActivity?.(
      'keuangan',
      'Bersihkan Transaksi Double Penerimaan SD',
      `${pemasukanIds.length} transaksi double dihapus otomatis`,
      { dataType: 'Penerimaan SD', inputDate: getTodayIsoDate() }
    );
    onNotify(`${pemasukanIds.length} transaksi pemasukan double berhasil dihapus.`);
  };

  return (
    <section className="glass-panel rounded-2xl overflow-hidden">
      <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-[#4B6073] space-y-3 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
                REKAP PENERIMAAN SD ({state.tahun})
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-[#0A7B8A]/12 text-[#075A66] dark:text-[#4BE3F2] border border-[#0A7B8A]/25">
                <Sigma className="w-3 h-3" aria-hidden="true" />
                Terhubung ke Total Penerimaan
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Klik nominal bulan pada tabel untuk melihat tanggal transaksi, nominal &amp; keterangan, atau catat penerimaan baru.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => setDuplicateModalOpen(true)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                pemasukanDupCount > 0
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/35 hover:bg-amber-500/25'
                  : 'glass-btn-secondary text-black dark:text-white'
              }`}
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {pemasukanDupCount > 0
                  ? `Hapus Double (${pemasukanDupCount})`
                  : 'Cek Double'}
              </span>
            </button>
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
              className="min-h-[36px] px-3 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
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
              <CalendarDays className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter Rekap Tahunan SD"
                value={state.tahun}
                onChange={(e) => onChangeYear(Number(e.target.value))}
                className="min-h-[28px] px-1.5 py-0.5 text-xs font-semibold bg-transparent text-black dark:text-white focus:outline-none cursor-pointer"
              >
                {AVAILABLE_REKAP_YEARS.map((yr) => (
                  <option key={yr} value={yr} className="bg-white dark:bg-[#1A232D] text-black dark:text-white">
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
                <option value="semua" className="bg-white dark:bg-[#1A232D] text-black dark:text-white">
                  Semua Bulan (Rekap Tahunan)
                </option>
                {MONTH_KEYS.map((mKey) => (
                  <option key={mKey} value={mKey} className="bg-white dark:bg-[#1A232D] text-black dark:text-white">
                    Bulan {MONTH_FULL_LABELS[mKey]}
                  </option>
                ))}
              </select>
            </div>

            {filterBulan !== 'semua' && (
              <button
                type="button"
                onClick={() => setFilterBulan('semua')}
                className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-[#075A66] dark:text-[#4BE3F2]"
              >
                Tampilkan 12 Bulan
              </button>
            )}

            {(!assignedSchool || state.penerimaanSd.length === 0) && (
              <button
                type="button"
                onClick={() => {
                  if (assignedSchool) setNewNamaSekolah(assignedSchool);
                  setAddingRow((v) => !v);
                }}
                className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[#0A7B8A] dark:text-[#4BE3F2]" aria-hidden="true" />
                <span>Tambah Sekolah</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenPayModal()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold glass-btn-primary inline-flex items-center gap-1.5 shadow-sm"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Penerimaan</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div className="glass-inset rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-wrap items-center gap-1.5 sm:gap-2.5">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-600 dark:text-slate-300">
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
          <div
            ref={paymentFilterPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl"
          >
            <SlidingPillBackdrop
              pillStyle={paymentFilterPill.pillStyle}
              roundedClass="rounded-lg"
              pillClassName={paymentFilterPillClass}
            />
            <button
              ref={paymentFilterPill.setItemRef('semua')}
              type="button"
              onClick={() => setPaymentFilter('semua')}
              className={`relative z-10 px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] ${
                paymentFilter === 'semua'
                  ? `${paymentFilterPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                  : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
              }`}
            >
              Semua ({state.penerimaanSd.length})
            </button>
            <button
              ref={paymentFilterPill.setItemRef('tunggakan')}
              type="button"
              onClick={() => setPaymentFilter('tunggakan')}
              className={`relative z-10 px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 ${
                paymentFilter === 'tunggakan'
                  ? `${paymentFilterPill.pillStyle.visible ? '' : 'bg-rose-600 shadow-sm'} text-white`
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
              ref={paymentFilterPill.setItemRef('lunas')}
              type="button"
              onClick={() => setPaymentFilter('lunas')}
              className={`relative z-10 px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] inline-flex items-center gap-1.5 ${
                paymentFilter === 'lunas'
                  ? `${paymentFilterPill.pillStyle.visible ? '' : 'bg-emerald-600 shadow-sm'} text-white`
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
                readOnly={Boolean(assignedSchool)}
                value={assignedSchool ?? newNamaSekolah}
                onChange={(e) => handleNewSchoolNameChange(e.target.value)}
                placeholder="Pilih atau ketik nama sekolah..."
                className="w-full min-h-[34px] px-2.5 py-1 text-xs glass-input rounded-lg text-black dark:text-white read-only:opacity-80"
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
                className="min-h-[34px] px-3 py-1 glass-btn-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Simpan
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="md:hidden px-3 py-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-white/5 border-b border-slate-200/70 dark:border-[#4B6073]">
        Geser tabel ke samping untuk melihat semua bulan &amp; status →
      </div>
      <TopScrollArea className="max-h-[65vh] overflow-y-auto" hasVerticalScroll>
        <table className="w-full text-left border-collapse text-[10px] sm:text-[11px]">
          <thead className="sticky top-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md">
            <tr className="border-b border-[#B6BDC4] dark:border-[#566E83] text-[9.5px] sm:text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <th className="py-2 px-1 font-semibold text-center w-[30px] min-w-[30px] max-w-[30px] sticky top-0 md:left-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40">
                No
              </th>
              <th className="py-2 px-1.5 font-semibold w-[136px] min-w-[136px] max-w-[136px] sticky top-0 left-0 md:left-[30px] bg-[#F4F6F8]/95 dark:bg-[#1A232D]/95 md:bg-[#F4F6F8]/88 md:dark:bg-[#1A232D]/88 backdrop-blur-md z-40 border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none">
                Nama Sekolah
              </th>
              <th className="py-2 px-1.5 font-semibold text-right w-[72px] min-w-[72px] max-w-[72px] sticky top-0 md:left-[166px] bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 md:z-40 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]">
                Besaran
              </th>
              {(filterBulan === 'semua' ? MONTH_KEYS : [filterBulan]).map((key) => (
                <th
                  key={key}
                  className="py-2 px-1 font-semibold text-right w-[63px] min-w-[63px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30"
                >
                  {filterBulan === 'semua' ? MONTH_LABELS[key] : MONTH_FULL_LABELS[key]}
                </th>
              ))}
              <th className="py-2 px-1.5 font-semibold text-right w-[82px] min-w-[82px] sticky top-0 bg-emerald-50/90 dark:bg-[#132821]/88 backdrop-blur-md text-emerald-800 dark:text-emerald-300 z-30">
                {filterBulan === 'semua' ? 'Jumlah' : `Total ${state.tahun}`}
              </th>
              <th className="py-2 px-1.5 font-semibold text-center w-[108px] min-w-[108px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                Status
              </th>
              <th className="py-2 px-1.5 font-semibold w-[76px] min-w-[76px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30">
                Keterangan
              </th>
              <th className="py-2 px-1.5 font-semibold text-right w-[44px] min-w-[44px] sticky top-0 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md z-30 no-print">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-[#566E83]">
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
                  ? 'bg-slate-200/90 dark:bg-[#425566]/90 backdrop-blur-sm'
                  : 'bg-[#FFFFFF]/90 dark:bg-[#141A20]/90 backdrop-blur-sm group-hover:bg-[#E3E5E7]/95 dark:group-hover:bg-[#23303D]/95';
                const rowCellBg = isSelected
                  ? 'bg-slate-200/85 dark:bg-[#425566]/90'
                  : '';
                return (
                  <tr
                    key={row.id}
                    className={`group transition-colors ${
                      isSelected
                        ? 'bg-slate-200/85 dark:bg-[#425566]/90'
                        : 'hover:bg-[#E3E5E7] dark:hover:bg-[#23303D]'
                    }`}
                  >
                    <td
                      className={`py-1.5 px-1 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 w-[30px] min-w-[30px] max-w-[30px] md:sticky md:left-0 md:z-20 ${stickyBg} ${
                        isSelected ? 'border-l-[3px] border-l-[#0A7B8A]' : ''
                      }`}
                    >
                      {idx + 1}
                    </td>
                    <td
                      title={`${row.namaSekolah} — Klik untuk menyorot baris`}
                      className={`py-1.5 px-1.5 font-semibold text-[#101418] dark:text-[#F4F6F8] w-[136px] min-w-[136px] max-w-[136px] sticky left-0 z-20 md:left-[30px] border-r border-[#B6BDC4] dark:border-[#566E83] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] md:border-r-0 md:shadow-none ${stickyBg}`}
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
                      className={`py-1.5 px-1.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap w-[72px] min-w-[72px] max-w-[72px] md:sticky md:left-[166px] md:z-20 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)] ${stickyBg}`}
                    >
                      {row.tarifBulanan > 0 ? formatRibuan(row.tarifBulanan) : '0'}
                    </td>
                    {visibleMonths.map((mKey) => {
                      const paid = Number(row.bulan[mKey]) || 0;
                      const isDue = dueMonthSet.has(mKey) && row.tarifBulanan > 0;
                      const isUnpaid = isDue && paid === 0;
                      const isUnderpaid = isDue && paid > 0 && paid < row.tarifBulanan;
                      const txCount = (sdMonthTxMap[`${row.id}:${mKey}`] ?? []).length;
                      const cellTooltip = isUnpaid
                        ? `Belum bayar ${MONTH_FULL_LABELS[mKey]} (Tagihan ${formatRupiah(row.tarifBulanan)}). Klik sel untuk melihat/catat penerimaan.`
                        : isUnderpaid
                          ? `Kurang bayar ${MONTH_FULL_LABELS[mKey]} sebesar ${formatRupiah(row.tarifBulanan - paid)}. Klik sel untuk rincian transaksi.`
                          : txCount > 0
                            ? `Klik untuk melihat ${txCount} rincian transaksi (tanggal, nominal & keterangan) bulan ${MONTH_FULL_LABELS[mKey]}.`
                            : `Klik untuk melihat atau mencatat penerimaan bulan ${MONTH_FULL_LABELS[mKey]}.`;

                      return (
                        <td
                          key={mKey}
                          title={cellTooltip}
                          className={`p-0 text-right font-mono tabular-nums whitespace-nowrap w-[63px] min-w-[63px] ${
                            isUnpaid
                              ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 font-semibold'
                              : isUnderpaid
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold'
                                : `${rowCellBg} ${
                                    paid > 0
                                      ? 'text-[#101418] dark:text-[#F4F6F8] font-medium'
                                      : 'text-slate-400 dark:text-slate-400'
                                  }`
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setDetailModal({ rowId: row.id, monthKey: mKey })}
                            className="w-full h-full px-1 py-1.5 text-right cursor-pointer hover:underline focus:outline-none inline-flex items-center justify-end gap-1"
                          >
                            <span>{paid > 0 ? formatRibuan(paid) : '0'}</span>
                            {txCount > 1 && (
                              <span
                                className="px-1 rounded text-[9px] bg-[#0A7B8A]/15 dark:bg-[#143640] text-[#075A66] dark:text-[#4BE3F2] font-sans font-semibold"
                                aria-label={`${txCount} transaksi`}
                              >
                                {txCount}×
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                    <td
                      className={`py-1.5 px-1.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap w-[82px] min-w-[82px] ${
                        isSelected ? 'bg-slate-200/95 dark:bg-[#3A4B5C]' : 'bg-emerald-500/5 dark:bg-emerald-500/10'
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
                        className="p-0.5 text-slate-500 hover:text-[#0A7B8A] dark:text-slate-300 dark:hover:text-[#4BE3F2]"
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
          <tfoot className="sticky bottom-0 z-30 bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88 backdrop-blur-md border-t-2 border-[#B6BDC4] dark:border-[#566E83] font-bold text-[11px]">
            <tr>
              <td
                colSpan={3}
                className="py-2 sm:py-2.5 px-2 text-[#101418] dark:text-white md:sticky md:left-0 bg-[#F4F6F8]/92 dark:bg-[#1A232D]/92 md:backdrop-blur-md md:z-40 md:border-r md:border-[#B6BDC4] md:dark:border-[#566E83] md:shadow-[2px_0_6px_-2px_rgba(15,23,42,0.12)]"
              >
                {filterBulan === 'semua'
                  ? `TOTAL PENERIMAAN (${state.tahun})`
                  : `TOTAL ${MONTH_FULL_LABELS[filterBulan].toUpperCase()} (${state.tahun})`}
              </td>
              {(filterBulan === 'semua' ? MONTH_KEYS : [filterBulan]).map((key) => (
                <td
                  key={key}
                  className="py-2.5 px-1 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88"
                >
                  {formatRibuan(totals.perMonth[key])}
                </td>
              ))}
              <td className="py-2.5 px-1.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 bg-emerald-50/90 dark:bg-[#132821]/88 whitespace-nowrap">
                {formatRibuan(totals.grandTotal)}
              </td>
              <td className="py-2.5 px-1.5 text-center font-mono tabular-nums text-rose-700 dark:text-rose-300 whitespace-nowrap bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88">
                {arrearsSummary.totalTunggakan > 0
                  ? `-${formatRibuan(arrearsSummary.totalTunggakan)}`
                  : 'Lunas'}
              </td>
              <td colSpan={2} className="py-2.5 px-1.5 text-[10px] font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap bg-[#F4F6F8]/88 dark:bg-[#1A232D]/88">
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
          >
            <div className="w-full max-w-2xl glass-panel rounded-2xl shadow-2xl border border-slate-200 dark:border-[#4B6073] overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-3">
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
                      readOnly={Boolean(assignedSchool)}
                      value={assignedSchool ?? editNamaSekolah}
                      onChange={(e) => setEditNamaSekolah(e.target.value)}
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white read-only:opacity-80"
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
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg glass-btn-secondary text-[#075A66] dark:text-[#4BE3F2]"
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

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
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
                    className="px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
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

      {payModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="catat-terima-sd-title"
          >
            <div className="w-full max-w-xl glass-panel rounded-2xl shadow-2xl border border-slate-200 dark:border-[#4B6073] overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-3">
                <div>
                  <h4
                    id="catat-terima-sd-title"
                    className="font-display font-bold text-base text-black dark:text-white"
                  >
                    Catat Transaksi Penerimaan Sekolah
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Transaksi dicatat sesuai tanggal di Rincian Pemasukan dan diakumulasikan ke total bulan sekolah yang dipilih.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  aria-label="Tutup modal catat penerimaan"
                  className="p-1.5 rounded-lg glass-btn-secondary text-slate-600 dark:text-slate-300"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmitPayModal} className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="pay-sd-tanggal"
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
                        id="pay-sd-tanggal"
                        type="date"
                        required
                        value={payTanggal}
                        onClick={(e) => openDatePicker(e.currentTarget)}
                        onFocus={(e) => openDatePicker(e.currentTarget)}
                        onChange={(e) => setPayTanggal(e.target.value)}
                        className="w-full min-h-[36px] pl-9 pr-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pay-sd-school"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Nama Sekolah
                    </label>
                    <select
                      id="pay-sd-school"
                      required
                      disabled={Boolean(assignedSchool) && state.penerimaanSd.length <= 1}
                      value={paySchoolId}
                      onChange={(e) => handleSelectPaySchool(e.target.value)}
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white bg-white/80 dark:bg-[#1A232D]/90 disabled:opacity-80 disabled:cursor-not-allowed"
                    >
                      <option value="">-- Pilih Nama Sekolah --</option>
                      {state.penerimaanSd.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.namaSekolah} — Tarif {formatRupiah(s.tarifBulanan)}/bln
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedPaySchool && (
                  <div className="space-y-2 rounded-xl bg-white/50 dark:bg-[#10161C]/70 p-3 border border-slate-200 dark:border-[#566E83]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          Pilih Bulan Penerimaan (Bisa lebih dari 1 bulan)
                        </span>
                        <p className="text-[11px] text-[#075A66] dark:text-[#4BE3F2] font-mono mt-0.5">
                          Bulan bertanda titik sudah terisi — transaksi baru akan diakumulasikan.
                        </p>
                      </div>
                      {paySelectedMonths.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPaySelectedMonths([]);
                            setPayNominal('');
                          }}
                          className="px-2 py-1 text-[10px] font-semibold rounded-md glass-btn-secondary text-rose-600 dark:text-rose-300"
                        >
                          Reset Bulan
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                      {MONTH_KEYS.map((mKey) => {
                        const isSelected = paySelectedMonths.includes(mKey);
                        const prevAmount = selectedPaySchool.bulan[mKey] || 0;
                        const alreadyFilled = prevAmount > 0;
                        return (
                          <button
                            key={mKey}
                            type="button"
                            onClick={() => handleTogglePayMonth(mKey)}
                            title={
                              alreadyFilled
                                ? `${MONTH_FULL_LABELS[mKey]} sudah terakumulasi ${formatRupiah(prevAmount)} (transaksi baru akan ditambahkan)`
                                : `Pilih bulan ${MONTH_FULL_LABELS[mKey]}`
                            }
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-all duration-150 active:scale-[0.96] flex items-center justify-center gap-1 ${
                              isSelected
                                ? 'glass-tab-active text-[#111418] dark:text-[#0B0F13]'
                                : alreadyFilled
                                  ? 'bg-[#0A7B8A]/10 dark:bg-[#143640]/80 text-[#075A66] dark:text-[#4BE3F2] border-[#0A7B8A]/30 dark:border-[#4BE3F2]/45 hover:bg-[#0A7B8A]/20 dark:hover:bg-[#1B4855]'
                                  : 'bg-white/70 dark:bg-[#1F2A35] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#566E83] hover:border-[#0A7B8A]/60 dark:hover:border-[#4BE3F2]'
                            }`}
                          >
                            <span>{MONTH_LABELS[mKey]}</span>
                            {alreadyFilled && !isSelected && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#0A7B8A] dark:bg-[#4BE3F2]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="pay-sd-nominal"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Nominal Penerimaan (Rp)
                    </label>
                    <input
                      id="pay-sd-nominal"
                      type="text"
                      inputMode="numeric"
                      required
                      value={payNominal}
                      onChange={(e) => {
                        const num = Number(e.target.value.replace(/[^\d]/g, '')) || 0;
                        setPayNominal(num > 0 ? formatRibuan(num) : '');
                      }}
                      placeholder="0"
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs font-mono font-semibold glass-input rounded-lg text-emerald-700 dark:text-emerald-300 text-right"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="pay-sd-keterangan"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Keterangan (Opsional)
                    </label>
                    <input
                      id="pay-sd-keterangan"
                      type="text"
                      value={payKeterangan}
                      onChange={(e) => setPayKeterangan(e.target.value)}
                      placeholder="Contoh: Cicilan 1 / No. Kwitansi"
                      className="w-full min-h-[36px] px-3 py-1.5 text-xs glass-input rounded-lg text-black dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#4B6073]">
                  <button
                    type="button"
                    onClick={() => setPayModalOpen(false)}
                    className="px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white inline-flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold glass-btn-primary inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Simpan &amp; Akumulasikan
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {detailModal &&
        detailRow &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-tx-sd-title"
          >
            <div className="w-full max-w-lg glass-panel rounded-2xl shadow-2xl border border-slate-200 dark:border-[#4B6073] overflow-hidden max-h-[88vh] flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-[#4B6073] flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-xl bg-[#0A7B8A]/15 text-[#0A7B8A] dark:text-[#4BE3F2] shrink-0">
                    <History className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h4
                      id="detail-tx-sd-title"
                      className="font-display font-bold text-base text-black dark:text-white"
                    >
                      Rincian Transaksi — {detailRow.namaSekolah}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Bulan {MONTH_FULL_LABELS[detailModal.monthKey]} {state.tahun} · Total Akumulasi:{' '}
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        {formatRupiah(detailRow.bulan[detailModal.monthKey] || 0)}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  aria-label="Tutup modal rincian transaksi"
                  className="p-1.5 rounded-lg glass-btn-secondary text-slate-600 dark:text-slate-300"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 space-y-3 overflow-y-auto">
                {detailDupInfo.exactDupIds.size > 0 && (
                  <div className="rounded-xl px-3.5 py-2.5 bg-rose-500/10 border border-rose-500/25 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                        Terdeteksi {detailDupInfo.exactDupIds.size} transaksi double pada bulan ini.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDeleteDetailExactDuplicates}
                      className="px-3 py-1.5 rounded-lg text-[11px] font-semibold glass-btn-danger transition-colors inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Hapus Double ({detailDupInfo.exactDupIds.size})</span>
                    </button>
                  </div>
                )}

                {detailDupInfo.exactDupIds.size === 0 && detailTxList.length > 1 && (
                  <div className="rounded-xl px-3.5 py-2 bg-amber-500/10 border border-amber-500/25 flex items-center gap-2">
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-[11px] text-amber-800 dark:text-amber-200">
                      Terdapat {detailTxList.length} transaksi di bulan ini. Klik ikon tempat sampah pada transaksi yang double untuk menghapusnya.
                    </p>
                  </div>
                )}

                {detailTxList.length === 0 ? (
                  <div className="glass-inset rounded-xl p-4 text-center space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {(detailRow.bulan[detailModal.monthKey] || 0) > 0
                        ? `Nominal ${formatRupiah(detailRow.bulan[detailModal.monthKey] || 0)} tercatat langsung pada tabel rekap (belum ada riwayat tanggal terpisah).`
                        : 'Belum ada transaksi tercatat pada bulan ini.'}
                    </p>
                    {detailRow.keterangan.trim() && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Keterangan baris: {detailRow.keterangan}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Gunakan tombol di bawah untuk mencatat penerimaan baru beserta tanggal dan keterangannya.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {detailTxList.map((entry, idx) => {
                      const isExactDup = detailDupInfo.exactDupIds.has(entry.item.id);
                      const isSameAmountDup = detailDupInfo.sameAmountDupIds.has(entry.item.id);
                      return (
                        <div
                          key={entry.item.id}
                          className={`glass-inset rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-3 ${
                            isExactDup
                              ? 'border border-rose-500/35 bg-rose-500/5'
                              : isSameAmountDup
                                ? 'border border-amber-500/35 bg-amber-500/5'
                                : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-500/15 text-slate-700 dark:text-slate-200 font-mono text-[10px] font-semibold">
                                #{idx + 1}
                              </span>
                              <span className="text-xs font-semibold text-black dark:text-white">
                                {entry.item.tanggal}
                              </span>
                              {isExactDup && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 font-mono text-[10px] font-semibold">
                                  Double
                                </span>
                              )}
                              {!isExactDup && isSameAmountDup && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold">
                                  Ganda
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                              {entry.item.category}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Keterangan: {entry.item.keterangan.trim() || '—'}
                            </p>
                          </div>
                          <div className="flex items-start gap-2.5 shrink-0">
                            <div className="text-right">
                              <p className="font-mono font-bold text-xs text-emerald-700 dark:text-emerald-300 tabular-nums">
                                {formatRupiah(entry.allocatedAmount)}
                              </p>
                              {entry.item.pemasukan !== entry.allocatedAmount && (
                                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                                  Total struk: {formatRupiah(entry.item.pemasukan)}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeletePemasukanItem(entry.item)}
                              title="Hapus transaksi ini"
                              aria-label={`Hapus transaksi ${entry.item.tanggal} ${entry.item.category}`}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#4B6073] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const rowId = detailRow.id;
                    const monthKey = detailModal.monthKey;
                    setDetailModal(null);
                    handleOpenPayModal(rowId, monthKey);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold glass-btn-primary inline-flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Catat Penerimaan di Bulan Ini</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  className="px-3.5 py-2 glass-btn-secondary rounded-xl text-xs font-semibold text-black dark:text-white"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <DuplicateTransactionsModal
        open={duplicateModalOpen}
        mode="pemasukan"
        state={state}
        onClose={() => setDuplicateModalOpen(false)}
        onDeletePemasukan={(id) => {
          const item = state.rincianPemasukan.find((i) => i.id === id);
          if (item) handleDeletePemasukanItem(item);
        }}
        onDeletePengeluaran={() => {}}
        onDeleteAllExactDuplicates={(pemasukanIds) =>
          handleDeleteAllExactDuplicates(pemasukanIds)
        }
      />
    </section>
  );
}
