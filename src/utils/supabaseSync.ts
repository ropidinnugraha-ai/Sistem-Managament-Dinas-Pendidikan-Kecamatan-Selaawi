import type { Session, User } from '@supabase/supabase-js';
import type { LocalAuthAccount } from './authStorage';
import {
  parseAndValidateDatabaseSnapshot,
  type FinanceDatabaseSnapshot,
} from './localDatabase';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export const SUPABASE_BACKUP_TABLE = 'app_user_backups';

const DEVICE_SYNC_TOKEN_KEY = 'catatan_keuangan_device_sync_token_v1';
const LAST_CLOUD_SYNC_AT_KEY = 'catatan_keuangan_last_cloud_sync_at_v1';
const LAST_LOCAL_MUTATION_AT_KEY = 'catatan_keuangan_last_local_mutation_at_v1';
const HAS_CLOUD_HYDRATED_USER_KEY = 'catatan_keuangan_cloud_user_id_v1';

export type ParsedSnapshotPayload = ReturnType<typeof parseAndValidateDatabaseSnapshot>;

export interface CloudBackupRecord {
  userId: string;
  data: ParsedSnapshotPayload;
  recordCount: number;
  deviceLabel: string;
  syncToken: string;
  clientUpdatedAt: string;
  updatedAt: string;
}

export interface CloudPushResult {
  syncedAt: string;
  syncToken: string;
  deviceLabel: string;
  recordCount: number;
}

