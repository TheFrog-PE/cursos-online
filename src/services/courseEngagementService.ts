import type {
  CommentReply,
  CourseComment,
  CourseRatingStats,
  CourseReview,
  EngagementRole,
} from '../types/engagement';
import {
  fetchRowsFromSupabase,
  syncRowToSupabase,
  deleteRowFromSupabase,
  isDemoModeEnabled,
  isSupabaseConfigured,
} from './supabaseSyncService';

const COMMENTS_STORAGE_KEY = 'ipc_course_comments';
const REVIEWS_STORAGE_KEY = 'ipc_course_reviews';

const DEMO_SEED_COMMENTS: CourseComment[] = [
  {
    id: 'cmt-seed-1',
    courseId: 2,
    lessonKey: 'general',
    lessonLabel: 'General del programa',
    userId: 'seed-student-1',
    userName: 'Valeria Paredes',
    userRole: 'STUDENT',
    content: '¿Las plantillas descargables del Módulo 3 incluyen formatos editables para implementación práctica?',
    createdAt: '2026-12-06T15:30:00.000Z',
    isPinned: true,
    replies: [
      {
        id: 'rep-seed-1',
        userId: 'seed-editor-1',
        userName: 'Equipo Académico',
        userRole: 'EDITOR',
        content: '¡Sí, Valeria! Todas las matrices y guías descargables están listas para adaptar en tu organización.',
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
    content: '¿El simulacro final incluye casos prácticos reales resueltos paso a paso?',
    createdAt: '2026-12-07T11:20:00.000Z',
    isPinned: false,
    replies: [
      {
        id: 'rep-seed-2',
        userId: 'seed-admin-1',
        userName: 'Coordinación Académica',
        userRole: 'ADMIN',
        content: 'Correcto, Rodrigo. Se incluyen casos actualizados y ejercicios prácticos guiados.',
        createdAt: '2026-12-07T12:05:00.000Z',
      },
    ],
  },
];

const DEMO_SEED_REVIEWS: CourseReview[] = [
  {
    id: 'rev-seed-1',
    courseId: 2,
    userId: 'seed-rev-1',
    userName: 'Jackeline Acuña',
    userTitle: 'Participante Verificada',
    rating: 5,
    comment: 'Excelente estructura metodológica, muy clara y directamente aplicable al trabajo diario.',
    createdAt: '2026-12-02T14:00:00.000Z',
  },
  {
    id: 'rev-seed-2',
    courseId: 1,
    userId: 'seed-rev-4',
    userName: 'Luis Fernando Vega',
    userTitle: 'Especialista',
    rating: 5,
    comment: 'Clarísimo el enfoque práctico de principio a fin. Muy recomendable.',
    createdAt: '2026-12-03T16:20:00.000Z',
  },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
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

function mapCommentRow(row: Record<string, any>): CourseComment {
  return {
    id: String(row.id),
    courseId: Number(row.course_id ?? row.courseId),
    lessonKey: String(row.lesson_key || row.lessonKey || 'general'),
    lessonLabel: String(row.lesson_label || row.lessonLabel || 'General'),
    userId: String(row.user_id || row.userId || ''),
    userName: String(row.user_name || row.userName || 'Estudiante'),
    userRole: (row.user_role || row.userRole || 'STUDENT') as EngagementRole,
    content: String(row.content || ''),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
    isPinned: Boolean(row.is_pinned ?? row.isPinned),
    replies: Array.isArray(row.replies) ? row.replies : [],
  };
}

function mapReviewRow(row: Record<string, any>): CourseReview {
  return {
    id: String(row.id),
    courseId: Number(row.course_id ?? row.courseId),
    userId: String(row.user_id || row.userId || ''),
    userName: String(row.user_name || row.userName || 'Estudiante'),
    userTitle: String(row.user_title || row.userTitle || 'Estudiante'),
    rating: Math.min(5, Math.max(1, Number(row.rating || 5))) as 1 | 2 | 3 | 4 | 5,
    comment: String(row.comment || ''),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
  };
}

function syncCommentToCloud(comment: CourseComment): void {
  void syncRowToSupabase('course_comments', {
    id: comment.id,
    course_id: Number(comment.courseId),
    lesson_key: comment.lessonKey || 'general',
    lesson_label: comment.lessonLabel || 'General',
    user_id: UUID_REGEX.test(comment.userId) ? comment.userId : null,
    user_name: comment.userName,
    user_role: comment.userRole,
    content: comment.content,
    is_pinned: Boolean(comment.isPinned),
    replies: comment.replies || [],
    created_at: comment.createdAt,
  });
}

export const courseEngagementService = {
  async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const [commentRows, reviewRows] = await Promise.all([
      fetchRowsFromSupabase<Record<string, any>>('course_comments', {
        column: 'created_at',
        ascending: false,
      }),
      fetchRowsFromSupabase<Record<string, any>>('course_reviews', {
        column: 'created_at',
        ascending: false,
      }),
    ]);

    if (commentRows) {
      writeJson(COMMENTS_STORAGE_KEY, commentRows.map(mapCommentRow));
    }
    if (reviewRows) {
      writeJson(REVIEWS_STORAGE_KEY, reviewRows.map(mapReviewRow));
    }
  },

  // ── Comments & Q&A ────────────────────────────────────────────
  getAllComments(): CourseComment[] {
    const seed = isDemoModeEnabled() || !isSupabaseConfigured() ? DEMO_SEED_COMMENTS : [];
    return readJson<CourseComment[]>(COMMENTS_STORAGE_KEY, seed);
  },

  getComments(courseId: number, lessonKey?: string): CourseComment[] {
    const all = this.getAllComments().filter((c) => Number(c.courseId) === Number(courseId));
    const filtered = lessonKey ? all.filter((c) => c.lessonKey === lessonKey) : all;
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
    syncCommentToCloud(next);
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
    let targetComment: CourseComment | null = null;
    const updated = all.map((c) => {
      if (c.id !== commentId) return c;
      targetComment = { ...c, replies: [...(c.replies || []), reply] };
      return targetComment;
    });
    if (!targetComment) return null;
    writeJson(COMMENTS_STORAGE_KEY, updated);
    syncCommentToCloud(targetComment);
    return reply;
  },

  togglePinComment(commentId: string): void {
    const all = this.getAllComments();
    let targetComment: CourseComment | null = null;
    const updated = all.map((c) => {
      if (c.id !== commentId) return c;
      targetComment = { ...c, isPinned: !c.isPinned };
      return targetComment;
    });
    writeJson(COMMENTS_STORAGE_KEY, updated);
    if (targetComment) syncCommentToCloud(targetComment);
  },

  deleteComment(commentId: string): void {
    const all = this.getAllComments();
    writeJson(
      COMMENTS_STORAGE_KEY,
      all.filter((c) => c.id !== commentId)
    );
    void deleteRowFromSupabase('course_comments', 'id', commentId);
  },

  // ── Ratings & Reviews ─────────────────────────────────────────
  getAllReviews(): CourseReview[] {
    const seed = isDemoModeEnabled() || !isSupabaseConfigured() ? DEMO_SEED_REVIEWS : [];
    return readJson<CourseReview[]>(REVIEWS_STORAGE_KEY, seed);
  },

  getReviews(courseId: number): CourseReview[] {
    return this.getAllReviews()
      .filter((r) => Number(r.courseId) === Number(courseId))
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
      (r) => Number(r.courseId) === Number(input.courseId) && r.userId === input.userId
    );
    const entry: CourseReview = {
      id:
        existingIdx !== -1
          ? all[existingIdx].id
          : `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseId: Number(input.courseId),
      userId: input.userId,
      userName: input.userName,
      userTitle: input.userTitle?.trim() || 'Estudiante',
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString(),
    };
    const next =
      existingIdx !== -1
        ? all.map((r, idx) => (idx === existingIdx ? entry : r))
        : [entry, ...all];
    writeJson(REVIEWS_STORAGE_KEY, next);

    void syncRowToSupabase('course_reviews', {
      id: entry.id,
      course_id: entry.courseId,
      user_id: UUID_REGEX.test(entry.userId) ? entry.userId : null,
      user_name: entry.userName,
      user_title: entry.userTitle,
      rating: entry.rating,
      comment: entry.comment,
      created_at: entry.createdAt,
    });

    return entry;
  },

  deleteReview(reviewId: string): void {
    const all = this.getAllReviews();
    writeJson(
      REVIEWS_STORAGE_KEY,
      all.filter((r) => r.id !== reviewId)
    );
    void deleteRowFromSupabase('course_reviews', 'id', reviewId);
  },

  getRatingStats(courseId: number): CourseRatingStats {
    const reviews = this.getReviews(courseId);
    const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (reviews.length === 0) {
      return { average: 0, count: 0, distribution };
    }
    let sum = 0;
    reviews.forEach((r) => {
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
