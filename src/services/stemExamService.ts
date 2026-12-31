/**
 * stemExamService.ts
 * Gestión de Evaluaciones y Prácticas Calificadas STEM (Matemática, Física, Química)
 * por Salón. Persistencia bidireccional en Supabase ($0) + caché localStorage.
 */
import {
  fetchRowsFromSupabase,
  syncRowToSupabase,
  isDemoModeEnabled,
  isSupabaseConfigured,
} from './supabaseSyncService';

export interface ClassroomAssessment {
  id: string;
  classroomId: string;
  subject: string;
  title: string;
  instructions: string;
  dueDate: string; // YYYY-MM-DD
  pdfUrl?: string;
  attachmentImage?: string;
  authorName: string;
  createdAt: string;
}

export interface ClassroomSubmission {
  id: string;
  assessmentId: string;
  classroomId: string;
  studentEmail: string;
  studentName: string;
  answerText: string;
  sketchImage?: string;
  grade?: number; // 0 - 20
  feedback?: string;
  submittedAt: string;
}

const KEYS = {
  assessments: 'ipc_edu_stem_assessments',
  submissions: 'ipc_edu_stem_submissions',
} as const;

const NEXT_WEEK = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

const SEED_ASSESSMENTS: ClassroomAssessment[] = [
  {
    id: 'eval-fisica-1',
    classroomId: 'salon-3a-2026',
    subject: 'Física',
    title: 'Práctica Calificada 1: Vectores y Plano Inclinado',
    instructions:
      'Calcula la aceleración de un bloque de m = 5 kg sobre un plano inclinado θ = 30° sin fricción (g = 9.8 m/s²). Dibuja el diagrama de cuerpo libre en la pizarra usando F = m·a.',
    dueDate: NEXT_WEEK,
    authorName: 'Prof. Carlos Mendoza',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'eval-quimica-1',
    classroomId: 'salon-3a-2026',
    subject: 'Química',
    title: 'Evaluación: Balanceo de Ecuaciones Químicas',
    instructions:
      'Balancea la siguiente reacción por tanteo: H₂SO₄ + NaOH → Na₂SO₄ + H₂O e indica los coeficientes estequiométricos.',
    dueDate: NEXT_WEEK,
    authorName: 'Prof. Elena Rojas',
    createdAt: new Date(Date.now() - 43200000).toISOString(),
  },
];

const SEED_SUBMISSIONS: ClassroomSubmission[] = [
  {
    id: 'sub-1',
    assessmentId: 'eval-quimica-1',
    classroomId: 'salon-3a-2026',
    studentEmail: 'mateo.silva@institucion.edu.pe',
    studentName: 'Mateo Silva',
    answerText: 'H₂SO₄ + 2 NaOH → Na₂SO₄ + 2 H₂O. Coeficientes: 1, 2, 1, 2.',
    grade: 18,
    feedback: 'Excelente procedimiento y balanceo correcto.',
    submittedAt: new Date(Date.now() - 21600000).toISOString(),
  },
];

function readList<T>(key: string, demoFallback: T[]): T[] {
  const fallback = isDemoModeEnabled() || !isSupabaseConfigured() ? demoFallback : [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (fallback.length > 0) {
        localStorage.setItem(key, JSON.stringify(fallback));
      }
      return fallback;
    }
    return JSON.parse(raw) as T[];
  } catch {
    return fallback;
  }
}

function writeList<T>(key: string, list: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore quota errors
  }
}

