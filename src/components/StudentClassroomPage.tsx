import React, { useState, useMemo, useEffect } from 'react';
import {
  School,
  Users,
  CalendarCheck,
  BookMarked,
  ShieldAlert,
  Award,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  ClipboardCheck,
  Send,
  KeyRound,
  ExternalLink,
} from 'lucide-react';
import { StudentSidebar } from './StudentSidebar';
import { StudentHeader } from './StudentHeader';
import { StudentFooter } from './StudentFooter';
import { useAuth } from '../contexts/AuthContext';
import { classroomService } from '../services/classroomService';
import { stemExamService } from '../services/stemExamService';
import { FormulaKeyboard, StemWhiteboard } from './StemToolsPanel';
import { openSafeExternalUrl } from '../utils/security';

export const StudentClassroomPage: React.FC = () => {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    void Promise.all([classroomService.syncFromSupabase(), stemExamService.syncFromSupabase()]).then(() => {
      setVersion((v) => v + 1);
    });
  }, []);

  const [openEvalId, setOpenEvalId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [sketchImage, setSketchImage] = useState('');

  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinSuccess, setJoinSuccess] = useState<string | null>(null);

  const studentEmail = (user?.email || '').toLowerCase().trim();
  const studentName = user?.name || 'Estudiante';

  const { classroom, teachers, attendance, agenda, assessments } = useMemo(() => {
    void version;
    if (!studentEmail) {
      return { classroom: null, teachers: [], attendance: [], agenda: [], assessments: [] };
    }
    const allMembers = classroomService.getMembers();
    const myMembership = allMembers.find(
      (m) => m.role === 'STUDENT' && m.userEmail.toLowerCase().trim() === studentEmail
    );
    const classrooms = classroomService.getClassrooms();
    // Strict classroom isolation (Fase D.1): NEVER fall back to classrooms[0]!
    const active = myMembership
      ? classrooms.find((c) => c.id === myMembership.classroomId) || null
      : null;

    if (!active) {
      return { classroom: null, teachers: [], attendance: [], agenda: [], assessments: [] };
    }

    const roomMembers = classroomService.getMembers(active.id);
    const roomTeachers = roomMembers.filter((m) => m.role === 'TEACHER' || m.role === 'TUTOR');
    const myAttendance = classroomService
      .getAttendance(active.id)
      .filter((a) => a.studentEmail.toLowerCase().trim() === studentEmail);
    const myAgenda = classroomService
      .getAgenda(active.id)
      .filter(
        (e) =>
          e.studentEmail === 'ALL' || e.studentEmail.toLowerCase().trim() === studentEmail
      );
    const roomAssessments = stemExamService.getAssessments(active.id);

    return {
      classroom: active,
      teachers: roomTeachers,
      attendance: myAttendance,
      agenda: myAgenda,
      assessments: roomAssessments,
    };
  }, [studentEmail, version]);

  const handleJoinClassroom = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    setJoinSuccess(null);
    if (!studentEmail) {
      setJoinError('Debes iniciar sesión con tu cuenta de estudiante para unirte a un salón.');
      return;
    }
    const joined = classroomService.joinClassroomByCode(inviteCodeInput, {
      email: studentEmail,
      name: studentName,
    });
    if (!joined) {
      setJoinError('Código de salón no encontrado. Verifica con tu tutor o docente (ej. SALON-3A-2026).');
      return;
    }
    setInviteCodeInput('');
    setJoinSuccess(`¡Te uniste exitosamente a ${joined.name}!`);
    refresh();
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}>
      <StudentSidebar sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)} />

      <main className="app-main" style={{ marginLeft: '280px', flexGrow: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <StudentHeader onMenuClick={() => setSidebarOpen(true)} />

        <div className="classroom-page-pad" style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', flexGrow: 1, boxSizing: 'border-box' }}>
          <div style={{ marginBottom: '28px' }}>
            <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.16em', color: 'var(--primary-text, var(--primary))', textTransform: 'uppercase', marginBottom: '6px' }}>
              LIBRETA Y SALÓN ESCOLAR
            </div>
            <h1 style={{ fontSize: 'clamp(22px, 5vw, 32px)', fontWeight: 800, fontFamily: 'var(--font-title)', margin: '0 0 6px 0' }}>
              {classroom ? classroom.name : 'Mi Salón Escolar'}
            </h1>
            {classroom && (
              <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
                Nivel {classroom.level} · Año lectivo {classroom.academicYear} · Tutor: <strong>{classroom.tutorName}</strong>
              </p>
            )}
          </div>

          {!classroom ? (
            <div
              className="glass-panel"
              style={{
                maxWidth: '520px',
                margin: '24px auto',
                padding: 'clamp(24px, 5vw, 36px)',
                borderRadius: '18px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '14px',
                  backgroundColor: 'var(--primary-tint)',
                  border: '1px solid var(--primary-border)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                }}
              >
                <KeyRound size={26} />
              </div>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '19px', fontWeight: 800, color: 'var(--text-main)' }}>
                Únete a tu Salón con Código de Invitación
              </h2>
              <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Aún no estás matriculado en ningún grado o sección. Ingresa el código proporcionado por tu tutor o docente para acceder a tu agenda, asistencia y prácticas STEM.
              </p>

              <form onSubmit={handleJoinClassroom} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  placeholder="Ej. SALON-3A-2026"
                  required
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '13px 16px',
                    borderRadius: '10px',
                    border: '1px solid var(--primary)',
                    backgroundColor: 'var(--bg-main)',
                    color: 'var(--text-main)',
                    fontSize: '14px',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    textAlign: 'center',
                    letterSpacing: '0.08em',
                    outline: 'none',
                  }}
                />
                {joinError && (
                  <div style={{ fontSize: '12px', color: '#ef4444', fontWeight: 600 }}>{joinError}</div>
                )}
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '13px', borderRadius: '10px', fontSize: '13px', fontWeight: 700 }}
                >
                  Unirme al Salón
                </button>
              </form>
            </div>
          ) : (
            <>
              {joinSuccess && (
                <div style={{ marginBottom: '18px', padding: '12px 16px', borderRadius: '10px', backgroundColor: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(74, 222, 128, 0.45)', color: '#22c55e', fontSize: '13px', fontWeight: 700 }}>
                  {joinSuccess}
                </div>
              )}

              <div className="classroom-student-layout">
                {/* Left: Teachers + Attendance */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
                  <section style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, marginBottom: '14px' }}>
                      <Users size={16} color="var(--primary)" /> Docentes de tu Salón
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {teachers.map((t) => (
                        <div key={t.id} style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                          <div style={{ fontSize: '13px', fontWeight: 700 }}>{t.userName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--primary-text, var(--primary))', fontWeight: 600 }}>{t.subject || 'Docente'}</div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 700, marginBottom: '14px' }}>
                      <CalendarCheck size={16} color="var(--primary)" /> Registro de Asistencia
                    </div>
                    {attendance.length === 0 ? (
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Sin registros de asistencia aún.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {attendance.map((rec) => {
                          const color =
                            rec.status === 'PRESENTE' ? '#22c55e' : rec.status === 'TARDANZA' ? '#f59e0b' : rec.status === 'FALTA' ? '#ef4444' : '#38bdf8';
                          return (
                            <div key={rec.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                              <span style={{ fontSize: '12px', fontWeight: 600 }}>{rec.date}</span>
                              <span style={{ fontSize: '11px', fontWeight: 700, color, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                {rec.status === 'PRESENTE' ? <CheckCircle2 size={13} /> : rec.status === 'TARDANZA' ? <Clock size={13} /> : <XCircle size={13} />}
                                {rec.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* Right: Agenda & Incidents */}
                <section style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: 'clamp(16px, 4vw, 24px)', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 700 }}>
                      <BookMarked size={17} color="var(--primary)" /> Agenda Escolar y Anotaciones
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <School size={13} /> {agenda.length} registros
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {agenda.map((entry) => {
                      const isIncident = entry.type === 'LLAMADO_ATENCION';
                      const isPraise = entry.type === 'FELICITACION';
                      const accent = isIncident ? '#ef4444' : isPraise ? '#22c55e' : 'var(--primary-text, var(--primary))';
                      return (
                        <div key={entry.id} style={{ padding: '14px 16px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', border: `1px solid ${isIncident ? 'rgba(239, 68, 68, 0.35)' : 'var(--border-color)'}` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: accent }}>
                              {isIncident ? <ShieldAlert size={14} /> : isPraise ? <Award size={14} /> : <FileText size={14} />}
                              {entry.type.replace('_', ' ')}
                              {entry.severity ? ` · ${entry.severity}` : ''}
                            </span>

                            {/* Fase D.1: Students can NEVER self-acknowledge disciplinary notices (LLAMADO_ATENCION) on behalf of their parent/guardian */}
                            {isIncident ? (
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  border: '1px solid var(--border-color)',
                                  backgroundColor: entry.parentSeen ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.1)',
                                  color: entry.parentSeen ? '#22c55e' : '#ef4444',
                                }}
                              >
                                {entry.parentSeen ? 'Confirmado por apoderado / tutor' : 'Requiere firma del apoderado'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => { classroomService.toggleAgendaParentSeen(entry.id); refresh(); }}
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  border: '1px solid var(--border-color)',
                                  backgroundColor: entry.parentSeen ? 'rgba(34, 197, 94, 0.14)' : 'transparent',
                                  color: entry.parentSeen ? '#22c55e' : 'var(--text-muted)',
                                  cursor: 'pointer',
                                }}
                              >
                                {entry.parentSeen ? 'Enterado / Visto' : 'Marcar lectura'}
                              </button>
                            )}
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>{entry.title}</div>
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 6px 0' }}>{entry.description}</p>
                          <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                            Por {entry.authorName} · {new Date(entry.createdAt).toLocaleDateString('es-PE')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Evaluaciones y Prácticas STEM */}
              <section style={{ marginTop: '24px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: 'clamp(16px, 4vw, 24px)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>
                  <ClipboardCheck size={18} color="var(--primary)" /> Evaluaciones y Prácticas STEM ({assessments.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {assessments.map((ev) => {
                    const mySub = stemExamService
                      .getSubmissions(ev.id)
                      .find((s) => s.studentEmail.toLowerCase().trim() === studentEmail);
                    const isOpen = openEvalId === ev.id;
                    return (
                      <div key={ev.id} style={{ padding: '16px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text, var(--primary))' }}>
                            {ev.subject}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            Límite: <strong>{ev.dueDate}</strong>
                            {mySub?.grade !== undefined && (
                              <span style={{ marginLeft: '10px', color: '#22c55e', fontWeight: 700 }}>Nota: {mySub.grade}/20</span>
                            )}
                          </span>
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 700 }}>{ev.title}</div>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '6px 0 12px 0' }}>{ev.instructions}</p>

                        {/* Fase D.1.3: Display teacher's exam PDF link/viewer */}
                        {ev.pdfUrl && (
                          <div style={{ marginBottom: '12px' }}>
                            <button
                              type="button"
                              onClick={() => openSafeExternalUrl(ev.pdfUrl!)}
                              style={{
                                padding: '8px 14px',
                                borderRadius: '8px',
                                border: '1px solid var(--primary-border)',
                                backgroundColor: 'var(--primary-tint)',
                                color: 'var(--primary-text, var(--primary))',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <FileText size={14} /> Ver / Descargar PDF del Examen <ExternalLink size={12} />
                            </button>
                          </div>
                        )}

                        {ev.attachmentImage && (
                          <img src={ev.attachmentImage} alt={ev.title} style={{ maxWidth: '300px', width: '100%', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '12px', display: 'block' }} />
                        )}

                        {mySub ? (
                          <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-main)', border: '1px solid rgba(34, 197, 94, 0.35)', fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div>
                              <strong style={{ color: '#22c55e' }}>Entrega enviada:</strong> {mySub.answerText}
                            </div>
                            {mySub.sketchImage && (
                              <img src={mySub.sketchImage} alt="Mi resolución STEM" style={{ maxWidth: '240px', width: '100%', borderRadius: '6px', border: '1px solid var(--border-color)' }} />
                            )}
                            {mySub.feedback && (
                              <div style={{ fontSize: '12px', color: 'var(--primary-text, var(--primary))', paddingTop: '6px', borderTop: '1px solid var(--overlay-light)' }}>
                                <strong>Observación del docente:</strong> {mySub.feedback}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenEvalId(isOpen ? null : ev.id);
                                setAnswerText('');
                                setSketchImage('');
                              }}
                              style={{
                                padding: '8px 14px',
                                borderRadius: '8px',
                                border: 'none',
                                backgroundColor: 'var(--primary)',
                                color: '#ffffff',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {isOpen ? 'Cerrar editor' : 'Resolver práctica (Fórmulas + Pizarra)'}
                            </button>

                            {isOpen && (
                              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <FormulaKeyboard onInsert={(sym) => setAnswerText((prev) => `${prev}${sym}`)} />
                                <textarea
                                  value={answerText}
                                  onChange={(e) => setAnswerText(e.target.value)}
                                  placeholder="Escribe tu procedimiento y respuesta usando el teclado STEM..."
                                  rows={3}
                                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px 12px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                                />
                                <StemWhiteboard onExportImage={setSketchImage} attachedImage={sketchImage} />
                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!answerText.trim() && !sketchImage) return;
                                      stemExamService.submitAnswer({
                                        assessmentId: ev.id,
                                        classroomId: classroom.id,
                                        studentEmail,
                                        studentName,
                                        answerText: answerText.trim() || 'Resolución adjunta en gráfico/foto.',
                                        sketchImage: sketchImage || undefined,
                                      });
                                      setOpenEvalId(null);
                                      refresh();
                                    }}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      padding: '10px 18px',
                                      borderRadius: '8px',
                                      border: 'none',
                                      backgroundColor: '#22c55e',
                                      color: '#ffffff',
                                      fontSize: '12px',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <Send size={13} /> Enviar Resolución
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>

        <StudentFooter />
      </main>
    </div>
  );
};
