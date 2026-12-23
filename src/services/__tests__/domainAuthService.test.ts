import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_ENABLED_DOMAINS,
  getDomainFromEmail,
  getEnabledDomains,
  isEnabledDomainEmail,
  normalizeDomain,
  registerEnabledDomain,
  resetEnabledDomains,
} from '../domainAuthService';

describe('domainAuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    resetEnabledDomains();
  });

  it('extracts and normalizes valid domains from emails while rejecting malformed emails', () => {
    expect(getDomainFromEmail('usuario@ipc.edu.pe')).toBe('ipc.edu.pe');
    expect(getDomainFromEmail('  USER@IPC.EDU.PE  ')).toBe('ipc.edu.pe');
    expect(getDomainFromEmail('student@demo.ipdcompliance')).toBe('demo.ipdcompliance');

    expect(getDomainFromEmail('')).toBeNull();
    expect(getDomainFromEmail('not-an-email')).toBeNull();
    expect(getDomainFromEmail('@ipc.edu.pe')).toBeNull();
    expect(getDomainFromEmail('user@')).toBeNull();
    expect(getDomainFromEmail('user name@ipc.edu.pe')).toBeNull();
    expect(getDomainFromEmail('user@ipc..edu.pe')).toBeNull();
    expect(getDomainFromEmail('a@b@ipc.edu.pe')).toBeNull();
    expect(getDomainFromEmail('.user@ipc.edu.pe')).toBeNull();
  });

  it('accepts default enabled enterprise domains and rejects lookalike or public domains', () => {
    for (const domain of DEFAULT_ENABLED_DOMAINS) {
      expect(isEnabledDomainEmail(`persona@${domain}`)).toBe(true);
    }
    expect(isEnabledDomainEmail('  USER@IPC.EDU.PE  ')).toBe(true);

    expect(isEnabledDomainEmail('user@gmail.com')).toBe(false);
    expect(isEnabledDomainEmail('user@fakeipc.edu.pe')).toBe(false);
    expect(isEnabledDomainEmail('user@ipc.edu.pe.evil.com')).toBe(false);
    expect(isEnabledDomainEmail('@ipc.edu.pe')).toBe(false);
    expect(isEnabledDomainEmail('not-an-email')).toBe(false);
  });

  it('registers custom enabled domains at runtime and handles corrupt localStorage gracefully', () => {
    expect(normalizeDomain('  MiEmpresa.COM  ')).toBe('miempresa.com');
    expect(normalizeDomain('invalid domain')).toBeNull();

    const updated = registerEnabledDomain('MiEmpresa.COM');
    expect(updated).toContain('miempresa.com');
    expect(isEnabledDomainEmail('ana@miempresa.com')).toBe(true);

    expect(() => registerEnabledDomain('not valid')).toThrow();

    localStorage.setItem('ipc_enabled_domains', '{corrupt-json');
    expect(getEnabledDomains()).toEqual([...DEFAULT_ENABLED_DOMAINS]);
  });
});
