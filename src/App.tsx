import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BellRing, Clock, Download } from 'lucide-react';
import { AdministrasiView } from './components/AdministrasiView';
import { BambooBackdrop } from './components/BambooBackdrop';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { KepegawaianView } from './components/KepegawaianView';
import { KeuanganView } from './components/KeuanganView';
import { LeftSidebar } from './components/LeftSidebar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SettingsView } from './components/SettingsView';
import { ToastRegion, type ToastItem } from './components/ToastRegion';
import { TopBar } from './components/TopBar';
import { LoginScreen } from './components/LoginScreen';
import { isUserLoggedIn, setUserLoggedIn } from './utils/authStorage';
import {
  evaluateBackupReminder,
  loadBackupReminderMeta,
  recordManualBackupNow,
  snoozeBackupReminderHours,
  updateBackupReminderInterval,
  type BackupReminderIntervalDays,
  type BackupReminderMeta,
} from './utils/backupReminder';
import {
  DEFAULT_CATEGORIES,
  type ActiveView,
  type ActivityLogItem,
  type ActivityModule,
  type AdministrasiTab,
  type AgendaItem,
  type CategoryConfig,
  type Daftar1Category,
  type Daftar1GuruItem,
  type Daftar1Item,
  type Daftar1SiswaItem,
  type DashboardNoteItem,
  type KepegawaianTab,
  type KeuanganTab,
  type MediaItem,
  type ProfilGuruItem,
  type ProfilSekolahItem,
  type ProfilTendikItem,
  type SchoolItem,
  type SettingsTab,
  type SuratItem,
  type ThemeMode,
  type Transaction,
  type TransactionType,
  type TypeFilter,
} from './types/finance';
import type { GuideTargetRoute } from './utils/userGuideRegistry';
import { exportTransactionsToCsv } from './utils/csv';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  DAFTAR1_SCHOOL_PRESETS,
  getDefaultBulanTahun,
  getPreviousBulanTahun,
  matchesDaftar1Period,
} from './utils/daftar1Template';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from './utils/excelImport';
import { formatRupiah } from './utils/formatters';
import {
  bindNewLocalDatabaseFile,
  buildDatabaseSnapshot,
  exportDatabaseToJsonFile,
  hydrateDatabaseFromIndexedDB,
  parseAndValidateDatabaseSnapshot,
  persistActivityLogsToDB,
  persistAgendaListToDB,
  persistCategoriesToDB,
  persistDaftar1GuruListToDB,
  persistDaftar1ListToDB,
  persistDaftar1SiswaListToDB,
  persistDashboardNotesToDB,
  persistMediaToDB,
  persistProfilGuruListToDB,
  persistProfilSekolahListToDB,
  persistProfilTendikListToDB,
  persistSchoolsToDB,
  persistSuratListToDB,
  persistThemeToDB,
  persistTransactionsToDB,
  syncSnapshotToBoundFile,
  unbindLocalDatabaseFile,
} from './utils/localDatabase';
import {
  findMasterKoranNominal,
  MASTER_KORAN_SEKOLAH,
} from './utils/masterKoranSekolah';
import {
  REKAP_KORAN_UPDATED_EVENT,
  syncSchoolInRekapKoranStorage,
} from './utils/rekapKoranStorage';
import {
  normalizeSchoolKey,
  toDaftar1Status,
  toProfilStatus,
} from './utils/schoolMasterSync';
import {
  loadActivityLogs,
  loadAgendaList,
  loadCategories,
  loadDaftar1GuruList,
  loadDaftar1List,
  loadDaftar1SiswaList,
  loadDashboardNotes,
  loadMedia,
  loadProfilGuruList,
  loadProfilSekolahList,
  loadProfilTendikList,
  loadSchools,
  loadSuratList,
  loadTheme,
  loadTransactions,
} from './utils/storage';

