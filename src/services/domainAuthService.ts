/**
 * domainAuthService.ts
 * ----------------------------------------------------------------------------
 * Registro y validación de dominios empresariales habilitados para acceso
 * y flujo de bienvenida white-label.
 * ----------------------------------------------------------------------------
 */

const ENABLED_DOMAINS_KEY = 'ipc_enabled_domains';

export const DEFAULT_ENABLED_DOMAINS: ReadonlyArray<string> = [
  'thefrog.pe',
  'ipc.edu.pe',
  'ipdcompliance.com',
  'demo.ipdcompliance',
];

export const ENABLED_DOMAINS = DEFAULT_ENABLED_DOMAINS;

const DOMAIN_LABEL_REGEX =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;

export function normalizeDomain(domain: string): string | null {
  if (typeof domain !== 'string') return null;
  const trimmed = domain.trim().toLowerCase();
  if (!trimmed || /\s/.test(trimmed) || trimmed.includes('@')) {
    return null;
  }
  if (!DOMAIN_LABEL_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function getEnabledDomains(): string[] {
  const result = new Set<string>(DEFAULT_ENABLED_DOMAINS);
  try {
    const raw = localStorage.getItem(ENABLED_DOMAINS_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string') {
            const normalized = normalizeDomain(item);
            if (normalized) {
              result.add(normalized);
            }
          }
        }
      }
    }
  } catch {
    // Ignorar JSON corrupto en localStorage y conservar dominios por defecto
  }
  return Array.from(result);
}

export function registerEnabledDomain(domain: string): string[] {
  const normalized = normalizeDomain(domain);
  if (!normalized) {
    throw new Error(`Dominio inválido: ${String(domain)}`);
  }
  const current = new Set<string>(getEnabledDomains());
  current.add(normalized);
  const customOnly = Array.from(current).filter(
    (d) => !DEFAULT_ENABLED_DOMAINS.includes(d),
  );
  try {
    localStorage.setItem(ENABLED_DOMAINS_KEY, JSON.stringify(customOnly));
  } catch (err) {
    console.error('[domainAuthService] Error guardando dominios habilitados:', err);
  }
  return Array.from(current);
}

export function resetEnabledDomains(): void {
  try {
    localStorage.removeItem(ENABLED_DOMAINS_KEY);
  } catch {
    // ignore
  }
}

export function getDomainFromEmail(email: string): string | null {
  if (typeof email !== 'string') return null;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return null;
  }
  const [localPart, domainPart] = parts;
  if (!localPart || /^\.|\.$|\.\./.test(localPart)) {
    return null;
  }
  return normalizeDomain(domainPart);
}

export function isEnabledDomainEmail(email: string): boolean {
  const domain = getDomainFromEmail(email);
  if (!domain) return false;
  return getEnabledDomains().includes(domain);
}
