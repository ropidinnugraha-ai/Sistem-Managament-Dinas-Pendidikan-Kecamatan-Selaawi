import { useCallback, useEffect, useRef } from 'react';
import {
  createAdminRowSnapshotSignatures,
  createRemoteRowSignatures,
  fetchAllAdminRows,
  getDatasetSignatureForRow,
  hasAdminDatasetDiff,
  mergeRemoteRowsIntoDataset,
  pushAdminRowDiff,
  subscribeAdminRowsRealtime,
  type AdminRowDataset,
  type RemoteAdminRecordRow,
} from '../utils/adminRowSync';
import {
  clearAdminOfflineDirty,
  getAdminOfflineDirty,
  isLikelyNetworkError,
  markAdminOfflineDirty,
} from '../utils/offlineSyncQueue';
import { getLastLocalMutationAt, markLocalMutationNow } from '../utils/supabaseSync';

interface UseAdminRowSyncOptions {
  enabled: boolean;
  dbHydrated: boolean;
  backupHydrated: boolean;
  backupPulledAt?: string | null;
  cloudUserId: string | null;
  dataset: AdminRowDataset;
  onApplyMergedDataset: (merged: AdminRowDataset) => void;
  onApplySingleRemoteRow: (row: RemoteAdminRecordRow) => void;
  onSynced?: (syncedAt: string) => void;
  onSyncError?: (message: string | null) => void;
  onSyncingChange?: (syncing: boolean) => void;
}

