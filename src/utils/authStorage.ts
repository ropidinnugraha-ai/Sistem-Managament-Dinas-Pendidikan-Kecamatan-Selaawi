import type { ProfilSekolahItem } from '../types/finance';
import { DAFTAR1_SCHOOL_PRESETS } from './daftar1Template';
import {
  canonicalizeSchoolName,
  normalizeSchoolKey,
  sortByCanonicalSchool,
} from './masterKoranSekolah';

export type AppUserRole = 'admin' | 'operator';

export interface LocalAuthAccount {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  authProvider?: 'local' | 'supabase';
  role: AppUserRole;
  assignedSchool: string;
  passwordHash: string;
  passwordSalt: string;
  mustChangeDefaultCredentials: boolean;
  defaultCredentialTag?: 'admin' | 'user';
  createdAt: string;
  updatedAt: string;
}

export interface ActiveAuthSession {
  accountId: string;
  loggedInAt: string;
}

export interface AuthConfig {
  username: string;
  passwordHash: string;
  hp: string;
  email: string;
}

export interface UserProfile {
  nama: string;
  nip: string;
  hp: string;
  email: string;
  alamat: string;
  foto: string;
}

const ACCOUNTS_STORAGE_KEY = 'catatan_keuangan_accounts_v2';
const ACTIVE_SESSION_STORAGE_KEY = 'catatan_keuangan_active_session_v2';
const AUTH_STORAGE_KEY = 'catatan_keuangan_auth_config_v1';
const AUTH_LOGGED_IN_KEY = 'catatan_keuangan_logged_in_v1';
const SESSION_LAST_ACTIVITY_KEY = 'sima_selaawi_last_activity_v1';
const USER_PROFILE_STORAGE_KEY = 'catatan_keuangan_user_profile_v1';
const PROFIL_SEKOLAH_STORAGE_KEY = 'catatan_keuangan_profil_sekolah';
const PBKDF2_ITERATIONS = 100000;

export const SESSION_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 jam

export const DEFAULT_ADMIN_USERNAME = 'admin';
export const DEFAULT_ADMIN_PASSWORD = 'admin';
export const DEFAULT_USER_USERNAME = 'user';
export const DEFAULT_USER_PASSWORD = 'user';
const LEGACY_PROFILE_PHOTO_URL =
  '/assets/aistudio/Logo_SiMa_Selaawi__Administrasi_Sekolah_Terintegrasi__1__a710faa3.jpg';
export const DEFAULT_PROFILE_PHOTO_URL = '/sima-selaawi-logo.png';

function normalizeProfilePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PROFILE_PHOTO_URL;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === LEGACY_PROFILE_PHOTO_URL) {
    return DEFAULT_PROFILE_PHOTO_URL;
  }
  return trimmed;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function generateSaltHex(byteLength = 16): string {
  const buf = new Uint8Array(byteLength);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < byteLength; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(buf);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function fallbackIterativeHashHex(password: string, saltHex: string): string {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltHex}:${password}:selaawi_kdf_v2`);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 4096; round++) {
    for (let i = 0; i < data.length; i++) {
      h1 ^= data[i] ^ (round & 0xff);
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (data[i] + round) & 0xff;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasswordWithSalt(
  password: string,
  saltHex: string
): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    try {
      const encoder = new TextEncoder();
      const keyMaterial = await globalThis.crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const saltBytes = hexToBytes(saltHex);
      const saltBuffer = new Uint8Array(saltBytes).buffer;
      const derived = await globalThis.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBuffer,
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return `pbkdf2:${bytesToHex(new Uint8Array(derived))}`;
    } catch {
      // Fallback if subtle crypto throws in restricted environment
    }
  }
  return `fb:${fallbackIterativeHashHex(password, saltHex)}`;
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  expectedHash: string
): Promise<boolean> {
  if (!expectedHash || !saltHex) return false;
  const computed = await hashPasswordWithSalt(password, saltHex);
  return timingSafeEqualHex(computed, expectedHash);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsernameFormat(raw: string): string | null {
  const cleaned = normalizeUsername(raw);
  if (cleaned.length < 3) {
    return 'Username minimal terdiri dari 3 karakter.';
  }
  if (cleaned.length > 40) {
    return 'Username maksimal 40 karakter.';
  }
  if (!/^[a-z0-9._-]+$/.test(cleaned)) {
    return 'Username hanya boleh berisi huruf, angka, titik (.), garis bawah (_), atau tanda hubung (-).';
  }
  return null;
}

export function validatePasswordStrength(
  password: string,
  options?: { allowDefaultUserPassword?: boolean }
): string | null {
  if (options?.allowDefaultUserPassword && password === DEFAULT_USER_PASSWORD) {
    return null;
  }
  if (password.length < 6) {
    return 'Password baru minimal terdiri dari 6 karakter.';
  }
  if (password.length > 128) {
    return 'Password maksimal 128 karakter.';
  }
  return null;
}

function readStoredAccountsRaw(): LocalAuthAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalAuthAccount =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.username === 'string' &&
        typeof item.passwordHash === 'string' &&
        typeof item.passwordSalt === 'string' &&
        (item.role === 'admin' || item.role === 'operator')
    );
  } catch {
    return [];
  }
}

function writeStoredAccounts(accounts: LocalAuthAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-accounts-updated'));
    }
  } catch {
    // Ignore quota errors
  }
}

function readProfilSekolahFallback(): ProfilSekolahItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PROFIL_SEKOLAH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ProfilSekolahItem =>
        Boolean(item && typeof item === 'object' && typeof item.namaSekolah === 'string')
    );
  } catch {
    return [];
  }
}

export function buildSyncedSchoolDirectory(
  profilSekolahList?: ProfilSekolahItem[]
): Array<{ namaSekolah: string; npsn: string }> {
  const byKey = new Map<string, { namaSekolah: string; npsn: string }>();

  for (const preset of DAFTAR1_SCHOOL_PRESETS) {
    const namaSekolah = canonicalizeSchoolName(preset.namaSekolah);
    const key = normalizeSchoolKey(namaSekolah);
    const npsn = preset.npsn.trim();
    if (key) {
      byKey.set(key, { namaSekolah, npsn });
    }
  }

  const sourceProfils =
    profilSekolahList !== undefined ? profilSekolahList : readProfilSekolahFallback();

  for (const profil of sourceProfils) {
    const namaSekolah = canonicalizeSchoolName(profil.namaSekolah);
    const key = normalizeSchoolKey(namaSekolah);
    if (!key) continue;
    const prev = byKey.get(key);
    const cleanNpsn = typeof profil.npsn === 'string' ? profil.npsn.trim() : '';
    byKey.set(key, {
      namaSekolah,
      npsn: cleanNpsn || prev?.npsn || '',
    });
  }

  return sortByCanonicalSchool(Array.from(byKey.values()), (item) => item.namaSekolah);
}

let syncQueue: Promise<unknown> = Promise.resolve();

export function syncSchoolAccountsWithProfilSekolah(
  profilSekolahList?: ProfilSekolahItem[]
): Promise<{ accounts: LocalAuthAccount[]; added: number; updated: number }> {
  const run = async () => {
    const existing = readStoredAccountsRaw();
    const now = new Date().toISOString();

    let changed = false;
    let added = 0;
    let updated = 0;

    // Remove legacy uncustomized generic 'user' account so non-admin logins use school NPSN accounts
    const filtered = existing.filter((acc) => {
      const isLegacyGeneric =
        acc.id === 'acc-user-default' &&
        normalizeUsername(acc.username) === DEFAULT_USER_USERNAME &&
        !acc.assignedSchool.trim() &&
        acc.mustChangeDefaultCredentials;
      if (isLegacyGeneric) {
        changed = true;
        return false;
      }
      return true;
    });

    const next = filtered.map((acc) => ({ ...acc }));

    if (!next.some((acc) => acc.role === 'admin')) {
      const salt = generateSaltHex();
      const hash = await hashPasswordWithSalt(DEFAULT_ADMIN_PASSWORD, salt);
      next.push({
        id: 'acc-admin-default',
        username: DEFAULT_ADMIN_USERNAME,
        displayName: 'Administrator',
        role: 'admin',
        assignedSchool: '',
        passwordHash: hash,
        passwordSalt: salt,
        mustChangeDefaultCredentials: true,
        defaultCredentialTag: 'admin',
        createdAt: now,
        updatedAt: now,
      });
      changed = true;
      added++;
    }

    const schoolEntries = buildSyncedSchoolDirectory(profilSekolahList).filter(
      (entry) => normalizeUsername(entry.npsn).length >= 3
    );

    const pendingCreations: Array<{ namaSekolah: string; npsnUsername: string }> = [];
    const claimedUsernames = new Set(next.map((acc) => normalizeUsername(acc.username)));

    for (const entry of schoolEntries) {
      const schoolKey = normalizeSchoolKey(entry.namaSekolah);
      const npsnUsername = normalizeUsername(entry.npsn);
      if (!schoolKey || !npsnUsername) continue;

      const existingIdx = next.findIndex(
        (acc) =>
          acc.role === 'operator' &&
          (normalizeSchoolKey(acc.assignedSchool) === schoolKey ||
            normalizeUsername(acc.username) === npsnUsername)
      );

      if (existingIdx !== -1) {
        const cur = next[existingIdx];
        let rowChanged = false;
        let nextAcc = { ...cur };

        if (cur.assignedSchool !== entry.namaSekolah) {
          nextAcc.assignedSchool = entry.namaSekolah;
          rowChanged = true;
        }

        if (cur.mustChangeDefaultCredentials && cur.defaultCredentialTag === 'user') {
          const oldUsernameNorm = normalizeUsername(cur.username);
          const expectedDisplayName = entry.npsn.trim() || npsnUsername;
          if (
            oldUsernameNorm !== npsnUsername &&
            !next.some(
              (other, otherIdx) =>
                otherIdx !== existingIdx &&
                normalizeUsername(other.username) === npsnUsername
            )
          ) {
            claimedUsernames.delete(oldUsernameNorm);
            claimedUsernames.add(npsnUsername);
            nextAcc.username = npsnUsername;
            rowChanged = true;
          }
          if (!cur.displayName.trim() || cur.displayName.startsWith('Operator ')) {
            if (cur.displayName !== expectedDisplayName) {
              nextAcc.displayName = expectedDisplayName;
              rowChanged = true;
            }
          }
        }

        if (rowChanged) {
          nextAcc.updatedAt = now;
          next[existingIdx] = nextAcc;
          changed = true;
          updated++;
        }
      } else if (!claimedUsernames.has(npsnUsername)) {
        claimedUsernames.add(npsnUsername);
        pendingCreations.push({
          namaSekolah: entry.namaSekolah,
          npsnUsername,
        });
      }
    }

    if (pendingCreations.length > 0) {
      const createdAccounts = await Promise.all(
        pendingCreations.map(async ({ namaSekolah, npsnUsername }) => {
          const salt = generateSaltHex();
          const hash = await hashPasswordWithSalt(DEFAULT_USER_PASSWORD, salt);
          const slug = normalizeSchoolKey(namaSekolah).replace(/[^a-z0-9]+/g, '-');
          return {
            id: `acc-school-${slug || npsnUsername}`,
            username: npsnUsername,
            displayName: npsnUsername,
            role: 'operator' as const,
            assignedSchool: namaSekolah,
            passwordHash: hash,
            passwordSalt: salt,
            mustChangeDefaultCredentials: true,
            defaultCredentialTag: 'user' as const,
            createdAt: now,
            updatedAt: now,
          };
        })
      );
      next.push(...createdAccounts);
      changed = true;
      added += createdAccounts.length;
    }

    if (changed) {
      writeStoredAccounts(next);
    }

    return { accounts: next, added, updated };
  };

  const chained = syncQueue.then(run, run);
  syncQueue = chained.catch(() => undefined);
  return chained;
}

let initPromise: Promise<LocalAuthAccount[]> | null = null;

export async function ensureDefaultAccountsInitialized(): Promise<LocalAuthAccount[]> {
  if (initPromise) return initPromise;

  initPromise = syncSchoolAccountsWithProfilSekolah().then((res) => res.accounts);

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

export function listAuthAccounts(): LocalAuthAccount[] {
  return readStoredAccountsRaw();
}

export function hasPendingDefaultCredentials(): {
  adminDefaultActive: boolean;
  userDefaultActive: boolean;
} {
  const accounts = readStoredAccountsRaw();
  if (accounts.length === 0) {
    return { adminDefaultActive: true, userDefaultActive: true };
  }
  return {
    adminDefaultActive: accounts.some(
      (a) => a.defaultCredentialTag === 'admin' && a.mustChangeDefaultCredentials
    ),
    userDefaultActive: accounts.some(
      (a) => a.defaultCredentialTag === 'user' && a.mustChangeDefaultCredentials
    ),
  };
}

export function getAccountById(accountId: string): LocalAuthAccount | null {
  return readStoredAccountsRaw().find((a) => a.id === accountId) ?? null;
}

export function getActiveSessionAccount(): LocalAuthAccount | null {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_LOGGED_IN_KEY);
    }
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveAuthSession;
    if (!parsed?.accountId) return null;
    return getAccountById(parsed.accountId);
  } catch {
    return null;
  }
}

export function setActiveSessionAccount(accountId: string | null): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_LOGGED_IN_KEY);
    }
    if (typeof sessionStorage === 'undefined') return;
    if (!accountId) {
      sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_LOGGED_IN_KEY);
    } else {
      const payload: ActiveAuthSession = {
        accountId,
        loggedInAt: new Date().toISOString(),
      };
      sessionStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(payload));
      sessionStorage.setItem(AUTH_LOGGED_IN_KEY, 'true');
    }
  } catch {
    // Ignore storage errors
  }
}

export function getSessionLastActivity(): number | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function touchSessionLastActivity(timestamp: number = Date.now()): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(SESSION_LAST_ACTIVITY_KEY, String(timestamp));
  } catch {
    // Ignore storage errors
  }
}

export function clearSessionLastActivity(): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.removeItem(SESSION_LAST_ACTIVITY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isSessionIdleExpired(now: number = Date.now()): boolean {
  const last = getSessionLastActivity();
  if (last === null) return false;
  return now - last >= SESSION_IDLE_TIMEOUT_MS;
}

export async function authenticateWithCredentials(
  rawUsername: string,
  password: string
): Promise<LocalAuthAccount | null> {
  const accounts = await ensureDefaultAccountsInitialized();
  const normalized = normalizeUsername(rawUsername);
  if (!normalized || !password) return null;

  const account = accounts.find((acc) => normalizeUsername(acc.username) === normalized);
  if (!account) return null;

  const valid = await verifyPassword(password, account.passwordSalt, account.passwordHash);
  if (!valid) return null;

  return account;
}

export async function updateOwnCredentials(params: {
  accountId: string;
  currentPassword?: string;
  requireCurrentPassword: boolean;
  newUsername: string;
  newPassword: string;
  displayName?: string;
}): Promise<LocalAuthAccount> {
  const accounts = await ensureDefaultAccountsInitialized();
  const idx = accounts.findIndex((a) => a.id === params.accountId);
  if (idx === -1) {
    throw new Error('Akun pengguna tidak ditemukan.');
  }
  const current = accounts[idx];

  if (params.requireCurrentPassword) {
    if (!params.currentPassword) {
      throw new Error('Masukkan password saat ini terlebih dahulu.');
    }
    const ok = await verifyPassword(
      params.currentPassword,
      current.passwordSalt,
      current.passwordHash
    );
    if (!ok) {
      throw new Error('Password saat ini tidak sesuai.');
    }
  }

  const nextUsername = normalizeUsername(params.newUsername);
  const usernameErr = validateUsernameFormat(nextUsername);
  if (usernameErr) throw new Error(usernameErr);

  const passwordErr = validatePasswordStrength(params.newPassword);
  if (passwordErr) throw new Error(passwordErr);

  if (current.mustChangeDefaultCredentials) {
    const defaultUser =
      current.defaultCredentialTag === 'admin'
        ? DEFAULT_ADMIN_USERNAME
        : normalizeUsername(current.username);
    const defaultPass =
      current.defaultCredentialTag === 'admin'
        ? DEFAULT_ADMIN_PASSWORD
        : current.defaultCredentialTag === 'user'
          ? DEFAULT_USER_PASSWORD
          : '';

    if (nextUsername === defaultUser) {
      throw new Error(
        `Username baru harus berbeda dari username default ("${defaultUser}").`
      );
    }
    if (defaultPass && params.newPassword === defaultPass) {
      throw new Error(
        `Password baru harus berbeda dari password default ("${defaultPass}").`
      );
    }
  }

  const duplicate = accounts.some(
    (a) => a.id !== current.id && normalizeUsername(a.username) === nextUsername
  );
  if (duplicate) {
    throw new Error(`Username "${nextUsername}" sudah digunakan oleh akun lain.`);
  }

  const nextSalt = generateSaltHex();
  const nextHash = await hashPasswordWithSalt(params.newPassword, nextSalt);
  const updated: LocalAuthAccount = {
    ...current,
    username: nextUsername,
    displayName:
      typeof params.displayName === 'string' && params.displayName.trim()
        ? params.displayName.trim().slice(0, 120)
        : current.displayName,
    passwordSalt: nextSalt,
    passwordHash: nextHash,
    mustChangeDefaultCredentials: false,
    updatedAt: new Date().toISOString(),
  };

  const nextList = accounts.map((a) => (a.id === current.id ? updated : a));
  writeStoredAccounts(nextList);

  // Sync legacy auth metadata email/username if applicable
  if (updated.role === 'admin') {
    const legacy = loadAuthConfig();
    saveAuthConfig({
      ...legacy,
      username: updated.username,
      passwordHash: '[protected]',
    });
  }

  return updated;
}

export async function createManagedAccount(params: {
  username: string;
  password: string;
  displayName: string;
  role: AppUserRole;
  assignedSchool?: string;
  requireChangeOnFirstLogin?: boolean;
}): Promise<LocalAuthAccount> {
  const accounts = await ensureDefaultAccountsInitialized();
  const cleanedUsername = normalizeUsername(params.username);
  const usernameErr = validateUsernameFormat(cleanedUsername);
  if (usernameErr) throw new Error(usernameErr);

  const passwordErr = validatePasswordStrength(params.password, {
    allowDefaultUserPassword: params.role === 'operator',
  });
  if (passwordErr) throw new Error(passwordErr);

  if (accounts.some((a) => normalizeUsername(a.username) === cleanedUsername)) {
    throw new Error(`Username "${cleanedUsername}" sudah terdaftar.`);
  }

  const salt = generateSaltHex();
  const hash = await hashPasswordWithSalt(params.password, salt);
  const now = new Date().toISOString();
  const canonicalAssigned =
    params.role === 'operator' && params.assignedSchool?.trim()
      ? canonicalizeSchoolName(params.assignedSchool)
      : '';
  const created: LocalAuthAccount = {
    id: `acc-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    username: cleanedUsername,
    displayName: params.displayName.trim().slice(0, 120) || cleanedUsername,
    role: params.role,
    assignedSchool: canonicalAssigned,
    passwordSalt: salt,
    passwordHash: hash,
    mustChangeDefaultCredentials: Boolean(params.requireChangeOnFirstLogin),
    defaultCredentialTag:
      params.role === 'operator' && params.password === DEFAULT_USER_PASSWORD
        ? 'user'
        : undefined,
    createdAt: now,
    updatedAt: now,
  };

  writeStoredAccounts([...accounts, created]);
  return created;
}

