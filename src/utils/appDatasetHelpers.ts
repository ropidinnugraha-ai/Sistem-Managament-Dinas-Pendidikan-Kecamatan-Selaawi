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
import type { AdminRowDataset, RemoteAdminRecordRow } from './adminRowSync';

export interface AdminDatasetSetters {
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  setCategories: React.Dispatch<React.SetStateAction<CategoryConfig>>;
  setSchools: React.Dispatch<React.SetStateAction<SchoolItem[]>>;
  setMediaList: React.Dispatch<React.SetStateAction<MediaItem[]>>;
  setSuratList: React.Dispatch<React.SetStateAction<SuratItem[]>>;
  setRapatList: React.Dispatch<React.SetStateAction<RapatItem[]>>;
  setDaftar1List: React.Dispatch<React.SetStateAction<Daftar1Item[]>>;
  setDaftar1SiswaList: React.Dispatch<React.SetStateAction<Daftar1SiswaItem[]>>;
  setDaftar1GuruList: React.Dispatch<React.SetStateAction<Daftar1GuruItem[]>>;
  setProfilSekolahList: React.Dispatch<React.SetStateAction<ProfilSekolahItem[]>>;
  setProfilGuruList: React.Dispatch<React.SetStateAction<ProfilGuruItem[]>>;
  setProfilTendikList: React.Dispatch<React.SetStateAction<ProfilTendikItem[]>>;
  setAgendaList: React.Dispatch<React.SetStateAction<AgendaItem[]>>;
  setActivityLogs: React.Dispatch<React.SetStateAction<ActivityLogItem[]>>;
  setDashboardNotes: React.Dispatch<React.SetStateAction<DashboardNoteItem[]>>;
}

function upsertOrRemoveById<T extends { id: string }>(
  prev: T[],
  recordId: string,
  payload: Record<string, unknown>,
  isDeleted: boolean
): T[] {
  if (isDeleted) {
    return prev.filter((item) => item.id !== recordId);
  }
  const incoming = payload as unknown as T;
  if (!incoming || typeof incoming.id !== 'string') return prev;
  const idx = prev.findIndex((item) => item.id === recordId);
  if (idx === -1) {
    return [incoming, ...prev];
  }
  const next = prev.slice();
  next[idx] = incoming;
  return next;
}

function upsertOrRemoveByNama<T extends { nama: string }>(
  prev: T[],
  recordId: string,
  payload: Record<string, unknown>,
  isDeleted: boolean
): T[] {
  const key = recordId.trim().toLowerCase();
  if (isDeleted) {
    return prev.filter((item) => item.nama.trim().toLowerCase() !== key);
  }
  const incoming = payload as unknown as T;
  if (!incoming || typeof incoming.nama !== 'string' || !incoming.nama.trim()) return prev;
  const idx = prev.findIndex((item) => item.nama.trim().toLowerCase() === key);
  if (idx === -1) {
    return [...prev, incoming];
  }
  const next = prev.slice();
  next[idx] = incoming;
  return next;
}

export function applyMergedAdminDataset(
  merged: AdminRowDataset,
  setters: AdminDatasetSetters
): void {
  setters.setTransactions(merged.transactions);
  setters.setCategories(merged.categories);
  setters.setSchools(merged.schools);
  setters.setMediaList(merged.mediaList);
  setters.setSuratList(merged.suratList);
  setters.setRapatList(merged.rapatList);
  setters.setDaftar1List(merged.daftar1List);
  setters.setDaftar1SiswaList(merged.daftar1SiswaList);
  setters.setDaftar1GuruList(merged.daftar1GuruList);
  setters.setProfilSekolahList(merged.profilSekolahList);
  setters.setProfilGuruList(merged.profilGuruList);
  setters.setProfilTendikList(merged.profilTendikList);
  setters.setAgendaList(merged.agendaList);
  setters.setActivityLogs(merged.activityLogs);
  setters.setDashboardNotes(merged.dashboardNotes);
}

export function applySingleRemoteAdminRow(
  row: RemoteAdminRecordRow,
  setters: AdminDatasetSetters
): void {
  switch (row.entityType) {
    case 'transaction':
      setters.setTransactions((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'school':
      setters.setSchools((prev) =>
        upsertOrRemoveByNama(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'media':
      setters.setMediaList((prev) =>
        upsertOrRemoveByNama(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'surat':
      setters.setSuratList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'agenda':
      setters.setAgendaList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'activity_log':
      setters.setActivityLogs((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted).slice(0, 1000)
      );
      break;
    case 'dashboard_note':
      setters.setDashboardNotes((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'daftar1_tendik':
      setters.setDaftar1List((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'daftar1_guru':
      setters.setDaftar1GuruList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'daftar1_siswa':
      setters.setDaftar1SiswaList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'profil_sekolah':
      setters.setProfilSekolahList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'profil_guru':
      setters.setProfilGuruList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'profil_tendik':
      setters.setProfilTendikList((prev) =>
        upsertOrRemoveById(prev, row.recordId, row.payload, row.isDeleted)
      );
      break;
    case 'meta':
      if (
        row.recordId === 'categories' &&
        !row.isDeleted &&
        Array.isArray(row.payload.masuk) &&
        Array.isArray(row.payload.keluar)
      ) {
        setters.setCategories(row.payload as unknown as CategoryConfig);
      } else if (row.recordId.startsWith('rapat::')) {
        const rapatId = row.recordId.slice('rapat::'.length).trim();
        if (!rapatId) break;
        if (row.isDeleted) {
          setters.setRapatList((prev) => prev.filter((item) => item.id !== rapatId));
        } else {
          const normalized = normalizeRapatItem(row.payload);
          if (normalized) {
            setters.setRapatList((prev) =>
              upsertOrRemoveById(
                prev,
                rapatId,
                normalized as unknown as Record<string, unknown>,
                false
              )
            );
          }
        }
      }
      break;
  }
}
