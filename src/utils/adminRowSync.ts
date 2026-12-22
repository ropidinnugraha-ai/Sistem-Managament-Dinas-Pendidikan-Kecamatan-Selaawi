import type {
  ActivityLogItem,
  AgendaItem,
  CategoryConfig,
  Daftar1GuruItem,
  Daftar1Item,
  Daftar1SiswaItem,
  DashboardNoteItem,
  MediaItem,
  ProfilGuruItem,
  ProfilSekolahItem,
  ProfilTendikItem,
  RapatItem,
  SchoolItem,
  SuratItem,
  Transaction,
} from '../types/finance';
import { normalizeRapatItem } from './storage';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import {
  extractSupabaseErrorDetails,
  getDeviceLabel,
  getOrCreateDeviceSyncToken,
  translateSupabaseAuthError,
} from './supabaseSync';

const ADMIN_RECORDS_TABLE = 'cloud_admin_records';
const UPSERT_CHUNK_SIZE = 100;

export type AdminRowEntityType =
  | 'transaction'
  | 'school'
  | 'media'
  | 'surat'
  | 'agenda'
  | 'activity_log'
  | 'dashboard_note'
  | 'daftar1_tendik'
  | 'daftar1_guru'
  | 'daftar1_siswa'
  | 'profil_sekolah'
  | 'profil_guru'
  | 'profil_tendik'
  | 'meta';

export interface AdminRowDataset {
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
}

export interface RemoteAdminRecordRow {
  ownerUserId: string;
  entityType: AdminRowEntityType;
  recordId: string;
  payload: Record<string, unknown>;
  isDeleted: boolean;
  deviceLabel: string;
  syncToken: string;
  clientUpdatedAt: string;
}

interface RawRowInput {
  owner_user_id: string;
  entity_type: AdminRowEntityType;
  record_id: string;
  payload: Record<string, unknown>;
  is_deleted: boolean;
  device_label: string;
  sync_token: string;
  client_updated_at: string;
}

function isMissingTableError(err: unknown): boolean {
  const { code, rawMessage } = extractSupabaseErrorDetails(err);
  const lower = rawMessage.toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    lower.includes('could not find the table') ||
    (lower.includes('relation') && lower.includes('does not exist'))
  );
}

function mapRemoteRow(raw: Record<string, unknown>): RemoteAdminRecordRow | null {
  const entityType = String(raw.entity_type ?? '') as AdminRowEntityType;
  const recordId = String(raw.record_id ?? '');
  if (!entityType || !recordId) return null;

  return {
    ownerUserId: String(raw.owner_user_id ?? ''),
    entityType,
    recordId,
    payload:
      raw.payload && typeof raw.payload === 'object'
        ? (raw.payload as Record<string, unknown>)
        : {},
    isDeleted: raw.is_deleted === true,
    deviceLabel: typeof raw.device_label === 'string' ? raw.device_label : '',
    syncToken: typeof raw.sync_token === 'string' ? raw.sync_token : '',
    clientUpdatedAt:
      typeof raw.client_updated_at === 'string'
        ? raw.client_updated_at
        : typeof raw.updated_at === 'string'
          ? raw.updated_at
          : new Date().toISOString(),
  };
}

