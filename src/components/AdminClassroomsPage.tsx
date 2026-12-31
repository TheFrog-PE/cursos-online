import React, { useState, useMemo, useEffect } from 'react';
import {
  School,
  Users,
  CalendarCheck,
  BookMarked,
  Plus,
  UserPlus,
  Trash2,
  AlertTriangle,
  Award,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldAlert,
  Copy,
  Check,
  ClipboardCheck,
  ExternalLink,
} from 'lucide-react';
import {
  classroomService,
  type EducationLevel,
  type AttendanceStatus,
  type AgendaEntryType,
  type IncidentSeverity,
} from '../services/classroomService';
import { stemExamService } from '../services/stemExamService';
import { FormulaKeyboard, StemWhiteboard } from './StemToolsPanel';
import { useAuth } from '../contexts/AuthContext';
import { CustomSelect } from './CustomSelect';
import { openSafeExternalUrl } from '../utils/security';

type TabId = 'members' | 'attendance' | 'agenda' | 'assessments';

const ATTENDANCE_OPTIONS: { status: AttendanceStatus; label: string; color: string; bg: string }[] = [
  { status: 'PRESENTE', label: 'Presente', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.14)' },
  { status: 'TARDANZA', label: 'Tardanza', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' },
  { status: 'FALTA', label: 'Falta', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)' },
  { status: 'JUSTIFICADA', label: 'Justificada', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
];

export const AdminClassroomsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const actorName = user?.name || (isAdmin ? 'Administrador' : 'Docente');

  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    void Promise.all([classroomService.syncFromSupabase(), stemExamService.syncFromSupabase()]).then(() => {
      setVersion((v) => v + 1);
    });
  }, []);

  const classrooms = useMemo(() => {
    void version;
    return classroomService.getAccessibleClassrooms(user);
  }, [user, version]);

  const [selectedId, setSelectedId] = useState<string>(() => classrooms[0]?.id || '');
  const activeClassroom = classrooms.find((c) => c.id === selectedId) || classrooms[0] || null;

  const [tab, setTab] = useState<TabId>('members');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create classroom form (ADMIN only)
  const [level, setLevel] = useState<EducationLevel>('Secundaria');
  const [grade, setGrade] = useState('1.°');
  const [section, setSection] = useState('A');
  const [tutorName, setTutorName] = useState('');

  // Add member / delegate teacher form
  const [memberRole, setMemberRole] = useState<'TEACHER' | 'STUDENT'>(() => (isAdmin ? 'TEACHER' : 'STUDENT'));
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberSubject, setMemberSubject] = useState('');

  // Attendance date
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Agenda entry form
  const [agendaType, setAgendaType] = useState<AgendaEntryType>('ANOTACION');
  const [agendaSeverity, setAgendaSeverity] = useState<IncidentSeverity>('LEVE');
  const [agendaTarget, setAgendaTarget] = useState<string>('ALL');
  const [agendaTitle, setAgendaTitle] = useState('');
  const [agendaDesc, setAgendaDesc] = useState('');

  // STEM Assessment form
  const [evalSubject, setEvalSubject] = useState('Matemática');
  const [evalTitle, setEvalTitle] = useState('');
  const [evalInstructions, setEvalInstructions] = useState('');
  const [evalDueDate, setEvalDueDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [evalPdfUrl, setEvalPdfUrl] = useState('');
  const [evalAttachment, setEvalAttachment] = useState<string>('');
  const [showTeacherBoard, setShowTeacherBoard] = useState(false);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});

  const assessments = useMemo(() => {
    void version;
    return activeClassroom ? stemExamService.getAssessments(activeClassroom.id) : [];
  }, [activeClassroom, version]);

  const handleCreateAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassroom || !evalTitle.trim() || !evalInstructions.trim()) return;
    stemExamService.createAssessment({
      classroomId: activeClassroom.id,
      subject: evalSubject.trim() || 'General',
      title: evalTitle.trim(),
      instructions: evalInstructions.trim(),
      dueDate: evalDueDate,
      pdfUrl: evalPdfUrl.trim() || undefined,
      attachmentImage: evalAttachment || undefined,
      authorName: actorName,
    });
    setEvalTitle('');
    setEvalInstructions('');
    setEvalPdfUrl('');
    setEvalAttachment('');
    setShowTeacherBoard(false);
    refresh();
  };

  const members = useMemo(() => {
    void version;
    return activeClassroom ? classroomService.getMembers(activeClassroom.id) : [];
  }, [activeClassroom, version]);

  const teachers = members.filter((m) => m.role === 'TEACHER' || m.role === 'TUTOR');
  const students = members.filter((m) => m.role === 'STUDENT');

  const attendanceRecords = useMemo(() => {
    void version;
    return activeClassroom ? classroomService.getAttendance(activeClassroom.id, attendanceDate) : [];
  }, [activeClassroom, attendanceDate, version]);

  const agendaEntries = useMemo(() => {
    void version;
    return activeClassroom ? classroomService.getAgenda(activeClassroom.id) : [];
  }, [activeClassroom, version]);

  const handleCreateClassroom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !grade.trim() || !section.trim()) return;
    const created = classroomService.createClassroom({
      name: `${grade.trim()} ${level} — Sección ${section.trim().toUpperCase()}`,
      level,
      grade: grade.trim(),
      section: section.trim().toUpperCase(),
      academicYear: new Date().getFullYear().toString(),
      tutorName: tutorName.trim() || actorName,
    });
    setSelectedId(created.id);
    setTutorName('');
    refresh();
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassroom || !memberName.trim() || !memberEmail.trim()) return;
    const effectiveRole: 'TEACHER' | 'STUDENT' = isAdmin ? memberRole : 'STUDENT';
    classroomService.addMember({
      classroomId: activeClassroom.id,
      userName: memberName.trim(),
      userEmail: memberEmail.trim().toLowerCase(),
      role: effectiveRole,
      subject: effectiveRole === 'TEACHER' ? memberSubject.trim() || 'General' : undefined,
    });
    setMemberName('');
    setMemberEmail('');
    setMemberSubject('');
    refresh();
  };

  const handleSetAttendance = (studentEmail: string, studentName: string, status: AttendanceStatus) => {
    if (!activeClassroom) return;
    classroomService.setAttendance({
      classroomId: activeClassroom.id,
      date: attendanceDate,
      studentEmail,
      studentName,
      status,
      recordedBy: actorName,
    });
    refresh();
  };

  const handleCreateAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassroom || !agendaTitle.trim() || !agendaDesc.trim()) return;
    const targetStudent = students.find((s) => s.userEmail === agendaTarget);
    classroomService.addAgendaEntry({
      classroomId: activeClassroom.id,
      studentEmail: agendaTarget === 'ALL' ? 'ALL' : agendaTarget,
      studentName: agendaTarget === 'ALL' ? 'Todo el salón' : targetStudent?.userName || agendaTarget,
      type: agendaType,
      severity: agendaType === 'LLAMADO_ATENCION' ? agendaSeverity : undefined,
      title: agendaTitle.trim(),
      description: agendaDesc.trim(),
      authorName: actorName,
    });
    setAgendaTitle('');
    setAgendaDesc('');
    refresh();
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    backgroundColor: 'var(--bg-main)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '10px 12px',
    color: 'var(--text-main)',
    fontSize: '13px',
    outline: 'none',
  };

  return (
    <div className="classroom-page-pad" style={{ maxWidth: '1320px', margin: '0 auto', width: '100%' }}>
      <div style={{ marginBottom: '28px' }}>
        <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.16em', color: 'var(--primary-text, var(--primary))', textTransform: 'uppercase', marginBottom: '6px' }}>
          {isAdmin ? 'MODO INSTITUCIÓN EDUCATIVA · DIRECCIÓN' : 'MODO INSTITUCIÓN EDUCATIVA · PORTAL DOCENTE'}
        </div>
        <h1 style={{ fontSize: 'clamp(22px, 4vw, 32px)', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-main)', margin: '0 0 6px 0' }}>
          {isAdmin ? 'SALONES, DOCENTES Y AGENDA ESCOLAR' : 'MIS SALONES ASIGNADOS Y AGENDA'}
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
          {isAdmin
            ? 'Organiza grados y secciones, delega docentes por materia, controla la asistencia diaria y registra anotaciones o llamados de atención.'
            : 'Gestiona la asistencia diaria, agenda escolar y evaluaciones STEM únicamente en los salones delegados a tu cuenta docente.'}
        </p>
      </div>

      {!isAdmin && classrooms.length === 0 ? (
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '32px 24px', textAlign: 'center', maxWidth: '540px', margin: '24px auto' }}>
          <School size={36} color="var(--primary)" style={{ marginBottom: '12px' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 8px 0' }}>
            Aún no tienes salones asignados
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>
            Solicita a la Dirección o Administración que delegue tu correo (<strong>{user?.email}</strong>) como Docente o Tutor en los grados y secciones que tengas a cargo.
          </p>
        </div>
      ) : (
        <div className="classroom-admin-layout">
          {/* Left Column: Classrooms list + inline creator (ADMIN only) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>
                <School size={16} color="var(--primary)" /> {isAdmin ? `Salones activos (${classrooms.length})` : `Mis salones (${classrooms.length})`}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {classrooms.map((c) => {
                  const isSelected = activeClassroom?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                        backgroundColor: isSelected ? 'rgba(var(--primary-rgb), 0.14)' : 'var(--overlay-light)',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 700 }}>{c.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>
                        Tutor: {c.tutorName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {isAdmin && (
              <form
                onSubmit={handleCreateClassroom}
                style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>
                  <Plus size={15} color="var(--primary)" /> Nuevo Salón
                </div>
                <CustomSelect
                  value={level}
                  onChange={(val) => setLevel(val as EducationLevel)}
                  style={{ width: '100%', minWidth: '100%' }}
                  options={[
                    { value: 'Inicial', label: 'Inicial' },
                    { value: 'Primaria', label: 'Primaria' },
                    { value: 'Secundaria', label: 'Secundaria' },
                    { value: 'Superior', label: 'Superior / Pre' },
                  ]}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="Grado (ej. 5.°)" style={inputStyle} required />
                  <input value={section} onChange={(e) => setSection(e.target.value)} placeholder="Sección (ej. A)" style={inputStyle} required />
                </div>
                <input value={tutorName} onChange={(e) => setTutorName(e.target.value)} placeholder="Nombre del Tutor" style={inputStyle} />
                <button
                  type="submit"
                  style={{
                    backgroundColor: 'var(--primary)',
                    color: 'var(--primary-foreground, #ffffff)',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Crear Salón
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Active Classroom Workspace */}
          {activeClassroom && (
            <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingBottom: '18px', borderBottom: '1px solid var(--border-color)', marginBottom: '20px' }}>
                <div>
                  <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>{activeClassroom.name}</h2>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Nivel {activeClassroom.level} · Año {activeClassroom.academicYear} · Tutor: {activeClassroom.tutorName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode(activeClassroom.inviteCode)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--primary-border)',
                    backgroundColor: 'var(--primary-tint)',
                    color: 'var(--primary-text, var(--primary))',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedCode === activeClassroom.inviteCode ? <Check size={14} /> : <Copy size={14} />}
                  Código: {activeClassroom.inviteCode}
                </button>
              </div>

              {/* Tabs */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '22px', flexWrap: 'wrap' }}>
                {[
                  { id: 'members' as TabId, label: `Docentes y Alumnos (${members.length})`, icon: <Users size={15} /> },
                  { id: 'attendance' as TabId, label: 'Asistencia Diaria', icon: <CalendarCheck size={15} /> },
                  { id: 'agenda' as TabId, label: `Agenda y Llamados (${agendaEntries.length})`, icon: <BookMarked size={15} /> },
                  { id: 'assessments' as TabId, label: `Evaluaciones STEM (${assessments.length})`, icon: <ClipboardCheck size={15} /> },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: tab === t.id ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                      backgroundColor: tab === t.id ? 'rgba(var(--primary-rgb), 0.15)' : 'var(--overlay-light)',
                      color: tab === t.id ? 'var(--text-main)' : 'var(--text-muted)',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: MEMBERS & TEACHER DELEGATION */}
              {tab === 'members' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <form onSubmit={handleAddMember} className="classroom-member-form">
                    {isAdmin ? (
                      <CustomSelect
                        value={memberRole}
                        onChange={(val) => setMemberRole(val as 'TEACHER' | 'STUDENT')}
                        style={{ width: '100%', minWidth: '120px' }}
                        options={[
                          { value: 'TEACHER', label: 'Docente' },
                          { value: 'STUDENT', label: 'Alumno' },
                        ]}
                      />
                    ) : (
                      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary-text, var(--primary))', padding: '0 6px' }}>
                        Matricular Alumno
                      </div>
                    )}
                    <input value={memberName} onChange={(e) => setMemberName(e.target.value)} placeholder="Nombre completo" style={inputStyle} required />
                    <input type="email" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder="correo@institucion.edu.pe" style={inputStyle} required />
                    <input
                      value={memberSubject}
                      onChange={(e) => setMemberSubject(e.target.value)}
                      placeholder={isAdmin && memberRole === 'TEACHER' ? 'Materia (ej. Matemática)' : 'Alumno del salón'}
                      disabled={!isAdmin || memberRole === 'STUDENT'}
                      style={{ ...inputStyle, opacity: !isAdmin || memberRole === 'STUDENT' ? 0.5 : 1 }}
                    />
                    <button
                      type="submit"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        backgroundColor: 'var(--primary)',
                        color: 'var(--primary-foreground, #ffffff)',
                        border: 'none',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <UserPlus size={14} /> Asignar
                    </button>
                  </form>

                  <div className="classroom-members-split">
                    <div>
                      <h3 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '10px' }}>
                        Docentes delegados ({teachers.length})
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {teachers.map((t) => (
                          <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>{t.userName}</div>
                              <div style={{ fontSize: '11px', color: 'var(--primary-text, var(--primary))', fontWeight: 600 }}>{t.subject || 'Docente'} · {t.userEmail}</div>
                            </div>
                            {isAdmin && (
                              <button type="button" onClick={() => { classroomService.removeMember(t.id); refresh(); }} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }} title="Quitar docente">
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '10px' }}>
                        Alumnos matriculados ({students.length})
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {students.map((s) => (
                          <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>{s.userName}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)', wordBreak: 'break-all' }}>{s.userEmail}</div>
                            </div>
                            <button type="button" onClick={() => { classroomService.removeMember(s.id); refresh(); }} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }} title="Quitar alumno">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ATTENDANCE */}
              {tab === 'attendance' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>FECHA:</label>
                      <input
                        type="date"
                        value={attendanceDate}
                        onChange={(e) => setAttendanceDate(e.target.value)}
                        style={{ ...inputStyle, width: 'auto' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '12px', fontSize: '12px', fontWeight: 600, flexWrap: 'wrap' }}>
                      <span style={{ color: '#22c55e', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <CheckCircle2 size={14} /> {attendanceRecords.filter((r) => r.status === 'PRESENTE').length} Presentes
                      </span>
                      <span style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={14} /> {attendanceRecords.filter((r) => r.status === 'TARDANZA').length} Tardanzas
                      </span>
                      <span style={{ color: '#ef4444', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <XCircle size={14} /> {attendanceRecords.filter((r) => r.status === 'FALTA').length} Faltas
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {students.map((s) => {
                      const current = attendanceRecords.find((r) => r.studentEmail === s.userEmail)?.status;
                      return (
                        <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '12px 14px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)' }}>{s.userName}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{s.userEmail}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {ATTENDANCE_OPTIONS.map((opt) => {
                              const active = current === opt.status;
                              return (
                                <button
                                  key={opt.status}
                                  type="button"
                                  onClick={() => handleSetAttendance(s.userEmail, s.userName, opt.status)}
                                  style={{
                                    padding: '6px 12px',
                                    borderRadius: '8px',
                                    border: active ? `1px solid ${opt.color}` : '1px solid var(--border-color)',
                                    backgroundColor: active ? opt.bg : 'transparent',
                                    color: active ? opt.color : 'var(--text-muted)',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: AGENDA & INCIDENTS */}
              {tab === 'agenda' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <form onSubmit={handleCreateAgenda} style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                    <div className="classroom-form-grid-3">
                      <CustomSelect
                        value={agendaType}
                        onChange={(val) => setAgendaType(val as AgendaEntryType)}
                        style={{ width: '100%', minWidth: '100%' }}
                        options={[
                          { value: 'ANOTACION', label: 'Anotación general' },
                          { value: 'TAREA', label: 'Tarea / Práctica' },
                          { value: 'FELICITACION', label: 'Felicitación' },
                          { value: 'LLAMADO_ATENCION', label: 'Llamado de atención' },
                        ]}
                      />
                      <CustomSelect
                        value={agendaTarget}
                        onChange={(val) => setAgendaTarget(val)}
                        style={{ width: '100%', minWidth: '100%' }}
                        options={[
                          { value: 'ALL', label: 'Todo el salón' },
                          ...students.map((s) => ({ value: s.userEmail, label: s.userName })),
                        ]}
                      />
                      {agendaType === 'LLAMADO_ATENCION' ? (
                        <CustomSelect
                          value={agendaSeverity}
                          onChange={(val) => setAgendaSeverity(val as IncidentSeverity)}
                          style={{ width: '100%', minWidth: '100%' }}
                          options={[
                            { value: 'LEVE', label: 'Nivel: Leve' },
                            { value: 'MODERADO', label: 'Nivel: Moderado' },
                            { value: 'GRAVE', label: 'Nivel: Grave' },
                          ]}
                        />
                      ) : (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
                          Visible en la libreta del alumno
                        </div>
                      )}
                    </div>
                    <input value={agendaTitle} onChange={(e) => setAgendaTitle(e.target.value)} placeholder="Título de la anotación o llamado de atención" style={inputStyle} required />
                    <textarea value={agendaDesc} onChange={(e) => setAgendaDesc(e.target.value)} placeholder="Detalle para el alumno y apoderado..." rows={2} style={inputStyle} required />
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="submit"
                        style={{
                          backgroundColor: 'var(--primary)',
                          color: 'var(--primary-foreground, #ffffff)',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '10px 18px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Registrar en Agenda
                      </button>
                    </div>
                  </form>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {agendaEntries.map((entry) => {
                      const isIncident = entry.type === 'LLAMADO_ATENCION';
                      const isPraise = entry.type === 'FELICITACION';
                      const accent = isIncident ? '#ef4444' : isPraise ? '#22c55e' : 'var(--primary-text, var(--primary))';
                      return (
                        <div key={entry.id} style={{ padding: '14px 16px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', border: `1px solid ${isIncident ? 'rgba(239, 68, 68, 0.35)' : 'var(--border-color)'}` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', fontWeight: 700, color: accent }}>
                              {isIncident ? <ShieldAlert size={15} /> : isPraise ? <Award size={15} /> : <FileText size={15} />}
                              <span>{entry.type.replace('_', ' ')}</span>
                              {entry.severity && <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '999px', backgroundColor: 'rgba(239, 68, 68, 0.16)' }}>{entry.severity}</span>}
                              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>· Para: {entry.studentName}</span>
                            </div>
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
                              title="Registrar conformidad de firma física o digital del apoderado"
                            >
                              {entry.parentSeen ? 'Visto por apoderado' : 'Marcar firma de apoderado'}
                            </button>
                          </div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>{entry.title}</div>
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 6px 0' }}>{entry.description}</p>
                          <div style={{ fontSize: '11px', color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <AlertTriangle size={11} style={{ opacity: isIncident ? 1 : 0 }} />
                            Registrado por {entry.authorName} · {new Date(entry.createdAt).toLocaleDateString('es-PE')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 4: EVALUACIONES STEM */}
              {tab === 'assessments' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <form onSubmit={handleCreateAssessment} style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                    <div className="classroom-eval-form-row">
                      <CustomSelect
                        value={evalSubject}
                        onChange={(val) => setEvalSubject(val)}
                        style={{ width: '100%', minWidth: '100%' }}
                        options={[
                          { value: 'Matemática', label: 'Matemática' },
                          { value: 'Física', label: 'Física' },
                          { value: 'Química', label: 'Química' },
                          { value: 'Biología', label: 'Biología' },
                          { value: 'Comunicación', label: 'Comunicación' },
                        ]}
                      />
                      <input value={evalTitle} onChange={(e) => setEvalTitle(e.target.value)} placeholder="Título de la práctica o examen" style={inputStyle} required />
                      <input type="date" value={evalDueDate} onChange={(e) => setEvalDueDate(e.target.value)} style={inputStyle} required />
                    </div>

                    <FormulaKeyboard onInsert={(sym) => setEvalInstructions((prev) => `${prev}${sym}`)} />

                    <textarea
                      value={evalInstructions}
                      onChange={(e) => setEvalInstructions(e.target.value)}
                      placeholder="Enunciado del examen o práctica (puedes insertar símbolos STEM arriba)..."
                      rows={3}
                      style={inputStyle}
                      required
                    />

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <input value={evalPdfUrl} onChange={(e) => setEvalPdfUrl(e.target.value)} placeholder="Enlace PDF opcional (https://...)" style={{ ...inputStyle, flex: 1, minWidth: '200px' }} />
                      <button
                        type="button"
                        onClick={() => setShowTeacherBoard((s) => !s)}
                        style={{
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          backgroundColor: showTeacherBoard ? 'var(--primary-tint)' : 'var(--bg-main)',
                          color: showTeacherBoard ? 'var(--primary-text, var(--primary))' : 'var(--text-main)',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {showTeacherBoard ? 'Ocultar pizarra de dibujo' : 'Abrir pizarra / gráfico STEM'}
                      </button>
                      <button
                        type="submit"
                        style={{
                          backgroundColor: 'var(--primary)',
                          color: 'var(--primary-foreground, #ffffff)',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '10px 18px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Publicar Evaluación
                      </button>
                    </div>

                    {showTeacherBoard && (
                      <StemWhiteboard onExportImage={setEvalAttachment} attachedImage={evalAttachment} />
                    )}
                  </form>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {assessments.map((ev) => {
                      const subs = stemExamService.getSubmissions(ev.id);
                      return (
                        <div key={ev.id} style={{ padding: '16px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text, var(--primary))' }}>
                              {ev.subject}
                            </span>
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              Entrega límite: <strong>{ev.dueDate}</strong> · {subs.length} entrega(s)
                            </span>
                          </div>
                          <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>{ev.title}</div>
                          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '6px 0' }}>{ev.instructions}</p>
                          {ev.pdfUrl && (
                            <div style={{ margin: '8px 0' }}>
                              <button
                                type="button"
                                onClick={() => openSafeExternalUrl(ev.pdfUrl)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  padding: '6px 11px',
                                  borderRadius: '8px',
                                  border: '1px solid var(--primary-border)',
                                  backgroundColor: 'var(--primary-tint)',
                                  color: 'var(--primary-text, var(--primary))',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                <FileText size={13} /> Abrir PDF adjunto <ExternalLink size={12} />
                              </button>
                            </div>
                          )}
                          {ev.attachmentImage && (
                            <img src={ev.attachmentImage} alt={ev.title} style={{ maxWidth: '320px', width: '100%', borderRadius: '8px', border: '1px solid var(--border-color)', marginTop: '8px' }} />
                          )}
                          {subs.length > 0 && (
                            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Entregas de Alumnos</div>
                              {subs.map((sub) => (
                                <div key={sub.id} style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                  <div style={{ flex: 1, minWidth: '180px' }}>
                                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)' }}>{sub.studentName}</div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', whiteSpace: 'pre-wrap' }}>{sub.answerText}</div>
                                    {sub.sketchImage && (
                                      <img src={sub.sketchImage} alt="Resolución alumno" style={{ maxWidth: '240px', width: '100%', borderRadius: '6px', marginTop: '6px', border: '1px solid var(--border-color)' }} />
                                    )}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <input
                                      type="text"
                                      value={feedbackDrafts[sub.id] ?? (sub.feedback ?? '')}
                                      onChange={(e) => setFeedbackDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                                      placeholder="Retroalimentación..."
                                      style={{ ...inputStyle, width: '165px' }}
                                    />
                                    <input
                                      type="number"
                                      min={0}
                                      max={20}
                                      value={gradeDrafts[sub.id] ?? (sub.grade !== undefined ? String(sub.grade) : '')}
                                      onChange={(e) => setGradeDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                                      placeholder="0-20"
                                      style={{ ...inputStyle, width: '70px', textAlign: 'center' }}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const val = Number(gradeDrafts[sub.id] ?? sub.grade ?? 0);
                                        if (!Number.isNaN(val)) {
                                          const fb = (feedbackDrafts[sub.id] ?? sub.feedback ?? '').trim() || `Calificado por ${actorName}`;
                                          stemExamService.gradeSubmission(sub.id, Math.max(0, Math.min(20, val)), fb);
                                          refresh();
                                        }
                                      }}
                                      style={{
                                        padding: '8px 12px',
                                        borderRadius: '8px',
                                        border: 'none',
                                        backgroundColor: '#22c55e',
                                        color: '#ffffff',
                                        fontSize: '11px',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      Calificar
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
