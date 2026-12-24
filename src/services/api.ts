import { supabase } from './supabase';
import { hashPasswordSha256 } from '../utils/security';

// Helper to wrap external promises or thenables with a strict timeout to guarantee instant UX
const withTimeout = <T>(promise: PromiseLike<T>, ms: number = 1800, fallback: T): Promise<T> => {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))
  ]);
};

// Auth endpoints
export const authService = {
  register: async (data: { name: string; email: string; password: string }): Promise<{ user: any }> => {
    return authService.createUserByAdmin({ ...data, role: 'STUDENT' });
  },

  createUserByAdmin: async (data: { name: string; email: string; password: string; role?: 'ADMIN' | 'EDITOR' | 'STUDENT' }): Promise<{ user: any }> => {
    const cleanEmail = data.email.toLowerCase().trim();
    const role = data.role || 'STUDENT';

    try {
      const signUpRes = await withTimeout(
        supabase.auth.signUp({
          email: cleanEmail,
          password: data.password,
          options: {
            data: { name: data.name.trim(), role }
          }
        }),
        2500,
        { data: { user: null, session: null }, error: new Error('Timeout') } as any
      );

      if (!signUpRes.error && signUpRes.data?.user) {
        const createdUser = {
          id: signUpRes.data.user.id,
          name: data.name.trim(),
          email: cleanEmail,
          role,
        };
        return { user: createdUser };
      }
    } catch {
      // Fallback to local demo registration if Supabase is unreachable or paused
    }

    const fallbackUser = {
      id: `local-${Date.now()}`,
      name: data.name.trim() || 'Nuevo Estudiante',
      email: cleanEmail,
      role,
      status: 'Activo',
      lastActivity: 'Ahora',
    };

    try {
      const passwordHash = await hashPasswordSha256(data.password);
      const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
      if (!localUsers.some((u: any) => u.email === cleanEmail)) {
        localUsers.push({ ...fallbackUser, passwordHash });
        localStorage.setItem('ipc_local_users', JSON.stringify(localUsers));
      }
    } catch {
      // ignore storage quota errors
    }

    return { user: fallbackUser };
  },
  login: async (_data: any): Promise<{ user: any }> => {
    throw new Error('Use AuthContext.login() instead');
  },
  logout: async () => { await supabase.auth.signOut(); },
  me: async () => { const { data } = await supabase.auth.getUser(); return { user: data.user }; },
  getUsers: async (): Promise<{ users: any[] }> => {
    let localUsers: any[];
    try {
      localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]').map(({ password: _p, passwordHash: _ph, ...u }: any) => u);
    } catch {
      localUsers = [];
    }

    try {
      const res = await withTimeout(
        supabase.from('profiles').select('*'),
        1500,
        { data: null, error: new Error('Timeout') } as any
      );
      if (res?.error || !res?.data) {
        // Return default demo profiles merged with locally registered users if offline/timeout
        const defaults = [
          { id: '1', name: 'Admin Principal', email: 'admin@ipdcompliance.com', role: 'ADMIN', status: 'Activo', lastActivity: 'Hoy' },
          { id: '2', name: 'Editor de Contenido', email: 'editor@ipdcompliance.com', role: 'EDITOR', status: 'Activo', lastActivity: 'Ayer' },
          { id: '3', name: 'Estudiante Prueba', email: 'estudiante@ipdcompliance.com', role: 'STUDENT', status: 'Activo', lastActivity: 'Hoy' }
        ];
        const merged = [...defaults];
        localUsers.forEach(lu => {
          if (!merged.some(m => m.email === lu.email)) merged.push(lu);
        });
        return { users: merged };
      }
      const merged = [...(res.data ?? [])];
      localUsers.forEach(lu => {
        if (!merged.some((m: any) => m.email === lu.email)) merged.push(lu);
      });
      return { users: merged };
    } catch {
      return { users: localUsers };
    }
  }
};

// Courses endpoints (localStorage-based)
export const courseService = {
  getCourses: async (): Promise<{ courses: any[] }> => {
    try {
      const saved = localStorage.getItem('ipc_courses');
      if (saved) {
        return { courses: JSON.parse(saved) };
      }
    } catch {
      // fallback
    }
    return { courses: [] };
  },
  getCourseLessons: async (_courseId: string): Promise<any[]> => []
};