function buildRowSignatureMap(dataset: AdminRowDataset): Map<string, { entityType: AdminRowEntityType; recordId: string; payload: Record<string, unknown>; sig: string }> {
  const map = new Map<
    string,
    { entityType: AdminRowEntityType; recordId: string; payload: Record<string, unknown>; sig: string }
  >();

  const registerList = <T>(
    entityType: AdminRowEntityType,
    items: T[],
    getKey: (item: T) => string
  ) => {
    for (const item of items) {
      if (!item) continue;
      const recordId = getKey(item).trim();
      if (!recordId) continue;
      const payload = item as unknown as Record<string, unknown>;
      const sig = JSON.stringify(payload);
      map.set(`${entityType}::${recordId}`, {
        entityType,
        recordId,
        payload,
        sig,
      });
    }
  };

  const byId = <T extends { id: string }>(item: T) => item.id;
  const byNama = <T extends { nama: string }>(item: T) => item.nama.trim().toLowerCase();

  registerList('transaction', dataset.transactions, byId);
  registerList('school', dataset.schools, byNama);
  registerList('media', dataset.mediaList, byNama);
  registerList('surat', dataset.suratList, byId);
  registerList('agenda', dataset.agendaList, byId);
  registerList('activity_log', dataset.activityLogs.slice(0, 300), byId);
  registerList('dashboard_note', dataset.dashboardNotes, byId);
  registerList('daftar1_tendik', dataset.daftar1List, byId);
  registerList('daftar1_guru', dataset.daftar1GuruList, byId);
  registerList('daftar1_siswa', dataset.daftar1SiswaList, byId);
  registerList('profil_sekolah', dataset.profilSekolahList, byId);
  registerList('profil_guru', dataset.profilGuruList, byId);
  registerList('profil_tendik', dataset.profilTendikList, byId);

  for (const item of dataset.rapatList) {
    if (!item || !item.id?.trim()) continue;
    const recordId = `rapat::${item.id.trim()}`;
    const payload = item as unknown as Record<string, unknown>;
    map.set(`meta::${recordId}`, {
      entityType: 'meta',
      recordId,
      payload,
      sig: JSON.stringify(payload),
    });
  }

  const catPayload = dataset.categories as unknown as Record<string, unknown>;
  map.set('meta::categories', {
    entityType: 'meta',
    recordId: 'categories',
    payload: catPayload,
    sig: JSON.stringify(catPayload),
  });

  return map;
}

export function createAdminRowSnapshotSignatures(dataset: AdminRowDataset): Map<string, string> {
  const full = buildRowSignatureMap(dataset);
  const sigs = new Map<string, string>();
  full.forEach((value, key) => {
    sigs.set(key, value.sig);
  });
  return sigs;
}

export function createRemoteRowSignatures(
  remoteRows: RemoteAdminRecordRow[]
): Map<string, string> {
  const sigs = new Map<string, string>();
  for (const row of remoteRows) {
    const key = `${row.entityType}::${row.recordId}`;
    if (row.isDeleted) {
      sigs.delete(key);
    } else {
      sigs.set(key, JSON.stringify(row.payload ?? {}));
    }
  }
  return sigs;
}

export function hasAdminDatasetDiff(
  dataset: AdminRowDataset,
  previousSignatures: Map<string, string>
): boolean {
  const currentMap = buildRowSignatureMap(dataset);
  if (currentMap.size !== previousSignatures.size) return true;
  for (const [key, entry] of currentMap.entries()) {
    if (previousSignatures.get(key) !== entry.sig) return true;
  }
  for (const key of previousSignatures.keys()) {
    if (!currentMap.has(key)) return true;
  }
  return false;
}

export function getDatasetSignatureForRow(
  dataset: AdminRowDataset,
  entityType: AdminRowEntityType,
  recordId: string
): string | null {
  const cleanId = recordId.trim();
  if (!cleanId) return null;
  const byId = <T extends { id: string }>(items: T[]) =>
    items.find((item) => item.id.trim() === cleanId);
  const byNama = <T extends { nama: string }>(items: T[]) =>
    items.find((item) => item.nama.trim().toLowerCase() === cleanId);

  let found: unknown = null;
  switch (entityType) {
    case 'transaction':
      found = byId(dataset.transactions);
      break;
    case 'school':
      found = byNama(dataset.schools);
      break;
    case 'media':
      found = byNama(dataset.mediaList);
      break;
    case 'surat':
      found = byId(dataset.suratList);
      break;
    case 'agenda':
      found = byId(dataset.agendaList);
      break;
    case 'activity_log':
      found = byId(dataset.activityLogs);
      break;
    case 'dashboard_note':
      found = byId(dataset.dashboardNotes);
      break;
    case 'daftar1_tendik':
      found = byId(dataset.daftar1List);
      break;
    case 'daftar1_guru':
      found = byId(dataset.daftar1GuruList);
      break;
    case 'daftar1_siswa':
      found = byId(dataset.daftar1SiswaList);
      break;
    case 'profil_sekolah':
      found = byId(dataset.profilSekolahList);
      break;
    case 'profil_guru':
      found = byId(dataset.profilGuruList);
      break;
    case 'profil_tendik':
      found = byId(dataset.profilTendikList);
      break;
    case 'meta':
      if (cleanId === 'categories') {
        found = dataset.categories;
      } else if (cleanId.startsWith('rapat::')) {
        const rapatId = cleanId.slice('rapat::'.length);
        found = dataset.rapatList.find((item) => item.id.trim() === rapatId);
      }
      break;
  }
  return found ? JSON.stringify(found) : null;
}