export function updateManagedAccountScope(
  accountId: string,
  role: AppUserRole,
  assignedSchool: string,
  syncedNpsnUsername?: string
): LocalAuthAccount {
  const accounts = readStoredAccountsRaw();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) throw new Error('Akun pengguna tidak ditemukan.');

  const current = accounts[idx];
  if (current.role === 'admin' && role === 'operator') {
    const adminCount = accounts.filter((a) => a.role === 'admin').length;
    if (adminCount <= 1) {
      throw new Error('Minimal harus ada 1 akun Admin aktif di sistem.');
    }
  }

  const cleanSchool =
    role === 'operator' && assignedSchool.trim()
      ? canonicalizeSchoolName(assignedSchool)
      : '';

  let nextUsername = current.username;
  let nextDisplayName = current.displayName;
  if (
    role === 'operator' &&
    syncedNpsnUsername &&
    (current.mustChangeDefaultCredentials || current.defaultCredentialTag === 'user')
  ) {
    const cleanNpsn = normalizeUsername(syncedNpsnUsername);
    if (
      cleanNpsn.length >= 3 &&
      !accounts.some((a) => a.id !== current.id && normalizeUsername(a.username) === cleanNpsn)
    ) {
      nextUsername = cleanNpsn;
    }
    if (
      cleanSchool &&
      (!current.displayName.trim() || current.displayName.startsWith('Operator '))
    ) {
      nextDisplayName = syncedNpsnUsername.trim() || cleanNpsn;
    }
  }

  const updated: LocalAuthAccount = {
    ...current,
    username: nextUsername,
    displayName: nextDisplayName,
    role,
    assignedSchool: cleanSchool,
    updatedAt: new Date().toISOString(),
  };

  writeStoredAccounts(accounts.map((a) => (a.id === accountId ? updated : a)));
  return updated;
}

