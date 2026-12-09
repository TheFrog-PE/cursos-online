import type {
  CommentReply,
  CourseComment,
  CourseRatingStats,
  CourseReview,
  EngagementRole,
} from '../types/engagement';

const COMMENTS_STORAGE_KEY = 'ipc_course_comments';
const REVIEWS_STORAGE_KEY = 'ipc_course_reviews';

const INITIAL_COMMENTS: CourseComment[] = [
  {
    id: 'cmt-seed-1',
    courseId: 2,
    lessonKey: 'general',
    lessonLabel: 'General del programa',
    userId: 'seed-student-1',
    userName: 'Valeria Paredes',
    userRole: 'STUDENT',
    content: '¿Las plantillas de matriz de riesgos ISO 37301 del Módulo 3 están adaptadas a la Ley N° 30424 en Perú?',
    createdAt: '2026-12-06T15:30:00.000Z',
    isPinned: true,
    replies: [
      {
        id: 'rep-seed-1',
        userId: 'seed-editor-1',
        userName: 'Equipo Académico IPC',
        userRole: 'EDITOR',
        content: '¡Sí, Valeria! Todas las matrices y checklists descargables incluyen el mapeo directo a la Ley N° 30424 y su reglamento vigente.',
        createdAt: '2026-12-06T16:12:00.000Z',
      },
    ],
  },
  {
    id: 'cmt-seed-2',
    courseId: 1,
    lessonKey: 'general',
    lessonLabel: 'General del programa',
    userId: 'seed-student-2',
    userName: 'Rodrigo Salazar',
    userRole: 'STUDENT',
    content: '¿El simulacro de acreditación OCPD incluye casos prácticos recientes de fiscalización de la ANPD?',
    createdAt: '2026-12-07T11:20:00.000Z',
    isPinned: false,
    replies: [
      {
        id: 'rep-seed-2',
        userId: 'seed-admin-1',
        userName: 'Admin Principal',
        userRole: 'ADMIN',
        content: 'Correcto, Rodrigo. Se han incorporado resoluciones 2025–2026 de la ANPD y ejercicios de atención de derechos ARCO.',
        createdAt: '2026-12-07T12:05:00.000Z',
      },
    ],
  },
  {
    id: 'cmt-seed-3',
    courseId: 4,
    lessonKey: 'general',
    lessonLabel: 'General del evento',
    userId: 'seed-student-3',
    userName: 'Camila Torres',
    userRole: 'STUDENT',
    content: '¿La grabación de la Masterclass quedará disponible aquí mismo después de la sesión en vivo?',
    createdAt: '2026-12-08T18:00:00.000Z',
    isPinned: true,
    replies: [
      {
        id: 'rep-seed-3',
        userId: 'seed-editor-1',
        userName: 'Equipo Académico IPC',
        userRole: 'EDITOR',
        content: 'Sí, Camila. Al finalizar la transmisión publicaremos la grabación y las diapositivas dentro de esta misma página.',
        createdAt: '2026-12-08T18:25:00.000Z',
      },
    ],
  },
];

const INITIAL_REVIEWS: CourseReview[] = [
  {
    id: 'rev-seed-1',
    courseId: 2,
    userId: 'seed-rev-1',
    userName: 'Jackeline Acuña',
    userTitle: 'Compliance Officer en empresa minera',
    rating: 5,
    comment: 'El programa más completo que he encontrado sobre compliance en el Perú. Los módulos de ISO 37301 y normativa local son invaluables para mi trabajo.',
    createdAt: '2026-12-02T14:00:00.000Z',
  },
  {
    id: 'rev-seed-2',
    courseId: 2,
    userId: 'seed-rev-2',
    userName: 'Martín Quiroga',
    userTitle: 'Gerente Legal en empresa financiera',
    rating: 5,
    comment: 'Gracias a esta especialización pude implementar el programa de compliance en mi empresa y superar la auditoría de la SMV sin observaciones.',
    createdAt: '2026-12-04T10:15:00.000Z',
  },
  {
    id: 'rev-seed-3',
    courseId: 2,
    userId: 'seed-rev-3',
    userName: 'Andrea Mendoza',
    userTitle: 'Oficial de Cumplimiento',
    rating: 4,
    comment: 'Excelente estructura curricular, equilibrada entre teoría y casos prácticos reales del mercado peruano.',
    createdAt: '2026-12-05T19:40:00.000Z',
  },
  {
    id: 'rev-seed-4',
    courseId: 1,
    userId: 'seed-rev-4',
    userName: 'Luis Fernando Vega',
    userTitle: 'Oficial de Datos Personales',
    rating: 5,
    comment: 'Clarísimo el enfoque práctico de la Ley N° 29733 y la gestión de brechas. Muy recomendable para quienes buscan acreditarse como DPO.',
    createdAt: '2026-12-03T16:20:00.000Z',
  },
  {
    id: 'rev-seed-5',
    courseId: 4,
    userId: 'seed-rev-5',
    userName: 'Patricia Huamán',
    userTitle: 'Abogada Corporativa',
    rating: 5,
    comment: 'Excelente actualización regulatoria 2026. Los expositores dominan el tema y respondieron todas las consultas en vivo.',
    createdAt: '2026-12-08T20:10:00.000Z',
  },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore quota errors
  }
}

