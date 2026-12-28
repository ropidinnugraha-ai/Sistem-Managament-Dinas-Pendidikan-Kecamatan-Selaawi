import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { extractSupabaseErrorDetails } from './supabaseSync';

export const DAFTAR1_TEMPLATE_TABLE = 'cloud_daftar1_templates';
export const DAFTAR1_TEMPLATE_RECORD_ID = 'active';
export const MAX_DAFTAR1_TEMPLATE_BYTES = 5 * 1024 * 1024; // 5 MB

const IDB_NAME = 'SiMaDaftar1TemplateDB';
const IDB_VERSION = 1;
const IDB_STORE = 'templates';
const LOCAL_KEY = 'active';

export interface StoredDaftar1Template {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64: string;
  sheetNames: string[];
  uploadedAt: string;
  uploadedByEmail: string;
  source: 'cloud' | 'local';
}

export interface SaveDaftar1TemplateResult {
  template: StoredDaftar1Template;
  cloudSynced: boolean;
  cloudWarning?: string;
}

export interface ClearDaftar1TemplateResult {
  cloudDeleted: boolean;
  cloudWarning?: string;
}

let memoryFallback: StoredDaftar1Template | null = null;

function isMissingTableError(err: unknown): boolean {
  const { rawMessage, code } = extractSupabaseErrorDetails(err);
  const lower = rawMessage.toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    lower.includes('does not exist') ||
    lower.includes('schema cache')
  );
}

export function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const buf = Buffer.from(base64, 'base64');
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

function openTemplateDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia.'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka penyimpanan template.'));
  });
}

async function readLocalTemplate(): Promise<StoredDaftar1Template | null> {
  if (typeof indexedDB === 'undefined') return memoryFallback;
  try {
    const db = await openTemplateDb();
    return await new Promise<StoredDaftar1Template | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(LOCAL_KEY);
      req.onsuccess = () => resolve((req.result as StoredDaftar1Template | undefined) ?? null);
      req.onerror = () => resolve(memoryFallback);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return memoryFallback;
  }
}

async function writeLocalTemplate(template: StoredDaftar1Template): Promise<void> {
  memoryFallback = template;
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openTemplateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put({ ...template, id: LOCAL_KEY });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Gagal menyimpan template di perangkat ini.'));
      };
    });
  } catch {
    // Keep memoryFallback when IndexedDB is unavailable/blocked
  }
}

async function deleteLocalTemplate(): Promise<void> {
  memoryFallback = null;
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openTemplateDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(LOCAL_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore IDB delete errors
  }
}

interface CloudTemplateRow {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  file_base64: string;
  sheet_names: string[] | null;
  uploaded_at: string;
  uploaded_by_email: string;
}

export async function readActiveDaftar1Template(): Promise<StoredDaftar1Template | null> {
  if (isSupabaseConfigured()) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client
          .from(DAFTAR1_TEMPLATE_TABLE)
          .select(
            'id, file_name, mime_type, size_bytes, file_base64, sheet_names, uploaded_at, uploaded_by_email'
          )
          .eq('id', DAFTAR1_TEMPLATE_RECORD_ID)
          .maybeSingle<CloudTemplateRow>();

        if (!error && data?.file_base64) {
          const cloudTemplate: StoredDaftar1Template = {
            id: LOCAL_KEY,
            fileName: data.file_name || 'format-daftar-1.xlsx',
            mimeType:
              data.mime_type ||
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            sizeBytes: Number(data.size_bytes) || 0,
            base64: data.file_base64,
            sheetNames: Array.isArray(data.sheet_names) ? data.sheet_names : [],
            uploadedAt: data.uploaded_at || new Date().toISOString(),
            uploadedByEmail: data.uploaded_by_email || '',
            source: 'cloud',
          };
          await writeLocalTemplate(cloudTemplate);
          return cloudTemplate;
        }
      } catch {
        // Fall through to local cache
      }
    }
  }

  return readLocalTemplate();
}

export async function saveDaftar1Template(params: {
  fileName: string;
  mimeType: string;
  buffer: ArrayBuffer;
  sheetNames: string[];
  uploadedByEmail?: string;
}): Promise<SaveDaftar1TemplateResult> {
  if (params.buffer.byteLength > MAX_DAFTAR1_TEMPLATE_BYTES) {
    throw new Error('Ukuran file template maksimal 5 MB.');
  }

  const base64 = arrayBufferToBase64(params.buffer);
  const nowIso = new Date().toISOString();
  const baseTemplate: StoredDaftar1Template = {
    id: LOCAL_KEY,
    fileName: params.fileName.trim() || 'format-daftar-1.xlsx',
    mimeType:
      params.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    sizeBytes: params.buffer.byteLength,
    base64,
    sheetNames: params.sheetNames,
    uploadedAt: nowIso,
    uploadedByEmail: params.uploadedByEmail?.trim() || '',
    source: 'local',
  };

  let cloudSynced = false;
  let cloudWarning: string | undefined;

  if (isSupabaseConfigured()) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { error } = await client.from(DAFTAR1_TEMPLATE_TABLE).upsert(
          {
            id: DAFTAR1_TEMPLATE_RECORD_ID,
            file_name: baseTemplate.fileName,
            mime_type: baseTemplate.mimeType,
            size_bytes: baseTemplate.sizeBytes,
            file_base64: baseTemplate.base64,
            sheet_names: baseTemplate.sheetNames,
            uploaded_by_email: baseTemplate.uploadedByEmail,
            uploaded_at: nowIso,
          },
          { onConflict: 'id' }
        );
        if (error) {
          cloudWarning = isMissingTableError(error)
            ? 'Tersimpan di perangkat ini. Agar otomatis tersedia di semua akun sekolah, jalankan pembaruan tabel cloud_daftar1_templates dari supabase_schema.sql.'
            : `Tersimpan lokal, namun gagal sinkron ke cloud: ${error.message}`;
        } else {
          cloudSynced = true;
          baseTemplate.source = 'cloud';
        }
      } catch (err) {
        cloudWarning = isMissingTableError(err)
          ? 'Tersimpan di perangkat ini. Agar otomatis tersedia di semua akun sekolah, jalankan pembaruan tabel cloud_daftar1_templates dari supabase_schema.sql.'
          : 'Tersimpan lokal, namun koneksi cloud sedang tidak tersedia.';
      }
    }
  }

  await writeLocalTemplate(baseTemplate);
  return { template: baseTemplate, cloudSynced, cloudWarning };
}

export async function clearDaftar1Template(): Promise<ClearDaftar1TemplateResult> {
  let cloudDeleted = false;
  let cloudWarning: string | undefined;

  if (isSupabaseConfigured()) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { error } = await client
          .from(DAFTAR1_TEMPLATE_TABLE)
          .delete()
          .eq('id', DAFTAR1_TEMPLATE_RECORD_ID);
        if (error) {
          if (!isMissingTableError(error)) {
            cloudWarning = `Template lokal dihapus, namun gagal menghapus di cloud: ${error.message}`;
          }
        } else {
          cloudDeleted = true;
        }
      } catch {
        cloudWarning = 'Template lokal dihapus, namun koneksi cloud sedang tidak tersedia.';
      }
    }
  }

  await deleteLocalTemplate();
  return { cloudDeleted, cloudWarning };
}