export async function adminResetAccountPassword(
  accountId: string,
  newPassword: string,
  requireChangeOnNextLogin = false
): Promise<LocalAuthAccount> {
  const accounts = readStoredAccountsRaw();
  const idx = accounts.findIndex((a) => a.id === accountId);
  if (idx === -1) throw new Error('Akun pengguna tidak ditemukan.');

  const current = accounts[idx];
  const passwordErr = validatePasswordStrength(newPassword, {
    allowDefaultUserPassword: current.role === 'operator',
  });
  if (passwordErr) throw new Error(passwordErr);

  const salt = generateSaltHex();
  const hash = await hashPasswordWithSalt(newPassword, salt);
  const updated: LocalAuthAccount = {
    ...current,
    passwordSalt: salt,
    passwordHash: hash,
    mustChangeDefaultCredentials: requireChangeOnNextLogin,
    defaultCredentialTag:
      current.role === 'operator' && newPassword === DEFAULT_USER_PASSWORD
        ? 'user'
        : current.defaultCredentialTag,
    updatedAt: new Date().toISOString(),
  };

  writeStoredAccounts(accounts.map((a) => (a.id === accountId ? updated : a)));
  return updated;
}

export function deleteManagedAccount(accountId: string, currentSessionId: string): void {
  if (accountId === currentSessionId) {
    throw new Error('Tidak dapat menghapus akun yang sedang digunakan.');
  }
  const accounts = readStoredAccountsRaw();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) throw new Error('Akun pengguna tidak ditemukan.');
  if (target.role === 'admin') {
    const adminCount = accounts.filter((a) => a.role === 'admin').length;
    if (adminCount <= 1) {
      throw new Error('Minimal harus ada 1 akun Admin aktif di sistem.');
    }
  }
  writeStoredAccounts(accounts.filter((a) => a.id !== accountId));
}

