import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ActivityModule,
  CategoryConfig,
  KeuanganTab,
  MediaItem,
  ProfilSekolahItem,
  SchoolItem,
  Transaction,
  TransactionType,
  TypeFilter,
} from '../types/finance';
import {
  loadRekapKoranState,
  loadRekapKoranStateForYear,
  REKAP_KORAN_UPDATED_EVENT,
  saveRekapKoranState,
  type RekapKoranState,
} from '../utils/rekapKoranStorage';
import { buildUnifiedSchoolOptions } from '../utils/schoolMasterSync';
import { RekapKeseluruhanPanel } from './RekapKeseluruhanPanel';
import { RekapPembayaranKoranPanel } from './RekapPembayaranKoranPanel';
import { RekapPenerimaanSdPanel } from './RekapPenerimaanSdPanel';
import { useDirectionalSlide } from '../hooks/useDirectionalSlide';
import { useSlidingPill } from '../hooks/useSlidingPill';
import { SlidingPillBackdrop } from './SlidingPill';

interface KeuanganViewProps {
  activeTab: KeuanganTab;
  onTabChange?: (tab: KeuanganTab) => void;
  assignedSchool?: string | null;
  transactions: Transaction[];
  filteredTransactions: Transaction[];
  categories: CategoryConfig;
  schools: SchoolItem[];
  profilSekolahList?: ProfilSekolahItem[];
  daftar1SchoolNames: string[];
  mediaList: MediaItem[];
  editingTransaction: Transaction | null;
  descriptionInputRef: React.RefObject<HTMLInputElement | null>;
  filterMonth: string;
  searchQuery: string;
  typeFilter: TypeFilter;
  onFilterMonthChange: (value: string) => void;
  onSearchQueryChange: (value: string) => void;
  onTypeFilterChange: (value: TypeFilter) => void;
  onResetFilters: () => void;
  onSaveTransaction: (payload: Omit<Transaction, 'id'>, editId?: string) => void;
  onCancelEdit: () => void;
  onValidationError: (msg: string) => void;
  onNotify?: (msg: string, variant?: 'success' | 'error') => void;
  onEditSelect: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onDeleteAllTransactions: () => void;
  onExportCsv: (items: Transaction[], periodMonth: string) => void;
  onFocusNewForm: () => void;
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
  onSyncSchoolMaster?: (payload: {
    oldName?: string;
    namaSekolah: string;
    tarifBulanan: number;
  }) => void;
  onAddMedia: (nama: string, nominal: number) => boolean;
  onUpdateMedia: (oldName: string, newName: string, newNominal: number) => boolean;
  onDeleteMedia: (nama: string) => void;
  onLogActivity?: (
    module: ActivityModule,
    action: string,
    detail: string,
    meta?: { dataType?: string; inputDate?: string }
  ) => void;
}

