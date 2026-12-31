/**
 * emailNotificationService.ts
 * Authenticated, non-blocking transactional email dispatcher via /api/send-email (Resend Free $0).
 */
import { supabase } from './supabase';

export const emailNotificationService = {
  async send(input: { to: string; subject: string; html: string }): Promise<void> {
    if (!input.to || !input.to.includes('@')) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(input),
      });
    } catch {
      // Non-blocking: never break user flow if offline or in local Vite dev
    }
  },

  notifyEventRegistration(to: string, studentName: string, eventTitle: string, eventDate?: string) {
    return this.send({
      to,
      subject: `Confirmación de inscripción: ${eventTitle}`,
      html: `<p>Hola <strong>${studentName}</strong>,</p><p>Tu inscripción al evento <strong>${eventTitle}</strong>${eventDate ? ` (${eventDate})` : ''} ha sido confirmada.</p>`,
    });
  },

  notifyPaymentApproved(to: string, studentName: string, courseTitle: string) {
    return this.send({
      to,
      subject: `Acceso habilitado: ${courseTitle}`,
      html: `<p>Hola <strong>${studentName}</strong>,</p><p>Tu pago para <strong>${courseTitle}</strong> fue aprobado. Ya puedes ingresar al campus y comenzar tus lecciones.</p>`,
    });
  },

  notifyCertificateIssued(to: string, studentName: string, courseTitle: string, verificationCode: string) {
    return this.send({
      to,
      subject: `Certificado emitido: ${courseTitle}`,
      html: `<p>Felicitaciones <strong>${studentName}</strong>,</p><p>Has obtenido tu certificado de <strong>${courseTitle}</strong>. Código de verificación pública: <code>${verificationCode}</code>.</p>`,
    });
  },
};