export const courseEngagementService = {
  // ── Comments & Q&A ────────────────────────────────────────────
  getAllComments(): CourseComment[] {
    return readJson<CourseComment[]>(COMMENTS_STORAGE_KEY, INITIAL_COMMENTS);
  },

  getComments(courseId: number, lessonKey?: string): CourseComment[] {
    const all = this.getAllComments().filter(c => Number(c.courseId) === Number(courseId));
    const filtered = lessonKey ? all.filter(c => c.lessonKey === lessonKey) : all;
    return filtered.sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  },

  addComment(input: {
    courseId: number;
    lessonKey?: string;
    lessonLabel?: string;
    userId: string;
    userName: string;
    userRole: EngagementRole;
    content: string;
  }): CourseComment {
    const all = this.getAllComments();
    const next: CourseComment = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseId: Number(input.courseId),
      lessonKey: input.lessonKey || 'general',
      lessonLabel: input.lessonLabel || 'General',
      userId: input.userId,
      userName: input.userName,
      userRole: input.userRole,
      content: input.content.trim(),
      createdAt: new Date().toISOString(),
      isPinned: false,
      replies: [],
    };
    writeJson(COMMENTS_STORAGE_KEY, [next, ...all]);
    return next;
  },

  addReply(
    commentId: string,
    input: { userId: string; userName: string; userRole: EngagementRole; content: string }
  ): CommentReply | null {
    const all = this.getAllComments();
    const reply: CommentReply = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: input.userId,
      userName: input.userName,
      userRole: input.userRole,
      content: input.content.trim(),
      createdAt: new Date().toISOString(),
    };
    let found = false;
    const updated = all.map(c => {
      if (c.id !== commentId) return c;
      found = true;
      return { ...c, replies: [...(c.replies || []), reply] };
    });
    if (!found) return null;
    writeJson(COMMENTS_STORAGE_KEY, updated);
    return reply;
  },

  togglePinComment(commentId: string): void {
    const all = this.getAllComments();
    const updated = all.map(c => (c.id === commentId ? { ...c, isPinned: !c.isPinned } : c));
    writeJson(COMMENTS_STORAGE_KEY, updated);
  },

  deleteComment(commentId: string): void {
    const all = this.getAllComments();
    writeJson(COMMENTS_STORAGE_KEY, all.filter(c => c.id !== commentId));
  },

  // ── Ratings & Reviews ─────────────────────────────────────────
  getAllReviews(): CourseReview[] {
    return readJson<CourseReview[]>(REVIEWS_STORAGE_KEY, INITIAL_REVIEWS);
  },

  getReviews(courseId: number): CourseReview[] {
    return this.getAllReviews()
      .filter(r => Number(r.courseId) === Number(courseId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  upsertReview(input: {
    courseId: number;
    userId: string;
    userName: string;
    userTitle?: string;
    rating: 1 | 2 | 3 | 4 | 5;
    comment: string;
  }): CourseReview {
    const all = this.getAllReviews();
    const existingIdx = all.findIndex(
      r => Number(r.courseId) === Number(input.courseId) && r.userId === input.userId
    );
    const entry: CourseReview = {
      id: existingIdx !== -1 ? all[existingIdx].id : `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseId: Number(input.courseId),
      userId: input.userId,
      userName: input.userName,
      userTitle: input.userTitle?.trim() || 'Miembro IPC',
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString(),
    };
    const next =
      existingIdx !== -1
        ? all.map((r, idx) => (idx === existingIdx ? entry : r))
        : [entry, ...all];
    writeJson(REVIEWS_STORAGE_KEY, next);
    return entry;
  },

  deleteReview(reviewId: string): void {
    const all = this.getAllReviews();
    writeJson(REVIEWS_STORAGE_KEY, all.filter(r => r.id !== reviewId));
  },

  getRatingStats(courseId: number): CourseRatingStats {
    const reviews = this.getReviews(courseId);
    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (reviews.length === 0) {
      return { average: 4.9, count: 0, distribution };
    }
    let sum = 0;
    reviews.forEach(r => {
      const clamped = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      distribution[clamped] += 1;
      sum += clamped;
    });
    return {
      average: Number((sum / reviews.length).toFixed(1)),
      count: reviews.length,
      distribution,
    };
  },
};