// Helper to normalize payment record from Supabase / mock
export const normalizePayment = (raw: any) => {
  const dateVal = raw.created_at || raw.date || new Date().toISOString();
  return {
    id: raw.id,
    userId: raw.user_id || raw.userId,
    courseTitle: raw.course_title || raw.courseTitle || 'Curso IPC',
    amount: raw.amount,
    voucherUrl: raw.voucher_url || raw.comprobanteUrl || raw.voucherUrl || null,
    comprobanteUrl: raw.voucher_url || raw.comprobanteUrl || raw.voucherUrl || null,
    status: raw.status || 'PENDIENTE',
    createdAt: dateVal,
    date: dateVal,
    user: raw.profiles || raw.user || null,
    source: raw.source || 'supabase'
  };
};

// Payments endpoints
export const paymentService = {
  uploadPayment: async (formData: FormData) => {
    const { data: { user } } = await supabase.auth.getUser();
    const storedUser = localStorage.getItem('user_session');
    let currentUser = user;
    if (!currentUser && storedUser) {
      try {
        currentUser = JSON.parse(storedUser);
      } catch {
        // ignore
      }
    }
    if (!currentUser) throw new Error('Usuario no autenticado.');

    const amountStr = formData.get('amount') as string;
    const courseTitle = formData.get('courseTitle') as string;
    const file = formData.get('file') as File | null;

    if (!file) throw new Error('El archivo del comprobante es requerido.');

    let imageUrl: string | null = null;
    const ext = file.name.split('.').pop();
    const path = `${currentUser.id}/${Date.now()}.${ext}`;

    try {
      const { error: uploadError } = await supabase.storage.from('payment-files').upload(path, file);
      if (!uploadError) {
        const { data: urlData } = supabase.storage.from('payment-files').getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }
    } catch (e) {
      console.warn('Storage upload error or offline:', e);
    }

    // Fallback image preview if storage fails or offline
    if (!imageUrl) {
      imageUrl = URL.createObjectURL(file);
    }

    const amount = parseFloat(amountStr) || 0;

    let dbPayment = null;
    try {
      const { data, error } = await supabase
        .from('payments')
        .insert({
          user_id: currentUser.id,
          course_title: courseTitle,
          amount: amount,
          voucher_url: imageUrl,
          status: 'PENDIENTE'
        })
        .select()
        .single();
      if (!error && data) {
        dbPayment = data;
      }
    } catch (e) {
      console.warn('DB insert payment failed, using local storage backup:', e);
    }

    const localPayment = {
      id: dbPayment?.id || `pay-${Date.now()}`,
      user_id: currentUser.id,
      course_title: courseTitle,
      amount: amount,
      voucher_url: imageUrl,
      status: 'PENDIENTE',
      created_at: new Date().toISOString(),
      profiles: {
        id: currentUser.id,
        name: (currentUser as any).name || (currentUser as any).email || 'Estudiante',
        email: currentUser.email || 'estudiante@ipdcompliance.com'
      }
    };

    // Keep locally in sync for offline/demo robustness
    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      localList.unshift(localPayment);
      localStorage.setItem('ipc_local_payments', JSON.stringify(localList));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }

    return normalizePayment(dbPayment || localPayment);
  },

  getPayments: async (): Promise<{ payments: any[] }> => {
    let list: any[] = [];
    try {
      const res = await withTimeout(
        supabase
          .from('payments')
          .select('*, profiles(id, name, email)')
          .order('created_at', { ascending: false }),
        1500,
        { data: null, error: new Error('Timeout') } as any
      );
      if (!res?.error && res?.data && res.data.length > 0) {
        list = res.data;
      }
    } catch {
      // ignore
    }

    // Merge with local payments
    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      const ids = new Set(list.map(p => p.id));
      localList.forEach((lp: any) => {
        if (!ids.has(lp.id)) list.push(lp);
      });
    } catch {
      // ignore
    }

    // Default demonstration vouchers if completely empty
    if (list.length === 0) {
      list = [
        {
          id: 'pay-demo-1',
          user_id: '3',
          course_title: 'Especialista en Compliance',
          amount: 820.00,
          voucher_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80',
          status: 'PENDIENTE',
          created_at: new Date(Date.now() - 3600000).toISOString(),
          profiles: {
            id: '3',
            name: 'Estudiante Prueba',
            email: 'estudiante@ipdcompliance.com'
          }
        },
        {
          id: 'pay-demo-2',
          user_id: '4',
          course_title: 'Certificación Oficial en OCPD: Protección de Datos Personales',
          amount: 540.00,
          voucher_url: 'https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=800&q=80',
          status: 'APROBADO',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          profiles: {
            id: '4',
            name: 'Diana Aponte',
            email: 'diana.aponte@toyota.pe'
          }
        }
      ];
    }

    return { payments: list.map(normalizePayment) };
  },

  getUserPayments: async (): Promise<{ payments: any[] }> => {
    const { data: { user } } = await supabase.auth.getUser();
    const storedUser = localStorage.getItem('user_session');
    let currentUser = user;
    if (!currentUser && storedUser) {
      try {
        currentUser = JSON.parse(storedUser);
      } catch {
        // ignore invalid stored session
      }
    }
    if (!currentUser) return { payments: [] };

    let list: any[] = [];
    try {
      const res = await withTimeout(
        supabase
          .from('payments')
          .select('*')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: false }),
        1500,
        { data: null, error: new Error('Timeout') } as any
      );
      if (!res?.error && res?.data && res.data.length > 0) {
        list = res.data;
      }
    } catch {
      // ignore
    }

    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      const userLocal = localList.filter((p: any) => p.user_id === currentUser?.id);
      const ids = new Set(list.map(p => p.id));
      userLocal.forEach((lp: any) => {
        if (!ids.has(lp.id)) list.push(lp);
      });
    } catch {
      // ignore
    }

    // Default demonstration vouchers for student if none exist
    if (list.length === 0) {
      list = [
        {
          id: 'pay-demo-1',
          user_id: currentUser.id,
          course_title: 'Especialista en Compliance',
          amount: 820.00,
          voucher_url: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80',
          status: 'PENDIENTE',
          created_at: new Date(Date.now() - 3600000).toISOString()
        }
      ];
    }

    return { payments: list.map(normalizePayment) };
  },

  updatePaymentStatus: async (paymentId: string, status: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO') => {
    let updated = null;
    try {
      const { data, error } = await supabase
        .from('payments')
        .update({ status })
        .eq('id', paymentId)
        .select()
        .single();
      if (!error && data) updated = data;
    } catch {
      // ignore
    }

    // Update in local payments
    try {
      const localList = JSON.parse(localStorage.getItem('ipc_local_payments') || '[]');
      const idx = localList.findIndex((p: any) => p.id === paymentId);
      if (idx !== -1) {
        localList[idx].status = status;
        localStorage.setItem('ipc_local_payments', JSON.stringify(localList));
        window.dispatchEvent(new Event('storage'));
        if (!updated) updated = localList[idx];
      }
    } catch {
      // ignore
    }

    return updated ? normalizePayment(updated) : { id: paymentId, status };
  }
};

