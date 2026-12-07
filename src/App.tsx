import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdministrasiView } from './components/AdministrasiView';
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
  type KepegawaianTab,
  type KeuanganTab,
  type MediaItem,
  type ProfilGuruItem,
  type ProfilSekolahItem,
  type ProfilTendikItem,
  type SchoolItem,
  type SuratItem,
  type ThemeMode,
  type Transaction,
  type TransactionType,
  type TypeFilter,
} from './types/finance';
import { exportTransactionsToCsv } from './utils/csv';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  DAFTAR1_SCHOOL_PRESETS,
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
import { MASTER_KORAN_SEKOLAH } from './utils/masterKoranSekolah';
import {
  loadActivityLogs,
  loadAgendaList,
  loadCategories,
  loadDaftar1GuruList,
  loadDaftar1List,
  loadDaftar1SiswaList,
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
    if (tab === 'profil-guru' || tab === 'profil-tendik') return tab;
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

  const descriptionInputRef = useRef<HTMLInputElement | null>(null);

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
    theme,
    pushToast,
  ]);

  const handleUnbindLocalFile = useCallback(async () => {
    await unbindLocalDatabaseFile();
    setBoundFileName(null);
    setLastFileSyncAt(null);
    pushToast('Tautan file database laptop dilepas.');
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
      theme,
    });
    exportDatabaseToJsonFile(snapshot);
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
    (category: Daftar1Category) => {
      if (schools.length === 0) {
        pushToast('Belum ada data sekolah yang terdaftar.', 'error');
        return;
      }
      if (category === 'siswa') {
        const existingNames = new Set(
          daftar1SiswaList.map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const toAdd: Daftar1SiswaItem[] = schools
          .filter((s) => !existingNames.has(s.nama.toLowerCase().trim()))
          .map((s, idx) => {
            const preset = DAFTAR1_SCHOOL_PRESETS.find(
              (p) => p.namaSekolah.toLowerCase() === s.nama.toLowerCase().trim()
            );
            return {
              id: `d1s-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              ...createEmptyDaftar1SiswaPayload(
                s.nama,
                preset?.statusSekolah ?? 'N',
                preset?.npsn ?? '',
                '',
                preset?.thPendirian ?? ''
              ),
            };
          });
        if (toAdd.length === 0) {
          pushToast('Semua sekolah terdaftar sudah ada di Daftar 1 Siswa.');
          return;
        }
        setDaftar1SiswaList((prev) => [...prev, ...toAdd]);
        appendActivityLog('daftar-1', 'Impor Sekolah ke Daftar 1 Siswa', `${toAdd.length} sekolah`);
        pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Siswa.`);
        return;
      }

      if (category === 'guru') {
        const existingNames = new Set(
          daftar1GuruList.map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const toAdd: Daftar1GuruItem[] = schools
          .filter((s) => !existingNames.has(s.nama.toLowerCase().trim()))
          .map((s, idx) => {
            const preset = DAFTAR1_SCHOOL_PRESETS.find(
              (p) => p.namaSekolah.toLowerCase() === s.nama.toLowerCase().trim()
            );
            return {
              id: `d1-guru-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              ...createEmptyDaftar1GuruPayload(
                s.nama,
                preset?.statusSekolah ?? 'N',
                preset?.npsn ?? ''
              ),
            };
          });
        if (toAdd.length === 0) {
          pushToast('Semua sekolah terdaftar sudah ada di Daftar 1 Guru.');
          return;
        }
        setDaftar1GuruList((prev) => [...prev, ...toAdd]);
        appendActivityLog('daftar-1', 'Impor Sekolah ke Daftar 1 Guru', `${toAdd.length} sekolah`);
        pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Guru.`);
        return;
      }

      const existingNames = new Set(
        daftar1List.map((item) => item.namaSekolah.toLowerCase().trim())
      );
      const toAdd: Daftar1Item[] = schools
        .filter((s) => !existingNames.has(s.nama.toLowerCase().trim()))
        .map((s, idx) => {
          const preset = DAFTAR1_SCHOOL_PRESETS.find(
            (p) => p.namaSekolah.toLowerCase() === s.nama.toLowerCase().trim()
          );
          return {
            id: `d1-tendik-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
            ...createEmptyDaftar1Payload(
              s.nama,
              preset?.statusSekolah ?? 'N',
              preset?.npsn ?? ''
            ),
          };
        });

      if (toAdd.length === 0) {
        pushToast('Semua sekolah terdaftar sudah ada di tabel.');
        return;
      }

      setDaftar1List((prev) => [...prev, ...toAdd]);
      appendActivityLog('daftar-1', 'Impor Sekolah ke Daftar 1 Tendik', `${toAdd.length} sekolah`);
      pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1.`);
    },
    [schools, daftar1SiswaList, daftar1GuruList, daftar1List, appendActivityLog, pushToast]
  );

  const handleLoadDaftar1Template = useCallback(
    (category: Daftar1Category) => {
      if (category === 'siswa') {
        const existingNames = new Set(
          daftar1SiswaList.map((item) => item.namaSekolah.toLowerCase().trim())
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
            preset.thPendirian
          ),
        }));
        if (toAdd.length === 0) {
          pushToast('Seluruh 29 sekolah sesuai Format Daftar 1 Siswa sudah ada di tabel.');
          return;
        }
        setDaftar1SiswaList((prev) => [...prev, ...toAdd]);
        appendActivityLog('daftar-1', 'Muat Template Daftar 1 Siswa', `${toAdd.length} sekolah`);
        pushToast(`${toAdd.length} sekolah Format Daftar 1 Siswa berhasil dimuat.`);
        return;
      }

      if (category === 'guru') {
        const existingNames = new Set(
          daftar1GuruList.map((item) => item.namaSekolah.toLowerCase().trim())
        );
        const toAdd: Daftar1GuruItem[] = DAFTAR1_SCHOOL_PRESETS.filter(
          (preset) => !existingNames.has(preset.namaSekolah.toLowerCase())
        ).map((preset, idx) => ({
          id: `d1g-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
          ...createEmptyDaftar1GuruPayload(
            preset.namaSekolah,
            preset.statusSekolah,
            preset.npsn
          ),
        }));
        if (toAdd.length === 0) {
          pushToast('Seluruh 29 sekolah sesuai Format Daftar 1 Guru sudah ada di tabel.');
          return;
        }
        setDaftar1GuruList((prev) => [...prev, ...toAdd]);
        appendActivityLog('daftar-1', 'Muat Template Daftar 1 Guru', `${toAdd.length} sekolah`);
        pushToast(`${toAdd.length} sekolah Format Daftar 1 Guru berhasil dimuat.`);
        return;
      }

      const existingNames = new Set(
        daftar1List.map((item) => item.namaSekolah.toLowerCase().trim())
      );
      const toAdd: Daftar1Item[] = DAFTAR1_SCHOOL_PRESETS.filter(
        (preset) => !existingNames.has(preset.namaSekolah.toLowerCase())
      ).map((preset, idx) => ({
        id: `d1-tendik-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
        ...createEmptyDaftar1Payload(
          preset.namaSekolah,
          preset.statusSekolah,
          preset.npsn
        ),
      }));

      if (toAdd.length === 0) {
        pushToast('Seluruh 29 sekolah sesuai Format Daftar 1 sudah ada di tabel.');
        return;
      }

      setDaftar1List((prev) => [...prev, ...toAdd]);
      appendActivityLog('daftar-1', 'Muat Template Daftar 1 Tendik', `${toAdd.length} sekolah`);
      pushToast(`${toAdd.length} sekolah sesuai Format Daftar 1 berhasil dimuat.`);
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

  const handleSaveProfilSekolah = useCallback(
    (payload: Omit<ProfilSekolahItem, 'id'>, editId?: string) => {
      if (editId) {
        setProfilSekolahList((prev) =>
          prev.map((item) => (item.id === editId ? { ...payload, id: editId } : item))
        );
        appendActivityLog('kepegawaian', 'Perbarui Profil Sekolah', payload.namaSekolah);
        pushToast('Profil sekolah berhasil diperbarui.');
      } else {
        const created: ProfilSekolahItem = {
          ...payload,
          id: `ps-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilSekolahList((prev) => [...prev, created]);
        appendActivityLog('kepegawaian', 'Tambah Profil Sekolah', payload.namaSekolah);
        pushToast('Profil sekolah berhasil ditambahkan.');
      }
    },
    [appendActivityLog, pushToast]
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
      const exists = schools.some(
        (item) => item.nama.toLowerCase() === cleaned.toLowerCase()
      );
      if (exists) {
        pushToast(`Sekolah "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setSchools((prev) => [...prev, { nama: cleaned, nominal }]);
      pushToast(`Data sekolah "${cleaned}" berhasil ditambahkan.`);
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
      const duplicate = schools.some(
        (item) =>
          item.nama !== oldName && item.nama.toLowerCase() === cleaned.toLowerCase()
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
      }
      pushToast(`Data sekolah "${cleaned}" berhasil diperbarui.`);
      return true;
    },
    [schools, pushToast]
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
    <div className="relative min-h-screen flex flex-col bg-[#EAF1FA] dark:bg-[#060B18] text-black dark:text-white transition-colors overflow-x-clip">
      {/* Ambient Liquid Glass Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden no-print"
      >
        <div className="absolute -top-36 -left-32 w-[560px] h-[560px] rounded-full bg-blue-300/40 dark:bg-blue-600/20 blur-[110px]" />
        <div className="absolute top-1/4 -right-40 w-[520px] h-[520px] rounded-full bg-sky-200/55 dark:bg-indigo-600/18 blur-[120px]" />
        <div className="absolute -bottom-40 left-1/3 w-[600px] h-[520px] rounded-full bg-indigo-200/40 dark:bg-sky-500/14 blur-[130px]" />
      </div>

      <TopBar
        theme={theme}
        activeView={activeView}
        administrasiTab={administrasiTab}
        kepegawaianTab={kepegawaianTab}
        keuanganTab={keuanganTab}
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
        onNavigateHome={() => setActiveView('dashboard')}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onToggleTheme={() =>
          handleThemeChange(theme === 'dark' ? 'light' : 'dark')
        }
        onLogout={handleLogout}
        onNotify={pushToast}
      />

      <div className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print-container">
        {/* Drawer Navigasi Seluler (< lg) */}
        <LeftSidebar
          activeView={activeView}
          administrasiTab={administrasiTab}
          kepegawaianTab={kepegawaianTab}
          keuanganTab={keuanganTab}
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
          onLogout={handleLogout}
          onNotify={pushToast}
        />

        <main className="w-full min-w-0 space-y-6 print-container">
          {activeView === 'dashboard' && (
            <DashboardView
              transactions={transactions}
              schools={schools}
              mediaList={mediaList}
              suratList={suratList}
              daftar1List={daftar1List}
              daftar1SiswaList={daftar1SiswaList}
              daftar1GuruList={daftar1GuruList}
              agendaList={agendaList}
              activityLogs={activityLogs}
              onSaveAgenda={handleSaveAgenda}
              onToggleAgenda={handleToggleAgenda}
              onDeleteAgenda={handleDeleteAgenda}
              onClearActivityLogs={handleClearActivityLogs}
              onOpenKeuangan={(tab) => {
                setActiveView('keuangan');
                setKeuanganTab(tab);
              }}
              onOpenAdministrasi={(tab) => {
                setActiveView('administrasi');
                setAdministrasiTab(tab);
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