export function useAdminRowSync({
  enabled,
  dbHydrated,
  backupHydrated,
  backupPulledAt = null,
  cloudUserId,
  dataset,
  onApplyMergedDataset,
  onApplySingleRemoteRow,
  onSynced,
  onSyncError,
  onSyncingChange,
}: UseAdminRowSyncOptions) {
  const datasetRef = useRef(dataset);
  datasetRef.current = dataset;

  const backupPulledAtRef = useRef(backupPulledAt);
  backupPulledAtRef.current = backupPulledAt;

  const signaturesRef = useRef<Map<string, string>>(new Map());
  const rowSyncAvailableRef = useRef<boolean | null>(null);
  const hydratedForUserRef = useRef<string | null>(null);
  const suppressPushUntilRef = useRef<number>(0);
  const hasPendingRowPushRef = useRef<boolean>(false);

  const onApplyMergedRef = useRef(onApplyMergedDataset);
  onApplyMergedRef.current = onApplyMergedDataset;
  const onApplySingleRef = useRef(onApplySingleRemoteRow);
  onApplySingleRef.current = onApplySingleRemoteRow;
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;
  const onSyncErrorRef = useRef(onSyncError);
  onSyncErrorRef.current = onSyncError;
  const onSyncingRef = useRef(onSyncingChange);
  onSyncingRef.current = onSyncingChange;

  // Reset per-user refs when user changes or logs out
  useEffect(() => {
    if (!enabled || !cloudUserId) {
      hydratedForUserRef.current = null;
      rowSyncAvailableRef.current = null;
      signaturesRef.current = new Map();
      hasPendingRowPushRef.current = false;
    }
  }, [enabled, cloudUserId]);

  // Initial row-level hydration & Realtime subscription (runs after backup hydration resolves)
  useEffect(() => {
    if (!enabled || !dbHydrated || !backupHydrated || !cloudUserId) return;
    if (hydratedForUserRef.current === cloudUserId) return;

    let active = true;
    void (async () => {
      try {
        const res = await fetchAllAdminRows(cloudUserId);
        if (!active) return;

        if (!res.available) {
          rowSyncAvailableRef.current = false;
          return;
        }

        rowSyncAvailableRef.current = true;
        const localData = datasetRef.current;
        const hasPendingOffline = Boolean(getAdminOfflineDirty(cloudUserId)?.dirty);

        if (res.rows.length === 0) {
          // One-time initial seed of local rows into cloud_admin_records
          if (!hasPendingOffline && (typeof navigator === 'undefined' || navigator.onLine)) {
            onSyncingRef.current?.(true);
            const seeded = await pushAdminRowDiff({
              userId: cloudUserId,
              dataset: localData,
              previousSignatures: new Map(),
            });
            if (!active) return;
            if (seeded.available) {
              signaturesRef.current = seeded.nextSignatures;
              hasPendingRowPushRef.current = false;
              clearAdminOfflineDirty(cloudUserId);
              onSyncedRef.current?.(seeded.syncedAt);
            }
          } else {
            signaturesRef.current = new Map();
          }
        } else {
          const maxRemoteRowMs = res.rows.reduce(
            (max, row) => Math.max(max, Date.parse(row.clientUpdatedAt) || 0),
            0
          );
          const localMutationIso = getLastLocalMutationAt();
          const localMutationMs = localMutationIso ? Date.parse(localMutationIso) || 0 : 0;
          const backupPulledMs = backupPulledAtRef.current
            ? Date.parse(backupPulledAtRef.current) || 0
            : 0;
          const localOrBackupNewer =
            Math.max(localMutationMs, backupPulledMs) > maxRemoteRowMs;

          if (hasPendingOffline || localOrBackupNewer) {
            // Preserve newer local IndexedDB or freshly restored backup data; push diffs to cloud_admin_records
            const remoteSigs = createRemoteRowSignatures(res.rows);
            signaturesRef.current = remoteSigs;
            if (
              !hasPendingOffline &&
              (typeof navigator === 'undefined' || navigator.onLine)
            ) {
              onSyncingRef.current?.(true);
              const pushed = await pushAdminRowDiff({
                userId: cloudUserId,
                dataset: datasetRef.current,
                previousSignatures: remoteSigs,
              });
              if (!active) return;
              if (pushed.available) {
                signaturesRef.current = pushed.nextSignatures;
                hasPendingRowPushRef.current = false;
                if (pushed.upserted > 0 || pushed.deleted > 0) {
                  onSyncedRef.current?.(pushed.syncedAt);
                }
              }
            }
          } else {
            // Remote rows are newer or equal: merge without wiping newer local items
            const merged = mergeRemoteRowsIntoDataset(localData, res.rows);
            signaturesRef.current = createAdminRowSnapshotSignatures(merged);
            hasPendingRowPushRef.current = false;
            suppressPushUntilRef.current = Date.now() + 1200;
            onApplyMergedRef.current(merged);
            const latestStamp = res.rows[res.rows.length - 1]?.clientUpdatedAt;
            if (latestStamp) {
              onSyncedRef.current?.(latestStamp);
            }
          }
        }

        hydratedForUserRef.current = cloudUserId;
      } catch (err) {
        if (!active) return;
        if (isLikelyNetworkError(err)) {
          // Keep silent so offline fallback works naturally
          return;
        }
        onSyncErrorRef.current?.(
          err instanceof Error ? err.message : 'Gagal memuat sinkronisasi per baris.'
        );
      } finally {
        if (active) {
          onSyncingRef.current?.(false);
        }
      }
    })();

    const unsubscribe = subscribeAdminRowsRealtime(cloudUserId, (row) => {
      if (!active) return;
      if (rowSyncAvailableRef.current !== true) return;
      if (getAdminOfflineDirty(cloudUserId)?.dirty) return;

      const key = `${row.entityType}::${row.recordId}`;
      if (hasPendingRowPushRef.current) {
        const currentLocalSig = getDatasetSignatureForRow(
          datasetRef.current,
          row.entityType,
          row.recordId
        );
        const syncedSig = signaturesRef.current.get(key) ?? null;
        if (currentLocalSig !== syncedSig) {
          // Skip overwriting a record with unsaved local edits
          return;
        }
      }

      const localMutationIso = getLastLocalMutationAt();
      const localMutationMs = localMutationIso ? Date.parse(localMutationIso) || 0 : 0;
      const remoteRowMs = Date.parse(row.clientUpdatedAt) || 0;
      if (hasPendingRowPushRef.current && remoteRowMs <= localMutationMs) {
        return;
      }

      if (row.isDeleted) {
        signaturesRef.current.delete(key);
      } else {
        signaturesRef.current.set(key, JSON.stringify(row.payload));
      }

      suppressPushUntilRef.current = Date.now() + 1000;
      onApplySingleRef.current(row);
      onSyncedRef.current?.(row.clientUpdatedAt);
      onSyncErrorRef.current?.(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [enabled, dbHydrated, backupHydrated, cloudUserId]);

  // Debounced per-row diff push whenever Admin local data mutates
  useEffect(() => {
    if (!enabled || !dbHydrated || !backupHydrated || !cloudUserId) return;
    if (hydratedForUserRef.current !== cloudUserId) return;
    if (rowSyncAvailableRef.current !== true) return;

    const currentDataset = datasetRef.current;
    const hasDiff = hasAdminDatasetDiff(currentDataset, signaturesRef.current);
    if (!hasDiff) {
      hasPendingRowPushRef.current = false;
      return;
    }

    // signaturesRef is already aligned with remote apply, so any diff here is a real local mutation
    hasPendingRowPushRef.current = true;
    markLocalMutationNow();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      markAdminOfflineDirty(cloudUserId);
      return;
    }

    const delayMs = Math.max(1500, suppressPushUntilRef.current - Date.now() + 150);

    const timer = window.setTimeout(() => {
      if (rowSyncAvailableRef.current !== true) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        markAdminOfflineDirty(cloudUserId);
        return;
      }

      void pushAdminRowDiff({
        userId: cloudUserId,
        dataset: datasetRef.current,
        previousSignatures: signaturesRef.current,
      })
        .then((res) => {
          if (!res.available) {
            rowSyncAvailableRef.current = false;
            hasPendingRowPushRef.current = false;
            return;
          }
          signaturesRef.current = res.nextSignatures;
          hasPendingRowPushRef.current = false;
          if (res.upserted > 0 || res.deleted > 0) {
            clearAdminOfflineDirty(cloudUserId);
            onSyncedRef.current?.(res.syncedAt);
            onSyncErrorRef.current?.(null);
          }
        })
        .catch((err) => {
          if (isLikelyNetworkError(err)) {
            markAdminOfflineDirty(cloudUserId);
          } else {
            onSyncErrorRef.current?.(
              err instanceof Error ? err.message : 'Gagal mengirim perubahan per baris.'
            );
          }
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    enabled,
    dbHydrated,
    backupHydrated,
    cloudUserId,
    dataset.transactions,
    dataset.categories,
    dataset.schools,
    dataset.mediaList,
    dataset.suratList,
    dataset.rapatList,
    dataset.daftar1List,
    dataset.daftar1SiswaList,
    dataset.daftar1GuruList,
    dataset.profilSekolahList,
    dataset.profilGuruList,
    dataset.profilTendikList,
    dataset.agendaList,
    dataset.activityLogs,
    dataset.dashboardNotes,
  ]);

  const pushRowDiffNow = useCallback(async (): Promise<{
    handled: boolean;
    upserted: number;
    deleted: number;
    syncedAt: string;
  }> => {
    if (!enabled || !cloudUserId) {
      return { handled: false, upserted: 0, deleted: 0, syncedAt: '' };
    }
    const res = await pushAdminRowDiff({
      userId: cloudUserId,
      dataset: datasetRef.current,
      previousSignatures: signaturesRef.current,
    });
    if (!res.available) {
      rowSyncAvailableRef.current = false;
      hasPendingRowPushRef.current = false;
      return { handled: false, upserted: 0, deleted: 0, syncedAt: res.syncedAt };
    }
    rowSyncAvailableRef.current = true;
    hydratedForUserRef.current = cloudUserId;
    signaturesRef.current = res.nextSignatures;
    hasPendingRowPushRef.current = false;
    clearAdminOfflineDirty(cloudUserId);
    onSyncedRef.current?.(res.syncedAt);
    return {
      handled: true,
      upserted: res.upserted,
      deleted: res.deleted,
      syncedAt: res.syncedAt,
    };
  }, [enabled, cloudUserId]);

  return {
    pushRowDiffNow,
  };
}
