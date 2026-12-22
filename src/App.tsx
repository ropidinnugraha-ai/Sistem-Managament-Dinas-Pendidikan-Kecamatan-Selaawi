import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BellRing, Clock, Download, Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { installGlobalModalIsolation } from './utils/modalIsolation';
import { BambooBackdrop } from './components/BambooBackdrop';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FirstLoginCredentialsModal } from './components/FirstLoginCredentialsModal';
import { LeftSidebar } from './components/LeftSidebar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OfflineSyncModal } from './components/OfflineSyncModal';
import { buildPreviewSchoolOptions } from './components/SchoolPreviewControl';
import { SessionExpiredModal } from './components/SessionExpiredModal';
import type { WorkspaceAccessRole } from './components/SettingsView';
import { ToastRegion, type ToastItem } from './components/ToastRegion';
import { TopBar } from './components/TopBar';
import { ViewLoadingFallback } from './components/ViewLoadingFallback';
import { LoginScreen } from './components/LoginScreen';
import { useAdminRowSync } from './hooks/useAdminRowSync';
import { useDirectionalSlide } from './hooks/useDirectionalSlide';
import {
  applyMergedAdminDataset,
  applySingleRemoteAdminRow,
  type AdminDatasetSetters,
} from './utils/appDatasetHelpers';