export function KeuanganView({
  activeTab,
  onTabChange,
  assignedSchool = null,
  schools,
  profilSekolahList = [],
  onValidationError,
  onNotify,
  onSyncSchoolMaster,
  onLogActivity,
}: KeuanganViewProps) {
  const [rekapState, setRekapState] = useState<RekapKoranState>(() => loadRekapKoranState());
  const isScoped = Boolean(assignedSchool);
  const effectiveTab: KeuanganTab =
    isScoped && activeTab === 'rekap-pembayaran-koran'
      ? 'rekap-keseluruhan'
      : activeTab;

  useEffect(() => {
    if (isScoped && activeTab === 'rekap-pembayaran-koran') {
      onTabChange?.('rekap-keseluruhan');
    }
  }, [isScoped, activeTab, onTabChange]);

  useEffect(() => {
    const syncExternal = () => setRekapState(loadRekapKoranState());
    window.addEventListener(REKAP_KORAN_UPDATED_EVENT, syncExternal);
    return () => window.removeEventListener(REKAP_KORAN_UPDATED_EVENT, syncExternal);
  }, []);

  const unifiedSchools = useMemo(
    () => buildUnifiedSchoolOptions(profilSekolahList, schools),
    [profilSekolahList, schools]
  );

  const notify = useCallback(
    (msg: string, variant: 'success' | 'error' = 'success') => {
      if (onNotify) {
        onNotify(msg, variant);
      } else if (variant === 'error') {
        onValidationError(msg);
      }
    },
    [onNotify, onValidationError]
  );

  const handleRekapStateChange = useCallback((next: RekapKoranState) => {
    setRekapState(next);
    saveRekapKoranState(next);
  }, []);

  const handleChangeRekapYear = useCallback(
    (year: number) => {
      if (year === rekapState.tahun) return;
      const next = loadRekapKoranStateForYear(year, rekapState, isScoped);
      setRekapState(next);
      saveRekapKoranState(next);
      notify(`Menampilkan data rekap tahun ${year}.`);
    },
    [rekapState, notify, isScoped]
  );

  const tabOptions = isScoped
    ? ([
        { id: 'rekap-keseluruhan', label: 'Rekap Keseluruhan' },
        { id: 'rekap-penerimaan-sd', label: 'Rekap Penerimaan SD' },
      ] as const)
    : ([
        { id: 'rekap-keseluruhan', label: 'Rekap Keseluruhan' },
        { id: 'rekap-penerimaan-sd', label: 'Rekap Penerimaan SD' },
        { id: 'rekap-pembayaran-koran', label: 'Rekap Pembayaran Koran' },
      ] as const);

  const tabSlideClass = useDirectionalSlide(
    effectiveTab,
    ['rekap-keseluruhan', 'rekap-penerimaan-sd', 'rekap-pembayaran-koran'] as const,
    'subtab'
  );
  const keuanganTabPill = useSlidingPill<KeuanganTab>(effectiveTab, [isScoped]);

  return (
    <div className="space-y-6">
      {/* Header Keuangan */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Pengelolaan Keuangan
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {assignedSchool
              ? `Rekap penerimaan dan rincian pemasukan khusus ${assignedSchool}`
              : 'Rekap keseluruhan, rekap penerimaan SD, dan rekap pembayaran koran yang saling terhubung'}
          </p>
        </div>

        {onTabChange && (
          <div
            ref={keuanganTabPill.containerRef}
            className="relative inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl shrink-0"
          >
            <SlidingPillBackdrop
              pillStyle={keuanganTabPill.pillStyle}
              roundedClass="rounded-lg"
            />
            {tabOptions.map((item) => (
              <button
                key={item.id}
                ref={keuanganTabPill.setItemRef(item.id)}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative z-10 px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] whitespace-nowrap ${
                  effectiveTab === item.id
                    ? `${keuanganTabPill.pillStyle.visible ? '' : 'glass-tab-active'} text-[#111418] dark:text-[#0B0F13]`
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div key={effectiveTab} className={tabSlideClass}>
      {effectiveTab === 'rekap-keseluruhan' && (
        <RekapKeseluruhanPanel
          state={rekapState}
          assignedSchool={assignedSchool}
          onChangeState={handleRekapStateChange}
          onOpenSheet={(tab) => onTabChange?.(tab)}
          onNotify={notify}
          onLogActivity={onLogActivity}
        />
      )}

      {effectiveTab === 'rekap-penerimaan-sd' && (
        <RekapPenerimaanSdPanel
          state={rekapState}
          assignedSchool={assignedSchool}
          unifiedSchools={unifiedSchools}
          onChangeState={handleRekapStateChange}
          onChangeYear={handleChangeRekapYear}
          onSyncSchoolMaster={onSyncSchoolMaster}
          onBackToRekap={() => onTabChange?.('rekap-keseluruhan')}
          onNotify={notify}
          onLogActivity={onLogActivity}
        />
      )}

      {!isScoped && effectiveTab === 'rekap-pembayaran-koran' && (
        <RekapPembayaranKoranPanel
          state={rekapState}
          onChangeState={handleRekapStateChange}
          onChangeYear={handleChangeRekapYear}
          onBackToRekap={() => onTabChange?.('rekap-keseluruhan')}
          onNotify={notify}
          onLogActivity={onLogActivity}
        />
      )}
      </div>
    </div>
  );
}