export async function pushAdminRowDiff(params: {
  userId: string;
  dataset: AdminRowDataset;
  previousSignatures: Map<string, string>;
}): Promise<{
  available: boolean;
  upserted: number;
  deleted: number;
  nextSignatures: Map<string, string>;
  syncedAt: string;
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return {
      available: false,
      upserted: 0,
      deleted: 0,
      nextSignatures: params.previousSignatures,
      syncedAt: new Date().toISOString(),
    };
  }

  const currentMap = buildRowSignatureMap(params.dataset);
  const syncToken = getOrCreateDeviceSyncToken();
  const deviceLabel = getDeviceLabel();
  const nowIso = new Date().toISOString();
  const rowsToWrite: RawRowInput[] = [];
  let upserted = 0;
  let deleted = 0;

  currentMap.forEach((entry, key) => {
    const prevSig = params.previousSignatures.get(key);
    if (prevSig !== entry.sig) {
      rowsToWrite.push({
        owner_user_id: params.userId,
        entity_type: entry.entityType,
        record_id: entry.recordId,
        payload: entry.payload,
        is_deleted: false,
        device_label: deviceLabel,
        sync_token: syncToken,
        client_updated_at: nowIso,
      });
      upserted++;
    }
  });

  params.previousSignatures.forEach((_sig, key) => {
    if (!currentMap.has(key)) {
      const sepIdx = key.indexOf('::');
      if (sepIdx === -1) return;
      const entityType = key.slice(0, sepIdx) as AdminRowEntityType;
      const recordId = key.slice(sepIdx + 2);
      if (!entityType || !recordId || (entityType === 'meta' && recordId === 'categories')) return;
      rowsToWrite.push({
        owner_user_id: params.userId,
        entity_type: entityType,
        record_id: recordId,
        payload: {},
        is_deleted: true,
        device_label: deviceLabel,
        sync_token: syncToken,
        client_updated_at: nowIso,
      });
      deleted++;
    }
  });

  const nextSignatures = new Map<string, string>();
  currentMap.forEach((entry, key) => nextSignatures.set(key, entry.sig));

  if (rowsToWrite.length === 0) {
    return {
      available: true,
      upserted: 0,
      deleted: 0,
      nextSignatures,
      syncedAt: nowIso,
    };
  }

  for (let i = 0; i < rowsToWrite.length; i += UPSERT_CHUNK_SIZE) {
    const chunk = rowsToWrite.slice(i, i + UPSERT_CHUNK_SIZE);
    const { error } = await client
      .from(ADMIN_RECORDS_TABLE)
      .upsert(chunk, { onConflict: 'owner_user_id,entity_type,record_id' });

    if (error) {
      if (isMissingTableError(error)) {
        return {
          available: false,
          upserted: 0,
          deleted: 0,
          nextSignatures: params.previousSignatures,
          syncedAt: nowIso,
        };
      }
      throw new Error(translateSupabaseAuthError(error));
    }
  }

  return {
    available: true,
    upserted,
    deleted,
    nextSignatures,
    syncedAt: nowIso,
  };
}

export async function fetchAllAdminRows(userId: string): Promise<{
  available: boolean;
  rows: RemoteAdminRecordRow[];
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    return { available: false, rows: [] };
  }

  const allRows: RemoteAdminRecordRow[] = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await client
      .from(ADMIN_RECORDS_TABLE)
      .select(
        'owner_user_id, entity_type, record_id, payload, is_deleted, device_label, sync_token, client_updated_at, updated_at'
      )
      .eq('owner_user_id', userId)
      .order('client_updated_at', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      if (isMissingTableError(error)) {
        return { available: false, rows: [] };
      }
      throw new Error(translateSupabaseAuthError(error));
    }

    const batch = (data ?? [])
      .map((item) => mapRemoteRow(item as Record<string, unknown>))
      .filter((item): item is RemoteAdminRecordRow => item !== null);

    allRows.push(...batch);
    if ((data?.length ?? 0) < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return { available: true, rows: allRows };
}