export function getOrCreateDeviceSyncToken(): string {
  try {
    if (typeof localStorage === 'undefined') {
      return `dev-${Math.random().toString(16).slice(2)}`;
    }
    const existing = localStorage.getItem(DEVICE_SYNC_TOKEN_KEY);
    if (existing && existing.trim()) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(DEVICE_SYNC_TOKEN_KEY, generated);
    return generated;
  } catch {
    return `dev-${Date.now()}`;
  }
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Perangkat Web';
  const ua = navigator.userAgent || '';
  let os = 'Perangkat';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${os} · ${browser}`;
}

export function getLastCloudSyncAt(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(LAST_CLOUD_SYNC_AT_KEY);
  } catch {
    return null;
  }
}

export function setLastCloudSyncAt(iso: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!iso) {
      localStorage.removeItem(LAST_CLOUD_SYNC_AT_KEY);
    } else {
      localStorage.setItem(LAST_CLOUD_SYNC_AT_KEY, iso);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getLastLocalMutationAt(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(LAST_LOCAL_MUTATION_AT_KEY);
  } catch {
    return null;
  }
}

export function markLocalMutationNow(iso?: string): string {
  const value = iso || new Date().toISOString();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_LOCAL_MUTATION_AT_KEY, value);
    }
  } catch {
    // Ignore storage errors
  }
  return value;
}

export function getLastSyncedCloudUserId(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(HAS_CLOUD_HYDRATED_USER_KEY);
  } catch {
    return null;
  }
}

export function setLastSyncedCloudUserId(userId: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!userId) {
      localStorage.removeItem(HAS_CLOUD_HYDRATED_USER_KEY);
    } else {
      localStorage.setItem(HAS_CLOUD_HYDRATED_USER_KEY, userId);
    }
  } catch {
    // Ignore storage errors
  }
}

export function extractSupabaseUserId(account: LocalAuthAccount | null): string | null {
  if (!account) return null;
  if (account.authProvider !== 'supabase' && !account.id.startsWith('supabase:')) {
    return null;
  }
  return account.id.startsWith('supabase:') ? account.id.slice('supabase:'.length) : account.id;
}

export function mapSupabaseUserToAccount(user: User): LocalAuthAccount {
  const email = (user.email ?? '').trim();
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const emailPrefix = email.includes('@') ? email.split('@')[0] : email || 'pengguna';
  const now = new Date().toISOString();

  return {
    id: `supabase:${user.id}`,
    username: emailPrefix,
    displayName: metaName || email || 'Pengguna Cloud',
    email,
    authProvider: 'supabase',
    role: 'admin',
    assignedSchool: '',
    passwordHash: '[supabase-auth]',
    passwordSalt: '',
    mustChangeDefaultCredentials: false,
    createdAt: user.created_at ?? now,
    updatedAt: user.updated_at ?? now,
  };
}

export function extractSupabaseErrorDetails(err: unknown): {
  rawMessage: string;
  code: string;
} {
  if (err instanceof Error) {
    return { rawMessage: err.message, code: '' };
  }
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const parts = [
      obj.message,
      obj.error_description,
      obj.details,
      obj.hint,
    ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    const code =
      typeof obj.code === 'string'
        ? obj.code
        : typeof obj.status === 'number'
          ? String(obj.status)
          : '';
    if (parts.length > 0) {
      return { rawMessage: parts.join(' — '), code };
    }
    try {
      return { rawMessage: JSON.stringify(obj), code };
    } catch {
      return { rawMessage: 'Terjadi kesalahan pada koneksi Supabase.', code };
    }
  }
  return { rawMessage: String(err ?? ''), code: '' };
}

export function translateSupabaseAuthError(err: unknown): string {
  const { rawMessage: raw, code } = extractSupabaseErrorDetails(err);
  const lower = raw.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Email atau password tidak sesuai. Silakan periksa kembali.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda terlebih dahulu.';
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan gunakan tab Masuk.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password minimal terdiri dari 6 karakter.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid email')) {
    return 'Format alamat email tidak valid.';
  }
  if (
    lower.includes('email rate limit') ||
    lower.includes('over_email_send_rate_limit') ||
    code === 'over_email_send_rate_limit'
  ) {
    return 'Batas pengiriman email gratis Supabase tercapai (sekitar 2 email/jam). Tunggu 15–60 menit, nonaktifkan "Confirm Email" di Auth → Providers → Email untuk uji internal, atau pasang Custom SMTP agar pengiriman untuk 29 sekolah lancar.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || code === '429') {
    return 'Terlalu banyak percobaan pengiriman dalam waktu singkat. Tunggu beberapa menit lalu coba lagi.';
  }
  if (lower.includes('invalid path specified in request url')) {
    return 'Format VITE_SUPABASE_URL di Vercel belum tepat (ada path tambahan atau bukan Project URL). Pastikan nilainya hanya https://kodeproyek.supabase.co lalu Redeploy.';
  }
  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    code === 'PGRST202' ||
    lower.includes('could not find the table') ||
    lower.includes('could not find the function') ||
    (lower.includes('relation') && lower.includes('does not exist'))
  ) {
    return 'Tabel atau fungsi Supabase belum tersedia. Buka SQL Editor di dashboard Supabase lalu jalankan ulang seluruh script supabase_schema.sql.';
  }
  if (
    code === 'PGRST204' ||
    (lower.includes('could not find the') && lower.includes('column'))
  ) {
    return 'Struktur kolom tabel Supabase belum lengkap. Jalankan ulang seluruh script supabase_schema.sql di SQL Editor Supabase.';
  }
  if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied')
  ) {
    return `Izin akses database ditolak Supabase (${raw || code}). Jalankan ulang script supabase_schema.sql terbaru di SQL Editor Supabase lalu login ulang.`;
  }
  if (lower.includes('school_change_requests_entity_type_check')) {
    return 'Skema tabel antrian pengajuan di Supabase masih versi lama sehingga belum menerima pengajuan Daftar 1 (Siswa/Guru/Tendik). Buka SQL Editor di Dashboard Supabase lalu jalankan ulang seluruh script supabase_schema.sql.';
  }
  if (code === 'PGRST301' || lower.includes('jwt expired')) {
    return 'Sesi login Cloud telah berakhir. Silakan keluar lalu masuk kembali.';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Gagal terhubung ke server Supabase. Periksa koneksi internet Anda.';
  }
  return raw || 'Terjadi kesalahan pada koneksi Supabase.';
}

export async function getCurrentSupabaseSessionAccount(): Promise<{
  account: LocalAuthAccount | null;
  session: Session | null;
}> {
  const client = getSupabaseClient();
  if (!client) return { account: null, session: null };

  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.user) {
    return { account: null, session: null };
  }
  return {
    account: mapSupabaseUserToAccount(data.session.user),
    session: data.session,
  };
}

export async function signInWithSupabaseEmail(
  email: string,
  password: string
): Promise<LocalAuthAccount> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Konfigurasi Supabase (VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY) belum tersedia.'
    );
  }

  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    throw new Error(translateSupabaseAuthError(error));
  }

  return mapSupabaseUserToAccount(data.user);
}

export async function signUpWithSupabaseEmail(params: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ account: LocalAuthAccount | null; needsEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Konfigurasi Supabase (VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY) belum tersedia.'
    );
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName?.trim() || cleanEmail.split('@')[0];

  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        full_name: cleanName,
      },
    },
  });

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }

  if (data.session && data.user) {
    return {
      account: mapSupabaseUserToAccount(data.user),
      needsEmailConfirmation: false,
    };
  }

  return {
    account: null,
    needsEmailConfirmation: true,
  };
}

export async function updateSupabaseAccountProfile(params: {
  email: string;
  currentPassword: string;
  newPassword?: string;
  displayName?: string;
}): Promise<LocalAuthAccount> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase belum dikonfigurasi.');
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const { error: verifyErr } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password: params.currentPassword,
  });
  if (verifyErr) {
    throw new Error('Password saat ini tidak sesuai.');
  }

  const updatePayload: {
    password?: string;
    data?: { full_name: string };
  } = {};

  if (params.newPassword && params.newPassword.length > 0) {
    if (params.newPassword.length < 6) {
      throw new Error('Password baru minimal terdiri dari 6 karakter.');
    }
    updatePayload.password = params.newPassword;
  }

  if (typeof params.displayName === 'string' && params.displayName.trim()) {
    updatePayload.data = { full_name: params.displayName.trim().slice(0, 120) };
  }

  const { data, error } = await client.auth.updateUser(updatePayload);
  if (error || !data.user) {
    throw new Error(translateSupabaseAuthError(error));
  }

  return mapSupabaseUserToAccount(data.user);
}

export async function sendSupabasePasswordResetEmail(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Format alamat email tidak valid.');
  }

  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : undefined;

  const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
  });

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }
}

export async function completeSupabasePasswordRecovery(
  newPassword: string
): Promise<LocalAuthAccount> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Koneksi Supabase belum dikonfigurasi.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Password baru minimal terdiri dari 6 karakter.');
  }

  const { data, error } = await client.auth.updateUser({
    password: newPassword,
  });
  if (error || !data.user) {
    throw new Error(translateSupabaseAuthError(error));
  }

  return mapSupabaseUserToAccount(data.user);
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut().catch(() => undefined);
}

export function subscribeSupabaseAuthChange(
  callback: (account: LocalAuthAccount | null, event: string) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => undefined;

  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((event, session) => {
    const account = session?.user ? mapSupabaseUserToAccount(session.user) : null;
    callback(account, event);
  });

  return () => {
    subscription.unsubscribe();
  };
}

async function resolveAuthenticatedUserId(
  fallbackUserId: string
): Promise<string> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const { data } = await client.auth.getSession();
  if (data.session?.user?.id) {
    return data.session.user.id;
  }

  const { data: refreshed, error: refreshErr } = await client.auth.refreshSession();
  if (!refreshErr && refreshed.session?.user?.id) {
    return refreshed.session.user.id;
  }

  if (fallbackUserId) {
    throw new Error(
      'Sesi login Cloud belum aktif atau sudah kedaluwarsa. Silakan keluar lalu masuk kembali.'
    );
  }
  throw new Error('Anda belum masuk ke akun Cloud Supabase.');
}

export async function fetchCloudBackup(
  userId: string
): Promise<CloudBackupRecord | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return null;

  const activeUserId = await resolveAuthenticatedUserId(userId);

  const { data, error } = await client
    .from(SUPABASE_BACKUP_TABLE)
    .select('user_id, snapshot, record_count, device_label, sync_token, client_updated_at, updated_at')
    .eq('user_id', activeUserId)
    .maybeSingle();

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }

  if (!data || !data.snapshot) return null;

  const rawJson =
    typeof data.snapshot === 'string' ? data.snapshot : JSON.stringify(data.snapshot);
  const validated = parseAndValidateDatabaseSnapshot(rawJson);

  return {
    userId: String(data.user_id ?? activeUserId),
    data: validated,
    recordCount: typeof data.record_count === 'number' ? data.record_count : 0,
    deviceLabel: typeof data.device_label === 'string' ? data.device_label : '',
    syncToken: typeof data.sync_token === 'string' ? data.sync_token : '',
    clientUpdatedAt:
      typeof data.client_updated_at === 'string'
        ? data.client_updated_at
        : typeof data.updated_at === 'string'
          ? data.updated_at
          : new Date().toISOString(),
    updatedAt:
      typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
  };
}

export async function pushCloudBackup(
  userId: string,
  snapshot: FinanceDatabaseSnapshot,
  recordCount: number
): Promise<CloudPushResult> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error('Konfigurasi Supabase belum tersedia.');
  }

  const activeUserId = await resolveAuthenticatedUserId(userId);
  const syncToken = getOrCreateDeviceSyncToken();
  const deviceLabel = getDeviceLabel();
  const nowIso = new Date().toISOString();

  const { error } = await client.from(SUPABASE_BACKUP_TABLE).upsert(
    {
      user_id: activeUserId,
      snapshot,
      record_count: Math.max(0, Math.round(recordCount)),
      device_label: deviceLabel,
      sync_token: syncToken,
      client_updated_at: nowIso,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(translateSupabaseAuthError(error));
  }

  setLastCloudSyncAt(nowIso);
  setLastSyncedCloudUserId(activeUserId);

  return {
    syncedAt: nowIso,
    syncToken,
    deviceLabel,
    recordCount,
  };
}

export function subscribeCloudBackupRealtime(
  userId: string,
  onRemoteRecord: (record: CloudBackupRecord) => void
): () => void {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return () => undefined;

  const localToken = getOrCreateDeviceSyncToken();

  const channel = client
    .channel(`cloud-backup-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: SUPABASE_BACKUP_TABLE,
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        const row = (payload.new ?? null) as Record<string, unknown> | null;
        if (!row || !row.snapshot) return;
        const incomingToken =
          typeof row.sync_token === 'string' ? row.sync_token : '';
        if (incomingToken && incomingToken === localToken) {
          // Ignore updates pushed by this same browser/device
          return;
        }
        try {
          const rawJson =
            typeof row.snapshot === 'string'
              ? row.snapshot
              : JSON.stringify(row.snapshot);
          const validated = parseAndValidateDatabaseSnapshot(rawJson);
          onRemoteRecord({
            userId: String(row.user_id ?? userId),
            data: validated,
            recordCount: typeof row.record_count === 'number' ? row.record_count : 0,
            deviceLabel: typeof row.device_label === 'string' ? row.device_label : '',
            syncToken: incomingToken,
            clientUpdatedAt:
              typeof row.client_updated_at === 'string'
                ? row.client_updated_at
                : typeof row.updated_at === 'string'
                  ? row.updated_at
                  : new Date().toISOString(),
            updatedAt:
              typeof row.updated_at === 'string'
                ? row.updated_at
                : new Date().toISOString(),
          });
        } catch {
          // Ignore malformed realtime payload
        }
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
