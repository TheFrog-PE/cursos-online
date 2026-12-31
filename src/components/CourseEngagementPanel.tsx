import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageSquare,
  Star,
  Send,
  Reply,
  Pin,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { courseEngagementService } from '../services/courseEngagementService';
import type { CourseRatingStats, EngagementRole } from '../types/engagement';
import { CourseQuizPanel } from './CourseQuizPanel';

interface CourseEngagementPanelProps {
  courseId: number;
  lessonKey?: string;
  lessonLabel?: string;
  isEvent?: boolean;
  defaultTab?: 'comments' | 'reviews';
  onStatsChange?: (stats: CourseRatingStats) => void;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getRoleBadge(role: EngagementRole): { label: string; color: string; bg: string; border: string } | null {
  if (role === 'ADMIN') {
    return {
      label: 'Administrador',
      color: '#4ade80',
      bg: 'rgba(34, 197, 94, 0.14)',
      border: 'rgba(74, 222, 128, 0.4)',
    };
  }
  if (role === 'EDITOR') {
    return {
      label: 'Instructor',
      color: 'var(--primary-text)',
      bg: 'var(--primary-tint)',
      border: 'var(--primary-border)',
    };
  }
  return null;
}

export const CourseEngagementPanel: React.FC<CourseEngagementPanelProps> = ({
  courseId,
  lessonKey,
  lessonLabel,
  isEvent = false,
  defaultTab = 'comments',
  onStatsChange,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'comments' | 'reviews' | 'quiz'>(defaultTab);
  const [scope, setScope] = useState<'lesson' | 'all'>(lessonKey ? 'lesson' : 'all');
  const [version, setVersion] = useState(0);

  // Comment composer
  const [commentText, setCommentText] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Review composer
  const [selectedRating, setSelectedRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const isModerator = user?.role === 'ADMIN' || user?.role === 'EDITOR';

  useEffect(() => {
    void courseEngagementService.syncFromSupabase();
    const sync = () => setVersion(v => v + 1);
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const { allCourseComments, visibleComments, reviews, stats, myExistingReview } = useMemo(() => {
    void version;
    const allC = courseEngagementService.getComments(courseId);
    const filteredC =
      lessonKey && scope === 'lesson'
        ? allC.filter(c => c.lessonKey === lessonKey)
        : allC;
    const revs = courseEngagementService.getReviews(courseId);
    const ratingStats = courseEngagementService.getRatingStats(courseId);
    const mine = user?.id ? revs.find(r => r.userId === user.id) || null : null;
    return {
      allCourseComments: allC,
      visibleComments: filteredC,
      reviews: revs,
      stats: ratingStats,
      myExistingReview: mine,
    };
  }, [courseId, lessonKey, scope, version, user?.id]);

  useEffect(() => {
    onStatsChange?.(stats);
  }, [stats, onStatsChange]);

  useEffect(() => {
    if (myExistingReview) {
      setSelectedRating(myExistingReview.rating);
      setReviewTitle(myExistingReview.userTitle || '');
      setReviewComment(myExistingReview.comment);
    }
  }, [myExistingReview]);

  const flashFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(null), 2600);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !commentText.trim()) return;
    courseEngagementService.addComment({
      courseId,
      lessonKey: lessonKey && scope === 'lesson' ? lessonKey : 'general',
      lessonLabel:
        lessonKey && scope === 'lesson'
          ? lessonLabel || 'Lección actual'
          : isEvent
          ? 'General del evento'
          : 'General del curso',
      userId: user.id,
      userName: user.name,
      userRole: (user.role as EngagementRole) || 'STUDENT',
      content: commentText,
    });
    setCommentText('');
    setVersion(v => v + 1);
    flashFeedback('Comentario publicado.');
  };

  const handlePostReply = (commentId: string) => {
    if (!user || !replyText.trim()) return;
    courseEngagementService.addReply(commentId, {
      userId: user.id,
      userName: user.name,
      userRole: (user.role as EngagementRole) || 'STUDENT',
      content: replyText,
    });
    setReplyText('');
    setReplyingToId(null);
    setVersion(v => v + 1);
    flashFeedback('Respuesta publicada.');
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewComment.trim()) return;
    courseEngagementService.upsertReview({
      courseId,
      userId: user.id,
      userName: user.name,
      userTitle: reviewTitle,
      rating: selectedRating,
      comment: reviewComment,
    });
    setVersion(v => v + 1);
    flashFeedback(myExistingReview ? 'Tu reseña ha sido actualizada.' : '¡Gracias por valorar este programa!');
  };

  const displayRating = hoverRating || selectedRating;

  return (
    <section
      className="glass-panel"
      style={{
        marginTop: '40px',
        borderRadius: '20px',
        border: '1px solid var(--border-color)',
        backgroundColor: 'var(--bg-card)',
        overflow: 'hidden',
      }}
    >
      {/* Tabs Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '18px 24px',
          borderBottom: '1px solid var(--border-color)',
          backgroundColor: 'var(--overlay-light)',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setActiveTab('comments')}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              border: activeTab === 'comments' ? '1px solid var(--primary)' : '1px solid transparent',
              backgroundColor: activeTab === 'comments' ? 'rgba(var(--primary-rgb), 0.16)' : 'transparent',
              color: activeTab === 'comments' ? 'var(--text-main)' : 'var(--text-muted)',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <MessageSquare size={15} color={activeTab === 'comments' ? 'var(--primary-text)' : 'currentColor'} />
            Preguntas y Comentarios
            <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)' }}>
              {allCourseComments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              border: activeTab === 'reviews' ? '1px solid var(--primary)' : '1px solid transparent',
              backgroundColor: activeTab === 'reviews' ? 'rgba(var(--primary-rgb), 0.16)' : 'transparent',
              color: activeTab === 'reviews' ? 'var(--text-main)' : 'var(--text-muted)',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Star size={15} color={activeTab === 'reviews' ? '#f59e0b' : 'currentColor'} fill={activeTab === 'reviews' ? '#f59e0b' : 'none'} />
            Valoraciones y Reseñas
            <span style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '999px', backgroundColor: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b' }}>
              {stats.count > 0 ? `${stats.average} ★ (${stats.count})` : 'Nuevo'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            style={{
              padding: '10px 16px',
              borderRadius: '10px',
              border: activeTab === 'quiz' ? '1px solid var(--primary)' : '1px solid transparent',
              backgroundColor: activeTab === 'quiz' ? 'rgba(0, 78, 187, 0.16)' : 'transparent',
              color: activeTab === 'quiz' ? 'var(--text-main)' : 'var(--text-muted)',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <ClipboardCheck size={15} color={activeTab === 'quiz' ? '#4ade80' : 'currentColor'} />
            Evaluación
          </button>
        </div>

        {feedbackMsg && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#4ade80' }}>
            <CheckCircle2 size={14} /> {feedbackMsg}
          </div>
        )}
      </div>

      {/* Tab Body */}
      <div style={{ padding: '24px' }}>
        {activeTab === 'quiz' ? (
          <CourseQuizPanel courseId={courseId} />
        ) : activeTab === 'comments' ? (
          <div>
            {/* Lesson vs All Course scope toggle (only when inside lesson player) */}
            {lessonKey && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {scope === 'lesson'
                    ? `Mostrando preguntas de: ${lessonLabel || 'Lección actual'}`
                    : `Mostrando todos los comentarios ${isEvent ? 'del evento' : 'del curso'}`}
                </span>
                <div style={{ display: 'inline-flex', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '3px', gap: '3px' }}>
                  <button
                    type="button"
                    onClick={() => setScope('lesson')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      backgroundColor: scope === 'lesson' ? 'var(--primary)' : 'transparent',
                      color: scope === 'lesson' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                    }}
                  >
                    Esta lección
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('all')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      backgroundColor: scope === 'all' ? 'var(--primary)' : 'transparent',
                      color: scope === 'all' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                    }}
                  >
                    Todo el {isEvent ? 'evento' : 'curso'} ({allCourseComments.length})
                  </button>
                </div>
              </div>
            )}

