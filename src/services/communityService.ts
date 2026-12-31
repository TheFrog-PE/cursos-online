import {
  DEFAULT_LEXEDU_URL,
  initialBenefits,
  type Benefit,
  type EventRegistration,
} from '../types/benefits';
import {
  fetchRowsFromSupabase,
  syncRowToSupabase,
  deleteRowFromSupabase,
  isDemoModeEnabled,
  isOfflineFallbackAllowed,
  isSupabaseConfigured,
} from './supabaseSyncService';
import { emailNotificationService } from './emailNotificationService';

const BENEFITS_KEY = 'ipc_benefits';
const REGISTRATIONS_KEY = 'ipc_event_registrations';
const EXTERNAL_URL_KEY = 'ipc_lexedu_url';

function notifyStorageChange() {
  try {
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore
  }
}

function mapBenefitRow(row: Record<string, any>): Benefit {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    partner: String(row.partner || ''),
    category: (row.category as Benefit['category']) || 'Educación',
    discountLabel: String(row.discount_label || row.discountLabel || 'BENEFICIO'),
    couponCode: String(row.coupon_code || row.couponCode || ''),
    description: String(row.description || ''),
    validUntil: row.valid_until || row.validUntil || undefined,
    redeemUrl: row.redeem_url || row.redeemUrl || undefined,
    terms: row.terms || undefined,
    status: row.status === 'Pausado' ? 'Pausado' : 'Activo',
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
  };
}

function mapRegistrationRow(row: Record<string, any>): EventRegistration {
  return {
    id: String(row.id),
    eventId: Number(row.event_id ?? row.eventId),
    userId: String(row.user_id || row.userId || row.user_email || ''),
    userName: String(row.user_name || row.userName || ''),
    userEmail: String(row.user_email || row.userEmail || ''),
    registeredAt: String(row.registered_at || row.registeredAt || new Date().toISOString()),
  };
}

