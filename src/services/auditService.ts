/**
 * auditService.ts
 * Lightweight audit trail (ISO 27001) with bidirectional Supabase sync + local cache.
 */
import { fetchRowsFromSupabase, syncRowToSupabase } from './supabaseSyncService';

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

  async syncFromSupabase(): Promise<AuditLogEntry[]> {
    const rows = await fetchRowsFromSupabase<Record<string, any>>('audit_logs', {
      column: 'created_at',
      ascending: false,
    });
    if (rows && rows.length > 0) {
      const mapped: AuditLogEntry[] = rows.slice(0, MAX_LOCAL_LOGS).map((r) => ({
        id: String(r.id),
        actorEmail: String(r.actor_email || ''),
        actorRole: String(r.actor_role || ''),
        action: String(r.action || ''),
        entity: String(r.entity || ''),
        details: r.details || '',
        createdAt: String(r.created_at || new Date().toISOString()),
      }));
      try {
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(mapped));
      } catch {
        // ignore
      }
      return mapped;
    }
    return this.getLogs();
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
