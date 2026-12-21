export const OFFLINE_QUEUE_UPDATED_EVENT = 'sima-offline-queue-updated';
const OFFLINE_REQUESTS_KEY_PREFIX = 'sima_selaawi_offline_requests_v1_';
const OFFLINE_ADMIN_DIRTY_KEY_PREFIX = 'sima_selaawi_offline_admin_dirty_v1_';
export const OFFLINE_REQUEST_ID_PREFIX = 'offline-req-';

export type OfflineApprovalEntityType =
  | 'profil_sekolah'
  | 'profil_guru'
  | 'profil_tendik'
  | 'daftar1_siswa'
  | 'daftar1_guru'
  | 'daftar1_tendik';

export type OfflineApprovalActionType = 'create' | 'update' | 'delete';

export interface QueuedSchoolRequest {
  queueId: string;
  userId: string;
  email: string;
  schoolKey: string;
  schoolName: string;
  entityType: OfflineApprovalEntityType;
  action: OfflineApprovalActionType;
  recordId: string;
  targetLabel: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  queuedAt: string;
}

export interface AdminOfflineDirtyState {
  dirty: boolean;
  updatedAt: string;
  count: number;
}

function emitQueueUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OFFLINE_QUEUE_UPDATED_EVENT));
  }
}

export function isOfflineQueuedRequestId(id: string): boolean {
  return typeof id === 'string' && id.startsWith(OFFLINE_REQUEST_ID_PREFIX);
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  const message =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
        ? err.toLowerCase()
        : '';
  if (!message) return false;
  return (
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('network request failed') ||
    message.includes('load failed') ||
    message.includes('err_internet_disconnected') ||
    message.includes('err_name_not_resolved') ||
    message.includes('fetch') && message.includes('network')
  );
}

function getRequestsStorageKey(userId: string): string {
  return `${OFFLINE_REQUESTS_KEY_PREFIX}${userId.trim()}`;
}

function getAdminDirtyStorageKey(userId: string): string {
  return `${OFFLINE_ADMIN_DIRTY_KEY_PREFIX}${userId.trim()}`;
}

export function listOfflineRequests(userId: string | null | undefined): QueuedSchoolRequest[] {
  const cleanId = (userId ?? '').trim();
  if (!cleanId || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getRequestsStorageKey(cleanId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QueuedSchoolRequest =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.queueId === 'string' &&
        typeof item.schoolName === 'string' &&
        typeof item.entityType === 'string'
    );
  } catch {
    return [];
  }
}

function writeOfflineRequests(userId: string, items: QueuedSchoolRequest[]): void {
  const cleanId = userId.trim();
  if (!cleanId || typeof localStorage === 'undefined') return;
  try {
    if (items.length === 0) {
      localStorage.removeItem(getRequestsStorageKey(cleanId));
    } else {
      localStorage.setItem(getRequestsStorageKey(cleanId), JSON.stringify(items));
    }
    emitQueueUpdated();
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineRequest(
  userId: string,
  params: Omit<QueuedSchoolRequest, 'queueId' | 'userId' | 'queuedAt'>
): QueuedSchoolRequest {
  const cleanId = userId.trim();
  const entry: QueuedSchoolRequest = {
    ...params,
    queueId: `${OFFLINE_REQUEST_ID_PREFIX}${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    userId: cleanId,
    queuedAt: new Date().toISOString(),
  };
  const current = listOfflineRequests(cleanId);
  writeOfflineRequests(cleanId, [entry, ...current]);
  return entry;
}

export function removeOfflineRequest(userId: string | null | undefined, queueId: string): void {
  const cleanId = (userId ?? '').trim();
  if (!cleanId) return;
  const current = listOfflineRequests(cleanId);
  const next = current.filter((item) => item.queueId !== queueId);
  if (next.length !== current.length) {
    writeOfflineRequests(cleanId, next);
  }
}

export function getOfflineRequestCount(userId: string | null | undefined): number {
  return listOfflineRequests(userId).length;
}

export function getAdminOfflineDirty(
  userId: string | null | undefined
): AdminOfflineDirtyState | null {
  const cleanId = (userId ?? '').trim();
  if (!cleanId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(getAdminDirtyStorageKey(cleanId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminOfflineDirtyState>;
    if (!parsed?.dirty) return null;
    return {
      dirty: true,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      count: typeof parsed.count === 'number' && parsed.count > 0 ? parsed.count : 1,
    };
  } catch {
    return null;
  }
}

export function markAdminOfflineDirty(userId: string | null | undefined): void {
  const cleanId = (userId ?? '').trim();
  if (!cleanId || typeof localStorage === 'undefined') return;
  try {
    const prev = getAdminOfflineDirty(cleanId);
    const next: AdminOfflineDirtyState = {
      dirty: true,
      updatedAt: new Date().toISOString(),
      count: (prev?.count ?? 0) + 1,
    };
    localStorage.setItem(getAdminDirtyStorageKey(cleanId), JSON.stringify(next));
    emitQueueUpdated();
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAdminOfflineDirty(userId: string | null | undefined): void {
  const cleanId = (userId ?? '').trim();
  if (!cleanId || typeof localStorage === 'undefined') return;
  try {
    if (localStorage.getItem(getAdminDirtyStorageKey(cleanId)) !== null) {
      localStorage.removeItem(getAdminDirtyStorageKey(cleanId));
      emitQueueUpdated();
    }
  } catch {
    // Ignore storage errors
  }
}
