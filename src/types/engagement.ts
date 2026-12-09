export type EngagementRole = 'STUDENT' | 'EDITOR' | 'ADMIN';

export interface CommentReply {
  id: string;
  userId: string;
  userName: string;
  userRole: EngagementRole;
  content: string;
  createdAt: string;
}

export interface CourseComment {
  id: string;
  courseId: number;
  lessonKey: string; // 'general' or `${moduleIdx}_${lessonIdx}`
  lessonLabel?: string;
  userId: string;
  userName: string;
  userRole: EngagementRole;
  content: string;
  createdAt: string;
  isPinned?: boolean;
  replies: CommentReply[];
}

export interface CourseReview {
  id: string;
  courseId: number;
  userId: string;
  userName: string;
  userTitle?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string;
}

export interface CourseRatingStats {
  average: number;
  count: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}