// Helper to normalize ticket record from Supabase / mock
export const normalizeTicket = (raw: any) => {
  if (!raw) return raw;
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    date: raw.created_at || raw.date || new Date().toISOString(),
    status: raw.status,
    image: raw.image,
    messages: (raw.ticket_messages || raw.messages || []).map((m: any) => ({
      id: m.id,
      sender: m.sender,
      text: m.text,
      image: m.image,
      date: m.created_at || m.date || new Date().toISOString(),
      devName: m.dev_name || m.devName
    })),
    user: raw.profiles || raw.user || null,
    adminAgreedToClose: raw.adminAgreedToClose,
    devAgreedToClose: raw.devAgreedToClose
  };
};

// Support / Ticket endpoints
export const supportService = {
  createTicket: async (formData: FormData) => {
    const { data: { user } } = await supabase.auth.getUser();
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const file = formData.get('file') as File | null;
    let imageUrl: string | null = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `tickets/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('support-files').upload(path, file);
      if (!uploadError) {
        const { data: urlData } = supabase.storage.from('support-files').getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }
    }
    const { data, error } = await supabase
      .from('tickets')
      .insert({ title, description, image: imageUrl, status: 'ABIERTO', user_id: user?.id ?? null })
      .select().single();
    if (error) throw error;
    return { ticket: normalizeTicket(data) };
  },

  getTickets: async (): Promise<{ tickets: any[] }> => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('tickets')
      .select('*, ticket_messages(*)')
      .eq('user_id', user?.id)
      .order('created_at', { ascending: false });
    if (error) return { tickets: [] };
    return { tickets: (data ?? []).map(normalizeTicket) };
  },

  getAllTickets: async (): Promise<{ tickets: any[] }> => {
    const { data, error } = await supabase
      .from('tickets')
      .select('*, ticket_messages(*), profiles(name, email)')
      .order('created_at', { ascending: false });
    if (error) return { tickets: [] };
    return { tickets: (data ?? []).map(normalizeTicket) };
  },

  getTicketById: async (ticketId: string) => {
    const { data, error } = await supabase
      .from('tickets').select('*, ticket_messages(*)').eq('id', ticketId).single();
    if (error) throw error;
    return normalizeTicket(data);
  },

  addMessage: async (ticketId: string, formData: FormData) => {
    const { data: { user } } = await supabase.auth.getUser();
    const text = formData.get('text') as string;
    const file = formData.get('file') as File | null;
    let imageUrl: string | null = null;
    if (file) {
      const ext = file.name.split('.').pop();
      const path = `tickets/messages/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('support-files').upload(path, file);
      if (!uploadError) {
        const { data: urlData } = supabase.storage.from('support-files').getPublicUrl(path);
        imageUrl = urlData.publicUrl;
      }
    }
    const sender = (formData.get('sender') as string) || user?.email || 'Dev';
    const devName = (formData.get('devName') as string) || null;
    const { data, error } = await supabase
      .from('ticket_messages')
      .insert({ 
        ticket_id: ticketId, 
        sender, 
        dev_name: devName,
        text, 
        image: imageUrl 
      })
      .select().single();
    if (error) throw error;
    return data;
  },

  resolveTicket: async (ticketId: string) => {
    const { data, error } = await supabase
      .from('tickets').update({ status: 'RESUELTO' }).eq('id', ticketId).select().single();
    if (error) throw error;
    return normalizeTicket(data);
  }
};

