import {
  DEFAULT_LEXEDU_URL,
  initialBenefits,
  type Benefit,
  type EventRegistration,
} from '../types/benefits';

const BENEFITS_KEY = 'ipc_benefits';
const REGISTRATIONS_KEY = 'ipc_event_registrations';
const LEXEDU_URL_KEY = 'ipc_lexedu_url';

function notifyStorageChange() {
  window.dispatchEvent(new Event('storage'));
}

export const communityService = {
  // ── Beneficios y Cupones ──────────────────────────────────
  getBenefits(): Benefit[] {
    try {
      const saved = localStorage.getItem(BENEFITS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // fallback to initial seed
    }
    return [...initialBenefits];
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
    const idx = list.findIndex(b => b.id === benefit.id);
    const next = idx >= 0
      ? list.map(b => (b.id === benefit.id ? benefit : b))
      : [benefit, ...list];
    this.saveBenefits(next);
    return next;
  },

  deleteBenefit(id: string): Benefit[] {
    const next = this.getBenefits().filter(b => b.id !== id);
    this.saveBenefits(next);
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
    return this.getRegistrations().filter(r => Number(r.eventId) === Number(eventId));
  },

  getUserRegistrations(userId?: string): EventRegistration[] {
    if (!userId) return [];
    return this.getRegistrations().filter(r => r.userId === userId);
  },

  isUserRegistered(eventId: number, userId?: string): boolean {
    if (!userId) return false;
    return this.getRegistrations().some(
      r => Number(r.eventId) === Number(eventId) && r.userId === userId
    );
  },

  toggleEventRegistration(
    eventId: number,
    user: { id: string; name: string; email: string }
  ): { registered: boolean; list: EventRegistration[] } {
    const list = this.getRegistrations();
    const exists = list.some(
      r => Number(r.eventId) === Number(eventId) && r.userId === user.id
    );

    if (exists) {
      const next = list.filter(
        r => !(Number(r.eventId) === Number(eventId) && r.userId === user.id)
      );
      this.saveRegistrations(next);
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
    return { registered: true, list: next };
  },

  exportRegistrationsCsv(eventTitle: string, registrations: EventRegistration[]): void {
    const escapeCell = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Nombre', 'Correo Electrónico', 'Fecha de Inscripción'];
    const rows = registrations.map(r => [
      r.userName,
      r.userEmail,
      new Date(r.registeredAt).toLocaleString('es-PE'),
    ]);
    const csv = '\uFEFF' + [header, ...rows].map(row => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    link.download = `inscritos-${safeName || 'evento'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // ── Configuración Campus LEXEDU ───────────────────────────
  getLexeduUrl(): string {
    try {
      const saved = localStorage.getItem(LEXEDU_URL_KEY);
      if (saved && (saved.startsWith('https://') || saved.startsWith('http://'))) {
        return saved;
      }
    } catch {
      // ignore
    }
    return DEFAULT_LEXEDU_URL;
  },

  setLexeduUrl(url: string): string {
    const trimmed = url.trim();
    const valid = trimmed.startsWith('https://') || trimmed.startsWith('http://')
      ? trimmed
      : DEFAULT_LEXEDU_URL;
    try {
      localStorage.setItem(LEXEDU_URL_KEY, valid);
      notifyStorageChange();
    } catch {
      // ignore
    }
    return valid;
  },
};
