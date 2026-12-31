/**
 * classroomService.ts
 * Gestión de Salones (Grados/Secciones), Delegación de Docentes,
 * Asistencia diaria y Agenda Escolar (Anotaciones / Llamados de atención).
 * Solo activo cuando la institución es de tipo 'educativas'.
 * Persistencia: Sincronización bidireccional con Supabase ($0) + caché localStorage.
 */
import {
  fetchRowsFromSupabase,
  syncRowToSupabase,
  deleteRowFromSupabase,
  isOfflineFallbackAllowed,
  isSupabaseConfigured,
} from './supabaseSyncService';

export type EducationLevel = 'Inicial' | 'Primaria' | 'Secundaria' | 'Superior';
export type ClassroomRole = 'STUDENT' | 'TEACHER' | 'TUTOR';
export type AttendanceStatus = 'PRESENTE' | 'TARDANZA' | 'FALTA' | 'JUSTIFICADA';
export type AgendaEntryType = 'ANOTACION' | 'TAREA' | 'FELICITACION' | 'LLAMADO_ATENCION';
export type IncidentSeverity = 'LEVE' | 'MODERADO' | 'GRAVE';

export interface ClassroomMember {
  id: string;
  classroomId: string;
  userEmail: string;
  userName: string;
  role: ClassroomRole;
  subject?: string;
}

export interface Classroom {
  id: string;
  name: string;
  level: EducationLevel;
  grade: string;
  section: string;
  academicYear: string;
  tutorName: string;
  inviteCode: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  classroomId: string;
  date: string; // YYYY-MM-DD
  studentEmail: string;
  studentName: string;
  status: AttendanceStatus;
  recordedBy: string;
}

export interface AgendaEntry {
  id: string;
  classroomId: string;
  studentEmail: string; // 'ALL' para todo el salón o correo del alumno
  studentName: string;
  type: AgendaEntryType;
  severity?: IncidentSeverity;
  title: string;
  description: string;
  authorName: string;
  parentSeen: boolean;
  createdAt: string;
}

const KEYS = {
  classrooms: 'ipc_edu_classrooms',
  members: 'ipc_edu_classroom_members',
  attendance: 'ipc_edu_classroom_attendance',
  agenda: 'ipc_edu_classroom_agenda',
} as const;

const SEED_CLASSROOMS: Classroom[] = [
  {
    id: 'salon-3a-2026',
    name: '3.° Secundaria — Sección A',
    level: 'Secundaria',
    grade: '3.°',
    section: 'A',
    academicYear: '2026',
    tutorName: 'Prof. Carlos Mendoza',
    inviteCode: 'SALON-3A-2026',
    createdAt: '2026-03-01T08:00:00.000Z',
  },
  {
    id: 'salon-4b-2026',
    name: '4.° Primaria — Sección B',
    level: 'Primaria',
    grade: '4.°',
    section: 'B',
    academicYear: '2026',
    tutorName: 'Prof. Lucía Paredes',
    inviteCode: 'SALON-4B-2026',
    createdAt: '2026-03-01T08:30:00.000Z',
  },
];

const SEED_MEMBERS: ClassroomMember[] = [
  {
    id: 'mem-1',
    classroomId: 'salon-3a-2026',
    userEmail: 'editor@ipdcompliance.com',
    userName: 'Prof. Carlos Mendoza',
    role: 'TEACHER',
    subject: 'Matemática y Física',
  },
  {
    id: 'mem-official-docente',
    classroomId: 'salon-3a-2026',
    userEmail: 'docente@thefrog.pe',
    userName: 'Docente Oficial',
    role: 'TEACHER',
    subject: 'Matemática y Física',
  },
  {
    id: 'mem-official-alumno',
    classroomId: 'salon-3a-2026',
    userEmail: 'alumno@thefrog.pe',
    userName: 'Estudiante Oficial',
    role: 'STUDENT',
  },
  {
    id: 'mem-2',
    classroomId: 'salon-3a-2026',
    userEmail: 'quimica@institucion.edu.pe',
    userName: 'Prof. Elena Rojas',
    role: 'TEACHER',
    subject: 'Química',
  },
  {
    id: 'mem-3',
    classroomId: 'salon-3a-2026',
    userEmail: 'estudiante@ipdcompliance.com',
    userName: 'Estudiante Demo',
    role: 'STUDENT',
  },
  {
    id: 'mem-4',
    classroomId: 'salon-3a-2026',
    userEmail: 'mateo.silva@institucion.edu.pe',
    userName: 'Mateo Silva',
    role: 'STUDENT',
  },
  {
    id: 'mem-5',
    classroomId: 'salon-3a-2026',
    userEmail: 'valentina.cruz@institucion.edu.pe',
    userName: 'Valentina Cruz',
    role: 'STUDENT',
  },
  {
    id: 'mem-6',
    classroomId: 'salon-4b-2026',
    userEmail: 'lucia.paredes@institucion.edu.pe',
    userName: 'Prof. Lucía Paredes',
    role: 'TUTOR',
    subject: 'Tutoría y Comunicación',
  },
];

