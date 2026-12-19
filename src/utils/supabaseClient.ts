import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigSignature = '';

function stripWrappingQuotes(value: string): string {
  return value.trim().replace(/^["']+|["']+$/g, '').trim();
}

function readSupabaseEnv(): { url: string; key: string } {
  const rawUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? stripWrappingQuotes(String(import.meta.env.VITE_SUPABASE_URL ?? ''))
      : '';
  const rawKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? stripWrappingQuotes(String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''))
      : '';

  return { url: normalizeSupabaseUrl(rawUrl), key: rawKey };
}

function normalizeSupabaseUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    // Reject Supabase web dashboard URLs accidentally pasted instead of API Project URL
    if (
      parsed.hostname === 'supabase.com' ||
      parsed.hostname === 'www.supabase.com' ||
      parsed.hostname === 'app.supabase.com'
    ) {
      // Auto-convert dashboard project URL if format is /dashboard/project/<ref>
      const match = parsed.pathname.match(/\/project\/([a-z0-9]{10,40})/i);
      if (match?.[1]) {
        return `https://${match[1].toLowerCase()}.supabase.co`;
      }
      return '';
    }
    // Always use clean origin so trailing paths like /rest/v1 or /auth/v1 never break requests
    return parsed.origin;
  } catch {
    return rawUrl;
  }
}

function isValidSupabaseUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isSafeClientKey(rawKey: string): boolean {
  if (!rawKey) return false;
  // Never allow secret/service_role keys in client code
  if (rawKey.startsWith('sb_secret_')) return false;
  return rawKey.length >= 20;
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = readSupabaseEnv();
  return isValidSupabaseUrl(url) && isSafeClientKey(key);
}

function clearLegacyLocalSupabaseTokens(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && /^sb-.*-auth-token/i.test(k)) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;

  const { url, key } = readSupabaseEnv();
  const signature = `${url}|${key}`;
  if (cachedClient && cachedConfigSignature === signature) return cachedClient;

  clearLegacyLocalSupabaseTokens();

  cachedConfigSignature = signature;
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
    },
  });

  return cachedClient;
}