export const communityService = {
  /** Sincroniza beneficios e inscripciones desde Supabase hacia caché local. */
  async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured()) return;

    const [benefitRows, regRows] = await Promise.all([
      fetchRowsFromSupabase<Record<string, any>>('benefits', { column: 'created_at', ascending: false }),
      fetchRowsFromSupabase<Record<string, any>>('event_registrations', {
        column: 'registered_at',
        ascending: false,
      }),
    ]);

    let changed = false;
    if (benefitRows && benefitRows.length > 0) {
      localStorage.setItem(BENEFITS_KEY, JSON.stringify(benefitRows.map(mapBenefitRow)));
      changed = true;
    }
    if (regRows) {
      localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify(regRows.map(mapRegistrationRow)));
      changed = true;
    }
    if (changed) notifyStorageChange();
  },

  // ── Beneficios y Cupones ──────────────────────────────────
  getBenefits(): Benefit[] {
    try {
      const saved = localStorage.getItem(BENEFITS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // fallback
    }
    return isOfflineFallbackAllowed() ? [...initialBenefits] : [];
  },

  saveBenefits(list: Benefit[]): void {
    try {
      localStorage.setItem(BENEFITS_KEY, JSON.stringify(list));
      notifyStorageChange();
    } catch (err) {
      console.error('Error saving benefits:', err);
    }
  },

  upsertBenefit(benefit: Benefit): Benefit[] {
    const list = this.getBenefits();
    const idx = list.findIndex((b) => b.id === benefit.id);
    const next =
      idx >= 0 ? list.map((b) => (b.id === benefit.id ? benefit : b)) : [benefit, ...list];
    this.saveBenefits(next);

    void syncRowToSupabase('benefits', {
      id: benefit.id,
      title: benefit.title,
      partner: benefit.partner,
      category: benefit.category,
      discount_label: benefit.discountLabel,
      coupon_code: benefit.couponCode,
      description: benefit.description,
      valid_until: benefit.validUntil ?? null,
      redeem_url: benefit.redeemUrl ?? null,
      terms: benefit.terms ?? null,
      status: benefit.status,
      created_at: benefit.createdAt || new Date().toISOString(),
    });

    return next;
  },

  deleteBenefit(id: string): Benefit[] {
    const next = this.getBenefits().filter((b) => b.id !== id);
    this.saveBenefits(next);
    void deleteRowFromSupabase('benefits', 'id', id);
    return next;
  },

  // ── Inscripciones a Eventos ───────────────────────────────
  getRegistrations(): EventRegistration[] {
    try {
      const saved = localStorage.getItem(REGISTRATIONS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  },

  saveRegistrations(list: EventRegistration[]): void {
    try {
      localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify(list));
      notifyStorageChange();
    } catch (err) {
      console.error('Error saving event registrations:', err);
    }
  },

  getEventRegistrations(eventId: number): EventRegistration[] {
    return this.getRegistrations().filter((r) => Number(r.eventId) === Number(eventId));
  },

  getUserRegistrations(userId?: string, userEmail?: string): EventRegistration[] {
    if (!userId && !userEmail) return [];
    return this.getRegistrations().filter(
      (r) =>
        (userId && r.userId === userId) ||
        (userEmail && r.userEmail.toLowerCase() === userEmail.toLowerCase())
    );
  },

  isUserRegistered(eventId: number, userId?: string, userEmail?: string): boolean {
    if (!userId && !userEmail) return false;
    return this.getRegistrations().some(
      (r) =>
        Number(r.eventId) === Number(eventId) &&
        ((userId && r.userId === userId) ||
          (userEmail && r.userEmail.toLowerCase() === userEmail.toLowerCase()))
    );
  },

  toggleEventRegistration(
    eventId: number,
    user: { id: string; name: string; email: string },
    eventMeta?: { title?: string; date?: string }
  ): { registered: boolean; list: EventRegistration[] } {
    const list = this.getRegistrations();
    const existing = list.find(
      (r) =>
        Number(r.eventId) === Number(eventId) &&
        (r.userId === user.id || r.userEmail.toLowerCase() === user.email.toLowerCase())
    );

    if (existing) {
      const next = list.filter((r) => r.id !== existing.id);
      this.saveRegistrations(next);
      void deleteRowFromSupabase('event_registrations', 'id', existing.id);
      return { registered: false, list: next };
    }

    const entry: EventRegistration = {
      id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventId: Number(eventId),
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      registeredAt: new Date().toISOString(),
    };
    const next = [entry, ...list];
    this.saveRegistrations(next);

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      user.id
    );
    void syncRowToSupabase(
      'event_registrations',
      {
        id: entry.id,
        event_id: entry.eventId,
        user_id: isUuid ? user.id : null,
        user_name: entry.userName,
        user_email: entry.userEmail.toLowerCase(),
        registered_at: entry.registeredAt,
      },
      'event_id,user_email'
    );

    if (eventMeta?.title) {
      void emailNotificationService.notifyEventRegistration(
        user.email,
        user.name,
        eventMeta.title,
        eventMeta.date
      );
    }

    return { registered: true, list: next };
  },

  exportRegistrationsCsv(eventTitle: string, registrations: EventRegistration[]): void {
    const escapeCell = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Nombre', 'Correo Electrónico', 'Fecha de Inscripción'];
    const rows = registrations.map((r) => [
      r.userName,
      r.userEmail,
      new Date(r.registeredAt).toLocaleString('es-PE'),
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = eventTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `inscritos-${safeName || 'evento'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // ── Enlace a Portal Externo Institucional ─────────────────
  getLexeduUrl(): string {
    try {
      const saved = localStorage.getItem(EXTERNAL_URL_KEY);
      if (saved !== null) {
        return saved;
      }
    } catch {
      // ignore
    }
    return isDemoModeEnabled() ? DEFAULT_LEXEDU_URL : '';
  },

  setLexeduUrl(url: string): string {
    const trimmed = url.trim();
    const valid =
      !trimmed || trimmed.startsWith('https://') || trimmed.startsWith('http://') ? trimmed : '';
    try {
      localStorage.setItem(EXTERNAL_URL_KEY, valid);
      notifyStorageChange();
    } catch {
      // ignore
    }
    return valid;
  },
};
