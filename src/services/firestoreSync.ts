import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  WORKSPACE_ID,
  auth,
  db,
  handleFirestoreError,
  isQuotaExceededError,
} from '../firebase';
import {
  DEFAULT_CATEGORIES,
  type ActivityLogItem,
  type ActivityModule,
  type AgendaCategory,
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
  type SchoolItem,
  type SuratItem,
  type ThemeMode,
  type Transaction,
} from '../types/finance';
import {
  createEmptyMonthlyAmounts,
  doesTextMatchSchoolName,
  type RekapKoranState,
  type RekapPembayaranKoranRow,
  type RekapPemasukanItem,
  type RekapPenerimaanSdRow,
  type RekapPengeluaranItem,
} from '../utils/rekapKoranStorage';
import { normalizeSchoolKey } from '../utils/schoolMasterSync';

export type WorkspaceAccessRole = 'admin' | 'operator' | 'unauthorized';

export interface WorkspaceMemberRecord {
  id: string;
  email: string;
  role: 'admin' | 'operator';
  assignedSchool?: string;
  addedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function matchesScopedSchool(
  candidate: unknown,
  assignedSchool?: string | null
): boolean {
  const scopedKey = normalizeSchoolKey(assignedSchool ?? '');
  if (!scopedKey) return true;
  const candKey = normalizeSchoolKey(String(candidate ?? ''));
  return candKey.length > 0 && candKey === scopedKey;
}

export interface WorkspaceSnapshotData {
  transactions: Transaction[];
  suratList: SuratItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  agendaList: AgendaItem[];
  dashboardNotes: DashboardNoteItem[];
  activityLogs: ActivityLogItem[];
  schools: SchoolItem[];
  mediaList: MediaItem[];
  rekapStates: RekapKoranState[];
  categories?: CategoryConfig;
  branding?: {
    customTitle?: string;
    clockFormat?: '24h' | '12h';
    theme?: ThemeMode;
  };
  activeRekapYear?: number;
  cloudDocCount: number;
}

export interface LocalSyncBundle {
  transactions: Transaction[];
  suratList: SuratItem[];
  daftar1List: Daftar1Item[];
  daftar1SiswaList: Daftar1SiswaItem[];
  daftar1GuruList: Daftar1GuruItem[];
  profilSekolahList: ProfilSekolahItem[];
  profilGuruList: ProfilGuruItem[];
  profilTendikList: ProfilTendikItem[];
  agendaList: AgendaItem[];
  dashboardNotes: DashboardNoteItem[];
  activityLogs: ActivityLogItem[];
  schools: SchoolItem[];
  mediaList: MediaItem[];
  rekapStates: RekapKoranState[];
  categories: CategoryConfig;
  customTitle: string;
  clockFormat: '24h' | '12h';
  theme: ThemeMode;
  activeRekapYear: number;
}

export type RemoteSigStore = Record<
  string,
  Map<string, { sig: string; optionalKeys?: string[] }>
>;

export function createEmptyRemoteSigStore(): RemoteSigStore {
  return {
    transactions: new Map(),
    surat: new Map(),
    daftar1Records: new Map(),
    kepegawaian: new Map(),
    agenda: new Map(),
    notes: new Map(),
    activityLogs: new Map(),
    rekapKoranEntries: new Map(),
    schools: new Map(),
    media: new Map(),
    settings: new Map(),
  };
}

export function emailToMemberId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function shortHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function toFirestoreId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) {
    return `${fallbackPrefix}_${shortHash(raw || fallbackPrefix)}`;
  }
  if (cleaned.length <= 120) return cleaned;
  return `${cleaned.slice(0, 108)}_${shortHash(raw)}`;
}

function stableMasterId(prefix: 'sch' | 'med', nama: string): string {
  const norm = normalizeSchoolKey(nama) || nama.trim().toLowerCase();
  const slug = norm.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);
  return `${prefix}_${slug || 'item'}_${shortHash(norm)}`;
}

function clampStr(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLen);
}

function clampRequiredStr(value: unknown, maxLen: number, fallback = '-'): string {
  const str = clampStr(value, maxLen);
  return str.length > 0 ? str : fallback.slice(0, maxLen);
}

