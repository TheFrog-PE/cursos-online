import { supabase } from './supabase';
import { hashPasswordSha256 } from '../utils/security';
import { compressImageFileToDataUrl } from '../utils/media';
import {
  isSupabaseConfigured,
  isDemoModeEnabled,
  fetchRowsFromSupabase,
  syncRowToSupabase,
  deleteRowFromSupabase,
  uploadPrivateFileToStorage,
  resolveStorageUrl,
} from './supabaseSyncService';
import { initialCourses, type Course } from '../types/courses';

const withTimeout = <T>(promise: PromiseLike<T>, ms: number = 2500, fallback: T): Promise<T> => {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
};

export interface UserProfilePatch {
  name?: string;
  lastName?: string;
  email?: string;
  role?: 'ADMIN' | 'EDITOR' | 'STUDENT';
  status?: 'Activo' | 'Inactivo' | 'Pendiente' | string;
  phone?: string;
  country?: string;
  dni?: string;
  birthday?: string;
  gender?: string;
  avatarUrl?: string;
}

function mapProfileRow(row: Record<string, unknown>) {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    lastName: (row.last_name as string | undefined) || (row.lastName as string | undefined) || '',
    email: String(row.email || ''),
    role: (row.role as 'ADMIN' | 'EDITOR' | 'STUDENT') || 'STUDENT',
    status: String(row.status || 'Activo'),
    phone: (row.phone as string | undefined) || '',
    country: (row.country as string | undefined) || '',
    dni: (row.dni as string | undefined) || '',
    birthday: (row.birthday as string | undefined) || '',
    gender: (row.gender as string | undefined) || '',
    avatarUrl: (row.avatar_url as string | undefined) || (row.avatarUrl as string | undefined) || undefined,
    lastActivity: String(row.last_activity || row.lastActivity || 'Reciente'),
    createdAt: String(row.created_at || row.createdAt || new Date().toISOString()),
  };
}

