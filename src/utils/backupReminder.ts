export const BACKUP_REMINDER_META_KEY = 'catatan_keuangan_backup_meta_v1';

export type BackupReminderIntervalDays = 0 | 3 | 7 | 14 | 30;

export interface BackupReminderMeta {
  lastManualBackupAt: string | null;
  intervalDays: BackupReminderIntervalDays;
  snoozedUntil: string | null;
}

export interface LocalStorageUsageStats {
  usedBytes: number;
  usedKb: number;
  quotaBytes: number;
  quotaKb: number;
  percent: number;
  isWarning: boolean;
  isCritical: boolean;
}

export interface BackupReminderEvaluation {
  isOverdue: boolean;
  isStorageHigh: boolean;
  shouldShowBanner: boolean;
  isSnoozed: boolean;
  daysSinceLastBackup: number | null;
  lastBackupAt: string | null;
  intervalDays: BackupReminderIntervalDays;
  storage: LocalStorageUsageStats;
}

const DEFAULT_META: BackupReminderMeta = {
  lastManualBackupAt: null,
  intervalDays: 7,
  snoozedUntil: null,
};

const VALID_INTERVALS = new Set<number>([0, 3, 7, 14, 30]);

export function loadBackupReminderMeta(): BackupReminderMeta {
  try {
    const raw = localStorage.getItem(BACKUP_REMINDER_META_KEY);
    if (!raw) return { ...DEFAULT_META };
    const parsed = JSON.parse(raw) as Partial<BackupReminderMeta> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_META };
    const interval = VALID_INTERVALS.has(Number(parsed.intervalDays))
      ? (Number(parsed.intervalDays) as BackupReminderIntervalDays)
      : 7;
    return {
      lastManualBackupAt:
        typeof parsed.lastManualBackupAt === 'string' && parsed.lastManualBackupAt
          ? parsed.lastManualBackupAt
          : null,
      intervalDays: interval,
      snoozedUntil:
        typeof parsed.snoozedUntil === 'string' && parsed.snoozedUntil
          ? parsed.snoozedUntil
          : null,
    };
  } catch {
    return { ...DEFAULT_META };
  }
}

export function saveBackupReminderMeta(meta: BackupReminderMeta): BackupReminderMeta {
  try {
    localStorage.setItem(BACKUP_REMINDER_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota issues
  }
  return meta;
}

export function recordManualBackupNow(): BackupReminderMeta {
  const current = loadBackupReminderMeta();
  const next: BackupReminderMeta = {
    ...current,
    lastManualBackupAt: new Date().toISOString(),
    snoozedUntil: null,
  };
  return saveBackupReminderMeta(next);
}

export function updateBackupReminderInterval(
  intervalDays: BackupReminderIntervalDays
): BackupReminderMeta {
  const current = loadBackupReminderMeta();
  return saveBackupReminderMeta({
    ...current,
    intervalDays,
    snoozedUntil: intervalDays === 0 ? null : current.snoozedUntil,
  });
}

export function snoozeBackupReminderHours(hours: number = 24): BackupReminderMeta {
  const current = loadBackupReminderMeta();
  const until = new Date(Date.now() + hours * 3600 * 1000).toISOString();
  return saveBackupReminderMeta({
    ...current,
    snoozedUntil: until,
  });
}

export function getLocalStorageUsageStats(): LocalStorageUsageStats {
  const quotaBytes = 5 * 1024 * 1024; // ~5 MB per-origin browser estimate
  let usedBytes = 0;
  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const val = localStorage.getItem(key) ?? '';
        // UTF-16 consumes 2 bytes per JS string character in browser storage quotas
        usedBytes += (key.length + val.length) * 2;
      }
    }
  } catch {
    usedBytes = 0;
  }

  const percent = Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10);
  return {
    usedBytes,
    usedKb: Math.round(usedBytes / 1024),
    quotaBytes,
    quotaKb: Math.round(quotaBytes / 1024),
    percent,
    isWarning: percent >= 70,
    isCritical: percent >= 85,
  };
}

export const CLOUD_BACKUP_PREFS_KEY = 'catatan_keuangan_cloud_backup_prefs_v1';

export interface CloudBackupPrefs {
  autoBackupEnabled: boolean;
  lastCloudBackupAt: string | null;
}

const DEFAULT_CLOUD_BACKUP_PREFS: CloudBackupPrefs = {
  autoBackupEnabled: true,
  lastCloudBackupAt: null,
};

export function loadCloudBackupPrefs(): CloudBackupPrefs {
  try {
    const raw = localStorage.getItem(CLOUD_BACKUP_PREFS_KEY);
    if (!raw) return { ...DEFAULT_CLOUD_BACKUP_PREFS };
    const parsed = JSON.parse(raw) as Partial<CloudBackupPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_CLOUD_BACKUP_PREFS };
    return {
      autoBackupEnabled: parsed.autoBackupEnabled !== false,
      lastCloudBackupAt:
        typeof parsed.lastCloudBackupAt === 'string' && parsed.lastCloudBackupAt
          ? parsed.lastCloudBackupAt
          : null,
    };
  } catch {
    return { ...DEFAULT_CLOUD_BACKUP_PREFS };
  }
}

export function saveCloudBackupPrefs(prefs: CloudBackupPrefs): CloudBackupPrefs {
  try {
    localStorage.setItem(CLOUD_BACKUP_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
  return prefs;
}

export function evaluateBackupReminder(
  meta: BackupReminderMeta,
  lastFileSyncAt: string | null,
  totalRecordsCount: number,
  lastCloudBackupAt: string | null = null
): BackupReminderEvaluation {
  const storage = getLocalStorageUsageStats();
  const candidates = [meta.lastManualBackupAt, lastFileSyncAt, lastCloudBackupAt]
    .filter((v): v is string => Boolean(v))
    .map((v) => new Date(v).getTime())
    .filter((t) => Number.isFinite(t));

  const latestMs = candidates.length > 0 ? Math.max(...candidates) : null;
  const lastBackupAt = latestMs !== null ? new Date(latestMs).toISOString() : null;
  const daysSinceLastBackup =
    latestMs !== null
      ? Math.max(0, Math.floor((Date.now() - latestMs) / (1000 * 60 * 60 * 24)))
      : null;

  const snoozedMs = meta.snoozedUntil ? new Date(meta.snoozedUntil).getTime() : 0;
  const isSnoozed = Number.isFinite(snoozedMs) && snoozedMs > Date.now();

  const isOverdue =
    meta.intervalDays > 0 &&
    totalRecordsCount > 0 &&
    (daysSinceLastBackup === null || daysSinceLastBackup >= meta.intervalDays);

  const isStorageHigh = storage.isWarning;
  const shouldShowBanner = !isSnoozed && (isOverdue || isStorageHigh);

  return {
    isOverdue,
    isStorageHigh,
    shouldShowBanner,
    isSnoozed,
    daysSinceLastBackup,
    lastBackupAt,
    intervalDays: meta.intervalDays,
    storage,
  };
}
