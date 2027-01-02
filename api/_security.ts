/**
 * api/_security.ts
 * Shared serverless security & anti-bot shield ($0 Vercel Hobby compatible).
 * Underscore prefix ensures Vercel does NOT expose this file as a public HTTP endpoint.
 */

export interface ServerlessRequestLike {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ServerlessResponseLike {
  status: (code: number) => { json: (data: unknown) => void };
  setHeader?: (name: string, value: string) => void;
}

interface RateBucket {
  timestamps: number[];
}

const RATE_BUCKETS = new Map<string, RateBucket>();
const MAX_TRACKED_KEYS = 2000;

const UUID_V4_LIKE_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4_LIKE_REGEX.test(value.trim());
}

export function getHeaderString(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string {
  if (!headers) return '';
  const lower = name.toLowerCase();
  const raw = headers[name] ?? headers[lower];
  if (Array.isArray(raw)) return raw[0] || '';
  return raw || '';
}

export function getClientIp(req: ServerlessRequestLike): string {
  const xff = getHeaderString(req.headers, 'x-forwarded-for');
  if (xff) {
    const firstIp = xff.split(',')[0]?.trim();
    if (firstIp) return firstIp.slice(0, 64);
  }
  const realIp = getHeaderString(req.headers, 'x-real-ip').trim();
  return (realIp || 'unknown-ip').slice(0, 64);
}

/**
 * Blocks cross-site POST requests (CSRF / external bot scripts) when browser Sec-Fetch-Site
 * or Origin headers explicitly indicate a foreign origin.
 */
export function isTrustedSameOrigin(req: ServerlessRequestLike): boolean {
  const secFetchSite = getHeaderString(req.headers, 'sec-fetch-site').toLowerCase().trim();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const origin = getHeaderString(req.headers, 'origin').trim();
  const host = (
    getHeaderString(req.headers, 'x-forwarded-host') ||
    getHeaderString(req.headers, 'host')
  )
    .split(',')[0]
    ?.trim()
    .toLowerCase();

  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost !== host) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Sliding-window rate limiter per warm Vercel instance (protects Resend & Supabase Auth quotas from bot bursts).
 */
export function checkSlidingRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (RATE_BUCKETS.size > MAX_TRACKED_KEYS) {
    for (const [k, bucket] of RATE_BUCKETS.entries()) {
      const fresh = bucket.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        RATE_BUCKETS.delete(k);
      } else {
        bucket.timestamps = fresh;
      }
    }
  }

  const existing = RATE_BUCKETS.get(key) ?? { timestamps: [] };
  existing.timestamps = existing.timestamps.filter((t) => t > cutoff);

  if (existing.timestamps.length >= maxRequests) {
    const oldest = existing.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    RATE_BUCKETS.set(key, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.timestamps.push(now);
  RATE_BUCKETS.set(key, existing);
  return { allowed: true, retryAfterSeconds: 0 };
}