// ── Auth & User Directory Endpoints ──────────────────────────────────────────
export const authService = {
  register: async (data: {
    name: string;
    lastName?: string;
    email: string;
    password: string;
    phone?: string;
    country?: string;
    dni?: string;
    birthday?: string;
    gender?: string;
    privacyAccepted?: boolean;
    guardianConsent?: boolean;
  }): Promise<{ user: any }> => {
    const cleanEmail = data.email.toLowerCase().trim();
    const cleanName = data.name.trim();

    if (isSupabaseConfigured()) {
      try {
        const signUpRes = await withTimeout(
          supabase.auth.signUp({
            email: cleanEmail,
            password: data.password,
            options: {
              data: {
                name: cleanName,
                last_name: data.lastName?.trim() || '',
                phone: data.phone?.trim() || '',
                country: data.country || '',
                dni: data.dni?.trim() || '',
                birthday: data.birthday || '',
                gender: data.gender || '',
                privacy_accepted: data.privacyAccepted ? 'true' : 'false',
                guardian_consent: Boolean(data.guardianConsent),
              },
            },
          }),
          4000,
          { data: { user: null, session: null }, error: new Error('Timeout') } as any
        );

        if (!signUpRes.error && signUpRes.data?.user) {
          return {
            user: {
              id: signUpRes.data.user.id,
              name: cleanName,
              lastName: data.lastName?.trim() || '',
              email: cleanEmail,
              role: 'STUDENT',
              phone: data.phone?.trim() || '',
              country: data.country || '',
              dni: data.dni?.trim() || '',
              birthday: data.birthday || '',
              gender: data.gender || '',
              status: 'Activo',
              lastActivity: 'Ahora',
            },
          };
        }

        if (!isDemoModeEnabled()) {
          throw new Error(signUpRes.error?.message || 'No se pudo completar el registro en el servidor.');
        }
      } catch (err) {
        if (!isDemoModeEnabled()) {
          throw err instanceof Error ? err : new Error('No se pudo registrar la cuenta.');
        }
      }
    } else if (!isDemoModeEnabled()) {
      throw new Error('El servidor de autenticación no está configurado.');
    }

    // Demo / Offline local registration fallback (ONLY reachable when VITE_DEMO_MODE === 'true')
    const fallbackUser = {
      id: `local-${Date.now()}`,
      name: cleanName || 'Nuevo Estudiante',
      lastName: data.lastName?.trim() || '',
      email: cleanEmail,
      role: 'STUDENT' as const,
      phone: data.phone?.trim() || '',
      country: data.country || '',
      dni: data.dni?.trim() || '',
      birthday: data.birthday || '',
      gender: data.gender || '',
      status: 'Activo',
      lastActivity: 'Ahora',
      createdAt: new Date().toISOString(),
    };

    try {
      const passwordHash = await hashPasswordSha256(data.password);
      const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
      if (!localUsers.some((u: any) => u.email?.toLowerCase() === cleanEmail)) {
        localUsers.push({ ...fallbackUser, passwordHash });
        localStorage.setItem('ipc_local_users', JSON.stringify(localUsers));
      }
    } catch {
      // ignore storage quota errors
    }

    return { user: fallbackUser };
  },

  /**
   * Secure administrative user creation via `/api/admin-create-user` so it NEVER
   * replaces the active Admin session in the browser (unlike client-side `supabase.auth.signUp`).
   */
  createUserByAdmin: async (data: {
    name: string;
    email: string;
    password: string;
    role?: 'ADMIN' | 'EDITOR' | 'STUDENT';
  }): Promise<{ user: any }> => {
    const cleanEmail = data.email.toLowerCase().trim();
    const role = data.role || 'STUDENT';

    if (isSupabaseConfigured()) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (token) {
          const resp = await fetch('/api/admin-create-user', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              name: data.name.trim(),
              email: cleanEmail,
              password: data.password,
              role,
            }),
          });
          if (resp.ok) {
            const payload = await resp.json();
            if (payload?.user) return { user: payload.user };
          } else if (!isDemoModeEnabled()) {
            const errPayload = await resp.json().catch(() => ({}));
            throw new Error(errPayload.error || 'No se pudo crear el usuario desde el panel.');
          }
        } else if (!isDemoModeEnabled()) {
          throw new Error('Sesión de administrador requerida para crear usuarios.');
        }
      } catch (err) {
        if (!isDemoModeEnabled()) {
          throw err instanceof Error ? err : new Error('Error al crear usuario.');
        }
      }
    }

    const fallbackUser = {
      id: `local-${Date.now()}`,
      name: data.name.trim() || 'Nuevo Usuario',
      email: cleanEmail,
      role,
      status: 'Activo',
      lastActivity: 'Ahora',
      createdAt: new Date().toISOString(),
    };

    try {
      const passwordHash = await hashPasswordSha256(data.password);
      const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
      if (!localUsers.some((u: any) => u.email?.toLowerCase() === cleanEmail)) {
        localUsers.push({ ...fallbackUser, passwordHash });
        localStorage.setItem('ipc_local_users', JSON.stringify(localUsers));
      }
    } catch {
      // ignore
    }

    return { user: fallbackUser };
  },

  login: async (_data: unknown): Promise<{ user: any }> => {
    throw new Error('Use AuthContext.login() instead');
  },

  logout: async () => {
    await supabase.auth.signOut();
  },

  me: async () => {
    const { data } = await supabase.auth.getUser();
    return { user: data.user };
  },

  getUsers: async (): Promise<{ users: any[] }> => {
    let localUsers: any[] = [];
    let deletedLocalIds: Set<string> = new Set();
    try {
      deletedLocalIds = new Set(JSON.parse(localStorage.getItem('ipc_deleted_users') || '[]').map(String));
    } catch {
      deletedLocalIds = new Set();
    }
    try {
      localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]')
        .map(({ password: _p, passwordHash: _ph, ...u }: any) => mapProfileRow(u))
        .filter((u: any) => !deletedLocalIds.has(String(u.id)));
    } catch {
      localUsers = [];
    }

    if (isSupabaseConfigured()) {
      try {
        const res = await withTimeout(
          supabase.from('profiles').select('*').order('created_at', { ascending: false }),
          2500,
          { data: null, error: new Error('Timeout') } as any
        );
        if (!res?.error && Array.isArray(res?.data)) {
          const cloudUsers = res.data
            .map((r: Record<string, unknown>) => mapProfileRow(r))
            .filter((u: any) => !deletedLocalIds.has(String(u.id)));

          if (isDemoModeEnabled()) {
            localUsers.forEach((lu) => {
              if (!cloudUsers.some((m: any) => m.email.toLowerCase() === lu.email.toLowerCase())) {
                cloudUsers.push(lu);
              }
            });
          }
          return { users: cloudUsers };
        }
      } catch {
        // fallback below
      }
    }

    if (isDemoModeEnabled()) {
      const defaults = [
        {
          id: '1',
          name: 'Admin Principal',
          email: 'admin@ipdcompliance.com',
          role: 'ADMIN',
          status: 'Activo',
          lastActivity: 'Hoy',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
        {
          id: '2',
          name: 'Editor de Contenido',
          email: 'editor@ipdcompliance.com',
          role: 'EDITOR',
          status: 'Activo',
          lastActivity: 'Ayer',
          createdAt: '2026-12-02T10:00:00.000Z',
        },
        {
          id: '3',
          name: 'Estudiante Prueba',
          email: 'estudiante@ipdcompliance.com',
          role: 'STUDENT',
          status: 'Activo',
          lastActivity: 'Hoy',
          createdAt: '2026-12-03T10:00:00.000Z',
        },
      ].filter((d) => !deletedLocalIds.has(String(d.id)));

      // Apply local overrides if admin edited default demo users
      let overrides: Record<string, Partial<UserProfilePatch>> = {};
      try {
        overrides = JSON.parse(localStorage.getItem('ipc_user_overrides') || '{}');
      } catch {
        overrides = {};
      }

      const merged = defaults.map((d) => ({ ...d, ...(overrides[d.id] || {}) }));
      localUsers.forEach((lu) => {
        if (!merged.some((m) => m.email.toLowerCase() === lu.email.toLowerCase())) {
          merged.push({ ...lu, ...(overrides[String(lu.id)] || {}) });
        }
      });
      return { users: merged };
    }

    return { users: localUsers };
  },

  updateUser: async (userId: string | number, patch: UserProfilePatch): Promise<boolean> => {
    const idStr = String(userId);
    const dbPatch: Record<string, unknown> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name.trim();
    if (patch.lastName !== undefined) dbPatch.last_name = patch.lastName.trim();
    if (patch.email !== undefined) dbPatch.email = patch.email.toLowerCase().trim();
    if (patch.role !== undefined) dbPatch.role = patch.role;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.phone !== undefined) dbPatch.phone = patch.phone.trim();
    if (patch.country !== undefined) dbPatch.country = patch.country;
    if (patch.dni !== undefined) dbPatch.dni = patch.dni.trim();
    if (patch.birthday !== undefined) dbPatch.birthday = patch.birthday;
    if (patch.gender !== undefined) dbPatch.gender = patch.gender;
    if (patch.avatarUrl !== undefined) dbPatch.avatar_url = patch.avatarUrl;

    let cloudSaved = false;
    if (isSupabaseConfigured() && Object.keys(dbPatch).length > 0) {
      try {
        const { error } = await supabase.from('profiles').update(dbPatch).eq('id', idStr);
        cloudSaved = !error;
      } catch {
        cloudSaved = false;
      }
    }

    // Update local users & overrides cache
    try {
      const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
      let updatedInLocal = false;
      const nextLocal = localUsers.map((u: any) => {
        if (String(u.id) === idStr) {
          updatedInLocal = true;
          return { ...u, ...patch };
        }
        return u;
      });
      if (updatedInLocal) {
        localStorage.setItem('ipc_local_users', JSON.stringify(nextLocal));
      }

      const overrides = JSON.parse(localStorage.getItem('ipc_user_overrides') || '{}');
      overrides[idStr] = { ...(overrides[idStr] || {}), ...patch };
      localStorage.setItem('ipc_user_overrides', JSON.stringify(overrides));
      localStorage.setItem(
        `ipc_profile_${idStr}`,
        JSON.stringify({
          ...(JSON.parse(localStorage.getItem(`ipc_profile_${idStr}`) || '{}')),
          ...patch,
        })
      );
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }

    return cloudSaved || true;
  },

  getOwnProfile: async (userId: string): Promise<Record<string, any> | null> => {
    if (!userId) return null;
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (!error && data) {
          const mapped = mapProfileRow(data as Record<string, unknown>);
          try {
            localStorage.setItem(`ipc_profile_${userId}`, JSON.stringify(mapped));
          } catch {
            // ignore
          }
          return mapped;
        }
      } catch {
        // fallback below
      }
    }

    try {
      const raw = localStorage.getItem(`ipc_profile_${userId}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  },

  deleteUser: async (userId: string | number): Promise<boolean> => {
    const idStr = String(userId);
    let cloudDeleted = false;
    if (isSupabaseConfigured()) {
      cloudDeleted = await deleteRowFromSupabase('profiles', 'id', idStr);
    }

    try {
      const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
      localStorage.setItem(
        'ipc_local_users',
        JSON.stringify(localUsers.filter((u: any) => String(u.id) !== idStr))
      );
      const deletedIds = new Set(JSON.parse(localStorage.getItem('ipc_deleted_users') || '[]').map(String));
      deletedIds.add(idStr);
      localStorage.setItem('ipc_deleted_users', JSON.stringify(Array.from(deletedIds)));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }
    return cloudDeleted || true;
  },
};

// ── Courses & Events Cloud Sync + Cache Endpoints ────────────────────────────
function mapCourseRowToFrontend(row: Record<string, any>): Course & { deletedAt?: string | null } {
  return {
    id: Number(row.id),
    title: String(row.title || 'Curso sin título'),
    category: String(row.category || 'General'),
    instructor: String(row.instructor || 'Equipo Académico'),
    students: Number(row.students || 0),
    duration: String(row.duration || '10h 00m'),
    rating: Number(row.rating || 5.0),
    status: (row.status as Course['status']) || 'Borrador',
    price: String(row.price || '0.00'),
    modules: Number(row.modules || 1),
    lastUpdated: row.updated_at
      ? new Date(row.updated_at).toLocaleDateString('es-PE')
      : 'Reciente',
    description: row.description || '',
    descriptionTop: row.description_top || '',
    descriptionBottom: row.description_bottom || '',
    icon: row.icon || (row.item_type === 'event' ? 'Video' : 'BookOpen'),
    thumbnail: row.thumbnail || '',
    topicsJson:
      typeof row.topics_json === 'string'
        ? row.topics_json
        : row.topics_json
          ? JSON.stringify(row.topics_json)
          : '',
    modulesJson:
      typeof row.modules_json === 'string'
        ? row.modules_json
        : row.modules_json
          ? JSON.stringify(row.modules_json)
          : '',
    resourcesJson:
      typeof row.resources_json === 'string'
        ? row.resources_json
        : row.resources_json
          ? JSON.stringify(row.resources_json)
          : '[]',
    isComingSoon: Boolean(row.is_coming_soon),
    itemType: row.item_type === 'event' ? 'event' : 'course',
    eventDate: row.event_date || '',
    eventLink: row.event_link || '',
    location: row.location || '',
    deletedAt: row.deleted_at || null,
  };
}

function mapCourseFrontendToRow(course: Course, deletedAt: string | null = null): Record<string, unknown> {
  const safeParseJson = (val?: string, fallback: unknown = null) => {
    if (!val) return fallback;
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  };

  return {
    id: Number(course.id),
    title: course.title,
    category: course.category || 'General',
    instructor: course.instructor || 'Equipo Académico',
    students: Number(course.students || 0),
    duration: course.duration || '10h 00m',
    rating: Number(course.rating || 5.0),
    status: course.status || 'Borrador',
    price: String(course.price || '0.00'),
    modules: Number(course.modules || 1),
    description: course.description || course.descriptionTop || '',
    description_top: course.descriptionTop || '',
    description_bottom: course.descriptionBottom || '',
    icon: course.icon || (course.itemType === 'event' ? 'Video' : 'BookOpen'),
    thumbnail: course.thumbnail || '',
    topics_json: safeParseJson(course.topicsJson, []),
    modules_json: safeParseJson(course.modulesJson, []),
    resources_json: safeParseJson(course.resourcesJson, []),
    is_coming_soon: Boolean(course.isComingSoon),
    item_type: course.itemType === 'event' ? 'event' : 'course',
    event_date: course.eventDate || null,
    event_link: course.eventLink || null,
    location: course.location || null,
    deleted_at: deletedAt,
    updated_at: new Date().toISOString(),
  };
}

export const courseService = {
  syncCoursesFromSupabase: async (): Promise<Course[] | null> => {
    const rows = await fetchRowsFromSupabase<Record<string, any>>('courses', {
      column: 'id',
      ascending: true,
    });
    if (!rows || rows.length === 0) return null;

    const mapped = rows.map(mapCourseRowToFrontend);
    const activeCourses = mapped
      .filter((c) => !c.deletedAt)
      .map(({ deletedAt: _d, ...rest }) => rest);
    const trashedCourses = mapped.filter((c) => Boolean(c.deletedAt));

    try {
      localStorage.setItem('ipc_courses', JSON.stringify(activeCourses));
      localStorage.setItem('ipc_courses_trash', JSON.stringify(trashedCourses));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }
    return activeCourses;
  },

  getCourses: async (): Promise<{ courses: Course[] }> => {
    const cloud = await courseService.syncCoursesFromSupabase();
    if (cloud && cloud.length > 0) {
      return { courses: cloud };
    }
    try {
      const saved = localStorage.getItem('ipc_courses');
      if (saved) {
        return { courses: JSON.parse(saved) };
      }
    } catch {
      // fallback
    }
    return { courses: [...initialCourses] };
  },

  upsertCourse: async (course: Course, deletedAt: string | null = null): Promise<boolean> => {
    return syncRowToSupabase('courses', mapCourseFrontendToRow(course, deletedAt));
  },

  upsertCoursesList: async (courses: Course[]): Promise<void> => {
    try {
      localStorage.setItem('ipc_courses', JSON.stringify(courses));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }
    if (!isSupabaseConfigured()) return;
    await Promise.all(courses.map((c) => syncRowToSupabase('courses', mapCourseFrontendToRow(c, null))));
  },

  softDeleteCourse: async (course: Course, deletedAtIso: string): Promise<void> => {
    await syncRowToSupabase('courses', mapCourseFrontendToRow(course, deletedAtIso));
  },

  hardDeleteCourse: async (courseId: number): Promise<void> => {
    await deleteRowFromSupabase('courses', 'id', courseId);
  },

  getCourseLessons: async (_courseId: string): Promise<any[]> => [],
};

// ── Payments Endpoints (Private Storage Signed URLs + SUNAT Tax Doc Attachment) ──
export const normalizePayment = (raw: any) => {
  const dateVal = raw.created_at || raw.date || new Date().toISOString();
  const voucher = raw.resolvedVoucherUrl || raw.voucher_url || raw.comprobanteUrl || raw.voucherUrl || null;
  const taxDoc = raw.resolvedTaxDocumentUrl || raw.tax_document_url || raw.taxDocumentUrl || null;
  return {
    id: raw.id,
    userId: raw.user_id || raw.userId,
    courseId: raw.course_id || raw.courseId || null,
    courseTitle: raw.course_title || raw.courseTitle || 'Curso',
    amount: Number(raw.amount || 0),
    currency: raw.currency || 'PEN',
    voucherUrl: voucher,
    comprobanteUrl: voucher,
    taxDocumentUrl: taxDoc,
    rejectionReason: raw.rejection_reason || raw.rejectionReason || null,
    status: String(raw.status || 'PENDIENTE').toUpperCase(),
    createdAt: dateVal,
    date: dateVal,
    user: raw.profiles || raw.user || null,
    source: raw.source || 'supabase',
  };
};

async function hydratePaymentUrls(list: any[]): Promise<any[]> {
  return Promise.all(
    list.map(async (item) => {
      const resolvedVoucherUrl = await resolveStorageUrl(
        item.voucher_url || item.comprobanteUrl || item.voucherUrl || null
      );
      const resolvedTaxDocumentUrl = await resolveStorageUrl(
        item.tax_document_url || item.taxDocumentUrl || null
      );
      return {
        ...item,
        resolvedVoucherUrl,
        resolvedTaxDocumentUrl,
      };
    })
  );
}

export const paymentService = {
  uploadPayment: async (formData: FormData) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    let currentUser: { id: string; email?: string; name?: string } | null = user
      ? { id: user.id, email: user.email }
      : null;

    if (!currentUser && isDemoModeEnabled()) {
      const storedUser = localStorage.getItem('user_session');
      if (storedUser) {
        try {
          currentUser = JSON.parse(storedUser);
        } catch {
          // ignore
        }
      }
    }
    if (!currentUser) throw new Error('Usuario no autenticado.');

    const amountStr = formData.get('amount') as string;
    const courseTitle = (formData.get('courseTitle') as string) || 'Curso';
    const courseId = (formData.get('courseId') as string) || null;
    const currency = ((formData.get('currency') as string) || 'PEN').toUpperCase();
    const file = formData.get('file') as File | null;

    if (!file) throw new Error('El archivo del comprobante es requerido.');

    // Upload to private bucket under `<userId>/<timestamp>.<ext>` (NEVER save ephemeral blob: URLs)
    let storedVoucherUri: string | null = await uploadPrivateFileToStorage(
      'payment-files',
      currentUser.id,
      file
    );

    if (!storedVoucherUri) {
      if (isDemoModeEnabled() || !isSupabaseConfigured()) {
        if (file.type.startsWith('image/')) {
          storedVoucherUri = await compressImageFileToDataUrl(file, 900, 900, 0.78);
        } else if (file.type === 'application/pdf' && file.size <= 1200 * 1024) {
          storedVoucherUri = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('No se pudo leer el PDF del comprobante.'));
            reader.readAsDataURL(file);
          });
        } else {
          throw new Error('En modo sin servidor sube una imagen (JPG/PNG/WEBP) o PDF menor a 1.2 MB.');
        }
      } else {
        throw new Error('No se pudo subir el comprobante al almacenamiento seguro. Intenta nuevamente.');
      }
    }

    const amount = parseFloat(String(amountStr).replace(/[^0-9.-]+/g, '')) || 0;

    let dbPayment = null;
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('payments')
          .insert({
            user_id: currentUser.id,
            course_id: courseId,
            course_title: courseTitle,
            amount,
            currency,
            voucher_url: storedVoucherUri,
            status: 'PENDIENTE',
          })
          .select()
          .single();
        if (!error && data) {
          dbPayment = data;
        } else if (!isDemoModeEnabled() && error) {
          throw new Error(error.message);
        }
      } catch (e) {
        if (!isDemoModeEnabled()) {
          throw e instanceof Error ? e : new Error('No se pudo registrar el pago.');
        }
      }
    }

    const localPayment = {
      id: dbPayment?.id || `pay-${Date.now()}`,
      user_id: currentUser.id,
      course_id: courseId,
      course_title: courseTitle,
      amount,
      currency,
      voucher_url: storedVoucherUri,
      status: 'PENDIENTE',
      created_at: new Date().toISOString(),
      profiles: {
        id: currentUser.id,
        name: currentUser.name || currentUser.email || 'Estudiante',
        email: currentUser.email || '',
      },
    };

    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      localList.unshift(localPayment);
      localStorage.setItem('ipc_local_payments', JSON.stringify(localList));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }

    const [hydrated] = await hydratePaymentUrls([dbPayment || localPayment]);
    return normalizePayment(hydrated);
  },

  getPayments: async (): Promise<{ payments: any[] }> => {
    let list: any[] = [];
    if (isSupabaseConfigured()) {
      try {
        const res = await withTimeout(
          supabase
            .from('payments')
            .select('*, profiles(id, name, email)')
            .order('created_at', { ascending: false }),
          2500,
          { data: null, error: new Error('Timeout') } as any
        );
        if (!res?.error && Array.isArray(res?.data)) {
          list = res.data;
        }
      } catch {
        // ignore
      }
    }

    if (isDemoModeEnabled() || !isSupabaseConfigured()) {
      try {
        const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
        const ids = new Set(list.map((p) => p.id));
        localList.forEach((lp: any) => {
          if (!ids.has(lp.id)) list.push(lp);
        });
      } catch {
        // ignore
      }
    }

    if (list.length === 0 && isDemoModeEnabled()) {
      list = [
        {
          id: 'pay-demo-1',
          user_id: '3',
          course_title: 'Programa de Especialización',
          amount: 820.0,
          currency: 'PEN',
          voucher_url:
            'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80',
          status: 'PENDIENTE',
          created_at: new Date(Date.now() - 3600000).toISOString(),
          profiles: {
            id: '3',
            name: 'Estudiante Prueba',
            email: 'estudiante@ipdcompliance.com',
          },
        },
        {
          id: 'pay-demo-2',
          user_id: '4',
          course_title: 'Certificación en Protección de Datos',
          amount: 540.0,
          currency: 'PEN',
          voucher_url:
            'https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=800&q=80',
          status: 'APROBADO',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          profiles: {
            id: '4',
            name: 'Participante Verificado',
            email: 'participante@empresa.pe',
          },
        },
      ];
    }

    const hydrated = await hydratePaymentUrls(list);
    return { payments: hydrated.map(normalizePayment) };
  },

  getUserPayments: async (): Promise<{ payments: any[] }> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    let currentUser: { id: string; email?: string } | null = user
      ? { id: user.id, email: user.email }
      : null;

    if (!currentUser && isDemoModeEnabled()) {
      const storedUser = localStorage.getItem('user_session');
      if (storedUser) {
        try {
          currentUser = JSON.parse(storedUser);
        } catch {
          // ignore
        }
      }
    }
    if (!currentUser) return { payments: [] };

    let list: any[] = [];
    if (isSupabaseConfigured()) {
      try {
        const res = await withTimeout(
          supabase
            .from('payments')
            .select('*')
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false }),
          2500,
          { data: null, error: new Error('Timeout') } as any
        );
        if (!res?.error && Array.isArray(res?.data)) {
          list = res.data;
        }
      } catch {
        // ignore
      }
    }

    if (isDemoModeEnabled() || !isSupabaseConfigured()) {
      try {
        const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
        const userLocal = localList.filter((p: any) => p.user_id === currentUser?.id);
        const ids = new Set(list.map((p) => p.id));
        userLocal.forEach((lp: any) => {
          if (!ids.has(lp.id)) list.push(lp);
        });
      } catch {
        // ignore
      }
    }

    const hydrated = await hydratePaymentUrls(list);
    return { payments: hydrated.map(normalizePayment) };
  },

  updatePaymentStatus: async (
    paymentId: string,
    status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO',
    extra?: { taxDocumentUrl?: string; rejectionReason?: string }
  ) => {
    const updatePayload: Record<string, unknown> = { status };
    if (extra?.taxDocumentUrl !== undefined) updatePayload.tax_document_url = extra.taxDocumentUrl;
    if (extra?.rejectionReason !== undefined) updatePayload.rejection_reason = extra.rejectionReason;

    let updated = null;
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('payments')
          .update(updatePayload)
          .eq('id', paymentId)
          .select()
          .single();
        if (!error && data) updated = data;
      } catch {
        // ignore
      }
    }

    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      const idx = localList.findIndex((p: any) => p.id === paymentId);
      if (idx !== -1) {
        localList[idx] = {
          ...localList[idx],
          status,
          ...(extra?.taxDocumentUrl !== undefined ? { tax_document_url: extra.taxDocumentUrl } : {}),
          ...(extra?.rejectionReason !== undefined ? { rejection_reason: extra.rejectionReason } : {}),
        };
        localStorage.setItem('ipc_local_payments', JSON.stringify(localList));
        window.dispatchEvent(new Event('storage'));
        if (!updated) updated = localList[idx];
      }
    } catch {
      // ignore
    }

    if (!updated) return { id: paymentId, status };
    const [hydrated] = await hydratePaymentUrls([updated]);
    return normalizePayment(hydrated);
  },

  attachTaxDocument: async (paymentId: string, input: { url?: string; file?: File }): Promise<string | null> => {
    let finalUri = input.url?.trim() || null;
    if (input.file) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const ownerId = user?.id || 'admin';
      finalUri = await uploadPrivateFileToStorage('payment-files', ownerId, input.file);
      if (!finalUri && (isDemoModeEnabled() || !isSupabaseConfigured())) {
        if (input.file.type === 'application/pdf' && input.file.size <= 1500 * 1024) {
          finalUri = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('No se pudo leer el PDF.'));
            reader.readAsDataURL(input.file!);
          });
        } else if (input.file.type.startsWith('image/')) {
          finalUri = await compressImageFileToDataUrl(input.file, 1000, 1000, 0.82);
        }
      }
    }

    if (!finalUri) return null;

    if (isSupabaseConfigured()) {
      await supabase
        .from('payments')
        .update({ tax_document_url: finalUri })
        .eq('id', paymentId);
    }

    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      const idx = localList.findIndex((p: any) => p.id === paymentId);
      if (idx !== -1) {
        localList[idx].tax_document_url = finalUri;
        localStorage.setItem('ipc_local_payments', JSON.stringify(localList));
        window.dispatchEvent(new Event('storage'));
      }
    } catch {
      // ignore
    }

    return resolveStorageUrl(finalUri);
  },
};

// ── Support / Ticket Endpoints (Private Storage + Local Demo Fallback) ───────
export const normalizeTicket = (raw: any) => {
  if (!raw) return raw;
  return {
    id: raw.id,
    userId: raw.user_id || raw.userId || null,
    title: raw.title,
    description: raw.description,
    date: raw.created_at || raw.date || new Date().toISOString(),
    status: raw.status,
    image: raw.resolvedImage ?? raw.image ?? null,
    messages: (raw.ticket_messages || raw.messages || []).map((m: any) => ({
      id: m.id,
      sender: m.sender,
      text: m.text,
      image: m.resolvedImage ?? m.image ?? null,
      date: m.created_at || m.date || new Date().toISOString(),
      devName: m.dev_name || m.devName,
    })),
    user: raw.profiles || raw.user || null,
    adminAgreedToClose: Boolean(raw.admin_agreed_to_close ?? raw.adminAgreedToClose),
    devAgreedToClose: Boolean(raw.dev_agreed_to_close ?? raw.devAgreedToClose),
  };
};

async function hydrateTicketMedia(raw: any): Promise<any> {
  if (!raw) return raw;
  const resolvedImage = await resolveStorageUrl(raw.image || null);
  const rawMsgs = raw.ticket_messages || raw.messages || [];
  const hydratedMsgs = await Promise.all(
    rawMsgs.map(async (m: any) => ({
      ...m,
      resolvedImage: await resolveStorageUrl(m.image || null),
    }))
  );
  return {
    ...raw,
    resolvedImage,
    ticket_messages: hydratedMsgs,
  };
}

const LOCAL_TICKETS_KEY = 'ipc_local_tickets';

function readLocalTickets(): any[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_TICKETS_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeLocalTickets(list: any[]): void {
  try {
    localStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore
  }
}

async function resolveCurrentCaller(): Promise<{ id: string; email?: string; name?: string } | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) return { id: user.id, email: user.email };
  if (isDemoModeEnabled()) {
    try {
      const stored = localStorage.getItem('user_session');
      if (stored) return JSON.parse(stored);
    } catch {
      return null;
    }
  }
  return null;
}

export const supportService = {
  createTicket: async (formData: FormData) => {
    const caller = await resolveCurrentCaller();
    if (!caller) throw new Error('Debes iniciar sesión para crear un ticket.');

    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const file = formData.get('file') as File | null;
    let imageUri: string | null = null;

    if (file) {
      imageUri = await uploadPrivateFileToStorage('support-files', caller.id, file);
      if (!imageUri && (isDemoModeEnabled() || !isSupabaseConfigured()) && file.type.startsWith('image/')) {
        imageUri = await compressImageFileToDataUrl(file, 900, 900, 0.78);
      }
    }

    if (isSupabaseConfigured() && !caller.id.startsWith('demo-') && !caller.id.startsWith('local-')) {
      const { data, error } = await supabase
        .from('tickets')
        .insert({
          title,
          description,
          image: imageUri,
          status: 'ABIERTO',
          user_id: caller.id,
        })
        .select()
        .single();
      if (error) throw error;
      const hydrated = await hydrateTicketMedia(data);
      return { ticket: normalizeTicket(hydrated) };
    }

    const localTicket = {
      id: `tkt-${Date.now()}`,
      user_id: caller.id,
      title,
      description,
      image: imageUri,
      status: 'ABIERTO',
      created_at: new Date().toISOString(),
      profiles: { name: caller.name || 'Usuario', email: caller.email || '' },
      ticket_messages: [],
    };
    writeLocalTickets([localTicket, ...readLocalTickets()]);
    return { ticket: normalizeTicket(localTicket) };
  },

  getTickets: async (): Promise<{ tickets: any[] }> => {
    const caller = await resolveCurrentCaller();
    if (!caller) return { tickets: [] };

    if (isSupabaseConfigured() && !caller.id.startsWith('demo-') && !caller.id.startsWith('local-')) {
      const { data, error } = await supabase
        .from('tickets')
        .select('*, ticket_messages(*)')
        .eq('user_id', caller.id)
        .order('created_at', { ascending: false });
      if (!error && data) {
        const hydrated = await Promise.all(data.map(hydrateTicketMedia));
        return { tickets: hydrated.map(normalizeTicket) };
      }
    }

    const local = readLocalTickets().filter((t) => t.user_id === caller.id);
    return { tickets: local.map(normalizeTicket) };
  },

  getAllTickets: async (): Promise<{ tickets: any[] }> => {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('tickets')
        .select('*, ticket_messages(*), profiles(name, email)')
        .order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        const hydrated = await Promise.all(data.map(hydrateTicketMedia));
        return { tickets: hydrated.map(normalizeTicket) };
      }
    }
    return { tickets: readLocalTickets().map(normalizeTicket) };
  },

  getTicketById: async (ticketId: string) => {
    if (isSupabaseConfigured() && !ticketId.startsWith('tkt-')) {
      const { data, error } = await supabase
        .from('tickets')
        .select('*, ticket_messages(*), profiles(name, email)')
        .eq('id', ticketId)
        .single();
      if (!error && data) {
        const hydrated = await hydrateTicketMedia(data);
        return normalizeTicket(hydrated);
      }
    }
    const localFound = readLocalTickets().find((t) => t.id === ticketId);
    if (!localFound) throw new Error('Ticket no encontrado');
    return normalizeTicket(localFound);
  },

  addMessage: async (ticketId: string, formData: FormData) => {
    const caller = await resolveCurrentCaller();
    if (!caller) throw new Error('Sesión requerida.');

    const text = formData.get('text') as string;
    const file = formData.get('file') as File | null;
    let imageUri: string | null = null;

    if (file) {
      imageUri = await uploadPrivateFileToStorage('support-files', caller.id, file);
      if (!imageUri && (isDemoModeEnabled() || !isSupabaseConfigured()) && file.type.startsWith('image/')) {
        imageUri = await compressImageFileToDataUrl(file, 900, 900, 0.78);
      }
    }

    const sender = (formData.get('sender') as string) || 'Student';
    const devName = (formData.get('devName') as string) || null;

    if (isSupabaseConfigured() && !ticketId.startsWith('tkt-')) {
      const { data, error } = await supabase
        .from('ticket_messages')
        .insert({
          ticket_id: ticketId,
          sender,
          dev_name: devName,
          text,
          image: imageUri,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const all = readLocalTickets();
    const newMsg = {
      id: `msg-${Date.now()}`,
      sender,
      dev_name: devName,
      text,
      image: imageUri,
      created_at: new Date().toISOString(),
    };
    const updated = all.map((t) =>
      t.id === ticketId ? { ...t, ticket_messages: [...(t.ticket_messages || []), newMsg] } : t
    );
    writeLocalTickets(updated);
    return newMsg;
  },

  resolveTicket: async (ticketId: string) => {
    if (isSupabaseConfigured() && !ticketId.startsWith('tkt-')) {
      const { data, error } = await supabase
        .from('tickets')
        .update({ status: 'RESUELTO' })
        .eq('id', ticketId)
        .select()
        .single();
      if (error) throw error;
      const hydrated = await hydrateTicketMedia(data);
      return normalizeTicket(hydrated);
    }

    const all = readLocalTickets();
    let target: any = null;
    const updated = all.map((t) => {
      if (t.id === ticketId) {
        target = { ...t, status: 'RESUELTO' };
        return target;
      }
      return t;
    });
    writeLocalTickets(updated);
    return normalizeTicket(target);
  },
};

// ── Progress Endpoints ───────────────────────────────────────────────────────
export const progressService = {
  getProgress: async (courseId: string): Promise<{ completedLessons: string[] }> => {
    const caller = await resolveCurrentCaller();
    const userId = caller?.id;
    const storageKey = `ipc_completed_${userId || 'guest'}_${courseId}`;

    let lessonsFromDb: string[] = [];
    if (userId && isSupabaseConfigured() && !userId.startsWith('demo-') && !userId.startsWith('local-')) {
      try {
        const { data, error } = await supabase
          .from('user_progress')
          .select('lesson_key')
          .eq('user_id', userId)
          .eq('course_id', String(courseId));
        if (!error && data) {
          lessonsFromDb = data.map((d: any) => d.lesson_key);
        }
      } catch {
        // ignore
      }
    }

    let lessonsFromLocal: string[] = [];
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) lessonsFromLocal = JSON.parse(saved);
    } catch {
      // ignore
    }

    const merged = Array.from(new Set([...lessonsFromDb, ...lessonsFromLocal]));
    return { completedLessons: merged };
  },

  saveProgress: async (courseId: string, lessonKey: string, completed: boolean) => {
    const caller = await resolveCurrentCaller();
    const userId = caller?.id;
    const storageKey = `ipc_completed_${userId || 'guest'}_${courseId}`;

    try {
      const saved = localStorage.getItem(storageKey);
      const list: string[] = saved ? JSON.parse(saved) : [];
      const nextList = completed
        ? list.includes(lessonKey)
          ? list
          : [...list, lessonKey]
        : list.filter((k) => k !== lessonKey);
      localStorage.setItem(storageKey, JSON.stringify(nextList));
      window.dispatchEvent(new Event('storage'));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    if (userId && isSupabaseConfigured() && !userId.startsWith('demo-') && !userId.startsWith('local-')) {
      try {
        if (completed) {
          await supabase.from('user_progress').upsert(
            {
              user_id: userId,
              course_id: String(courseId),
              lesson_key: lessonKey,
              completed: true,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,course_id,lesson_key' }
          );
        } else {
          await supabase
            .from('user_progress')
            .delete()
            .match({ user_id: userId, course_id: String(courseId), lesson_key: lessonKey });
        }
      } catch (e) {
        console.warn('Supabase progress save skipped or offline:', e);
      }
    }

    return { success: true };
  },
};

export const configService = {
  getDemoConfig: async () => ({ demo_mode: isDemoModeEnabled() }),
  resetDemo: async () => ({}),
};

export const demoService = {
  createDemoUser: async (data: { name: string; email: string; role: string }): Promise<{ user: any }> => {
    return {
      user: {
        id: crypto.randomUUID(),
        email: data.email,
        name: data.name,
        role: data.role,
        password_temp: 'Temporal123!',
      },
    };
  },
  createCourse: async (_data: { title: string; description: string; price: number; lessons: number }) => ({}),
};
