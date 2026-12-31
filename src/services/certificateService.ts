/**
 * certificateService.ts
 * Issues and verifies authentic certificates with unique verification codes (Supabase + local fallback).
 * Never invents fake certificates for students with 0% progress.
 */
import { supabase } from './supabase';
import {
  isSupabaseConfigured,
  isDemoModeEnabled,
  fetchRowsFromSupabase,
  syncRowToSupabase,
} from './supabaseSyncService';
import { emailNotificationService } from './emailNotificationService';

export interface VerifiableCertificate {
  verificationCode: string;
  userId?: string;
  studentEmail?: string;
  studentName: string;
  courseId: number;
  courseTitle: string;
  institutionName: string;
  issuedAt: string;
  score?: number;
}

const CERTS_STORAGE_KEY = 'ipc_verifiable_certificates';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Kept ONLY for public QR demo verification link (/verificar/IPC-2026-OCPD01) in demo mode;
// never attributed to random students on /certificados unless userId matches.
const DEMO_VERIFY_FIXTURES: VerifiableCertificate[] = [
  {
    verificationCode: 'IPC-2026-OCPD01',
    userId: 'demo-fixture-public',
    studentName: 'Participante de Demostración',
    courseId: 1,
    courseTitle: 'Programa de Especialización en Protección de Datos',
    institutionName: 'Campus Institucional',
    issuedAt: '2026-12-01T15:00:00.000Z',
    score: 96,
  },
];

function readLocalCerts(): VerifiableCertificate[] {
  try {
    const raw = localStorage.getItem(CERTS_STORAGE_KEY);
    if (!raw) {
      return isDemoModeEnabled() ? [...DEMO_VERIFY_FIXTURES] : [];
    }
    return JSON.parse(raw) as VerifiableCertificate[];
  } catch {
    return [];
  }
}

export const certificateService = {
  getAllLocal(): VerifiableCertificate[] {
    return readLocalCerts();
  },

  getUserCertificates(userId?: string, studentName?: string): VerifiableCertificate[] {
    if (!userId && !studentName) return [];
    return readLocalCerts().filter((c) => {
      if (c.userId === 'demo-fixture-public') return false;
      if (userId && c.userId) return c.userId === userId;
      if (studentName) return c.studentName.toLowerCase().trim() === studentName.toLowerCase().trim();
      return false;
    });
  },

  async syncUserCertificatesFromSupabase(userId?: string): Promise<VerifiableCertificate[]> {
    if (!isSupabaseConfigured() || !userId || !UUID_REGEX.test(userId)) {
      return this.getUserCertificates(userId);
    }
    const rows = await fetchRowsFromSupabase<Record<string, any>>('certificates', {
      column: 'issued_at',
      ascending: false,
    });
    if (rows) {
      const userCerts: VerifiableCertificate[] = rows
        .filter((r) => r.user_id === userId)
        .map((data) => ({
          verificationCode: String(data.verification_code),
          userId: data.user_id ?? undefined,
          studentName: String(data.student_name),
          courseId: Number(data.course_id),
          courseTitle: String(data.course_title),
          institutionName: String(data.institution_name),
          issuedAt: String(data.issued_at),
          score: data.score !== null && data.score !== undefined ? Number(data.score) : undefined,
        }));
      try {
        const others = readLocalCerts().filter((c) => c.userId !== userId);
        localStorage.setItem(CERTS_STORAGE_KEY, JSON.stringify([...userCerts, ...others]));
      } catch {
        // ignore
      }
      return userCerts;
    }
    return this.getUserCertificates(userId);
  },

  issueCertificate(input: {
    userId?: string;
    studentEmail?: string;
    studentName: string;
    courseId: number;
    courseTitle: string;
    institutionName: string;
    score?: number;
  }): VerifiableCertificate {
    const all = readLocalCerts();
    const existing = all.find(
      (c) =>
        c.userId !== 'demo-fixture-public' &&
        Number(c.courseId) === Number(input.courseId) &&
        ((input.userId && c.userId === input.userId) ||
          c.studentName.toLowerCase() === input.studentName.toLowerCase())
    );
    if (existing) return existing;

    const code = `CERT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const cert: VerifiableCertificate = {
      verificationCode: code,
      userId: input.userId,
      studentEmail: input.studentEmail,
      studentName: input.studentName,
      courseId: Number(input.courseId),
      courseTitle: input.courseTitle,
      institutionName: input.institutionName,
      issuedAt: new Date().toISOString(),
      score: input.score,
    };

    try {
      localStorage.setItem(CERTS_STORAGE_KEY, JSON.stringify([cert, ...all]));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }

    void syncRowToSupabase('certificates', {
      verification_code: cert.verificationCode,
      user_id: cert.userId && UUID_REGEX.test(cert.userId) ? cert.userId : null,
      student_name: cert.studentName,
      course_id: cert.courseId,
      course_title: cert.courseTitle,
      institution_name: cert.institutionName,
      issued_at: cert.issuedAt,
      score: cert.score ?? null,
    });

    if (input.studentEmail) {
      void emailNotificationService.notifyCertificateIssued(
        input.studentEmail,
        cert.studentName,
        cert.courseTitle,
        cert.verificationCode
      );
    }

    return cert;
  },

  async verifyByCode(code: string): Promise<VerifiableCertificate | null> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('certificates')
          .select('*')
          .eq('verification_code', normalized)
          .maybeSingle();
        if (!error && data) {
          return {
            verificationCode: data.verification_code,
            userId: data.user_id ?? undefined,
            studentName: data.student_name,
            courseId: Number(data.course_id),
            courseTitle: data.course_title,
            institutionName: data.institution_name,
            issuedAt: data.issued_at,
            score: data.score !== null && data.score !== undefined ? Number(data.score) : undefined,
          };
        }
      } catch {
        // fallback to local
      }
    }

    return (
      readLocalCerts().find((c) => c.verificationCode.toUpperCase() === normalized) ||
      DEMO_VERIFY_FIXTURES.find((c) => c.verificationCode.toUpperCase() === normalized) ||
      null
    );
  },

  getVerificationUrl(code: string): string {
    if (typeof window === 'undefined') return `/verificar/${encodeURIComponent(code)}`;
    return `${window.location.origin}/verificar/${encodeURIComponent(code)}`;
  },

  getQrImageUrl(code: string): string {
    const verifyUrl = this.getVerificationUrl(code);
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&data=${encodeURIComponent(verifyUrl)}`;
  },
};