// Progress endpoints (dual-mode: Supabase with robust localStorage fallback)
export const progressService = {
  getProgress: async (courseId: string): Promise<{ completedLessons: string[] }> => {
    const { data: { user } } = await supabase.auth.getUser();
    const storedUser = localStorage.getItem('user_session');
    let userId = user?.id;
    if (!userId && storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        userId = parsed.id;
      } catch {
        // ignore
      }
    }
    const storageKey = `ipc_completed_${userId || 'guest'}_${courseId}`;

    let lessonsFromDb: string[] = [];
    if (userId) {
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

    // Merge with localStorage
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
    const { data: { user } } = await supabase.auth.getUser();
    const storedUser = localStorage.getItem('user_session');
    let userId = user?.id;
    if (!userId && storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        userId = parsed.id;
      } catch {
        // ignore
      }
    }
    const storageKey = `ipc_completed_${userId || 'guest'}_${courseId}`;

    // 1. Update localStorage
    try {
      const saved = localStorage.getItem(storageKey);
      const list: string[] = saved ? JSON.parse(saved) : [];
      let nextList: string[];
      if (completed) {
        nextList = list.includes(lessonKey) ? list : [...list, lessonKey];
      } else {
        nextList = list.filter(k => k !== lessonKey);
      }
      localStorage.setItem(storageKey, JSON.stringify(nextList));
      window.dispatchEvent(new Event('storage'));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }

    // 2. Persist to Supabase if available
    if (userId) {
      try {
        if (completed) {
          await supabase.from('user_progress').upsert({
            user_id: userId,
            course_id: String(courseId),
            lesson_key: lessonKey,
            completed: true,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id,course_id,lesson_key' });
        } else {
          await supabase.from('user_progress')
            .delete()
            .match({ user_id: userId, course_id: String(courseId), lesson_key: lessonKey });
        }
      } catch (e) {
        console.warn('Supabase progress save skipped or offline:', e);
      }
    }

    return { success: true };
  }
};

// Config & Demo Services
export const configService = {
  getDemoConfig: async () => ({ demo_mode: false }),
  resetDemo: async () => ({})
};

export const demoService = {
  createDemoUser: async (data: { name: string; email: string; role: string }): Promise<{ user: any }> => {
    return {
      user: {
        id: crypto.randomUUID(),
        email: data.email,
        name: data.name,
        role: data.role,
        password_temp: 'Temporal123!'
      }
    };
  },
  createCourse: async (_data: { title: string; description: string; price: number; lessons: number }) => ({})
};

// Legacy stub
export const api = {
  get: async (_url: string) => ({ data: {} }),
  post: async (_url: string, _data?: any) => ({ data: {} }),
  put: async (_url: string, _data?: any) => ({ data: {} }),
};