export const stemExamService = {
  async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const [assessmentRows, submissionRows] = await Promise.all([
      fetchRowsFromSupabase<Record<string, any>>('classroom_assessments', {
        column: 'created_at',
        ascending: false,
      }),
      fetchRowsFromSupabase<Record<string, any>>('classroom_submissions', {
        column: 'submitted_at',
        ascending: false,
      }),
    ]);

    if (assessmentRows && assessmentRows.length > 0) {
      writeList<ClassroomAssessment>(
        KEYS.assessments,
        assessmentRows.map((r) => ({
          id: String(r.id),
          classroomId: String(r.classroom_id),
          subject: String(r.subject || ''),
          title: String(r.title || ''),
          instructions: String(r.instructions || ''),
          dueDate: String(r.due_date || ''),
          pdfUrl: r.pdf_url || undefined,
          attachmentImage: r.attachment_image || undefined,
          authorName: String(r.author_name || ''),
          createdAt: String(r.created_at || new Date().toISOString()),
        }))
      );
    }

    if (submissionRows) {
      writeList<ClassroomSubmission>(
        KEYS.submissions,
        submissionRows.map((r) => ({
          id: String(r.id),
          assessmentId: String(r.assessment_id),
          classroomId: String(r.classroom_id),
          studentEmail: String(r.student_email || '').toLowerCase().trim(),
          studentName: String(r.student_name || ''),
          answerText: String(r.answer_text || ''),
          sketchImage: r.sketch_image || undefined,
          grade: r.grade !== null && r.grade !== undefined ? Number(r.grade) : undefined,
          feedback: r.feedback || undefined,
          submittedAt: String(r.submitted_at || new Date().toISOString()),
        }))
      );
    }
  },

  getAssessments(classroomId?: string): ClassroomAssessment[] {
    const all = readList<ClassroomAssessment>(KEYS.assessments, SEED_ASSESSMENTS);
    return (classroomId ? all.filter((a) => a.classroomId === classroomId) : all).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  createAssessment(input: Omit<ClassroomAssessment, 'id' | 'createdAt'>): ClassroomAssessment {
    const all = this.getAssessments();
    const created: ClassroomAssessment = {
      ...input,
      id: `eval-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    writeList(KEYS.assessments, [created, ...all]);
    void syncRowToSupabase('classroom_assessments', {
      id: created.id,
      classroom_id: created.classroomId,
      subject: created.subject,
      title: created.title,
      instructions: created.instructions,
      due_date: created.dueDate,
      pdf_url: created.pdfUrl ?? null,
      attachment_image: created.attachmentImage ?? null,
      author_name: created.authorName,
      created_at: created.createdAt,
    });
    return created;
  },

  getSubmissions(assessmentId?: string): ClassroomSubmission[] {
    const all = readList<ClassroomSubmission>(KEYS.submissions, SEED_SUBMISSIONS);
    return (assessmentId ? all.filter((s) => s.assessmentId === assessmentId) : all).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  },

  submitAnswer(input: Omit<ClassroomSubmission, 'id' | 'submittedAt'>): ClassroomSubmission {
    const all = readList<ClassroomSubmission>(KEYS.submissions, SEED_SUBMISSIONS);
    const cleanEmail = input.studentEmail.toLowerCase().trim();
    const created: ClassroomSubmission = {
      ...input,
      studentEmail: cleanEmail,
      id: `sub-${Date.now()}`,
      submittedAt: new Date().toISOString(),
    };
    writeList(KEYS.submissions, [created, ...all]);
    void syncRowToSupabase('classroom_submissions', {
      id: created.id,
      assessment_id: created.assessmentId,
      classroom_id: created.classroomId,
      student_email: created.studentEmail,
      student_name: created.studentName,
      answer_text: created.answerText,
      sketch_image: created.sketchImage ?? null,
      grade: created.grade ?? null,
      feedback: created.feedback ?? null,
      submitted_at: created.submittedAt,
    });
    return created;
  },

  gradeSubmission(submissionId: string, grade: number, feedback: string): void {
    const all = readList<ClassroomSubmission>(KEYS.submissions, SEED_SUBMISSIONS);
    const updated = all.map((s) =>
      s.id === submissionId ? { ...s, grade, feedback } : s
    );
    writeList(KEYS.submissions, updated);
    const target = updated.find((s) => s.id === submissionId);
    if (target) {
      void syncRowToSupabase('classroom_submissions', {
        id: target.id,
        assessment_id: target.assessmentId,
        classroom_id: target.classroomId,
        student_email: target.studentEmail,
        student_name: target.studentName,
        answer_text: target.answerText,
        sketch_image: target.sketchImage ?? null,
        grade: target.grade ?? null,
        feedback: target.feedback ?? null,
        submitted_at: target.submittedAt,
      });
    }
  },
};
