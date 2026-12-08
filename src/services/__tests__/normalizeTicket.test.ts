import { describe, it, expect } from 'vitest';
import { normalizeTicket } from '../api';

describe('normalizeTicket', () => {
  it('should return null or undefined as-is if passed falsy value', () => {
    expect(normalizeTicket(null)).toBeNull();
    expect(normalizeTicket(undefined)).toBeUndefined();
  });

  it('should map Supabase snake_case fields to camelCase and supply date fallback', () => {
    const rawSupabaseTicket = {
      id: 'ticket-123',
      title: 'Problema con lección',
      description: 'No carga el video',
      status: 'ABIERTO',
      image: 'https://example.com/img.jpg',
      created_at: '2026-11-12T10:00:00Z',
      ticket_messages: [
        {
          id: 'msg-1',
          sender: 'admin@ipdcompliance.com',
          dev_name: 'Tech Specialist',
          text: 'Estamos revisando el incidente',
          image: null,
          created_at: '2026-11-12T10:05:00Z'
        }
      ],
      profiles: {
        name: 'Juan Perez',
        email: 'juan@test.com'
      }
    };

    const normalized = normalizeTicket(rawSupabaseTicket);

    expect(normalized.id).toBe('ticket-123');
    expect(normalized.title).toBe('Problema con lección');
    expect(normalized.date).toBe('2026-11-12T10:00:00Z');
    expect(normalized.messages).toHaveLength(1);
    expect(normalized.messages[0]).toEqual({
      id: 'msg-1',
      sender: 'admin@ipdcompliance.com',
      text: 'Estamos revisando el incidente',
      image: null,
      date: '2026-11-12T10:05:00Z',
      devName: 'Tech Specialist'
    });
    expect(normalized.user).toEqual({
      name: 'Juan Perez',
      email: 'juan@test.com'
    });
  });

  it('should correctly handle legacy mock format with messages and date already populated', () => {
    const rawMockTicket = {
      id: 'ticket-456',
      title: 'Consulta certificado',
      description: '¿Cuándo se emite?',
      status: 'RESUELTO',
      date: '2026-11-11T12:00:00Z',
      messages: [
        {
          id: 'msg-2',
          sender: 'Dev',
          devName: 'Alice Dev',
          text: 'Se emitirá en 24 horas hábiles.',
          image: null,
          date: '2026-11-11T12:30:00Z'
        }
      ],
      user: {
        name: 'Maria Gomez',
        email: 'maria@test.com'
      },
      adminAgreedToClose: true,
      devAgreedToClose: true
    };

    const normalized = normalizeTicket(rawMockTicket);

    expect(normalized.date).toBe('2026-11-11T12:00:00Z');
    expect(normalized.messages[0].date).toBe('2026-11-11T12:30:00Z');
    expect(normalized.messages[0].devName).toBe('Alice Dev');
    expect(normalized.adminAgreedToClose).toBe(true);
    expect(normalized.devAgreedToClose).toBe(true);
  });

  it('should provide fallback ISO date when neither created_at nor date are present', () => {
    const rawWithoutDate = {
      id: 'ticket-789',
      title: 'Sin fecha',
      ticket_messages: [{ id: 'm-1', text: 'hola' }]
    };

    const normalized = normalizeTicket(rawWithoutDate);
    expect(normalized.date).toBeDefined();
    expect(new Date(normalized.date).toString()).not.toBe('Invalid Date');
    expect(normalized.messages[0].date).toBeDefined();
    expect(new Date(normalized.messages[0].date).toString()).not.toBe('Invalid Date');
  });
});