export function loadAuthConfig(): AuthConfig {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return {
        username: DEFAULT_ADMIN_USERNAME,
        passwordHash: '[protected]',
        hp: '081234567890',
        email: 'admin.selaawi@disdik.garut.go.id',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      username:
        typeof parsed.username === 'string' && parsed.username.trim()
          ? parsed.username.trim()
          : DEFAULT_ADMIN_USERNAME,
      passwordHash: '[protected]',
      hp: typeof parsed.hp === 'string' ? parsed.hp : '081234567890',
      email:
        typeof parsed.email === 'string'
          ? parsed.email
          : 'admin.selaawi@disdik.garut.go.id',
    };
  } catch {
    return {
      username: DEFAULT_ADMIN_USERNAME,
      passwordHash: '[protected]',
      hp: '081234567890',
      email: 'admin.selaawi@disdik.garut.go.id',
    };
  }
}

export function saveAuthConfig(config: AuthConfig): void {
  try {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        ...config,
        passwordHash: '[protected]',
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function getUserProfileStorageKey(account?: LocalAuthAccount | null): string {
  if (account && account.role === 'operator') {
    return `${USER_PROFILE_STORAGE_KEY}_acc_${account.id}`;
  }
  return USER_PROFILE_STORAGE_KEY;
}

export function loadUserProfile(account?: LocalAuthAccount | null): UserProfile {
  const isSchoolOperator = account?.role === 'operator';
  const storageKey = getUserProfileStorageKey(account);

  if (isSchoolOperator && account) {
    const defaultSchoolName = account.displayName.trim() || account.username.trim();
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        return {
          nama: defaultSchoolName,
          nip: '',
          hp: '',
          email: account.email || '',
          alamat: '',
          foto: DEFAULT_PROFILE_PHOTO_URL,
        };
      }
      const parsed = JSON.parse(raw);
      const storedFoto = normalizeProfilePhotoUrl(parsed.foto);
      return {
        nama:
          typeof parsed.nama === 'string' && parsed.nama.trim()
            ? parsed.nama.trim()
            : defaultSchoolName,
        nip: typeof parsed.nip === 'string' ? parsed.nip : '',
        hp: typeof parsed.hp === 'string' ? parsed.hp : '',
        email:
          typeof parsed.email === 'string'
            ? parsed.email
            : account.email || '',
        alamat: typeof parsed.alamat === 'string' ? parsed.alamat : '',
        foto: storedFoto,
      };
    } catch {
      return {
        nama: defaultSchoolName,
        nip: '',
        hp: '',
        email: account.email || '',
        alamat: '',
        foto: DEFAULT_PROFILE_PHOTO_URL,
      };
    }
  }

  try {
    const raw = localStorage.getItem(storageKey);
    const auth = loadAuthConfig();
    if (!raw) {
      const defaultProf: UserProfile = {
        nama: 'Ropidin Nugraha, S.Pd',
        nip: '19850712 201001 1 008',
        hp: auth.hp || '081234567890',
        email: auth.email || 'ropidinnugraha@gmail.com',
        alamat: 'Kecamatan Selaawi, Kabupaten Garut, Jawa Barat',
        foto: DEFAULT_PROFILE_PHOTO_URL,
      };
      saveUserProfile(defaultProf, account);
      return defaultProf;
    }
    const parsed = JSON.parse(raw);
    const storedFoto = normalizeProfilePhotoUrl(parsed.foto);
    return {
      nama:
        typeof parsed.nama === 'string' && parsed.nama.trim()
          ? parsed.nama.trim()
          : 'Ropidin Nugraha, S.Pd',
      nip: typeof parsed.nip === 'string' ? parsed.nip : '19850712 201001 1 008',
      hp: typeof parsed.hp === 'string' ? parsed.hp : auth.hp || '081234567890',
      email:
        typeof parsed.email === 'string'
          ? parsed.email
          : auth.email || 'ropidinnugraha@gmail.com',
      alamat:
        typeof parsed.alamat === 'string'
          ? parsed.alamat
          : 'Kecamatan Selaawi, Kabupaten Garut, Jawa Barat',
      foto: storedFoto,
    };
  } catch {
    return {
      nama: 'Ropidin Nugraha, S.Pd',
      nip: '19850712 201001 1 008',
      hp: '081234567890',
      email: 'ropidinnugraha@gmail.com',
      alamat: 'Kecamatan Selaawi, Kabupaten Garut, Jawa Barat',
      foto: DEFAULT_PROFILE_PHOTO_URL,
    };
  }
}

