/**
 * supabaseSyncService.ts
 * Resilient cloud sync layer ($0 Supabase Free tier) with strict Demo Mode gating
 * and private bucket signed URL resolution.
 */
import { supabase } from './supabase';

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && !String(url).includes('placeholder'));
}

/**
 * Returns true ONLY when VITE_DEMO_MODE is explicitly set to 'true'.
 * In production builds without VITE_DEMO_MODE='true', demo accounts and
 * unverified localStorage sessions are strictly disabled.
 */
export function isDemoModeEnabled(): boolean {
  return String(import.meta.env.VITE_DEMO_MODE).toLowerCase() === 'true';
}

export function isOfflineFallbackAllowed(): boolean {
  if (isDemoModeEnabled() || !isSupabaseConfigured()) return true;
  const rawOfficial = import.meta.env.VITE_OFFICIAL_AUTH_HASHES;
  return Boolean(rawOfficial && typeof rawOfficial === 'string' && rawOfficial.trim().startsWith('['));
}

export async function uploadMediaToStorage(
  file: File,
  folder: 'logos' | 'thumbnails' | 'avatars',
  ownerId?: string
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
    const safeExt = ['png', 'jpg', 'jpeg', 'webp'].includes(ext) ? ext : 'webp';
    const prefix = folder === 'avatars' && ownerId ? `avatars/${ownerId}` : folder;
    const path = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
    const { error } = await supabase.storage.from('media').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) return null;
    const { data } = supabase.storage.from('media').getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

/**
 * Uploads sensitive files (payment vouchers, support attachments) to private buckets
 * under `<userId>/<timestamp>-<file>` and returns a canonical `storage://<bucket>/<path>` URI.
 */
export async function uploadPrivateFileToStorage(
  bucket: 'payment-files' | 'support-files',
  userId: string,
  file: File
): Promise<string | null> {
  if (!isSupabaseConfigured() || !userId) return null;
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
    const safeExt = ['png', 'jpg', 'jpeg', 'webp', 'pdf'].includes(ext) ? ext : 'webp';
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) return null;
    return `storage://${bucket}/${path}`;
  } catch {
    return null;
  }
}

/**
 * Resolves a `storage://<bucket>/<path>` URI (or legacy public bucket URL) into a
 * time-limited signed URL (1 hour) so private vouchers and support attachments stay protected.
 */
export async function resolveStorageUrl(rawUrl?: string | null): Promise<string | null> {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) return rawUrl;

  if (rawUrl.startsWith('storage://')) {
    if (!isSupabaseConfigured()) return null;
    const withoutScheme = rawUrl.slice('storage://'.length);
    const slashIdx = withoutScheme.indexOf('/');
    if (slashIdx <= 0) return null;
    const bucket = withoutScheme.slice(0, slashIdx);
    const path = withoutScheme.slice(slashIdx + 1);
    try {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
      if (!error && data?.signedUrl) return data.signedUrl;
    } catch {
      return null;
    }
    return null;
  }

  // Upgrade legacy public URLs pointing to now-private buckets
  const privateBucketMatch = rawUrl.match(/\/storage\/v1\/object\/public\/(payment-files|support-files)\/(.+)$/);
  if (privateBucketMatch && isSupabaseConfigured()) {
    const [, bucket, path] = privateBucketMatch;
    try {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
      if (!error && data?.signedUrl) return data.signedUrl;
    } catch {
      return rawUrl;
    }
  }

  return rawUrl;
}

export async function syncRowToSupabase(
  table: string,
  row: Record<string, unknown>,
  onConflict?: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = onConflict
      ? await supabase.from(table).upsert(row, { onConflict })
      : await supabase.from(table).upsert(row);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteRowFromSupabase(
  table: string,
  matchColumn: string,
  value: string | number
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await supabase.from(table).delete().eq(matchColumn, value);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchRowsFromSupabase<T>(
  table: string,
  orderBy?: { column: string; ascending?: boolean }
): Promise<T[] | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    let query = supabase.from(table).select('*');
    if (orderBy) {
      query = query.order(orderBy.column, { ascending: orderBy.ascending ?? false });
    }
    const { data, error } = await query;
    if (error || !data) return null;
    return data as T[];
  } catch {
    return null;
  }
}

export async function fetchSingleFromSupabase<T>(
  table: string,
  matchColumn: string,
  value: string | number
): Promise<T | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq(matchColumn, value)
      .maybeSingle();
    if (error || !data) return null;
    return data as T;
  } catch {
    return null;
  }
}
