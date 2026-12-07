import { useCallback, useState } from 'react';
import type {
  CategoryConfig,
  KeuanganTab,
  MediaItem,
  SchoolItem,
  Transaction,
  TransactionType,
  TypeFilter,
} from '../types/finance';
import {
  createSeedRekapKoranState,
  loadRekapKoranState,
  saveRekapKoranState,
  syncBukuKasToRekapState,
  type RekapKoranState,
} from '../utils/rekapKoranStorage';
import { RekapKeseluruhanPanel } from './RekapKeseluruhanPanel';
import { RekapPembayaranKoranPanel } from './RekapPembayaranKoranPanel';
import { RekapPenerimaanSdPanel } from './RekapPenerimaanSdPanel';

interface KeuanganViewProps {
  activeTab: KeuanganTab;
  onTabChange?: (tab: KeuanganTab) => void;
  transactions: Transaction[];
  filteredTransactions: Transaction[];
  categories: CategoryConfig;
  schools: SchoolItem[];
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
  onAddMedia: (nama: string, nominal: number) => boolean;
  onUpdateMedia: (oldName: string, newName: string, newNominal: number) => boolean;
  onDeleteMedia: (nama: string) => void;
}

export function KeuanganView({
  activeTab,
  onTabChange,
  transactions,
  schools,
  mediaList,
  onValidationError,
  onNotify,
}: KeuanganViewProps) {
  const [rekapState, setRekapState] = useState<RekapKoranState>(() => loadRekapKoranState());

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

  const handleSyncBukuKasToRekap = useCallback(() => {
    const { nextState, syncedCount } = syncBukuKasToRekapState(
      rekapState,
      transactions,
      schools,
      mediaList
    );
    setRekapState(nextState);
    saveRekapKoranState(nextState);
    if (syncedCount > 0) {
      notify(`${syncedCount} data transaksi berhasil disinkronkan ke Rekap Koran.`);
    } else {
      notify('Data sekolah & media sudah tersinkron.');
    }
  }, [rekapState, transactions, schools, mediaList, notify]);

  const handleResetRekapToReference = useCallback(() => {
    const seed = createSeedRekapKoranState();
    setRekapState(seed);
    saveRekapKoranState(seed);
    notify('Data Rekap Keseluruhan, SD, dan Koran dikembalikan sesuai referensi CSV.');
  }, [notify]);

  return (
    <div className="space-y-6">
      {/* Header Keuangan */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Pengelolaan Keuangan
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Rekap keseluruhan, rekap penerimaan SD, dan rekap pembayaran koran yang saling terhubung
          </p>
        </div>

        {onTabChange && (
          <div className="inline-flex flex-wrap items-center gap-1 p-1 glass-inset rounded-xl">
            {(
              [
                { id: 'rekap-keseluruhan', label: 'Rekap Keseluruhan' },
                { id: 'rekap-penerimaan-sd', label: 'Rekap Penerimaan SD' },
                { id: 'rekap-pembayaran-koran', label: 'Rekap Pembayaran Koran' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === item.id
                    ? 'glass-tab-active text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-300 hover:text-black dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeTab === 'rekap-keseluruhan' && (
        <RekapKeseluruhanPanel
          state={rekapState}
          onChangeState={handleRekapStateChange}
          onSyncBukuKas={handleSyncBukuKasToRekap}
          onResetToReference={handleResetRekapToReference}
          onOpenSheet={(tab) => onTabChange?.(tab)}
          onNotify={notify}
        />
      )}

      {activeTab === 'rekap-penerimaan-sd' && (
        <RekapPenerimaanSdPanel
          state={rekapState}
          onChangeState={handleRekapStateChange}
          onSyncBukuKas={handleSyncBukuKasToRekap}
          onBackToRekap={() => onTabChange?.('rekap-keseluruhan')}
          onNotify={notify}
        />
      )}

      {activeTab === 'rekap-pembayaran-koran' && (
        <RekapPembayaranKoranPanel
          state={rekapState}
          onChangeState={handleRekapStateChange}
          onSyncBukuKas={handleSyncBukuKasToRekap}
          onBackToRekap={() => onTabChange?.('rekap-keseluruhan')}
          onNotify={notify}
        />
      )}
    </div>
  );
}
