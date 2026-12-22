import {
  DEFAULT_CATEGORIES,
  type ActivityLogItem,
  type AgendaItem,
  type CategoryConfig,
  type Daftar1GuruItem,
  type Daftar1Item,
  type Daftar1SiswaItem,
  type DashboardNoteItem,
  type MediaItem,
  type ProfilGuruItem,
  type ProfilSekolahItem,
  type ProfilTendikItem,
  type RapatItem,
  type SchoolItem,
  type SuratItem,
  type ThemeMode,
  type Transaction,
} from '../types/finance';
import {
  normalizeDaftar1GuruItem,
  normalizeDaftar1Item,
  normalizeDaftar1SiswaItem,
  sortDaftar1ItemsBySchool,
} from './daftar1Template';
import {
  canonicalizeSchoolName,
  cloneMasterKoranSekolah,
  sortByCanonicalSchool,
  sortSchoolItems,
} from './masterKoranSekolah';
import {
  hydrateRekapKoranFromDB,
  normalizeRekapKoranState,
  registerRekapIndexedDbSync,
  type RekapKoranState,
} from './rekapKoranStorage';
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
  loadRapatList,
  loadSchools,
  loadSuratList,
  loadTheme,
  loadTransactions,
  normalizeActivityLogItem,
  normalizeAgendaItem,
  normalizeDashboardNoteItem,
  normalizeProfilGuruItem,
  normalizeProfilSekolahItem,
  normalizeProfilTendikItem,
  normalizeRapatItem,
  saveActivityLogs,
  saveAgendaList,
  saveCategories,
  saveDaftar1GuruList,
  saveDaftar1List,
  saveDaftar1SiswaList,
  saveDashboardNotes,
  saveMedia,
  saveProfilGuruList,
  saveProfilSekolahList,
  saveProfilTendikList,
  saveRapatList,
  saveSchools,
  saveSuratList,
  saveTheme,
  saveTransactions,
} from './storage';

const DB_NAME = 'CatatanKeuanganSelaawiDB';
const DB_VERSION = 1;

const STORE_TRANSACTIONS = 'transactions';
const STORE_SCHOOLS = 'schools';
const STORE_MEDIA = 'media';
const STORE_META = 'meta';

export interface LocalFileSyncStatus {
  fileName: string;
  syncedAt: string;
}

export interface FinanceDatabaseSnapshot {
  app: string;
  version: number;
  exportedAt: string;
  transactions: Transaction[];
  categories: CategoryConfig;
  schools: SchoolItem[];
  mediaList: MediaItem[];
  suratList?: SuratItem[];
  rapatList?: RapatItem[];
  daftar1List?: Daftar1Item[];
  daftar1SiswaList?: Daftar1SiswaItem[];
  daftar1GuruList?: Daftar1GuruItem[];
  profilSekolahList?: ProfilSekolahItem[];
  profilGuruList?: ProfilGuruItem[];
  profilTendikList?: ProfilTendikItem[];
  agendaList?: AgendaItem[];
  activityLogs?: ActivityLogItem[];
  dashboardNotes?: DashboardNoteItem[];
  rekapStates?: RekapKoranState[];
  activeRekapYear?: number;
  customTitle?: string;
  clockFormat?: '24h' | '12h';
  theme: ThemeMode;
}

export interface HydratedFinanceState {
  transactions: Transaction[];
  categories: CategoryConfig;
  schools: SchoolItem[];
  mediaList: MediaItem[];
  suratList: SuratItem[];
  rapatList: RapatItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  agendaList: AgendaItem[];
  activityLogs: ActivityLogItem[];
  dashboardNotes: DashboardNoteItem[];
  theme: ThemeMode;
  boundFileName: string | null;
  lastFileSyncAt: string | null;
}

interface FileSystemWritableLike {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

export interface LocalFileHandleLike {
  name: string;
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  createWritable: () => Promise<FileSystemWritableLike>;
  getFile: () => Promise<File>;
}

interface MetaEntry<T = unknown> {
  key: string;
  value: T;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di peramban ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRANSACTIONS)) {
        const txStore = db.createObjectStore(STORE_TRANSACTIONS, { keyPath: 'id' });
        txStore.createIndex('tanggal', 'tanggal', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SCHOOLS)) {
        db.createObjectStore(STORE_SCHOOLS, { keyPath: 'nama' });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: 'nama' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Gagal membuka database lokal.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaksi database gagal.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaksi database dibatalkan.'));
  });
}

function readAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca database lokal.'));
  });
}

