import { BookOpen, FileText, PieChart, Tags } from 'lucide-react';
import type {
  CategoryConfig,
  KeuanganTab,
  MediaItem,
  SchoolItem,
  Transaction,
  TransactionType,
  TypeFilter,
} from '../types/finance';
import { formatBulanIndo } from '../utils/formatters';
import { AnalyticsView } from './AnalyticsView';
import { KategoriTransaksiPanel } from './KategoriTransaksiPanel';
import { LedgerPanel } from './LedgerPanel';
import { ReportView } from './ReportView';
import { SummaryStrip } from './SummaryStrip';
import { TransactionForm } from './TransactionForm';

interface KeuanganViewProps {
  activeTab: KeuanganTab;
  onTabChange: (tab: KeuanganTab) => void;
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
  filteredTransactions,
  categories,
  schools,
  daftar1SchoolNames,
  mediaList,
  editingTransaction,
  descriptionInputRef,
  filterMonth,
  searchQuery,
  typeFilter,
  onFilterMonthChange,
  onSearchQueryChange,
  onTypeFilterChange,
  onResetFilters,
  onSaveTransaction,
  onCancelEdit,
  onValidationError,
  onEditSelect,
  onDeleteTransaction,
  onDeleteAllTransactions,
  onExportCsv,
  onFocusNewForm,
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
}: KeuanganViewProps) {
  return (
    <div className="space-y-6">
      {/* Header & Submenu Keuangan */}
      <div className="glass-panel rounded-2xl p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div>
          <h2 className="font-display font-bold text-base sm:text-lg text-black dark:text-white">
            Pengelolaan Keuangan
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Buku kas harian, ringkasan grafik 1 tahun, laporan ekspor, serta kategori transaksi
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Submenu Keuangan"
          className="inline-flex items-center p-1 glass-inset rounded-xl self-start lg:self-center overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'buku-kas'}
            onClick={() => onTabChange('buku-kas')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'buku-kas'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Buku Kas</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ringkasan'}
            onClick={() => onTabChange('ringkasan')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'ringkasan'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <PieChart className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ringkasan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'laporan'}
            onClick={() => onTabChange('laporan')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'laporan'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Laporan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'kategori-transaksi'}
            onClick={() => onTabChange('kategori-transaksi')}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'kategori-transaksi'
                ? 'glass-tab-active text-blue-700 dark:text-blue-300 font-semibold'
                : 'text-slate-700 dark:text-slate-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <Tags className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kategori Transaksi</span>
          </button>
        </div>
      </div>

      {activeTab !== 'kategori-transaksi' && (
        <SummaryStrip
          transactions={
            activeTab === 'buku-kas' && filterMonth ? filteredTransactions : transactions
          }
          periodLabel={
            activeTab === 'buku-kas' && filterMonth
              ? formatBulanIndo(filterMonth)
              : 'Semua waktu'
          }
        />
      )}

      {activeTab === 'buku-kas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4">
            <TransactionForm
              categories={categories}
              schools={schools}
              daftar1SchoolNames={daftar1SchoolNames}
              mediaList={mediaList}
              editingTransaction={editingTransaction}
              descriptionInputRef={descriptionInputRef}
              onSave={onSaveTransaction}
              onCancelEdit={onCancelEdit}
              onValidationError={onValidationError}
            />
          </div>

          <div className="lg:col-span-8">
            <LedgerPanel
              allTransactions={transactions}
              filteredTransactions={filteredTransactions}
              filterMonth={filterMonth}
              searchQuery={searchQuery}
              typeFilter={typeFilter}
              editingId={editingTransaction?.id}
              onFilterMonthChange={onFilterMonthChange}
              onSearchQueryChange={onSearchQueryChange}
              onTypeFilterChange={onTypeFilterChange}
              onResetFilters={onResetFilters}
              onEdit={onEditSelect}
              onDelete={onDeleteTransaction}
              onDeleteAll={onDeleteAllTransactions}
              onPrint={() => window.print()}
              onFocusNewForm={onFocusNewForm}
            />
          </div>
        </div>
      )}

      {activeTab === 'ringkasan' && (
        <AnalyticsView
          transactions={transactions}
          schools={schools}
          mediaList={mediaList}
          onStartRecording={onFocusNewForm}
        />
      )}

      {activeTab === 'laporan' && (
        <ReportView
          transactions={transactions}
          onExportCsv={onExportCsv}
          onStartRecording={onFocusNewForm}
        />
      )}

      {activeTab === 'kategori-transaksi' && (
        <KategoriTransaksiPanel
          categories={categories}
          schools={schools}
          daftar1SchoolNames={daftar1SchoolNames}
          mediaList={mediaList}
          onAddCategory={onAddCategory}
          onRenameCategory={onRenameCategory}
          onDeleteCategory={onDeleteCategory}
          onResetCategories={onResetCategories}
          onAddSchool={onAddSchool}
          onUpdateSchool={onUpdateSchool}
          onDeleteSchool={onDeleteSchool}
          onSyncMasterSchools={onSyncMasterSchools}
          onAddMedia={onAddMedia}
          onUpdateMedia={onUpdateMedia}
          onDeleteMedia={onDeleteMedia}
        />
      )}
    </div>
  );
}
