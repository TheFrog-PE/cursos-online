/**
 * supabaseSyncService.ts
 * Resilient cloud sync layer ($0 Supabase Free tier) with graceful localStorage fallback.
 */
import { supabase } from './supabase';

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && !String(url).includes('placeholder'));
}

export async function uploadMediaToStorage(
  file: File,
  folder: 'logos' | 'thumbnails' | 'avatars'
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeExt = ['png', 'jpg', 'jpeg', 'webp'].includes(ext) ? ext : 'jpg';
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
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

export async function syncRowToSupabase(
  table: string,
  row: Record<string, unknown>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const { error } = await supabase.from(table).upsert(row);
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