async function readMetaValue<T>(db: IDBDatabase, key: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => {
      const entry = req.result as MetaEntry<T> | undefined;
      resolve(entry ? entry.value : null);
    };
    req.onerror = () => reject(req.error ?? new Error('Gagal membaca metadata lokal.'));
  });
}

async function writeMetaValue<T>(db: IDBDatabase, key: string, value: T): Promise<void> {
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key, value } satisfies MetaEntry<T>);
  await txDone(tx);
}

async function replaceStoreItems<T>(
  db: IDBDatabase,
  storeName: string,
  items: T[]
): Promise<void> {
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  store.clear();
  for (const item of items) {
    store.put(item);
  }
  await txDone(tx);
}

export async function hydrateDatabaseFromIndexedDB(): Promise<HydratedFinanceState> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => undefined);
    }
    const db = await openDatabase();
    const migrated = await readMetaValue<boolean>(db, 'migratedV1');

    if (!migrated) {
      const legacyTransactions = loadTransactions();
      const legacyCategories = loadCategories();
      const legacySchools = loadSchools();
      const legacyMedia = loadMedia();
      const legacySurat = loadSuratList();
      const legacyRapat = loadRapatList();
      const legacyDaftar1 = loadDaftar1List();
      const legacyDaftar1Siswa = loadDaftar1SiswaList();
      const legacyDaftar1Guru = loadDaftar1GuruList();
      const legacyProfilSekolah = loadProfilSekolahList();
      const legacyProfilGuru = loadProfilGuruList();
      const legacyProfilTendik = loadProfilTendikList();
      const legacyAgenda = loadAgendaList();
      const legacyActivityLogs = loadActivityLogs();
      const legacyDashboardNotes = loadDashboardNotes();
      const legacyTheme = loadTheme();

      await Promise.all([
        replaceStoreItems(db, STORE_TRANSACTIONS, legacyTransactions),
        replaceStoreItems(db, STORE_SCHOOLS, legacySchools),
        replaceStoreItems(db, STORE_MEDIA, legacyMedia),
        writeMetaValue(db, 'categories', legacyCategories),
        writeMetaValue(db, 'suratList', legacySurat),
        writeMetaValue(db, 'rapatList', legacyRapat),
        writeMetaValue(db, 'daftar1List', legacyDaftar1),
        writeMetaValue(db, 'daftar1SiswaList', legacyDaftar1Siswa),
        writeMetaValue(db, 'daftar1GuruList', legacyDaftar1Guru),
        writeMetaValue(db, 'profilSekolahList', legacyProfilSekolah),
        writeMetaValue(db, 'profilGuruList', legacyProfilGuru),
        writeMetaValue(db, 'profilTendikList', legacyProfilTendik),
        writeMetaValue(db, 'agendaList', legacyAgenda),
        writeMetaValue(db, 'activityLogs', legacyActivityLogs),
        writeMetaValue(db, 'dashboardNotes', legacyDashboardNotes),
        writeMetaValue(db, 'theme', legacyTheme),
        writeMetaValue(db, 'migratedV1', true),
        writeMetaValue(db, 'masterKoranSchoolsSeededV1', true),
      ]);

      const rekapSync = hydrateRekapKoranFromDB(null, null);
      await Promise.all([
        writeMetaValue(db, 'rekapKoranActive', rekapSync.active),
        writeMetaValue(db, 'rekapKoranYearMap', rekapSync.yearMap),
      ]);

      const syncMeta = await readMetaValue<LocalFileSyncStatus>(db, 'lastLocalFileSync');
      db.close();
      return {
        transactions: legacyTransactions,
        categories: legacyCategories,
        schools: legacySchools,
        mediaList: legacyMedia,
        suratList: legacySurat,
        rapatList: legacyRapat,
        daftar1List: legacyDaftar1,
        daftar1SiswaList: legacyDaftar1Siswa,
        daftar1GuruList: legacyDaftar1Guru,
        profilSekolahList: legacyProfilSekolah,
        profilGuruList: legacyProfilGuru,
        profilTendikList: legacyProfilTendik,
        agendaList: legacyAgenda,
        activityLogs: legacyActivityLogs,
        dashboardNotes: legacyDashboardNotes,
        theme: legacyTheme,
        boundFileName: syncMeta?.fileName ?? null,
        lastFileSyncAt: syncMeta?.syncedAt ?? null,
      };
    }

    const [
      transactions,
      schools,
      mediaList,
      categories,
      suratMeta,
      rapatMeta,
      daftar1Meta,
      daftar1SiswaMeta,
      daftar1GuruMeta,
      profilSekolahMeta,
      profilGuruMeta,
      profilTendikMeta,
      agendaMeta,
      activityLogsMeta,
      dashboardNotesMeta,
      theme,
      handle,
      syncMeta,
      masterKoranSeeded,
      obsidianEmberDefault,
      rekapActiveMeta,
      rekapYearMapMeta,
    ] = await Promise.all([
      readAllFromStore<Transaction>(db, STORE_TRANSACTIONS),
      readAllFromStore<SchoolItem>(db, STORE_SCHOOLS),
      readAllFromStore<MediaItem>(db, STORE_MEDIA),
      readMetaValue<CategoryConfig>(db, 'categories'),
      readMetaValue<SuratItem[]>(db, 'suratList'),
      readMetaValue<RapatItem[]>(db, 'rapatList'),
      readMetaValue<Daftar1Item[]>(db, 'daftar1List'),
      readMetaValue<Daftar1SiswaItem[]>(db, 'daftar1SiswaList'),
      readMetaValue<Daftar1GuruItem[]>(db, 'daftar1GuruList'),
      readMetaValue<ProfilSekolahItem[]>(db, 'profilSekolahList'),
      readMetaValue<ProfilGuruItem[]>(db, 'profilGuruList'),
      readMetaValue<ProfilTendikItem[]>(db, 'profilTendikList'),
      readMetaValue<AgendaItem[]>(db, 'agendaList'),
      readMetaValue<ActivityLogItem[]>(db, 'activityLogs'),
      readMetaValue<DashboardNoteItem[]>(db, 'dashboardNotes'),
      readMetaValue<ThemeMode>(db, 'theme'),
      readMetaValue<LocalFileHandleLike>(db, 'localFileHandle'),
      readMetaValue<LocalFileSyncStatus>(db, 'lastLocalFileSync'),
      readMetaValue<boolean>(db, 'masterKoranSchoolsSeededV1'),
      readMetaValue<boolean>(db, 'obsidianEmberDefaultV1'),
      readMetaValue<RekapKoranState>(db, 'rekapKoranActive'),
      readMetaValue<Record<string, RekapKoranState>>(db, 'rekapKoranYearMap'),
    ]);

    const rekapHydration = hydrateRekapKoranFromDB(rekapActiveMeta, rekapYearMapMeta);
    if (!rekapHydration.restoredFromDb) {
      await Promise.all([
        writeMetaValue(db, 'rekapKoranActive', rekapHydration.active),
        writeMetaValue(db, 'rekapKoranYearMap', rekapHydration.yearMap),
      ]);
    }

    let safeSchools = sortSchoolItems(
      schools.map((item) => ({
        nama: canonicalizeSchoolName(item.nama),
        nominal: item.nominal,
      }))
    );
    if (!masterKoranSeeded) {
      if (safeSchools.length === 0) {
        safeSchools = cloneMasterKoranSekolah();
        await replaceStoreItems(db, STORE_SCHOOLS, safeSchools);
      }
      await writeMetaValue(db, 'masterKoranSchoolsSeededV1', true);
    }

    let resolvedTheme: ThemeMode = theme === 'light' ? 'light' : 'dark';
    if (!obsidianEmberDefault) {
      resolvedTheme = 'dark';
      await writeMetaValue(db, 'theme', 'dark');
      await writeMetaValue(db, 'obsidianEmberDefaultV1', true);
    }

    db.close();

    const safeCategories = categories ?? {
      masuk: [...DEFAULT_CATEGORIES.masuk],
      keluar: [...DEFAULT_CATEGORIES.keluar],
    };
    const safeSuratList: SuratItem[] = Array.isArray(suratMeta)
      ? suratMeta.map((item) => ({
          ...item,
          lampiran: typeof item.lampiran === 'string' ? item.lampiran : '',
          isiRingkas: typeof item.isiRingkas === 'string' ? item.isiRingkas : '',
        }))
      : loadSuratList();
    const safeRapatList: RapatItem[] = Array.isArray(rapatMeta)
      ? rapatMeta
          .map((item) => normalizeRapatItem(item))
          .filter((item): item is RapatItem => item !== null)
      : loadRapatList();
    const safeDaftar1List: Daftar1Item[] = Array.isArray(daftar1Meta)
      ? sortDaftar1ItemsBySchool(
          daftar1Meta
            .map((item) => normalizeDaftar1Item(item))
            .filter((item): item is Daftar1Item => item !== null)
        )
      : loadDaftar1List();
    const safeDaftar1SiswaList: Daftar1SiswaItem[] = Array.isArray(daftar1SiswaMeta)
      ? sortDaftar1ItemsBySchool(
          daftar1SiswaMeta
            .map((item) => normalizeDaftar1SiswaItem(item))
            .filter((item): item is Daftar1SiswaItem => item !== null)
        )
      : loadDaftar1SiswaList();
    const safeDaftar1GuruList: Daftar1GuruItem[] = Array.isArray(daftar1GuruMeta)
      ? sortDaftar1ItemsBySchool(
          daftar1GuruMeta
            .map((item) => normalizeDaftar1GuruItem(item))
            .filter((item): item is Daftar1GuruItem => item !== null)
        )
      : loadDaftar1GuruList();
    const safeProfilSekolahList: ProfilSekolahItem[] = Array.isArray(profilSekolahMeta)
      ? sortByCanonicalSchool(
          profilSekolahMeta
            .map((item) => normalizeProfilSekolahItem(item))
            .filter((item): item is ProfilSekolahItem => item !== null),
          (item) => item.namaSekolah
        )
      : loadProfilSekolahList();
    const safeProfilGuruList: ProfilGuruItem[] = Array.isArray(profilGuruMeta)
      ? profilGuruMeta
          .map((item) => normalizeProfilGuruItem(item))
          .filter((item): item is ProfilGuruItem => item !== null)
      : loadProfilGuruList();
    const safeProfilTendikList: ProfilTendikItem[] = Array.isArray(profilTendikMeta)
      ? profilTendikMeta
          .map((item) => normalizeProfilTendikItem(item))
          .filter((item): item is ProfilTendikItem => item !== null)
      : loadProfilTendikList();
    const safeAgendaList: AgendaItem[] = Array.isArray(agendaMeta)
      ? agendaMeta
          .map((item) => normalizeAgendaItem(item))
          .filter((item): item is AgendaItem => item !== null)
      : loadAgendaList();
    const safeActivityLogs: ActivityLogItem[] = Array.isArray(activityLogsMeta)
      ? activityLogsMeta
          .map((item) => normalizeActivityLogItem(item))
          .filter((item): item is ActivityLogItem => item !== null)
      : loadActivityLogs();
    const safeDashboardNotes: DashboardNoteItem[] = Array.isArray(dashboardNotesMeta)
      ? dashboardNotesMeta
          .map((item) => normalizeDashboardNoteItem(item))
          .filter((item): item is DashboardNoteItem => item !== null)
      : loadDashboardNotes();
    const safeTheme: ThemeMode = resolvedTheme;

    // Keep fallback cache aligned
    saveTransactions(transactions);
    saveCategories(safeCategories);
    saveSchools(safeSchools);
    saveMedia(mediaList);
    saveSuratList(safeSuratList);
    saveRapatList(safeRapatList);
    saveDaftar1List(safeDaftar1List);
    saveDaftar1SiswaList(safeDaftar1SiswaList);
    saveDaftar1GuruList(safeDaftar1GuruList);
    saveProfilSekolahList(safeProfilSekolahList);
    saveProfilGuruList(safeProfilGuruList);
    saveProfilTendikList(safeProfilTendikList);
    saveAgendaList(safeAgendaList);
    saveActivityLogs(safeActivityLogs);
    saveDashboardNotes(safeDashboardNotes);
    saveTheme(safeTheme);

    return {
      transactions,
      categories: safeCategories,
      schools: safeSchools,
      mediaList,
      suratList: safeSuratList,
      rapatList: safeRapatList,
      daftar1List: safeDaftar1List,
      daftar1SiswaList: safeDaftar1SiswaList,
      daftar1GuruList: safeDaftar1GuruList,
      profilSekolahList: safeProfilSekolahList,
      profilGuruList: safeProfilGuruList,
      profilTendikList: safeProfilTendikList,
      agendaList: safeAgendaList,
      activityLogs: safeActivityLogs,
      dashboardNotes: safeDashboardNotes,
      theme: safeTheme,
      boundFileName: handle?.name ?? syncMeta?.fileName ?? null,
      lastFileSyncAt: syncMeta?.syncedAt ?? null,
    };
  } catch {
    return {
      transactions: loadTransactions(),
      categories: loadCategories(),
      schools: loadSchools(),
      mediaList: loadMedia(),
      suratList: loadSuratList(),
      rapatList: loadRapatList(),
      daftar1List: loadDaftar1List(),
      daftar1SiswaList: loadDaftar1SiswaList(),
      daftar1GuruList: loadDaftar1GuruList(),
      profilSekolahList: loadProfilSekolahList(),
      profilGuruList: loadProfilGuruList(),
      profilTendikList: loadProfilTendikList(),
      agendaList: loadAgendaList(),
      activityLogs: loadActivityLogs(),
      dashboardNotes: loadDashboardNotes(),
      theme: loadTheme(),
      boundFileName: null,
      lastFileSyncAt: null,
    };
  }
}

