import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

function readSupabaseEnv(): { url: string; key: string } {
  const rawUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_SUPABASE_URL ?? '').trim()
      : '';
  const rawKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
      : '';

  return { url: rawUrl, key: rawKey };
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

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;

  const { url, key } = readSupabaseEnv();
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return cachedClient;
}