const TODAY = new Date().toISOString().slice(0, 10);

const SEED_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'att-1',
    classroomId: 'salon-3a-2026',
    date: TODAY,
    studentEmail: 'estudiante@ipdcompliance.com',
    studentName: 'Estudiante Demo',
    status: 'PRESENTE',
    recordedBy: 'Prof. Carlos Mendoza',
  },
  {
    id: 'att-2',
    classroomId: 'salon-3a-2026',
    date: TODAY,
    studentEmail: 'mateo.silva@institucion.edu.pe',
    studentName: 'Mateo Silva',
    status: 'TARDANZA',
    recordedBy: 'Prof. Carlos Mendoza',
  },
];

const SEED_AGENDA: AgendaEntry[] = [
  {
    id: 'ag-1',
    classroomId: 'salon-3a-2026',
    studentEmail: 'ALL',
    studentName: 'Todo el salón',
    type: 'TAREA',
    title: 'Práctica calificada de Física — Cinemática',
    description: 'Traer calculadora científica y hoja milimetrada para la práctica del viernes.',
    authorName: 'Prof. Carlos Mendoza',
    parentSeen: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'ag-2',
    classroomId: 'salon-3a-2026',
    studentEmail: 'estudiante@ipdcompliance.com',
    studentName: 'Estudiante Demo',
    type: 'FELICITACION',
    title: 'Excelente participación en laboratorio de Química',
    description: 'Destacó resolviendo el balanceo de ecuaciones y apoyando a su equipo.',
    authorName: 'Prof. Elena Rojas',
    parentSeen: false,
    createdAt: new Date(Date.now() - 43200000).toISOString(),
  },
];