type ConfirmState =
  | { kind: 'single'; transaction: Transaction }
  | { kind: 'all' }
  | null;

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => isUserLoggedIn());
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadTransactions());
  const [categories, setCategories] = useState<CategoryConfig>(() => loadCategories());
  const [schools, setSchools] = useState<SchoolItem[]>(() => loadSchools());
  const [mediaList, setMediaList] = useState<MediaItem[]>(() => loadMedia());
  const [suratList, setSuratList] = useState<SuratItem[]>(() => loadSuratList());
  const [daftar1List, setDaftar1List] = useState<Daftar1Item[]>(() => loadDaftar1List());
  const [daftar1SiswaList, setDaftar1SiswaList] = useState<Daftar1SiswaItem[]>(() =>
    loadDaftar1SiswaList()
  );
  const [daftar1GuruList, setDaftar1GuruList] = useState<Daftar1GuruItem[]>(() =>
    loadDaftar1GuruList()
  );
  const [profilSekolahList, setProfilSekolahList] = useState<ProfilSekolahItem[]>(() =>
    loadProfilSekolahList()
  );
  const [profilGuruList, setProfilGuruList] = useState<ProfilGuruItem[]>(() =>
    loadProfilGuruList()
  );
  const [profilTendikList, setProfilTendikList] = useState<ProfilTendikItem[]>(() =>
    loadProfilTendikList()
  );
  const [agendaList, setAgendaList] = useState<AgendaItem[]>(() => loadAgendaList());
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>(() =>
    loadActivityLogs()
  );
  const [dashboardNotes, setDashboardNotes] = useState<DashboardNoteItem[]>(() =>
    loadDashboardNotes()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    if (typeof window === 'undefined' || !isUserLoggedIn()) return 'dashboard';
    const view = new URLSearchParams(window.location.search).get('view');
    if (
      view === 'dashboard' ||
      view === 'administrasi' ||
      view === 'kepegawaian' ||
      view === 'keuangan' ||
      view === 'pengaturan'
    ) {
      return view;
    }
    return 'dashboard';
  });
  const [administrasiTab, setAdministrasiTab] = useState<AdministrasiTab>(() => {
    if (typeof window === 'undefined') return 'surat';
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'daftar-1' ? 'daftar-1' : 'surat';
  });
  const [daftar1Category, setDaftar1Category] = useState<Daftar1Category>('siswa');
  const [kepegawaianTab, setKepegawaianTab] = useState<KepegawaianTab>(() => {
    if (typeof window === 'undefined') return 'profil-sekolah';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (
      tab === 'profil-guru' ||
      tab === 'profil-tendik' ||
      tab === 'masa-pensiun'
    ) {
      return tab;
    }
    return 'profil-sekolah';
  });
  const [keuanganTab, setKeuanganTab] = useState<KeuanganTab>(() => {
    if (typeof window === 'undefined') return 'rekap-keseluruhan';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (
      tab === 'rekap-penerimaan-sd' ||
      tab === 'rekap-pembayaran-koran'
    ) {
      return tab;
    }
    return 'rekap-keseluruhan';
  });
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(() => {
    if (typeof window === 'undefined') return 'pengaturan-umum';
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'panduan-bantuan' ? 'panduan-bantuan' : 'pengaturan-umum';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const [filterMonth, setFilterMonth] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('semua');

  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [dbHydrated, setDbHydrated] = useState(false);
  const [boundFileName, setBoundFileName] = useState<string | null>(null);
  const [lastFileSyncAt, setLastFileSyncAt] = useState<string | null>(null);
  const [backupMeta, setBackupMeta] = useState<BackupReminderMeta>(() =>
    loadBackupReminderMeta()
  );
  const [storageTick, setStorageTick] = useState(0);

  const descriptionInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const bumpStorage = () => setStorageTick((t) => t + 1);
    window.addEventListener(REKAP_KORAN_UPDATED_EVENT, bumpStorage);
    window.addEventListener('storage', bumpStorage);
    return () => {
      window.removeEventListener(REKAP_KORAN_UPDATED_EVENT, bumpStorage);
      window.removeEventListener('storage', bumpStorage);
    };
  }, []);

  useEffect(() => {
    let active = true;
    hydrateDatabaseFromIndexedDB().then((hydrated) => {
      if (!active) return;
      setTransactions(hydrated.transactions);
      setCategories(hydrated.categories);
      setSchools(hydrated.schools);
      setMediaList(hydrated.mediaList);
      setSuratList(hydrated.suratList);
      setDaftar1List(hydrated.daftar1List);
      setDaftar1SiswaList(hydrated.daftar1SiswaList);
      setDaftar1GuruList(hydrated.daftar1GuruList);
      setProfilSekolahList(hydrated.profilSekolahList);
      setProfilGuruList(hydrated.profilGuruList);
      setProfilTendikList(hydrated.profilTendikList);
      setAgendaList(hydrated.agendaList);
      setActivityLogs(hydrated.activityLogs);
      setDashboardNotes(hydrated.dashboardNotes);
      setTheme(hydrated.theme);
      setBoundFileName(hydrated.boundFileName);
      setLastFileSyncAt(hydrated.lastFileSyncAt);
      setDbHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistTransactionsToDB(transactions);
  }, [dbHydrated, transactions]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistCategoriesToDB(categories);
  }, [dbHydrated, categories]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistSchoolsToDB(schools);
  }, [dbHydrated, schools]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistMediaToDB(mediaList);
  }, [dbHydrated, mediaList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistSuratListToDB(suratList);
  }, [dbHydrated, suratList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistDaftar1ListToDB(daftar1List);
  }, [dbHydrated, daftar1List]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistDaftar1SiswaListToDB(daftar1SiswaList);
  }, [dbHydrated, daftar1SiswaList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistDaftar1GuruListToDB(daftar1GuruList);
  }, [dbHydrated, daftar1GuruList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistProfilSekolahListToDB(profilSekolahList);
  }, [dbHydrated, profilSekolahList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistProfilGuruListToDB(profilGuruList);
  }, [dbHydrated, profilGuruList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistProfilTendikListToDB(profilTendikList);
  }, [dbHydrated, profilTendikList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistAgendaListToDB(agendaList);
  }, [dbHydrated, agendaList]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistActivityLogsToDB(activityLogs);
  }, [dbHydrated, activityLogs]);

  useEffect(() => {
    if (!dbHydrated) return;
    void persistDashboardNotesToDB(dashboardNotes);
  }, [dbHydrated, dashboardNotes]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    if (!dbHydrated) return;
    void persistThemeToDB(theme);
  }, [dbHydrated, theme]);

  // Auto-sync to bound local file on laptop internal drive whenever data changes
  useEffect(() => {
    if (!dbHydrated || !boundFileName) return;
    const snapshot = buildDatabaseSnapshot({
      transactions,
      categories,
      schools,
      mediaList,
      suratList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
      theme,
    });
    void syncSnapshotToBoundFile(snapshot, false).then((status) => {
      if (status) {
        setLastFileSyncAt(status.syncedAt);
      }
    });
  }, [
    dbHydrated,
    boundFileName,
    transactions,
    categories,
    schools,
    mediaList,
    suratList,
    daftar1List,
    daftar1SiswaList,
    daftar1GuruList,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    agendaList,
    activityLogs,
    dashboardNotes,
    theme,
  ]);

  const appendActivityLog = useCallback(
    (module: ActivityModule, action: string, detail: string) => {
      const entry: ActivityLogItem = {
        id: `log-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        timestamp: new Date().toISOString(),
        module,
        action,
        detail,
      };
      setActivityLogs((prev) => [entry, ...prev].slice(0, 120));
    },
    []
  );

  const pushToast = useCallback(
    (message: string, variant: 'success' | 'error' = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3000);
    },
    []
  );

  const handleLogout = useCallback(() => {
    setUserLoggedIn(false);
    setIsLoggedIn(false);
    setActiveView('dashboard');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
    pushToast('Anda berhasil keluar dari sistem.', 'success');
  }, [pushToast]);

  const handleLoginSuccess = useCallback(() => {
    setUserLoggedIn(true);
    setIsLoggedIn(true);
    setActiveView('dashboard');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const handleBindLocalFile = useCallback(async () => {
    try {
      const snapshot = buildDatabaseSnapshot({
        transactions,
        categories,
        schools,
        mediaList,
        suratList,
        daftar1List,
        daftar1SiswaList,
        daftar1GuruList,
        profilSekolahList,
        profilGuruList,
        profilTendikList,
        agendaList,
        activityLogs,
        dashboardNotes,
        theme,
      });
      const status = await bindNewLocalDatabaseFile(snapshot);
      setBoundFileName(status.fileName);
      setLastFileSyncAt(status.syncedAt);
      appendActivityLog('pengaturan', 'Tautkan Database Lokal', status.fileName);
      pushToast(`File database "${status.fileName}" ditautkan ke penyimpanan laptop.`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      pushToast(
        err instanceof Error ? err.message : 'Gagal memilih file database lokal.',
        'error'
      );
    }
  }, [
    transactions,
    categories,
    schools,
    mediaList,
    suratList,
    daftar1List,
    daftar1SiswaList,
    daftar1GuruList,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    agendaList,
    activityLogs,
    dashboardNotes,
    theme,
    appendActivityLog,
    pushToast,
  ]);

  const handleSyncLocalFileNow = useCallback(async () => {
    const snapshot = buildDatabaseSnapshot({
      transactions,
      categories,
      schools,
      mediaList,
      suratList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
      theme,
    });
    const status = await syncSnapshotToBoundFile(snapshot, true);
    if (status) {
      setBoundFileName(status.fileName);
      setLastFileSyncAt(status.syncedAt);
      pushToast(`Database berhasil disinkronkan ke "${status.fileName}".`);
    } else {
      pushToast(
        'Izin tulis file belum diberikan. Silakan pilih ulang file database.',
        'error'
      );
    }
  }, [
    transactions,
    categories,
    schools,
    mediaList,
    suratList,
    daftar1List,
    daftar1SiswaList,
    daftar1GuruList,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    agendaList,
    activityLogs,
    dashboardNotes,
    theme,
    pushToast,
  ]);

  const handleUnbindLocalFile = useCallback(async () => {
    await unbindLocalDatabaseFile();
    setBoundFileName(null);
    setLastFileSyncAt(null);
    pushToast('Tautan file database laptop dilepas.');
  }, [pushToast]);

  const totalPersistedRecords =
    transactions.length +
    suratList.length +
    daftar1List.length +
    daftar1SiswaList.length +
    daftar1GuruList.length +
    profilSekolahList.length +
    profilGuruList.length +
    profilTendikList.length +
    agendaList.length +
    dashboardNotes.length;

  const backupEvaluation = useMemo(() => {
    void storageTick;
    return evaluateBackupReminder(backupMeta, lastFileSyncAt, totalPersistedRecords);
  }, [backupMeta, lastFileSyncAt, totalPersistedRecords, storageTick]);

  const handleChangeBackupReminderInterval = useCallback(
    (days: BackupReminderIntervalDays) => {
      setBackupMeta(updateBackupReminderInterval(days));
      pushToast(
        days === 0
          ? 'Pengingat cadangan otomatis dinonaktifkan.'
          : `Pengingat cadangan diatur setiap ${days} hari.`
      );
    },
    [pushToast]
  );

  const handleSnoozeBackupReminder = useCallback(() => {
    setBackupMeta(snoozeBackupReminderHours(24));
    pushToast('Pengingat cadangan ditunda selama 24 jam.');
  }, [pushToast]);

  const handleExportDatabaseBackup = useCallback(() => {
    const snapshot = buildDatabaseSnapshot({
      transactions,
      categories,
      schools,
      mediaList,
      suratList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
      theme,
    });
    exportDatabaseToJsonFile(snapshot);
    setBackupMeta(recordManualBackupNow());
    appendActivityLog('pengaturan', 'Ekspor Cadangan', `${transactions.length} transaksi dicadangkan`);
    pushToast('Cadangan database (.json) berhasil diunduh.');
  }, [
    transactions,
    categories,
    schools,
    mediaList,
    suratList,
    daftar1List,
    daftar1SiswaList,
    daftar1GuruList,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    agendaList,
    activityLogs,
    dashboardNotes,
    theme,
    appendActivityLog,
    pushToast,
  ]);

  const handleRestoreDatabaseBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const restored = parseAndValidateDatabaseSnapshot(text);
        setTransactions(restored.transactions);
        setCategories(restored.categories);
        setSchools(restored.schools);
        setMediaList(restored.mediaList);
        if (restored.suratList) setSuratList(restored.suratList);
        if (restored.daftar1List) setDaftar1List(restored.daftar1List);
        if (restored.daftar1SiswaList) setDaftar1SiswaList(restored.daftar1SiswaList);
        if (restored.daftar1GuruList) setDaftar1GuruList(restored.daftar1GuruList);
        if (restored.profilSekolahList) setProfilSekolahList(restored.profilSekolahList);
        if (restored.profilGuruList) setProfilGuruList(restored.profilGuruList);
        if (restored.profilTendikList) setProfilTendikList(restored.profilTendikList);
        if (restored.agendaList) setAgendaList(restored.agendaList);
        if (restored.activityLogs) setActivityLogs(restored.activityLogs);
        if (restored.dashboardNotes) setDashboardNotes(restored.dashboardNotes);
        setTheme(restored.theme);
        setEditingTransaction(null);
        appendActivityLog('pengaturan', 'Pulihkan Cadangan', file.name);
        pushToast(
          `Database berhasil dipulihkan (${restored.transactions.length} transaksi).`
        );
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'Gagal memulihkan file database.',
          'error'
        );
      }
    },
    [appendActivityLog, pushToast]
  );

  const daftar1SchoolNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of [...daftar1SiswaList, ...daftar1GuruList, ...daftar1List]) {
      const trimmed = item.namaSekolah.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, trimmed);
      }
    }
    return Array.from(seen.values());
  }, [daftar1SiswaList, daftar1GuruList, daftar1List]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return [...transactions]
      .sort(
        (a, b) =>
          b.tanggal.localeCompare(a.tanggal) || String(b.id).localeCompare(String(a.id))
      )
      .filter((item) => {
        if (filterMonth && !item.tanggal.startsWith(filterMonth)) return false;
        if (typeFilter !== 'semua' && item.jenis !== typeFilter) return false;
        if (
          q &&
          !(
            item.keterangan +
            ' ' +
            item.kategori +
            ' ' +
            (item.sekolah ?? '') +
            ' ' +
            (item.media ?? '')
          )
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [transactions, filterMonth, typeFilter, searchQuery]);

  const handleSaveTransaction = useCallback(
    (payload: Omit<Transaction, 'id'>, editId?: string) => {
      const prefix = payload.jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran';
      if (editId) {
        setTransactions((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        setEditingTransaction(null);
        appendActivityLog(
          'keuangan',
          `Ubah ${prefix}`,
          `${payload.keterangan} (${formatRupiah(payload.nominal)})`
        );
        pushToast('Perubahan transaksi berhasil disimpan.');
      } else {
        const newItem: Transaction = {
          ...payload,
          id: `${Date.now()}${Math.random().toString(16).slice(2)}`,
        };
        setTransactions((prev) => [...prev, newItem]);
        appendActivityLog(
          'keuangan',
          `Catat ${prefix}`,
          `${payload.keterangan} (${formatRupiah(payload.nominal)})`
        );
        pushToast('Transaksi baru berhasil ditambahkan.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleEditSelect = useCallback((tx: Transaction) => {
    setEditingTransaction(tx);
    setActiveView('keuangan');
    setKeuanganTab('rekap-keseluruhan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (!confirmState) return;
    if (confirmState.kind === 'single') {
      const target = confirmState.transaction;
      setTransactions((prev) => prev.filter((item) => item.id !== target.id));
      if (editingTransaction?.id === target.id) {
        setEditingTransaction(null);
      }
      appendActivityLog(
        'keuangan',
        'Hapus Transaksi',
        `${target.keterangan} (${formatRupiah(target.nominal)})`
      );
      pushToast('Transaksi berhasil dihapus.');
    } else {
      setTransactions([]);
      setEditingTransaction(null);
      appendActivityLog('keuangan', 'Reset Buku Kas', 'Semua transaksi dihapus');
      pushToast('Semua catatan keuangan telah dihapus.');
    }
    setConfirmState(null);
  }, [confirmState, editingTransaction, appendActivityLog, pushToast]);

  const handleExportCsv = useCallback(
    (customItems?: Transaction[], periodMonth?: string) => {
      const source = customItems ?? transactions;
      const suffix = periodMonth ? `-${periodMonth}` : '';
      const ok = exportTransactionsToCsv(source, `laporan-keuangan${suffix}.csv`);
      if (ok) {
        appendActivityLog('keuangan', 'Ekspor CSV Kas', `${source.length} transaksi`);
        pushToast('File CSV berhasil diunduh.');
      } else {
        pushToast('Belum ada data transaksi untuk diekspor.', 'error');
      }
    },
    [transactions, appendActivityLog, pushToast]
  );

  const handleFocusNewForm = useCallback(() => {
    setActiveView('keuangan');
    setKeuanganTab('rekap-keseluruhan');
    window.setTimeout(() => {
      descriptionInputRef.current?.focus();
    }, 60);
  }, []);

  const handleSaveSurat = useCallback(
    (payload: Omit<SuratItem, 'id'>, editId?: string) => {
      const label = payload.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar';
      if (editId) {
        setSuratList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog(
          'surat',
          `Ubah ${label}`,
          `${payload.nomorSurat} — ${payload.perihal}`
        );
        pushToast('Perubahan surat berhasil disimpan.');
      } else {
        const created: SuratItem = {
          ...payload,
          id: `surat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setSuratList((prev) => [created, ...prev]);
        appendActivityLog(
          'surat',
          `Simpan ${label}`,
          `${payload.nomorSurat} — ${payload.perihal}`
        );
        pushToast('Surat baru berhasil disimpan.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleDeleteSurat = useCallback(
    (id: string) => {
      const target = suratList.find((item) => item.id === id);
      setSuratList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog(
        'surat',
        'Hapus Surat',
        target ? `${target.nomorSurat} — ${target.perihal}` : id
      );
      pushToast('Surat berhasil dihapus.');
    },
    [suratList, appendActivityLog, pushToast]
  );

  const handleSaveDaftar1 = useCallback(
    (payload: Omit<Daftar1Item, 'id'>, editId?: string) => {
      if (editId) {
        setDaftar1List((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog('daftar-1', 'Perbarui Daftar 1 Tendik', payload.namaSekolah);
        pushToast('Baris Daftar 1 Tendik berhasil diperbarui.');
      } else {
        const created: Daftar1Item = {
          ...payload,
          id: `d1-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setDaftar1List((prev) => [...prev, created]);
        appendActivityLog('daftar-1', 'Tambah Daftar 1 Tendik', payload.namaSekolah);
        pushToast('Data berhasil ditambahkan ke Daftar 1 Tendik.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleDeleteDaftar1 = useCallback(
    (id: string) => {
      const target = daftar1List.find((item) => item.id === id);
      setDaftar1List((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('daftar-1', 'Hapus Daftar 1 Tendik', target?.namaSekolah ?? id);
      pushToast('Baris Daftar 1 Tendik berhasil dihapus.');
    },
    [daftar1List, appendActivityLog, pushToast]
  );

  const handleSaveDaftar1Guru = useCallback(
    (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => {
      if (editId) {
        setDaftar1GuruList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog('daftar-1', 'Perbarui Daftar 1 Guru', payload.namaSekolah);
        pushToast('Baris Daftar 1 Guru berhasil diperbarui.');
      } else {
        const created: Daftar1GuruItem = {
          ...payload,
          id: `d1g-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setDaftar1GuruList((prev) => [...prev, created]);
        appendActivityLog('daftar-1', 'Tambah Daftar 1 Guru', payload.namaSekolah);
        pushToast('Data berhasil ditambahkan ke Daftar 1 Guru.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleDeleteDaftar1Guru = useCallback(
    (id: string) => {
      const target = daftar1GuruList.find((item) => item.id === id);
      setDaftar1GuruList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('daftar-1', 'Hapus Daftar 1 Guru', target?.namaSekolah ?? id);
      pushToast('Baris Daftar 1 Guru berhasil dihapus.');
    },
    [daftar1GuruList, appendActivityLog, pushToast]
  );

  const handleSaveDaftar1Siswa = useCallback(
    (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => {
      if (editId) {
        setDaftar1SiswaList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog('daftar-1', 'Perbarui Daftar 1 Siswa', payload.namaSekolah);
        pushToast('Baris Daftar 1 Siswa berhasil diperbarui.');
      } else {
        const created: Daftar1SiswaItem = {
          ...payload,
          id: `d1s-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setDaftar1SiswaList((prev) => [...prev, created]);
        appendActivityLog('daftar-1', 'Tambah Daftar 1 Siswa', payload.namaSekolah);
        pushToast('Data berhasil ditambahkan ke Daftar 1 Siswa.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleDeleteDaftar1Siswa = useCallback(
    (id: string) => {
      const target = daftar1SiswaList.find((item) => item.id === id);
      setDaftar1SiswaList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('daftar-1', 'Hapus Daftar 1 Siswa', target?.namaSekolah ?? id);
      pushToast('Baris Daftar 1 Siswa berhasil dihapus.');
    },
    [daftar1SiswaList, appendActivityLog, pushToast]
  );

  const handleImportSchoolsToDaftar1 = useCallback(
    (category: Daftar1Category, targetBulan?: string, targetTahun?: string) => {
      if (schools.length === 0 && profilSekolahList.length === 0) {
        pushToast('Belum ada data sekolah yang terdaftar.', 'error');
        return;
      }
      const fallback = getDefaultBulanTahun();
      const bulan = targetBulan && targetBulan !== 'SEMUA' ? targetBulan : fallback.bulan;
      const tahun = targetTahun && targetTahun !== 'SEMUA' ? targetTahun : fallback.tahun;

      const sourceSchoolNames = Array.from(
        new Map(
          [
            ...profilSekolahList.map((p) => p.namaSekolah.trim()),
            ...schools.map((s) => s.nama.trim()),
          ]
            .filter(Boolean)
            .map((nama) => [normalizeSchoolKey(nama), nama])
        ).values()
      );

      const resolveSchoolMeta = (nama: string) => {
        const key = normalizeSchoolKey(nama);
        const profil = profilSekolahList.find(
          (p) => normalizeSchoolKey(p.namaSekolah) === key
        );
        const preset = DAFTAR1_SCHOOL_PRESETS.find(
          (p) => normalizeSchoolKey(p.namaSekolah) === key
        );
        return {
          statusSekolah: profil
            ? toDaftar1Status(profil.status)
            : (preset?.statusSekolah ?? 'N'),
          npsn: profil?.npsn.trim() || preset?.npsn || '',
          thPendirian: preset?.thPendirian ?? '',
        };
      };

      if (category === 'siswa') {
        const existingNames = new Set(
          daftar1SiswaList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
            .map((item) => normalizeSchoolKey(item.namaSekolah))
        );
        const toAdd: Daftar1SiswaItem[] = sourceSchoolNames
          .filter((nama) => !existingNames.has(normalizeSchoolKey(nama)))
          .map((nama, idx) => {
            const meta = resolveSchoolMeta(nama);
            return {
              id: `d1s-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              ...createEmptyDaftar1SiswaPayload(
                nama,
                meta.statusSekolah,
                meta.npsn,
                '',
                meta.thPendirian,
                bulan,
                tahun
              ),
            };
          });
        if (toAdd.length === 0) {
          pushToast(`Semua sekolah terdaftar sudah ada di Daftar 1 Siswa (${bulan} ${tahun}).`);
          return;
        }
        setDaftar1SiswaList((prev) => [...prev, ...toAdd]);
        appendActivityLog(
          'daftar-1',
          'Impor Sekolah ke Daftar 1 Siswa',
          `${toAdd.length} sekolah (${bulan} ${tahun})`
        );
        pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Siswa (${bulan} ${tahun}).`);
        return;
      }

      if (category === 'guru') {
        const existingNames = new Set(
          daftar1GuruList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
            .map((item) => normalizeSchoolKey(item.namaSekolah))
        );
        const toAdd: Daftar1GuruItem[] = sourceSchoolNames
          .filter((nama) => !existingNames.has(normalizeSchoolKey(nama)))
          .map((nama, idx) => {
            const meta = resolveSchoolMeta(nama);
            return {
              id: `d1-guru-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              ...createEmptyDaftar1GuruPayload(
                nama,
                meta.statusSekolah,
                meta.npsn,
                bulan,
                tahun
              ),
            };
          });
        if (toAdd.length === 0) {
          pushToast(`Semua sekolah terdaftar sudah ada di Daftar 1 Guru (${bulan} ${tahun}).`);
          return;
        }
        setDaftar1GuruList((prev) => [...prev, ...toAdd]);
        appendActivityLog(
          'daftar-1',
          'Impor Sekolah ke Daftar 1 Guru',
          `${toAdd.length} sekolah (${bulan} ${tahun})`
        );
        pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Guru (${bulan} ${tahun}).`);
        return;
      }

      const existingNames = new Set(
        daftar1List
          .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
          .map((item) => normalizeSchoolKey(item.namaSekolah))
      );
      const toAdd: Daftar1Item[] = sourceSchoolNames
        .filter((nama) => !existingNames.has(normalizeSchoolKey(nama)))
        .map((nama, idx) => {
          const meta = resolveSchoolMeta(nama);
          return {
            id: `d1-tendik-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
            ...createEmptyDaftar1Payload(
              nama,
              meta.statusSekolah,
              meta.npsn,
              bulan,
              tahun
            ),
          };
        });

      if (toAdd.length === 0) {
        pushToast(`Semua sekolah terdaftar sudah ada di Daftar 1 Tendik (${bulan} ${tahun}).`);
        return;
      }

      setDaftar1List((prev) => [...prev, ...toAdd]);
      appendActivityLog(
        'daftar-1',
        'Impor Sekolah ke Daftar 1 Tendik',
        `${toAdd.length} sekolah (${bulan} ${tahun})`
      );
      pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Tendik (${bulan} ${tahun}).`);
    },
    [
      schools,
      profilSekolahList,
      daftar1SiswaList,
      daftar1GuruList,
      daftar1List,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleLoadDaftar1Template = useCallback(
    (category: Daftar1Category, targetBulan?: string, targetTahun?: string) => {
      const fallback = getDefaultBulanTahun();
      const bulan = targetBulan && targetBulan !== 'SEMUA' ? targetBulan : fallback.bulan;
      const tahun = targetTahun && targetTahun !== 'SEMUA' ? targetTahun : fallback.tahun;

      if (category === 'siswa') {
        const existingNames = new Set(
          daftar1SiswaList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
            .map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const toAdd: Daftar1SiswaItem[] = DAFTAR1_SCHOOL_PRESETS.filter(
          (preset) => !existingNames.has(preset.namaSekolah.toLowerCase())
        ).map((preset, idx) => ({
          id: `d1s-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
          ...createEmptyDaftar1SiswaPayload(
            preset.namaSekolah,
            preset.statusSekolah,
            preset.npsn,
            '',
            preset.thPendirian,
            bulan,
            tahun
          ),
        }));
        if (toAdd.length === 0) {
          pushToast(`Seluruh 29 sekolah Format Daftar 1 Siswa sudah ada pada ${bulan} ${tahun}.`);
          return;
        }
        setDaftar1SiswaList((prev) => [...prev, ...toAdd]);
        appendActivityLog(
          'daftar-1',
          'Muat Template Daftar 1 Siswa',
          `${toAdd.length} sekolah (${bulan} ${tahun})`
        );
        pushToast(`${toAdd.length} sekolah Format Daftar 1 Siswa (${bulan} ${tahun}) berhasil dimuat.`);
        return;
      }

      if (category === 'guru') {
        const existingNames = new Set(
          daftar1GuruList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
            .map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const toAdd: Daftar1GuruItem[] = DAFTAR1_SCHOOL_PRESETS.filter(
          (preset) => !existingNames.has(preset.namaSekolah.toLowerCase())
        ).map((preset, idx) => ({
          id: `d1g-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
          ...createEmptyDaftar1GuruPayload(
            preset.namaSekolah,
            preset.statusSekolah,
            preset.npsn,
            bulan,
            tahun
          ),
        }));
        if (toAdd.length === 0) {
          pushToast(`Seluruh 29 sekolah Format Daftar 1 Guru sudah ada pada ${bulan} ${tahun}.`);
          return;
        }
        setDaftar1GuruList((prev) => [...prev, ...toAdd]);
        appendActivityLog(
          'daftar-1',
          'Muat Template Daftar 1 Guru',
          `${toAdd.length} sekolah (${bulan} ${tahun})`
        );
        pushToast(`${toAdd.length} sekolah Format Daftar 1 Guru (${bulan} ${tahun}) berhasil dimuat.`);
        return;
      }

      const existingNames = new Set(
        daftar1List
          .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
          .map((item) => item.namaSekolah.toLowerCase().trim())
      );
      const toAdd: Daftar1Item[] = DAFTAR1_SCHOOL_PRESETS.filter(
        (preset) => !existingNames.has(preset.namaSekolah.toLowerCase())
      ).map((preset, idx) => ({
        id: `d1-tendik-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
        ...createEmptyDaftar1Payload(
          preset.namaSekolah,
          preset.statusSekolah,
          preset.npsn,
          bulan,
          tahun
        ),
      }));

      if (toAdd.length === 0) {
        pushToast(`Seluruh 29 sekolah Format Daftar 1 Tendik sudah ada pada ${bulan} ${tahun}.`);
        return;
      }

      setDaftar1List((prev) => [...prev, ...toAdd]);
      appendActivityLog(
        'daftar-1',
        'Muat Template Daftar 1 Tendik',
        `${toAdd.length} sekolah (${bulan} ${tahun})`
      );
      pushToast(`${toAdd.length} sekolah Format Daftar 1 Tendik (${bulan} ${tahun}) berhasil dimuat.`);
    },
    [daftar1SiswaList, daftar1GuruList, daftar1List, appendActivityLog, pushToast]
  );

  const handleCopyDaftar1PreviousMonth = useCallback(
    (category: Daftar1Category, targetBulan: string, targetTahun: string) => {
      if (!targetBulan || targetBulan === 'SEMUA' || !targetTahun || targetTahun === 'SEMUA') {
        pushToast(
          'Pilih bulan dan tahun tujuan tertentu terlebih dahulu sebelum menyalin data bulan sebelumnya.',
          'error'
        );
        return;
      }

      const prevPeriod = getPreviousBulanTahun(targetBulan, targetTahun);

      if (category === 'siswa') {
        const sourceRows = daftar1SiswaList.filter((item) =>
          matchesDaftar1Period(item.bulan, item.tahun, prevPeriod.bulan, prevPeriod.tahun)
        );
        if (sourceRows.length === 0) {
          pushToast(
            `Tidak ada data Siswa pada ${prevPeriod.bulan} ${prevPeriod.tahun} untuk disalin.`,
            'error'
          );
          return;
        }
        const existingInTarget = new Set(
          daftar1SiswaList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, targetBulan, targetTahun))
            .map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const copied: Daftar1SiswaItem[] = sourceRows
          .filter((item) => !existingInTarget.has(item.namaSekolah.toLowerCase().trim()))
          .map((item, idx) => {
            const cloned = JSON.parse(JSON.stringify(item)) as Daftar1SiswaItem;
            return {
              ...cloned,
              id: `d1s-copy-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              bulan: targetBulan,
              tahun: targetTahun,
            };
          });
        if (copied.length === 0) {
          pushToast(
            `Semua data sekolah Siswa dari ${prevPeriod.bulan} ${prevPeriod.tahun} sudah ada di ${targetBulan} ${targetTahun}.`
          );
          return;
        }
        setDaftar1SiswaList((prev) => [...prev, ...copied]);
        appendActivityLog(
          'daftar-1',
          'Salin Daftar 1 Siswa',
          `${copied.length} sekolah (${prevPeriod.bulan} ${prevPeriod.tahun} → ${targetBulan} ${targetTahun})`
        );
        pushToast(
          `${copied.length} data Siswa berhasil disalin dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${targetBulan} ${targetTahun}.`
        );
        return;
      }

      if (category === 'guru') {
        const sourceRows = daftar1GuruList.filter((item) =>
          matchesDaftar1Period(item.bulan, item.tahun, prevPeriod.bulan, prevPeriod.tahun)
        );
        if (sourceRows.length === 0) {
          pushToast(
            `Tidak ada data Guru pada ${prevPeriod.bulan} ${prevPeriod.tahun} untuk disalin.`,
            'error'
          );
          return;
        }
        const existingInTarget = new Set(
          daftar1GuruList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, targetBulan, targetTahun))
            .map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const copied: Daftar1GuruItem[] = sourceRows
          .filter((item) => !existingInTarget.has(item.namaSekolah.toLowerCase().trim()))
          .map((item, idx) => {
            const cloned = JSON.parse(JSON.stringify(item)) as Daftar1GuruItem;
            return {
              ...cloned,
              id: `d1g-copy-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              bulan: targetBulan,
              tahun: targetTahun,
            };
          });
        if (copied.length === 0) {
          pushToast(
            `Semua data sekolah Guru dari ${prevPeriod.bulan} ${prevPeriod.tahun} sudah ada di ${targetBulan} ${targetTahun}.`
          );
          return;
        }
        setDaftar1GuruList((prev) => [...prev, ...copied]);
        appendActivityLog(
          'daftar-1',
          'Salin Daftar 1 Guru',
          `${copied.length} sekolah (${prevPeriod.bulan} ${prevPeriod.tahun} → ${targetBulan} ${targetTahun})`
        );
        pushToast(
          `${copied.length} data Guru berhasil disalin dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${targetBulan} ${targetTahun}.`
        );
        return;
      }

      const sourceRows = daftar1List.filter((item) =>
        matchesDaftar1Period(item.bulan, item.tahun, prevPeriod.bulan, prevPeriod.tahun)
      );
      if (sourceRows.length === 0) {
        pushToast(
          `Tidak ada data Tendik pada ${prevPeriod.bulan} ${prevPeriod.tahun} untuk disalin.`,
          'error'
        );
        return;
      }
      const existingInTarget = new Set(
        daftar1List
          .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, targetBulan, targetTahun))
          .map((item) => item.namaSekolah.toLowerCase().trim())
      );
      const copied: Daftar1Item[] = sourceRows
        .filter((item) => !existingInTarget.has(item.namaSekolah.toLowerCase().trim()))
        .map((item, idx) => {
          const cloned = JSON.parse(JSON.stringify(item)) as Daftar1Item;
          return {
            ...cloned,
            id: `d1-copy-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
            bulan: targetBulan,
            tahun: targetTahun,
          };
        });
      if (copied.length === 0) {
        pushToast(
          `Semua data sekolah Tendik dari ${prevPeriod.bulan} ${prevPeriod.tahun} sudah ada di ${targetBulan} ${targetTahun}.`
        );
        return;
      }
      setDaftar1List((prev) => [...prev, ...copied]);
      appendActivityLog(
        'daftar-1',
        'Salin Daftar 1 Tendik',
        `${copied.length} sekolah (${prevPeriod.bulan} ${prevPeriod.tahun} → ${targetBulan} ${targetTahun})`
      );
      pushToast(
        `${copied.length} data Tendik berhasil disalin dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${targetBulan} ${targetTahun}.`
      );
    },
    [daftar1SiswaList, daftar1GuruList, daftar1List, appendActivityLog, pushToast]
  );

  const handleSaveAgenda = useCallback(
    (payload: Omit<AgendaItem, 'id' | 'selesai' | 'createdAt'>) => {
      const created: AgendaItem = {
        ...payload,
        id: `agenda-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        selesai: false,
        createdAt: new Date().toISOString(),
      };
      setAgendaList((prev) => [created, ...prev]);
      appendActivityLog(
        'agenda',
        'Tambah Agenda',
        `${payload.judul} (${payload.tanggal}${payload.waktu ? ` · ${payload.waktu}` : ''})`
      );
      pushToast('Agenda kegiatan berhasil ditambahkan.');
    },
    [appendActivityLog, pushToast]
  );

  const handleToggleAgenda = useCallback(
    (id: string) => {
      const target = agendaList.find((item) => item.id === id);
      if (!target) return;
      const nextDone = !target.selesai;
      setAgendaList((prev) =>
        prev.map((item) => (item.id === id ? { ...item, selesai: nextDone } : item))
      );
      appendActivityLog(
        'agenda',
        nextDone ? 'Agenda Selesai' : 'Agenda Dibuka Kembali',
        target.judul
      );
    },
    [agendaList, appendActivityLog]
  );

  const handleDeleteAgenda = useCallback(
    (id: string) => {
      const target = agendaList.find((item) => item.id === id);
      setAgendaList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('agenda', 'Hapus Agenda', target?.judul ?? id);
      pushToast('Agenda kegiatan dihapus.');
    },
    [agendaList, appendActivityLog, pushToast]
  );

  const handleClearActivityLogs = useCallback(() => {
    setActivityLogs([]);
    pushToast('Riwayat aktivitas dibersihkan.');
  }, [pushToast]);

  const handleSaveDashboardNote = useCallback(
    (payload: { judul: string; isi: string; pinned: boolean }, editId?: string) => {
      const nowIso = new Date().toISOString();
      const cleanJudul = payload.judul.trim();
      const cleanIsi = payload.isi.trim();
      if (!cleanIsi) {
        pushToast('Isi catatan tidak boleh kosong.', 'error');
        return;
      }
      if (editId) {
        setDashboardNotes((prev) =>
          prev.map((item) =>
            item.id === editId
              ? {
                  ...item,
                  judul: cleanJudul,
                  isi: cleanIsi,
                  pinned: payload.pinned,
                  updatedAt: nowIso,
                }
              : item
          )
        );
        pushToast('Catatan manual berhasil diperbarui.');
      } else {
        const created: DashboardNoteItem = {
          id: `note-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          judul: cleanJudul,
          isi: cleanIsi,
          pinned: payload.pinned,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setDashboardNotes((prev) => [created, ...prev]);
        pushToast('Catatan manual berhasil ditambahkan.');
      }
    },
    [pushToast]
  );

  const handleTogglePinDashboardNote = useCallback((id: string) => {
    setDashboardNotes((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, pinned: !item.pinned, updatedAt: new Date().toISOString() }
          : item
      )
    );
  }, []);

  const handleDeleteDashboardNote = useCallback(
    (id: string) => {
      setDashboardNotes((prev) => prev.filter((item) => item.id !== id));
      pushToast('Catatan manual dihapus.');
    },
    [pushToast]
  );

  const syncUnifiedSchoolMaster = useCallback(
    (params: {
      oldName?: string;
      namaSekolah: string;
      nominal?: number;
      status?: 'Negeri' | 'Swasta' | 'N' | 'S';
      npsn?: string;
    }) => {
      const cleanedNew = params.namaSekolah.trim();
      if (!cleanedNew) return;
      const newKey = normalizeSchoolKey(cleanedNew);
      const oldKey = normalizeSchoolKey(params.oldName || cleanedNew);
      const nextNominal =
        typeof params.nominal === 'number' && Number.isFinite(params.nominal) && params.nominal > 0
          ? Math.round(params.nominal)
          : undefined;

      setSchools((prev) => {
        let found = false;
        const next = prev.map((item) => {
          const key = normalizeSchoolKey(item.nama);
          if (key !== oldKey && key !== newKey) return item;
          found = true;
          return {
            nama: cleanedNew,
            nominal: nextNominal ?? item.nominal,
          };
        });
        if (!found) {
          next.push({
            nama: cleanedNew,
            nominal: nextNominal ?? findMasterKoranNominal(cleanedNew) ?? 185000,
          });
        }
        return next;
      });

      if (params.oldName && oldKey !== newKey) {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.jenis === 'masuk' && tx.sekolah && normalizeSchoolKey(tx.sekolah) === oldKey
              ? { ...tx, sekolah: cleanedNew }
              : tx
          )
        );
        setEditingTransaction((prev) =>
          prev &&
          prev.jenis === 'masuk' &&
          prev.sekolah &&
          normalizeSchoolKey(prev.sekolah) === oldKey
            ? { ...prev, sekolah: cleanedNew }
            : prev
        );
      }

      const d1Status = params.status ? toDaftar1Status(params.status) : undefined;
      const cleanedNpsn = params.npsn?.trim();

      setDaftar1SiswaList((prev) =>
        prev.map((item) => {
          const key = normalizeSchoolKey(item.namaSekolah);
          if (key !== oldKey && key !== newKey) return item;
          return {
            ...item,
            namaSekolah: cleanedNew,
            statusSekolah: d1Status ?? item.statusSekolah,
            npsn: cleanedNpsn || item.npsn,
          };
        })
      );
      setDaftar1GuruList((prev) =>
        prev.map((item) => {
          const key = normalizeSchoolKey(item.namaSekolah);
          if (key !== oldKey && key !== newKey) return item;
          return {
            ...item,
            namaSekolah: cleanedNew,
            statusSekolah: d1Status ?? item.statusSekolah,
            npsn: cleanedNpsn || item.npsn,
          };
        })
      );
      setDaftar1List((prev) =>
        prev.map((item) => {
          const key = normalizeSchoolKey(item.namaSekolah);
          if (key !== oldKey && key !== newKey) return item;
          return {
            ...item,
            namaSekolah: cleanedNew,
            statusSekolah: d1Status ?? item.statusSekolah,
            npsn: cleanedNpsn || item.npsn,
          };
        })
      );

      syncSchoolInRekapKoranStorage(
        params.oldName || cleanedNew,
        cleanedNew,
        nextNominal,
        true
      );
    },
    []
  );

  const handleSaveProfilSekolah = useCallback(
    (
      payload: Omit<ProfilSekolahItem, 'id'>,
      editId?: string,
      extra?: { nominalKoran?: number }
    ) => {
      const previousItem = editId
        ? profilSekolahList.find((item) => item.id === editId)
        : undefined;
      const oldName = previousItem?.namaSekolah;
      const lookupKeys = [
        normalizeSchoolKey(oldName || ''),
        normalizeSchoolKey(payload.namaSekolah),
      ].filter(Boolean);
      const existingSchool = schools.find((s) =>
        lookupKeys.includes(normalizeSchoolKey(s.nama))
      );
      const resolvedNominal =
        extra?.nominalKoran && extra.nominalKoran > 0
          ? extra.nominalKoran
          : (existingSchool?.nominal ??
            findMasterKoranNominal(payload.namaSekolah) ??
            185000);

      if (editId) {
        setProfilSekolahList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        syncUnifiedSchoolMaster({
          oldName,
          namaSekolah: payload.namaSekolah,
          nominal: resolvedNominal,
          status: payload.status,
          npsn: payload.npsn,
        });
        appendActivityLog('kepegawaian', 'Perbarui Profil Sekolah', payload.namaSekolah);
        pushToast('Profil sekolah diperbarui & tersinkron ke Satu Data Induk.');
      } else {
        const created: ProfilSekolahItem = {
          ...payload,
          id: `ps-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilSekolahList((prev) => [...prev, created]);
        syncUnifiedSchoolMaster({
          namaSekolah: payload.namaSekolah,
          nominal: resolvedNominal,
          status: payload.status,
          npsn: payload.npsn,
        });
        appendActivityLog('kepegawaian', 'Tambah Profil Sekolah', payload.namaSekolah);
        pushToast('Profil sekolah ditambahkan & tersinkron ke Satu Data Induk.');
      }
    },
    [profilSekolahList, schools, syncUnifiedSchoolMaster, appendActivityLog, pushToast]
  );

  const handleDeleteProfilSekolah = useCallback(
    (id: string) => {
      const target = profilSekolahList.find((item) => item.id === id);
      setProfilSekolahList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog(
        'kepegawaian',
        'Hapus Profil Sekolah',
        target?.namaSekolah ?? id
      );
      pushToast('Profil sekolah berhasil dihapus.');
    },
    [profilSekolahList, appendActivityLog, pushToast]
  );

  const handleLoadPresetSekolah = useCallback(() => {
    const existingNames = new Set(
      profilSekolahList.map((item) => item.namaSekolah.toLowerCase().trim())
    );
    const toAdd: ProfilSekolahItem[] = DAFTAR1_SCHOOL_PRESETS.filter(
      (preset) => !existingNames.has(preset.namaSekolah.toLowerCase().trim())
    ).map((preset, idx) => ({
      id: `ps-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
      namaSekolah: preset.namaSekolah,
      npsn: preset.npsn,
      status: preset.statusSekolah === 'S' ? 'Swasta' : 'Negeri',
      namaKepalaSekolah: '',
      nipKepalaSekolah: '',
      statusKepalaSekolah: '',
      golonganJabatan: '',
      gugus: '',
      namaPengawas: '',
      nipPengawas: '',
      alamat: '',
    }));

    if (toAdd.length === 0) {
      pushToast('Seluruh 29 sekolah kecamatan sudah ada di Profil Sekolah.');
      return;
    }

    setProfilSekolahList((prev) => [...prev, ...toAdd]);
    appendActivityLog(
      'kepegawaian',
      'Muat Daftar Sekolah Kecamatan',
      `${toAdd.length} sekolah`
    );
    pushToast(`${toAdd.length} sekolah berhasil dimuat ke Profil Sekolah.`);
  }, [profilSekolahList, appendActivityLog, pushToast]);

  const handleSaveProfilGuru = useCallback(
    (payload: Omit<ProfilGuruItem, 'id'>, editId?: string) => {
      if (editId) {
        setProfilGuruList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog('kepegawaian', 'Perbarui Profil Guru', payload.nama);
        pushToast('Data guru berhasil diperbarui.');
      } else {
        const created: ProfilGuruItem = {
          ...payload,
          id: `pg-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilGuruList((prev) => [created, ...prev]);
        appendActivityLog('kepegawaian', 'Tambah Profil Guru', payload.nama);
        pushToast('Data guru berhasil ditambahkan.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleDeleteProfilGuru = useCallback(
    (id: string) => {
      const target = profilGuruList.find((item) => item.id === id);
      setProfilGuruList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('kepegawaian', 'Hapus Profil Guru', target?.nama ?? id);
      pushToast('Data guru berhasil dihapus.');
    },
    [profilGuruList, appendActivityLog, pushToast]
  );

  const handleSaveProfilTendik = useCallback(
    (payload: Omit<ProfilTendikItem, 'id'>, editId?: string) => {
      if (editId) {
        setProfilTendikList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog('kepegawaian', 'Perbarui Profil Tendik', payload.nama);
        pushToast('Data tendik berhasil diperbarui.');
      } else {
        const created: ProfilTendikItem = {
          ...payload,
          id: `pt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilTendikList((prev) => [created, ...prev]);
        appendActivityLog('kepegawaian', 'Tambah Profil Tendik', payload.nama);
        pushToast('Data tendik berhasil ditambahkan.');
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleDeleteProfilTendik = useCallback(
    (id: string) => {
      const target = profilTendikList.find((item) => item.id === id);
      setProfilTendikList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('kepegawaian', 'Hapus Profil Tendik', target?.nama ?? id);
      pushToast('Data tendik berhasil dihapus.');
    },
    [profilTendikList, appendActivityLog, pushToast]
  );

  const handleImportExcelComplete = useCallback(
    (
      result: ExcelImportResult,
      mode: ExcelImportMode
    ): { added: number; updated: number; total: number } => {
      const makeId = (prefix: string, idx: number) =>
        `${prefix}-xlsx-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`;

      switch (result.target) {
        case 'daftar1-siswa': {
          let added = 0;
          let updated = 0;
          let total = 0;
          if (mode === 'replace') {
            const nextList: Daftar1SiswaItem[] = result.rows.map((row, idx) => ({
              ...row,
              id: makeId('d1s', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setDaftar1SiswaList(nextList);
          } else {
            const byName = new Map<string, number>();
            const nextList = [...daftar1SiswaList];
            nextList.forEach((item, idx) => {
              byName.set(item.namaSekolah.trim().toLowerCase(), idx);
            });
            result.rows.forEach((row, idx) => {
              const key = row.namaSekolah.trim().toLowerCase();
              const existingIdx = byName.get(key);
              if (existingIdx !== undefined) {
                nextList[existingIdx] = { ...row, id: nextList[existingIdx].id };
                updated++;
              } else {
                byName.set(key, nextList.length);
                nextList.push({ ...row, id: makeId('d1s', idx) });
                added++;
              }
            });
            total = nextList.length;
            setDaftar1SiswaList(nextList);
          }
          appendActivityLog(
            'daftar-1',
            'Impor Excel Daftar 1 Siswa',
            `${result.rows.length} baris (${mode === 'replace' ? 'ganti' : 'gabung'})`
          );
          return { added, updated, total };
        }

        case 'daftar1-guru': {
          let added = 0;
          let updated = 0;
          let total = 0;
          if (mode === 'replace') {
            const nextList: Daftar1GuruItem[] = result.rows.map((row, idx) => ({
              ...row,
              id: makeId('d1g', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setDaftar1GuruList(nextList);
          } else {
            const byName = new Map<string, number>();
            const nextList = [...daftar1GuruList];
            nextList.forEach((item, idx) => {
              byName.set(item.namaSekolah.trim().toLowerCase(), idx);
            });
            result.rows.forEach((row, idx) => {
              const key = row.namaSekolah.trim().toLowerCase();
              const existingIdx = byName.get(key);
              if (existingIdx !== undefined) {
                nextList[existingIdx] = { ...row, id: nextList[existingIdx].id };
                updated++;
              } else {
                byName.set(key, nextList.length);
                nextList.push({ ...row, id: makeId('d1g', idx) });
                added++;
              }
            });
            total = nextList.length;
            setDaftar1GuruList(nextList);
          }
          appendActivityLog(
            'daftar-1',
            'Impor Excel Daftar 1 Guru',
            `${result.rows.length} baris (${mode === 'replace' ? 'ganti' : 'gabung'})`
          );
          return { added, updated, total };
        }

        case 'daftar1-tendik': {
          let added = 0;
          let updated = 0;
          let total = 0;
          if (mode === 'replace') {
            const nextList: Daftar1Item[] = result.rows.map((row, idx) => ({
              ...row,
              id: makeId('d1t', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setDaftar1List(nextList);
          } else {
            const byName = new Map<string, number>();
            const nextList = [...daftar1List];
            nextList.forEach((item, idx) => {
              byName.set(item.namaSekolah.trim().toLowerCase(), idx);
            });
            result.rows.forEach((row, idx) => {
              const key = row.namaSekolah.trim().toLowerCase();
              const existingIdx = byName.get(key);
              if (existingIdx !== undefined) {
                nextList[existingIdx] = { ...row, id: nextList[existingIdx].id };
                updated++;
              } else {
                byName.set(key, nextList.length);
                nextList.push({ ...row, id: makeId('d1t', idx) });
                added++;
              }
            });
            total = nextList.length;
            setDaftar1List(nextList);
          }
          appendActivityLog(
            'daftar-1',
            'Impor Excel Daftar 1 Tendik',
            `${result.rows.length} baris (${mode === 'replace' ? 'ganti' : 'gabung'})`
          );
          return { added, updated, total };
        }

        case 'profil-sekolah': {
          let added = 0;
          let updated = 0;
          let total = 0;
          if (mode === 'replace') {
            const nextList: ProfilSekolahItem[] = result.rows.map((row, idx) => ({
              ...row,
              id: makeId('ps', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setProfilSekolahList(nextList);
          } else {
            const byName = new Map<string, number>();
            const nextList = [...profilSekolahList];
            nextList.forEach((item, idx) => {
              byName.set(item.namaSekolah.trim().toLowerCase(), idx);
            });
            result.rows.forEach((row, idx) => {
              const key = row.namaSekolah.trim().toLowerCase();
              const existingIdx = byName.get(key);
              if (existingIdx !== undefined) {
                nextList[existingIdx] = { ...row, id: nextList[existingIdx].id };
                updated++;
              } else {
                byName.set(key, nextList.length);
                nextList.push({ ...row, id: makeId('ps', idx) });
                added++;
              }
            });
            total = nextList.length;
            setProfilSekolahList(nextList);
          }
          appendActivityLog(
            'kepegawaian',
            'Impor Excel Profil Sekolah',
            `${result.rows.length} sekolah (${mode === 'replace' ? 'ganti' : 'gabung'})`
          );
          return { added, updated, total };
        }

        case 'profil-guru': {
          let added = 0;
          let updated = 0;
          let total = 0;
          if (mode === 'replace') {
            const nextList: ProfilGuruItem[] = result.rows.map((row, idx) => ({
              ...row,
              id: makeId('pg', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setProfilGuruList(nextList);
          } else {
            const byNip = new Map<string, number>();
            const byName = new Map<string, number>();
            const nextList = [...profilGuruList];
            nextList.forEach((item, idx) => {
              const nipKey = item.nip.trim().toLowerCase();
              if (nipKey && nipKey !== '-') byNip.set(nipKey, idx);
              byName.set(item.nama.trim().toLowerCase(), idx);
            });
            result.rows.forEach((row, idx) => {
              const nipKey = row.nip.trim().toLowerCase();
              const nameKey = row.nama.trim().toLowerCase();
              const existingIdx =
                (nipKey && nipKey !== '-' ? byNip.get(nipKey) : undefined) ??
                byName.get(nameKey);
              if (existingIdx !== undefined) {
                nextList[existingIdx] = { ...row, id: nextList[existingIdx].id };
                updated++;
              } else {
                const newIdx = nextList.length;
                if (nipKey && nipKey !== '-') byNip.set(nipKey, newIdx);
                byName.set(nameKey, newIdx);
                nextList.push({ ...row, id: makeId('pg', idx) });
                added++;
              }
            });
            total = nextList.length;
            setProfilGuruList(nextList);
          }
          appendActivityLog(
            'kepegawaian',
            'Impor Excel Profil Guru',
            `${result.rows.length} guru (${mode === 'replace' ? 'ganti' : 'gabung'})`
          );
          return { added, updated, total };
        }

        case 'profil-tendik': {
          let added = 0;
          let updated = 0;
          let total = 0;
          if (mode === 'replace') {
            const nextList: ProfilTendikItem[] = result.rows.map((row, idx) => ({
              ...row,
              id: makeId('pt', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setProfilTendikList(nextList);
          } else {
            const byNip = new Map<string, number>();
            const byName = new Map<string, number>();
            const nextList = [...profilTendikList];
            nextList.forEach((item, idx) => {
              const nipKey = item.nip.trim().toLowerCase();
              if (nipKey && nipKey !== '-') byNip.set(nipKey, idx);
              byName.set(item.nama.trim().toLowerCase(), idx);
            });
            result.rows.forEach((row, idx) => {
              const nipKey = row.nip.trim().toLowerCase();
              const nameKey = row.nama.trim().toLowerCase();
              const existingIdx =
                (nipKey && nipKey !== '-' ? byNip.get(nipKey) : undefined) ??
                byName.get(nameKey);
              if (existingIdx !== undefined) {
                nextList[existingIdx] = { ...row, id: nextList[existingIdx].id };
                updated++;
              } else {
                const newIdx = nextList.length;
                if (nipKey && nipKey !== '-') byNip.set(nipKey, newIdx);
                byName.set(nameKey, newIdx);
                nextList.push({ ...row, id: makeId('pt', idx) });
                added++;
              }
            });
            total = nextList.length;
            setProfilTendikList(nextList);
          }
          appendActivityLog(
            'kepegawaian',
            'Impor Excel Profil Tendik',
            `${result.rows.length} tendik (${mode === 'replace' ? 'ganti' : 'gabung'})`
          );
          return { added, updated, total };
        }
      }
    },
    [
      daftar1SiswaList,
      daftar1GuruList,
      daftar1List,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      appendActivityLog,
    ]
  );

  const handleNavigateAfterImport = useCallback((target: ExcelImportTarget) => {
    if (
      target === 'profil-sekolah' ||
      target === 'profil-guru' ||
      target === 'profil-tendik'
    ) {
      setKepegawaianTab(target);
      setActiveView('kepegawaian');
      return;
    }
    if (target === 'daftar1-siswa') setDaftar1Category('siswa');
    else if (target === 'daftar1-guru') setDaftar1Category('guru');
    else setDaftar1Category('tendik');
    setAdministrasiTab('daftar-1');
    setActiveView('administrasi');
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilterMonth('');
    setSearchQuery('');
    setTypeFilter('semua');
  }, []);

  const handleThemeChange = useCallback(
    (nextTheme: ThemeMode) => {
      setTheme(nextTheme);
      pushToast(
        nextTheme === 'dark' ? 'Mode gelap diaktifkan.' : 'Mode terang diaktifkan.'
      );
    },
    [pushToast]
  );

  const handleAddCategory = useCallback(
    (type: TransactionType, rawName: string): boolean => {
      const cleaned = rawName.trim();
      if (!cleaned) {
        pushToast('Nama kategori tidak boleh kosong.', 'error');
        return false;
      }
      const list = categories[type];
      const exists = list.some((cat) => cat.toLowerCase() === cleaned.toLowerCase());
      if (exists) {
        pushToast(`Kategori "${cleaned}" sudah tersedia.`, 'error');
        return false;
      }
      setCategories((prev) => ({
        ...prev,
        [type]: [...prev[type], cleaned],
      }));
      pushToast(`Kategori "${cleaned}" berhasil ditambahkan.`);
      return true;
    },
    [categories, pushToast]
  );

  const handleRenameCategory = useCallback(
    (type: TransactionType, oldName: string, rawNewName: string): boolean => {
      const cleaned = rawNewName.trim();
      if (!cleaned) {
        pushToast('Nama kategori tidak boleh kosong.', 'error');
        return false;
      }
      if (cleaned === oldName) {
        return true;
      }
      const list = categories[type];
      const duplicate = list.some(
        (cat) => cat !== oldName && cat.toLowerCase() === cleaned.toLowerCase()
      );
      if (duplicate) {
        pushToast(`Kategori "${cleaned}" sudah ada.`, 'error');
        return false;
      }
      setCategories((prev) => ({
        ...prev,
        [type]: prev[type].map((cat) => (cat === oldName ? cleaned : cat)),
      }));
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.jenis === type && tx.kategori === oldName
            ? { ...tx, kategori: cleaned }
            : tx
        )
      );
      setEditingTransaction((prev) =>
        prev && prev.jenis === type && prev.kategori === oldName
          ? { ...prev, kategori: cleaned }
          : prev
      );
      pushToast(`Kategori "${oldName}" diubah menjadi "${cleaned}".`);
      return true;
    },
    [categories, pushToast]
  );

  const handleDeleteCategory = useCallback(
    (type: TransactionType, name: string): boolean => {
      if (categories[type].length <= 1) {
        pushToast('Minimal harus ada 1 kategori aktif.', 'error');
        return false;
      }
      setCategories((prev) => ({
        ...prev,
        [type]: prev[type].filter((cat) => cat !== name),
      }));
      pushToast(`Kategori "${name}" berhasil dihapus.`);
      return true;
    },
    [categories, pushToast]
  );

  const handleResetCategories = useCallback(
    (type: TransactionType) => {
      setCategories((prev) => ({
        ...prev,
        [type]: [...DEFAULT_CATEGORIES[type]],
      }));
      pushToast(
        type === 'masuk'
          ? 'Kategori pemasukan dikembalikan ke pengaturan awal.'
          : 'Kategori pengeluaran dikembalikan ke pengaturan awal.'
      );
    },
    [pushToast]
  );

  const handleAddSchool = useCallback(
    (rawName: string, nominal: number): boolean => {
      const cleaned = rawName.trim();
      if (!cleaned) {
        pushToast('Nama sekolah tidak boleh kosong.', 'error');
        return false;
      }
      if (!Number.isSafeInteger(nominal) || nominal <= 0) {
        pushToast('Besaran pembayaran koran harus lebih dari nol.', 'error');
        return false;
      }
      const key = normalizeSchoolKey(cleaned);
      const exists = schools.some((item) => normalizeSchoolKey(item.nama) === key);
      if (exists) {
        pushToast(`Sekolah "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setSchools((prev) => [...prev, { nama: cleaned, nominal }]);
      setProfilSekolahList((prev) => {
        if (prev.some((p) => normalizeSchoolKey(p.namaSekolah) === key)) return prev;
        const preset = DAFTAR1_SCHOOL_PRESETS.find(
          (p) => normalizeSchoolKey(p.namaSekolah) === key
        );
        return [
          ...prev,
          {
            id: `ps-sync-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            namaSekolah: cleaned,
            npsn: preset?.npsn ?? '',
            status: toProfilStatus(preset?.statusSekolah ?? 'N'),
            namaKepalaSekolah: '',
            nipKepalaSekolah: '',
            statusKepalaSekolah: '',
            golonganJabatan: '',
            gugus: '',
            namaPengawas: '',
            nipPengawas: '',
            alamat: '',
          },
        ];
      });
      syncSchoolInRekapKoranStorage(cleaned, cleaned, nominal, true);
      pushToast(`Data sekolah "${cleaned}" ditambahkan & disinkronkan.`);
      return true;
    },
    [schools, pushToast]
  );

  const handleUpdateSchool = useCallback(
    (oldName: string, rawNewName: string, newNominal: number): boolean => {
      const cleaned = rawNewName.trim();
      if (!cleaned) {
        pushToast('Nama sekolah tidak boleh kosong.', 'error');
        return false;
      }
      if (!Number.isSafeInteger(newNominal) || newNominal <= 0) {
        pushToast('Besaran pembayaran koran harus lebih dari nol.', 'error');
        return false;
      }
      const newKey = normalizeSchoolKey(cleaned);
      const oldKey = normalizeSchoolKey(oldName);
      const duplicate = schools.some(
        (item) =>
          item.nama !== oldName && normalizeSchoolKey(item.nama) === newKey
      );
      if (duplicate) {
        pushToast(`Sekolah "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setSchools((prev) =>
        prev.map((item) =>
          item.nama === oldName ? { nama: cleaned, nominal: newNominal } : item
        )
      );
      setProfilSekolahList((prev) =>
        prev.map((item) =>
          normalizeSchoolKey(item.namaSekolah) === oldKey
            ? { ...item, namaSekolah: cleaned }
            : item
        )
      );
      if (cleaned !== oldName) {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.jenis === 'masuk' && tx.sekolah === oldName
              ? { ...tx, sekolah: cleaned }
              : tx
          )
        );
        setEditingTransaction((prev) =>
          prev && prev.jenis === 'masuk' && prev.sekolah === oldName
            ? { ...prev, sekolah: cleaned }
            : prev
        );
        setDaftar1SiswaList((prev) =>
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          )
        );
        setDaftar1GuruList((prev) =>
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          )
        );
        setDaftar1List((prev) =>
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          )
        );
      }
      syncSchoolInRekapKoranStorage(oldName, cleaned, newNominal, true);
      pushToast(`Data sekolah "${cleaned}" diperbarui & tersinkron.`);
      return true;
    },
    [schools, pushToast]
  );

  const handleSyncSchoolFromRekap = useCallback(
    (payload: { oldName?: string; namaSekolah: string; tarifBulanan: number }) => {
      const cleaned = payload.namaSekolah.trim();
      if (!cleaned) return;
      const oldKey = normalizeSchoolKey(payload.oldName || cleaned);
      const newKey = normalizeSchoolKey(cleaned);

      setSchools((prev) => {
        let found = false;
        const next = prev.map((item) => {
          const key = normalizeSchoolKey(item.nama);
          if (key !== oldKey && key !== newKey) return item;
          found = true;
          return { nama: cleaned, nominal: payload.tarifBulanan };
        });
        if (!found) {
          next.push({ nama: cleaned, nominal: payload.tarifBulanan });
        }
        return next;
      });

      setProfilSekolahList((prev) => {
        let found = false;
        const next = prev.map((item) => {
          const key = normalizeSchoolKey(item.namaSekolah);
          if (key !== oldKey && key !== newKey) return item;
          found = true;
          return { ...item, namaSekolah: cleaned };
        });
        if (!found) {
          const preset = DAFTAR1_SCHOOL_PRESETS.find(
            (p) => normalizeSchoolKey(p.namaSekolah) === newKey
          );
          next.push({
            id: `ps-sync-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            namaSekolah: cleaned,
            npsn: preset?.npsn ?? '',
            status: toProfilStatus(preset?.statusSekolah ?? 'N'),
            namaKepalaSekolah: '',
            nipKepalaSekolah: '',
            statusKepalaSekolah: '',
            golonganJabatan: '',
            gugus: '',
            namaPengawas: '',
            nipPengawas: '',
            alamat: '',
          });
        }
        return next;
      });

      if (payload.oldName && oldKey !== newKey) {
        setDaftar1SiswaList((prev) =>
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          )
        );
        setDaftar1GuruList((prev) =>
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          )
        );
        setDaftar1List((prev) =>
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          )
        );
      }
    },
    []
  );

  const handleDeleteSchool = useCallback(
    (nama: string) => {
      setSchools((prev) => prev.filter((item) => item.nama !== nama));
      pushToast(`Data sekolah "${nama}" berhasil dihapus.`);
    },
    [pushToast]
  );

  const handleSyncMasterSchools = useCallback(() => {
    const byKey = new Map<string, number>();
    const nextList = schools.map((item, idx) => {
      byKey.set(item.nama.trim().toLowerCase(), idx);
      return { ...item };
    });

    let added = 0;
    let updated = 0;

    for (const refItem of MASTER_KORAN_SEKOLAH) {
      const key = refItem.nama.trim().toLowerCase();
      const existingIdx = byKey.get(key);
      if (existingIdx !== undefined) {
        if (nextList[existingIdx].nominal !== refItem.nominal) {
          nextList[existingIdx] = { nama: refItem.nama, nominal: refItem.nominal };
          updated++;
        }
      } else {
        byKey.set(key, nextList.length);
        nextList.push({ ...refItem });
        added++;
      }
    }

    if (added === 0 && updated === 0) {
      pushToast('Data sekolah dan besaran koran sudah sesuai referensi.');
      return;
    }

    setSchools(nextList);
    pushToast(
      `Data referensi sekolah dimuat (${added} ditambahkan, ${updated} diperbarui).`
    );
  }, [schools, pushToast]);

  const handleAddMedia = useCallback(
    (rawName: string, nominal: number): boolean => {
      const cleaned = rawName.trim();
      if (!cleaned) {
        pushToast('Nama media tidak boleh kosong.', 'error');
        return false;
      }
      if (!Number.isSafeInteger(nominal) || nominal <= 0) {
        pushToast('Besaran pembayaran koran harus lebih dari nol.', 'error');
        return false;
      }
      const exists = mediaList.some(
        (item) => item.nama.toLowerCase() === cleaned.toLowerCase()
      );
      if (exists) {
        pushToast(`Media "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setMediaList((prev) => [...prev, { nama: cleaned, nominal }]);
      pushToast(`Data media "${cleaned}" berhasil ditambahkan.`);
      return true;
    },
    [mediaList, pushToast]
  );

  const handleUpdateMedia = useCallback(
    (oldName: string, rawNewName: string, newNominal: number): boolean => {
      const cleaned = rawNewName.trim();
      if (!cleaned) {
        pushToast('Nama media tidak boleh kosong.', 'error');
        return false;
      }
      if (!Number.isSafeInteger(newNominal) || newNominal <= 0) {
        pushToast('Besaran pembayaran koran harus lebih dari nol.', 'error');
        return false;
      }
      const duplicate = mediaList.some(
        (item) =>
          item.nama !== oldName && item.nama.toLowerCase() === cleaned.toLowerCase()
      );
      if (duplicate) {
        pushToast(`Media "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setMediaList((prev) =>
        prev.map((item) =>
          item.nama === oldName ? { nama: cleaned, nominal: newNominal } : item
        )
      );
      if (cleaned !== oldName) {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.jenis === 'keluar' && tx.media === oldName
              ? { ...tx, media: cleaned }
              : tx
          )
        );
        setEditingTransaction((prev) =>
          prev && prev.jenis === 'keluar' && prev.media === oldName
            ? { ...prev, media: cleaned }
            : prev
        );
      }
      pushToast(`Data media "${cleaned}" berhasil diperbarui.`);
      return true;
    },
    [mediaList, pushToast]
  );

  const handleDeleteMedia = useCallback(
    (nama: string) => {
      setMediaList((prev) => prev.filter((item) => item.nama !== nama));
      pushToast(`Data media "${nama}" berhasil dihapus.`);
    },
    [pushToast]
  );

  if (!isLoggedIn) {
    return (
      <>
        <ToastRegion toasts={toasts} />
        <LoginScreen
          onLoginSuccess={handleLoginSuccess}
          onNotify={pushToast}
        />
      </>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col text-[#18261E] dark:text-[#ECF4EF] transition-colors overflow-x-clip">
      {/* Latar Belakang Atmosferik Bambu Elegan */}
      <BambooBackdrop target="page" />

      <TopBar
        theme={theme}
        activeView={activeView}
        administrasiTab={administrasiTab}
        kepegawaianTab={kepegawaianTab}
        keuanganTab={keuanganTab}
        settingsTab={settingsTab}
        onNavigate={setActiveView}
        onSelectAdministrasiTab={(tab) => {
          setActiveView('administrasi');
          setAdministrasiTab(tab);
        }}
        onSelectKepegawaianTab={(tab) => {
          setActiveView('kepegawaian');
          setKepegawaianTab(tab);
        }}
        onSelectKeuanganTab={(tab) => {
          setActiveView('keuangan');
          setKeuanganTab(tab);
        }}
        onSelectSettingsTab={(tab) => {
          setActiveView('pengaturan');
          setSettingsTab(tab);
        }}
        onNavigateHome={() => setActiveView('dashboard')}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onToggleTheme={() =>
          handleThemeChange(theme === 'dark' ? 'light' : 'dark')
        }
        onLogout={handleLogout}
        onNotify={pushToast}
      />

      <div className="relative flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print-container">
        {/* Drawer Navigasi Seluler (< lg) */}
        <LeftSidebar
          activeView={activeView}
          administrasiTab={administrasiTab}
          kepegawaianTab={kepegawaianTab}
          keuanganTab={keuanganTab}
          settingsTab={settingsTab}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onNavigate={setActiveView}
          onSelectAdministrasiTab={(tab) => {
            setActiveView('administrasi');
            setAdministrasiTab(tab);
          }}
          onSelectKepegawaianTab={(tab) => {
            setActiveView('kepegawaian');
            setKepegawaianTab(tab);
          }}
          onSelectKeuanganTab={(tab) => {
            setActiveView('keuangan');
            setKeuanganTab(tab);
          }}
          onSelectSettingsTab={(tab) => {
            setActiveView('pengaturan');
            setSettingsTab(tab);
          }}
          onLogout={handleLogout}
          onNotify={pushToast}
        />

        <main className="w-full min-w-0 space-y-6 print-container">
          {backupEvaluation.shouldShowBanner && (
            <section
              aria-label="Pengingat Cadangan Data"
              className={`no-print glass-panel rounded-2xl px-4 sm:px-5 py-3.5 border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                backupEvaluation.storage.isCritical
                  ? 'border-rose-300/80 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-950/35'
                  : 'border-amber-300/80 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/30'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    backupEvaluation.storage.isCritical
                      ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                      : 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {backupEvaluation.storage.isCritical ? (
                    <AlertTriangle className="w-4.5 h-4.5" aria-hidden="true" />
                  ) : (
                    <BellRing className="w-4.5 h-4.5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-black dark:text-white">
                    {backupEvaluation.isStorageHigh
                      ? `Kapasitas penyimpanan browser mencapai ${backupEvaluation.storage.percent}% (${backupEvaluation.storage.usedKb} KB / ${backupEvaluation.storage.quotaKb} KB)`
                      : backupEvaluation.daysSinceLastBackup === null
                        ? 'Anda belum pernah membuat cadangan data (.json)'
                        : `Sudah ${backupEvaluation.daysSinceLastBackup} hari sejak cadangan data terakhir`}
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {backupEvaluation.lastBackupAt
                      ? `Cadangan terakhir: ${new Date(backupEvaluation.lastBackupAt).toLocaleString('id-ID')}. `
                      : ''}
                    Ekspor file JSON ke penyimpanan laptop agar seluruh data keuangan, kepegawaian, dan Daftar 1 tetap aman.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportDatabaseBackup}
                  className="min-h-[36px] px-3.5 py-1.5 glass-btn-primary text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh Cadangan (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('pengaturan')}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-medium text-black dark:text-white"
                >
                  Atur Pengingat
                </button>
                <button
                  type="button"
                  onClick={handleSnoozeBackupReminder}
                  className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nanti (24 Jam)</span>
                </button>
              </div>
            </section>
          )}

          {activeView === 'dashboard' && (
            <DashboardView
              transactions={transactions}
              schools={schools}
              mediaList={mediaList}
              suratList={suratList}
              daftar1List={daftar1List}
              daftar1SiswaList={daftar1SiswaList}
              daftar1GuruList={daftar1GuruList}
              profilSekolahList={profilSekolahList}
              profilGuruList={profilGuruList}
              profilTendikList={profilTendikList}
              agendaList={agendaList}
              activityLogs={activityLogs}
              dashboardNotes={dashboardNotes}
              onSaveAgenda={handleSaveAgenda}
              onToggleAgenda={handleToggleAgenda}
              onDeleteAgenda={handleDeleteAgenda}
              onClearActivityLogs={handleClearActivityLogs}
              onSaveNote={handleSaveDashboardNote}
              onTogglePinNote={handleTogglePinDashboardNote}
              onDeleteNote={handleDeleteDashboardNote}
              onOpenKeuangan={(tab) => {
                setActiveView('keuangan');
                setKeuanganTab(tab);
              }}
              onOpenAdministrasi={(tab) => {
                setActiveView('administrasi');
                setAdministrasiTab(tab);
              }}
              onOpenKepegawaian={(tab) => {
                setActiveView('kepegawaian');
                setKepegawaianTab(tab);
              }}
              onStartRecording={handleFocusNewForm}
              onNotify={pushToast}
            />
          )}

          {activeView === 'administrasi' && (
            <AdministrasiView
              activeTab={administrasiTab}
              onTabChange={setAdministrasiTab}
              schools={schools}
              profilSekolahList={profilSekolahList}
              mediaList={mediaList}
              suratList={suratList}
              daftar1List={daftar1List}
              daftar1SiswaList={daftar1SiswaList}
              daftar1GuruList={daftar1GuruList}
              onSaveSurat={handleSaveSurat}
              onDeleteSurat={handleDeleteSurat}
              onSaveDaftar1={handleSaveDaftar1}
              onDeleteDaftar1={handleDeleteDaftar1}
              onSaveDaftar1Siswa={handleSaveDaftar1Siswa}
              onDeleteDaftar1Siswa={handleDeleteDaftar1Siswa}
              onSaveDaftar1Guru={handleSaveDaftar1Guru}
              onDeleteDaftar1Guru={handleDeleteDaftar1Guru}
              onImportSchoolsToDaftar1={handleImportSchoolsToDaftar1}
              onLoadDaftar1Template={handleLoadDaftar1Template}
              onCopyDaftar1PreviousMonth={handleCopyDaftar1PreviousMonth}
              onNotify={pushToast}
              daftar1Category={daftar1Category}
              onDaftar1CategoryChange={setDaftar1Category}
            />
          )}

          {activeView === 'kepegawaian' && (
            <KepegawaianView
              activeTab={kepegawaianTab}
              onTabChange={setKepegawaianTab}
              schools={schools}
              profilSekolahList={profilSekolahList}
              profilGuruList={profilGuruList}
              profilTendikList={profilTendikList}
              onSaveProfilSekolah={handleSaveProfilSekolah}
              onDeleteProfilSekolah={handleDeleteProfilSekolah}
              onLoadPresetSekolah={handleLoadPresetSekolah}
              onSaveProfilGuru={handleSaveProfilGuru}
              onDeleteProfilGuru={handleDeleteProfilGuru}
              onSaveProfilTendik={handleSaveProfilTendik}
              onDeleteProfilTendik={handleDeleteProfilTendik}
              onNotify={pushToast}
            />
          )}

          {activeView === 'keuangan' && (
            <KeuanganView
              activeTab={keuanganTab}
              onTabChange={setKeuanganTab}
              transactions={transactions}
              filteredTransactions={filteredTransactions}
              categories={categories}
              schools={schools}
              profilSekolahList={profilSekolahList}
              daftar1SchoolNames={daftar1SchoolNames}
              mediaList={mediaList}
              editingTransaction={editingTransaction}
              descriptionInputRef={descriptionInputRef}
              filterMonth={filterMonth}
              searchQuery={searchQuery}
              typeFilter={typeFilter}
              onFilterMonthChange={setFilterMonth}
              onSearchQueryChange={setSearchQuery}
              onTypeFilterChange={setTypeFilter}
              onResetFilters={handleResetFilters}
              onSaveTransaction={handleSaveTransaction}
              onCancelEdit={() => setEditingTransaction(null)}
              onValidationError={(msg) => pushToast(msg, 'error')}
              onNotify={pushToast}
              onEditSelect={handleEditSelect}
              onDeleteTransaction={(tx) =>
                setConfirmState({ kind: 'single', transaction: tx })
              }
              onDeleteAllTransactions={() => {
                if (transactions.length === 0) {
                  pushToast('Tidak ada data untuk dihapus.', 'error');
                  return;
                }
                setConfirmState({ kind: 'all' });
              }}
              onExportCsv={(items, month) => handleExportCsv(items, month)}
              onFocusNewForm={handleFocusNewForm}
              onAddCategory={handleAddCategory}
              onRenameCategory={handleRenameCategory}
              onDeleteCategory={handleDeleteCategory}
              onResetCategories={handleResetCategories}
              onAddSchool={handleAddSchool}
              onUpdateSchool={handleUpdateSchool}
              onDeleteSchool={handleDeleteSchool}
              onSyncMasterSchools={handleSyncMasterSchools}
              onSyncSchoolMaster={handleSyncSchoolFromRekap}
              onAddMedia={handleAddMedia}
              onUpdateMedia={handleUpdateMedia}
              onDeleteMedia={handleDeleteMedia}
            />
          )}

          {activeView === 'pengaturan' && (
            <SettingsView
              theme={theme}
              schoolCount={schools.length}
              mediaCount={mediaList.length}
              onThemeChange={handleThemeChange}
              transactionCount={transactions.length}
              boundFileName={boundFileName}
              lastFileSyncAt={lastFileSyncAt}
              lastManualBackupAt={backupMeta.lastManualBackupAt}
              backupReminderInterval={backupMeta.intervalDays}
              onChangeBackupReminderInterval={handleChangeBackupReminderInterval}
              storageUsage={backupEvaluation.storage}
              onBindLocalFile={handleBindLocalFile}
              onSyncNow={handleSyncLocalFileNow}
              onUnbindLocalFile={handleUnbindLocalFile}
              onExportBackup={handleExportDatabaseBackup}
              onRestoreBackup={handleRestoreDatabaseBackup}
              excelCounts={{
                daftar1Siswa: daftar1SiswaList.length,
                daftar1Guru: daftar1GuruList.length,
                daftar1Tendik: daftar1List.length,
                profilSekolah: profilSekolahList.length,
                profilGuru: profilGuruList.length,
                profilTendik: profilTendikList.length,
              }}
              onImportExcelComplete={handleImportExcelComplete}
              onNavigateAfterImport={handleNavigateAfterImport}
              activeTab={settingsTab}
              onTabChange={setSettingsTab}
              onNavigateGuideRoute={(route: GuideTargetRoute) => {
                if (route.view === 'dashboard') {
                  setActiveView('dashboard');
                } else if (route.view === 'administrasi') {
                  setActiveView('administrasi');
                  setAdministrasiTab(route.tab);
                } else if (route.view === 'kepegawaian') {
                  setActiveView('kepegawaian');
                  setKepegawaianTab(route.tab);
                } else if (route.view === 'keuangan') {
                  setActiveView('keuangan');
                  setKeuanganTab(route.tab);
                } else if (route.view === 'pengaturan') {
                  setActiveView('pengaturan');
                  setSettingsTab(route.tab);
                }
              }}
              onNotify={pushToast}
            />
          )}
        </main>
      </div>

      <ConfirmDialog
        open={confirmState !== null}
        title={
          confirmState?.kind === 'all' ? 'Hapus Semua Data?' : 'Hapus Transaksi?'
        }
        message={
          confirmState?.kind === 'all'
            ? 'Seluruh catatan keuangan yang tersimpan di peramban ini akan dihapus permanen.'
            : `Transaksi "${confirmState?.transaction.keterangan ?? ''}" akan dihapus dan tidak dapat dikembalikan.`
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmState(null)}
      />

      <ToastRegion toasts={toasts} />
      <OfflineIndicator />
    </div>
  );
}
