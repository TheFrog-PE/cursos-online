/**
 * quizService.ts
 * Multi-Edu graded multiple-choice assessments per course (Supabase + local fallback).
 */
import { fetchRowsFromSupabase, syncRowToSupabase, isSupabaseConfigured } from './supabaseSyncService';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface QuizAttempt {
  id: string;
  courseId: number;
  userId: string;
  score: number; // 0 - 100
  passed: boolean;
  answers: Record<string, number>;
  submittedAt: string;
}

const ATTEMPTS_STORAGE_KEY = 'ipc_quiz_attempts';
export const PASSING_SCORE = 70;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const QUIZZES_BY_COURSE: Record<number, QuizQuestion[]> = {
  1: [
    {
      id: 'q1-1',
      prompt: '¿Qué ley peruana regula la Protección de Datos Personales?',
      options: ['Ley N° 29733', 'Ley N° 30424', 'Ley N° 26887', 'Ley N° 27444'],
      correctIndex: 0,
    },
    {
      id: 'q1-2',
      prompt: '¿Qué significan las siglas ARCO en protección de datos?',
      options: [
        'Acceso, Rectificación, Cancelación y Oposición',
        'Auditoría, Registro, Control y Operación',
        'Archivo, Revisión, Cumplimiento y Orden',
        'Autorización, Respaldo, Cifrado y Organización',
      ],
      correctIndex: 0,
    },
    {
      id: 'q1-3',
      prompt: '¿Cuál es el rol principal del Oficial de Datos Personales (DPO)?',
      options: [
        'Vender bases de datos comerciales',
        'Supervisar el cumplimiento normativo y gestionar riesgos de privacidad',
        'Administrar únicamente redes sociales',
        'Reemplazar al área de contabilidad',
      ],
      correctIndex: 1,
    },
  ],
  2: [
    {
      id: 'q2-1',
      prompt: '¿Qué norma ISO establece los requisitos para un Sistema de Gestión de Cumplimiento?',
      options: ['ISO 9001', 'ISO 37301', 'ISO 14001', 'ISO 45001'],
      correctIndex: 1,
    },
    {
      id: 'q2-2',
      prompt: '¿Cuál es un elemento esencial de un Modelo de Prevención eficaz?',
      options: [
        'Evitar cualquier canal de denuncias',
        'Identificación y matriz de riesgos con controles y canal de denuncias',
        'Ocultar las políticas al directorio',
        'No realizar capacitaciones periódicas',
      ],
      correctIndex: 1,
    },
    {
      id: 'q2-3',
      prompt: '¿Qué principio garantiza la confidencialidad y no represalia al denunciante?',
      options: [
        'Principio de publicidad obligatoria',
        'Protección del denunciante (canal ético confidencial)',
        'Silencio administrativo',
        'Rotación mensual de cargos',
      ],
      correctIndex: 1,
    },
  ],
};

const DEFAULT_QUIZ: QuizQuestion[] = [
  {
    id: 'qd-1',
    prompt: '¿Cuál es el objetivo principal de completar las evaluaciones del programa?',
    options: [
      'Validar la comprensión práctica de los contenidos aprendidos',
      'Bloquear el acceso a los materiales descargables',
      'Reemplazar la asistencia a sesiones en vivo',
      'Ninguna de las anteriores',
    ],
    correctIndex: 0,
  },
  {
    id: 'qd-2',
    prompt: '¿Qué porcentaje mínimo se requiere para aprobar esta evaluación?',
    options: ['50%', '60%', '70%', '100%'],
    correctIndex: 2,
  },
];

function readAttempts(): QuizAttempt[] {
  try {
    const raw = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as QuizAttempt[]) : [];
  } catch {
    return [];
  }
}

export const quizService = {
  async syncFromSupabase(userId?: string): Promise<void> {
    if (!isSupabaseConfigured() || !userId || !UUID_REGEX.test(userId)) return;
    const rows = await fetchRowsFromSupabase<Record<string, any>>('quiz_attempts', {
      column: 'submitted_at',
      ascending: false,
    });
    if (rows) {
      const mapped: QuizAttempt[] = rows.map((r) => ({
        id: String(r.id),
        courseId: Number(r.course_id),
        userId: String(r.user_id),
        score: Number(r.score || 0),
        passed: Boolean(r.passed),
        answers: (r.answers as Record<string, number>) || {},
        submittedAt: String(r.submitted_at || new Date().toISOString()),
      }));
      try {
        localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(mapped));
      } catch {
        // ignore
      }
    }
  },

  getQuestions(courseId: number): QuizQuestion[] {
    return QUIZZES_BY_COURSE[Number(courseId)] || DEFAULT_QUIZ;
  },

  getLatestAttempt(courseId: number, userId?: string): QuizAttempt | null {
    if (!userId) return null;
    const all = readAttempts()
      .filter((a) => Number(a.courseId) === Number(courseId) && a.userId === userId)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    return all[0] || null;
  },

  submitAttempt(courseId: number, userId: string, answers: Record<string, number>): QuizAttempt {
    const questions = this.getQuestions(courseId);
    let correct = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) correct += 1;
    });
    const score = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 100;
    const attempt: QuizAttempt = {
      id: `qz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseId: Number(courseId),
      userId,
      score,
      passed: score >= PASSING_SCORE,
      answers,
      submittedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify([attempt, ...readAttempts()]));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }

    if (UUID_REGEX.test(userId)) {
      void syncRowToSupabase('quiz_attempts', {
        id: attempt.id,
        course_id: attempt.courseId,
        user_id: attempt.userId,
        score: attempt.score,
        passed: attempt.passed,
        answers: attempt.answers,
        submitted_at: attempt.submittedAt,
      });
    }

    return attempt;
  },
};