function ensureIsoDate(value: unknown, fallback?: string): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  if (fallback && /^\d{4}-\d{2}-\d{2}$/.test(fallback)) return fallback;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function clampNumber(value: unknown, min = 0, max = 100000000000): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== undefined)
      .map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function stableStringify(val: unknown): string {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map((v) => stableStringify(v)).join(',')}]`;
  const entries = Object.entries(val as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

function workspaceRef() {
  return doc(db, 'workspaces', WORKSPACE_ID);
}

function workspaceSubcollection(name: string) {
  return collection(db, 'workspaces', WORKSPACE_ID, name);
}

function workspaceSubdoc(subcollectionName: string, docId: string) {
  return doc(db, 'workspaces', WORKSPACE_ID, subcollectionName, docId);
}

function isBootstrappedAdminUser(user: User): boolean {
  return (
    Boolean(user.emailVerified) &&
    (user.email ?? '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );
}

export async function bootstrapUserAndWorkspace(
  user: User
): Promise<{
  role: WorkspaceAccessRole;
  workspaceExists: boolean;
  assignedSchool: string | null;
}> {
  const uid = user.uid;
  const email = (user.email ?? '').trim().toLowerCase();
  const displayName = clampRequiredStr(user.displayName || email.split('@')[0] || 'Pengguna', 160);
  const isBootAdmin = isBootstrappedAdminUser(user);
  const bootCacheKey = `selaawi_fb_boot_v1_${uid}`;

  if (isBootAdmin && typeof window !== 'undefined') {
    try {
      if (window.localStorage.getItem(bootCacheKey) === '1') {
        return { role: 'admin', workspaceExists: true, assignedSchool: null };
      }
    } catch {
      // Ignore localStorage read errors
    }
  }

  // 1. Check /admins/{uid} if not bootstrapped admin
  let isAdminUser = isBootAdmin;
  if (!isAdminUser && user.emailVerified) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', uid));
      isAdminUser = adminSnap.exists();
    } catch (err) {
      if (isQuotaExceededError(err)) {
        handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
      }
      isAdminUser = false;
    }
  }

  // 2. Ensure /users/{uid} and /users/{uid}/private/profile
  try {
    const userDocRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userDocRef);
    if (!userSnap.exists()) {
      await setDoc(userDocRef, {
        uid,
        displayName,
        role: isAdminUser ? 'admin' : 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const privRef = doc(db, 'users', uid, 'private', 'profile');
    const privSnap = await getDoc(privRef);
    if (!privSnap.exists()) {
      await setDoc(privRef, {
        uid,
        nama: displayName,
        email: email || `${uid}@google.user`,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/profile`);
  }

  // 3. Ensure /admins/{uid} marker for bootstrapped admin
  if (isBootAdmin) {
    try {
      const adminRef = doc(db, 'admins', uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          email: BOOTSTRAPPED_ADMIN_EMAIL,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
    }
  }

  // 4. Determine workspace membership & ensure root workspace doc if admin
  if (isAdminUser) {
    try {
      const wsSnap = await getDoc(workspaceRef());
      if (!wsSnap.exists()) {
        await setDoc(workspaceRef(), {
          name: 'Dinas Pendidikan Kecamatan Selaawi',
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (isBootAdmin && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(bootCacheKey, '1');
        } catch {
          // Ignore localStorage write errors
        }
      }
      return { role: 'admin', workspaceExists: true, assignedSchool: null };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `workspaces/${WORKSPACE_ID}`);
    }
  }

  if (!user.emailVerified || !email) {
    return { role: 'unauthorized', workspaceExists: false, assignedSchool: null };
  }

  const memberId = emailToMemberId(email);
  try {
    const memberSnap = await getDoc(workspaceSubdoc('members', memberId));
    if (!memberSnap.exists()) {
      return { role: 'unauthorized', workspaceExists: false, assignedSchool: null };
    }
    const wsSnap = await getDoc(workspaceRef());
    if (!wsSnap.exists()) {
      return { role: 'unauthorized', workspaceExists: false, assignedSchool: null };
    }
    const memberData = memberSnap.data();
    const memberRole = memberData?.role === 'admin' ? 'admin' : 'operator';
    const rawSchool =
      memberRole === 'operator' && typeof memberData?.assignedSchool === 'string'
        ? memberData.assignedSchool.trim()
        : '';
    return {
      role: memberRole,
      workspaceExists: true,
      assignedSchool: rawSchool || null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    if (msg.includes('permission-denied') || msg.includes('insufficient permissions')) {
      return { role: 'unauthorized', workspaceExists: false, assignedSchool: null };
    }
    handleFirestoreError(err, OperationType.GET, `workspaces/${WORKSPACE_ID}/members/${memberId}`);
  }
}

export async function listWorkspaceMembers(): Promise<WorkspaceMemberRecord[]> {
  try {
    const snap = await getDocs(query(workspaceSubcollection('members'), limit(200)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        const role = (data.role === 'admin' ? 'admin' : 'operator') as 'admin' | 'operator';
        return {
          id: d.id,
          email: String(data.email ?? ''),
          role,
          assignedSchool:
            role === 'operator' && typeof data.assignedSchool === 'string'
              ? data.assignedSchool.trim()
              : '',
          addedBy: String(data.addedBy ?? ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `workspaces/${WORKSPACE_ID}/members`);
  }
}

export async function addWorkspaceMember(
  rawEmail: string,
  role: 'admin' | 'operator' = 'operator',
  assignedSchool = ''
): Promise<WorkspaceMemberRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum login.');
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error('Format alamat email Gmail tidak valid.');
  }
  const cleanedSchool = role === 'operator' ? clampStr(assignedSchool, 200) : '';
  const memberId = emailToMemberId(email);
  const path = `workspaces/${WORKSPACE_ID}/members/${memberId}`;
  try {
    const ref = workspaceSubdoc('members', memberId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await setDoc(
        ref,
        {
          email,
          role,
          assignedSchool: cleanedSchool,
          addedBy: existing.data()?.addedBy ?? uid,
          createdAt: existing.data()?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    } else {
      await setDoc(ref, {
        email,
        role,
        assignedSchool: cleanedSchool,
        addedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: memberId,
      email,
      role,
      assignedSchool: cleanedSchool,
      addedBy: uid,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeWorkspaceMember(memberId: string): Promise<void> {
  const path = `workspaces/${WORKSPACE_ID}/members/${memberId}`;
  try {
    await deleteDoc(workspaceSubdoc('members', memberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Serializers & Sanitizers aligned with firestore.rules ---

interface SerializedEntry {
  docId: string;
  sig: string;
  mutable: Record<string, unknown>;
  createOnly?: Record<string, unknown>;
  optionalKeys?: string[];
}

function serializeTransaction(tx: Transaction): SerializedEntry {
  const docId = toFirestoreId(tx.id, 'tx');
  const monthKeys = Array.isArray(tx.selectedMonthKeys)
    ? tx.selectedMonthKeys
        .filter((k) => typeof k === 'string' && k.trim().length > 0)
        .slice(0, 24)
        .map((k) => k.trim().slice(0, 16))
    : [];

  const mutable: Record<string, unknown> = {
    tanggal: ensureIsoDate(tx.tanggal),
    jenis: tx.jenis === 'keluar' ? 'keluar' : 'masuk',
    kategori: clampRequiredStr(tx.kategori, 200, 'Lainnya'),
    sekolah: clampStr(tx.sekolah ?? '', 200),
    media: clampStr(tx.media ?? '', 200),
    keterangan: clampStr(tx.keterangan ?? '', 500),
    nominal: clampNumber(tx.nominal, 0, 100000000000),
    selectedMonthKeys: monthKeys,
  };

  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
  };
}

function serializeSurat(s: SuratItem): SerializedEntry {
  const docId = toFirestoreId(s.id, 'surat');
  const schoolName = clampStr(s.schoolName ?? '', 200);
  const mutable: Record<string, unknown> = {
    nomorSurat: clampRequiredStr(s.nomorSurat, 160, '-'),
    tanggal: ensureIsoDate(s.tanggal),
    jenis: s.jenis === 'masuk' ? 'masuk' : 'keluar',
    tujuanPengirim: clampStr(s.tujuanPengirim ?? '', 240),
    perihal: clampRequiredStr(s.perihal, 400, '-'),
    lampiran: clampStr(s.lampiran ?? '', 240),
    isiRingkas: clampStr(s.isiRingkas ?? '', 2000),
  };
  const optionalKeys: string[] = [];
  if (schoolName) {
    mutable.schoolName = schoolName;
    optionalKeys.push('schoolName');
  }

  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
    optionalKeys,
  };
}

function serializeDaftar1(
  category: 'siswa' | 'guru' | 'tendik',
  item: Daftar1SiswaItem | Daftar1GuruItem | Daftar1Item
): SerializedEntry {
  const prefix = category === 'siswa' ? 'd1s' : category === 'guru' ? 'd1g' : 'd1t';
  const rawId = item.id || `${Date.now()}`;
  const docId = rawId.startsWith(`${prefix}_`)
    ? toFirestoreId(rawId, prefix)
    : toFirestoreId(`${prefix}_${rawId}`, prefix);
  const payload = stripUndefinedDeep({ ...item, id: rawId });
  const tanggalInput =
    typeof item.tanggalInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.tanggalInput.trim())
      ? item.tanggalInput.trim()
      : undefined;

  const mutable: Record<string, unknown> = {
    category,
    namaSekolah: clampRequiredStr(item.namaSekolah, 200, 'Sekolah'),
    bulan: clampRequiredStr(item.bulan, 32, 'Januari'),
    tahun: clampRequiredStr(item.tahun, 8, String(new Date().getFullYear())),
    payload,
  };
  const optionalKeys: string[] = [];
  if (tanggalInput) {
    mutable.tanggalInput = tanggalInput;
    optionalKeys.push('tanggalInput');
  }

  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
    optionalKeys,
  };
}

function serializeKepegawaian(
  recordKind: 'sekolah' | 'guru' | 'tendik',
  item: ProfilSekolahItem | ProfilGuruItem | ProfilTendikItem
): SerializedEntry {
  const prefix =
    recordKind === 'sekolah' ? 'kpg_sek' : recordKind === 'guru' ? 'kpg_gur' : 'kpg_tnd';
  const rawId = item.id || `${Date.now()}`;
  const docId = rawId.startsWith(`${prefix}_`)
    ? toFirestoreId(rawId, prefix)
    : toFirestoreId(`${prefix}_${rawId}`, prefix);
  const titleSource = 'namaSekolah' in item ? item.namaSekolah : item.nama;
  const payload = stripUndefinedDeep({ ...item, id: rawId });

  const mutable: Record<string, unknown> = {
    recordKind,
    title: clampRequiredStr(titleSource, 200, 'Data'),
    payload,
  };

  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
  };
}

const VALID_AGENDA_CATS = new Set<AgendaCategory>([
  'Administrasi',
  'Keuangan',
  'Rapat',
  'Lainnya',
]);

function serializeAgenda(item: AgendaItem): SerializedEntry {
  const docId = toFirestoreId(item.id, 'ag');
  const kategori: AgendaCategory = VALID_AGENDA_CATS.has(item.kategori)
    ? item.kategori
    : 'Administrasi';
  const schoolName = clampStr(item.schoolName ?? '', 200);
  const mutable: Record<string, unknown> = {
    tanggal: ensureIsoDate(item.tanggal),
    waktu: clampStr(item.waktu ?? '', 20),
    judul: clampRequiredStr(item.judul, 300, 'Agenda'),
    kategori,
    catatan: clampStr(item.catatan ?? '', 1000),
    selesai: Boolean(item.selesai),
    clientCreatedAt: clampStr(item.createdAt ?? '', 64),
  };
  const optionalKeys: string[] = [];
  if (schoolName) {
    mutable.schoolName = schoolName;
    optionalKeys.push('schoolName');
  }
  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
    optionalKeys,
  };
}

function serializeNote(item: DashboardNoteItem): SerializedEntry {
  const docId = toFirestoreId(item.id, 'note');
  const schoolName = clampStr(item.schoolName ?? '', 200);
  const mutable: Record<string, unknown> = {
    judul: clampStr(item.judul ?? '', 200),
    isi: clampRequiredStr(item.isi, 4000, '-'),
    pinned: Boolean(item.pinned),
    clientCreatedAt: clampStr(item.createdAt ?? '', 64),
    clientUpdatedAt: clampStr(item.updatedAt ?? '', 64),
  };
  const optionalKeys: string[] = [];
  if (schoolName) {
    mutable.schoolName = schoolName;
    optionalKeys.push('schoolName');
  }
  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
    optionalKeys,
  };
}

const VALID_ACTIVITY_MODS = new Set<ActivityModule>([
  'keuangan',
  'surat',
  'daftar-1',
  'kepegawaian',
  'agenda',
  'pengaturan',
]);

function serializeActivityLog(item: ActivityLogItem): SerializedEntry {
  const docId = toFirestoreId(item.id, 'log');
  const module: ActivityModule = VALID_ACTIVITY_MODS.has(item.module)
    ? item.module
    : 'keuangan';
  const inputDate =
    typeof item.inputDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.inputDate.trim())
      ? item.inputDate.trim()
      : undefined;
  const schoolName = clampStr(item.schoolName ?? '', 200);

  const mutable: Record<string, unknown> = {
    timestamp: clampRequiredStr(item.timestamp, 64, new Date().toISOString()),
    module,
    dataType: clampStr(item.dataType ?? '', 120),
    action: clampRequiredStr(item.action, 200, 'Aktivitas'),
    detail: clampStr(item.detail ?? '', 600),
  };
  const optionalKeys: string[] = [];
  if (inputDate) {
    mutable.inputDate = inputDate;
    optionalKeys.push('inputDate');
  }
  if (schoolName) {
    mutable.schoolName = schoolName;
    optionalKeys.push('schoolName');
  }
  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
    optionalKeys,
  };
}

function serializeRekapEntry(
  tahun: number,
  entryKind: 'in' | 'out' | 'sd' | 'koran',
  row: RekapPemasukanItem | RekapPengeluaranItem | RekapPenerimaanSdRow | RekapPembayaranKoranRow
): SerializedEntry {
  const safeYear = Math.max(2020, Math.min(2100, Math.round(tahun)));
  const docId = toFirestoreId(`rk_${safeYear}_${entryKind}_${row.id}`, `rk_${safeYear}`);
  const payload = stripUndefinedDeep(row);
  const mutable: Record<string, unknown> = {
    tahun: safeYear,
    entryKind,
    payload,
  };
  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
  };
}

function serializeSchool(item: SchoolItem): SerializedEntry {
  const docId = stableMasterId('sch', item.nama);
  const mutable: Record<string, unknown> = {
    nama: clampRequiredStr(item.nama, 200, 'Sekolah'),
    nominal: clampNumber(item.nominal, 0, 100000000000),
  };
  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
  };
}

function serializeMedia(item: MediaItem): SerializedEntry {
  const docId = stableMasterId('med', item.nama);
  const mutable: Record<string, unknown> = {
    nama: clampRequiredStr(item.nama, 200, 'Media'),
    nominal: clampNumber(item.nominal, 0, 100000000000),
  };
  return {
    docId,
    sig: stableStringify(mutable),
    mutable,
    createOnly: { id: docId },
  };
}

// --- Batch Diff Engine (Only writes changed/added/deleted docs) ---

async function commitDiffBatch(
  subcollectionName: string,
  entries: SerializedEntry[],
  sigStore: RemoteSigStore,
  allowDeletes: boolean
): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) return 0;

  const remoteMap = sigStore[subcollectionName];
  const desiredMap = new Map<string, SerializedEntry>();
  for (const entry of entries) {
    desiredMap.set(entry.docId, entry);
  }

  type OpItem =
    | { type: 'set'; docId: string; data: Record<string, unknown>; sig: string; optionalKeys?: string[] }
    | { type: 'update'; docId: string; data: Record<string, unknown>; sig: string; optionalKeys?: string[] }
    | { type: 'delete'; docId: string };

  const ops: OpItem[] = [];

  for (const [docId, entry] of desiredMap.entries()) {
    const existing = remoteMap.get(docId);
    if (!existing) {
      ops.push({
        type: 'set',
        docId,
        data: {
          ...(entry.createOnly ?? {}),
          ...entry.mutable,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        sig: entry.sig,
        optionalKeys: entry.optionalKeys,
      });
    } else if (existing.sig !== entry.sig) {
      const updatePayload: Record<string, unknown> = {
        ...entry.mutable,
        updatedAt: serverTimestamp(),
      };
      // If remote doc had an optional date key that is no longer present, deleteField() removes it
      for (const prevOpt of existing.optionalKeys ?? []) {
        if (!(prevOpt in entry.mutable)) {
          updatePayload[prevOpt] = deleteField();
        }
      }
      ops.push({
        type: 'update',
        docId,
        data: updatePayload,
        sig: entry.sig,
        optionalKeys: entry.optionalKeys,
      });
    }
  }

  if (allowDeletes) {
    for (const oldId of remoteMap.keys()) {
      if (!desiredMap.has(oldId)) {
        ops.push({ type: 'delete', docId: oldId });
      }
    }
  }

  if (ops.length === 0) return 0;

  // Chunk into batches of <= 380 ops (Firestore limit is 500)
  const CHUNK_SIZE = 380;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = workspaceSubdoc(subcollectionName, op.docId);
      if (op.type === 'set') {
        batch.set(ref, op.data);
      } else if (op.type === 'update') {
        batch.update(ref, op.data);
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
      for (const op of chunk) {
        if (op.type === 'delete') {
          remoteMap.delete(op.docId);
        } else {
          remoteMap.set(op.docId, { sig: op.sig, optionalKeys: op.optionalKeys });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `workspaces/${WORKSPACE_ID}/${subcollectionName}`);
    }
  }

  return ops.length;
}

export async function syncTransactionsDiff(
  items: Transaction[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const scoped = assignedSchool
    ? items.filter((item) => matchesScopedSchool(item.sekolah, assignedSchool))
    : items;
  return commitDiffBatch('transactions', scoped.map(serializeTransaction), sigStore, allowDeletes);
}

export async function syncSuratDiff(
  items: SuratItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const scoped = assignedSchool
    ? items
        .filter((item) => matchesScopedSchool(item.schoolName, assignedSchool))
        .map((item) => ({ ...item, schoolName: item.schoolName || assignedSchool }))
    : items;
  return commitDiffBatch('surat', scoped.map(serializeSurat), sigStore, allowDeletes);
}

export async function syncDaftar1AllDiff(
  siswa: Daftar1SiswaItem[],
  guru: Daftar1GuruItem[],
  tendik: Daftar1Item[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const fSiswa = assignedSchool
    ? siswa.filter((i) => matchesScopedSchool(i.namaSekolah, assignedSchool))
    : siswa;
  const fGuru = assignedSchool
    ? guru.filter((i) => matchesScopedSchool(i.namaSekolah, assignedSchool))
    : guru;
  const fTendik = assignedSchool
    ? tendik.filter((i) => matchesScopedSchool(i.namaSekolah, assignedSchool))
    : tendik;
  const entries = [
    ...fSiswa.map((i) => serializeDaftar1('siswa', i)),
    ...fGuru.map((i) => serializeDaftar1('guru', i)),
    ...fTendik.map((i) => serializeDaftar1('tendik', i)),
  ];
  return commitDiffBatch('daftar1Records', entries, sigStore, allowDeletes);
}

export async function syncKepegawaianAllDiff(
  sekolah: ProfilSekolahItem[],
  guru: ProfilGuruItem[],
  tendik: ProfilTendikItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const fSekolah = assignedSchool
    ? sekolah.filter((i) => matchesScopedSchool(i.namaSekolah, assignedSchool))
    : sekolah;
  const fGuru = assignedSchool
    ? guru.filter((i) => matchesScopedSchool(i.asalSekolah, assignedSchool))
    : guru;
  const fTendik = assignedSchool
    ? tendik.filter((i) => matchesScopedSchool(i.asalSekolah, assignedSchool))
    : tendik;
  const entries = [
    ...fSekolah.map((i) => serializeKepegawaian('sekolah', i)),
    ...fGuru.map((i) => serializeKepegawaian('guru', i)),
    ...fTendik.map((i) => serializeKepegawaian('tendik', i)),
  ];
  return commitDiffBatch('kepegawaian', entries, sigStore, allowDeletes);
}

export async function syncAgendaDiff(
  items: AgendaItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const scoped = assignedSchool
    ? items
        .filter((item) => matchesScopedSchool(item.schoolName, assignedSchool))
        .map((item) => ({ ...item, schoolName: item.schoolName || assignedSchool }))
    : items;
  return commitDiffBatch('agenda', scoped.map(serializeAgenda), sigStore, allowDeletes);
}

export async function syncNotesDiff(
  items: DashboardNoteItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const scoped = assignedSchool
    ? items
        .filter((item) => matchesScopedSchool(item.schoolName, assignedSchool))
        .map((item) => ({ ...item, schoolName: item.schoolName || assignedSchool }))
    : items;
  return commitDiffBatch('notes', scoped.map(serializeNote), sigStore, allowDeletes);
}

export async function syncActivityLogsDiff(
  items: ActivityLogItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const scoped = assignedSchool
    ? items.filter((item) =>
        item.schoolName
          ? matchesScopedSchool(item.schoolName, assignedSchool)
          : doesTextMatchSchoolName(item.detail, item.action, assignedSchool)
      )
    : items;
  // Keep latest 400 activity logs synced to stay comfortably inside limit(500)
  const capped = scoped.slice(0, 400);
  return commitDiffBatch('activityLogs', capped.map(serializeActivityLog), sigStore, allowDeletes);
}

export async function syncSchoolsDiff(
  items: SchoolItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const scoped = assignedSchool
    ? items.filter((item) => matchesScopedSchool(item.nama, assignedSchool))
    : items;
  return commitDiffBatch('schools', scoped.map(serializeSchool), sigStore, allowDeletes);
}

export async function syncMediaDiff(
  items: MediaItem[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  if (normalizeSchoolKey(assignedSchool ?? '')) return 0;
  return commitDiffBatch('media', items.map(serializeMedia), sigStore, allowDeletes);
}

export async function syncRekapStatesDiff(
  rekapStates: RekapKoranState[],
  sigStore: RemoteSigStore,
  allowDeletes = true,
  assignedSchool?: string | null
): Promise<number> {
  const isScoped = Boolean(normalizeSchoolKey(assignedSchool ?? ''));
  const entries: SerializedEntry[] = [];
  for (const st of rekapStates) {
    for (const r of st.rincianPemasukan) {
      if (isScoped && !doesTextMatchSchoolName(r.category, r.keterangan, assignedSchool!)) continue;
      entries.push(serializeRekapEntry(st.tahun, 'in', r));
    }
    if (!isScoped) {
      for (const r of st.rincianPengeluaran) {
        entries.push(serializeRekapEntry(st.tahun, 'out', r));
      }
    }
    for (const r of st.penerimaanSd) {
      if (isScoped && !matchesScopedSchool(r.namaSekolah, assignedSchool)) continue;
      entries.push(serializeRekapEntry(st.tahun, 'sd', r));
    }
    if (!isScoped) {
      for (const r of st.pembayaranKoran) {
        entries.push(serializeRekapEntry(st.tahun, 'koran', r));
      }
    }
  }
  return commitDiffBatch('rekapKoranEntries', entries, sigStore, allowDeletes);
}

export async function syncSettingsDiff(
  params: {
    categories: CategoryConfig;
    customTitle: string;
    clockFormat: '24h' | '12h';
    theme: ThemeMode;
    activeRekapYear: number;
  },
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): Promise<number> {
  if (normalizeSchoolKey(assignedSchool ?? '')) return 0;
  const masuk = params.categories.masuk
    .filter((s) => typeof s === 'string' && s.trim().length > 0)
    .slice(0, 50)
    .map((s) => s.trim().slice(0, 120));
  const keluar = params.categories.keluar
    .filter((s) => typeof s === 'string' && s.trim().length > 0)
    .slice(0, 50)
    .map((s) => s.trim().slice(0, 120));

  const catMutable: Record<string, unknown> = {
    configType: 'categories',
    masuk,
    keluar,
  };
  const brandingMutable: Record<string, unknown> = {
    configType: 'branding',
    customTitle: clampRequiredStr(
      params.customTitle,
      200,
      'Sistem Management Dinas Pendidikan Kecamatan Selaawi'
    ),
    clockFormat: params.clockFormat === '12h' ? '12h' : '24h',
    theme: params.theme === 'light' ? 'light' : 'dark',
  };
  const rekapMetaMutable: Record<string, unknown> = {
    configType: 'rekap_meta',
    activeRekapYear: Math.max(2020, Math.min(2100, Math.round(params.activeRekapYear || 2026))),
  };

  const entries: SerializedEntry[] = [
    { docId: 'categories', sig: stableStringify(catMutable), mutable: catMutable },
    { docId: 'branding', sig: stableStringify(brandingMutable), mutable: brandingMutable },
    { docId: 'rekap_meta', sig: stableStringify(rekapMetaMutable), mutable: rekapMetaMutable },
  ];

  return commitDiffBatch('settings', entries, sigStore, false);
}

export async function uploadFullLocalBundleToCloud(
  bundle: LocalSyncBundle,
  sigStore: RemoteSigStore,
  allowDeletes = false,
  assignedSchool?: string | null
): Promise<number> {
  let totalOps = 0;
  totalOps += await syncTransactionsDiff(bundle.transactions, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncSuratDiff(bundle.suratList, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncDaftar1AllDiff(
    bundle.daftar1SiswaList,
    bundle.daftar1GuruList,
    bundle.daftar1List,
    sigStore,
    allowDeletes,
    assignedSchool
  );
  totalOps += await syncKepegawaianAllDiff(
    bundle.profilSekolahList,
    bundle.profilGuruList,
    bundle.profilTendikList,
    sigStore,
    allowDeletes,
    assignedSchool
  );
  totalOps += await syncAgendaDiff(bundle.agendaList, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncNotesDiff(bundle.dashboardNotes, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncActivityLogsDiff(bundle.activityLogs, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncSchoolsDiff(bundle.schools, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncMediaDiff(bundle.mediaList, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncRekapStatesDiff(bundle.rekapStates, sigStore, allowDeletes, assignedSchool);
  totalOps += await syncSettingsDiff(
    {
      categories: bundle.categories,
      customTitle: bundle.customTitle,
      clockFormat: bundle.clockFormat,
      theme: bundle.theme,
      activeRekapYear: bundle.activeRekapYear,
    },
    sigStore,
    assignedSchool
  );
  return totalOps;
}

// --- Cloud Snapshot Parsers & Real-time Subscribers ---

function parseTransactionsSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): Transaction[] {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const out: Transaction[] = [];

  for (const d of docs) {
    const data = d.data;
    const item: Transaction = {
      id: typeof data.id === 'string' ? data.id : d.id,
      tanggal: ensureIsoDate(data.tanggal),
      jenis: data.jenis === 'keluar' ? 'keluar' : 'masuk',
      kategori: typeof data.kategori === 'string' ? data.kategori : 'Lainnya',
      sekolah:
        typeof data.sekolah === 'string' && data.sekolah.trim() ? data.sekolah.trim() : undefined,
      media: typeof data.media === 'string' && data.media.trim() ? data.media.trim() : undefined,
      keterangan: typeof data.keterangan === 'string' ? data.keterangan : '',
      nominal: Number(data.nominal) || 0,
      selectedMonthKeys: Array.isArray(data.selectedMonthKeys)
        ? data.selectedMonthKeys.filter((x): x is string => typeof x === 'string')
        : undefined,
    };
    if (!matchesScopedSchool(item.sekolah, assignedSchool)) continue;
    const serialized = serializeTransaction(item);
    sigMap.set(d.id, { sig: serialized.sig });
    out.push(item);
  }

  sigStore.transactions = sigMap;
  return out;
}

function parseSuratSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): SuratItem[] {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const out: SuratItem[] = [];
  for (const d of docs) {
    const data = d.data;
    const item: SuratItem = {
      id: typeof data.id === 'string' ? data.id : d.id,
      nomorSurat: typeof data.nomorSurat === 'string' ? data.nomorSurat : '-',
      tanggal: ensureIsoDate(data.tanggal),
      jenis: data.jenis === 'masuk' ? 'masuk' : 'keluar',
      tujuanPengirim: typeof data.tujuanPengirim === 'string' ? data.tujuanPengirim : '',
      perihal: typeof data.perihal === 'string' ? data.perihal : '-',
      lampiran: typeof data.lampiran === 'string' ? data.lampiran : '',
      isiRingkas: typeof data.isiRingkas === 'string' ? data.isiRingkas : '',
      schoolName:
        typeof data.schoolName === 'string' && data.schoolName.trim()
          ? data.schoolName.trim()
          : undefined,
    };
    if (!matchesScopedSchool(item.schoolName, assignedSchool)) continue;
    const serialized = serializeSurat(item);
    sigMap.set(d.id, { sig: serialized.sig, optionalKeys: serialized.optionalKeys });
    out.push(item);
  }
  sigStore.surat = sigMap;
  return out;
}

function parseDaftar1Snapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): {
  siswa: Daftar1SiswaItem[];
  guru: Daftar1GuruItem[];
  tendik: Daftar1Item[];
} {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const siswa: Daftar1SiswaItem[] = [];
  const guru: Daftar1GuruItem[] = [];
  const tendik: Daftar1Item[] = [];

  for (const d of docs) {
    const data = d.data;
    const category = data.category;
    const payload =
      data.payload && typeof data.payload === 'object'
        ? (data.payload as Record<string, unknown>)
        : null;
    if (!payload) continue;
    if (!matchesScopedSchool(payload.namaSekolah ?? data.namaSekolah, assignedSchool)) {
      continue;
    }

    if (category === 'siswa') {
      const item = payload as unknown as Daftar1SiswaItem;
      const s = serializeDaftar1('siswa', item);
      sigMap.set(d.id, { sig: s.sig, optionalKeys: s.optionalKeys });
      siswa.push(item);
    } else if (category === 'guru') {
      const item = payload as unknown as Daftar1GuruItem;
      const s = serializeDaftar1('guru', item);
      sigMap.set(d.id, { sig: s.sig, optionalKeys: s.optionalKeys });
      guru.push(item);
    } else if (category === 'tendik') {
      const item = payload as unknown as Daftar1Item;
      const s = serializeDaftar1('tendik', item);
      sigMap.set(d.id, { sig: s.sig, optionalKeys: s.optionalKeys });
      tendik.push(item);
    }
  }

  sigStore.daftar1Records = sigMap;
  return { siswa, guru, tendik };
}

function parseKepegawaianSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): {
  sekolah: ProfilSekolahItem[];
  guru: ProfilGuruItem[];
  tendik: ProfilTendikItem[];
} {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const sekolah: ProfilSekolahItem[] = [];
  const guru: ProfilGuruItem[] = [];
  const tendik: ProfilTendikItem[] = [];

  for (const d of docs) {
    const data = d.data;
    const kind = data.recordKind;
    const payload =
      data.payload && typeof data.payload === 'object'
        ? (data.payload as Record<string, unknown>)
        : null;
    if (!payload) continue;

    if (kind === 'sekolah') {
      const item = payload as unknown as ProfilSekolahItem;
      if (!matchesScopedSchool(item.namaSekolah ?? data.title, assignedSchool)) continue;
      const s = serializeKepegawaian('sekolah', item);
      sigMap.set(d.id, { sig: s.sig });
      sekolah.push(item);
    } else if (kind === 'guru') {
      const item = payload as unknown as ProfilGuruItem;
      if (!matchesScopedSchool(item.asalSekolah, assignedSchool)) continue;
      const s = serializeKepegawaian('guru', item);
      sigMap.set(d.id, { sig: s.sig });
      guru.push(item);
    } else if (kind === 'tendik') {
      const item = payload as unknown as ProfilTendikItem;
      if (!matchesScopedSchool(item.asalSekolah, assignedSchool)) continue;
      const s = serializeKepegawaian('tendik', item);
      sigMap.set(d.id, { sig: s.sig });
      tendik.push(item);
    }
  }

  sigStore.kepegawaian = sigMap;
  return { sekolah, guru, tendik };
}

function parseAgendaSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): AgendaItem[] {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const out: AgendaItem[] = [];
  for (const d of docs) {
    const data = d.data;
    const item: AgendaItem = {
      id: typeof data.id === 'string' ? data.id : d.id,
      tanggal: ensureIsoDate(data.tanggal),
      waktu: typeof data.waktu === 'string' ? data.waktu : '',
      judul: typeof data.judul === 'string' ? data.judul : 'Agenda',
      kategori: VALID_AGENDA_CATS.has(data.kategori as AgendaCategory)
        ? (data.kategori as AgendaCategory)
        : 'Administrasi',
      catatan: typeof data.catatan === 'string' ? data.catatan : '',
      selesai: Boolean(data.selesai),
      createdAt:
        typeof data.clientCreatedAt === 'string' && data.clientCreatedAt
          ? data.clientCreatedAt
          : new Date().toISOString(),
      schoolName:
        typeof data.schoolName === 'string' && data.schoolName.trim()
          ? data.schoolName.trim()
          : undefined,
    };
    if (!matchesScopedSchool(item.schoolName, assignedSchool)) continue;
    const s = serializeAgenda(item);
    sigMap.set(d.id, { sig: s.sig, optionalKeys: s.optionalKeys });
    out.push(item);
  }
  sigStore.agenda = sigMap;
  return out;
}

function parseNotesSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): DashboardNoteItem[] {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const out: DashboardNoteItem[] = [];
  for (const d of docs) {
    const data = d.data;
    const item: DashboardNoteItem = {
      id: typeof data.id === 'string' ? data.id : d.id,
      judul: typeof data.judul === 'string' ? data.judul : '',
      isi: typeof data.isi === 'string' ? data.isi : '',
      pinned: Boolean(data.pinned),
      createdAt:
        typeof data.clientCreatedAt === 'string' && data.clientCreatedAt
          ? data.clientCreatedAt
          : new Date().toISOString(),
      updatedAt:
        typeof data.clientUpdatedAt === 'string' && data.clientUpdatedAt
          ? data.clientUpdatedAt
          : new Date().toISOString(),
      schoolName:
        typeof data.schoolName === 'string' && data.schoolName.trim()
          ? data.schoolName.trim()
          : undefined,
    };
    if (!matchesScopedSchool(item.schoolName, assignedSchool)) continue;
    const s = serializeNote(item);
    sigMap.set(d.id, { sig: s.sig, optionalKeys: s.optionalKeys });
    out.push(item);
  }
  sigStore.notes = sigMap;
  return out;
}

function parseActivityLogsSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): ActivityLogItem[] {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const out: ActivityLogItem[] = [];
  for (const d of docs) {
    const data = d.data;
    const item: ActivityLogItem = {
      id: typeof data.id === 'string' ? data.id : d.id,
      timestamp: typeof data.timestamp === 'string' ? data.timestamp : new Date().toISOString(),
      module: VALID_ACTIVITY_MODS.has(data.module as ActivityModule)
        ? (data.module as ActivityModule)
        : 'keuangan',
      dataType:
        typeof data.dataType === 'string' && data.dataType.trim() ? data.dataType.trim() : undefined,
      inputDate:
        typeof data.inputDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.inputDate)
          ? data.inputDate
          : undefined,
      action: typeof data.action === 'string' ? data.action : '',
      detail: typeof data.detail === 'string' ? data.detail : '',
      schoolName:
        typeof data.schoolName === 'string' && data.schoolName.trim()
          ? data.schoolName.trim()
          : undefined,
    };
    if (assignedSchool) {
      const match = item.schoolName
        ? matchesScopedSchool(item.schoolName, assignedSchool)
        : doesTextMatchSchoolName(item.detail, item.action, assignedSchool);
      if (!match) continue;
    }
    const s = serializeActivityLog(item);
    sigMap.set(d.id, { sig: s.sig, optionalKeys: s.optionalKeys });
    out.push(item);
  }
  out.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  sigStore.activityLogs = sigMap;
  return out;
}

function parseRekapEntriesSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): RekapKoranState[] {
  const isScoped = Boolean(normalizeSchoolKey(assignedSchool ?? ''));
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const byYear = new Map<number, RekapKoranState>();

  const ensureYear = (y: number): RekapKoranState => {
    let st = byYear.get(y);
    if (!st) {
      st = {
        tahun: y,
        rincianPemasukan: [],
        rincianPengeluaran: [],
        penerimaanSd: [],
        pembayaranKoran: [],
      };
      byYear.set(y, st);
    }
    return st;
  };

  for (const d of docs) {
    const data = d.data;
    const tahun = Number(data.tahun);
    const entryKind = data.entryKind;
    const payload =
      data.payload && typeof data.payload === 'object'
        ? (data.payload as Record<string, unknown>)
        : null;
    if (!Number.isFinite(tahun) || !payload) continue;

    if (entryKind === 'in') {
      const row = payload as unknown as RekapPemasukanItem;
      if (isScoped && !doesTextMatchSchoolName(row.category ?? '', row.keterangan ?? '', assignedSchool!)) {
        continue;
      }
      const st = ensureYear(Math.round(tahun));
      const s = serializeRekapEntry(tahun, 'in', row);
      sigMap.set(d.id, { sig: s.sig });
      st.rincianPemasukan.push(row);
    } else if (entryKind === 'out') {
      if (isScoped) continue;
      const row = payload as unknown as RekapPengeluaranItem;
      const st = ensureYear(Math.round(tahun));
      const s = serializeRekapEntry(tahun, 'out', row);
      sigMap.set(d.id, { sig: s.sig });
      st.rincianPengeluaran.push(row);
    } else if (entryKind === 'sd') {
      const row = {
        ...(payload as unknown as RekapPenerimaanSdRow),
        bulan: {
          ...createEmptyMonthlyAmounts(),
          ...((payload.bulan as Record<string, number>) ?? {}),
        },
      };
      if (isScoped && !matchesScopedSchool(row.namaSekolah, assignedSchool)) continue;
      const st = ensureYear(Math.round(tahun));
      const s = serializeRekapEntry(tahun, 'sd', row);
      sigMap.set(d.id, { sig: s.sig });
      st.penerimaanSd.push(row);
    } else if (entryKind === 'koran') {
      if (isScoped) continue;
      const row = {
        ...(payload as unknown as RekapPembayaranKoranRow),
        bulan: {
          ...createEmptyMonthlyAmounts(),
          ...((payload.bulan as Record<string, number>) ?? {}),
        },
      };
      const st = ensureYear(Math.round(tahun));
      const s = serializeRekapEntry(tahun, 'koran', row);
      sigMap.set(d.id, { sig: s.sig });
      st.pembayaranKoran.push(row);
    }
  }

  sigStore.rekapKoranEntries = sigMap;
  return Array.from(byYear.values()).sort((a, b) => b.tahun - a.tahun);
}

function parseMasterListSnapshot(
  collectionKey: 'schools' | 'media',
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): Array<{ nama: string; nominal: number }> {
  const isScoped = Boolean(normalizeSchoolKey(assignedSchool ?? ''));
  if (isScoped && collectionKey === 'media') {
    sigStore.media = new Map();
    return [];
  }
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const out: Array<{ nama: string; nominal: number }> = [];
  for (const d of docs) {
    const data = d.data;
    const item = {
      nama: typeof data.nama === 'string' ? data.nama : '',
      nominal: Number(data.nominal) || 0,
    };
    if (!item.nama) continue;
    if (isScoped && collectionKey === 'schools' && !matchesScopedSchool(item.nama, assignedSchool)) {
      continue;
    }
    const s =
      collectionKey === 'schools' ? serializeSchool(item) : serializeMedia(item);
    sigMap.set(d.id, { sig: s.sig });
    out.push(item);
  }
  sigStore[collectionKey] = sigMap;
  return out;
}

function parseSettingsSnapshot(
  docs: Array<{ id: string; data: Record<string, unknown> }>,
  sigStore: RemoteSigStore
): {
  categories?: CategoryConfig;
  branding?: { customTitle?: string; clockFormat?: '24h' | '12h'; theme?: ThemeMode };
  activeRekapYear?: number;
} {
  const sigMap = new Map<string, { sig: string; optionalKeys?: string[] }>();
  const res: {
    categories?: CategoryConfig;
    branding?: { customTitle?: string; clockFormat?: '24h' | '12h'; theme?: ThemeMode };
    activeRekapYear?: number;
  } = {};

  for (const d of docs) {
    const data = d.data;
    if (d.id === 'categories' && data.configType === 'categories') {
      const masuk = Array.isArray(data.masuk)
        ? data.masuk.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : [];
      const keluar = Array.isArray(data.keluar)
        ? data.keluar.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : [];
      res.categories = { masuk, keluar };
      sigMap.set(d.id, {
        sig: stableStringify({ configType: 'categories', masuk, keluar }),
      });
    } else if (d.id === 'branding' && data.configType === 'branding') {
      const branding = {
        customTitle: typeof data.customTitle === 'string' ? data.customTitle : undefined,
        clockFormat: data.clockFormat === '12h' ? ('12h' as const) : ('24h' as const),
        theme: data.theme === 'light' ? ('light' as const) : ('dark' as const),
      };
      res.branding = branding;
      sigMap.set(d.id, {
        sig: stableStringify({
          configType: 'branding',
          customTitle: branding.customTitle ?? '',
          clockFormat: branding.clockFormat,
          theme: branding.theme,
        }),
      });
    } else if (d.id === 'rekap_meta' && data.configType === 'rekap_meta') {
      const y = Number(data.activeRekapYear);
      if (Number.isFinite(y)) {
        res.activeRekapYear = Math.round(y);
      }
      sigMap.set(d.id, {
        sig: stableStringify({
          configType: 'rekap_meta',
          activeRekapYear: res.activeRekapYear ?? 2026,
        }),
      });
    }
  }
  sigStore.settings = sigMap;
  return res;
}

export async function fetchInitialWorkspaceSnapshot(
  sigStore: RemoteSigStore,
  assignedSchool?: string | null
): Promise<WorkspaceSnapshotData> {
  const names = [
    'transactions',
    'surat',
    'daftar1Records',
    'kepegawaian',
    'agenda',
    'notes',
    'activityLogs',
    'rekapKoranEntries',
    'schools',
    'media',
    'settings',
  ] as const;

  const snaps = await Promise.all(
    names.map(async (name) => {
      const path = `workspaces/${WORKSPACE_ID}/${name}`;
      try {
        const qLimit =
          name === 'rekapKoranEntries'
            ? 3000
            : name === 'daftar1Records' ||
                name === 'kepegawaian' ||
                name === 'transactions' ||
                name === 'surat' ||
                name === 'agenda'
              ? 2000
              : 500;
        const s = await getDocs(query(workspaceSubcollection(name), limit(qLimit)));
        return {
          name,
          docs: s.docs.map((docSnap) => ({
            id: docSnap.id,
            data: docSnap.data() as Record<string, unknown>,
          })),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    })
  );

  const mapByName = new Map(snaps.map((s) => [s.name, s.docs]));
  const txDocs = mapByName.get('transactions') ?? [];
  const suratDocs = mapByName.get('surat') ?? [];
  const daftar1Docs = mapByName.get('daftar1Records') ?? [];
  const kpgDocs = mapByName.get('kepegawaian') ?? [];
  const agendaDocs = mapByName.get('agenda') ?? [];
  const notesDocs = mapByName.get('notes') ?? [];
  const logDocs = mapByName.get('activityLogs') ?? [];
  const rekapDocs = mapByName.get('rekapKoranEntries') ?? [];
  const schoolDocs = mapByName.get('schools') ?? [];
  const mediaDocs = mapByName.get('media') ?? [];
  const settingsDocs = mapByName.get('settings') ?? [];

  const transactions = parseTransactionsSnapshot(txDocs, sigStore, assignedSchool);
  const suratList = parseSuratSnapshot(suratDocs, sigStore, assignedSchool);
  const daftar1Parsed = parseDaftar1Snapshot(daftar1Docs, sigStore, assignedSchool);
  const kpgParsed = parseKepegawaianSnapshot(kpgDocs, sigStore, assignedSchool);
  const agendaList = parseAgendaSnapshot(agendaDocs, sigStore, assignedSchool);
  const dashboardNotes = parseNotesSnapshot(notesDocs, sigStore, assignedSchool);
  const activityLogs = parseActivityLogsSnapshot(logDocs, sigStore, assignedSchool);
  const rekapStates = parseRekapEntriesSnapshot(rekapDocs, sigStore, assignedSchool);
  const schools = parseMasterListSnapshot('schools', schoolDocs, sigStore, assignedSchool);
  const mediaList = parseMasterListSnapshot('media', mediaDocs, sigStore, assignedSchool);
  const settingsParsed = parseSettingsSnapshot(settingsDocs, sigStore);

  const cloudDocCount = assignedSchool
    ? transactions.length +
      suratList.length +
      daftar1Parsed.siswa.length +
      daftar1Parsed.guru.length +
      daftar1Parsed.tendik.length +
      kpgParsed.sekolah.length +
      kpgParsed.guru.length +
      kpgParsed.tendik.length +
      agendaList.length +
      dashboardNotes.length +
      rekapStates.reduce(
        (acc, st) => acc + st.rincianPemasukan.length + st.penerimaanSd.length,
        0
      ) +
      schools.length
    : txDocs.length +
      suratDocs.length +
      daftar1Docs.length +
      kpgDocs.length +
      agendaDocs.length +
      notesDocs.length +
      rekapDocs.length +
      schoolDocs.length +
      mediaDocs.length;

  return {
    transactions,
    suratList,
    daftar1SiswaList: daftar1Parsed.siswa,
    daftar1GuruList: daftar1Parsed.guru,
    daftar1List: daftar1Parsed.tendik,
    profilSekolahList: kpgParsed.sekolah,
    profilGuruList: kpgParsed.guru,
    profilTendikList: kpgParsed.tendik,
    agendaList,
    dashboardNotes,
    activityLogs,
    rekapStates,
    schools,
    mediaList,
    categories: settingsParsed.categories,
    branding: settingsParsed.branding,
    activeRekapYear: settingsParsed.activeRekapYear,
    cloudDocCount,
  };
}

export interface WorkspaceSnapshotCallbacks {
  onTransactions: (items: Transaction[]) => void;
  onSurat: (items: SuratItem[]) => void;
  onDaftar1: (data: {
    siswa: Daftar1SiswaItem[];
    guru: Daftar1GuruItem[];
    tendik: Daftar1Item[];
  }) => void;
  onKepegawaian: (data: {
    sekolah: ProfilSekolahItem[];
    guru: ProfilGuruItem[];
    tendik: ProfilTendikItem[];
  }) => void;
  onAgenda: (items: AgendaItem[]) => void;
  onNotes: (items: DashboardNoteItem[]) => void;
  onActivityLogs: (items: ActivityLogItem[]) => void;
  onRekapStates: (states: RekapKoranState[]) => void;
  onSchools: (items: SchoolItem[]) => void;
  onMedia: (items: MediaItem[]) => void;
  onSettings: (settings: {
    categories?: CategoryConfig;
    branding?: { customTitle?: string; clockFormat?: '24h' | '12h'; theme?: ThemeMode };
    activeRekapYear?: number;
  }) => void;
  onRemoteUpdate?: () => void;
  onError?: (err: unknown) => void;
}

export function subscribeWorkspaceSnapshots(
  sigStore: RemoteSigStore,
  callbacks: WorkspaceSnapshotCallbacks,
  assignedSchool?: string | null
): () => void {
  const unsubs: Unsubscribe[] = [];

  const listen = (
    name: string,
    handler: (docs: Array<{ id: string; data: Record<string, unknown> }>) => void
  ) => {
    const path = `workspaces/${WORKSPACE_ID}/${name}`;
    let firstEmission = true;
    const qLimit =
      name === 'rekapKoranEntries'
        ? 3000
        : name === 'daftar1Records' ||
            name === 'kepegawaian' ||
            name === 'transactions' ||
            name === 'surat' ||
            name === 'agenda'
          ? 2000
          : 500;
    const unsub = onSnapshot(
      query(workspaceSubcollection(name), limit(qLimit)),
      (snap) => {
        // Skip duplicate first emission when already hydrated via fetchInitialWorkspaceSnapshot,
        // and skip purely local pending-write echoes
        if (firstEmission) {
          firstEmission = false;
          return;
        }
        if (snap.metadata.hasPendingWrites) return;
        const docs = snap.docs.map((d) => ({
          id: d.id,
          data: d.data() as Record<string, unknown>,
        }));
        handler(docs);
        callbacks.onRemoteUpdate?.();
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          callbacks.onError?.(err);
          return;
        }
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          callbacks.onError?.(wrapped);
        }
      }
    );
    unsubs.push(unsub);
  };

  listen('transactions', (docs) =>
    callbacks.onTransactions(parseTransactionsSnapshot(docs, sigStore, assignedSchool))
  );
  listen('surat', (docs) =>
    callbacks.onSurat(parseSuratSnapshot(docs, sigStore, assignedSchool))
  );
  listen('daftar1Records', (docs) =>
    callbacks.onDaftar1(parseDaftar1Snapshot(docs, sigStore, assignedSchool))
  );
  listen('kepegawaian', (docs) =>
    callbacks.onKepegawaian(parseKepegawaianSnapshot(docs, sigStore, assignedSchool))
  );
  listen('agenda', (docs) =>
    callbacks.onAgenda(parseAgendaSnapshot(docs, sigStore, assignedSchool))
  );
  listen('notes', (docs) =>
    callbacks.onNotes(parseNotesSnapshot(docs, sigStore, assignedSchool))
  );
  listen('activityLogs', (docs) =>
    callbacks.onActivityLogs(parseActivityLogsSnapshot(docs, sigStore, assignedSchool))
  );
  listen('rekapKoranEntries', (docs) =>
    callbacks.onRekapStates(parseRekapEntriesSnapshot(docs, sigStore, assignedSchool))
  );
  listen('schools', (docs) =>
    callbacks.onSchools(parseMasterListSnapshot('schools', docs, sigStore, assignedSchool))
  );
  if (!normalizeSchoolKey(assignedSchool ?? '')) {
    listen('media', (docs) =>
      callbacks.onMedia(parseMasterListSnapshot('media', docs, sigStore, assignedSchool))
    );
  }
  listen('settings', (docs) =>
    callbacks.onSettings(parseSettingsSnapshot(docs, sigStore))
  );

  return () => {
    for (const u of unsubs) u();
  };
}

// --- Point-in-Time Firebase Cloud Backup Snapshots (Admin Only) ---

export type FirebaseBackupType = 'manual' | 'auto';

export interface FirebaseBackupSummary {
  transactions: number;
  surat: number;
  daftar1: number;
  kepegawaian: number;
  agenda: number;
  notes: number;
  schools: number;
  media: number;
  rekapYears: number;
}

export interface FirebaseBackupRecord {
  id: string;
  label: string;
  backupType: FirebaseBackupType;
  sourceHost: string;
  createdByEmail: string;
  totalRecords: number;
  chunkCount: number;
  byteSize: number;
  summary: FirebaseBackupSummary;
  createdAtIso: string;
}

type BackupSectionKey =
  | 'transactions'
  | 'suratList'
  | 'daftar1List'
  | 'daftar1SiswaList'
  | 'daftar1GuruList'
  | 'profilSekolahList'
  | 'profilGuruList'
  | 'profilTendikList'
  | 'agendaList'
  | 'dashboardNotes'
  | 'activityLogs'
  | 'schools'
  | 'mediaList'
  | 'rekapState'
  | 'settings';

interface PreparedBackupChunk {
  sectionKey: BackupSectionKey;
  payload: Record<string, unknown>;
  itemCount: number;
}

const BACKUP_CHUNK_ITEM_LIMIT = 60;
const MAX_AUTO_CLOUD_BACKUPS = 10;

function extractTimestampIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val) {
    try {
      const d = (val as { toDate: () => Date }).toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) {
        return d.toISOString();
      }
    } catch {
      // Fallback below
    }
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function parseBackupSummary(raw: unknown): FirebaseBackupSummary {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const num = (k: string) => {
    const n = Number(obj[k]);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  };
  return {
    transactions: num('transactions'),
    surat: num('surat'),
    daftar1: num('daftar1'),
    kepegawaian: num('kepegawaian'),
    agenda: num('agenda'),
    notes: num('notes'),
    schools: num('schools'),
    media: num('media'),
    rekapYears: num('rekapYears'),
  };
}

function buildBackupChunksFromBundle(bundle: LocalSyncBundle): PreparedBackupChunk[] {
  const chunks: PreparedBackupChunk[] = [];

  const pushArrayChunks = (sectionKey: BackupSectionKey, list: unknown[]) => {
    for (let i = 0; i < list.length; i += BACKUP_CHUNK_ITEM_LIMIT) {
      const slice = stripUndefinedDeep(list.slice(i, i + BACKUP_CHUNK_ITEM_LIMIT));
      chunks.push({
        sectionKey,
        payload: { items: slice },
        itemCount: slice.length,
      });
    }
  };

  pushArrayChunks('transactions', bundle.transactions);
  pushArrayChunks('suratList', bundle.suratList);
  pushArrayChunks('daftar1List', bundle.daftar1List);
  pushArrayChunks('daftar1SiswaList', bundle.daftar1SiswaList);
  pushArrayChunks('daftar1GuruList', bundle.daftar1GuruList);
  pushArrayChunks('profilSekolahList', bundle.profilSekolahList);
  pushArrayChunks('profilGuruList', bundle.profilGuruList);
  pushArrayChunks('profilTendikList', bundle.profilTendikList);
  pushArrayChunks('agendaList', bundle.agendaList);
  pushArrayChunks('dashboardNotes', bundle.dashboardNotes);
  pushArrayChunks('activityLogs', bundle.activityLogs);
  pushArrayChunks('schools', bundle.schools);
  pushArrayChunks('mediaList', bundle.mediaList);

  for (const st of bundle.rekapStates) {
    const tahun = Math.round(st.tahun);
    const totalRekapItems =
      st.rincianPemasukan.length +
      st.rincianPengeluaran.length +
      st.penerimaanSd.length +
      st.pembayaranKoran.length;

    if (totalRekapItems <= BACKUP_CHUNK_ITEM_LIMIT) {
      chunks.push({
        sectionKey: 'rekapState',
        payload: stripUndefinedDeep({
          tahun,
          rincianPemasukan: st.rincianPemasukan,
          rincianPengeluaran: st.rincianPengeluaran,
          penerimaanSd: st.penerimaanSd,
          pembayaranKoran: st.pembayaranKoran,
        }),
        itemCount: totalRekapItems,
      });
    } else {
      const subFields: Array<{
        key: 'rincianPemasukan' | 'rincianPengeluaran' | 'penerimaanSd' | 'pembayaranKoran';
        rows: unknown[];
      }> = [
        { key: 'rincianPemasukan', rows: st.rincianPemasukan },
        { key: 'rincianPengeluaran', rows: st.rincianPengeluaran },
        { key: 'penerimaanSd', rows: st.penerimaanSd },
        { key: 'pembayaranKoran', rows: st.pembayaranKoran },
      ];
      let pushedYearChunk = false;
      for (const sf of subFields) {
        for (let i = 0; i < sf.rows.length; i += BACKUP_CHUNK_ITEM_LIMIT) {
          const slice = stripUndefinedDeep(sf.rows.slice(i, i + BACKUP_CHUNK_ITEM_LIMIT));
          chunks.push({
            sectionKey: 'rekapState',
            payload: {
              tahun,
              subField: sf.key,
              items: slice,
            },
            itemCount: slice.length,
          });
          pushedYearChunk = true;
        }
      }
      if (!pushedYearChunk) {
        chunks.push({
          sectionKey: 'rekapState',
          payload: {
            tahun,
            rincianPemasukan: [],
            rincianPengeluaran: [],
            penerimaanSd: [],
            pembayaranKoran: [],
          },
          itemCount: 0,
        });
      }
    }
  }

  chunks.push({
    sectionKey: 'settings',
    payload: stripUndefinedDeep({
      categories: bundle.categories,
      customTitle: clampStr(bundle.customTitle, 200),
      clockFormat: bundle.clockFormat === '12h' ? '12h' : '24h',
      theme: bundle.theme === 'light' ? 'light' : 'dark',
      activeRekapYear: Math.round(bundle.activeRekapYear || new Date().getFullYear()),
    }),
    itemCount: 1,
  });

  return chunks;
}

export async function listFirebaseBackups(): Promise<FirebaseBackupRecord[]> {
  const path = `workspaces/${WORKSPACE_ID}/backups`;
  try {
    const snap = await getDocs(query(workspaceSubcollection('backups'), limit(25)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: typeof data.id === 'string' ? data.id : d.id,
          label: typeof data.label === 'string' ? data.label : 'Backup WebApp',
          backupType: (data.backupType === 'auto' ? 'auto' : 'manual') as FirebaseBackupType,
          sourceHost: typeof data.sourceHost === 'string' ? data.sourceHost : 'webapp',
          createdByEmail: typeof data.createdByEmail === 'string' ? data.createdByEmail : '',
          totalRecords: Math.max(0, Math.round(Number(data.totalRecords) || 0)),
          chunkCount: Math.max(1, Math.round(Number(data.chunkCount) || 1)),
          byteSize: Math.max(0, Math.round(Number(data.byteSize) || 0)),
          summary: parseBackupSummary(data.summary),
          createdAtIso: extractTimestampIso(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteFirebaseBackup(backupId: string): Promise<void> {
  const safeId = toFirestoreId(backupId, 'bkp');
  const manifestPath = `workspaces/${WORKSPACE_ID}/backups/${safeId}`;
  try {
    const chunksCol = collection(db, 'workspaces', WORKSPACE_ID, 'backups', safeId, 'chunks');
    const chunksSnap = await getDocs(query(chunksCol, limit(500)));

    let batch = writeBatch(db);
    let ops = 0;
    for (const chunkDoc of chunksSnap.docs) {
      batch.delete(chunkDoc.ref);
      ops++;
      if (ops >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        ops = 0;
      }
    }
    batch.delete(workspaceSubdoc('backups', safeId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, manifestPath);
  }
}

export async function createFirebaseBackupSnapshot(
  bundle: LocalSyncBundle,
  options: {
    label?: string;
    backupType?: FirebaseBackupType;
    sourceHost?: string;
  } = {}
): Promise<FirebaseBackupRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum terhubung ke Google Cloud.');

  const backupType: FirebaseBackupType = options.backupType === 'auto' ? 'auto' : 'manual';
  const now = new Date();
  const timestampTag = now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const backupId = toFirestoreId(
    `bkp_${backupType}_${timestampTag}_${Math.random().toString(36).slice(2, 6)}`,
    'bkp'
  );
  const defaultLabel =
    backupType === 'auto'
      ? `Auto-Backup Harian (${now.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })})`
      : `Backup Manual (${now.toLocaleString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })})`;

  const label = clampRequiredStr(options.label ?? defaultLabel, 200, 'Backup WebApp');
  const sourceHost = clampRequiredStr(
    options.sourceHost ||
      (typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'webapp'),
    200,
    'webapp'
  );
  const createdByEmail = clampRequiredStr(
    auth.currentUser?.email ?? BOOTSTRAPPED_ADMIN_EMAIL,
    200,
    BOOTSTRAPPED_ADMIN_EMAIL
  );

  const chunks = buildBackupChunksFromBundle(bundle);
  if (chunks.length > 500) {
    throw new Error('Ukuran data melebihi kapasitas maksimal 500 chunk per backup.');
  }

  const summary: FirebaseBackupSummary = {
    transactions: bundle.transactions.length,
    surat: bundle.suratList.length,
    daftar1:
      bundle.daftar1List.length + bundle.daftar1SiswaList.length + bundle.daftar1GuruList.length,
    kepegawaian:
      bundle.profilSekolahList.length +
      bundle.profilGuruList.length +
      bundle.profilTendikList.length,
    agenda: bundle.agendaList.length,
    notes: bundle.dashboardNotes.length,
    schools: bundle.schools.length,
    media: bundle.mediaList.length,
    rekapYears: bundle.rekapStates.length,
  };

  const totalRecords =
    summary.transactions +
    summary.surat +
    summary.daftar1 +
    summary.kepegawaian +
    summary.agenda +
    summary.notes +
    summary.schools +
    summary.media +
    bundle.activityLogs.length +
    bundle.rekapStates.reduce(
      (acc, st) =>
        acc +
        st.rincianPemasukan.length +
        st.rincianPengeluaran.length +
        st.penerimaanSd.length +
        st.pembayaranKoran.length,
      0
    );

  let byteSize = 0;
  try {
    const serialized = JSON.stringify(bundle);
    byteSize =
      typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(serialized).length
        : serialized.length;
  } catch {
    byteSize = 0;
  }
  byteSize = Math.max(0, Math.min(100000000, Math.round(byteSize)));

  const manifestPath = `workspaces/${WORKSPACE_ID}/backups/${backupId}`;
  try {
    const manifestRef = workspaceSubdoc('backups', backupId);
    let batch = writeBatch(db);
    let ops = 0;

    batch.set(manifestRef, {
      id: backupId,
      label,
      backupType,
      sourceHost,
      createdByEmail,
      totalRecords: Math.max(0, Math.min(10000000, Math.round(totalRecords))),
      chunkCount: chunks.length,
      byteSize,
      summary,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    ops++;

    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const chunkId = `chunk_${String(i).padStart(3, '0')}`;
      const chunkRef = doc(db, 'workspaces', WORKSPACE_ID, 'backups', backupId, 'chunks', chunkId);
      batch.set(chunkRef, {
        backupId,
        chunkIndex: i,
        sectionKey: ch.sectionKey,
        payload: ch.payload,
        itemCount: Math.max(0, Math.min(500, Math.round(ch.itemCount))),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
      ops++;

      if (ops >= 100 && i < chunks.length - 1) {
        await batch.commit();
        batch = writeBatch(db);
        ops = 0;
      }
    }

    if (ops > 0) {
      await batch.commit();
    }

    if (backupType === 'auto') {
      try {
        const existingBackups = await listFirebaseBackups();
        const autoBackups = existingBackups.filter((b) => b.backupType === 'auto');
        if (autoBackups.length > MAX_AUTO_CLOUD_BACKUPS) {
          const toDelete = autoBackups.slice(MAX_AUTO_CLOUD_BACKUPS);
          for (const old of toDelete) {
            await deleteFirebaseBackup(old.id);
          }
        }
      } catch {
        // Non-critical cleanup failure
      }
    }

    return {
      id: backupId,
      label,
      backupType,
      sourceHost,
      createdByEmail,
      totalRecords,
      chunkCount: chunks.length,
      byteSize,
      summary,
      createdAtIso: now.toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, manifestPath);
  }
}

export async function loadFirebaseBackupBundle(backupId: string): Promise<{
  manifest: FirebaseBackupRecord;
  bundle: LocalSyncBundle;
}> {
  const safeId = toFirestoreId(backupId, 'bkp');
  const manifestPath = `workspaces/${WORKSPACE_ID}/backups/${safeId}`;
  try {
    const manifestSnap = await getDoc(workspaceSubdoc('backups', safeId));
    if (!manifestSnap.exists()) {
      throw new Error('Snapshot backup tidak ditemukan di Cloud Firebase.');
    }
    const mData = manifestSnap.data() as Record<string, unknown>;
    const manifest: FirebaseBackupRecord = {
      id: typeof mData.id === 'string' ? mData.id : manifestSnap.id,
      label: typeof mData.label === 'string' ? mData.label : 'Backup WebApp',
      backupType: mData.backupType === 'auto' ? 'auto' : 'manual',
      sourceHost: typeof mData.sourceHost === 'string' ? mData.sourceHost : 'webapp',
      createdByEmail: typeof mData.createdByEmail === 'string' ? mData.createdByEmail : '',
      totalRecords: Math.max(0, Math.round(Number(mData.totalRecords) || 0)),
      chunkCount: Math.max(1, Math.round(Number(mData.chunkCount) || 1)),
      byteSize: Math.max(0, Math.round(Number(mData.byteSize) || 0)),
      summary: parseBackupSummary(mData.summary),
      createdAtIso: extractTimestampIso(mData.createdAt),
    };

    const chunksCol = collection(db, 'workspaces', WORKSPACE_ID, 'backups', safeId, 'chunks');
    const chunksSnap = await getDocs(query(chunksCol, limit(500)));
    const sortedChunks = chunksSnap.docs
      .map((d) => d.data() as Record<string, unknown>)
      .sort((a, b) => (Number(a.chunkIndex) || 0) - (Number(b.chunkIndex) || 0));

    const bundle: LocalSyncBundle = {
      transactions: [],
      suratList: [],
      daftar1List: [],
      daftar1SiswaList: [],
      daftar1GuruList: [],
      profilSekolahList: [],
      profilGuruList: [],
      profilTendikList: [],
      agendaList: [],
      dashboardNotes: [],
      activityLogs: [],
      schools: [],
      mediaList: [],
      rekapStates: [],
      categories: {
        masuk: [...DEFAULT_CATEGORIES.masuk],
        keluar: [...DEFAULT_CATEGORIES.keluar],
      },
      customTitle: 'Sistem Management Dinas Pendidikan Kecamatan Selaawi',
      clockFormat: '24h',
      theme: 'dark',
      activeRekapYear: new Date().getFullYear(),
    };

    const rekapByYear = new Map<number, RekapKoranState>();
    const ensureRekapYear = (tahun: number): RekapKoranState => {
      let existing = rekapByYear.get(tahun);
      if (!existing) {
        existing = {
          tahun,
          rincianPemasukan: [],
          rincianPengeluaran: [],
          penerimaanSd: [],
          pembayaranKoran: [],
        };
        rekapByYear.set(tahun, existing);
      }
      return existing;
    };

    for (const chunk of sortedChunks) {
      const sectionKey = String(chunk.sectionKey ?? '') as BackupSectionKey;
      const payload =
        chunk.payload && typeof chunk.payload === 'object'
          ? (chunk.payload as Record<string, unknown>)
          : {};
      const items = Array.isArray(payload.items) ? payload.items : [];

      switch (sectionKey) {
        case 'transactions':
          bundle.transactions.push(...(items as Transaction[]));
          break;
        case 'suratList':
          bundle.suratList.push(...(items as SuratItem[]));
          break;
        case 'daftar1List':
          bundle.daftar1List.push(...(items as Daftar1Item[]));
          break;
        case 'daftar1SiswaList':
          bundle.daftar1SiswaList.push(...(items as Daftar1SiswaItem[]));
          break;
        case 'daftar1GuruList':
          bundle.daftar1GuruList.push(...(items as Daftar1GuruItem[]));
          break;
        case 'profilSekolahList':
          bundle.profilSekolahList.push(...(items as ProfilSekolahItem[]));
          break;
        case 'profilGuruList':
          bundle.profilGuruList.push(...(items as ProfilGuruItem[]));
          break;
        case 'profilTendikList':
          bundle.profilTendikList.push(...(items as ProfilTendikItem[]));
          break;
        case 'agendaList':
          bundle.agendaList.push(...(items as AgendaItem[]));
          break;
        case 'dashboardNotes':
          bundle.dashboardNotes.push(...(items as DashboardNoteItem[]));
          break;
        case 'activityLogs':
          bundle.activityLogs.push(...(items as ActivityLogItem[]));
          break;
        case 'schools':
          bundle.schools.push(...(items as SchoolItem[]));
          break;
        case 'mediaList':
          bundle.mediaList.push(...(items as MediaItem[]));
          break;
        case 'rekapState': {
          const tahun = Math.round(Number(payload.tahun) || new Date().getFullYear());
          const st = ensureRekapYear(tahun);
          const subField = typeof payload.subField === 'string' ? payload.subField : '';
          if (subField === 'rincianPemasukan') {
            st.rincianPemasukan.push(...(items as RekapPemasukanItem[]));
          } else if (subField === 'rincianPengeluaran') {
            st.rincianPengeluaran.push(...(items as RekapPengeluaranItem[]));
          } else if (subField === 'penerimaanSd') {
            st.penerimaanSd.push(...(items as RekapPenerimaanSdRow[]));
          } else if (subField === 'pembayaranKoran') {
            st.pembayaranKoran.push(...(items as RekapPembayaranKoranRow[]));
          } else {
            if (Array.isArray(payload.rincianPemasukan)) {
              st.rincianPemasukan.push(...(payload.rincianPemasukan as RekapPemasukanItem[]));
            }
            if (Array.isArray(payload.rincianPengeluaran)) {
              st.rincianPengeluaran.push(...(payload.rincianPengeluaran as RekapPengeluaranItem[]));
            }
            if (Array.isArray(payload.penerimaanSd)) {
              st.penerimaanSd.push(...(payload.penerimaanSd as RekapPenerimaanSdRow[]));
            }
            if (Array.isArray(payload.pembayaranKoran)) {
              st.pembayaranKoran.push(...(payload.pembayaranKoran as RekapPembayaranKoranRow[]));
            }
          }
          break;
        }
        case 'settings': {
          const rawCat = payload.categories as Partial<CategoryConfig> | undefined;
          if (rawCat && typeof rawCat === 'object') {
            bundle.categories = {
              masuk:
                Array.isArray(rawCat.masuk) && rawCat.masuk.length > 0
                  ? rawCat.masuk.filter((v): v is string => typeof v === 'string')
                  : [...DEFAULT_CATEGORIES.masuk],
              keluar:
                Array.isArray(rawCat.keluar) && rawCat.keluar.length > 0
                  ? rawCat.keluar.filter((v): v is string => typeof v === 'string')
                  : [...DEFAULT_CATEGORIES.keluar],
            };
          }
          if (typeof payload.customTitle === 'string' && payload.customTitle.trim()) {
            bundle.customTitle = payload.customTitle.trim();
          }
          bundle.clockFormat = payload.clockFormat === '12h' ? '12h' : '24h';
          bundle.theme = payload.theme === 'light' ? 'light' : 'dark';
          const yr = Number(payload.activeRekapYear);
          if (Number.isFinite(yr) && yr >= 2020 && yr <= 2100) {
            bundle.activeRekapYear = Math.round(yr);
          }
          break;
        }
      }
    }

    bundle.rekapStates = Array.from(rekapByYear.values()).sort((a, b) => b.tahun - a.tahun);

    return { manifest, bundle };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, manifestPath);
  }
}
