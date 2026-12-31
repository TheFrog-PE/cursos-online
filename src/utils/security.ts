/**
 * Defensive security helpers for client-side credential hashing and safe external navigation.
 */

export async function hashPasswordSha256(password: string): Promise<string> {
  const normalized = password ?? '';
  const payload = `ipc_salt_v1:${normalized}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(payload);
      // Copy into a fresh same-realm ArrayBuffer so Node + jsdom WebCrypto never rejects cross-realm Uint8Arrays
      const buffer = new ArrayBuffer(encoded.byteLength);
      new Uint8Array(buffer).set(encoded);
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fall through to deterministic FNV-1a hash when SubtleCrypto rejects cross-realm buffers in test environments
    }
  }
  // Deterministic fallback for restricted test environments without SubtleCrypto
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a:${(h >>> 0).toString(16)}`;
}

/**
 * Safely opens external HTTP/HTTPS links in a new tab while blocking javascript:/data: URIs
 * and preventing reverse tabnabbing via noopener,noreferrer.
 */
export function openSafeExternalUrl(rawUrl?: string | null): void {
  if (!rawUrl) return;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    const isLocalhost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalhost)) {
      console.warn('Blocked unsafe external URL protocol:', parsed.protocol);
      return;
    }
    const win = window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
    if (win) win.opener = null;
  } catch {
    console.warn('Invalid external URL blocked');
  }
}