export function mergeRemoteRowsIntoDataset(
  local: AdminRowDataset,
  remoteRows: RemoteAdminRecordRow[]
): AdminRowDataset {
  if (remoteRows.length === 0) return local;

  const mergeList = <T>(
    items: T[],
    entityType: AdminRowEntityType,
    getKey: (item: T) => string,
    isValidPayload: (payload: Record<string, unknown>) => boolean
  ): T[] => {
    const relevant = remoteRows.filter((r) => r.entityType === entityType);
    if (relevant.length === 0) return items;

    const map = new Map<string, T>();
    for (const item of items) {
      const k = getKey(item).trim();
      if (k) map.set(k, item);
    }
    for (const row of relevant) {
      if (row.isDeleted) {
        map.delete(row.recordId);
      } else if (row.payload && isValidPayload(row.payload)) {
        map.set(row.recordId, row.payload as unknown as T);
      }
    }
    return Array.from(map.values());
  };

  const byId = <T extends { id: string }>(item: T) => item.id;
  const byNama = <T extends { nama: string }>(item: T) => item.nama.trim().toLowerCase();
  const hasId = (p: Record<string, unknown>) => typeof p.id === 'string' && p.id.trim().length > 0;
  const hasNama = (p: Record<string, unknown>) => typeof p.nama === 'string' && p.nama.trim().length > 0;

  let nextCategories = local.categories;
  const catRow = remoteRows.find(
    (r) => r.entityType === 'meta' && r.recordId === 'categories' && !r.isDeleted
  );
  if (catRow && Array.isArray(catRow.payload.masuk) && Array.isArray(catRow.payload.keluar)) {
    nextCategories = catRow.payload as unknown as CategoryConfig;
  }

  let nextRapatList = local.rapatList;
  const rapatRows = remoteRows.filter(
    (r) => r.entityType === 'meta' && r.recordId.startsWith('rapat::')
  );
  if (rapatRows.length > 0) {
    const map = new Map<string, RapatItem>();
    for (const item of local.rapatList) {
      const k = item.id.trim();
      if (k) map.set(k, item);
    }
    for (const row of rapatRows) {
      const rapatId = row.recordId.slice('rapat::'.length).trim();
      if (!rapatId) continue;
      if (row.isDeleted) {
        map.delete(rapatId);
      } else if (row.payload) {
        const normalized = normalizeRapatItem(row.payload);
        if (normalized) map.set(rapatId, normalized);
      }
    }
    nextRapatList = Array.from(map.values());
  }

  return {
    transactions: mergeList(local.transactions, 'transaction', byId, hasId),
    categories: nextCategories,
    schools: mergeList(local.schools, 'school', byNama, hasNama),
    mediaList: mergeList(local.mediaList, 'media', byNama, hasNama),
    suratList: mergeList(local.suratList, 'surat', byId, hasId),
    rapatList: nextRapatList,
    daftar1List: mergeList(local.daftar1List, 'daftar1_tendik', byId, hasId),
    daftar1SiswaList: mergeList(local.daftar1SiswaList, 'daftar1_siswa', byId, hasId),
    daftar1GuruList: mergeList(local.daftar1GuruList, 'daftar1_guru', byId, hasId),
    profilSekolahList: mergeList(local.profilSekolahList, 'profil_sekolah', byId, hasId),
    profilGuruList: mergeList(local.profilGuruList, 'profil_guru', byId, hasId),
    profilTendikList: mergeList(local.profilTendikList, 'profil_tendik', byId, hasId),
    agendaList: mergeList(local.agendaList, 'agenda', byId, hasId),
    activityLogs: mergeList(local.activityLogs, 'activity_log', byId, hasId).slice(0, 1000),
    dashboardNotes: mergeList(local.dashboardNotes, 'dashboard_note', byId, hasId),
  };
}

export function subscribeAdminRowsRealtime(
  userId: string,
  onRemoteRow: (row: RemoteAdminRecordRow) => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const localToken = getOrCreateDeviceSyncToken();
  const channel = client
    .channel(`cloud-admin-rows-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: ADMIN_RECORDS_TABLE,
        filter: `owner_user_id=eq.${userId}`,
      },
      (payload) => {
        const raw = (payload.new ?? null) as Record<string, unknown> | null;
        if (!raw) return;
        const mapped = mapRemoteRow(raw);
        if (!mapped) return;
        if (mapped.syncToken && mapped.syncToken === localToken) return;
        onRemoteRow(mapped);
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