function readList<T>(key: string, demoFallback: T[]): T[] {
  const fallback = isOfflineFallbackAllowed() ? demoFallback : [];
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

export const classroomService = {
  /** Lee y sincroniza salones, miembros, asistencia y agenda desde Supabase. */
  async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const [classroomsRows, membersRows, attendanceRows, agendaRows] = await Promise.all([
      fetchRowsFromSupabase<Record<string, any>>('classrooms', { column: 'created_at', ascending: false }),
      fetchRowsFromSupabase<Record<string, any>>('classroom_members', { column: 'created_at', ascending: true }),
      fetchRowsFromSupabase<Record<string, any>>('classroom_attendance', { column: 'date', ascending: false }),
      fetchRowsFromSupabase<Record<string, any>>('classroom_agenda', { column: 'created_at', ascending: false }),
    ]);

    if (classroomsRows && classroomsRows.length > 0) {
      writeList<Classroom>(
        KEYS.classrooms,
        classroomsRows.map((r) => ({
          id: String(r.id),
          name: String(r.name),
          level: (r.level as EducationLevel) || 'Secundaria',
          grade: String(r.grade || ''),
          section: String(r.section || ''),
          academicYear: String(r.academic_year || '2026'),
          tutorName: String(r.tutor_name || ''),
          inviteCode: String(r.invite_code || ''),
          createdAt: String(r.created_at || new Date().toISOString()),
        }))
      );
    }

    if (membersRows && membersRows.length > 0) {
      writeList<ClassroomMember>(
        KEYS.members,
        membersRows.map((r) => ({
          id: String(r.id),
          classroomId: String(r.classroom_id),
          userEmail: String(r.user_email || '').toLowerCase().trim(),
          userName: String(r.user_name || ''),
          role: (r.role as ClassroomRole) || 'STUDENT',
          subject: r.subject || undefined,
        }))
      );
    }

    if (attendanceRows) {
      writeList<AttendanceRecord>(
        KEYS.attendance,
        attendanceRows.map((r) => ({
          id: String(r.id),
          classroomId: String(r.classroom_id),
          date: String(r.date || ''),
          studentEmail: String(r.student_email || '').toLowerCase().trim(),
          studentName: String(r.student_name || ''),
          status: (r.status as AttendanceStatus) || 'PRESENTE',
          recordedBy: String(r.recorded_by || ''),
        }))
      );
    }

    if (agendaRows) {
      writeList<AgendaEntry>(
        KEYS.agenda,
        agendaRows.map((r) => ({
          id: String(r.id),
          classroomId: String(r.classroom_id),
          studentEmail: String(r.student_email || ''),
          studentName: String(r.student_name || ''),
          type: (r.type as AgendaEntryType) || 'ANOTACION',
          severity: (r.severity as IncidentSeverity) || undefined,
          title: String(r.title || ''),
          description: String(r.description || ''),
          authorName: String(r.author_name || ''),
          parentSeen: Boolean(r.parent_seen),
          createdAt: String(r.created_at || new Date().toISOString()),
        }))
      );
    }
  },

  getClassrooms(): Classroom[] {
    return readList<Classroom>(KEYS.classrooms, SEED_CLASSROOMS);
  },

  /** Filtra los salones visibles según el rol del usuario (ADMIN ve todos; Docente/EDITOR solo sus asignados). */
  getAccessibleClassrooms(user?: { email: string; role: 'ADMIN' | 'EDITOR' | 'STUDENT' } | null): Classroom[] {
    const all = this.getClassrooms();
    if (!user) return [];
    if (user.role === 'ADMIN') return all;
    const cleanEmail = user.email.toLowerCase().trim();
    const myClassroomIds = new Set(
      this.getMembers()
        .filter(
          (m) =>
            m.userEmail.toLowerCase().trim() === cleanEmail &&
            (user.role === 'EDITOR' ? m.role === 'TEACHER' || m.role === 'TUTOR' : m.role === 'STUDENT')
        )
        .map((m) => m.classroomId)
    );
    return all.filter((c) => myClassroomIds.has(c.id));
  },

  createClassroom(input: Omit<Classroom, 'id' | 'inviteCode' | 'createdAt'>): Classroom {
    const list = this.getClassrooms();
    const code = `SALON-${input.grade.replace(/\D/g, '') || 'G'}${input.section.toUpperCase()}-${input.academicYear}`;
    const created: Classroom = {
      ...input,
      id: `salon-${Date.now()}`,
      inviteCode: code,
      createdAt: new Date().toISOString(),
    };
    writeList(KEYS.classrooms, [created, ...list]);
    void syncRowToSupabase('classrooms', {
      id: created.id,
      name: created.name,
      level: created.level,
      grade: created.grade,
      section: created.section,
      academic_year: created.academicYear,
      tutor_name: created.tutorName,
      invite_code: created.inviteCode,
      created_at: created.createdAt,
    });
    return created;
  },

  getMembers(classroomId?: string): ClassroomMember[] {
    const all = readList<ClassroomMember>(KEYS.members, SEED_MEMBERS);
    return classroomId ? all.filter((m) => m.classroomId === classroomId) : all;
  },

  addMember(input: Omit<ClassroomMember, 'id'>): ClassroomMember {
    const all = this.getMembers();
    const normalizedEmail = input.userEmail.toLowerCase().trim();
    const existing = all.find(
      (m) => m.classroomId === input.classroomId && m.userEmail.toLowerCase().trim() === normalizedEmail
    );
    if (existing) return existing;

    const created: ClassroomMember = {
      ...input,
      userEmail: normalizedEmail,
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    writeList(KEYS.members, [...all, created]);
    void syncRowToSupabase('classroom_members', {
      id: created.id,
      classroom_id: created.classroomId,
      user_email: created.userEmail,
      user_name: created.userName,
      role: created.role,
      subject: created.subject ?? null,
    });
    return created;
  },

  /** Permite a un estudiante sin salón unirse ingresando un código de invitación válido (ej. SALON-3A-2026). */
  joinClassroomByCode(
    inviteCode: string,
    student: { email: string; name: string }
  ): Classroom | null {
    const normalizedCode = inviteCode.trim().toUpperCase();
    if (!normalizedCode) return null;
    const found = this.getClassrooms().find(
      (c) => c.inviteCode.trim().toUpperCase() === normalizedCode
    );
    if (!found) return null;

    this.addMember({
      classroomId: found.id,
      userEmail: student.email.toLowerCase().trim(),
      userName: student.name,
      role: 'STUDENT',
    });
    return found;
  },

  removeMember(memberId: string): void {
    const all = this.getMembers().filter((m) => m.id !== memberId);
    writeList(KEYS.members, all);
    void deleteRowFromSupabase('classroom_members', 'id', memberId);
  },

  getAttendance(classroomId: string, date?: string): AttendanceRecord[] {
    const all = readList<AttendanceRecord>(KEYS.attendance, SEED_ATTENDANCE);
    return all.filter(
      (r) => r.classroomId === classroomId && (!date || r.date === date)
    );
  },

  setAttendance(record: Omit<AttendanceRecord, 'id'>): AttendanceRecord {
    const all = readList<AttendanceRecord>(KEYS.attendance, SEED_ATTENDANCE);
    const cleanEmail = record.studentEmail.toLowerCase().trim();
    const existingIdx = all.findIndex(
      (r) =>
        r.classroomId === record.classroomId &&
        r.date === record.date &&
        r.studentEmail.toLowerCase().trim() === cleanEmail
    );
    const saved: AttendanceRecord = {
      ...record,
      studentEmail: cleanEmail,
      id:
        existingIdx >= 0
          ? all[existingIdx].id
          : `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    if (existingIdx >= 0) {
      all[existingIdx] = saved;
    } else {
      all.push(saved);
    }
    writeList(KEYS.attendance, all);
    void syncRowToSupabase('classroom_attendance', {
      id: saved.id,
      classroom_id: saved.classroomId,
      date: saved.date,
      student_email: saved.studentEmail,
      student_name: saved.studentName,
      status: saved.status,
      recorded_by: saved.recordedBy,
    });
    return saved;
  },

  getAgenda(classroomId?: string): AgendaEntry[] {
    const all = readList<AgendaEntry>(KEYS.agenda, SEED_AGENDA);
    return (classroomId ? all.filter((e) => e.classroomId === classroomId) : all).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  addAgendaEntry(input: Omit<AgendaEntry, 'id' | 'parentSeen' | 'createdAt'>): AgendaEntry {
    const all = readList<AgendaEntry>(KEYS.agenda, SEED_AGENDA);
    const created: AgendaEntry = {
      ...input,
      studentEmail: input.studentEmail === 'ALL' ? 'ALL' : input.studentEmail.toLowerCase().trim(),
      id: `ag-${Date.now()}`,
      parentSeen: false,
      createdAt: new Date().toISOString(),
    };
    writeList(KEYS.agenda, [created, ...all]);
    void syncRowToSupabase('classroom_agenda', {
      id: created.id,
      classroom_id: created.classroomId,
      student_email: created.studentEmail,
      student_name: created.studentName,
      type: created.type,
      severity: created.severity ?? null,
      title: created.title,
      description: created.description,
      author_name: created.authorName,
      parent_seen: created.parentSeen,
      created_at: created.createdAt,
    });
    return created;
  },

  toggleAgendaParentSeen(entryId: string): void {
    const all = readList<AgendaEntry>(KEYS.agenda, SEED_AGENDA);
    const updated = all.map((e) =>
      e.id === entryId ? { ...e, parentSeen: !e.parentSeen } : e
    );
    writeList(KEYS.agenda, updated);
    const target = updated.find((e) => e.id === entryId);
    if (target) {
      void syncRowToSupabase('classroom_agenda', {
        id: target.id,
        classroom_id: target.classroomId,
        student_email: target.studentEmail,
        student_name: target.studentName,
        type: target.type,
        severity: target.severity ?? null,
        title: target.title,
        description: target.description,
        author_name: target.authorName,
        parent_seen: target.parentSeen,
        created_at: target.createdAt,
      });
    }
  },
};