            {/* New comment form */}
            <form onSubmit={handlePostComment} style={{ marginBottom: '26px' }}>
              <textarea
                rows={3}
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder={
                  lessonKey && scope === 'lesson'
                    ? `Haz una pregunta o comentario sobre "${lessonLabel || 'esta lección'}"...`
                    : `Escribe una pregunta o comentario sobre este ${isEvent ? 'evento' : 'curso'}...`
                }
                style={{
                  width: '100%',
                  backgroundColor: 'var(--overlay-light)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  color: 'var(--text-main)',
                  fontSize: '13px',
                  outline: 'none',
                  resize: 'vertical',
                  fontFamily: 'var(--font-body)',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="btn-primary"
                  style={{
                    padding: '10px 20px',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: 'none',
                    cursor: commentText.trim() ? 'pointer' : 'not-allowed',
                    opacity: commentText.trim() ? 1 : 0.5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                  }}
                >
                  <Send size={14} /> Publicar Comentario
                </button>
              </div>
            </form>

            {/* Comments list */}
            {visibleComments.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', borderRadius: '14px', border: '1px dashed var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' }}>
                Aún no hay preguntas ni comentarios aquí. ¡Sé el primero en participar!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {visibleComments.map(cmt => {
                  const roleBadge = getRoleBadge(cmt.userRole);
                  const canDelete = isModerator || (user?.id && cmt.userId === user.id);
                  return (
                    <div
                      key={cmt.id}
                      style={{
                        padding: '18px 20px',
                        borderRadius: '14px',
                        border: cmt.isPinned ? '1px solid var(--primary-border)' : '1px solid var(--border-color)',
                        backgroundColor: cmt.isPinned ? 'var(--primary-tint)' : 'var(--overlay-light)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <div style={{ width: '34px', height: '34px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'var(--primary-foreground, #ffffff)', fontSize: '11px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {cmt.userName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-main)' }}>{cmt.userName}</span>
                              {roleBadge && (
                                <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', color: roleBadge.color, backgroundColor: roleBadge.bg, border: `1px solid ${roleBadge.border}`, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <ShieldCheck size={10} /> {roleBadge.label}
                                </span>
                              )}
                              {cmt.isPinned && (
                                <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', color: 'var(--primary-text)', backgroundColor: 'var(--primary-tint)', border: '1px solid var(--primary-border)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Pin size={10} /> Fijado
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                              {formatShortDate(cmt.createdAt)}
                              {cmt.lessonLabel && cmt.lessonKey !== 'general' ? ` • ${cmt.lessonLabel}` : ''}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {isModerator && (
                            <button
                              type="button"
                              title={cmt.isPinned ? 'Desfijar' : 'Fijar arriba'}
                              onClick={() => {
                                courseEngagementService.togglePinComment(cmt.id);
                                setVersion(v => v + 1);
                              }}
                              style={{ padding: '6px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: cmt.isPinned ? 'var(--primary-text)' : 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}
                            >
                              <Pin size={13} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              title="Eliminar comentario"
                              onClick={() => {
                                courseEngagementService.deleteComment(cmt.id);
                                setVersion(v => v + 1);
                                flashFeedback('Comentario eliminado.');
                              }}
                              style={{ padding: '6px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: '#ef4444', cursor: 'pointer', display: 'flex' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      <p style={{ margin: '0 0 12px 0', fontSize: '13.5px', color: 'var(--text-main)', lineHeight: 1.6 }}>
                        {cmt.content}
                      </p>

                      <button
                        type="button"
                        onClick={() => setReplyingToId(replyingToId === cmt.id ? null : cmt.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--primary-text)', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <Reply size={13} /> Responder ({cmt.replies?.length || 0})
                      </button>

                      {/* Replies */}
                      {cmt.replies && cmt.replies.length > 0 && (
                        <div style={{ marginTop: '14px', paddingLeft: '16px', borderLeft: '2px solid var(--primary-border)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {cmt.replies.map(rep => {
                            const repBadge = getRoleBadge(rep.userRole);
                            return (
                              <div key={rep.id} style={{ padding: '12px 14px', borderRadius: '10px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                                  <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-main)' }}>{rep.userName}</span>
                                  {repBadge && (
                                    <span style={{ fontSize: '9.5px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', color: repBadge.color, backgroundColor: repBadge.bg, border: `1px solid ${repBadge.border}`, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <ShieldCheck size={9} /> {repBadge.label}
                                    </span>
                                  )}
                                  <span style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>{formatShortDate(rep.createdAt)}</span>
                                </div>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>{rep.content}</p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Inline Reply Box */}
                      {replyingToId === cmt.id && (
                        <div style={{ marginTop: '12px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                          <input
                            type="text"
                            value={replyText}
                            onChange={e => setReplyText(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' && replyText.trim()) {
                                e.preventDefault();
                                handlePostReply(cmt.id);
                              }
                            }}
                            placeholder="Escribe una respuesta..."
                            style={{ flex: 1, backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '9px', padding: '10px 12px', color: 'var(--text-main)', fontSize: '12.5px', outline: 'none' }}
                          />
                          <button
                            type="button"
                            onClick={() => handlePostReply(cmt.id)}
                            disabled={!replyText.trim()}
                            className="btn-primary"
                            style={{ padding: '10px 14px', borderRadius: '9px', fontSize: '12px', fontWeight: 700, border: 'none', cursor: replyText.trim() ? 'pointer' : 'not-allowed', opacity: replyText.trim() ? 1 : 0.5 }}
                          >
                            Enviar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Valoraciones y Reseñas Tab */
          <div>
            {/* Rating Summary + Distribution */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '24px',
                padding: '22px',
                borderRadius: '16px',
                backgroundColor: 'var(--overlay-light)',
                border: '1px solid var(--border-color)',
                marginBottom: '26px',
                alignItems: 'center',
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '44px', fontWeight: 800, color: '#f59e0b', lineHeight: 1 }}>
                  {stats.average.toFixed(1)}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '4px', margin: '10px 0 8px' }}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <Star
                      key={n}
                      size={18}
                      color="#f59e0b"
                      fill={n <= Math.round(stats.average) ? '#f59e0b' : 'none'}
                    />
                  ))}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {stats.count === 0
                    ? 'Aún sin reseñas verificadas'
                    : `${stats.count} ${stats.count === 1 ? 'valoración verificada' : 'valoraciones verificadas'}`}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {([5, 4, 3, 2, 1] as const).map(starNum => {
                  const count = stats.distribution[starNum] || 0;
                  const pct = stats.count > 0 ? Math.round((count / stats.count) * 100) : 0;
                  return (
                    <div key={starNum} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11.5px' }}>
                      <span style={{ width: '36px', color: 'var(--text-muted)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        {starNum} <Star size={11} color="#f59e0b" fill="#f59e0b" />
                      </span>
                      <div style={{ flex: 1, height: '7px', borderRadius: '999px', backgroundColor: 'var(--bg-card)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: '#f59e0b', borderRadius: '999px', transition: 'width 0.3s ease' }} />
                      </div>
                      <span style={{ width: '34px', textAlign: 'right', color: 'var(--text-dim)', fontWeight: 600 }}>{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit / Edit Review Form */}
            <form
              onSubmit={handleSubmitReview}
              style={{
                padding: '20px',
                borderRadius: '14px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--overlay-light)',
                marginBottom: '26px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--text-main)' }}>
                  {myExistingReview ? 'Actualiza tu valoración' : `Califica este ${isEvent ? 'evento' : 'curso'}`}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {([1, 2, 3, 4, 5] as const).map(n => (
                    <button
                      key={n}
                      type="button"
                      onMouseEnter={() => setHoverRating(n)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setSelectedRating(n)}
                      aria-label={`${n} estrellas`}
                      style={{ background: 'none', border: 'none', padding: '2px', cursor: 'pointer', display: 'flex' }}
                    >
                      <Star
                        size={22}
                        color="#f59e0b"
                        fill={n <= displayRating ? '#f59e0b' : 'none'}
                      />
                    </button>
                  ))}
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#f59e0b', marginLeft: '4px' }}>
                    {displayRating}/5
                  </span>
                </div>
              </div>

              <input
                type="text"
                value={reviewTitle}
                onChange={e => setReviewTitle(e.target.value)}
                placeholder="Tu cargo o perfil profesional (opcional, ej. Oficial de Cumplimiento)"
                style={{
                  width: '100%',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  color: 'var(--text-main)',
                  fontSize: '12.5px',
                  outline: 'none',
                  marginBottom: '10px',
                  boxSizing: 'border-box',
                }}
              />
              <textarea
                rows={3}
                value={reviewComment}
                onChange={e => setReviewComment(e.target.value)}
                placeholder="Cuéntale a otros miembros qué te pareció el contenido, la claridad del expositor y los casos prácticos..."
                style={{
                  width: '100%',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  color: 'var(--text-main)',
                  fontSize: '13px',
                  outline: 'none',
                  resize: 'vertical',
                  fontFamily: 'var(--font-body)',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button
                  type="submit"
                  disabled={!reviewComment.trim()}
                  className="btn-primary"
                  style={{
                    padding: '10px 20px',
                    borderRadius: '10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    border: 'none',
                    cursor: reviewComment.trim() ? 'pointer' : 'not-allowed',
                    opacity: reviewComment.trim() ? 1 : 0.5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                  }}
                >
                  <Star size={14} /> {myExistingReview ? 'Actualizar Reseña' : 'Publicar Reseña'}
                </button>
              </div>
            </form>

            {/* Reviews Grid */}
            {reviews.length === 0 ? (
              <div style={{ padding: '36px 20px', textAlign: 'center', borderRadius: '14px', border: '1px dashed var(--border-color)', color: 'var(--text-muted)', fontSize: '13px' }}>
                Aún no hay reseñas para este {isEvent ? 'evento' : 'curso'}. ¡Sé el primero en dejar tu valoración!
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
                {reviews.map(rev => {
                  const canDelete = isModerator || (user?.id && rev.userId === user.id);
                  return (
                    <div
                      key={rev.id}
                      style={{
                        padding: '18px',
                        borderRadius: '14px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--overlay-light)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <div style={{ display: 'flex', gap: '3px' }}>
                            {[1, 2, 3, 4, 5].map(n => (
                              <Star key={n} size={14} color="#f59e0b" fill={n <= rev.rating ? '#f59e0b' : 'none'} />
                            ))}
                          </div>
                          {canDelete && (
                            <button
                              type="button"
                              title="Eliminar reseña"
                              onClick={() => {
                                courseEngagementService.deleteReview(rev.id);
                                setVersion(v => v + 1);
                                flashFeedback('Reseña eliminada.');
                              }}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px', display: 'flex' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-main)', lineHeight: 1.6 }}>
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      </div>

                      <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '8px' }}>
                        <div>
                          <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-main)' }}>{rev.userName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{rev.userTitle || 'Miembro'}</div>
                        </div>
                        <span style={{ fontSize: '10.5px', color: 'var(--text-dim)', flexShrink: 0 }}>{formatShortDate(rev.createdAt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
