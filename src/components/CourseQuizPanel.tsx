import React, { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, RotateCcw, AlertCircle, ExternalLink } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { PASSING_SCORE, quizService, type QuizAttempt } from '../services/quizService';
import { certificateService, type VerifiableCertificate } from '../services/certificateService';
import { getMergedCourses } from '../types/courses';

interface CourseQuizPanelProps {
  courseId: number;
}

export const CourseQuizPanel: React.FC<CourseQuizPanelProps> = ({ courseId }) => {
  const { user } = useAuth();
  const { brand } = useBrand();
  const questions = useMemo(() => quizService.getQuestions(courseId), [courseId]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [latestAttempt, setLatestAttempt] = useState<QuizAttempt | null>(() =>
    quizService.getLatestAttempt(courseId, user?.id)
  );
  const [issuedCert, setIssuedCert] = useState<VerifiableCertificate | null>(null);
  const [retaking, setRetaking] = useState(false);

  useEffect(() => {
    void quizService.syncFromSupabase(user?.id).then(() => {
      setLatestAttempt(quizService.getLatestAttempt(courseId, user?.id));
    });
  }, [courseId, user?.id]);

  const allAnswered = questions.every(q => answers[q.id] !== undefined);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !allAnswered) return;
    const attempt = quizService.submitAttempt(courseId, user.id, answers);
    setLatestAttempt(attempt);
    setRetaking(false);
    if (attempt.passed) {
      const course = getMergedCourses().find(c => Number(c.id) === Number(courseId));
      const cert = certificateService.issueCertificate({
        userId: user.id,
        studentEmail: user.email,
        studentName: user.name,
        courseId,
        courseTitle: course?.title || `Programa #${courseId}`,
        institutionName: brand.name,
        score: attempt.score,
      });
      setIssuedCert(cert);
    }
  };

  if (latestAttempt && !retaking) {
    const existingCert = issuedCert || certificateService
      .getUserCertificates(user?.id, user?.name)
      .find(c => Number(c.courseId) === Number(courseId));

    return (
      <div style={{ padding: '24px', borderRadius: '14px', border: latestAttempt.passed ? '1px solid rgba(74, 222, 128, 0.45)' : '1px solid rgba(245, 158, 11, 0.45)', backgroundColor: 'var(--overlay-light)', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '52px', height: '52px', borderRadius: '50%', backgroundColor: latestAttempt.passed ? 'rgba(34, 197, 94, 0.16)' : 'rgba(245, 158, 11, 0.16)', color: latestAttempt.passed ? '#4ade80' : '#f59e0b', marginBottom: '12px' }}>
          {latestAttempt.passed ? <Award size={26} /> : <AlertCircle size={26} />}
        </div>
        <h3 style={{ margin: '0 0 6px 0', fontSize: '20px', fontWeight: 800, color: 'var(--text-main)' }}>
          {latestAttempt.passed ? '¡Evaluación Aprobada!' : 'Evaluación no aprobada aún'}
        </h3>
        <p style={{ margin: '0 0 18px 0', fontSize: '13.5px', color: 'var(--text-muted)' }}>
          Tu calificación: <strong style={{ color: latestAttempt.passed ? '#4ade80' : '#f59e0b', fontSize: '16px' }}>{latestAttempt.score}%</strong> (mínimo aprobatorio: {PASSING_SCORE}%)
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {latestAttempt.passed && existingCert && (
            <a
              href={`/verificar/${encodeURIComponent(existingCert.verificationCode)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
              style={{ padding: '10px 18px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '7px' }}
            >
              <ExternalLink size={14} /> Ver Certificado QR ({existingCert.verificationCode})
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setRetaking(true);
            }}
            style={{ padding: '10px 18px', borderRadius: '10px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '7px' }}
          >
            <RotateCcw size={14} /> Volver a intentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
        Responde todas las preguntas ({questions.length}) para obtener tu calificación automática. Nota mínima aprobatoria: <strong>{PASSING_SCORE}%</strong>.
      </div>

      {questions.map((q, idx) => (
        <div key={q.id} style={{ padding: '18px', borderRadius: '14px', border: '1px solid var(--border-color)', backgroundColor: 'var(--overlay-light)' }}>
          <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '12px' }}>
            {idx + 1}. {q.prompt}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {q.options.map((opt, optIdx) => {
              const selected = answers[q.id] === optIdx;
              return (
                <label
                  key={optIdx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: selected ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                    backgroundColor: selected ? 'var(--primary-subtle)' : 'var(--bg-card)',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                    color: 'var(--text-main)',
                  }}
                >
                  <input
                    type="radio"
                    name={q.id}
                    checked={selected}
                    onChange={() => setAnswers(prev => ({ ...prev, [q.id]: optIdx }))}
                  />
                  <span>{opt}</span>
                </label>
              );
            })}
          </div>
        </div>
      ))}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="submit"
          disabled={!allAnswered}
          className="btn-primary"
          style={{
            padding: '11px 22px',
            borderRadius: '10px',
            fontSize: '12.5px',
            fontWeight: 700,
            border: 'none',
            cursor: allAnswered ? 'pointer' : 'not-allowed',
            opacity: allAnswered ? 1 : 0.5,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
          }}
        >
          <CheckCircle2 size={15} /> Enviar Evaluación
        </button>
      </div>
    </form>
  );
};