export function saveUserProfile(
  profile: UserProfile,
  account?: LocalAuthAccount | null
): void {
  try {
    const storageKey = getUserProfileStorageKey(account);
    localStorage.setItem(storageKey, JSON.stringify(profile));
    if (!account || account.role !== 'operator') {
      const auth = loadAuthConfig();
      saveAuthConfig({
        ...auth,
        hp: profile.hp,
        email: profile.email,
      });
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('user-profile-updated'));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Resizes and compresses an uploaded image file (JPG, JPEG, PNG) into a lightweight Data URL
 */
export function processImageFile(file: File, maxSize: number = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const validExtensions = ['image/jpeg', 'image/jpg', 'image/png'];
    const nameLower = file.name.toLowerCase();
    const isValidFormat =
      validExtensions.includes(file.type.toLowerCase()) ||
      nameLower.endsWith('.jpg') ||
      nameLower.endsWith('.jpeg') ||
      nameLower.endsWith('.png');

    if (!isValidFormat) {
      reject(new Error('Format file tidak didukung. Harap gunakan format JPG, JPEG, atau PNG.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, 0.88);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar dari penyimpanan.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari penyimpanan lokal.'));
    reader.readAsDataURL(file);
  });
}

export function isUserLoggedIn(): boolean {
  return getActiveSessionAccount() !== null;
}

export function setUserLoggedIn(loggedIn: boolean): void {
  if (!loggedIn) {
    setActiveSessionAccount(null);
  }
}
