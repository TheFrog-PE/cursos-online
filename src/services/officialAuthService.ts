/**
 * officialAuthService.ts
 * ----------------------------------------------------------------------------
 * Cryptographically verified official credentials via VITE_OFFICIAL_AUTH_HASHES.
 * - Zero plain-text passwords exist in source code or environment variables.
 * - Stores a salted SHA-256 `authProof` on `user_session` so DevTools tampering
 *   with `role` or `email` invalidates the proof and purges the session immediately.
 * ----------------------------------------------------------------------------
 */
import { hashPasswordSha256 } from '../utils/security';

export interface OfficialAccountRecord {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EDITOR' | 'STUDENT';
  passwordHash: string;
}

export interface VerifiedOfficialUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EDITOR' | 'STUDENT';
  authProof: string;
  avatarUrl?: string;
  phone?: string;
  country?: string;
  dni?: string;
  birthday?: string;
  gender?: string;
}

export function getOfficialAccountRecords(): OfficialAccountRecord[] {
  const raw = import.meta.env.VITE_OFFICIAL_AUTH_HASHES;
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfficialAccountRecord =>
        Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as OfficialAccountRecord).id === 'string' &&
            typeof (item as OfficialAccountRecord).name === 'string' &&
            typeof (item as OfficialAccountRecord).email === 'string' &&
            typeof (item as OfficialAccountRecord).passwordHash === 'string' &&
            ['ADMIN', 'EDITOR', 'STUDENT'].includes((item as OfficialAccountRecord).role)
        )
    );
  } catch {
    return [];
  }
}

export function hasOfficialAuthConfigured(): boolean {
  return getOfficialAccountRecords().length > 0;
}

async function computeSessionProof(acc: OfficialAccountRecord): Promise<string> {
  return hashPasswordSha256(`session_v1:${acc.email.toLowerCase().trim()}:${acc.role}:${acc.passwordHash}`);
}

export async function authenticateOfficialAccount(
  email: string,
  password: string
): Promise<VerifiedOfficialUser | null> {
  const accounts = getOfficialAccountRecords();
  if (accounts.length === 0) return null;

  const cleanEmail = email.toLowerCase().trim();
  const matched = accounts.find((a) => a.email.toLowerCase().trim() === cleanEmail);
  if (!matched) return null;

  const candidateHash = await hashPasswordSha256(password);
  const trimmedHash =
    password !== password.trim() ? await hashPasswordSha256(password.trim()) : candidateHash;
  if (candidateHash !== matched.passwordHash && trimmedHash !== matched.passwordHash) return null;

  const authProof = await computeSessionProof(matched);
  return {
    id: matched.id,
    name: matched.name,
    email: cleanEmail,
    role: matched.role,
    authProof,
  };
}

export async function verifyOfficialStoredSession(
  rawSession: string | null
): Promise<VerifiedOfficialUser | null> {
  if (!rawSession) return null;
  const accounts = getOfficialAccountRecords();
  if (accounts.length === 0) return null;

  try {
    const parsed = JSON.parse(rawSession) as Partial<VerifiedOfficialUser>;
    if (!parsed?.id || !parsed?.email || !parsed?.role || !parsed?.authProof) {
      return null;
    }
    const cleanEmail = parsed.email.toLowerCase().trim();
    const matched = accounts.find(
      (a) => a.email.toLowerCase().trim() === cleanEmail && a.role === parsed.role
    );
    if (!matched) return null;

    const expectedProof = await computeSessionProof(matched);
    if (parsed.authProof !== expectedProof) {
      return null;
    }

    return {
      id: matched.id,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : matched.name,
      email: cleanEmail,
      role: matched.role,
      authProof: expectedProof,
      avatarUrl: parsed.avatarUrl,
      phone: parsed.phone,
      country: parsed.country,
      dni: parsed.dni,
      birthday: parsed.birthday,
      gender: parsed.gender,
    };
  } catch {
    return null;
  }
}