const DashboardView = lazy(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const AdministrasiView = lazy(() =>
  import('./components/AdministrasiView').then((m) => ({ default: m.AdministrasiView }))
);
const KepegawaianView = lazy(() =>
  import('./components/KepegawaianView').then((m) => ({ default: m.KepegawaianView }))
);
const KeuanganView = lazy(() =>
  import('./components/KeuanganView').then((m) => ({ default: m.KeuanganView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
import {
  SESSION_IDLE_TIMEOUT_MS,
  clearSessionLastActivity,
  ensureDefaultAccountsInitialized,
  getAccountById,
  getActiveSessionAccount,
  getSessionLastActivity,
  isSessionIdleExpired,
  setActiveSessionAccount,
  syncSchoolAccountsWithProfilSekolah,
  touchSessionLastActivity,
  type LocalAuthAccount,
} from './utils/authStorage';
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
  type RapatItem,
  type SchoolItem,
  type SettingsTab,
  type SuratItem,
  type ThemeMode,
  type Transaction,
  type TransactionType,
  type TypeFilter,
} from './types/finance';
import type { GuideTargetRoute } from './utils/userGuideRegistry';
import { collectUnifiedAsnRecords } from './utils/asnCalculations';
import { exportTransactionsToCsv } from './utils/csv';
import {
  createEmptyDaftar1GuruPayload,
  createEmptyDaftar1Payload,
  createEmptyDaftar1SiswaPayload,
  DAFTAR1_SCHOOL_PRESETS,
  getDefaultBulanTahun,
  getPreviousBulanTahun,
  matchesDaftar1Period,
  sortDaftar1ItemsBySchool,
} from './utils/daftar1Template';
import type {
  ExcelImportMode,
  ExcelImportResult,
  ExcelImportTarget,
} from './utils/excelImport';
import { formatRupiah, getTodayIso } from './utils/formatters';
import {
  bindNewLocalDatabaseFile,
  buildDatabaseSnapshot,
  exportDatabaseToJsonFile,
  hydrateDatabaseFromIndexedDB,
  openAndBindExistingLocalDatabaseFile,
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
  persistRapatListToDB,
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
  MONTH_KEYS,
  REKAP_KORAN_UPDATED_EVENT,
  applyRekapKoranStatesFromBackup,
  buildSchoolPaymentRecordsForSchool,
  canonicalizeMediaName,
  doesTextMatchSchoolName,
  loadAllRekapKoranStates,
  loadRekapKoranState,
  loadRekapKoranStateForYear,
  saveRekapKoranState,
  sortMediaItems,
  sortPembayaranKoranRows,
  sortPenerimaanSdRows,
  syncSchoolInRekapKoranStorage,
  type RekapPemasukanItem,
  type RekapPembayaranKoranRow,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
  type SchoolPaymentRecord,
} from './utils/rekapKoranStorage';
import {
  canonicalizeSchoolName,
  matchesScopedSchool,
  normalizeSchoolKey,
  sortByCanonicalSchool,
  sortSchoolItems,
  toDaftar1Status,
  toProfilStatus,
} from './utils/schoolMasterSync';
import {
  applySurfaceAppearance,
  loadActivityLogs,
  loadAgendaList,
  loadCategories,
  loadClockFormat,
  loadCustomTitle,
  loadDaftar1GuruList,
  loadDaftar1List,
  loadDaftar1SiswaList,
  loadDashboardNotes,
  loadMedia,
  loadProfilGuruList,
  loadProfilSekolahList,
  loadProfilTendikList,
  loadRapatList,
  loadSchools,
  loadSuratList,
  loadTheme,
  loadTransactions,
  saveClockFormat,
  saveCustomTitle,
  saveTheme,
} from './utils/storage';
import { isSupabaseConfigured } from './utils/supabaseClient';
import {
  completeSupabasePasswordRecovery,
  extractSupabaseUserId,
  fetchCloudBackup,
  getCurrentSupabaseSessionAccount,
  getLastCloudSyncAt,
  getLastLocalMutationAt,
  getLastSyncedCloudUserId,
  getOrCreateDeviceSyncToken,
  markLocalMutationNow,
  pushCloudBackup,
  setLastCloudSyncAt,
  setLastSyncedCloudUserId,
  signOutSupabase,
  subscribeCloudBackupRealtime,
  subscribeSupabaseAuthChange,
} from './utils/supabaseSync';
import {
  cancelPendingSchoolChangeRequest,
  fetchCloudDaftar1Data,
  fetchCloudKepegawaianData,
  fetchCloudRapatData,
  fetchCloudSchoolPaymentRecords,
  fetchSchoolChangeRequests,
  flushOfflineSchoolRequests,
  markCloudPasswordUpdated,
  resolveCloudAccountAccess,
  reviewSchoolChangeRequest,
  reviewSchoolChangeRequestsBatch,
  submitSchoolChangeRequest,
  subscribeCloudDaftar1Realtime,
  subscribeCloudKepegawaianRealtime,
  subscribeCloudRapatRealtime,
  subscribeCloudSchoolPaymentsRealtime,
  subscribeSchoolChangeRequestsRealtime,
  syncAdminDaftar1ToCloud,
  syncAdminKepegawaianToCloud,
  syncAdminRapatToCloud,
  syncAdminSchoolPaymentsToCloud,
  type CloudAccountResolution,
  type SchoolChangeRequestRow,
} from './utils/supabaseMultiSchool';
import {
  OFFLINE_QUEUE_UPDATED_EVENT,
  clearAdminOfflineDirty,
  getAdminOfflineDirty,
  isLikelyNetworkError,
  listOfflineRequests,
  markAdminOfflineDirty,
  type QueuedSchoolRequest,
} from './utils/offlineSyncQueue';


type ConfirmState =
  | { kind: 'single'; transaction: Transaction }
  | { kind: 'all' }
  | null;

export default function App() {
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [currentAccount, setCurrentAccount] = useState<LocalAuthAccount | null>(null);
  const [showFirstLoginCredModal, setShowFirstLoginCredModal] = useState<boolean>(false);
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());
  const lastActivityWriteRef = useRef<number>(0);
  const idleExpireHandledRef = useRef<boolean>(false);

  useEffect(() => installGlobalModalIsolation(), []);

  const workspaceRole: WorkspaceAccessRole = currentAccount
    ? currentAccount.role === 'admin'
      ? 'admin'
      : 'operator'
    : 'unauthorized';

  const assignedSchool: string | null = useMemo(() => {
    if (!currentAccount) return null;
    if (currentAccount.role === 'admin') return null;
    const localSchool = currentAccount.assignedSchool?.trim();
    return localSchool || null;
  }, [currentAccount]);

  const [previewSchool, setPreviewSchool] = useState<string | null>(null);
  const prePreviewNavRef = useRef<{
    view: ActiveView;
    administrasiTab: AdministrasiTab;
    kepegawaianTab: KepegawaianTab;
    keuanganTab: KeuanganTab;
    settingsTab: SettingsTab;
  } | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>(() => loadTransactions());
  const [categories, setCategories] = useState<CategoryConfig>(() => loadCategories());
  const [schools, setSchools] = useState<SchoolItem[]>(() => loadSchools());
  const [mediaList, setMediaList] = useState<MediaItem[]>(() => loadMedia());
  const [suratList, setSuratList] = useState<SuratItem[]>(() => loadSuratList());
  const [rapatList, setRapatList] = useState<RapatItem[]>(() => loadRapatList());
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
    if (typeof window === 'undefined') return 'dashboard';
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
  const viewSlideClass = useDirectionalSlide(
    activeView,
    ['dashboard', 'administrasi', 'kepegawaian', 'keuangan', 'pengaturan'] as const,
    'view'
  );
  const [administrasiTab, setAdministrasiTab] = useState<AdministrasiTab>(() => {
    if (typeof window === 'undefined') return 'surat';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'daftar-1' || tab === 'rapat' || tab === 'rekap-pembayaran') return tab;
    return 'surat';
  });
  const [daftar1Category, setDaftar1Category] = useState<Daftar1Category>('siswa');
  const [kepegawaianTab, setKepegawaianTab] = useState<KepegawaianTab>(() => {
    if (typeof window === 'undefined') return 'profil-sekolah';
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (
      tab === 'profil-guru' ||
      tab === 'profil-tendik' ||
      tab === 'masa-pensiun' ||
      tab === 'persetujuan-data'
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

  const supabaseConfigured = isSupabaseConfigured();
  const cloudUserId = extractSupabaseUserId(currentAccount);
  const cloudUserEmail = cloudUserId
    ? currentAccount?.email || currentAccount?.username || null
    : null;
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [lastCloudSyncAt, setLastCloudSyncAtState] = useState<string | null>(() =>
    getLastCloudSyncAt()
  );
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [cloudAccess, setCloudAccess] = useState<CloudAccountResolution | null>(null);
  const [cloudAccessLoading, setCloudAccessLoading] = useState<boolean>(false);
  const [loginExternalError, setLoginExternalError] = useState<string | null>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.hash.includes('type=recovery') ||
      window.location.search.includes('type=recovery')
    );
  });
  const [recoveryPassword, setRecoveryPassword] = useState<string>('');
  const [recoveryConfirm, setRecoveryConfirm] = useState<string>('');
  const [recoverySaving, setRecoverySaving] = useState<boolean>(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [cloudBackupReadyForUser, setCloudBackupReadyForUser] = useState<string | null>(null);
  const [cloudBackupPulledAt, setCloudBackupPulledAt] = useState<string | null>(null);
  const [cloudProfilSekolah, setCloudProfilSekolah] = useState<ProfilSekolahItem[]>([]);
  const [cloudProfilGuru, setCloudProfilGuru] = useState<ProfilGuruItem[]>([]);
  const [cloudProfilTendik, setCloudProfilTendik] = useState<ProfilTendikItem[]>([]);
  const [cloudDaftar1List, setCloudDaftar1List] = useState<Daftar1Item[]>([]);
  const [cloudDaftar1Siswa, setCloudDaftar1Siswa] = useState<Daftar1SiswaItem[]>([]);
  const [cloudDaftar1Guru, setCloudDaftar1Guru] = useState<Daftar1GuruItem[]>([]);
  const [cloudRapatList, setCloudRapatList] = useState<RapatItem[]>([]);
  const [cloudSchoolPayments, setCloudSchoolPayments] = useState<SchoolPaymentRecord[]>([]);
  const [rekapTick, setRekapTick] = useState<number>(0);
  const [schoolChangeRequests, setSchoolChangeRequests] = useState<SchoolChangeRequestRow[]>([]);
  const [cloudRequestsLoading, setCloudRequestsLoading] = useState<boolean>(false);
  const [offlineQueueTick, setOfflineQueueTick] = useState<number>(0);
  const [showOfflineSyncModal, setShowOfflineSyncModal] = useState<boolean>(false);
  const [offlineSyncing, setOfflineSyncing] = useState<boolean>(false);
  const [offlineSyncError, setOfflineSyncError] = useState<string | null>(null);
  const wasOfflineRef = useRef<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const startupOfflinePromptedForRef = useRef<string | null>(null);

  const isCloudSession = Boolean(cloudUserId);
  const isCloudAdmin = Boolean(isCloudSession && cloudAccess?.role === 'admin');
  const isCloudSchoolOperator = Boolean(
    isCloudSession && cloudAccess?.role === 'operator'
  );
  const isCloudUnassigned = Boolean(
    isCloudSession && cloudAccess && cloudAccess.role === 'unassigned'
  );
  const canPreviewSchool = workspaceRole === 'admin';
  const isPreviewingSchool = Boolean(canPreviewSchool && previewSchool);
  const effectiveWorkspaceRole: WorkspaceAccessRole = isPreviewingSchool
    ? 'operator'
    : workspaceRole;
  const effectiveAssignedSchool: string | null = isPreviewingSchool
    ? previewSchool
    : assignedSchool;
  const effectiveIsCloudSchoolOperator = isPreviewingSchool
    ? true
    : isCloudSchoolOperator;
  const effectiveIsCloudAdmin = isPreviewingSchool ? false : isCloudAdmin;
  const previewSchoolOptions = useMemo(
    () => buildPreviewSchoolOptions(profilSekolahList.map((p) => p.namaSekolah)),
    [profilSekolahList]
  );
  const effectiveSchoolChangeRequests = useMemo(
    () =>
      isPreviewingSchool && effectiveAssignedSchool
        ? schoolChangeRequests.filter((r) =>
            matchesScopedSchool(r.schoolName, effectiveAssignedSchool)
          )
        : schoolChangeRequests,
    [isPreviewingSchool, effectiveAssignedSchool, schoolChangeRequests]
  );
  const effectivePendingApprovalCount = useMemo(
    () => effectiveSchoolChangeRequests.filter((r) => r.status === 'pending').length,
    [effectiveSchoolChangeRequests]
  );

  const offlineQueuedRequests = useMemo<QueuedSchoolRequest[]>(() => {
    void offlineQueueTick;
    if (!cloudUserId || !isCloudSchoolOperator) return [];
    return listOfflineRequests(cloudUserId);
  }, [cloudUserId, isCloudSchoolOperator, offlineQueueTick]);

  const adminOfflineDirtyState = useMemo(() => {
    void offlineQueueTick;
    if (!cloudUserId || !isCloudAdmin) return null;
    return getAdminOfflineDirty(cloudUserId);
  }, [cloudUserId, isCloudAdmin, offlineQueueTick]);

  const offlinePendingCount = isCloudAdmin
    ? adminOfflineDirtyState?.count ?? 0
    : isCloudSchoolOperator
      ? offlineQueuedRequests.length
      : 0;

  useEffect(() => {
    const bump = () => setOfflineQueueTick((t) => t + 1);
    window.addEventListener(OFFLINE_QUEUE_UPDATED_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(OFFLINE_QUEUE_UPDATED_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const cloudHydratedUserRef = useRef<string | null>(null);
  const cloudKepegawaianBootstrappedRef = useRef<string | null>(null);
  const cloudDaftar1BootstrappedRef = useRef<string | null>(null);
  const cloudRapatBootstrappedRef = useRef<string | null>(null);
  const cloudSchoolPaymentsBootstrappedRef = useRef<string | null>(null);
  const suppressCloudPushUntilRef = useRef<number>(0);
  const lastCloudStampRef = useRef<string | null>(getLastCloudSyncAt());
  const pendingBackupPushRef = useRef<boolean>(false);
  const initialBackupSigCapturedRef = useRef<boolean>(false);
  const lastSyncedBackupSigRef = useRef<string>('');
  const appliedRemoteBackupSigRef = useRef<string>('');
  const profilSekolahListRef = useRef(profilSekolahList);
  profilSekolahListRef.current = profilSekolahList;
  const profilGuruListRef = useRef(profilGuruList);
  profilGuruListRef.current = profilGuruList;
  const profilTendikListRef = useRef(profilTendikList);
  profilTendikListRef.current = profilTendikList;
  const daftar1ListRef = useRef(daftar1List);
  daftar1ListRef.current = daftar1List;
  const daftar1SiswaListRef = useRef(daftar1SiswaList);
  daftar1SiswaListRef.current = daftar1SiswaList;
  const daftar1GuruListRef = useRef(daftar1GuruList);
  daftar1GuruListRef.current = daftar1GuruList;
  const rapatListRef = useRef(rapatList);
  rapatListRef.current = rapatList;

  const descriptionInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const bumpStorage = (event: Event) => {
      if (
        event instanceof CustomEvent &&
        event.type === REKAP_KORAN_UPDATED_EVENT
      ) {
        if (event.detail?.source === 'local') {
          markLocalMutationNow();
          pendingBackupPushRef.current = true;
        }
        setRekapTick((t) => t + 1);
      } else if (event.type === 'storage') {
        setRekapTick((t) => t + 1);
      }
      setStorageTick((t) => t + 1);
    };

    window.addEventListener(REKAP_KORAN_UPDATED_EVENT, bumpStorage);
    window.addEventListener('app-branding-updated', bumpStorage);
    window.addEventListener('storage', bumpStorage);

    return () => {
      window.removeEventListener(REKAP_KORAN_UPDATED_EVENT, bumpStorage);
      window.removeEventListener('app-branding-updated', bumpStorage);
      window.removeEventListener('storage', bumpStorage);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await ensureDefaultAccountsInitialized();
      if (!active) return;

      if (supabaseConfigured) {
        try {
          const { account: cloudAccount } = await getCurrentSupabaseSessionAccount();
          if (!active) return;
          if (cloudAccount) {
            if (isSessionIdleExpired()) {
              clearSessionLastActivity();
              setActiveSessionAccount(null);
              await signOutSupabase();
              if (!active) return;
              setCurrentAccount(null);
              setShowFirstLoginCredModal(false);
              setSessionExpiredOpen(true);
              setAuthLoading(false);
              return;
            }
            const existingActivity = getSessionLastActivity();
            const now = Date.now();
            if (existingActivity === null) {
              touchSessionLastActivity(now);
              lastActivityRef.current = now;
              lastActivityWriteRef.current = now;
            } else {
              lastActivityRef.current = existingActivity;
              lastActivityWriteRef.current = existingActivity;
            }
            const access = await resolveCloudAccountAccess(cloudAccount.email);
            if (!active) return;
            setCloudAccess(access);
            setCurrentAccount({
              ...cloudAccount,
              role: access.role === 'admin' ? 'admin' : 'operator',
              assignedSchool:
                access.role === 'operator' ? access.assignedSchool : '',
            });
            setShowFirstLoginCredModal(false);
            setAuthLoading(false);
            return;
          }
        } catch {
          // Fall back to local session if cloud check fails offline
        }
      }

      const sessionAcc = getActiveSessionAccount();
      if (sessionAcc) {
        if (isSessionIdleExpired()) {
          clearSessionLastActivity();
          setActiveSessionAccount(null);
          setCurrentAccount(null);
          setShowFirstLoginCredModal(false);
          setSessionExpiredOpen(true);
          setAuthLoading(false);
          return;
        }
        const existingActivity = getSessionLastActivity();
        const now = Date.now();
        if (existingActivity === null) {
          touchSessionLastActivity(now);
          lastActivityRef.current = now;
          lastActivityWriteRef.current = now;
        } else {
          lastActivityRef.current = existingActivity;
          lastActivityWriteRef.current = existingActivity;
        }
      } else {
        clearSessionLastActivity();
      }
      setCurrentAccount(sessionAcc);
      if (sessionAcc?.mustChangeDefaultCredentials) {
        setShowFirstLoginCredModal(true);
      }
      setAuthLoading(false);
    })();

    const unsubscribeAuth = supabaseConfigured
      ? subscribeSupabaseAuthChange((cloudAcc, event) => {
          if (!active) return;
          if (event === 'PASSWORD_RECOVERY') {
            setPasswordRecoveryMode(true);
            setRecoveryError(null);
            if (cloudAcc) {
              setCurrentAccount(cloudAcc);
            }
            return;
          }
          if (event === 'SIGNED_OUT') {
            cloudHydratedUserRef.current = null;
            cloudKepegawaianBootstrappedRef.current = null;
            cloudDaftar1BootstrappedRef.current = null;
            cloudRapatBootstrappedRef.current = null;
            cloudSchoolPaymentsBootstrappedRef.current = null;
            pendingBackupPushRef.current = false;
            setCloudBackupReadyForUser(null);
            setCloudBackupPulledAt(null);
            setPasswordRecoveryMode(false);
            setCloudAccess(null);
            setCloudProfilSekolah([]);
            setCloudProfilGuru([]);
            setCloudProfilTendik([]);
            setCloudDaftar1List([]);
            setCloudDaftar1Siswa([]);
            setCloudDaftar1Guru([]);
            setCloudRapatList([]);
            setCloudSchoolPayments([]);
            setSchoolChangeRequests([]);
            setPreviewSchool(null);
            prePreviewNavRef.current = null;
            setCurrentAccount((prev) =>
              extractSupabaseUserId(prev) ? null : prev
            );
            return;
          }
          if (cloudAcc && (event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED')) {
            setCurrentAccount((prev) =>
              extractSupabaseUserId(prev)
                ? {
                    ...cloudAcc,
                    role: prev?.role ?? cloudAcc.role,
                    assignedSchool: prev?.assignedSchool ?? cloudAcc.assignedSchool,
                  }
                : prev
            );
          }
        })
      : () => undefined;

    return () => {
      active = false;
      unsubscribeAuth();
    };
  }, [supabaseConfigured]);

  useEffect(() => {
    if (effectiveAssignedSchool && keuanganTab === 'rekap-pembayaran-koran') {
      setKeuanganTab('rekap-keseluruhan');
    }
  }, [effectiveAssignedSchool, keuanganTab]);

  useEffect(() => {
    if (effectiveWorkspaceRole !== 'admin' && administrasiTab === 'surat') {
      setAdministrasiTab('daftar-1');
    } else if (
      effectiveWorkspaceRole === 'admin' &&
      administrasiTab === 'rekap-pembayaran'
    ) {
      setAdministrasiTab('surat');
    }
  }, [effectiveWorkspaceRole, administrasiTab]);

  useEffect(() => {
    if (
      effectiveIsCloudSchoolOperator &&
      (keuanganTab === 'rekap-pembayaran-koran' || activeView === 'keuangan')
    ) {
      setActiveView('dashboard');
    }
  }, [effectiveIsCloudSchoolOperator, activeView, keuanganTab]);

  useEffect(() => {
    if (
      !effectiveIsCloudAdmin &&
      !effectiveIsCloudSchoolOperator &&
      kepegawaianTab === 'persetujuan-data'
    ) {
      setKepegawaianTab('profil-sekolah');
    }
  }, [effectiveIsCloudAdmin, effectiveIsCloudSchoolOperator, kepegawaianTab]);

  useEffect(() => {
    let active = true;
    hydrateDatabaseFromIndexedDB().then((hydrated) => {
      if (!active) return;
      setTransactions(hydrated.transactions);
      setCategories(hydrated.categories);
      setSchools(hydrated.schools);
      setMediaList(hydrated.mediaList);
      setSuratList(hydrated.suratList);
      setRapatList(hydrated.rapatList);
      setDaftar1List(hydrated.daftar1List);
      setDaftar1SiswaList(hydrated.daftar1SiswaList);
      setDaftar1GuruList(hydrated.daftar1GuruList);
      setProfilSekolahList(hydrated.profilSekolahList);
      setProfilGuruList(hydrated.profilGuruList);
      setProfilTendikList(hydrated.profilTendikList);
      setAgendaList(hydrated.agendaList);
      setActivityLogs(hydrated.activityLogs);
      setDashboardNotes(hydrated.dashboardNotes);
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
    void persistRapatListToDB(rapatList);
  }, [dbHydrated, rapatList]);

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
    let active = true;
    void syncSchoolAccountsWithProfilSekolah(profilSekolahList).then(() => {
      if (!active) return;
      setCurrentAccount((prev) => {
        if (!prev) return prev;
        return getAccountById(prev.id) ?? prev;
      });
    });
    return () => {
      active = false;
    };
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
  }, [theme]);

  useEffect(() => {
    applySurfaceAppearance();
    const syncSurface = (event: Event) => {
      if (event instanceof StorageEvent) {
        if (
          event.key === null ||
          event.key === 'sima_surface_opacity_v1' ||
          event.key === 'sima_surface_blur_v1'
        ) {
          applySurfaceAppearance();
        }
        return;
      }
      applySurfaceAppearance();
    };
    window.addEventListener('storage', syncSurface);
    return () => {
      window.removeEventListener('storage', syncSurface);
    };
  }, []);

  useEffect(() => {
    setTheme(loadTheme(currentAccount?.id));
  }, [currentAccount?.id]);

  // Auto-sync to bound local file on laptop internal drive whenever data changes
  useEffect(() => {
    if (!dbHydrated || !boundFileName) return;
    const snapshot = buildDatabaseSnapshot({
      transactions,
      categories,
      schools,
      mediaList,
      suratList,
      rapatList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
      rekapStates: loadAllRekapKoranStates(),
      activeRekapYear: loadRekapKoranState().tahun,
      customTitle: loadCustomTitle(),
      clockFormat: loadClockFormat(),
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
    storageTick,
    transactions,
    categories,
    schools,
    mediaList,
    suratList,
    rapatList,
    daftar1List,
    daftar1SiswaList,
    daftar1GuruList,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    agendaList,
    activityLogs,
    dashboardNotes,
  ]);

  const appendActivityLog = useCallback(
    (
      module: ActivityModule,
      action: string,
      detail: string,
      meta?: { dataType?: string; inputDate?: string }
    ) => {
      const todayIso = getTodayIso();
      const entry: ActivityLogItem = {
        id: `log-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        timestamp: new Date().toISOString(),
        module,
        dataType: meta?.dataType?.trim() || undefined,
        inputDate:
          meta?.inputDate && /^\d{4}-\d{2}-\d{2}$/.test(meta.inputDate.trim())
            ? meta.inputDate.trim()
            : todayIso,
        action,
        detail,
        schoolName: assignedSchool || undefined,
      };
      setActivityLogs((prev) => [entry, ...prev].slice(0, 1000));
    },
    [assignedSchool]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, variant: 'success' | 'error' = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        },
        variant === 'error' ? 3800 : 2600
      );
    },
    []
  );

  const warnPreviewReadOnly = useCallback(() => {
    pushToast(
      'Mode pratinjau bersifat baca-saja. Keluar dari pratinjau untuk mengubah data.',
      'error'
    );
  }, [pushToast]);

  const warnPreviewReadOnlyAsync = useCallback(async () => {
    warnPreviewReadOnly();
  }, [warnPreviewReadOnly]);

  const handleStartPreviewSchool = useCallback(
    (schoolName: string) => {
      if (!canPreviewSchool) return;
      const canonical = canonicalizeSchoolName(schoolName);
      if (!canonical) return;
      if (!isPreviewingSchool) {
        prePreviewNavRef.current = {
          view: activeView,
          administrasiTab,
          kepegawaianTab,
          keuanganTab,
          settingsTab,
        };
      }
      setPreviewSchool(canonical);
      if (activeView === 'keuangan') {
        setActiveView('dashboard');
      }
      if (activeView === 'administrasi' && administrasiTab === 'surat') {
        setAdministrasiTab('daftar-1');
      }
      pushToast(`Menampilkan pratinjau akun sekolah: ${canonical}.`, 'success');
    },
    [
      canPreviewSchool,
      isPreviewingSchool,
      activeView,
      administrasiTab,
      kepegawaianTab,
      keuanganTab,
      settingsTab,
      pushToast,
    ]
  );

  const handleExitPreviewSchool = useCallback(() => {
    setPreviewSchool(null);
    const prevNav = prePreviewNavRef.current;
    prePreviewNavRef.current = null;
    if (prevNav) {
      setActiveView(prevNav.view);
      setAdministrasiTab(prevNav.administrasiTab);
      setKepegawaianTab(prevNav.kepegawaianTab);
      setKeuanganTab(prevNav.keuanganTab);
      setSettingsTab(prevNav.settingsTab);
    }
    pushToast('Keluar dari mode pratinjau akun sekolah.', 'success');
  }, [pushToast]);

  const handleLoginSuccess = useCallback(
    (account: LocalAuthAccount) => {
      const now = Date.now();
      idleExpireHandledRef.current = false;
      setSessionExpiredOpen(false);
      lastActivityRef.current = now;
      lastActivityWriteRef.current = now;
      touchSessionLastActivity(now);

      const isCloudAcc = Boolean(extractSupabaseUserId(account));
      if (!isCloudAcc) {
        setCloudAccess(null);
        setLoginExternalError(null);
        setActiveSessionAccount(account.id);
        setCurrentAccount(account);
        setShowFirstLoginCredModal(Boolean(account.mustChangeDefaultCredentials));
        pushToast(
          `Selamat datang, ${account.displayName} (@${account.username}).`,
          'success'
        );
        return;
      }

      setActiveSessionAccount(null);
      setShowFirstLoginCredModal(false);
      setCloudAccessLoading(true);
      setLoginExternalError(null);
      setCloudBackupReadyForUser(null);
      setCurrentAccount(account);
      void resolveCloudAccountAccess(account.email)
        .then((access) => {
          setCloudAccess(access);
          setCurrentAccount({
            ...account,
            role: access.role === 'admin' ? 'admin' : 'operator',
            assignedSchool:
              access.role === 'operator' ? access.assignedSchool : '',
          });
          if (access.role === 'admin') {
            pushToast(
              `Tersambung sebagai Admin Utama (${account.email || account.displayName}).`,
              'success'
            );
          } else if (access.role === 'operator') {
            pushToast(
              `Tersambung ke Portal ${access.assignedSchool}.`,
              'success'
            );
          } else {
            pushToast(
              'Email Anda belum didaftarkan ke sekolah oleh Admin Utama.',
              'error'
            );
          }
        })
        .catch((err) => {
          const msg =
            err instanceof Error
              ? err.message
              : 'Gagal memverifikasi akses akun Cloud.';
          setCloudAccess(null);
          setCurrentAccount(null);
          setLoginExternalError(msg);
          void signOutSupabase();
          pushToast(msg, 'error');
        })
        .finally(() => {
          setCloudAccessLoading(false);
        });
    },
    [pushToast]
  );

  const resetClientAuthState = useCallback(() => {
    cloudHydratedUserRef.current = null;
    cloudKepegawaianBootstrappedRef.current = null;
    cloudDaftar1BootstrappedRef.current = null;
    cloudRapatBootstrappedRef.current = null;
    cloudSchoolPaymentsBootstrappedRef.current = null;
    setCloudBackupReadyForUser(null);
    setLoginExternalError(null);
    setCloudAccess(null);
    setCloudProfilSekolah([]);
    setCloudProfilGuru([]);
    setCloudProfilTendik([]);
    setCloudDaftar1List([]);
    setCloudDaftar1Siswa([]);
    setCloudDaftar1Guru([]);
    setCloudRapatList([]);
    setCloudSchoolPayments([]);
    setSchoolChangeRequests([]);
    setPreviewSchool(null);
    prePreviewNavRef.current = null;
    setShowOfflineSyncModal(false);
    setOfflineSyncError(null);
    setOfflineSyncing(false);
    startupOfflinePromptedForRef.current = null;
    clearSessionLastActivity();
    void signOutSupabase();
    setActiveSessionAccount(null);
    setCurrentAccount(null);
    setShowFirstLoginCredModal(false);
    setActiveView('dashboard');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const handleLogout = useCallback(() => {
    idleExpireHandledRef.current = false;
    setSessionExpiredOpen(false);
    resetClientAuthState();
    pushToast('Anda berhasil keluar dari aplikasi.', 'success');
  }, [pushToast, resetClientAuthState]);

  const expireSessionForIdle = useCallback(() => {
    if (idleExpireHandledRef.current) return;
    idleExpireHandledRef.current = true;
    resetClientAuthState();
    setSessionExpiredOpen(true);
  }, [resetClientAuthState]);

  useEffect(() => {
    if (!currentAccount || authLoading || cloudAccessLoading || passwordRecoveryMode) {
      return;
    }

    idleExpireHandledRef.current = false;
    const storedLast = getSessionLastActivity();
    const initialLast = storedLast ?? Date.now();
    lastActivityRef.current = initialLast;
    lastActivityWriteRef.current = initialLast;
    if (storedLast === null) {
      touchSessionLastActivity(initialLast);
    }

    const checkExpired = (): boolean => {
      const now = Date.now();
      const refExpired = now - lastActivityRef.current >= SESSION_IDLE_TIMEOUT_MS;
      if (refExpired || isSessionIdleExpired(now)) {
        expireSessionForIdle();
        return true;
      }
      return false;
    };

    // Immediate check on mount/resume in case tab sat idle before effect ran
    if (checkExpired()) {
      return;
    }

    const handleActivity = () => {
      if (checkExpired()) return;
      const now = Date.now();
      lastActivityRef.current = now;
      if (now - lastActivityWriteRef.current >= 5000) {
        lastActivityWriteRef.current = now;
        touchSessionLastActivity(now);
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkExpired();
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'mousedown',
      'keydown',
      'touchstart',
      'wheel',
    ];

    activityEvents.forEach((evt) => {
      window.addEventListener(evt, handleActivity, { passive: true });
    });
    window.addEventListener('scroll', handleActivity, { passive: true, capture: true });
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pageshow', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const intervalId = window.setInterval(() => {
      checkExpired();
    }, 15_000);

    return () => {
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, handleActivity);
      });
      window.removeEventListener('scroll', handleActivity, true);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pageshow', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [
    currentAccount,
    authLoading,
    cloudAccessLoading,
    passwordRecoveryMode,
    expireSessionForIdle,
  ]);

  const scopedSchools = useMemo(
    () =>
      !effectiveAssignedSchool
        ? schools
        : schools.filter((s) => matchesScopedSchool(s.nama, effectiveAssignedSchool)),
    [effectiveAssignedSchool, schools]
  );

  const scopedMediaList = useMemo(
    () => (effectiveAssignedSchool ? [] : mediaList),
    [effectiveAssignedSchool, mediaList]
  );

  const scopedTransactions = useMemo(
    () =>
      !effectiveAssignedSchool
        ? transactions
        : transactions.filter(
            (t) =>
              t.jenis === 'masuk' &&
              matchesScopedSchool(t.sekolah, effectiveAssignedSchool)
          ),
    [effectiveAssignedSchool, transactions]
  );

  const scopedSuratList = useMemo(
    () =>
      !effectiveAssignedSchool
        ? suratList
        : suratList.filter(
            (s) =>
              matchesScopedSchool(s.schoolName, effectiveAssignedSchool) ||
              doesTextMatchSchoolName(
                s.tujuanPengirim,
                `${s.perihal} ${s.isiRingkas}`,
                effectiveAssignedSchool
              )
          ),
    [effectiveAssignedSchool, suratList]
  );

  const scopedRapatList = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudRapatList
        : !effectiveAssignedSchool
          ? rapatList
          : rapatList.filter(
              (r) =>
                !r.schoolName?.trim() ||
                matchesScopedSchool(r.schoolName, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudRapatList, effectiveAssignedSchool, rapatList]
  );

  const scopedSchoolPaymentRecords = useMemo(() => {
    void rekapTick;
    if (isCloudSchoolOperator) return cloudSchoolPayments;
    if (!effectiveAssignedSchool) return [];
    return buildSchoolPaymentRecordsForSchool(
      loadAllRekapKoranStates(),
      effectiveAssignedSchool
    );
  }, [isCloudSchoolOperator, cloudSchoolPayments, effectiveAssignedSchool, rekapTick]);

  const scopedDaftar1SiswaList = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudDaftar1Siswa
        : !effectiveAssignedSchool
          ? daftar1SiswaList
          : daftar1SiswaList.filter((i) =>
              matchesScopedSchool(i.namaSekolah, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudDaftar1Siswa, effectiveAssignedSchool, daftar1SiswaList]
  );

  const scopedDaftar1GuruList = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudDaftar1Guru
        : !effectiveAssignedSchool
          ? daftar1GuruList
          : daftar1GuruList.filter((i) =>
              matchesScopedSchool(i.namaSekolah, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudDaftar1Guru, effectiveAssignedSchool, daftar1GuruList]
  );

  const scopedDaftar1List = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudDaftar1List
        : !effectiveAssignedSchool
          ? daftar1List
          : daftar1List.filter((i) =>
              matchesScopedSchool(i.namaSekolah, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudDaftar1List, effectiveAssignedSchool, daftar1List]
  );

  const scopedProfilSekolahList = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudProfilSekolah
        : !effectiveAssignedSchool
          ? profilSekolahList
          : profilSekolahList.filter((i) =>
              matchesScopedSchool(i.namaSekolah, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudProfilSekolah, effectiveAssignedSchool, profilSekolahList]
  );

  const scopedProfilGuruList = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudProfilGuru
        : !effectiveAssignedSchool
          ? profilGuruList
          : profilGuruList.filter((i) =>
              matchesScopedSchool(i.asalSekolah, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudProfilGuru, effectiveAssignedSchool, profilGuruList]
  );

  const scopedProfilTendikList = useMemo(
    () =>
      isCloudSchoolOperator
        ? cloudProfilTendik
        : !effectiveAssignedSchool
          ? profilTendikList
          : profilTendikList.filter((i) =>
              matchesScopedSchool(i.asalSekolah, effectiveAssignedSchool)
            ),
    [isCloudSchoolOperator, cloudProfilTendik, effectiveAssignedSchool, profilTendikList]
  );

  const scopedAgendaList = useMemo(
    () =>
      !effectiveAssignedSchool
        ? agendaList
        : agendaList.filter(
            (a) =>
              matchesScopedSchool(a.schoolName, effectiveAssignedSchool) ||
              doesTextMatchSchoolName(a.judul, a.catatan, effectiveAssignedSchool)
          ),
    [effectiveAssignedSchool, agendaList]
  );

  const scopedDashboardNotes = useMemo(
    () =>
      !effectiveAssignedSchool
        ? dashboardNotes
        : dashboardNotes.filter(
            (n) =>
              matchesScopedSchool(n.schoolName, effectiveAssignedSchool) ||
              doesTextMatchSchoolName(n.judul, n.isi, effectiveAssignedSchool)
          ),
    [effectiveAssignedSchool, dashboardNotes]
  );

  const scopedActivityLogs = useMemo(
    () =>
      !effectiveAssignedSchool
        ? activityLogs
        : activityLogs.filter(
            (l) =>
              matchesScopedSchool(l.schoolName, effectiveAssignedSchool) ||
              doesTextMatchSchoolName(l.detail, l.action, effectiveAssignedSchool)
          ),
    [effectiveAssignedSchool, activityLogs]
  );

  const buildFullLaptopSnapshot = useCallback(
    () =>
      buildDatabaseSnapshot({
        transactions: isPreviewingSchool ? transactions : scopedTransactions,
        categories,
        schools: isPreviewingSchool ? schools : scopedSchools,
        mediaList: isPreviewingSchool ? mediaList : scopedMediaList,
        suratList: isPreviewingSchool ? suratList : scopedSuratList,
        rapatList: isPreviewingSchool ? rapatList : scopedRapatList,
        daftar1List: isPreviewingSchool ? daftar1List : scopedDaftar1List,
        daftar1SiswaList: isPreviewingSchool ? daftar1SiswaList : scopedDaftar1SiswaList,
        daftar1GuruList: isPreviewingSchool ? daftar1GuruList : scopedDaftar1GuruList,
        profilSekolahList: isPreviewingSchool ? profilSekolahList : scopedProfilSekolahList,
        profilGuruList: isPreviewingSchool ? profilGuruList : scopedProfilGuruList,
        profilTendikList: isPreviewingSchool ? profilTendikList : scopedProfilTendikList,
        agendaList: isPreviewingSchool ? agendaList : scopedAgendaList,
        activityLogs: isPreviewingSchool ? activityLogs : scopedActivityLogs,
        dashboardNotes: isPreviewingSchool ? dashboardNotes : scopedDashboardNotes,
        rekapStates: loadAllRekapKoranStates(),
        activeRekapYear: loadRekapKoranState().tahun,
        customTitle: loadCustomTitle(),
        clockFormat: loadClockFormat(),
        theme,
      }),
    [
      isPreviewingSchool,
      transactions,
      schools,
      mediaList,
      suratList,
      rapatList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
      scopedTransactions,
      categories,
      scopedSchools,
      scopedMediaList,
      scopedSuratList,
      scopedRapatList,
      scopedDaftar1List,
      scopedDaftar1SiswaList,
      scopedDaftar1GuruList,
      scopedProfilSekolahList,
      scopedProfilGuruList,
      scopedProfilTendikList,
      scopedAgendaList,
      scopedActivityLogs,
      scopedDashboardNotes,
      theme,
    ]
  );

  const applyRestoredDatabaseSnapshot = useCallback(
    (
      restored: ReturnType<typeof parseAndValidateDatabaseSnapshot>,
      sourceLabel: string,
      activityType: string,
      options?: { silent?: boolean; preserveTheme?: boolean }
    ) => {
      setTransactions(restored.transactions);
      setCategories(restored.categories);
      setSchools(restored.schools);
      setMediaList(restored.mediaList);
      if (restored.suratList) setSuratList(restored.suratList);
      if (restored.rapatList) setRapatList(restored.rapatList);
      if (restored.daftar1List) setDaftar1List(restored.daftar1List);
      if (restored.daftar1SiswaList) setDaftar1SiswaList(restored.daftar1SiswaList);
      if (restored.daftar1GuruList) setDaftar1GuruList(restored.daftar1GuruList);
      if (restored.profilSekolahList) setProfilSekolahList(restored.profilSekolahList);
      if (restored.profilGuruList) setProfilGuruList(restored.profilGuruList);
      if (restored.profilTendikList) setProfilTendikList(restored.profilTendikList);
      if (restored.agendaList) setAgendaList(restored.agendaList);
      if (restored.activityLogs) setActivityLogs(restored.activityLogs);
      if (restored.dashboardNotes) setDashboardNotes(restored.dashboardNotes);
      if (restored.rekapStates && restored.rekapStates.length > 0) {
        applyRekapKoranStatesFromBackup(restored.rekapStates, restored.activeRekapYear);
      }
      if (restored.customTitle) saveCustomTitle(restored.customTitle);
      if (restored.clockFormat) saveClockFormat(restored.clockFormat);
      if (!options?.preserveTheme) {
        setTheme(restored.theme);
      }
      if (options?.silent) {
        setEditingTransaction((prev) =>
          prev && restored.transactions.some((tx) => tx.id === prev.id) ? prev : null
        );
      } else {
        setEditingTransaction(null);
      }
      if (!options?.silent) {
        appendActivityLog('pengaturan', activityType, sourceLabel, {
          dataType: activityType,
        });
      }
    },
    [appendActivityLog]
  );

  const handleBindLocalFile = useCallback(async () => {
    try {
      const snapshot = buildFullLaptopSnapshot();
      const status = await bindNewLocalDatabaseFile(snapshot);
      setBoundFileName(status.fileName);
      setLastFileSyncAt(status.syncedAt);
      appendActivityLog('pengaturan', 'Tautkan Database Laptop', status.fileName, {
        dataType: 'Database Laptop',
      });
      pushToast(`File database "${status.fileName}" ditautkan ke penyimpanan internal laptop.`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      pushToast(
        err instanceof Error ? err.message : 'Gagal memilih file database laptop.',
        'error'
      );
    }
  }, [buildFullLaptopSnapshot, appendActivityLog, pushToast]);

  const handleOpenExistingLocalFile = useCallback(async () => {
    if (assignedSchool) {
      pushToast(
        'Membuka file database penuh hanya dapat dilakukan oleh akun Admin / akses penuh.',
        'error'
      );
      return;
    }
    try {
      const { status, data } = await openAndBindExistingLocalDatabaseFile();
      applyRestoredDatabaseSnapshot(data, status.fileName, 'Buka Database Laptop');
      setBoundFileName(status.fileName);
      setLastFileSyncAt(status.syncedAt);
      pushToast(`Database "${status.fileName}" berhasil dimuat & ditautkan dari laptop.`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      pushToast(
        err instanceof Error ? err.message : 'Gagal membuka file database dari laptop.',
        'error'
      );
    }
  }, [assignedSchool, applyRestoredDatabaseSnapshot, pushToast]);

  const handleSyncLocalFileNow = useCallback(async () => {
    const snapshot = buildFullLaptopSnapshot();
    const status = await syncSnapshotToBoundFile(snapshot, true);
    if (status) {
      setBoundFileName(status.fileName);
      setLastFileSyncAt(status.syncedAt);
      pushToast(`Database berhasil disimpan ke "${status.fileName}" di laptop.`);
    } else {
      pushToast(
        'Izin tulis file belum diberikan. Silakan pilih ulang file database.',
        'error'
      );
    }
  }, [buildFullLaptopSnapshot, pushToast]);

  const handleUnbindLocalFile = useCallback(async () => {
    await unbindLocalDatabaseFile();
    setBoundFileName(null);
    setLastFileSyncAt(null);
    pushToast('Tautan file database laptop dilepas.');
  }, [pushToast]);

  const totalPersistedRecords =
    scopedTransactions.length +
    scopedSuratList.length +
    scopedRapatList.length +
    scopedDaftar1List.length +
    scopedDaftar1SiswaList.length +
    scopedDaftar1GuruList.length +
    scopedProfilSekolahList.length +
    scopedProfilGuruList.length +
    scopedProfilTendikList.length +
    scopedAgendaList.length +
    scopedDashboardNotes.length;

  const buildFullSnapshotRef = useRef(buildFullLaptopSnapshot);
  buildFullSnapshotRef.current = buildFullLaptopSnapshot;
  const totalPersistedRecordsRef = useRef(totalPersistedRecords);
  totalPersistedRecordsRef.current = totalPersistedRecords;
  const applyRestoredSnapshotRef = useRef(applyRestoredDatabaseSnapshot);
  applyRestoredSnapshotRef.current = applyRestoredDatabaseSnapshot;

  const adminDataset = useMemo(
    () => ({
      transactions,
      categories,
      schools,
      mediaList,
      suratList,
      rapatList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
    }),
    [
      transactions,
      categories,
      schools,
      mediaList,
      suratList,
      rapatList,
      daftar1List,
      daftar1SiswaList,
      daftar1GuruList,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      agendaList,
      activityLogs,
      dashboardNotes,
    ]
  );

  const adminDatasetSetters = useMemo<AdminDatasetSetters>(
    () => ({
      setTransactions,
      setCategories,
      setSchools,
      setMediaList,
      setSuratList,
      setRapatList,
      setDaftar1List,
      setDaftar1SiswaList,
      setDaftar1GuruList,
      setProfilSekolahList,
      setProfilGuruList,
      setProfilTendikList,
      setAgendaList,
      setActivityLogs,
      setDashboardNotes,
    }),
    []
  );

  const handleApplyMergedAdminDataset = useCallback(
    (merged: typeof adminDataset) => {
      applyMergedAdminDataset(merged, adminDatasetSetters);
    },
    [adminDatasetSetters]
  );

  const handleApplySingleRemoteAdminRow = useCallback(
    (row: Parameters<typeof applySingleRemoteAdminRow>[0]) => {
      applySingleRemoteAdminRow(row, adminDatasetSetters);
    },
    [adminDatasetSetters]
  );

  const computeSnapshotDataSig = useCallback(
    (snapshot: ReturnType<typeof buildDatabaseSnapshot>): string => {
      const { exportedAt: _ignored, ...rest } = snapshot;
      return JSON.stringify(rest);
    },
    []
  );

  const computeIncomingSnapshotSig = useCallback(
    (
      remoteData: ReturnType<typeof parseAndValidateDatabaseSnapshot>
    ): string => {
      const mergedRekap =
        remoteData.rekapStates && remoteData.rekapStates.length > 0
          ? remoteData.rekapStates
          : loadAllRekapKoranStates();
      const expected = buildDatabaseSnapshot({
        transactions: remoteData.transactions,
        categories: remoteData.categories,
        schools: remoteData.schools,
        mediaList: remoteData.mediaList,
        suratList: remoteData.suratList ?? [],
        daftar1List: remoteData.daftar1List ?? [],
        daftar1SiswaList: remoteData.daftar1SiswaList ?? [],
        daftar1GuruList: remoteData.daftar1GuruList ?? [],
        profilSekolahList: remoteData.profilSekolahList ?? [],
        profilGuruList: remoteData.profilGuruList ?? [],
        profilTendikList: remoteData.profilTendikList ?? [],
        agendaList: remoteData.agendaList ?? [],
        activityLogs: remoteData.activityLogs ?? [],
        dashboardNotes: remoteData.dashboardNotes ?? [],
        rekapStates: mergedRekap,
        activeRekapYear:
          remoteData.activeRekapYear ?? loadRekapKoranState().tahun,
        customTitle: remoteData.customTitle ?? loadCustomTitle(),
        clockFormat: remoteData.clockFormat ?? loadClockFormat(),
        theme,
      });
      return computeSnapshotDataSig(expected);
    },
    [computeSnapshotDataSig, theme]
  );

  const computeIncomingSnapshotSigRef = useRef(computeIncomingSnapshotSig);
  computeIncomingSnapshotSigRef.current = computeIncomingSnapshotSig;

  const { pushRowDiffNow } = useAdminRowSync({
    enabled: Boolean(supabaseConfigured && isCloudAdmin),
    dbHydrated,
    backupHydrated: !isCloudAdmin || cloudBackupReadyForUser === cloudUserId,
    backupPulledAt: cloudBackupPulledAt,
    cloudUserId,
    dataset: adminDataset,
    onApplyMergedDataset: handleApplyMergedAdminDataset,
    onApplySingleRemoteRow: handleApplySingleRemoteAdminRow,
    onSynced: (syncedAt) => {
      // Do NOT overwrite lastCloudStampRef (reserved for app_user_backups)
      setLastCloudSyncAtState((prev) => {
        const prevMs = prev ? Date.parse(prev) || 0 : 0;
        const nextMs = syncedAt ? Date.parse(syncedAt) || 0 : 0;
        if (nextMs >= prevMs) {
          setLastCloudSyncAt(syncedAt);
          return syncedAt;
        }
        return prev;
      });
    },
    onSyncError: (msg) => {
      if (msg) setCloudSyncError(msg);
    },
    onSyncingChange: setCloudSyncing,
  });

  const pushRowDiffNowRef = useRef(pushRowDiffNow);
  pushRowDiffNowRef.current = pushRowDiffNow;

  // Initial Cloud Hydration when logged in via Supabase (Khusus Admin Utama)
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId || !isCloudAdmin) return;
    if (cloudHydratedUserRef.current === cloudUserId) return;

    let active = true;
    setCloudSyncing(true);
    setCloudSyncError(null);

    void (async () => {
      try {
        const remote = await fetchCloudBackup(cloudUserId);
        if (!active) return;

        if (!remote) {
          const snapshot = buildFullSnapshotRef.current();
          const res = await pushCloudBackup(
            cloudUserId,
            snapshot,
            totalPersistedRecordsRef.current
          );
          if (!active) return;
          lastSyncedBackupSigRef.current = computeSnapshotDataSig(snapshot);
          pendingBackupPushRef.current = false;
          lastCloudStampRef.current = res.syncedAt;
          setLastCloudSyncAtState(res.syncedAt);
          setCloudBackupPulledAt(null);
          cloudHydratedUserRef.current = cloudUserId;
          return;
        }

        const localRecords = totalPersistedRecordsRef.current;
        const localSnapshot = buildFullSnapshotRef.current();
        const localHasRekapData = (localSnapshot.rekapStates ?? []).some(
          (st) => st.rincianPemasukan.length > 0 || st.rincianPengeluaran.length > 0
        );
        const remoteHasRekapData = (remote.data.rekapStates ?? []).some(
          (st) => st.rincianPemasukan.length > 0 || st.rincianPengeluaran.length > 0
        );
        const localHasAnyData = localRecords > 0 || localHasRekapData;
        const remoteHasAnyData = remote.recordCount > 0 || remoteHasRekapData;

        const localMutationIso = getLastLocalMutationAt();
        const remoteMs = Date.parse(remote.clientUpdatedAt) || 0;
        const localMs = localMutationIso ? Date.parse(localMutationIso) || 0 : 0;
        const sameUserBefore = getLastSyncedCloudUserId() === cloudUserId;

        const hasPendingOfflineEdits = Boolean(getAdminOfflineDirty(cloudUserId)?.dirty);
        const shouldPullFromCloud =
          !hasPendingOfflineEdits &&
          !pendingBackupPushRef.current &&
          remoteHasAnyData &&
          (!localHasAnyData || !sameUserBefore || remoteMs > localMs);

        if (shouldPullFromCloud) {
          const expectedSig = computeIncomingSnapshotSigRef.current(remote.data);
          appliedRemoteBackupSigRef.current = expectedSig;
          lastSyncedBackupSigRef.current = expectedSig;
          pendingBackupPushRef.current = false;
          suppressCloudPushUntilRef.current = Date.now() + 1200;
          applyRestoredSnapshotRef.current(
            remote.data,
            remote.deviceLabel || 'Sistem',
            'Memuat Data',
            { silent: true, preserveTheme: true }
          );
          lastCloudStampRef.current = remote.clientUpdatedAt;
          setLastCloudSyncAt(remote.clientUpdatedAt);
          setLastCloudSyncAtState(remote.clientUpdatedAt);
          setLastSyncedCloudUserId(cloudUserId);
          setCloudBackupPulledAt(remote.clientUpdatedAt);
        } else if (!hasPendingOfflineEdits) {
          const res = await pushCloudBackup(cloudUserId, localSnapshot, localRecords);
          if (!active) return;
          lastSyncedBackupSigRef.current = computeSnapshotDataSig(localSnapshot);
          pendingBackupPushRef.current = false;
          lastCloudStampRef.current = res.syncedAt;
          setLastCloudSyncAtState(res.syncedAt);
          setCloudBackupPulledAt(null);
        }

        cloudHydratedUserRef.current = cloudUserId;
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error ? err.message : 'Gagal memuat data.';
        setCloudSyncError(msg);
      } finally {
        if (active) {
          setCloudSyncing(false);
          setCloudBackupReadyForUser(cloudUserId);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    computeSnapshotDataSig,
  ]);

  // Realtime & Tab-Focus Multi-Device Pull (Khusus Admin Utama)
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId || !isCloudAdmin) return;

    const localToken = getOrCreateDeviceSyncToken();

    const applyIncomingRemote = (
      remote: Awaited<ReturnType<typeof fetchCloudBackup>>,
      notify: boolean
    ) => {
      if (!remote) return;
      if (pendingBackupPushRef.current || getAdminOfflineDirty(cloudUserId)?.dirty) return;
      if (remote.syncToken && remote.syncToken === localToken) return;
      if (lastCloudStampRef.current === remote.clientUpdatedAt) return;

      const localMutationIso = getLastLocalMutationAt();
      const localMs = localMutationIso ? Date.parse(localMutationIso) || 0 : 0;
      const remoteMs = Date.parse(remote.clientUpdatedAt) || 0;
      if (remoteMs <= localMs) return;

      const expectedSig = computeIncomingSnapshotSigRef.current(remote.data);
      appliedRemoteBackupSigRef.current = expectedSig;
      lastSyncedBackupSigRef.current = expectedSig;
      pendingBackupPushRef.current = false;
      suppressCloudPushUntilRef.current = Date.now() + 1200;
      applyRestoredSnapshotRef.current(
        remote.data,
        remote.deviceLabel || 'Perangkat Lain',
        'Memuat Data',
        { silent: true, preserveTheme: true }
      );
      lastCloudStampRef.current = remote.clientUpdatedAt;
      setLastCloudSyncAt(remote.clientUpdatedAt);
      setLastCloudSyncAtState(remote.clientUpdatedAt);
      setLastSyncedCloudUserId(cloudUserId);
      setCloudSyncError(null);

      if (notify) {
        pushToast(
          `Data diperbarui otomatis dari ${remote.deviceLabel || 'perangkat lain'}.`
        );
      }
    };

    const flushPendingOnHide = () => {
      if (cloudHydratedUserRef.current !== cloudUserId) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (!pendingBackupPushRef.current) return;

      const snapshot = buildFullSnapshotRef.current();
      void pushRowDiffNowRef.current().catch(() => undefined);
      void pushCloudBackup(cloudUserId, snapshot, totalPersistedRecordsRef.current)
        .then((res) => {
          lastSyncedBackupSigRef.current = computeSnapshotDataSig(snapshot);
          pendingBackupPushRef.current = false;
          clearAdminOfflineDirty(cloudUserId);
          lastCloudStampRef.current = res.syncedAt;
          setLastCloudSyncAtState(res.syncedAt);
          setCloudSyncError(null);
        })
        .catch(() => undefined);
    };

    const unsubscribeRealtime = subscribeCloudBackupRealtime(cloudUserId, (remote) => {
      applyIncomingRemote(remote, true);
    });

    const handleVisibilityOrOnline = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        flushPendingOnHide();
        return;
      }
      if (cloudHydratedUserRef.current !== cloudUserId) return;
      if (pendingBackupPushRef.current || getAdminOfflineDirty(cloudUserId)?.dirty) return;
      void fetchCloudBackup(cloudUserId)
        .then((remote) => {
          if (!remote) return;
          if (remote.syncToken && remote.syncToken === localToken) return;
          const lastKnownMs = lastCloudStampRef.current
            ? Date.parse(lastCloudStampRef.current) || 0
            : 0;
          const localMutationIso = getLastLocalMutationAt();
          const localMs = localMutationIso ? Date.parse(localMutationIso) || 0 : 0;
          const remoteMs = Date.parse(remote.clientUpdatedAt) || 0;
          if (remoteMs > Math.max(lastKnownMs, localMs)) {
            applyIncomingRemote(remote, true);
          }
        })
        .catch(() => undefined);
    };

    window.addEventListener('focus', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);
    window.addEventListener('pagehide', flushPendingOnHide);
    document.addEventListener('visibilitychange', handleVisibilityOrOnline);

    return () => {
      unsubscribeRealtime();
      window.removeEventListener('focus', handleVisibilityOrOnline);
      window.removeEventListener('online', handleVisibilityOrOnline);
      window.removeEventListener('pagehide', flushPendingOnHide);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    pushToast,
    computeSnapshotDataSig,
  ]);

  // Debounced Auto-Push to Supabase when local data changes (Khusus Admin Utama)
  useEffect(() => {
    if (!dbHydrated) return;

    const currentSnapshot = buildFullSnapshotRef.current();
    const currentSig = computeSnapshotDataSig(currentSnapshot);

    if (!initialBackupSigCapturedRef.current) {
      initialBackupSigCapturedRef.current = true;
      lastSyncedBackupSigRef.current = currentSig;
      return;
    }

    if (
      currentSig === lastSyncedBackupSigRef.current ||
      (Date.now() < suppressCloudPushUntilRef.current &&
        currentSig === appliedRemoteBackupSigRef.current)
    ) {
      lastSyncedBackupSigRef.current = currentSig;
      pendingBackupPushRef.current = false;
      return;
    }

    // Real local change detected (even if right after hydration): never drop it
    markLocalMutationNow();
    pendingBackupPushRef.current = true;

    if (!supabaseConfigured || !cloudUserId || !isCloudAdmin) return;
    if (cloudHydratedUserRef.current !== cloudUserId) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      markAdminOfflineDirty(cloudUserId);
      setCloudSyncError('Tersimpan lokal — menunggu koneksi internet untuk sinkronisasi.');
      return;
    }

    const delayMs = Math.max(1800, suppressCloudPushUntilRef.current - Date.now() + 150);

    const timer = window.setTimeout(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        markAdminOfflineDirty(cloudUserId);
        setCloudSyncError('Tersimpan lokal — menunggu koneksi internet untuk sinkronisasi.');
        return;
      }
      const snapshot = buildFullSnapshotRef.current();
      setCloudSyncing(true);
      void pushCloudBackup(cloudUserId, snapshot, totalPersistedRecordsRef.current)
        .then((res) => {
          lastSyncedBackupSigRef.current = computeSnapshotDataSig(snapshot);
          pendingBackupPushRef.current = false;
          clearAdminOfflineDirty(cloudUserId);
          lastCloudStampRef.current = res.syncedAt;
          setLastCloudSyncAtState(res.syncedAt);
          setCloudSyncError(null);
        })
        .catch((err) => {
          if (isLikelyNetworkError(err)) {
            markAdminOfflineDirty(cloudUserId);
            setCloudSyncError('Tersimpan lokal — menunggu koneksi internet untuk sinkronisasi.');
          } else {
            setCloudSyncError(
              err instanceof Error ? err.message : 'Pembaruan data tertunda.'
            );
          }
        })
        .finally(() => {
          setCloudSyncing(false);
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    storageTick,
    transactions,
    categories,
    schools,
    mediaList,
    suratList,
    rapatList,
    daftar1List,
    daftar1SiswaList,
    daftar1GuruList,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    agendaList,
    activityLogs,
    dashboardNotes,
    computeSnapshotDataSig,
  ]);

  const refreshMultiSchoolData = useCallback(async () => {
    if (!supabaseConfigured || !cloudUserId || (!isCloudAdmin && !isCloudSchoolOperator)) {
      return;
    }
    if (cloudAccess?.schemaMissing) return;

    setCloudRequestsLoading(true);
    try {
      const [reqs, cloudKep, cloudD1, cloudRapat, cloudPayments] = await Promise.all([
        fetchSchoolChangeRequests(),
        fetchCloudKepegawaianData(),
        fetchCloudDaftar1Data(),
        fetchCloudRapatData(),
        fetchCloudSchoolPaymentRecords(),
      ]);
      setSchoolChangeRequests(reqs);

      if (isCloudSchoolOperator) {
        setCloudProfilSekolah(cloudKep.profilSekolahList);
        setCloudProfilGuru(cloudKep.profilGuruList);
        setCloudProfilTendik(cloudKep.profilTendikList);
        if (!cloudD1.schemaMissing) {
          setCloudDaftar1Siswa(cloudD1.daftar1Siswa);
          setCloudDaftar1Guru(cloudD1.daftar1Guru);
          setCloudDaftar1List(cloudD1.daftar1Tendik);
        }
        if (!cloudRapat.schemaMissing) {
          setCloudRapatList(cloudRapat.rapatList);
        }
        if (!cloudPayments.schemaMissing) {
          setCloudSchoolPayments(cloudPayments.records);
        }
      }
    } catch {
      // Ignore transient network failures during background poll
    } finally {
      setCloudRequestsLoading(false);
    }
  }, [
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    isCloudSchoolOperator,
    cloudAccess?.schemaMissing,
  ]);

  // Track online/offline state quietly without popping up a blocking sync modal
  useEffect(() => {
    if (!cloudUserId || (!isCloudAdmin && !isCloudSchoolOperator)) return;

    const handleOffline = () => {
      wasOfflineRef.current = true;
    };

    const handleOnline = () => {
      wasOfflineRef.current = false;
      setOfflineQueueTick((t) => t + 1);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [cloudUserId, isCloudAdmin, isCloudSchoolOperator]);

  const handleConfirmOfflineSync = useCallback(async () => {
    if (!cloudUserId) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setOfflineSyncError('Koneksi internet belum tersedia. Coba lagi saat online.');
      return;
    }

    setOfflineSyncing(true);
    setOfflineSyncError(null);
    try {
      if (isCloudAdmin) {
        const rowSyncRes = await pushRowDiffNow();
        const snapshot = buildFullSnapshotRef.current();
        const res = await pushCloudBackup(
          cloudUserId,
          snapshot,
          totalPersistedRecordsRef.current
        );
        lastSyncedBackupSigRef.current = computeSnapshotDataSig(snapshot);
        pendingBackupPushRef.current = false;
        clearAdminOfflineDirty(cloudUserId);
        lastCloudStampRef.current = res.syncedAt;
        const syncedAt = rowSyncRes.handled ? rowSyncRes.syncedAt : res.syncedAt;
        setLastCloudSyncAtState(syncedAt);
        setCloudSyncError(null);
        setShowOfflineSyncModal(false);
        pushToast('Seluruh perubahan offline berhasil disinkronkan.');
        return;
      }

      if (isCloudSchoolOperator) {
        const result = await flushOfflineSchoolRequests(cloudUserId);
        await refreshMultiSchoolData();
        if (result.failed > 0) {
          setOfflineSyncError(
            result.lastError ||
              `${result.failed} pengajuan belum berhasil dikirim. Silakan coba lagi.`
          );
          if (result.synced > 0) {
            pushToast(`${result.synced} pengajuan berhasil disinkronkan.`);
          }
          return;
        }
        setShowOfflineSyncModal(false);
        pushToast(
          result.synced > 0
            ? `${result.synced} pengajuan offline berhasil disinkronkan ke Admin Utama.`
            : 'Tidak ada pengajuan tertunda untuk disinkronkan.'
        );
      }
    } catch (err) {
      setOfflineSyncError(
        err instanceof Error
          ? err.message
          : 'Gagal menyinkronkan data. Pastikan koneksi internet stabil.'
      );
    } finally {
      setOfflineSyncing(false);
    }
  }, [cloudUserId, isCloudAdmin, isCloudSchoolOperator, refreshMultiSchoolData, pushToast]);

  // Initial load & Realtime sync for 29-School Portal + Admin Approval Queue
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId) return;
    if (!isCloudAdmin && !isCloudSchoolOperator) return;
    if (cloudAccess?.schemaMissing) return;
    if (isCloudAdmin && cloudBackupReadyForUser !== cloudUserId) return;

    let active = true;
    void (async () => {
      setCloudRequestsLoading(true);
      try {
        const [reqs, cloudKep, cloudD1, cloudRapat, cloudPayments] = await Promise.all([
          fetchSchoolChangeRequests(),
          fetchCloudKepegawaianData(),
          fetchCloudDaftar1Data(),
          fetchCloudRapatData(),
          fetchCloudSchoolPaymentRecords(),
        ]);
        if (!active) return;
        setSchoolChangeRequests(reqs);

        if (isCloudSchoolOperator) {
          setCloudProfilSekolah(cloudKep.profilSekolahList);
          setCloudProfilGuru(cloudKep.profilGuruList);
          setCloudProfilTendik(cloudKep.profilTendikList);
          if (!cloudD1.schemaMissing) {
            setCloudDaftar1Siswa(cloudD1.daftar1Siswa);
            setCloudDaftar1Guru(cloudD1.daftar1Guru);
            setCloudDaftar1List(cloudD1.daftar1Tendik);
          }
          if (!cloudRapat.schemaMissing) {
            setCloudRapatList(cloudRapat.rapatList);
          }
          if (!cloudPayments.schemaMissing) {
            setCloudSchoolPayments(cloudPayments.records);
          }
        } else if (isCloudAdmin) {
          const curSekolah = profilSekolahListRef.current;
          const curGuru = profilGuruListRef.current;
          const curTendik = profilTendikListRef.current;
          const cloudEmpty =
            cloudKep.profilSekolahList.length === 0 &&
            cloudKep.profilGuruList.length === 0 &&
            cloudKep.profilTendikList.length === 0;
          const hasLocalData =
            curSekolah.length > 0 ||
            curGuru.length > 0 ||
            curTendik.length > 0;
          if (cloudEmpty && hasLocalData) {
            await syncAdminKepegawaianToCloud({
              profilSekolahList: curSekolah,
              profilGuruList: curGuru,
              profilTendikList: curTendik,
            });
          } else if (!cloudEmpty && !hasLocalData) {
            setProfilSekolahList(cloudKep.profilSekolahList);
            setProfilGuruList(cloudKep.profilGuruList);
            setProfilTendikList(cloudKep.profilTendikList);
          }
          cloudKepegawaianBootstrappedRef.current = cloudUserId;

          if (!cloudD1.schemaMissing) {
            const curD1S = daftar1SiswaListRef.current;
            const curD1G = daftar1GuruListRef.current;
            const curD1T = daftar1ListRef.current;
            const cloudD1Empty =
              cloudD1.daftar1Siswa.length === 0 &&
              cloudD1.daftar1Guru.length === 0 &&
              cloudD1.daftar1Tendik.length === 0;
            const hasLocalD1 =
              curD1S.length > 0 || curD1G.length > 0 || curD1T.length > 0;
            if (cloudD1Empty && hasLocalD1) {
              await syncAdminDaftar1ToCloud({
                daftar1Siswa: curD1S,
                daftar1Guru: curD1G,
                daftar1Tendik: curD1T,
              });
            } else if (!cloudD1Empty && !hasLocalD1) {
              setDaftar1SiswaList(cloudD1.daftar1Siswa);
              setDaftar1GuruList(cloudD1.daftar1Guru);
              setDaftar1List(cloudD1.daftar1Tendik);
            }
            cloudDaftar1BootstrappedRef.current = cloudUserId;
          }

          if (!cloudRapat.schemaMissing) {
            const curRapat = rapatListRef.current;
            if (cloudRapat.rapatList.length === 0 && curRapat.length > 0) {
              await syncAdminRapatToCloud(curRapat);
            } else if (cloudRapat.rapatList.length > 0 && curRapat.length === 0) {
              setRapatList(cloudRapat.rapatList);
            }
            cloudRapatBootstrappedRef.current = cloudUserId;
          }

          if (!cloudPayments.schemaMissing) {
            await syncAdminSchoolPaymentsToCloud(loadAllRekapKoranStates());
            cloudSchoolPaymentsBootstrappedRef.current = cloudUserId;
          }
        }
      } catch {
        // Silently ignore on initial mount
      } finally {
        if (active) setCloudRequestsLoading(false);
      }
    })();

    const unsubRequests = subscribeSchoolChangeRequestsRealtime(cloudUserId, () => {
      void fetchSchoolChangeRequests()
        .then((reqs) => {
          if (!active) return;
          setSchoolChangeRequests(reqs);
        })
        .catch(() => undefined);
      if (isCloudSchoolOperator) {
        void fetchCloudKepegawaianData()
          .then((cloudKep) => {
            if (!active) return;
            setCloudProfilSekolah(cloudKep.profilSekolahList);
            setCloudProfilGuru(cloudKep.profilGuruList);
            setCloudProfilTendik(cloudKep.profilTendikList);
          })
          .catch(() => undefined);
        void fetchCloudDaftar1Data()
          .then((cloudD1) => {
            if (!active || cloudD1.schemaMissing) return;
            setCloudDaftar1Siswa(cloudD1.daftar1Siswa);
            setCloudDaftar1Guru(cloudD1.daftar1Guru);
            setCloudDaftar1List(cloudD1.daftar1Tendik);
          })
          .catch(() => undefined);
        void fetchCloudRapatData()
          .then((cloudRapat) => {
            if (!active || cloudRapat.schemaMissing) return;
            setCloudRapatList(cloudRapat.rapatList);
          })
          .catch(() => undefined);
        void fetchCloudSchoolPaymentRecords()
          .then((cloudPayments) => {
            if (!active || cloudPayments.schemaMissing) return;
            setCloudSchoolPayments(cloudPayments.records);
          })
          .catch(() => undefined);
      }
    });

    const unsubKep = subscribeCloudKepegawaianRealtime(cloudUserId, () => {
      void fetchCloudKepegawaianData()
        .then((cloudKep) => {
          if (!active) return;
          if (isCloudSchoolOperator) {
            setCloudProfilSekolah(cloudKep.profilSekolahList);
            setCloudProfilGuru(cloudKep.profilGuruList);
            setCloudProfilTendik(cloudKep.profilTendikList);
          }
        })
        .catch(() => undefined);
    });

    const unsubD1 = subscribeCloudDaftar1Realtime(cloudUserId, () => {
      void fetchCloudDaftar1Data()
        .then((cloudD1) => {
          if (!active || cloudD1.schemaMissing) return;
          if (isCloudSchoolOperator) {
            setCloudDaftar1Siswa(cloudD1.daftar1Siswa);
            setCloudDaftar1Guru(cloudD1.daftar1Guru);
            setCloudDaftar1List(cloudD1.daftar1Tendik);
          }
        })
        .catch(() => undefined);
    });

    const unsubRapat = subscribeCloudRapatRealtime(cloudUserId, () => {
      void fetchCloudRapatData()
        .then((cloudRapat) => {
          if (!active || cloudRapat.schemaMissing) return;
          if (isCloudSchoolOperator) {
            setCloudRapatList(cloudRapat.rapatList);
          }
        })
        .catch(() => undefined);
    });

    const unsubSchoolPayments = subscribeCloudSchoolPaymentsRealtime(cloudUserId, () => {
      void fetchCloudSchoolPaymentRecords()
        .then((cloudPayments) => {
          if (!active || cloudPayments.schemaMissing) return;
          if (isCloudSchoolOperator) {
            setCloudSchoolPayments(cloudPayments.records);
          }
        })
        .catch(() => undefined);
    });

    return () => {
      active = false;
      unsubRequests();
      unsubKep();
      unsubD1();
      unsubRapat();
      unsubSchoolPayments();
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    isCloudSchoolOperator,
    cloudAccess?.schemaMissing,
    cloudBackupReadyForUser,
  ]);

  // Auto-publish Admin Kepegawaian changes to cloud_profil_* so 29 schools stay in sync
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId || !isCloudAdmin) return;
    if (cloudAccess?.schemaMissing) return;
    if (cloudKepegawaianBootstrappedRef.current !== cloudUserId) return;

    const timer = window.setTimeout(() => {
      void syncAdminKepegawaianToCloud({
        profilSekolahList,
        profilGuruList,
        profilTendikList,
      }).catch(() => undefined);
    }, 1600);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    cloudAccess?.schemaMissing,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
  ]);

  // Auto-publish Admin Daftar 1 changes to cloud_daftar1_* so 29 schools stay in sync
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId || !isCloudAdmin) return;
    if (cloudAccess?.schemaMissing) return;
    if (cloudDaftar1BootstrappedRef.current !== cloudUserId) return;

    const timer = window.setTimeout(() => {
      void syncAdminDaftar1ToCloud({
        daftar1Siswa: daftar1SiswaList,
        daftar1Guru: daftar1GuruList,
        daftar1Tendik: daftar1List,
      }).catch(() => undefined);
    }, 1800);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    cloudAccess?.schemaMissing,
    daftar1SiswaList,
    daftar1GuruList,
    daftar1List,
  ]);

  // Auto-publish Admin Rapat changes to cloud_rapat so 29 schools stay in sync
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId || !isCloudAdmin) return;
    if (cloudAccess?.schemaMissing) return;
    if (cloudRapatBootstrappedRef.current !== cloudUserId) return;

    const timer = window.setTimeout(() => {
      void syncAdminRapatToCloud(rapatList).catch(() => undefined);
    }, 1500);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    cloudAccess?.schemaMissing,
    rapatList,
  ]);

  // Auto-publish Admin Rekap Penerimaan SD changes to cloud_rekap_pembayaran_sekolah
  useEffect(() => {
    if (!dbHydrated || !supabaseConfigured || !cloudUserId || !isCloudAdmin) return;
    if (cloudAccess?.schemaMissing) return;
    if (cloudSchoolPaymentsBootstrappedRef.current !== cloudUserId) return;

    const timer = window.setTimeout(() => {
      void syncAdminSchoolPaymentsToCloud(loadAllRekapKoranStates()).catch(() => undefined);
    }, 1600);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    dbHydrated,
    supabaseConfigured,
    cloudUserId,
    isCloudAdmin,
    cloudAccess?.schemaMissing,
    rekapTick,
  ]);

  const handlePublishKepegawaianToCloud = useCallback(async () => {
    if (!isCloudAdmin) {
      pushToast('Hanya Admin Utama yang dapat mempublikasikan data ke 29 sekolah.', 'error');
      return;
    }
    try {
      const [res, d1Res, rapatRes, payRes] = await Promise.all([
        syncAdminKepegawaianToCloud({
          profilSekolahList,
          profilGuruList,
          profilTendikList,
        }),
        syncAdminDaftar1ToCloud({
          daftar1Siswa: daftar1SiswaList,
          daftar1Guru: daftar1GuruList,
          daftar1Tendik: daftar1List,
        }),
        syncAdminRapatToCloud(rapatList),
        syncAdminSchoolPaymentsToCloud(loadAllRekapKoranStates()),
      ]);
      cloudKepegawaianBootstrappedRef.current = cloudUserId;
      cloudDaftar1BootstrappedRef.current = cloudUserId;
      if (!rapatRes.schemaMissing) {
        cloudRapatBootstrappedRef.current = cloudUserId;
      }
      if (!payRes.schemaMissing) {
        cloudSchoolPaymentsBootstrappedRef.current = cloudUserId;
      }
      pushToast(
        `Data dipublikasikan (${res.sekolahCount} sekolah, ${res.guruCount} guru, ${res.tendikCount} tendik, ${d1Res.siswaCount + d1Res.guruCount + d1Res.tendikCount} Daftar 1, ${rapatRes.rapatCount} rapat, ${payRes.recordCount} rekap pembayaran).`
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Gagal mempublikasikan data kepegawaian ke Cloud.',
        'error'
      );
    }
  }, [
    isCloudAdmin,
    cloudUserId,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    daftar1SiswaList,
    daftar1GuruList,
    daftar1List,
    rapatList,
    pushToast,
  ]);

  const handlePushCloudNow = useCallback(async () => {
    if (!cloudUserId) {
      pushToast('Masuk terlebih dahulu untuk menyimpan data.', 'error');
      return;
    }
    setCloudSyncing(true);
    setCloudSyncError(null);
    try {
      const snapshot = buildFullSnapshotRef.current();
      const [rowSyncRes, res] = await Promise.all([
        pushRowDiffNow(),
        pushCloudBackup(cloudUserId, snapshot, totalPersistedRecordsRef.current),
      ]);
      lastSyncedBackupSigRef.current = computeSnapshotDataSig(snapshot);
      pendingBackupPushRef.current = false;
      clearAdminOfflineDirty(cloudUserId);
      lastCloudStampRef.current = res.syncedAt;
      const syncedAt = rowSyncRes.handled ? rowSyncRes.syncedAt : res.syncedAt;
      setLastCloudSyncAtState(syncedAt);
      cloudHydratedUserRef.current = cloudUserId;
      if (isCloudAdmin && !cloudAccess?.schemaMissing) {
        await Promise.all([
          syncAdminKepegawaianToCloud({
            profilSekolahList,
            profilGuruList,
            profilTendikList,
          }),
          syncAdminDaftar1ToCloud({
            daftar1Siswa: daftar1SiswaList,
            daftar1Guru: daftar1GuruList,
            daftar1Tendik: daftar1List,
          }),
        ]);
      }
      pushToast('Seluruh data berhasil disimpan.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan data.';
      setCloudSyncError(msg);
      pushToast(msg, 'error');
    } finally {
      setCloudSyncing(false);
    }
  }, [
    cloudUserId,
    isCloudAdmin,
    cloudAccess?.schemaMissing,
    profilSekolahList,
    profilGuruList,
    profilTendikList,
    daftar1SiswaList,
    daftar1GuruList,
    daftar1List,
    pushRowDiffNow,
    computeSnapshotDataSig,
    pushToast,
  ]);

  const handlePullCloudNow = useCallback(async () => {
    if (!cloudUserId) {
      pushToast('Masuk terlebih dahulu untuk memuat data.', 'error');
      return;
    }
    setCloudSyncing(true);
    setCloudSyncError(null);
    try {
      const remote = await fetchCloudBackup(cloudUserId);
      if (!remote) {
        pushToast('Belum ada cadangan data untuk akun ini.', 'error');
        return;
      }
      const expectedSig = computeIncomingSnapshotSigRef.current(remote.data);
      appliedRemoteBackupSigRef.current = expectedSig;
      lastSyncedBackupSigRef.current = expectedSig;
      pendingBackupPushRef.current = false;
      suppressCloudPushUntilRef.current = Date.now() + 1200;
      applyRestoredDatabaseSnapshot(
        remote.data,
        remote.deviceLabel || 'Sistem',
        'Memuat Data',
        { preserveTheme: true }
      );
      lastCloudStampRef.current = remote.clientUpdatedAt;
      setLastCloudSyncAt(remote.clientUpdatedAt);
      setLastCloudSyncAtState(remote.clientUpdatedAt);
      setLastSyncedCloudUserId(cloudUserId);
      setCloudBackupPulledAt(remote.clientUpdatedAt);
      cloudHydratedUserRef.current = cloudUserId;
      pushToast(
        `Data terbaru berhasil dimuat (${remote.data.transactions.length} transaksi).`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memuat data.';
      setCloudSyncError(msg);
      pushToast(msg, 'error');
    } finally {
      setCloudSyncing(false);
    }
  }, [cloudUserId, applyRestoredDatabaseSnapshot, pushToast]);

  const backupEvaluation = useMemo(() => {
    void storageTick;
    return evaluateBackupReminder(
      backupMeta,
      lastFileSyncAt,
      totalPersistedRecords
    );
  }, [backupMeta, lastFileSyncAt, totalPersistedRecords, storageTick]);

  const excelImportCounts = useMemo(() => {
    void storageTick;
    const rekapState = loadRekapKoranState();
    const scopedPenerimaanSdCount = !assignedSchool
      ? rekapState.penerimaanSd.length
      : rekapState.penerimaanSd.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool)).length;
    const scopedRincianInCount = !assignedSchool
      ? rekapState.rincianPemasukan.length
      : rekapState.rincianPemasukan.filter((i) =>
          doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)
        ).length;
    const rincianOutCount = assignedSchool ? 0 : rekapState.rincianPengeluaran.length;
    const koranCount = assignedSchool ? 0 : rekapState.pembayaranKoran.length;
    const masaPensiunCount = collectUnifiedAsnRecords(
      scopedProfilSekolahList,
      scopedProfilGuruList,
      scopedProfilTendikList
    ).length;

    return {
      dashboardAgenda: scopedAgendaList.length,
      administrasiSurat: scopedSuratList.length,
      daftar1Siswa: scopedDaftar1SiswaList.length,
      daftar1Guru: scopedDaftar1GuruList.length,
      daftar1Tendik: scopedDaftar1List.length,
      profilSekolah: scopedProfilSekolahList.length,
      profilGuru: scopedProfilGuruList.length,
      profilTendik: scopedProfilTendikList.length,
      masaPensiun: masaPensiunCount,
      keuanganRincian: scopedRincianInCount + rincianOutCount,
      keuanganPenerimaanSd: scopedPenerimaanSdCount,
      keuanganPembayaranKoran: koranCount,
    };
  }, [
    storageTick,
    assignedSchool,
    scopedAgendaList.length,
    scopedSuratList.length,
    scopedDaftar1SiswaList.length,
    scopedDaftar1GuruList.length,
    scopedDaftar1List.length,
    scopedProfilSekolahList,
    scopedProfilGuruList,
    scopedProfilTendikList,
  ]);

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
    const snapshot = buildFullLaptopSnapshot();
    exportDatabaseToJsonFile(snapshot);
    setBackupMeta(recordManualBackupNow());
    appendActivityLog(
      'pengaturan',
      'Ekspor Cadangan',
      `${scopedTransactions.length} transaksi dicadangkan`,
      {
        dataType: 'Cadangan JSON',
      }
    );
    pushToast('Cadangan database (.json) berhasil diunduh ke laptop.');
  }, [buildFullLaptopSnapshot, scopedTransactions.length, appendActivityLog, pushToast]);

  const handleRestoreDatabaseBackup = useCallback(
    async (file: File) => {
      if (assignedSchool) {
        pushToast(
          'Pemulihan cadangan penuh hanya dapat dilakukan oleh akun Admin / akses penuh.',
          'error'
        );
        return;
      }
      try {
        const text = await file.text();
        const restored = parseAndValidateDatabaseSnapshot(text);
        applyRestoredDatabaseSnapshot(restored, file.name, 'Pulihkan JSON');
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
    [assignedSchool, applyRestoredDatabaseSnapshot, pushToast]
  );

  const daftar1SchoolNames = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of [
      ...scopedDaftar1SiswaList,
      ...scopedDaftar1GuruList,
      ...scopedDaftar1List,
    ]) {
      const trimmed = item.namaSekolah.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, trimmed);
      }
    }
    return Array.from(seen.values());
  }, [scopedDaftar1SiswaList, scopedDaftar1GuruList, scopedDaftar1List]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return [...scopedTransactions]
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
  }, [scopedTransactions, filterMonth, typeFilter, searchQuery]);

  const handleSaveTransaction = useCallback(
    (payload: Omit<Transaction, 'id'>, editId?: string) => {
      if (assignedSchool && payload.jenis === 'keluar') {
        pushToast('Akun sekolah hanya dapat mencatat transaksi pemasukan.', 'error');
        return;
      }
      const normalizedPayload: Omit<Transaction, 'id'> = assignedSchool
        ? {
            ...payload,
            jenis: 'masuk',
            sekolah: assignedSchool.trim(),
          }
        : payload;
      const prefix = normalizedPayload.jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran';
      const txDataType =
        normalizedPayload.jenis === 'masuk'
          ? 'Transaksi Kas Masuk'
          : 'Transaksi Kas Keluar';
      if (editId) {
        setTransactions((prev) =>
          prev.map((item) => (item.id === editId ? { ...normalizedPayload, id: editId } : item))
        );
        setEditingTransaction(null);
        appendActivityLog(
          'keuangan',
          `Ubah ${prefix}`,
          `${normalizedPayload.keterangan} (${formatRupiah(normalizedPayload.nominal)})`,
          { dataType: txDataType, inputDate: normalizedPayload.tanggal }
        );
        pushToast('Perubahan transaksi berhasil disimpan.');
      } else {
        const newItem: Transaction = {
          ...normalizedPayload,
          id: `${Date.now()}${Math.random().toString(16).slice(2)}`,
        };
        setTransactions((prev) => [...prev, newItem]);
        appendActivityLog(
          'keuangan',
          `Catat ${prefix}`,
          `${normalizedPayload.keterangan} (${formatRupiah(normalizedPayload.nominal)})`,
          { dataType: txDataType, inputDate: normalizedPayload.tanggal }
        );
        pushToast('Transaksi baru berhasil ditambahkan.');
      }
    },
    [assignedSchool, appendActivityLog, pushToast]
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
        `${target.keterangan} (${formatRupiah(target.nominal)})`,
        {
          dataType: target.jenis === 'masuk' ? 'Transaksi Kas Masuk' : 'Transaksi Kas Keluar',
          inputDate: target.tanggal,
        }
      );
      pushToast('Transaksi berhasil dihapus.');
    } else {
      setTransactions([]);
      setEditingTransaction(null);
      appendActivityLog('keuangan', 'Reset Buku Kas', 'Semua transaksi dihapus', {
        dataType: 'Buku Kas',
      });
      pushToast('Semua catatan keuangan telah dihapus.');
    }
    setConfirmState(null);
  }, [confirmState, editingTransaction, appendActivityLog, pushToast]);

  const handleExportCsv = useCallback(
    (customItems?: Transaction[], periodMonth?: string) => {
      const source = customItems ?? scopedTransactions;
      const suffix = periodMonth ? `-${periodMonth}` : '';
      const ok = exportTransactionsToCsv(source, `laporan-keuangan${suffix}.csv`);
      if (ok) {
        appendActivityLog('keuangan', 'Ekspor CSV Kas', `${source.length} transaksi`, {
          dataType: 'Ekspor CSV Kas',
        });
        pushToast('File CSV berhasil diunduh.');
      } else {
        pushToast('Belum ada data transaksi untuk diekspor.', 'error');
      }
    },
    [scopedTransactions, appendActivityLog, pushToast]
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
      const normalizedPayload: Omit<SuratItem, 'id'> = assignedSchool
        ? { ...payload, schoolName: assignedSchool.trim() }
        : payload;
      const label = normalizedPayload.jenis === 'masuk' ? 'Surat Masuk' : 'Surat Keluar';
      if (editId) {
        setSuratList((prev) =>
          prev.map((item) => (item.id === editId ? { ...normalizedPayload, id: editId } : item))
        );
        appendActivityLog(
          'surat',
          `Ubah ${label}`,
          `${normalizedPayload.nomorSurat} — ${normalizedPayload.perihal}`,
          { dataType: label, inputDate: normalizedPayload.tanggal }
        );
        pushToast('Perubahan surat berhasil disimpan.');
      } else {
        const created: SuratItem = {
          ...normalizedPayload,
          id: `surat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setSuratList((prev) => [created, ...prev]);
        appendActivityLog(
          'surat',
          `Simpan ${label}`,
          `${normalizedPayload.nomorSurat} — ${normalizedPayload.perihal}`,
          { dataType: label, inputDate: normalizedPayload.tanggal }
        );
        pushToast('Surat baru berhasil disimpan.');
      }
    },
    [assignedSchool, appendActivityLog, pushToast]
  );

  const handleDeleteSurat = useCallback(
    (id: string) => {
      const target = suratList.find((item) => item.id === id);
      const label =
        target?.jenis === 'masuk'
          ? 'Surat Masuk'
          : target?.jenis === 'keluar'
            ? 'Surat Keluar'
            : 'Arsip Surat';
      setSuratList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog(
        'surat',
        'Hapus Surat',
        target ? `${target.nomorSurat} — ${target.perihal}` : id,
        { dataType: label, inputDate: target?.tanggal }
      );
      pushToast('Surat berhasil dihapus.');
    },
    [suratList, appendActivityLog, pushToast]
  );

  const handleSaveRapat = useCallback(
    (payload: Omit<RapatItem, 'id'>, editId?: string) => {
      if (effectiveWorkspaceRole !== 'admin') {
        pushToast('Akun sekolah hanya dapat melihat data rapat dari Admin.', 'error');
        return;
      }
      const normalizedPayload: Omit<RapatItem, 'id'> = assignedSchool
        ? { ...payload, schoolName: assignedSchool.trim() }
        : payload;
      if (editId) {
        setRapatList((prev) =>
          prev.map((item) =>
            item.id === editId ? { ...normalizedPayload, id: editId } : item
          )
        );
        appendActivityLog(
          'rapat',
          'Ubah Data Rapat',
          `${normalizedPayload.judul}${normalizedPayload.tempat ? ` (${normalizedPayload.tempat})` : ''}`,
          { dataType: 'Rapat & Notulen', inputDate: normalizedPayload.tanggal }
        );
        pushToast('Perubahan data rapat berhasil disimpan.');
      } else {
        const created: RapatItem = {
          ...normalizedPayload,
          id: `rapat-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setRapatList((prev) => [created, ...prev]);
        appendActivityLog(
          'rapat',
          'Catat Rapat Baru',
          `${normalizedPayload.judul}${normalizedPayload.tempat ? ` (${normalizedPayload.tempat})` : ''}`,
          { dataType: 'Rapat & Notulen', inputDate: normalizedPayload.tanggal }
        );
        pushToast('Catatan rapat baru berhasil disimpan.');
      }
    },
    [effectiveWorkspaceRole, assignedSchool, appendActivityLog, pushToast]
  );

  const handleDeleteRapat = useCallback(
    (id: string) => {
      if (effectiveWorkspaceRole !== 'admin') {
        pushToast('Akun sekolah hanya dapat melihat data rapat dari Admin.', 'error');
        return;
      }
      const target = rapatList.find((item) => item.id === id);
      setRapatList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog(
        'rapat',
        'Hapus Data Rapat',
        target ? target.judul : id,
        { dataType: 'Rapat & Notulen', inputDate: target?.tanggal }
      );
      pushToast('Catatan rapat berhasil dihapus.');
    },
    [effectiveWorkspaceRole, rapatList, appendActivityLog, pushToast]
  );

  const handleSaveDaftar1 = useCallback(
    (payload: Omit<Daftar1Item, 'id'>, editId?: string) => {
      const tanggalInput = payload.tanggalInput?.trim() || getTodayIso();
      const namaSekolahFinal = canonicalizeSchoolName(
        assignedSchool ? assignedSchool : payload.namaSekolah
      );
      const periodeLabel =
        payload.bulan && payload.tahun ? ` (${payload.bulan} ${payload.tahun})` : '';
      const normalizedPayload: Omit<Daftar1Item, 'id'> = {
        ...payload,
        namaSekolah: namaSekolahFinal,
        tanggalInput,
      };

      if (isCloudSchoolOperator && assignedSchool) {
        const recordId =
          editId ?? `d1-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const prevItem = editId
          ? cloudDaftar1List.find((item) => item.id === editId) ?? null
          : null;
        const afterItem: Daftar1Item = {
          ...normalizedPayload,
          id: recordId,
          namaSekolah: canonicalizeSchoolName(assignedSchool),
        };
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_tendik',
          action: editId ? 'update' : 'create',
          recordId,
          targetLabel: `${afterItem.namaSekolah}${periodeLabel}`,
          beforeData: prevItem as unknown as Record<string, unknown> | null,
          afterData: afterItem as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan ${editId ? 'perubahan' : 'penambahan'} Daftar 1 Tendik${periodeLabel} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan Daftar 1 Tendik.',
              'error'
            );
          });
        return;
      }

      if (editId) {
        setDaftar1List((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) => (item.id === editId ? { ...normalizedPayload, id: editId } : item))
          )
        );
        appendActivityLog(
          'daftar-1',
          'Perbarui Daftar 1 Tendik',
          `${namaSekolahFinal}${periodeLabel}`,
          { dataType: 'Daftar 1 Tendik', inputDate: tanggalInput }
        );
        pushToast('Baris Daftar 1 Tendik berhasil diperbarui.');
      } else {
        const created: Daftar1Item = {
          ...normalizedPayload,
          id: `d1-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setDaftar1List((prev) => sortDaftar1ItemsBySchool([...prev, created]));
        appendActivityLog(
          'daftar-1',
          'Tambah Daftar 1 Tendik',
          `${namaSekolahFinal}${periodeLabel}`,
          { dataType: 'Daftar 1 Tendik', inputDate: tanggalInput }
        );
        pushToast('Data berhasil ditambahkan ke Daftar 1 Tendik.');
      }
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      cloudDaftar1List,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleDeleteDaftar1 = useCallback(
    (id: string) => {
      if (isCloudSchoolOperator && assignedSchool) {
        const target = cloudDaftar1List.find((item) => item.id === id);
        if (!target) return;
        const periodeLabel =
          target.bulan && target.tahun ? ` (${target.bulan} ${target.tahun})` : '';
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_tendik',
          action: 'delete',
          recordId: id,
          targetLabel: `${target.namaSekolah}${periodeLabel}`,
          beforeData: target as unknown as Record<string, unknown>,
          afterData: null,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan hapus Daftar 1 Tendik${periodeLabel} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan hapus Daftar 1 Tendik.',
              'error'
            );
          });
        return;
      }

      const target = daftar1List.find((item) => item.id === id);
      setDaftar1List((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('daftar-1', 'Hapus Daftar 1 Tendik', target?.namaSekolah ?? id, {
        dataType: 'Daftar 1 Tendik',
        inputDate: target?.tanggalInput,
      });
      pushToast('Baris Daftar 1 Tendik berhasil dihapus.');
    },
    [
      isCloudSchoolOperator,
      assignedSchool,
      cloudDaftar1List,
      daftar1List,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleSaveDaftar1Guru = useCallback(
    (payload: Omit<Daftar1GuruItem, 'id'>, editId?: string) => {
      const tanggalInput = payload.tanggalInput?.trim() || getTodayIso();
      const namaSekolahFinal = canonicalizeSchoolName(
        assignedSchool ? assignedSchool : payload.namaSekolah
      );
      const periodeLabel =
        payload.bulan && payload.tahun ? ` (${payload.bulan} ${payload.tahun})` : '';
      const normalizedPayload: Omit<Daftar1GuruItem, 'id'> = {
        ...payload,
        namaSekolah: namaSekolahFinal,
        tanggalInput,
      };

      if (isCloudSchoolOperator && assignedSchool) {
        const recordId =
          editId ?? `d1g-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const prevItem = editId
          ? cloudDaftar1Guru.find((item) => item.id === editId) ?? null
          : null;
        const afterItem: Daftar1GuruItem = {
          ...normalizedPayload,
          id: recordId,
          namaSekolah: canonicalizeSchoolName(assignedSchool),
        };
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_guru',
          action: editId ? 'update' : 'create',
          recordId,
          targetLabel: `${afterItem.namaSekolah}${periodeLabel}`,
          beforeData: prevItem as unknown as Record<string, unknown> | null,
          afterData: afterItem as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan ${editId ? 'perubahan' : 'penambahan'} Daftar 1 Guru${periodeLabel} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan Daftar 1 Guru.',
              'error'
            );
          });
        return;
      }

      if (editId) {
        setDaftar1GuruList((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) => (item.id === editId ? { ...normalizedPayload, id: editId } : item))
          )
        );
        appendActivityLog(
          'daftar-1',
          'Perbarui Daftar 1 Guru',
          `${namaSekolahFinal}${periodeLabel}`,
          { dataType: 'Daftar 1 Guru', inputDate: tanggalInput }
        );
        pushToast('Baris Daftar 1 Guru berhasil diperbarui.');
      } else {
        const created: Daftar1GuruItem = {
          ...normalizedPayload,
          id: `d1g-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setDaftar1GuruList((prev) => sortDaftar1ItemsBySchool([...prev, created]));
        appendActivityLog(
          'daftar-1',
          'Tambah Daftar 1 Guru',
          `${namaSekolahFinal}${periodeLabel}`,
          { dataType: 'Daftar 1 Guru', inputDate: tanggalInput }
        );
        pushToast('Data berhasil ditambahkan ke Daftar 1 Guru.');
      }
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      cloudDaftar1Guru,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleDeleteDaftar1Guru = useCallback(
    (id: string) => {
      if (isCloudSchoolOperator && assignedSchool) {
        const target = cloudDaftar1Guru.find((item) => item.id === id);
        if (!target) return;
        const periodeLabel =
          target.bulan && target.tahun ? ` (${target.bulan} ${target.tahun})` : '';
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_guru',
          action: 'delete',
          recordId: id,
          targetLabel: `${target.namaSekolah}${periodeLabel}`,
          beforeData: target as unknown as Record<string, unknown>,
          afterData: null,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan hapus Daftar 1 Guru${periodeLabel} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan hapus Daftar 1 Guru.',
              'error'
            );
          });
        return;
      }

      const target = daftar1GuruList.find((item) => item.id === id);
      setDaftar1GuruList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('daftar-1', 'Hapus Daftar 1 Guru', target?.namaSekolah ?? id, {
        dataType: 'Daftar 1 Guru',
        inputDate: target?.tanggalInput,
      });
      pushToast('Baris Daftar 1 Guru berhasil dihapus.');
    },
    [
      isCloudSchoolOperator,
      assignedSchool,
      cloudDaftar1Guru,
      daftar1GuruList,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleSaveDaftar1Siswa = useCallback(
    (payload: Omit<Daftar1SiswaItem, 'id'>, editId?: string) => {
      const tanggalInput = payload.tanggalInput?.trim() || getTodayIso();
      const namaSekolahFinal = canonicalizeSchoolName(
        assignedSchool ? assignedSchool : payload.namaSekolah
      );
      const periodeLabel =
        payload.bulan && payload.tahun ? ` (${payload.bulan} ${payload.tahun})` : '';
      const normalizedPayload: Omit<Daftar1SiswaItem, 'id'> = {
        ...payload,
        namaSekolah: namaSekolahFinal,
        tanggalInput,
      };

      if (isCloudSchoolOperator && assignedSchool) {
        const recordId =
          editId ?? `d1s-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const prevItem = editId
          ? cloudDaftar1Siswa.find((item) => item.id === editId) ?? null
          : null;
        const afterItem: Daftar1SiswaItem = {
          ...normalizedPayload,
          id: recordId,
          namaSekolah: canonicalizeSchoolName(assignedSchool),
        };
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_siswa',
          action: editId ? 'update' : 'create',
          recordId,
          targetLabel: `${afterItem.namaSekolah}${periodeLabel}`,
          beforeData: prevItem as unknown as Record<string, unknown> | null,
          afterData: afterItem as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan ${editId ? 'perubahan' : 'penambahan'} Daftar 1 Siswa${periodeLabel} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan Daftar 1 Siswa.',
              'error'
            );
          });
        return;
      }

      if (editId) {
        setDaftar1SiswaList((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) => (item.id === editId ? { ...normalizedPayload, id: editId } : item))
          )
        );
        appendActivityLog(
          'daftar-1',
          'Perbarui Daftar 1 Siswa',
          `${namaSekolahFinal}${periodeLabel}`,
          { dataType: 'Daftar 1 Siswa', inputDate: tanggalInput }
        );
        pushToast('Baris Daftar 1 Siswa berhasil diperbarui.');
      } else {
        const created: Daftar1SiswaItem = {
          ...normalizedPayload,
          id: `d1s-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setDaftar1SiswaList((prev) => sortDaftar1ItemsBySchool([...prev, created]));
        appendActivityLog(
          'daftar-1',
          'Tambah Daftar 1 Siswa',
          `${namaSekolahFinal}${periodeLabel}`,
          { dataType: 'Daftar 1 Siswa', inputDate: tanggalInput }
        );
        pushToast('Data berhasil ditambahkan ke Daftar 1 Siswa.');
      }
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      cloudDaftar1Siswa,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleDeleteDaftar1Siswa = useCallback(
    (id: string) => {
      if (isCloudSchoolOperator && assignedSchool) {
        const target = cloudDaftar1Siswa.find((item) => item.id === id);
        if (!target) return;
        const periodeLabel =
          target.bulan && target.tahun ? ` (${target.bulan} ${target.tahun})` : '';
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_siswa',
          action: 'delete',
          recordId: id,
          targetLabel: `${target.namaSekolah}${periodeLabel}`,
          beforeData: target as unknown as Record<string, unknown>,
          afterData: null,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan hapus Daftar 1 Siswa${periodeLabel} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan hapus Daftar 1 Siswa.',
              'error'
            );
          });
        return;
      }

      const target = daftar1SiswaList.find((item) => item.id === id);
      setDaftar1SiswaList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('daftar-1', 'Hapus Daftar 1 Siswa', target?.namaSekolah ?? id, {
        dataType: 'Daftar 1 Siswa',
        inputDate: target?.tanggalInput,
      });
      pushToast('Baris Daftar 1 Siswa berhasil dihapus.');
    },
    [
      isCloudSchoolOperator,
      assignedSchool,
      cloudDaftar1Siswa,
      daftar1SiswaList,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleImportSchoolsToDaftar1 = useCallback(
    (category: Daftar1Category, targetBulan?: string, targetTahun?: string) => {
      if (!assignedSchool && scopedSchools.length === 0 && scopedProfilSekolahList.length === 0) {
        pushToast('Belum ada data sekolah yang terdaftar.', 'error');
        return;
      }
      const fallback = getDefaultBulanTahun();
      const bulan = targetBulan && targetBulan !== 'SEMUA' ? targetBulan : fallback.bulan;
      const tahun = targetTahun && targetTahun !== 'SEMUA' ? targetTahun : fallback.tahun;

      const baseNames = [
        ...scopedProfilSekolahList.map((p) => canonicalizeSchoolName(p.namaSekolah)),
        ...scopedSchools.map((s) => canonicalizeSchoolName(s.nama)),
      ].filter(Boolean);
      if (assignedSchool && baseNames.length === 0) {
        baseNames.push(canonicalizeSchoolName(assignedSchool));
      }

      const sourceSchoolNames = sortByCanonicalSchool(
        Array.from(
          new Map(baseNames.map((nama) => [normalizeSchoolKey(nama), nama])).values()
        ),
        (nama) => nama
      );

      const resolveSchoolMeta = (nama: string) => {
        const key = normalizeSchoolKey(nama);
        const profil = scopedProfilSekolahList.find(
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

      const todayIso = getTodayIso();

      if (category === 'siswa') {
        const existingNames = new Set(
          scopedDaftar1SiswaList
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
              tanggalInput: todayIso,
            };
          });
        if (toAdd.length === 0) {
          pushToast(`Semua sekolah terdaftar sudah ada di Daftar 1 Siswa (${bulan} ${tahun}).`);
          return;
        }
        if (isCloudSchoolOperator && assignedSchool) {
          const item = toAdd[0];
          void submitSchoolChangeRequest({
            schoolName: assignedSchool,
            entityType: 'daftar1_siswa',
            action: 'create',
            recordId: item.id,
            targetLabel: `${item.namaSekolah} (${bulan} ${tahun})`,
            beforeData: null,
            afterData: item as unknown as Record<string, unknown>,
          })
            .then((req) => {
              setSchoolChangeRequests((prev) => [req, ...prev]);
              pushToast(
                `Pengajuan Daftar 1 Siswa (${bulan} ${tahun}) dikirim ke Admin Utama.`
              );
            })
            .catch((err) => {
              pushToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal mengajukan Daftar 1 Siswa.',
                'error'
              );
            });
          return;
        }
        setDaftar1SiswaList((prev) => sortDaftar1ItemsBySchool([...prev, ...toAdd]));
        appendActivityLog(
          'daftar-1',
          'Impor Sekolah ke Daftar 1 Siswa',
          `${toAdd.length} sekolah (${bulan} ${tahun})`,
          { dataType: 'Daftar 1 Siswa', inputDate: todayIso }
        );
        pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Siswa (${bulan} ${tahun}).`);
        return;
      }

      if (category === 'guru') {
        const existingNames = new Set(
          scopedDaftar1GuruList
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
              tanggalInput: todayIso,
            };
          });
        if (toAdd.length === 0) {
          pushToast(`Semua sekolah terdaftar sudah ada di Daftar 1 Guru (${bulan} ${tahun}).`);
          return;
        }
        if (isCloudSchoolOperator && assignedSchool) {
          const item = toAdd[0];
          void submitSchoolChangeRequest({
            schoolName: assignedSchool,
            entityType: 'daftar1_guru',
            action: 'create',
            recordId: item.id,
            targetLabel: `${item.namaSekolah} (${bulan} ${tahun})`,
            beforeData: null,
            afterData: item as unknown as Record<string, unknown>,
          })
            .then((req) => {
              setSchoolChangeRequests((prev) => [req, ...prev]);
              pushToast(
                `Pengajuan Daftar 1 Guru (${bulan} ${tahun}) dikirim ke Admin Utama.`
              );
            })
            .catch((err) => {
              pushToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal mengajukan Daftar 1 Guru.',
                'error'
              );
            });
          return;
        }
        setDaftar1GuruList((prev) => sortDaftar1ItemsBySchool([...prev, ...toAdd]));
        appendActivityLog(
          'daftar-1',
          'Impor Sekolah ke Daftar 1 Guru',
          `${toAdd.length} sekolah (${bulan} ${tahun})`,
          { dataType: 'Daftar 1 Guru', inputDate: todayIso }
        );
        pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Guru (${bulan} ${tahun}).`);
        return;
      }

      const existingNames = new Set(
        scopedDaftar1List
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
            tanggalInput: todayIso,
          };
        });

      if (toAdd.length === 0) {
        pushToast(`Semua sekolah terdaftar sudah ada di Daftar 1 Tendik (${bulan} ${tahun}).`);
        return;
      }

      if (isCloudSchoolOperator && assignedSchool) {
        const item = toAdd[0];
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_tendik',
          action: 'create',
          recordId: item.id,
          targetLabel: `${item.namaSekolah} (${bulan} ${tahun})`,
          beforeData: null,
          afterData: item as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan Daftar 1 Tendik (${bulan} ${tahun}) dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengajukan Daftar 1 Tendik.',
              'error'
            );
          });
        return;
      }

      setDaftar1List((prev) => sortDaftar1ItemsBySchool([...prev, ...toAdd]));
      appendActivityLog(
        'daftar-1',
        'Impor Sekolah ke Daftar 1 Tendik',
        `${toAdd.length} sekolah (${bulan} ${tahun})`,
        { dataType: 'Daftar 1 Tendik', inputDate: todayIso }
      );
      pushToast(`${toAdd.length} sekolah berhasil ditambahkan ke Daftar 1 Tendik (${bulan} ${tahun}).`);
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      scopedSchools,
      scopedProfilSekolahList,
      scopedDaftar1SiswaList,
      scopedDaftar1GuruList,
      scopedDaftar1List,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleLoadDaftar1Template = useCallback(
    (category: Daftar1Category, targetBulan?: string, targetTahun?: string) => {
      const fallback = getDefaultBulanTahun();
      const bulan = targetBulan && targetBulan !== 'SEMUA' ? targetBulan : fallback.bulan;
      const tahun = targetTahun && targetTahun !== 'SEMUA' ? targetTahun : fallback.tahun;

      const todayIso = getTodayIso();
      const matchingPresets = assignedSchool
        ? DAFTAR1_SCHOOL_PRESETS.filter((p) =>
            matchesScopedSchool(p.namaSekolah, assignedSchool)
          )
        : DAFTAR1_SCHOOL_PRESETS;
      const presetsToUse =
        assignedSchool && matchingPresets.length === 0
          ? [
              {
                namaSekolah: assignedSchool.trim(),
                statusSekolah: 'N' as const,
                npsn: '',
                thPendirian: '',
              },
            ]
          : matchingPresets;

      if (category === 'siswa') {
        const existingNames = new Set(
          scopedDaftar1SiswaList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
            .map((item) => normalizeSchoolKey(item.namaSekolah))
        );
        const toAdd: Daftar1SiswaItem[] = presetsToUse
          .filter((preset) => !existingNames.has(normalizeSchoolKey(preset.namaSekolah)))
          .map((preset, idx) => ({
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
            tanggalInput: todayIso,
          }));
        if (toAdd.length === 0) {
          pushToast(`Sekolah Format Daftar 1 Siswa sudah ada pada ${bulan} ${tahun}.`);
          return;
        }
        if (isCloudSchoolOperator && assignedSchool) {
          const item = toAdd[0];
          void submitSchoolChangeRequest({
            schoolName: assignedSchool,
            entityType: 'daftar1_siswa',
            action: 'create',
            recordId: item.id,
            targetLabel: `${item.namaSekolah} (${bulan} ${tahun})`,
            beforeData: null,
            afterData: item as unknown as Record<string, unknown>,
          })
            .then((req) => {
              setSchoolChangeRequests((prev) => [req, ...prev]);
              pushToast(
                `Pengajuan template Daftar 1 Siswa (${bulan} ${tahun}) dikirim ke Admin Utama.`
              );
            })
            .catch((err) => {
              pushToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal mengajukan template Daftar 1 Siswa.',
                'error'
              );
            });
          return;
        }
        setDaftar1SiswaList((prev) => sortDaftar1ItemsBySchool([...prev, ...toAdd]));
        appendActivityLog(
          'daftar-1',
          'Muat Template Daftar 1 Siswa',
          `${toAdd.length} sekolah (${bulan} ${tahun})`,
          { dataType: 'Daftar 1 Siswa', inputDate: todayIso }
        );
        pushToast(`${toAdd.length} sekolah Format Daftar 1 Siswa (${bulan} ${tahun}) berhasil dimuat.`);
        return;
      }

      if (category === 'guru') {
        const existingNames = new Set(
          scopedDaftar1GuruList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
            .map((item) => normalizeSchoolKey(item.namaSekolah))
        );
        const toAdd: Daftar1GuruItem[] = presetsToUse
          .filter((preset) => !existingNames.has(normalizeSchoolKey(preset.namaSekolah)))
          .map((preset, idx) => ({
            id: `d1g-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
            ...createEmptyDaftar1GuruPayload(
              preset.namaSekolah,
              preset.statusSekolah,
              preset.npsn,
              bulan,
              tahun
            ),
            tanggalInput: todayIso,
          }));
        if (toAdd.length === 0) {
          pushToast(`Sekolah Format Daftar 1 Guru sudah ada pada ${bulan} ${tahun}.`);
          return;
        }
        if (isCloudSchoolOperator && assignedSchool) {
          const item = toAdd[0];
          void submitSchoolChangeRequest({
            schoolName: assignedSchool,
            entityType: 'daftar1_guru',
            action: 'create',
            recordId: item.id,
            targetLabel: `${item.namaSekolah} (${bulan} ${tahun})`,
            beforeData: null,
            afterData: item as unknown as Record<string, unknown>,
          })
            .then((req) => {
              setSchoolChangeRequests((prev) => [req, ...prev]);
              pushToast(
                `Pengajuan template Daftar 1 Guru (${bulan} ${tahun}) dikirim ke Admin Utama.`
              );
            })
            .catch((err) => {
              pushToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal mengajukan template Daftar 1 Guru.',
                'error'
              );
            });
          return;
        }
        setDaftar1GuruList((prev) => sortDaftar1ItemsBySchool([...prev, ...toAdd]));
        appendActivityLog(
          'daftar-1',
          'Muat Template Daftar 1 Guru',
          `${toAdd.length} sekolah (${bulan} ${tahun})`,
          { dataType: 'Daftar 1 Guru', inputDate: todayIso }
        );
        pushToast(`${toAdd.length} sekolah Format Daftar 1 Guru (${bulan} ${tahun}) berhasil dimuat.`);
        return;
      }

      const existingNames = new Set(
        scopedDaftar1List
          .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, bulan, tahun))
          .map((item) => normalizeSchoolKey(item.namaSekolah))
      );
      const toAdd: Daftar1Item[] = presetsToUse
        .filter((preset) => !existingNames.has(normalizeSchoolKey(preset.namaSekolah)))
        .map((preset, idx) => ({
          id: `d1-tendik-preset-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
          ...createEmptyDaftar1Payload(
            preset.namaSekolah,
            preset.statusSekolah,
            preset.npsn,
            bulan,
            tahun
          ),
          tanggalInput: todayIso,
        }));

      if (toAdd.length === 0) {
        pushToast(`Sekolah Format Daftar 1 Tendik sudah ada pada ${bulan} ${tahun}.`);
        return;
      }

      if (isCloudSchoolOperator && assignedSchool) {
        const item = toAdd[0];
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_tendik',
          action: 'create',
          recordId: item.id,
          targetLabel: `${item.namaSekolah} (${bulan} ${tahun})`,
          beforeData: null,
          afterData: item as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan template Daftar 1 Tendik (${bulan} ${tahun}) dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengajukan template Daftar 1 Tendik.',
              'error'
            );
          });
        return;
      }

      setDaftar1List((prev) => sortDaftar1ItemsBySchool([...prev, ...toAdd]));
      appendActivityLog(
        'daftar-1',
        'Muat Template Daftar 1 Tendik',
        `${toAdd.length} sekolah (${bulan} ${tahun})`,
        { dataType: 'Daftar 1 Tendik', inputDate: todayIso }
      );
      pushToast(`${toAdd.length} sekolah Format Daftar 1 Tendik (${bulan} ${tahun}) berhasil dimuat.`);
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      scopedDaftar1SiswaList,
      scopedDaftar1GuruList,
      scopedDaftar1List,
      appendActivityLog,
      pushToast,
    ]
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
      const todayIso = getTodayIso();

      if (category === 'siswa') {
        const sourceRows = scopedDaftar1SiswaList.filter((item) =>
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
          scopedDaftar1SiswaList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, targetBulan, targetTahun))
            .map((item) => normalizeSchoolKey(item.namaSekolah))
        );
        const copied: Daftar1SiswaItem[] = sourceRows
          .filter((item) => !existingInTarget.has(normalizeSchoolKey(item.namaSekolah)))
          .map((item, idx) => {
            const cloned = JSON.parse(JSON.stringify(item)) as Daftar1SiswaItem;
            return {
              ...cloned,
              namaSekolah: canonicalizeSchoolName(cloned.namaSekolah),
              id: `d1s-copy-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              bulan: targetBulan,
              tahun: targetTahun,
              tanggalInput: todayIso,
            };
          });
        if (copied.length === 0) {
          pushToast(
            `Semua data sekolah Siswa dari ${prevPeriod.bulan} ${prevPeriod.tahun} sudah ada di ${targetBulan} ${targetTahun}.`
          );
          return;
        }
        if (isCloudSchoolOperator && assignedSchool) {
          const item = copied[0];
          void submitSchoolChangeRequest({
            schoolName: assignedSchool,
            entityType: 'daftar1_siswa',
            action: 'create',
            recordId: item.id,
            targetLabel: `${item.namaSekolah} (${targetBulan} ${targetTahun})`,
            beforeData: null,
            afterData: item as unknown as Record<string, unknown>,
          })
            .then((req) => {
              setSchoolChangeRequests((prev) => [req, ...prev]);
              pushToast(
                `Pengajuan salin Daftar 1 Siswa ke ${targetBulan} ${targetTahun} dikirim ke Admin Utama.`
              );
            })
            .catch((err) => {
              pushToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal mengajukan salinan Daftar 1 Siswa.',
                'error'
              );
            });
          return;
        }
        setDaftar1SiswaList((prev) => sortDaftar1ItemsBySchool([...prev, ...copied]));
        appendActivityLog(
          'daftar-1',
          'Salin Daftar 1 Siswa',
          `${copied.length} sekolah (${prevPeriod.bulan} ${prevPeriod.tahun} → ${targetBulan} ${targetTahun})`,
          { dataType: 'Daftar 1 Siswa', inputDate: todayIso }
        );
        pushToast(
          `${copied.length} data Siswa berhasil disalin dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${targetBulan} ${targetTahun}.`
        );
        return;
      }

      if (category === 'guru') {
        const sourceRows = scopedDaftar1GuruList.filter((item) =>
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
          scopedDaftar1GuruList
            .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, targetBulan, targetTahun))
            .map((item) => normalizeSchoolKey(item.namaSekolah))
        );
        const copied: Daftar1GuruItem[] = sourceRows
          .filter((item) => !existingInTarget.has(normalizeSchoolKey(item.namaSekolah)))
          .map((item, idx) => {
            const cloned = JSON.parse(JSON.stringify(item)) as Daftar1GuruItem;
            return {
              ...cloned,
              namaSekolah: canonicalizeSchoolName(cloned.namaSekolah),
              id: `d1g-copy-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
              bulan: targetBulan,
              tahun: targetTahun,
              tanggalInput: todayIso,
            };
          });
        if (copied.length === 0) {
          pushToast(
            `Semua data sekolah Guru dari ${prevPeriod.bulan} ${prevPeriod.tahun} sudah ada di ${targetBulan} ${targetTahun}.`
          );
          return;
        }
        if (isCloudSchoolOperator && assignedSchool) {
          const item = copied[0];
          void submitSchoolChangeRequest({
            schoolName: assignedSchool,
            entityType: 'daftar1_guru',
            action: 'create',
            recordId: item.id,
            targetLabel: `${item.namaSekolah} (${targetBulan} ${targetTahun})`,
            beforeData: null,
            afterData: item as unknown as Record<string, unknown>,
          })
            .then((req) => {
              setSchoolChangeRequests((prev) => [req, ...prev]);
              pushToast(
                `Pengajuan salin Daftar 1 Guru ke ${targetBulan} ${targetTahun} dikirim ke Admin Utama.`
              );
            })
            .catch((err) => {
              pushToast(
                err instanceof Error
                  ? err.message
                  : 'Gagal mengajukan salinan Daftar 1 Guru.',
                'error'
              );
            });
          return;
        }
        setDaftar1GuruList((prev) => sortDaftar1ItemsBySchool([...prev, ...copied]));
        appendActivityLog(
          'daftar-1',
          'Salin Daftar 1 Guru',
          `${copied.length} sekolah (${prevPeriod.bulan} ${prevPeriod.tahun} → ${targetBulan} ${targetTahun})`,
          { dataType: 'Daftar 1 Guru', inputDate: todayIso }
        );
        pushToast(
          `${copied.length} data Guru berhasil disalin dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${targetBulan} ${targetTahun}.`
        );
        return;
      }

      const sourceRows = scopedDaftar1List.filter((item) =>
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
        scopedDaftar1List
          .filter((item) => matchesDaftar1Period(item.bulan, item.tahun, targetBulan, targetTahun))
          .map((item) => normalizeSchoolKey(item.namaSekolah))
      );
      const copied: Daftar1Item[] = sourceRows
        .filter((item) => !existingInTarget.has(normalizeSchoolKey(item.namaSekolah)))
        .map((item, idx) => {
          const cloned = JSON.parse(JSON.stringify(item)) as Daftar1Item;
          return {
            ...cloned,
            namaSekolah: canonicalizeSchoolName(cloned.namaSekolah),
            id: `d1-copy-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`,
            bulan: targetBulan,
            tahun: targetTahun,
            tanggalInput: todayIso,
          };
        });
      if (copied.length === 0) {
        pushToast(
          `Semua data sekolah Tendik dari ${prevPeriod.bulan} ${prevPeriod.tahun} sudah ada di ${targetBulan} ${targetTahun}.`
        );
        return;
      }
      if (isCloudSchoolOperator && assignedSchool) {
        const item = copied[0];
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'daftar1_tendik',
          action: 'create',
          recordId: item.id,
          targetLabel: `${item.namaSekolah} (${targetBulan} ${targetTahun})`,
          beforeData: null,
          afterData: item as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan salin Daftar 1 Tendik ke ${targetBulan} ${targetTahun} dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengajukan salinan Daftar 1 Tendik.',
              'error'
            );
          });
        return;
      }
      setDaftar1List((prev) => sortDaftar1ItemsBySchool([...prev, ...copied]));
      appendActivityLog(
        'daftar-1',
        'Salin Daftar 1 Tendik',
        `${copied.length} sekolah (${prevPeriod.bulan} ${prevPeriod.tahun} → ${targetBulan} ${targetTahun})`,
        { dataType: 'Daftar 1 Tendik', inputDate: todayIso }
      );
      pushToast(
        `${copied.length} data Tendik berhasil disalin dari ${prevPeriod.bulan} ${prevPeriod.tahun} ke ${targetBulan} ${targetTahun}.`
      );
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      scopedDaftar1SiswaList,
      scopedDaftar1GuruList,
      scopedDaftar1List,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleSaveAgenda = useCallback(
    (payload: Omit<AgendaItem, 'id' | 'selesai' | 'createdAt'>) => {
      const created: AgendaItem = {
        ...payload,
        schoolName: assignedSchool ? assignedSchool.trim() : payload.schoolName,
        id: `agenda-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        selesai: false,
        createdAt: new Date().toISOString(),
      };
      setAgendaList((prev) => [created, ...prev]);
      appendActivityLog(
        'agenda',
        'Tambah Agenda',
        `${payload.judul} (${payload.tanggal}${payload.waktu ? ` · ${payload.waktu}` : ''})`,
        { dataType: `Agenda ${payload.kategori}`, inputDate: payload.tanggal }
      );
      pushToast('Agenda kegiatan berhasil ditambahkan.');
    },
    [assignedSchool, appendActivityLog, pushToast]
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
        target.judul,
        { dataType: `Agenda ${target.kategori}`, inputDate: target.tanggal }
      );
    },
    [agendaList, appendActivityLog]
  );

  const handleDeleteAgenda = useCallback(
    (id: string) => {
      const target = agendaList.find((item) => item.id === id);
      setAgendaList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('agenda', 'Hapus Agenda', target?.judul ?? id, {
        dataType: target ? `Agenda ${target.kategori}` : 'Agenda Kerja',
        inputDate: target?.tanggal,
      });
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
          schoolName: assignedSchool || undefined,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setDashboardNotes((prev) => [created, ...prev]);
        pushToast('Catatan manual berhasil ditambahkan.');
      }
    },
    [assignedSchool, pushToast]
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
      const cleanedNew = canonicalizeSchoolName(params.namaSekolah);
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
        return sortSchoolItems(next);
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
        sortDaftar1ItemsBySchool(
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
        )
      );
      setDaftar1GuruList((prev) =>
        sortDaftar1ItemsBySchool(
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
        )
      );
      setDaftar1List((prev) =>
        sortDaftar1ItemsBySchool(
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
        )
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
      const namaSekolahFinal = canonicalizeSchoolName(
        assignedSchool ? assignedSchool : payload.namaSekolah
      );
      const normalizedPayload: Omit<ProfilSekolahItem, 'id'> = {
        ...payload,
        namaSekolah: namaSekolahFinal,
      };

      if (isCloudSchoolOperator && assignedSchool) {
        const recordId =
          editId ?? `ps-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const prevItem = editId
          ? cloudProfilSekolah.find((item) => item.id === editId) ?? null
          : null;
        const afterItem: ProfilSekolahItem = {
          ...normalizedPayload,
          id: recordId,
        };
        void submitSchoolChangeRequest({
          schoolName: namaSekolahFinal,
          entityType: 'profil_sekolah',
          action: editId ? 'update' : 'create',
          recordId,
          targetLabel: namaSekolahFinal,
          beforeData: prevItem as unknown as Record<string, unknown> | null,
          afterData: afterItem as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan ${editId ? 'perubahan' : 'penambahan'} Profil Sekolah dikirim ke Admin Utama untuk disetujui.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan ke Admin Utama.',
              'error'
            );
          });
        return;
      }

      const previousItem = editId
        ? profilSekolahList.find((item) => item.id === editId)
        : undefined;
      const oldName = previousItem?.namaSekolah;
      const lookupKeys = [
        normalizeSchoolKey(oldName || ''),
        normalizeSchoolKey(namaSekolahFinal),
      ].filter(Boolean);
      const existingSchool = schools.find((s) =>
        lookupKeys.includes(normalizeSchoolKey(s.nama))
      );
      const resolvedNominal =
        extra?.nominalKoran && extra.nominalKoran > 0
          ? extra.nominalKoran
          : (existingSchool?.nominal ??
            findMasterKoranNominal(namaSekolahFinal) ??
            185000);

      if (editId) {
        setProfilSekolahList((prev) =>
          sortByCanonicalSchool(
            prev.map((item) =>
              item.id === editId ? { ...normalizedPayload, id: editId } : item
            ),
            (item) => item.namaSekolah
          )
        );
        syncUnifiedSchoolMaster({
          oldName,
          namaSekolah: namaSekolahFinal,
          nominal: resolvedNominal,
          status: normalizedPayload.status,
          npsn: normalizedPayload.npsn,
        });
        appendActivityLog('kepegawaian', 'Perbarui Profil Sekolah', namaSekolahFinal, {
          dataType: 'Profil Sekolah',
        });
        pushToast('Profil sekolah diperbarui & tersinkron ke Satu Data Induk.');
      } else {
        const created: ProfilSekolahItem = {
          ...normalizedPayload,
          id: `ps-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilSekolahList((prev) =>
          sortByCanonicalSchool([...prev, created], (item) => item.namaSekolah)
        );
        syncUnifiedSchoolMaster({
          namaSekolah: namaSekolahFinal,
          nominal: resolvedNominal,
          status: normalizedPayload.status,
          npsn: normalizedPayload.npsn,
        });
        appendActivityLog('kepegawaian', 'Tambah Profil Sekolah', namaSekolahFinal, {
          dataType: 'Profil Sekolah',
        });
        pushToast('Profil sekolah ditambahkan & tersinkron ke Satu Data Induk.');
      }
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      cloudProfilSekolah,
      profilSekolahList,
      schools,
      syncUnifiedSchoolMaster,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleDeleteProfilSekolah = useCallback(
    (id: string) => {
      if (isCloudSchoolOperator && assignedSchool) {
        const target = cloudProfilSekolah.find((item) => item.id === id);
        if (!target) return;
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'profil_sekolah',
          action: 'delete',
          recordId: id,
          targetLabel: target.namaSekolah,
          beforeData: target as unknown as Record<string, unknown>,
          afterData: null,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              'Pengajuan penghapusan Profil Sekolah dikirim ke Admin Utama untuk konfirmasi.'
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan hapus.',
              'error'
            );
          });
        return;
      }

      const target = profilSekolahList.find((item) => item.id === id);
      setProfilSekolahList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog(
        'kepegawaian',
        'Hapus Profil Sekolah',
        target?.namaSekolah ?? id,
        { dataType: 'Profil Sekolah' }
      );
      pushToast('Profil sekolah berhasil dihapus.');
    },
    [
      isCloudSchoolOperator,
      assignedSchool,
      cloudProfilSekolah,
      profilSekolahList,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleLoadPresetSekolah = useCallback(() => {
    const existingNames = new Set(
      scopedProfilSekolahList.map((item) => normalizeSchoolKey(item.namaSekolah))
    );
    const basePresets = assignedSchool
      ? DAFTAR1_SCHOOL_PRESETS.filter((p) =>
          matchesScopedSchool(p.namaSekolah, assignedSchool)
        )
      : DAFTAR1_SCHOOL_PRESETS;
    const presetsToCheck =
      assignedSchool && basePresets.length === 0
        ? [
            {
              namaSekolah: canonicalizeSchoolName(assignedSchool),
              npsn: '',
              statusSekolah: 'N' as const,
            },
          ]
        : basePresets;
    const toAdd: ProfilSekolahItem[] = presetsToCheck
      .filter((preset) => !existingNames.has(normalizeSchoolKey(preset.namaSekolah)))
      .map((preset, idx) => ({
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
      pushToast('Data sekolah sudah tersedia di Profil Sekolah.');
      return;
    }

    if (isCloudSchoolOperator && assignedSchool) {
      const firstPreset = toAdd[0];
      void submitSchoolChangeRequest({
        schoolName: firstPreset.namaSekolah,
        entityType: 'profil_sekolah',
        action: 'create',
        recordId: firstPreset.id,
        targetLabel: firstPreset.namaSekolah,
        beforeData: null,
        afterData: firstPreset as unknown as Record<string, unknown>,
      })
        .then((req) => {
          setSchoolChangeRequests((prev) => [req, ...prev]);
          pushToast(
            `Pengajuan profil awal ${firstPreset.namaSekolah} dikirim ke Admin Utama.`
          );
        })
        .catch((err) => {
          pushToast(
            err instanceof Error
              ? err.message
              : 'Gagal mengajukan profil awal sekolah.',
            'error'
          );
        });
      return;
    }

    setProfilSekolahList((prev) =>
      sortByCanonicalSchool([...prev, ...toAdd], (item) => item.namaSekolah)
    );
    appendActivityLog(
      'kepegawaian',
      'Muat Daftar Sekolah Kecamatan',
      `${toAdd.length} sekolah`,
      { dataType: 'Profil Sekolah' }
    );
    pushToast(`${toAdd.length} sekolah berhasil dimuat ke Profil Sekolah.`);
  }, [
    assignedSchool,
    isCloudSchoolOperator,
    scopedProfilSekolahList,
    appendActivityLog,
    pushToast,
  ]);

  const handleSaveProfilGuru = useCallback(
    (payload: Omit<ProfilGuruItem, 'id'>, editId?: string) => {
      const asalSekolahRaw = assignedSchool ? assignedSchool : payload.asalSekolah ?? '';
      const cleanSchool = canonicalizeSchoolName(asalSekolahRaw);
      const normalizedPayload: Omit<ProfilGuruItem, 'id'> = {
        ...payload,
        asalSekolah: cleanSchool || undefined,
      };

      if (isCloudSchoolOperator && assignedSchool) {
        const recordId =
          editId ?? `pg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const prevItem = editId
          ? cloudProfilGuru.find((item) => item.id === editId) ?? null
          : null;
        const afterItem: ProfilGuruItem = {
          ...normalizedPayload,
          id: recordId,
          asalSekolah: canonicalizeSchoolName(assignedSchool),
        };
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'profil_guru',
          action: editId ? 'update' : 'create',
          recordId,
          targetLabel: afterItem.nama,
          beforeData: prevItem as unknown as Record<string, unknown> | null,
          afterData: afterItem as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan ${editId ? 'perubahan' : 'penambahan'} data guru "${afterItem.nama}" dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan data guru.',
              'error'
            );
          });
        return;
      }

      if (editId) {
        setProfilGuruList((prev) =>
          prev.map((item) =>
            item.id === editId ? { ...normalizedPayload, id: editId } : item
          )
        );
        appendActivityLog('kepegawaian', 'Perbarui Profil Guru', normalizedPayload.nama, {
          dataType: 'Profil Guru',
        });
        pushToast('Data guru berhasil diperbarui.');
      } else {
        const created: ProfilGuruItem = {
          ...normalizedPayload,
          id: `pg-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilGuruList((prev) => [created, ...prev]);
        appendActivityLog('kepegawaian', 'Tambah Profil Guru', normalizedPayload.nama, {
          dataType: 'Profil Guru',
        });
        pushToast('Data guru berhasil ditambahkan.');
      }
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      cloudProfilGuru,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleDeleteProfilGuru = useCallback(
    (id: string) => {
      if (isCloudSchoolOperator && assignedSchool) {
        const target = cloudProfilGuru.find((item) => item.id === id);
        if (!target) return;
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'profil_guru',
          action: 'delete',
          recordId: id,
          targetLabel: target.nama,
          beforeData: target as unknown as Record<string, unknown>,
          afterData: null,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan hapus guru "${target.nama}" dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan hapus guru.',
              'error'
            );
          });
        return;
      }

      const target = profilGuruList.find((item) => item.id === id);
      setProfilGuruList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('kepegawaian', 'Hapus Profil Guru', target?.nama ?? id, {
        dataType: 'Profil Guru',
      });
      pushToast('Data guru berhasil dihapus.');
    },
    [
      isCloudSchoolOperator,
      assignedSchool,
      cloudProfilGuru,
      profilGuruList,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleSaveProfilTendik = useCallback(
    (payload: Omit<ProfilTendikItem, 'id'>, editId?: string) => {
      const asalSekolahRaw = assignedSchool ? assignedSchool : payload.asalSekolah ?? '';
      const cleanSchool = canonicalizeSchoolName(asalSekolahRaw);
      const normalizedPayload: Omit<ProfilTendikItem, 'id'> = {
        ...payload,
        asalSekolah: cleanSchool || undefined,
      };

      if (isCloudSchoolOperator && assignedSchool) {
        const recordId =
          editId ?? `pt-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const prevItem = editId
          ? cloudProfilTendik.find((item) => item.id === editId) ?? null
          : null;
        const afterItem: ProfilTendikItem = {
          ...normalizedPayload,
          id: recordId,
          asalSekolah: canonicalizeSchoolName(assignedSchool),
        };
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'profil_tendik',
          action: editId ? 'update' : 'create',
          recordId,
          targetLabel: afterItem.nama,
          beforeData: prevItem as unknown as Record<string, unknown> | null,
          afterData: afterItem as unknown as Record<string, unknown>,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan ${editId ? 'perubahan' : 'penambahan'} data tendik "${afterItem.nama}" dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan data tendik.',
              'error'
            );
          });
        return;
      }

      if (editId) {
        setProfilTendikList((prev) =>
          prev.map((item) =>
            item.id === editId ? { ...normalizedPayload, id: editId } : item
          )
        );
        appendActivityLog('kepegawaian', 'Perbarui Profil Tendik', normalizedPayload.nama, {
          dataType: 'Profil Tendik',
        });
        pushToast('Data tendik berhasil diperbarui.');
      } else {
        const created: ProfilTendikItem = {
          ...normalizedPayload,
          id: `pt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        };
        setProfilTendikList((prev) => [created, ...prev]);
        appendActivityLog('kepegawaian', 'Tambah Profil Tendik', normalizedPayload.nama, {
          dataType: 'Profil Tendik',
        });
        pushToast('Data tendik berhasil ditambahkan.');
      }
    },
    [
      assignedSchool,
      isCloudSchoolOperator,
      cloudProfilTendik,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleDeleteProfilTendik = useCallback(
    (id: string) => {
      if (isCloudSchoolOperator && assignedSchool) {
        const target = cloudProfilTendik.find((item) => item.id === id);
        if (!target) return;
        void submitSchoolChangeRequest({
          schoolName: assignedSchool,
          entityType: 'profil_tendik',
          action: 'delete',
          recordId: id,
          targetLabel: target.nama,
          beforeData: target as unknown as Record<string, unknown>,
          afterData: null,
        })
          .then((req) => {
            setSchoolChangeRequests((prev) => [req, ...prev]);
            pushToast(
              `Pengajuan hapus tendik "${target.nama}" dikirim ke Admin Utama.`
            );
          })
          .catch((err) => {
            pushToast(
              err instanceof Error
                ? err.message
                : 'Gagal mengirim pengajuan hapus tendik.',
              'error'
            );
          });
        return;
      }

      const target = profilTendikList.find((item) => item.id === id);
      setProfilTendikList((prev) => prev.filter((item) => item.id !== id));
      appendActivityLog('kepegawaian', 'Hapus Profil Tendik', target?.nama ?? id, {
        dataType: 'Profil Tendik',
      });
      pushToast('Data tendik berhasil dihapus.');
    },
    [
      isCloudSchoolOperator,
      assignedSchool,
      cloudProfilTendik,
      profilTendikList,
      appendActivityLog,
      pushToast,
    ]
  );

  const applyApprovedSchoolChangeToAdminState = useCallback(
    (req: SchoolChangeRequestRow) => {
      if (req.entityType === 'profil_sekolah') {
        if (req.action === 'delete') {
          setProfilSekolahList((prev) =>
            prev.filter((item) => item.id !== req.recordId)
          );
        } else if (req.afterData) {
          const nextItem = {
            ...(req.afterData as unknown as ProfilSekolahItem),
            id: req.recordId,
            namaSekolah: canonicalizeSchoolName(req.schoolName),
          };
          setProfilSekolahList((prev) => {
            const exists = prev.some((item) => item.id === nextItem.id);
            const next = exists
              ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
              : [...prev, nextItem];
            return sortByCanonicalSchool(next, (item) => item.namaSekolah);
          });
          syncUnifiedSchoolMaster({
            namaSekolah: nextItem.namaSekolah,
            nominal: findMasterKoranNominal(nextItem.namaSekolah) ?? 185000,
            status: nextItem.status,
            npsn: nextItem.npsn,
          });
        }
      } else if (req.entityType === 'profil_guru') {
        if (req.action === 'delete') {
          setProfilGuruList((prev) =>
            prev.filter((item) => item.id !== req.recordId)
          );
        } else if (req.afterData) {
          const nextItem = {
            ...(req.afterData as unknown as ProfilGuruItem),
            id: req.recordId,
            asalSekolah: canonicalizeSchoolName(req.schoolName),
          };
          setProfilGuruList((prev) => {
            const exists = prev.some((item) => item.id === nextItem.id);
            return exists
              ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
              : [nextItem, ...prev];
          });
        }
      } else if (req.entityType === 'profil_tendik') {
        if (req.action === 'delete') {
          setProfilTendikList((prev) =>
            prev.filter((item) => item.id !== req.recordId)
          );
        } else if (req.afterData) {
          const nextItem = {
            ...(req.afterData as unknown as ProfilTendikItem),
            id: req.recordId,
            asalSekolah: canonicalizeSchoolName(req.schoolName),
          };
          setProfilTendikList((prev) => {
            const exists = prev.some((item) => item.id === nextItem.id);
            return exists
              ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
              : [nextItem, ...prev];
          });
        }
      } else if (req.entityType === 'daftar1_siswa') {
        if (req.action === 'delete') {
          setDaftar1SiswaList((prev) =>
            prev.filter((item) => item.id !== req.recordId)
          );
        } else if (req.afterData) {
          const nextItem = {
            ...(req.afterData as unknown as Daftar1SiswaItem),
            id: req.recordId,
            namaSekolah: canonicalizeSchoolName(req.schoolName),
          };
          setDaftar1SiswaList((prev) => {
            const exists = prev.some((item) => item.id === nextItem.id);
            const next = exists
              ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
              : [...prev, nextItem];
            return sortDaftar1ItemsBySchool(next);
          });
        }
      } else if (req.entityType === 'daftar1_guru') {
        if (req.action === 'delete') {
          setDaftar1GuruList((prev) =>
            prev.filter((item) => item.id !== req.recordId)
          );
        } else if (req.afterData) {
          const nextItem = {
            ...(req.afterData as unknown as Daftar1GuruItem),
            id: req.recordId,
            namaSekolah: canonicalizeSchoolName(req.schoolName),
          };
          setDaftar1GuruList((prev) => {
            const exists = prev.some((item) => item.id === nextItem.id);
            const next = exists
              ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
              : [...prev, nextItem];
            return sortDaftar1ItemsBySchool(next);
          });
        }
      } else if (req.entityType === 'daftar1_tendik') {
        if (req.action === 'delete') {
          setDaftar1List((prev) =>
            prev.filter((item) => item.id !== req.recordId)
          );
        } else if (req.afterData) {
          const nextItem = {
            ...(req.afterData as unknown as Daftar1Item),
            id: req.recordId,
            namaSekolah: canonicalizeSchoolName(req.schoolName),
          };
          setDaftar1List((prev) => {
            const exists = prev.some((item) => item.id === nextItem.id);
            const next = exists
              ? prev.map((item) => (item.id === nextItem.id ? nextItem : item))
              : [...prev, nextItem];
            return sortDaftar1ItemsBySchool(next);
          });
        }
      }
    },
    [syncUnifiedSchoolMaster]
  );

  const handleApproveSchoolChangeRequest = useCallback(
    async (req: SchoolChangeRequestRow, note: string) => {
      try {
        const reviewed = await reviewSchoolChangeRequest(req.id, 'approved', note);
        setSchoolChangeRequests((prev) =>
          prev.map((item) => (item.id === reviewed.id ? reviewed : item))
        );

        applyApprovedSchoolChangeToAdminState(req);

        appendActivityLog(
          'kepegawaian',
          `Setujui Pengajuan (${req.schoolName})`,
          req.targetLabel || req.schoolName,
          { dataType: 'Persetujuan Data' }
        );
        pushToast(
          `Pengajuan dari ${req.schoolName} (${req.targetLabel || req.entityType}) disetujui & diterapkan.`
        );
      } catch (err) {
        pushToast(
          err instanceof Error
            ? err.message
            : 'Gagal menyetujui pengajuan sekolah.',
          'error'
        );
      }
    },
    [applyApprovedSchoolChangeToAdminState, appendActivityLog, pushToast]
  );

  const handleRejectSchoolChangeRequest = useCallback(
    async (req: SchoolChangeRequestRow, note: string) => {
      try {
        const reviewed = await reviewSchoolChangeRequest(req.id, 'rejected', note);
        setSchoolChangeRequests((prev) =>
          prev.map((item) => (item.id === reviewed.id ? reviewed : item))
        );
        appendActivityLog(
          'kepegawaian',
          `Tolak Pengajuan (${req.schoolName})`,
          req.targetLabel || req.schoolName,
          { dataType: 'Persetujuan Data' }
        );
        pushToast(`Pengajuan dari ${req.schoolName} ditolak.`);
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'Gagal menolak pengajuan sekolah.',
          'error'
        );
      }
    },
    [appendActivityLog, pushToast]
  );

  const handleBulkReviewSchoolChangeRequests = useCallback(
    async (
      reqs: SchoolChangeRequestRow[],
      decision: 'approved' | 'rejected',
      note: string
    ) => {
      const pendingTargets = reqs.filter((r) => r.status === 'pending');
      if (pendingTargets.length === 0) {
        pushToast('Tidak ada pengajuan berstatus menunggu untuk diproses.', 'error');
        return;
      }

      const { updated, failures } = await reviewSchoolChangeRequestsBatch(
        pendingTargets.map((r) => r.id),
        decision,
        note
      );

      if (updated.length > 0) {
        const updatedMap = new Map(updated.map((u) => [u.id, u]));
        setSchoolChangeRequests((prev) =>
          prev.map((item) => updatedMap.get(item.id) ?? item)
        );

        if (decision === 'approved') {
          const reqById = new Map(pendingTargets.map((r) => [r.id, r]));
          for (const u of updated) {
            const orig = reqById.get(u.id);
            if (orig) {
              applyApprovedSchoolChangeToAdminState(orig);
            }
          }
        }

        appendActivityLog(
          'kepegawaian',
          decision === 'approved'
            ? `Persetujuan Massal (${updated.length} pengajuan)`
            : `Penolakan Massal (${updated.length} pengajuan)`,
          `${updated.length} pengajuan diproses sekaligus`,
          { dataType: 'Persetujuan Data' }
        );
      }

      if (failures.length > 0) {
        pushToast(
          `${updated.length} pengajuan ${decision === 'approved' ? 'disetujui' : 'ditolak'}, namun ${failures.length} gagal: ${failures[0].message}`,
          'error'
        );
      } else {
        pushToast(
          `${updated.length} pengajuan berhasil ${decision === 'approved' ? 'disetujui & diterapkan' : 'ditolak'} sekaligus.`
        );
      }
    },
    [applyApprovedSchoolChangeToAdminState, appendActivityLog, pushToast]
  );

  const handleCancelSchoolChangeRequest = useCallback(
    async (req: SchoolChangeRequestRow) => {
      try {
        await cancelPendingSchoolChangeRequest(req.id);
        setSchoolChangeRequests((prev) => prev.filter((item) => item.id !== req.id));
        pushToast('Pengajuan yang masih menunggu berhasil dibatalkan.');
      } catch (err) {
        pushToast(
          err instanceof Error ? err.message : 'Gagal membatalkan pengajuan.',
          'error'
        );
      }
    },
    [pushToast]
  );

  const handleImportExcelComplete = useCallback(
    (
      result: ExcelImportResult,
      mode: ExcelImportMode
    ): { added: number; updated: number; total: number } => {
      const makeId = (prefix: string, idx: number) =>
        `${prefix}-xlsx-${Date.now()}-${idx}-${Math.random().toString(16).slice(2)}`;

      const todayIso = getTodayIso();
      const effectiveMode: ExcelImportMode = assignedSchool ? 'merge' : mode;
      const cleanNip = (s: string) => s.replace(/\D/g, '');
      const normName = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
      const periodKey = (nama: string, bulan = '', tahun = '') =>
        `${normalizeSchoolKey(nama)}|${bulan.trim().toLowerCase()}|${tahun.trim()}`;

      switch (result.target) {
        case 'dashboard-agenda': {
          const rowsWithIdx = result.rows
            .map((r, idx) => ({ row: r, fields: result.presentFields?.[idx] ?? {} }))
            .filter(
              (entry) =>
                !assignedSchool ||
                !entry.row.schoolName?.trim() ||
                matchesScopedSchool(entry.row.schoolName, assignedSchool)
            )
            .map((entry) =>
              assignedSchool
                ? { ...entry, row: { ...entry.row, schoolName: assignedSchool.trim() } }
                : entry
            );
          if (assignedSchool && rowsWithIdx.length === 0) {
            pushToast(`Tidak ada baris agenda untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedAgendaList.length };
          }
          const nowIso = new Date().toISOString();
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const nextList: AgendaItem[] = rowsWithIdx.map(({ row }, idx) => ({
              ...row,
              id: makeId('ag', idx),
              createdAt: nowIso,
            }));
            added = nextList.length;
            total = nextList.length;
            setAgendaList(nextList);
          } else {
            const byKey = new Map<string, number>();
            const nextList = [...agendaList];
            nextList.forEach((item, idx) => {
              byKey.set(`${item.tanggal}|${normName(item.judul)}`, idx);
            });
            rowsWithIdx.forEach(({ row, fields }, idx) => {
              const key = `${row.tanggal}|${normName(row.judul)}`;
              const existingIdx = byKey.get(key);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...cur,
                  tanggal: row.tanggal,
                  judul: row.judul,
                  waktu: fields.waktu ? row.waktu : cur.waktu,
                  kategori: fields.kategori ? row.kategori : cur.kategori,
                  catatan: fields.catatan ? row.catatan : cur.catatan,
                  selesai: fields.selesai ? row.selesai : cur.selesai,
                  schoolName: fields.schoolName ? row.schoolName : cur.schoolName,
                };
                updated++;
              } else {
                byKey.set(key, nextList.length);
                nextList.unshift({
                  ...row,
                  id: makeId('ag', idx),
                  createdAt: nowIso,
                });
                added++;
              }
            });
            total = nextList.length;
            setAgendaList(nextList);
          }
          appendActivityLog(
            'agenda',
            'Impor Excel Agenda Kerja',
            `${rowsWithIdx.length} agenda (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Agenda Kerja', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'administrasi-surat': {
          const rowsWithIdx = result.rows
            .map((r, idx) => ({ row: r, fields: result.presentFields?.[idx] ?? {} }))
            .filter(
              (entry) =>
                !assignedSchool ||
                !entry.row.schoolName?.trim() ||
                matchesScopedSchool(entry.row.schoolName, assignedSchool)
            )
            .map((entry) =>
              assignedSchool
                ? { ...entry, row: { ...entry.row, schoolName: assignedSchool.trim() } }
                : entry
            );
          if (assignedSchool && rowsWithIdx.length === 0) {
            pushToast(`Tidak ada baris surat untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedSuratList.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const nextList: SuratItem[] = rowsWithIdx.map(({ row }, idx) => ({
              ...row,
              id: makeId('surat', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setSuratList(nextList);
          } else {
            const byKey = new Map<string, number>();
            const nextList = [...suratList];
            nextList.forEach((item, idx) => {
              const k = `${normName(item.nomorSurat)}|${normName(item.perihal)}|${item.tanggal}`;
              byKey.set(k, idx);
            });
            rowsWithIdx.forEach(({ row, fields }, idx) => {
              const k = `${normName(row.nomorSurat)}|${normName(row.perihal)}|${row.tanggal}`;
              const existingIdx = byKey.get(k);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...cur,
                  nomorSurat: row.nomorSurat,
                  tanggal: row.tanggal,
                  perihal: row.perihal,
                  jenis: fields.jenis ? row.jenis : cur.jenis,
                  tujuanPengirim: fields.tujuanPengirim ? row.tujuanPengirim : cur.tujuanPengirim,
                  lampiran: fields.lampiran ? row.lampiran : cur.lampiran,
                  isiRingkas: fields.isiRingkas ? row.isiRingkas : cur.isiRingkas,
                  schoolName: fields.schoolName ? row.schoolName : cur.schoolName,
                };
                updated++;
              } else {
                byKey.set(k, nextList.length);
                nextList.unshift({ ...row, id: makeId('surat', idx) });
                added++;
              }
            });
            total = nextList.length;
            setSuratList(nextList);
          }
          appendActivityLog(
            'surat',
            'Impor Excel Arsip Surat',
            `${rowsWithIdx.length} surat (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Surat Masuk/Keluar', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'masa-pensiun': {
          const rowsToImport = assignedSchool
            ? result.rows.filter(
                (r) => !r.unitKerja.trim() || matchesScopedSchool(r.unitKerja, assignedSchool)
              )
            : result.rows;
          if (assignedSchool && rowsToImport.length === 0) {
            pushToast(`Tidak ada baris ASN untuk ${assignedSchool} di file ini.`, 'error');
            return {
              added: 0,
              updated: 0,
              total: collectUnifiedAsnRecords(
                scopedProfilSekolahList,
                scopedProfilGuruList,
                scopedProfilTendikList
              ).length,
            };
          }

          let added = 0;
          let updated = 0;
          const nextSekolah = [...profilSekolahList];
          const nextGuru = [...profilGuruList];
          const nextTendik = [...profilTendikList];

          rowsToImport.forEach((row, idx) => {
            const nipKey = cleanNip(row.nip);
            const nameKey = normName(row.nama);
            const unitKey = normalizeSchoolKey(row.unitKerja || assignedSchool || '');

            if (row.kategori === 'Kepala Sekolah') {
              const foundIdx = nextSekolah.findIndex((s) => {
                if (nipKey && cleanNip(s.nipKepalaSekolah) === nipKey) return true;
                if (unitKey && normalizeSchoolKey(s.namaSekolah) === unitKey) return true;
                return nameKey && normName(s.namaKepalaSekolah) === nameKey;
              });
              if (foundIdx >= 0) {
                const cur = nextSekolah[foundIdx];
                nextSekolah[foundIdx] = {
                  ...cur,
                  namaKepalaSekolah: row.nama || cur.namaKepalaSekolah,
                  nipKepalaSekolah: row.nip || cur.nipKepalaSekolah,
                  kepsekTanggalLahir: row.tanggalLahir ?? cur.kepsekTanggalLahir,
                  kepsekBup: row.bup ?? cur.kepsekBup,
                  kepsekTmtCpns: row.tmtCpns ?? cur.kepsekTmtCpns,
                  kepsekTmtPns: row.tmtPns ?? cur.kepsekTmtPns,
                  golonganJabatan: row.golongan || cur.golonganJabatan,
                  kepsekTmtGolongan: row.tmtGolonganTerakhir ?? cur.kepsekTmtGolongan,
                  kepsekMkgSkTahun: row.mkgSkTahun ?? cur.kepsekMkgSkTahun,
                  kepsekMkgSkBulan: row.mkgSkBulan ?? cur.kepsekMkgSkBulan,
                  kepsekPmkTahun: row.pmkTahun ?? cur.kepsekPmkTahun,
                  kepsekPmkBulan: row.pmkBulan ?? cur.kepsekPmkBulan,
                };
                updated++;
              }
            } else if (row.kategori === 'Tendik ASN') {
              const foundIdx = nextTendik.findIndex((t) => {
                if (nipKey && cleanNip(t.nip) === nipKey) return true;
                return nameKey && normName(t.nama) === nameKey;
              });
              if (foundIdx >= 0) {
                const cur = nextTendik[foundIdx];
                nextTendik[foundIdx] = {
                  ...cur,
                  nama: row.nama || cur.nama,
                  status: 'ASN',
                  nip: row.nip || cur.nip,
                  asalSekolah: row.unitKerja || cur.asalSekolah,
                  tanggalLahir: row.tanggalLahir ?? cur.tanggalLahir,
                  bup: row.bup ?? cur.bup,
                  tmtCpns: row.tmtCpns ?? cur.tmtCpns,
                  tmtPns: row.tmtPns ?? cur.tmtPns,
                  golongan: row.golongan || cur.golongan,
                  tmtGolonganTerakhir: row.tmtGolonganTerakhir ?? cur.tmtGolonganTerakhir,
                  mkgSkTahun: row.mkgSkTahun ?? cur.mkgSkTahun,
                  mkgSkBulan: row.mkgSkBulan ?? cur.mkgSkBulan,
                  pmkTahun: row.pmkTahun ?? cur.pmkTahun,
                  pmkBulan: row.pmkBulan ?? cur.pmkBulan,
                };
                updated++;
              } else {
                nextTendik.push({
                  id: makeId('pt', idx),
                  nama: row.nama,
                  nip: row.nip,
                  asalSekolah: row.unitKerja || assignedSchool || undefined,
                  tempatTanggalLahir: row.tanggalLahir || '',
                  status: 'ASN',
                  agama: 'Islam',
                  jenisPtk: 'Tenaga Administrasi',
                  pendidikanTerakhir: 'D4 / S1',
                  tanggalLahir: row.tanggalLahir,
                  bup: row.bup ?? 58,
                  tmtCpns: row.tmtCpns,
                  tmtPns: row.tmtPns,
                  golongan: row.golongan,
                  tmtGolonganTerakhir: row.tmtGolonganTerakhir,
                  mkgSkTahun: row.mkgSkTahun,
                  mkgSkBulan: row.mkgSkBulan,
                  pmkTahun: row.pmkTahun,
                  pmkBulan: row.pmkBulan,
                });
                added++;
              }
            } else {
              const foundIdx = nextGuru.findIndex((g) => {
                if (nipKey && cleanNip(g.nip) === nipKey) return true;
                return nameKey && normName(g.nama) === nameKey;
              });
              if (foundIdx >= 0) {
                const cur = nextGuru[foundIdx];
                nextGuru[foundIdx] = {
                  ...cur,
                  nama: row.nama || cur.nama,
                  status: 'ASN',
                  nip: row.nip || cur.nip,
                  asalSekolah: row.unitKerja || cur.asalSekolah,
                  tanggalLahir: row.tanggalLahir ?? cur.tanggalLahir,
                  bup: row.bup ?? cur.bup,
                  tmtCpns: row.tmtCpns ?? cur.tmtCpns,
                  tmtPns: row.tmtPns ?? cur.tmtPns,
                  golongan: row.golongan || cur.golongan,
                  tmtGolonganTerakhir: row.tmtGolonganTerakhir ?? cur.tmtGolonganTerakhir,
                  mkgSkTahun: row.mkgSkTahun ?? cur.mkgSkTahun,
                  mkgSkBulan: row.mkgSkBulan ?? cur.mkgSkBulan,
                  pmkTahun: row.pmkTahun ?? cur.pmkTahun,
                  pmkBulan: row.pmkBulan ?? cur.pmkBulan,
                };
                updated++;
              } else {
                nextGuru.push({
                  id: makeId('pg', idx),
                  nama: row.nama,
                  nip: row.nip,
                  asalSekolah: row.unitKerja || assignedSchool || undefined,
                  tempatTanggalLahir: row.tanggalLahir || '',
                  status: 'ASN',
                  agama: 'Islam',
                  jenisPtk: 'Guru Kelas',
                  pendidikanTerakhir: 'D4 / S1',
                  tahunSertifikasi: '',
                  tanggalLahir: row.tanggalLahir,
                  bup: row.bup ?? 60,
                  tmtCpns: row.tmtCpns,
                  tmtPns: row.tmtPns,
                  golongan: row.golongan,
                  tmtGolonganTerakhir: row.tmtGolonganTerakhir,
                  mkgSkTahun: row.mkgSkTahun,
                  mkgSkBulan: row.mkgSkBulan,
                  pmkTahun: row.pmkTahun,
                  pmkBulan: row.pmkBulan,
                });
                added++;
              }
            }
          });

          setProfilSekolahList(
            sortByCanonicalSchool(nextSekolah, (item) => item.namaSekolah)
          );
          setProfilGuruList(nextGuru);
          setProfilTendikList(nextTendik);

          const total = collectUnifiedAsnRecords(
            assignedSchool
              ? nextSekolah.filter((i) => matchesScopedSchool(i.namaSekolah, assignedSchool))
              : nextSekolah,
            assignedSchool
              ? nextGuru.filter((i) => matchesScopedSchool(i.asalSekolah, assignedSchool))
              : nextGuru,
            assignedSchool
              ? nextTendik.filter((i) => matchesScopedSchool(i.asalSekolah, assignedSchool))
              : nextTendik
          ).length;

          appendActivityLog(
            'kepegawaian',
            'Impor Excel Masa Kerja & Pensiun',
            `${rowsToImport.length} ASN diperbarui/ditambahkan`,
            { dataType: 'Masa Kerja & Pensiun', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'keuangan-rincian': {
          const currentActive = loadRekapKoranState();
          const targetYear = result.payload.tahun ?? currentActive.tahun;
          const baseState =
            targetYear === currentActive.tahun
              ? currentActive
              : loadRekapKoranStateForYear(targetYear, currentActive, Boolean(assignedSchool));

          const inToImport = assignedSchool
            ? result.payload.pemasukan.filter((i) =>
                doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)
              )
            : result.payload.pemasukan;
          const outToImport = assignedSchool ? [] : result.payload.pengeluaran;

          if (assignedSchool && inToImport.length === 0) {
            pushToast(`Tidak ada rincian pemasukan untuk ${assignedSchool} di file ini.`, 'error');
            return {
              added: 0,
              updated: 0,
              total: baseState.rincianPemasukan.filter((i) =>
                doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)
              ).length,
            };
          }

          let added = 0;
          const updated = 0;
          let nextIn: RekapPemasukanItem[];
          let nextOut: RekapPengeluaranItem[];

          if (effectiveMode === 'replace') {
            nextIn = inToImport.map((item, idx) => ({
              ...item,
              id: makeId('in', idx),
            }));
            nextOut = outToImport.map((item, idx) => ({
              ...item,
              id: makeId('out', idx),
            }));
            added = nextIn.length + nextOut.length;
          } else {
            const existingInKeys = new Set(
              baseState.rincianPemasukan.map(
                (i) => `${i.tanggal}|${normName(i.category)}|${i.pemasukan}|${normName(i.keterangan)}`
              )
            );
            const existingOutKeys = new Set(
              baseState.rincianPengeluaran.map(
                (i) => `${i.tanggal}|${normName(i.category)}|${i.pengeluaran}|${normName(i.keterangan)}`
              )
            );
            const newIn: RekapPemasukanItem[] = [];
            inToImport.forEach((item, idx) => {
              const key = `${item.tanggal}|${normName(item.category)}|${item.pemasukan}|${normName(item.keterangan)}`;
              if (!existingInKeys.has(key)) {
                existingInKeys.add(key);
                newIn.push({ ...item, id: makeId('in', idx) });
                added++;
              }
            });
            const newOut: RekapPengeluaranItem[] = [];
            outToImport.forEach((item, idx) => {
              const key = `${item.tanggal}|${normName(item.category)}|${item.pengeluaran}|${normName(item.keterangan)}`;
              if (!existingOutKeys.has(key)) {
                existingOutKeys.add(key);
                newOut.push({ ...item, id: makeId('out', idx) });
                added++;
              }
            });
            nextIn = [...newIn, ...baseState.rincianPemasukan];
            nextOut = [...newOut, ...baseState.rincianPengeluaran];
          }

          const nextState = {
            ...baseState,
            rincianPemasukan: nextIn,
            rincianPengeluaran: nextOut,
          };
          saveRekapKoranState(nextState);

          const total = assignedSchool
            ? nextIn.filter((i) =>
                doesTextMatchSchoolName(i.category, i.keterangan, assignedSchool)
              ).length
            : nextIn.length + nextOut.length;

          appendActivityLog(
            'keuangan',
            'Impor Excel Rekap Keseluruhan',
            `${inToImport.length} pemasukan, ${outToImport.length} pengeluaran (${targetYear})`,
            { dataType: 'Rekap Keseluruhan', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'keuangan-penerimaan-sd': {
          const currentActive = loadRekapKoranState();
          const targetYear = result.tahun ?? currentActive.tahun;
          const baseState =
            targetYear === currentActive.tahun
              ? currentActive
              : loadRekapKoranStateForYear(targetYear, currentActive, Boolean(assignedSchool));

          const entriesToImport = result.rows
            .map((row, idx) => ({ row, meta: result.rowMeta?.[idx] }))
            .filter(
              ({ row }) => !assignedSchool || matchesScopedSchool(row.namaSekolah, assignedSchool)
            );

          if (assignedSchool && entriesToImport.length === 0) {
            pushToast(`Tidak ada baris penerimaan SD untuk ${assignedSchool} di file ini.`, 'error');
            return {
              added: 0,
              updated: 0,
              total: baseState.penerimaanSd.filter((r) =>
                matchesScopedSchool(r.namaSekolah, assignedSchool)
              ).length,
            };
          }

          let added = 0;
          let updated = 0;
          let nextSd: RekapPenerimaanSdRow[];

          const resolveDefaultTarif = (namaSekolah: string) =>
            findMasterKoranNominal(namaSekolah) ?? 185000;

          if (effectiveMode === 'replace') {
            nextSd = entriesToImport.map(({ row, meta }, idx) => {
              const canonicalName = canonicalizeSchoolName(row.namaSekolah);
              const tarif =
                meta?.tarifProvided && row.tarifBulanan > 0
                  ? row.tarifBulanan
                  : row.tarifBulanan > 0
                    ? row.tarifBulanan
                    : resolveDefaultTarif(canonicalName);
              return {
                namaSekolah: canonicalName,
                tarifBulanan: tarif,
                bulan: { ...row.bulan },
                keterangan:
                  meta?.ketProvided && row.keterangan
                    ? row.keterangan
                    : row.keterangan || `Tarif Rp${tarif.toLocaleString('id-ID')}/bln`,
                id: makeId('sd', idx),
              };
            });
            nextSd = sortPenerimaanSdRows(nextSd);
            added = nextSd.length;
          } else {
            const byKey = new Map<string, number>();
            nextSd = [...baseState.penerimaanSd];
            nextSd.forEach((row, idx) => {
              byKey.set(normalizeSchoolKey(row.namaSekolah), idx);
            });
            entriesToImport.forEach(({ row, meta }, idx) => {
              const canonicalName = canonicalizeSchoolName(row.namaSekolah);
              const key = normalizeSchoolKey(canonicalName);
              const existingIdx = byKey.get(key);
              if (existingIdx !== undefined) {
                const cur = nextSd[existingIdx];
                const mergedBulan = { ...cur.bulan };
                MONTH_KEYS.forEach((mKey) => {
                  if (!meta || meta.bulanProvided[mKey]) {
                    mergedBulan[mKey] = row.bulan[mKey];
                  }
                });
                const nextTarif =
                  meta?.tarifProvided && row.tarifBulanan > 0
                    ? row.tarifBulanan
                    : cur.tarifBulanan;
                const nextKet =
                  meta?.ketProvided && row.keterangan
                    ? row.keterangan
                    : cur.keterangan || `Tarif Rp${nextTarif.toLocaleString('id-ID')}/bln`;

                nextSd[existingIdx] = {
                  ...cur,
                  namaSekolah: canonicalName || canonicalizeSchoolName(cur.namaSekolah),
                  tarifBulanan: nextTarif,
                  bulan: mergedBulan,
                  keterangan: nextKet,
                };
                updated++;
              } else {
                const tarif =
                  row.tarifBulanan > 0 ? row.tarifBulanan : resolveDefaultTarif(canonicalName);
                byKey.set(key, nextSd.length);
                nextSd.push({
                  namaSekolah: canonicalName,
                  tarifBulanan: tarif,
                  bulan: { ...row.bulan },
                  keterangan: row.keterangan || `Tarif Rp${tarif.toLocaleString('id-ID')}/bln`,
                  id: makeId('sd', idx),
                });
                added++;
              }
            });
            nextSd = sortPenerimaanSdRows(nextSd);
          }

          saveRekapKoranState({
            ...baseState,
            penerimaanSd: nextSd,
          });

          if (!assignedSchool) {
            setSchools((prev) => {
              const map = new Map(
                prev.map((s) => [
                  normalizeSchoolKey(s.nama),
                  { ...s, nama: canonicalizeSchoolName(s.nama) },
                ])
              );
              entriesToImport.forEach(({ row, meta }) => {
                const canonicalName = canonicalizeSchoolName(row.namaSekolah);
                const key = normalizeSchoolKey(canonicalName);
                if (!key) return;
                const existingSchool = map.get(key);
                if (existingSchool) {
                  if (meta?.tarifProvided && row.tarifBulanan > 0) {
                    map.set(key, { nama: canonicalName, nominal: row.tarifBulanan });
                  }
                } else {
                  map.set(key, {
                    nama: canonicalName,
                    nominal:
                      row.tarifBulanan > 0
                        ? row.tarifBulanan
                        : resolveDefaultTarif(canonicalName),
                  });
                }
              });
              return sortSchoolItems(Array.from(map.values()));
            });
          }

          const total = assignedSchool
            ? nextSd.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool)).length
            : nextSd.length;

          appendActivityLog(
            'keuangan',
            'Impor Excel Rekap Penerimaan SD',
            `${entriesToImport.length} sekolah (${targetYear})`,
            { dataType: 'Rekap Penerimaan SD', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'keuangan-pembayaran-koran': {
          if (assignedSchool) {
            pushToast('Rekap Pembayaran Koran hanya tersedia untuk Admin.', 'error');
            return { added: 0, updated: 0, total: 0 };
          }
          const currentActive = loadRekapKoranState();
          const targetYear = result.tahun ?? currentActive.tahun;
          const baseState =
            targetYear === currentActive.tahun
              ? currentActive
              : loadRekapKoranStateForYear(targetYear, currentActive, false);

          const entriesToImport = result.rows.map((row, idx) => ({
            row,
            meta: result.rowMeta?.[idx],
          }));

          let added = 0;
          let updated = 0;
          let nextKoran: RekapPembayaranKoranRow[];

          if (effectiveMode === 'replace') {
            nextKoran = sortPembayaranKoranRows(
              entriesToImport.map(({ row }, idx) => ({
                ...row,
                namaMedia: canonicalizeMediaName(row.namaMedia),
                id: makeId('koran', idx),
              }))
            );
            added = nextKoran.length;
          } else {
            const byKey = new Map<string, number>();
            nextKoran = [...baseState.pembayaranKoran];
            nextKoran.forEach((row, idx) => {
              byKey.set(normalizeSchoolKey(canonicalizeMediaName(row.namaMedia)), idx);
            });
            entriesToImport.forEach(({ row, meta }, idx) => {
              const canonicalMedia = canonicalizeMediaName(row.namaMedia);
              const key = normalizeSchoolKey(canonicalMedia);
              const existingIdx = byKey.get(key);
              if (existingIdx !== undefined) {
                const cur = nextKoran[existingIdx];
                const mergedBulan = { ...cur.bulan };
                MONTH_KEYS.forEach((mKey) => {
                  if (!meta || meta.bulanProvided[mKey]) {
                    mergedBulan[mKey] = row.bulan[mKey];
                  }
                });
                nextKoran[existingIdx] = {
                  ...cur,
                  namaMedia: canonicalMedia || cur.namaMedia,
                  namaPetugas: meta?.petugasProvided ? row.namaPetugas : cur.namaPetugas,
                  tarifBulanan:
                    meta?.tarifProvided && row.tarifBulanan > 0
                      ? row.tarifBulanan
                      : cur.tarifBulanan,
                  bulan: mergedBulan,
                  keterangan: meta?.ketProvided ? row.keterangan : cur.keterangan,
                };
                updated++;
              } else {
                byKey.set(key, nextKoran.length);
                nextKoran.push({
                  ...row,
                  namaMedia: canonicalMedia,
                  id: makeId('koran', idx),
                });
                added++;
              }
            });
            nextKoran = sortPembayaranKoranRows(nextKoran);
          }

          saveRekapKoranState({
            ...baseState,
            pembayaranKoran: nextKoran,
          });

          setMediaList((prev) => {
            const map = new Map(
              prev.map((m) => [normalizeSchoolKey(canonicalizeMediaName(m.nama)), m])
            );
            entriesToImport.forEach(({ row, meta }) => {
              const canonicalMedia = canonicalizeMediaName(row.namaMedia);
              const key = normalizeSchoolKey(canonicalMedia);
              if (key && (meta?.tarifProvided || !map.has(key)) && row.tarifBulanan > 0) {
                map.set(key, { nama: canonicalMedia, nominal: row.tarifBulanan });
              }
            });
            return sortMediaItems(Array.from(map.values()));
          });

          appendActivityLog(
            'keuangan',
            'Impor Excel Rekap Pembayaran Koran',
            `${entriesToImport.length} media/koran (${targetYear})`,
            { dataType: 'Rekap Pembayaran Koran', inputDate: todayIso }
          );
          return { added, updated, total: nextKoran.length };
        }

        case 'daftar1-siswa': {
          const rowsToImport = assignedSchool
            ? result.rows.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool))
            : result.rows;
          if (assignedSchool && rowsToImport.length === 0) {
            pushToast(`Tidak ada baris untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedDaftar1SiswaList.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const importedPeriods = new Set(
              rowsToImport.map((r) => `${(r.bulan ?? '').trim().toLowerCase()}|${(r.tahun ?? '').trim()}`)
            );
            const preservedOtherPeriods = daftar1SiswaList.filter(
              (item) =>
                !importedPeriods.has(
                  `${(item.bulan ?? '').trim().toLowerCase()}|${(item.tahun ?? '').trim()}`
                )
            );
            const replacedRows: Daftar1SiswaItem[] = rowsToImport.map((row, idx) => ({
              ...row,
              namaSekolah: canonicalizeSchoolName(row.namaSekolah),
              id: makeId('d1s', idx),
              tanggalInput: todayIso,
            }));
            const nextList = sortDaftar1ItemsBySchool([
              ...preservedOtherPeriods,
              ...replacedRows,
            ]);
            added = replacedRows.length;
            total = nextList.length;
            setDaftar1SiswaList(nextList);
          } else {
            const byKey = new Map<string, number>();
            const nextList = [...daftar1SiswaList];
            nextList.forEach((item, idx) => {
              byKey.set(periodKey(item.namaSekolah, item.bulan, item.tahun), idx);
            });
            rowsToImport.forEach((row, idx) => {
              const canonicalName = canonicalizeSchoolName(row.namaSekolah);
              const key = periodKey(canonicalName, row.bulan, row.tahun);
              const existingIdx = byKey.get(key);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...row,
                  namaSekolah: canonicalName,
                  npsn: row.npsn || cur.npsn,
                  noIzinOperasional: row.noIzinOperasional || cur.noIzinOperasional,
                  thPendirian: row.thPendirian || cur.thPendirian,
                  id: cur.id,
                  tanggalInput: todayIso,
                };
                updated++;
              } else {
                byKey.set(key, nextList.length);
                nextList.push({
                  ...row,
                  namaSekolah: canonicalName,
                  id: makeId('d1s', idx),
                  tanggalInput: todayIso,
                });
                added++;
              }
            });
            const sorted = sortDaftar1ItemsBySchool(nextList);
            total = sorted.length;
            setDaftar1SiswaList(sorted);
          }
          appendActivityLog(
            'daftar-1',
            'Impor Excel Daftar 1 Siswa',
            `${rowsToImport.length} baris (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Daftar 1 Siswa', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'daftar1-guru': {
          const rowsToImport = assignedSchool
            ? result.rows.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool))
            : result.rows;
          if (assignedSchool && rowsToImport.length === 0) {
            pushToast(`Tidak ada baris untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedDaftar1GuruList.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const importedPeriods = new Set(
              rowsToImport.map((r) => `${(r.bulan ?? '').trim().toLowerCase()}|${(r.tahun ?? '').trim()}`)
            );
            const preservedOtherPeriods = daftar1GuruList.filter(
              (item) =>
                !importedPeriods.has(
                  `${(item.bulan ?? '').trim().toLowerCase()}|${(item.tahun ?? '').trim()}`
                )
            );
            const replacedRows: Daftar1GuruItem[] = rowsToImport.map((row, idx) => ({
              ...row,
              namaSekolah: canonicalizeSchoolName(row.namaSekolah),
              id: makeId('d1g', idx),
              tanggalInput: todayIso,
            }));
            const nextList = sortDaftar1ItemsBySchool([
              ...preservedOtherPeriods,
              ...replacedRows,
            ]);
            added = replacedRows.length;
            total = nextList.length;
            setDaftar1GuruList(nextList);
          } else {
            const byKey = new Map<string, number>();
            const nextList = [...daftar1GuruList];
            nextList.forEach((item, idx) => {
              byKey.set(periodKey(item.namaSekolah, item.bulan, item.tahun), idx);
            });
            rowsToImport.forEach((row, idx) => {
              const canonicalName = canonicalizeSchoolName(row.namaSekolah);
              const key = periodKey(canonicalName, row.bulan, row.tahun);
              const existingIdx = byKey.get(key);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...row,
                  namaSekolah: canonicalName,
                  npsn: row.npsn || cur.npsn,
                  id: cur.id,
                  tanggalInput: todayIso,
                };
                updated++;
              } else {
                byKey.set(key, nextList.length);
                nextList.push({
                  ...row,
                  namaSekolah: canonicalName,
                  id: makeId('d1g', idx),
                  tanggalInput: todayIso,
                });
                added++;
              }
            });
            const sorted = sortDaftar1ItemsBySchool(nextList);
            total = sorted.length;
            setDaftar1GuruList(sorted);
          }
          appendActivityLog(
            'daftar-1',
            'Impor Excel Daftar 1 Guru',
            `${rowsToImport.length} baris (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Daftar 1 Guru', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'daftar1-tendik': {
          const rowsToImport = assignedSchool
            ? result.rows.filter((r) => matchesScopedSchool(r.namaSekolah, assignedSchool))
            : result.rows;
          if (assignedSchool && rowsToImport.length === 0) {
            pushToast(`Tidak ada baris untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedDaftar1List.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const importedPeriods = new Set(
              rowsToImport.map((r) => `${(r.bulan ?? '').trim().toLowerCase()}|${(r.tahun ?? '').trim()}`)
            );
            const preservedOtherPeriods = daftar1List.filter(
              (item) =>
                !importedPeriods.has(
                  `${(item.bulan ?? '').trim().toLowerCase()}|${(item.tahun ?? '').trim()}`
                )
            );
            const replacedRows: Daftar1Item[] = rowsToImport.map((row, idx) => ({
              ...row,
              namaSekolah: canonicalizeSchoolName(row.namaSekolah),
              id: makeId('d1t', idx),
              tanggalInput: todayIso,
            }));
            const nextList = sortDaftar1ItemsBySchool([
              ...preservedOtherPeriods,
              ...replacedRows,
            ]);
            added = replacedRows.length;
            total = nextList.length;
            setDaftar1List(nextList);
          } else {
            const byKey = new Map<string, number>();
            const nextList = [...daftar1List];
            nextList.forEach((item, idx) => {
              byKey.set(periodKey(item.namaSekolah, item.bulan, item.tahun), idx);
            });
            rowsToImport.forEach((row, idx) => {
              const canonicalName = canonicalizeSchoolName(row.namaSekolah);
              const key = periodKey(canonicalName, row.bulan, row.tahun);
              const existingIdx = byKey.get(key);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...row,
                  namaSekolah: canonicalName,
                  npsn: row.npsn || cur.npsn,
                  id: cur.id,
                  tanggalInput: todayIso,
                };
                updated++;
              } else {
                byKey.set(key, nextList.length);
                nextList.push({
                  ...row,
                  namaSekolah: canonicalName,
                  id: makeId('d1t', idx),
                  tanggalInput: todayIso,
                });
                added++;
              }
            });
            const sorted = sortDaftar1ItemsBySchool(nextList);
            total = sorted.length;
            setDaftar1List(sorted);
          }
          appendActivityLog(
            'daftar-1',
            'Impor Excel Daftar 1 Tendik',
            `${rowsToImport.length} baris (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Daftar 1 Tendik', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'profil-sekolah': {
          const entriesToImport = result.rows
            .map((row, idx) => ({ row, fields: result.presentFields?.[idx] ?? {} }))
            .filter(
              ({ row }) => !assignedSchool || matchesScopedSchool(row.namaSekolah, assignedSchool)
            );
          if (assignedSchool && entriesToImport.length === 0) {
            pushToast(`Tidak ada baris untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedProfilSekolahList.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const nextList: ProfilSekolahItem[] = sortByCanonicalSchool(
              entriesToImport.map(({ row }, idx) => ({
                ...row,
                namaSekolah: canonicalizeSchoolName(row.namaSekolah),
                id: makeId('ps', idx),
              })),
              (item) => item.namaSekolah
            );
            added = nextList.length;
            total = nextList.length;
            setProfilSekolahList(nextList);
          } else {
            const byName = new Map<string, number>();
            const nextList = [...profilSekolahList];
            nextList.forEach((item, idx) => {
              byName.set(normalizeSchoolKey(item.namaSekolah), idx);
            });
            entriesToImport.forEach(({ row, fields }, idx) => {
              const canonicalName = canonicalizeSchoolName(row.namaSekolah);
              const key = normalizeSchoolKey(canonicalName);
              const existingIdx = byName.get(key);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...cur,
                  namaSekolah: canonicalName || canonicalizeSchoolName(cur.namaSekolah),
                  npsn: fields.npsn ? row.npsn : cur.npsn,
                  status: fields.status ? row.status : cur.status,
                  namaKepalaSekolah: fields.namaKepalaSekolah
                    ? row.namaKepalaSekolah
                    : cur.namaKepalaSekolah,
                  nipKepalaSekolah: fields.nipKepalaSekolah
                    ? row.nipKepalaSekolah
                    : cur.nipKepalaSekolah,
                  statusKepalaSekolah: fields.statusKepalaSekolah
                    ? row.statusKepalaSekolah
                    : cur.statusKepalaSekolah,
                  golonganJabatan: fields.golonganJabatan
                    ? row.golonganJabatan
                    : cur.golonganJabatan,
                  gugus: fields.gugus ? row.gugus : cur.gugus,
                  namaPengawas: fields.namaPengawas ? row.namaPengawas : cur.namaPengawas,
                  nipPengawas: fields.nipPengawas ? row.nipPengawas : cur.nipPengawas,
                  alamat: fields.alamat ? row.alamat : cur.alamat,
                };
                updated++;
              } else {
                byName.set(key, nextList.length);
                nextList.push({
                  ...row,
                  namaSekolah: canonicalName,
                  id: makeId('ps', idx),
                });
                added++;
              }
            });
            const sorted = sortByCanonicalSchool(nextList, (item) => item.namaSekolah);
            total = sorted.length;
            setProfilSekolahList(sorted);
          }

          if (!assignedSchool) {
            setSchools((prev) => {
              const map = new Map(
                prev.map((s) => [
                  normalizeSchoolKey(s.nama),
                  { ...s, nama: canonicalizeSchoolName(s.nama) },
                ])
              );
              entriesToImport.forEach(({ row }) => {
                const canonicalName = canonicalizeSchoolName(row.namaSekolah);
                const key = normalizeSchoolKey(canonicalName);
                if (key && !map.has(key)) {
                  map.set(key, {
                    nama: canonicalName,
                    nominal: findMasterKoranNominal(canonicalName) ?? 185000,
                  });
                }
              });
              return sortSchoolItems(Array.from(map.values()));
            });
          }

          appendActivityLog(
            'kepegawaian',
            'Impor Excel Profil Sekolah',
            `${entriesToImport.length} sekolah (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Profil Sekolah', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'profil-guru': {
          const entriesToImport = result.rows
            .map((row, idx) => ({ row, fields: result.presentFields?.[idx] ?? {} }))
            .filter(
              ({ row }) =>
                !assignedSchool ||
                !row.asalSekolah?.trim() ||
                matchesScopedSchool(row.asalSekolah, assignedSchool)
            )
            .map((entry) =>
              assignedSchool
                ? { ...entry, row: { ...entry.row, asalSekolah: assignedSchool.trim() } }
                : entry
            );
          if (assignedSchool && entriesToImport.length === 0) {
            pushToast(`Tidak ada baris untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedProfilGuruList.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const nextList: ProfilGuruItem[] = entriesToImport.map(({ row }, idx) => ({
              ...row,
              id: makeId('pg', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setProfilGuruList(nextList);
          } else {
            const byNip = new Map<string, number>();
            const byNameAndSchool = new Map<string, number>();
            const byName = new Map<string, number>();
            const nextList = [...profilGuruList];
            nextList.forEach((item, idx) => {
              const nipKey = cleanNip(item.nip);
              if (nipKey) byNip.set(nipKey, idx);
              const nKey = normName(item.nama);
              byName.set(nKey, idx);
              if (item.asalSekolah?.trim()) {
                byNameAndSchool.set(`${nKey}|${normalizeSchoolKey(item.asalSekolah)}`, idx);
              }
            });
            entriesToImport.forEach(({ row, fields }, idx) => {
              const nipKey = cleanNip(row.nip);
              const nameKey = normName(row.nama);
              const nameSchoolKey = row.asalSekolah?.trim()
                ? `${nameKey}|${normalizeSchoolKey(row.asalSekolah)}`
                : '';
              const existingIdx =
                (nipKey ? byNip.get(nipKey) : undefined) ??
                (nameSchoolKey ? byNameAndSchool.get(nameSchoolKey) : undefined) ??
                byName.get(nameKey);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...cur,
                  nama: row.nama || cur.nama,
                  nip: fields.nip ? row.nip : cur.nip,
                  asalSekolah: fields.asalSekolah ? row.asalSekolah : cur.asalSekolah,
                  tempatTanggalLahir: fields.tempatTanggalLahir
                    ? row.tempatTanggalLahir
                    : cur.tempatTanggalLahir,
                  status: fields.status ? row.status : cur.status,
                  agama: fields.agama ? row.agama : cur.agama,
                  jenisPtk: fields.jenisPtk ? row.jenisPtk : cur.jenisPtk,
                  pendidikanTerakhir: fields.pendidikanTerakhir
                    ? row.pendidikanTerakhir
                    : cur.pendidikanTerakhir,
                  tahunSertifikasi: fields.tahunSertifikasi
                    ? row.tahunSertifikasi
                    : cur.tahunSertifikasi,
                  golongan: fields.golongan ? row.golongan : cur.golongan,
                  tanggalLahir: fields.tanggalLahir ? row.tanggalLahir : cur.tanggalLahir,
                  bup: fields.bup ? row.bup : cur.bup,
                  tmtCpns: fields.tmtCpns ? row.tmtCpns : cur.tmtCpns,
                  tmtPns: fields.tmtPns ? row.tmtPns : cur.tmtPns,
                  tmtGolonganTerakhir: fields.tmtGolonganTerakhir
                    ? row.tmtGolonganTerakhir
                    : cur.tmtGolonganTerakhir,
                };
                updated++;
              } else {
                const newIdx = nextList.length;
                if (nipKey) byNip.set(nipKey, newIdx);
                byName.set(nameKey, newIdx);
                if (nameSchoolKey) byNameAndSchool.set(nameSchoolKey, newIdx);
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
            `${entriesToImport.length} guru (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Profil Guru', inputDate: todayIso }
          );
          return { added, updated, total };
        }

        case 'profil-tendik': {
          const entriesToImport = result.rows
            .map((row, idx) => ({ row, fields: result.presentFields?.[idx] ?? {} }))
            .filter(
              ({ row }) =>
                !assignedSchool ||
                !row.asalSekolah?.trim() ||
                matchesScopedSchool(row.asalSekolah, assignedSchool)
            )
            .map((entry) =>
              assignedSchool
                ? { ...entry, row: { ...entry.row, asalSekolah: assignedSchool.trim() } }
                : entry
            );
          if (assignedSchool && entriesToImport.length === 0) {
            pushToast(`Tidak ada baris untuk ${assignedSchool} di file ini.`, 'error');
            return { added: 0, updated: 0, total: scopedProfilTendikList.length };
          }
          let added = 0;
          let updated = 0;
          let total = 0;
          if (effectiveMode === 'replace') {
            const nextList: ProfilTendikItem[] = entriesToImport.map(({ row }, idx) => ({
              ...row,
              id: makeId('pt', idx),
            }));
            added = nextList.length;
            total = nextList.length;
            setProfilTendikList(nextList);
          } else {
            const byNip = new Map<string, number>();
            const byNameAndSchool = new Map<string, number>();
            const byName = new Map<string, number>();
            const nextList = [...profilTendikList];
            nextList.forEach((item, idx) => {
              const nipKey = cleanNip(item.nip);
              if (nipKey) byNip.set(nipKey, idx);
              const nKey = normName(item.nama);
              byName.set(nKey, idx);
              if (item.asalSekolah?.trim()) {
                byNameAndSchool.set(`${nKey}|${normalizeSchoolKey(item.asalSekolah)}`, idx);
              }
            });
            entriesToImport.forEach(({ row, fields }, idx) => {
              const nipKey = cleanNip(row.nip);
              const nameKey = normName(row.nama);
              const nameSchoolKey = row.asalSekolah?.trim()
                ? `${nameKey}|${normalizeSchoolKey(row.asalSekolah)}`
                : '';
              const existingIdx =
                (nipKey ? byNip.get(nipKey) : undefined) ??
                (nameSchoolKey ? byNameAndSchool.get(nameSchoolKey) : undefined) ??
                byName.get(nameKey);
              if (existingIdx !== undefined) {
                const cur = nextList[existingIdx];
                nextList[existingIdx] = {
                  ...cur,
                  nama: row.nama || cur.nama,
                  nip: fields.nip ? row.nip : cur.nip,
                  asalSekolah: fields.asalSekolah ? row.asalSekolah : cur.asalSekolah,
                  tempatTanggalLahir: fields.tempatTanggalLahir
                    ? row.tempatTanggalLahir
                    : cur.tempatTanggalLahir,
                  status: fields.status ? row.status : cur.status,
                  agama: fields.agama ? row.agama : cur.agama,
                  jenisPtk: fields.jenisPtk ? row.jenisPtk : cur.jenisPtk,
                  pendidikanTerakhir: fields.pendidikanTerakhir
                    ? row.pendidikanTerakhir
                    : cur.pendidikanTerakhir,
                  golongan: fields.golongan ? row.golongan : cur.golongan,
                  tanggalLahir: fields.tanggalLahir ? row.tanggalLahir : cur.tanggalLahir,
                  bup: fields.bup ? row.bup : cur.bup,
                  tmtCpns: fields.tmtCpns ? row.tmtCpns : cur.tmtCpns,
                  tmtPns: fields.tmtPns ? row.tmtPns : cur.tmtPns,
                  tmtGolonganTerakhir: fields.tmtGolonganTerakhir
                    ? row.tmtGolonganTerakhir
                    : cur.tmtGolonganTerakhir,
                };
                updated++;
              } else {
                const newIdx = nextList.length;
                if (nipKey) byNip.set(nipKey, newIdx);
                byName.set(nameKey, newIdx);
                if (nameSchoolKey) byNameAndSchool.set(nameSchoolKey, newIdx);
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
            `${entriesToImport.length} tendik (${effectiveMode === 'replace' ? 'ganti' : 'gabung'})`,
            { dataType: 'Profil Tendik', inputDate: todayIso }
          );
          return { added, updated, total };
        }
      }
    },
    [
      assignedSchool,
      agendaList,
      suratList,
      daftar1SiswaList,
      daftar1GuruList,
      daftar1List,
      profilSekolahList,
      profilGuruList,
      profilTendikList,
      scopedAgendaList.length,
      scopedSuratList.length,
      scopedDaftar1SiswaList.length,
      scopedDaftar1GuruList.length,
      scopedDaftar1List.length,
      scopedProfilSekolahList,
      scopedProfilGuruList,
      scopedProfilTendikList,
      appendActivityLog,
      pushToast,
    ]
  );

  const handleNavigateAfterImport = useCallback((target: ExcelImportTarget) => {
    if (target === 'dashboard-agenda') {
      setActiveView('dashboard');
      return;
    }
    if (target === 'administrasi-surat') {
      setAdministrasiTab('surat');
      setActiveView('administrasi');
      return;
    }
    if (
      target === 'profil-sekolah' ||
      target === 'profil-guru' ||
      target === 'profil-tendik' ||
      target === 'masa-pensiun'
    ) {
      setKepegawaianTab(target);
      setActiveView('kepegawaian');
      return;
    }
    if (target === 'keuangan-rincian') {
      setKeuanganTab('rekap-keseluruhan');
      setActiveView('keuangan');
      return;
    }
    if (target === 'keuangan-penerimaan-sd') {
      setKeuanganTab('rekap-penerimaan-sd');
      setActiveView('keuangan');
      return;
    }
    if (target === 'keuangan-pembayaran-koran') {
      setKeuanganTab('rekap-pembayaran-koran');
      setActiveView('keuangan');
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
      saveTheme(nextTheme, currentAccount?.id);
      if (!currentAccount?.id && dbHydrated) {
        void persistThemeToDB(nextTheme);
      }
      pushToast(
        nextTheme === 'dark' ? 'Mode gelap diaktifkan.' : 'Mode terang diaktifkan.'
      );
    },
    [currentAccount?.id, dbHydrated, pushToast]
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
      const cleaned = canonicalizeSchoolName(rawName);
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
      setSchools((prev) => sortSchoolItems([...prev, { nama: cleaned, nominal }]));
      setProfilSekolahList((prev) => {
        if (prev.some((p) => normalizeSchoolKey(p.namaSekolah) === key)) return prev;
        const preset = DAFTAR1_SCHOOL_PRESETS.find(
          (p) => normalizeSchoolKey(p.namaSekolah) === key
        );
        return sortByCanonicalSchool(
          [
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
          ],
          (item) => item.namaSekolah
        );
      });
      syncSchoolInRekapKoranStorage(cleaned, cleaned, nominal, true);
      pushToast(`Data sekolah "${cleaned}" ditambahkan & disinkronkan.`);
      return true;
    },
    [schools, pushToast]
  );

  const handleUpdateSchool = useCallback(
    (oldName: string, rawNewName: string, newNominal: number): boolean => {
      const cleaned = canonicalizeSchoolName(rawNewName);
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
        sortSchoolItems(
          prev.map((item) =>
            item.nama === oldName ? { nama: cleaned, nominal: newNominal } : item
          )
        )
      );
      setProfilSekolahList((prev) =>
        sortByCanonicalSchool(
          prev.map((item) =>
            normalizeSchoolKey(item.namaSekolah) === oldKey
              ? { ...item, namaSekolah: cleaned }
              : item
          ),
          (item) => item.namaSekolah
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
          sortDaftar1ItemsBySchool(
            prev.map((item) =>
              normalizeSchoolKey(item.namaSekolah) === oldKey
                ? { ...item, namaSekolah: cleaned }
                : item
            )
          )
        );
        setDaftar1GuruList((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) =>
              normalizeSchoolKey(item.namaSekolah) === oldKey
                ? { ...item, namaSekolah: cleaned }
                : item
            )
          )
        );
        setDaftar1List((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) =>
              normalizeSchoolKey(item.namaSekolah) === oldKey
                ? { ...item, namaSekolah: cleaned }
                : item
            )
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
      const cleaned = canonicalizeSchoolName(payload.namaSekolah);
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
        return sortSchoolItems(next);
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
        return sortByCanonicalSchool(next, (item) => item.namaSekolah);
      });

      if (payload.oldName && oldKey !== newKey) {
        setDaftar1SiswaList((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) =>
              normalizeSchoolKey(item.namaSekolah) === oldKey
                ? { ...item, namaSekolah: cleaned }
                : item
            )
          )
        );
        setDaftar1GuruList((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) =>
              normalizeSchoolKey(item.namaSekolah) === oldKey
                ? { ...item, namaSekolah: cleaned }
                : item
            )
          )
        );
        setDaftar1List((prev) =>
          sortDaftar1ItemsBySchool(
            prev.map((item) =>
              normalizeSchoolKey(item.namaSekolah) === oldKey
                ? { ...item, namaSekolah: cleaned }
                : item
            )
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
    if (assignedSchool) {
      pushToast('Sinkronisasi massal sekolah kecamatan khusus akun Admin.', 'error');
      return;
    }
    const byKey = new Map<string, number>();
    const nextList: SchoolItem[] = [];
    let updated = 0;

    for (const item of schools) {
      const canonical = canonicalizeSchoolName(item.nama);
      const key = normalizeSchoolKey(canonical);
      if (byKey.has(key)) continue;
      byKey.set(key, nextList.length);
      if (canonical !== item.nama) updated++;
      nextList.push({ nama: canonical, nominal: item.nominal });
    }

    let added = 0;

    for (const refItem of MASTER_KORAN_SEKOLAH) {
      const key = normalizeSchoolKey(refItem.nama);
      const existingIdx = byKey.get(key);
      if (existingIdx !== undefined) {
        if (
          nextList[existingIdx].nominal !== refItem.nominal ||
          nextList[existingIdx].nama !== refItem.nama
        ) {
          nextList[existingIdx] = { nama: refItem.nama, nominal: refItem.nominal };
          updated++;
        }
      } else {
        byKey.set(key, nextList.length);
        nextList.push({ ...refItem });
        added++;
      }
    }

    const sortedList = sortSchoolItems(nextList);
    const orderChanged =
      sortedList.length !== schools.length ||
      sortedList.some((item, idx) => schools[idx]?.nama !== item.nama);

    if (added === 0 && updated === 0 && !orderChanged) {
      pushToast('Data sekolah dan besaran koran sudah sesuai referensi.');
      return;
    }

    setSchools(sortedList);
    pushToast(
      `Data referensi sekolah dimuat (${added} ditambahkan, ${updated} diperbarui).`
    );
  }, [assignedSchool, schools, pushToast]);

  const handleAddMedia = useCallback(
    (rawName: string, nominal: number): boolean => {
      const cleaned = canonicalizeMediaName(rawName);
      if (!cleaned) {
        pushToast('Nama media tidak boleh kosong.', 'error');
        return false;
      }
      if (!Number.isSafeInteger(nominal) || nominal <= 0) {
        pushToast('Besaran pembayaran koran harus lebih dari nol.', 'error');
        return false;
      }
      const exists = mediaList.some(
        (item) => canonicalizeMediaName(item.nama).toLowerCase() === cleaned.toLowerCase()
      );
      if (exists) {
        pushToast(`Media "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setMediaList((prev) => sortMediaItems([...prev, { nama: cleaned, nominal }]));
      pushToast(`Data media "${cleaned}" berhasil ditambahkan.`);
      return true;
    },
    [mediaList, pushToast]
  );

  const handleUpdateMedia = useCallback(
    (oldName: string, rawNewName: string, newNominal: number): boolean => {
      const cleaned = canonicalizeMediaName(rawNewName);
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
          item.nama !== oldName &&
          canonicalizeMediaName(item.nama).toLowerCase() === cleaned.toLowerCase()
      );
      if (duplicate) {
        pushToast(`Media "${cleaned}" sudah terdaftar.`, 'error');
        return false;
      }
      setMediaList((prev) =>
        sortMediaItems(
          prev.map((item) =>
            item.nama === oldName ? { nama: cleaned, nominal: newNominal } : item
          )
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

  if (passwordRecoveryMode && currentAccount) {
    const handleFinishPasswordRecovery = (e: React.FormEvent) => {
      e.preventDefault();
      setRecoveryError(null);
      if (recoveryPassword.length < 6) {
        setRecoveryError('Password baru minimal terdiri dari 6 karakter.');
        return;
      }
      if (recoveryPassword !== recoveryConfirm) {
        setRecoveryError('Konfirmasi password tidak cocok.');
        return;
      }
      setRecoverySaving(true);
      void completeSupabasePasswordRecovery(recoveryPassword)
        .then(async (updated) => {
          await markCloudPasswordUpdated().catch(() => undefined);
          const access = await resolveCloudAccountAccess(updated.email);
          setCloudAccess(access);
          setCurrentAccount({
            ...updated,
            role: access.role === 'admin' ? 'admin' : 'operator',
            assignedSchool: access.role === 'operator' ? access.assignedSchool : '',
          });
          setPasswordRecoveryMode(false);
          setRecoveryPassword('');
          setRecoveryConfirm('');
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', window.location.pathname);
          }
          pushToast('Password baru Cloud berhasil disimpan!', 'success');
        })
        .catch((err) => {
          setRecoveryError(
            err instanceof Error ? err.message : 'Gagal memperbarui password baru.'
          );
        })
        .finally(() => setRecoverySaving(false));
    };

    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 relative overflow-hidden">
        <BambooBackdrop target="login" />
        <ToastRegion toasts={toasts} onDismiss={dismissToast} />
        <div className="w-full flex items-center justify-end relative z-10 shrink-0 min-h-[36px]">
          <button
            type="button"
            onClick={() => handleThemeChange(theme === 'dark' ? 'light' : 'dark')}
            className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Mode Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#075A66]" aria-hidden="true" />
                <span>Mode Gelap</span>
              </>
            )}
          </button>
        </div>
        <form
          onSubmit={handleFinishPasswordRecovery}
          className="relative z-10 my-auto w-full max-w-md glass-panel rounded-2xl p-6 sm:p-8 shadow-2xl space-y-4"
        >
          <div className="space-y-1">
            <h1 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Buat Password Baru Akun Cloud
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Masukkan password baru untuk akun{' '}
              <span className="font-mono font-semibold text-[#075A66] dark:text-[#4BE3F2]">
                {currentAccount.email || currentAccount.username}
              </span>
              .
            </p>
          </div>
          {recoveryError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-800 dark:text-rose-200"
            >
              {recoveryError}
            </div>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="recovery-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Password Baru
            </label>
            <input
              id="recovery-password"
              type="password"
              required
              minLength={6}
              value={recoveryPassword}
              onChange={(e) => setRecoveryPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="recovery-confirm"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Konfirmasi Password Baru
            </label>
            <input
              id="recovery-confirm"
              type="password"
              required
              minLength={6}
              value={recoveryConfirm}
              onChange={(e) => setRecoveryConfirm(e.target.value)}
              placeholder="Ulangi password baru"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl glass-input text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={recoverySaving}
              className="flex-1 min-h-[42px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold disabled:opacity-60"
            >
              {recoverySaving ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[42px] px-4 py-2 glass-btn-secondary text-slate-800 dark:text-white rounded-xl text-xs font-semibold"
            >
              Batal
            </button>
          </div>
        </form>
        <div className="h-4 shrink-0" aria-hidden="true" />
      </div>
    );
  }

  if (authLoading || cloudAccessLoading || !currentAccount) {
    return (
      <>
        <ToastRegion toasts={toasts} onDismiss={dismissToast} />
        <LoginScreen
          theme={theme}
          onToggleTheme={() =>
            handleThemeChange(theme === 'dark' ? 'light' : 'dark')
          }
          authLoading={authLoading || cloudAccessLoading}
          externalError={loginExternalError}
          onLoginSuccess={handleLoginSuccess}
          onNotify={pushToast}
        />
        <SessionExpiredModal
          open={sessionExpiredOpen}
          onClose={() => setSessionExpiredOpen(false)}
        />
      </>
    );
  }

  if (isCloudUnassigned) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 relative overflow-hidden">
        <BambooBackdrop target="login" />
        <ToastRegion toasts={toasts} onDismiss={dismissToast} />
        <div className="w-full flex items-center justify-end relative z-10 shrink-0 min-h-[36px]">
          <button
            type="button"
            onClick={() => handleThemeChange(theme === 'dark' ? 'light' : 'dark')}
            className="min-h-[36px] px-3 py-1.5 glass-btn-secondary rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Mode Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#075A66]" aria-hidden="true" />
                <span>Mode Gelap</span>
              </>
            )}
          </button>
        </div>
        <div className="relative z-10 my-auto w-full max-w-md glass-panel rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Akun Belum Terdaftar ke Sekolah
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Email <span className="font-mono font-semibold text-[#075A66] dark:text-[#4BE3F2]">{cloudAccess?.email || cloudUserEmail}</span>{' '}
              berhasil masuk ke autentikasi Cloud, namun belum didaftarkan atau sedang
              dinonaktifkan di salah satu dari 29 sekolah oleh Admin Utama.
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Hubungi Admin Utama Kecamatan Selaawi agar email Anda ditambahkan di menu{' '}
              <strong>Pengaturan → Akses Cloud 29 Sekolah</strong>.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setCloudAccessLoading(true);
                void resolveCloudAccountAccess(cloudUserEmail ?? undefined)
                  .then((access) => {
                    setCloudAccess(access);
                    setCurrentAccount((prev) =>
                      prev
                        ? {
                            ...prev,
                            role: access.role === 'admin' ? 'admin' : 'operator',
                            assignedSchool:
                              access.role === 'operator'
                                ? access.assignedSchool
                                : '',
                          }
                        : prev
                    );
                    if (access.role === 'unassigned') {
                      pushToast('Akun masih belum diaktifkan oleh Admin Utama.', 'error');
                    }
                  })
                  .finally(() => setCloudAccessLoading(false));
              }}
              className="w-full min-h-[42px] px-4 py-2 glass-btn-primary rounded-xl text-xs font-semibold"
            >
              Periksa Ulang Akses
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[42px] px-4 py-2 glass-btn-secondary text-slate-800 dark:text-white rounded-xl text-xs font-semibold"
            >
              Keluar / Ganti Akun
            </button>
          </div>
        </div>
        <div className="h-4 shrink-0" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col text-[#101418] dark:text-[#F4F6F8] transition-colors overflow-x-clip">
      {/* Latar Belakang Obsidian & Ember */}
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
        currentAccount={currentAccount}
        workspaceRole={effectiveWorkspaceRole}
        assignedSchool={effectiveAssignedSchool}
        isCloudSchoolOperator={effectiveIsCloudSchoolOperator}
        showApprovalTab={effectiveIsCloudAdmin || effectiveIsCloudSchoolOperator}
        pendingApprovalCount={effectivePendingApprovalCount}
        canPreviewSchool={canPreviewSchool}
        previewSchool={isPreviewingSchool ? previewSchool : null}
        availableSchoolNames={previewSchoolOptions}
        onStartPreviewSchool={handleStartPreviewSchool}
        onExitPreviewSchool={handleExitPreviewSchool}
        onOpenAccountSettings={() => {
          setActiveView('pengaturan');
          setSettingsTab('pengaturan-umum');
        }}
        onLogout={handleLogout}
        onNotify={pushToast}
      />

      <div className="relative flex-1 w-full max-w-[1400px] mx-auto px-2.5 sm:px-6 lg:px-8 pt-3.5 pb-24 sm:pt-8 md:pb-8 print-container">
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
          currentAccount={currentAccount}
          workspaceRole={effectiveWorkspaceRole}
          assignedSchool={effectiveAssignedSchool}
          isCloudSchoolOperator={effectiveIsCloudSchoolOperator}
          showApprovalTab={effectiveIsCloudAdmin || effectiveIsCloudSchoolOperator}
          pendingApprovalCount={effectivePendingApprovalCount}
          canPreviewSchool={canPreviewSchool}
          previewSchool={isPreviewingSchool ? previewSchool : null}
          availableSchoolNames={previewSchoolOptions}
          onStartPreviewSchool={handleStartPreviewSchool}
          onExitPreviewSchool={handleExitPreviewSchool}
          onOpenAccountSettings={() => {
            setActiveView('pengaturan');
            setSettingsTab('pengaturan-umum');
          }}
          onLogout={handleLogout}
          onNotify={pushToast}
        />

        <main className="w-full min-w-0 space-y-4 sm:space-y-6 print-container">
          {isPreviewingSchool && previewSchool && (
            <section
              aria-label="Mode Pratinjau Akun Sekolah"
              className="no-print rounded-2xl px-4 sm:px-5 py-3.5 border-[1.5px] border-amber-400/70 dark:border-[#F2B880]/55 bg-[#FFFBEB]/85 dark:bg-[#231B12]/78 backdrop-blur-lg flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-[#F2B880]/20 text-amber-800 dark:text-[#F6CFA5] flex items-center justify-center shrink-0 mt-0.5">
                  <Eye className="w-4.5 h-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-black dark:text-white truncate">
                    Mode Pratinjau Akun Sekolah: {previewSchool}
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                    Menampilkan tampilan operator sekolah secara baca-saja dari data Admin saat ini. Perubahan data dinonaktifkan selama pratinjau.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label htmlFor="preview-school-switcher" className="sr-only">
                  Ganti sekolah pratinjau
                </label>
                <select
                  id="preview-school-switcher"
                  value={previewSchool}
                  onChange={(e) => handleStartPreviewSchool(e.target.value)}
                  className="glass-input min-h-[36px] max-w-[240px] rounded-xl px-3 py-1.5 text-xs font-medium text-black dark:text-white"
                >
                  {previewSchoolOptions.map((name) => (
                    <option
                      key={name}
                      value={name}
                      className="bg-white dark:bg-[#1B1A1E] text-black dark:text-white"
                    >
                      {name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExitPreviewSchool}
                  className="min-h-[36px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Keluar Pratinjau</span>
                </button>
              </div>
            </section>
          )}

          {!effectiveIsCloudSchoolOperator && backupEvaluation.shouldShowBanner && (
            <section
              aria-label="Pengingat Cadangan Data"
              className={`no-print rounded-2xl px-4 sm:px-5 py-3.5 border-[1.5px] backdrop-blur-lg flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                backupEvaluation.storage.isCritical
                  ? 'border-[#0E95A7]/70 bg-[#E6FAFC]/75 dark:bg-[#12252A]/68'
                  : 'border-[#F2B880]/60 bg-[#FFFBEB]/75 dark:bg-[#1E1911]/68'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    backupEvaluation.storage.isCritical
                      ? 'bg-rose-100 dark:bg-[#0E95A7]/20 text-rose-700 dark:text-[#4BE3F2]'
                      : 'bg-amber-100 dark:bg-[#F2B880]/20 text-amber-700 dark:text-[#F6CFA5]'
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
                  className="min-h-[36px] px-3.5 py-1.5 glass-btn-primary rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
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

          <div
            key={activeView}
            className={viewSlideClass}
          >
          <Suspense fallback={<ViewLoadingFallback />}>
          {activeView === 'dashboard' && (
            <DashboardView
              assignedSchool={effectiveAssignedSchool}
              transactions={scopedTransactions}
              schools={scopedSchools}
              mediaList={scopedMediaList}
              suratList={scopedSuratList}
              rapatList={scopedRapatList}
              daftar1List={scopedDaftar1List}
              daftar1SiswaList={scopedDaftar1SiswaList}
              daftar1GuruList={scopedDaftar1GuruList}
              profilSekolahList={scopedProfilSekolahList}
              profilGuruList={scopedProfilGuruList}
              profilTendikList={scopedProfilTendikList}
              agendaList={scopedAgendaList}
              activityLogs={scopedActivityLogs}
              dashboardNotes={scopedDashboardNotes}
              onSaveAgenda={isPreviewingSchool ? warnPreviewReadOnly : handleSaveAgenda}
              onToggleAgenda={isPreviewingSchool ? warnPreviewReadOnly : handleToggleAgenda}
              onDeleteAgenda={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteAgenda}
              onClearActivityLogs={isPreviewingSchool ? warnPreviewReadOnly : handleClearActivityLogs}
              onSaveNote={isPreviewingSchool ? warnPreviewReadOnly : handleSaveDashboardNote}
              onTogglePinNote={isPreviewingSchool ? warnPreviewReadOnly : handleTogglePinDashboardNote}
              onDeleteNote={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteDashboardNote}
              onOpenKeuangan={(tab) => {
                if (effectiveIsCloudSchoolOperator) {
                  warnPreviewReadOnly();
                  return;
                }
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
              onStartRecording={isPreviewingSchool ? warnPreviewReadOnly : handleFocusNewForm}
              isCloudAdmin={effectiveIsCloudAdmin}
              isCloudSchoolOperator={effectiveIsCloudSchoolOperator}
              pendingApprovalCount={effectivePendingApprovalCount}
              onNotify={pushToast}
            />
          )}

          {activeView === 'administrasi' && (
            <AdministrasiView
              activeTab={administrasiTab}
              onTabChange={setAdministrasiTab}
              isAdmin={effectiveWorkspaceRole === 'admin'}
              isCloudSchoolOperator={effectiveIsCloudSchoolOperator}
              pendingApprovalCount={effectivePendingApprovalCount}
              onOpenApprovalStatus={() => {
                setActiveView('kepegawaian');
                setKepegawaianTab('persetujuan-data');
              }}
              assignedSchool={effectiveAssignedSchool}
              schools={scopedSchools}
              profilSekolahList={scopedProfilSekolahList}
              mediaList={scopedMediaList}
              suratList={scopedSuratList}
              rapatList={scopedRapatList}
              daftar1List={scopedDaftar1List}
              daftar1SiswaList={scopedDaftar1SiswaList}
              daftar1GuruList={scopedDaftar1GuruList}
              schoolPaymentRecords={scopedSchoolPaymentRecords}
              onSaveSurat={isPreviewingSchool ? warnPreviewReadOnly : handleSaveSurat}
              onDeleteSurat={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteSurat}
              onSaveRapat={isPreviewingSchool ? warnPreviewReadOnly : handleSaveRapat}
              onDeleteRapat={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteRapat}
              onSaveDaftar1={isPreviewingSchool ? warnPreviewReadOnly : handleSaveDaftar1}
              onDeleteDaftar1={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteDaftar1}
              onSaveDaftar1Siswa={isPreviewingSchool ? warnPreviewReadOnly : handleSaveDaftar1Siswa}
              onDeleteDaftar1Siswa={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteDaftar1Siswa}
              onSaveDaftar1Guru={isPreviewingSchool ? warnPreviewReadOnly : handleSaveDaftar1Guru}
              onDeleteDaftar1Guru={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteDaftar1Guru}
              onImportSchoolsToDaftar1={
                isPreviewingSchool ? warnPreviewReadOnly : handleImportSchoolsToDaftar1
              }
              onLoadDaftar1Template={
                isPreviewingSchool ? warnPreviewReadOnly : handleLoadDaftar1Template
              }
              onCopyDaftar1PreviousMonth={
                isPreviewingSchool ? warnPreviewReadOnly : handleCopyDaftar1PreviousMonth
              }
              onNotify={pushToast}
              daftar1Category={daftar1Category}
              onDaftar1CategoryChange={setDaftar1Category}
            />
          )}

          {activeView === 'kepegawaian' && (
            <KepegawaianView
              activeTab={kepegawaianTab}
              onTabChange={setKepegawaianTab}
              assignedSchool={effectiveAssignedSchool}
              schools={scopedSchools}
              profilSekolahList={scopedProfilSekolahList}
              profilGuruList={scopedProfilGuruList}
              profilTendikList={scopedProfilTendikList}
              onSaveProfilSekolah={isPreviewingSchool ? warnPreviewReadOnly : handleSaveProfilSekolah}
              onDeleteProfilSekolah={
                isPreviewingSchool ? warnPreviewReadOnly : handleDeleteProfilSekolah
              }
              onLoadPresetSekolah={isPreviewingSchool ? warnPreviewReadOnly : handleLoadPresetSekolah}
              onSaveProfilGuru={isPreviewingSchool ? warnPreviewReadOnly : handleSaveProfilGuru}
              onDeleteProfilGuru={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteProfilGuru}
              onSaveProfilTendik={isPreviewingSchool ? warnPreviewReadOnly : handleSaveProfilTendik}
              onDeleteProfilTendik={isPreviewingSchool ? warnPreviewReadOnly : handleDeleteProfilTendik}
              isCloudAdmin={effectiveIsCloudAdmin}
              isCloudSchoolOperator={effectiveIsCloudSchoolOperator}
              cloudApprovalRequests={effectiveSchoolChangeRequests}
              cloudApprovalLoading={cloudRequestsLoading}
              cloudSyncing={cloudSyncing}
              cloudSchemaMissing={Boolean(cloudAccess?.schemaMissing)}
              onRefreshCloudApprovals={() => {
                void refreshMultiSchoolData();
              }}
              onApproveSchoolChangeRequest={
                isPreviewingSchool ? warnPreviewReadOnlyAsync : handleApproveSchoolChangeRequest
              }
              onRejectSchoolChangeRequest={
                isPreviewingSchool ? warnPreviewReadOnlyAsync : handleRejectSchoolChangeRequest
              }
              onBulkReviewSchoolChangeRequests={
                isPreviewingSchool ? warnPreviewReadOnlyAsync : handleBulkReviewSchoolChangeRequests
              }
              onCancelSchoolChangeRequest={
                isPreviewingSchool ? warnPreviewReadOnlyAsync : handleCancelSchoolChangeRequest
              }
              onPublishAllToCloud={
                isPreviewingSchool ? warnPreviewReadOnlyAsync : handlePublishKepegawaianToCloud
              }
              onOpenDaftar1={(cat) => {
                setActiveView('administrasi');
                setAdministrasiTab('daftar-1');
                if (cat) setDaftar1Category(cat);
              }}
              onNotify={pushToast}
            />
          )}

          {activeView === 'keuangan' && !effectiveIsCloudSchoolOperator && (
            <KeuanganView
              activeTab={keuanganTab}
              onTabChange={setKeuanganTab}
              assignedSchool={effectiveAssignedSchool}
              transactions={scopedTransactions}
              filteredTransactions={filteredTransactions}
              categories={categories}
              schools={scopedSchools}
              profilSekolahList={scopedProfilSekolahList}
              daftar1SchoolNames={daftar1SchoolNames}
              mediaList={scopedMediaList}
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
                if (scopedTransactions.length === 0) {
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
              onLogActivity={appendActivityLog}
            />
          )}

          {activeView === 'pengaturan' && (
            <SettingsView
              theme={theme}
              schoolCount={scopedSchools.length}
              mediaCount={scopedMediaList.length}
              onThemeChange={handleThemeChange}
              transactionCount={scopedTransactions.length}
              boundFileName={boundFileName}
              lastFileSyncAt={lastFileSyncAt}
              lastManualBackupAt={backupMeta.lastManualBackupAt}
              backupReminderInterval={backupMeta.intervalDays}
              onChangeBackupReminderInterval={handleChangeBackupReminderInterval}
              storageUsage={backupEvaluation.storage}
              onBindLocalFile={handleBindLocalFile}
              onOpenLocalFile={handleOpenExistingLocalFile}
              onSyncNow={handleSyncLocalFileNow}
              onUnbindLocalFile={handleUnbindLocalFile}
              onExportBackup={handleExportDatabaseBackup}
              onRestoreBackup={handleRestoreDatabaseBackup}
              supabaseConfigured={supabaseConfigured}
              cloudUserEmail={cloudUserEmail}
              cloudSyncing={cloudSyncing}
              lastCloudSyncAt={lastCloudSyncAt}
              cloudSyncError={cloudSyncError}
              onPushCloudNow={handlePushCloudNow}
              onPullCloudNow={handlePullCloudNow}
              excelCounts={excelImportCounts}
              onImportExcelComplete={handleImportExcelComplete}
              onNavigateAfterImport={handleNavigateAfterImport}
              activeTab={settingsTab}
              onTabChange={setSettingsTab}
              workspaceRole={effectiveWorkspaceRole}
              assignedSchool={effectiveAssignedSchool}
              isCloudAdmin={effectiveIsCloudAdmin}
              isCloudSchoolOperator={effectiveIsCloudSchoolOperator}
              cloudSchemaMissing={Boolean(cloudAccess?.schemaMissing)}
              onPublishKepegawaianToCloud={
                isPreviewingSchool ? warnPreviewReadOnlyAsync : handlePublishKepegawaianToCloud
              }
              onPreviewSchool={canPreviewSchool ? handleStartPreviewSchool : undefined}
              profilSekolahList={scopedProfilSekolahList}
              totalPersistedRecords={totalPersistedRecords}
              currentAccount={currentAccount}
              onAccountUpdated={(updated) => {
                if (isPreviewingSchool) {
                  warnPreviewReadOnly();
                  return;
                }
                setCurrentAccount(updated);
              }}
              onLogAccountActivity={(action, detail) =>
                appendActivityLog('pengaturan', action, detail, {
                  dataType: 'Keamanan Akun',
                })
              }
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
          </Suspense>
          </div>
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

      <FirstLoginCredentialsModal
        open={showFirstLoginCredModal}
        account={currentAccount}
        onUpdated={(updated) => {
          setCurrentAccount(updated);
          setShowFirstLoginCredModal(false);
          appendActivityLog(
            'pengaturan',
            'Ubah Kredensial Awal',
            `Username diperbarui menjadi @${updated.username}`,
            { dataType: 'Keamanan Akun' }
          );
        }}
        onDismissForNow={() => setShowFirstLoginCredModal(false)}
        onNotify={pushToast}
      />

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator
        pendingCount={offlinePendingCount}
        onOpenSync={() => {
          setOfflineSyncError(null);
          setShowOfflineSyncModal(true);
        }}
      />
      <OfflineSyncModal
        open={showOfflineSyncModal && offlinePendingCount > 0}
        accountLabel={
          isCloudAdmin
            ? `Admin Utama (${currentAccount?.email || currentAccount?.displayName || ''})`
            : assignedSchool || currentAccount?.email || currentAccount?.displayName || 'Akun Sekolah'
        }
        isAdminMode={isCloudAdmin}
        pendingCount={offlinePendingCount}
        queuedRequests={offlineQueuedRequests}
        syncing={offlineSyncing}
        error={offlineSyncError}
        onSyncNow={() => {
          void handleConfirmOfflineSync();
        }}
        onLater={() => {
          setOfflineSyncError(null);
          setShowOfflineSyncModal(false);
        }}
      />
    </div>
  );
}