export async function persistTransactionsToDB(items: Transaction[]): Promise<void> {
  saveTransactions(items);
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_TRANSACTIONS, items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistCategoriesToDB(categories: CategoryConfig): Promise<void> {
  saveCategories(categories);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'categories', categories);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistSchoolsToDB(schools: SchoolItem[]): Promise<void> {
  saveSchools(schools);
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_SCHOOLS, schools);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistMediaToDB(mediaList: MediaItem[]): Promise<void> {
  saveMedia(mediaList);
  try {
    const db = await openDatabase();
    await replaceStoreItems(db, STORE_MEDIA, mediaList);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistThemeToDB(theme: ThemeMode): Promise<void> {
  saveTheme(theme);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'theme', theme);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistSuratListToDB(items: SuratItem[]): Promise<void> {
  saveSuratList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'suratList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistRapatListToDB(items: RapatItem[]): Promise<void> {
  saveRapatList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'rapatList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistDaftar1ListToDB(items: Daftar1Item[]): Promise<void> {
  saveDaftar1List(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'daftar1List', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistDaftar1SiswaListToDB(items: Daftar1SiswaItem[]): Promise<void> {
  saveDaftar1SiswaList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'daftar1SiswaList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistDaftar1GuruListToDB(items: Daftar1GuruItem[]): Promise<void> {
  saveDaftar1GuruList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'daftar1GuruList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistAgendaListToDB(items: AgendaItem[]): Promise<void> {
  saveAgendaList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'agendaList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistActivityLogsToDB(items: ActivityLogItem[]): Promise<void> {
  saveActivityLogs(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'activityLogs', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistDashboardNotesToDB(items: DashboardNoteItem[]): Promise<void> {
  saveDashboardNotes(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'dashboardNotes', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistProfilSekolahListToDB(
  items: ProfilSekolahItem[]
): Promise<void> {
  saveProfilSekolahList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'profilSekolahList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistProfilGuruListToDB(items: ProfilGuruItem[]): Promise<void> {
  saveProfilGuruList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'profilGuruList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistProfilTendikListToDB(items: ProfilTendikItem[]): Promise<void> {
  saveProfilTendikList(items);
  try {
    const db = await openDatabase();
    await writeMetaValue(db, 'profilTendikList', items);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

export async function persistRekapKoranToDB(
  active: RekapKoranState,
  yearMap: Record<string, RekapKoranState>
): Promise<void> {
  try {
    const db = await openDatabase();
    await Promise.all([
      writeMetaValue(db, 'rekapKoranActive', active),
      writeMetaValue(db, 'rekapKoranYearMap', yearMap),
    ]);
    db.close();
  } catch {
    // Ignore IndexedDB error if unavailable
  }
}

registerRekapIndexedDbSync((active, yearMap) => {
  void persistRekapKoranToDB(active, yearMap);
});

// File System Access API (Laptop Internal Storage Sync)
export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false;
  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }
  return (
    !inIframe &&
    'showSaveFilePicker' in window &&
    'showOpenFilePicker' in window
  );
}

export function buildDatabaseSnapshot(data: {
  transactions: Transaction[];
  categories: CategoryConfig;
  schools: SchoolItem[];
  mediaList: MediaItem[];
  suratList?: SuratItem[];
  rapatList?: RapatItem[];
  daftar1List?: Daftar1Item[];
  daftar1SiswaList?: Daftar1SiswaItem[];
  daftar1GuruList?: Daftar1GuruItem[];
  profilSekolahList?: ProfilSekolahItem[];
  profilGuruList?: ProfilGuruItem[];
  profilTendikList?: ProfilTendikItem[];
  agendaList?: AgendaItem[];
  activityLogs?: ActivityLogItem[];
  dashboardNotes?: DashboardNoteItem[];
  rekapStates?: RekapKoranState[];
  activeRekapYear?: number;
  customTitle?: string;
  clockFormat?: '24h' | '12h';
  theme: ThemeMode;
}): FinanceDatabaseSnapshot {
  return {
    app: 'Catatan Keuangan Koran Dinas Pendidikan Kecamatan Selaawi',
    version: 2,
    exportedAt: new Date().toISOString(),
    transactions: data.transactions,
    categories: data.categories,
    schools: data.schools,
    mediaList: data.mediaList,
    suratList: data.suratList ?? [],
    rapatList: data.rapatList ?? [],
    daftar1List: data.daftar1List ?? [],
    daftar1SiswaList: data.daftar1SiswaList ?? [],
    daftar1GuruList: data.daftar1GuruList ?? [],
    profilSekolahList: data.profilSekolahList ?? [],
    profilGuruList: data.profilGuruList ?? [],
    profilTendikList: data.profilTendikList ?? [],
    agendaList: data.agendaList ?? [],
    activityLogs: data.activityLogs ?? [],
    dashboardNotes: data.dashboardNotes ?? [],
    rekapStates: data.rekapStates ?? [],
    activeRekapYear: data.activeRekapYear,
    customTitle: data.customTitle,
    clockFormat: data.clockFormat,
    theme: data.theme,
  };
}

async function writeSnapshotToHandle(
  handle: LocalFileHandleLike,
  snapshot: FinanceDatabaseSnapshot
): Promise<LocalFileSyncStatus> {
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(snapshot, null, 2));
  await writable.close();

  const status: LocalFileSyncStatus = {
    fileName: handle.name,
    syncedAt: new Date().toISOString(),
  };

  const db = await openDatabase();
  await writeMetaValue(db, 'localFileHandle', handle);
  await writeMetaValue(db, 'lastLocalFileSync', status);
  db.close();

  return status;
}

export async function bindNewLocalDatabaseFile(
  snapshot: FinanceDatabaseSnapshot
): Promise<LocalFileSyncStatus> {
  const picker = (
    window as unknown as {
      showSaveFilePicker?: (opts: unknown) => Promise<LocalFileHandleLike>;
    }
  ).showSaveFilePicker;

  if (!picker) {
    throw new Error(
      'Penyimpanan file langsung hanya didukung pada mode aplikasi terpasang / browser desktop.'
    );
  }

  const handle = await picker({
    suggestedName: 'database-catatan-keuangan-selaawi.json',
    types: [
      {
        description: 'Database Catatan Keuangan (JSON)',
        accept: { 'application/json': ['.json'] },
      },
    ],
  });

  return writeSnapshotToHandle(handle, snapshot);
}

export async function openAndBindExistingLocalDatabaseFile(): Promise<{
  status: LocalFileSyncStatus;
  data: Omit<FinanceDatabaseSnapshot, 'app' | 'version' | 'exportedAt'>;
}> {
  const picker = (
    window as unknown as {
      showOpenFilePicker?: (opts: unknown) => Promise<LocalFileHandleLike[]>;
    }
  ).showOpenFilePicker;

  if (!picker) {
    throw new Error(
      'Pemilihan file database langsung hanya didukung pada mode aplikasi terpasang / browser desktop.'
    );
  }

  const [handle] = await picker({
    multiple: false,
    types: [
      {
        description: 'Database Catatan Keuangan (JSON)',
        accept: { 'application/json': ['.json'] },
      },
    ],
  });
  if (!handle) {
    throw new Error('Tidak ada file database yang dipilih.');
  }

  if (handle.requestPermission) {
    const perm = await handle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') {
      throw new Error('Izin baca-tulis file database tidak diberikan.');
    }
  }

  const file = await handle.getFile();
  const rawText = await file.text();
  const data = parseAndValidateDatabaseSnapshot(rawText);

  const status: LocalFileSyncStatus = {
    fileName: handle.name,
    syncedAt: new Date().toISOString(),
  };

  const db = await openDatabase();
  await writeMetaValue(db, 'localFileHandle', handle);
  await writeMetaValue(db, 'lastLocalFileSync', status);
  db.close();

  return { status, data };
}

export async function syncSnapshotToBoundFile(
  snapshot: FinanceDatabaseSnapshot,
  requestPermissionIfNeeded = false
): Promise<LocalFileSyncStatus | null> {
  try {
    const db = await openDatabase();
    const handle = await readMetaValue<LocalFileHandleLike>(db, 'localFileHandle');
    db.close();
    if (!handle) return null;

    if (handle.queryPermission) {
      let perm = await handle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && requestPermissionIfNeeded && handle.requestPermission) {
        perm = await handle.requestPermission({ mode: 'readwrite' });
      }
      if (perm !== 'granted') return null;
    }

    return await writeSnapshotToHandle(handle, snapshot);
  } catch {
    return null;
  }
}

export async function unbindLocalDatabaseFile(): Promise<void> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_META, 'readwrite');
    const store = tx.objectStore(STORE_META);
    store.delete('localFileHandle');
    store.delete('lastLocalFileSync');
    await txDone(tx);
    db.close();
  } catch {
    // Ignore errors cleanly
  }
}

export function exportDatabaseToJsonFile(snapshot: FinanceDatabaseSnapshot): void {
  const datePart = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `database-catatan-keuangan-selaawi-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseAndValidateDatabaseSnapshot(
  rawText: string
): Omit<FinanceDatabaseSnapshot, 'app' | 'version' | 'exportedAt'> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File database tidak valid atau bukan format JSON yang benar.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struktur file database tidak dikenali.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.transactions)) {
    throw new Error('File database tidak memiliki data transaksi yang valid.');
  }

  const transactions: Transaction[] = obj.transactions
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
    )
    .filter(
      (candidate) =>
        typeof candidate.id === 'string' &&
        typeof candidate.tanggal === 'string' &&
        (candidate.jenis === 'masuk' || candidate.jenis === 'keluar') &&
        typeof candidate.kategori === 'string' &&
        typeof candidate.keterangan === 'string' &&
        typeof candidate.nominal === 'number' &&
        Number.isFinite(candidate.nominal)
    )
    .map((candidate) => ({
      id: candidate.id as string,
      tanggal: candidate.tanggal as string,
      jenis: candidate.jenis as 'masuk' | 'keluar',
      kategori: candidate.kategori as string,
      sekolah:
        typeof candidate.sekolah === 'string' && candidate.sekolah.trim().length > 0
          ? canonicalizeSchoolName(candidate.sekolah)
          : undefined,
      media:
        typeof candidate.media === 'string' && candidate.media.trim().length > 0
          ? candidate.media.trim()
          : undefined,
      keterangan: candidate.keterangan as string,
      nominal: candidate.nominal as number,
    }));

  const rawCat =
    obj.categories && typeof obj.categories === 'object'
      ? (obj.categories as Record<string, unknown>)
      : {};

  const sanitizeCat = (arr: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(arr)) return [...fallback];
    const valid = arr
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
    return valid.length > 0 ? valid : [...fallback];
  };

  const categories: CategoryConfig = {
    masuk: sanitizeCat(rawCat.masuk, DEFAULT_CATEGORIES.masuk),
    keluar: sanitizeCat(rawCat.keluar, DEFAULT_CATEGORIES.keluar),
  };

  const schools: SchoolItem[] = Array.isArray(obj.schools)
    ? sortSchoolItems(
        obj.schools
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item && typeof item === 'object')
          )
          .filter(
            (item) =>
              typeof item.nama === 'string' &&
              item.nama.trim().length > 0 &&
              typeof item.nominal === 'number' &&
              Number.isFinite(item.nominal) &&
              item.nominal >= 0
          )
          .map((item) => ({
            nama: canonicalizeSchoolName(item.nama as string),
            nominal: item.nominal as number,
          }))
      )
    : [];

  const mediaList: MediaItem[] = Array.isArray(obj.mediaList)
    ? obj.mediaList
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item && typeof item === 'object')
        )
        .filter(
          (item) =>
            typeof item.nama === 'string' &&
            item.nama.trim().length > 0 &&
            typeof item.nominal === 'number' &&
            Number.isFinite(item.nominal) &&
            item.nominal > 0
        )
        .map((item) => ({
          nama: (item.nama as string).trim(),
          nominal: item.nominal as number,
        }))
    : [];

  const suratList: SuratItem[] = Array.isArray(obj.suratList)
    ? obj.suratList
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item && typeof item === 'object')
        )
        .filter(
          (item) =>
            typeof item.id === 'string' &&
            typeof item.nomorSurat === 'string' &&
            typeof item.tanggal === 'string' &&
            (item.jenis === 'keluar' || item.jenis === 'masuk') &&
            typeof item.tujuanPengirim === 'string' &&
            typeof item.perihal === 'string'
        )
        .map((item) => ({
          id: item.id as string,
          nomorSurat: item.nomorSurat as string,
          tanggal: item.tanggal as string,
          jenis: item.jenis as 'keluar' | 'masuk',
          tujuanPengirim: item.tujuanPengirim as string,
          perihal: item.perihal as string,
          lampiran: typeof item.lampiran === 'string' ? item.lampiran : '',
          isiRingkas: typeof item.isiRingkas === 'string' ? item.isiRingkas : '',
          ...(typeof item.schoolName === 'string' && item.schoolName.trim()
            ? { schoolName: item.schoolName.trim() }
            : {}),
        }))
    : [];

  const rapatList: RapatItem[] = Array.isArray(obj.rapatList)
    ? obj.rapatList
        .map((item) => normalizeRapatItem(item))
        .filter((item): item is RapatItem => item !== null)
    : [];

  const daftar1List: Daftar1Item[] = Array.isArray(obj.daftar1List)
    ? sortDaftar1ItemsBySchool(
        obj.daftar1List
          .map((item) => normalizeDaftar1Item(item))
          .filter((item): item is Daftar1Item => item !== null)
      )
    : [];

  const daftar1SiswaList: Daftar1SiswaItem[] = Array.isArray(obj.daftar1SiswaList)
    ? sortDaftar1ItemsBySchool(
        obj.daftar1SiswaList
          .map((item) => normalizeDaftar1SiswaItem(item))
          .filter((item): item is Daftar1SiswaItem => item !== null)
      )
    : [];

  const daftar1GuruList: Daftar1GuruItem[] = Array.isArray(obj.daftar1GuruList)
    ? sortDaftar1ItemsBySchool(
        obj.daftar1GuruList
          .map((item) => normalizeDaftar1GuruItem(item))
          .filter((item): item is Daftar1GuruItem => item !== null)
      )
    : [];

  const profilSekolahList: ProfilSekolahItem[] = Array.isArray(obj.profilSekolahList)
    ? sortByCanonicalSchool(
        obj.profilSekolahList
          .map((item) => normalizeProfilSekolahItem(item))
          .filter((item): item is ProfilSekolahItem => item !== null),
        (item) => item.namaSekolah
      )
    : [];

  const profilGuruList: ProfilGuruItem[] = Array.isArray(obj.profilGuruList)
    ? obj.profilGuruList
        .map((item) => normalizeProfilGuruItem(item))
        .filter((item): item is ProfilGuruItem => item !== null)
    : [];

  const profilTendikList: ProfilTendikItem[] = Array.isArray(obj.profilTendikList)
    ? obj.profilTendikList
        .map((item) => normalizeProfilTendikItem(item))
        .filter((item): item is ProfilTendikItem => item !== null)
    : [];

  const agendaList: AgendaItem[] = Array.isArray(obj.agendaList)
    ? obj.agendaList
        .map((item) => normalizeAgendaItem(item))
        .filter((item): item is AgendaItem => item !== null)
    : [];

  const activityLogs: ActivityLogItem[] = Array.isArray(obj.activityLogs)
    ? obj.activityLogs
        .map((item) => normalizeActivityLogItem(item))
        .filter((item): item is ActivityLogItem => item !== null)
    : [];

  const dashboardNotes: DashboardNoteItem[] = Array.isArray(obj.dashboardNotes)
    ? obj.dashboardNotes
        .map((item) => normalizeDashboardNoteItem(item))
        .filter((item): item is DashboardNoteItem => item !== null)
    : [];

  const rekapStates: RekapKoranState[] = Array.isArray(obj.rekapStates)
    ? obj.rekapStates
        .filter((st): st is Partial<RekapKoranState> => Boolean(st && typeof st === 'object'))
        .map((st) =>
          normalizeRekapKoranState(
            st,
            typeof st.tahun === 'number' && Number.isFinite(st.tahun) ? st.tahun : 2026
          )
        )
    : [];

  const activeRekapYear =
    typeof obj.activeRekapYear === 'number' &&
    Number.isFinite(obj.activeRekapYear) &&
    obj.activeRekapYear >= 2020 &&
    obj.activeRekapYear <= 2100
      ? Math.round(obj.activeRekapYear)
      : undefined;

  const customTitle =
    typeof obj.customTitle === 'string' && obj.customTitle.trim().length > 0
      ? obj.customTitle.trim()
      : undefined;

  const clockFormat: '24h' | '12h' | undefined =
    obj.clockFormat === '12h' ? '12h' : obj.clockFormat === '24h' ? '24h' : undefined;

  const theme: ThemeMode = obj.theme === 'dark' ? 'dark' : 'light';

  return {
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
    rekapStates,
    activeRekapYear,
    customTitle,
    clockFormat,
    theme,
  };
}
