/**
 * auditService.ts
 * Lightweight audit trail (ISO 27001) with local persistence + async Supabase sync.
 */
import { syncRowToSupabase } from './supabaseSyncService';

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entity: string;
  details?: string;
  createdAt: string;
}

const AUDIT_STORAGE_KEY = 'ipc_audit_logs';
const MAX_LOCAL_LOGS = 100;

export const auditService = {
  getLogs(): AuditLogEntry[] {
    try {
      const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuditLogEntry[]) : [];
    } catch {
      return [];
    }
  },

  record(input: Omit<AuditLogEntry, 'id' | 'createdAt'>): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    try {
      const next = [entry, ...this.getLogs()].slice(0, MAX_LOCAL_LOGS);
      localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }

    void syncRowToSupabase('audit_logs', {
      id: entry.id,
      actor_email: entry.actorEmail,
      actor_role: entry.actorRole,
      action: entry.action,
      entity: entry.entity,
      details: entry.details || '',
      created_at: entry.createdAt,
    });

    return entry;
  },
};
