/**
 * certificateService.ts
 * Issues and verifies authentic certificates with unique verification codes (Supabase + local fallback).
 */
import { supabase } from './supabase';
import { isSupabaseConfigured, syncRowToSupabase } from './supabaseSyncService';

export interface VerifiableCertificate {
  verificationCode: string;
  userId?: string;
  studentName: string;
  courseId: number;
  courseTitle: string;
  institutionName: string;
  issuedAt: string;
  score?: number;
}

const CERTS_STORAGE_KEY = 'ipc_verifiable_certificates';

const INITIAL_CERTIFICATES: VerifiableCertificate[] = [
  {
    verificationCode: 'IPC-2026-OCPD01',
    studentName: 'Estudiante Prueba',
    courseId: 1,
    courseTitle: 'Certificación Oficial en OCPD: Protección de Datos Personales',
    institutionName: 'Instituto Peruano de Compliance',
    issuedAt: '2026-12-01T15:00:00.000Z',
    score: 96,
  },
  {
    verificationCode: 'IPC-2026-COMP02',
    studentName: 'Estudiante Prueba',
    courseId: 2,
    courseTitle: 'Especialista en Compliance',
    institutionName: 'Instituto Peruano de Compliance',
    issuedAt: '2026-12-08T18:30:00.000Z',
    score: 94,
  },
];

function readLocalCerts(): VerifiableCertificate[] {
  try {
    const raw = localStorage.getItem(CERTS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CERTS_STORAGE_KEY, JSON.stringify(INITIAL_CERTIFICATES));
      return INITIAL_CERTIFICATES;
    }
    return JSON.parse(raw) as VerifiableCertificate[];
  } catch {
    return INITIAL_CERTIFICATES;
  }
}

export const certificateService = {
  getAllLocal(): VerifiableCertificate[] {
    return readLocalCerts();
  },

  issueCertificate(input: {
    userId?: string;
    studentName: string;
    courseId: number;
    courseTitle: string;
    institutionName: string;
    score?: number;
  }): VerifiableCertificate {
    const all = readLocalCerts();
    const existing = all.find(
      c =>
        Number(c.courseId) === Number(input.courseId) &&
        c.studentName.toLowerCase() === input.studentName.toLowerCase()
    );
    if (existing) return existing;

    const code = `CERT-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const cert: VerifiableCertificate = {
      verificationCode: code,
      userId: input.userId,
      studentName: input.studentName,
      courseId: input.courseId,
      courseTitle: input.courseTitle,
      institutionName: input.institutionName,
      issuedAt: new Date().toISOString(),
      score: input.score,
    };

    try {
      localStorage.setItem(CERTS_STORAGE_KEY, JSON.stringify([cert, ...all]));
    } catch {
      // ignore
    }

    void syncRowToSupabase('certificates', {
      verification_code: cert.verificationCode,
      user_id: cert.userId || null,
      student_name: cert.studentName,
      course_id: cert.courseId,
      course_title: cert.courseTitle,
      institution_name: cert.institutionName,
      issued_at: cert.issuedAt,
      score: cert.score ?? null,
    });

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
            score: data.score ? Number(data.score) : undefined,
          };
        }
      } catch {
        // fallback to local
      }
    }

    return (
      readLocalCerts().find(c => c.verificationCode.toUpperCase() === normalized) || null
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
