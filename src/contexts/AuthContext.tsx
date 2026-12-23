import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabase';
import { authService } from '../services/api';
import { hashPasswordSha256 } from '../utils/security';
import { isEnabledDomainEmail } from '../services/domainAuthService';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EDITOR' | 'STUDENT';
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isDemoMode: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { name: string; email: string; password: string; role?: 'ADMIN' | 'EDITOR' | 'STUDENT' }) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Helper: fetch profile data from Supabase
const fetchProfile = async (userId: string): Promise<User | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, email, role')
    .eq('id', userId)
    .single();

  if (error || !data) return null;
  return {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role as 'ADMIN' | 'EDITOR' | 'STUDENT',
  };
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoMode] = useState(false);

  useEffect(() => {
    // Sync localStorage courses (kept for local demo data)
    const saved = localStorage.getItem('ipc_courses');
    if (saved) {
      try {
        const list = JSON.parse(saved);
        const hasDerecho = list.some((c: any) => c.id === 3 || c.title.toLowerCase().includes('derecho institucional'));
        if (!hasDerecho) {
          list.push({
            id: 3,
            title: 'Derecho Institucional y Gobierno Corporativo',
            category: 'Legal',
            instructor: 'Instituto Peruano de Compliance',
            students: 0,
            duration: '24h 00m',
            rating: 5.0,
            status: 'Publicado',
            price: '820.00',
            modules: 1,
            lastUpdated: 'Ahora',
            description: 'Curso de Derecho Institucional y Gobierno Corporativo.',
            icon: 'Activity',
            thumbnail: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=400&q=60',
            isComingSoon: true,
            descriptionTop: 'Curso de Derecho Institucional y Gobierno Corporativo.',
            descriptionBottom: 'Curso de Derecho Institucional y Gobierno Corporativo.',
            topicsJson: JSON.stringify([
              { title: "Gobierno Corporativo", desc: "Aprende a estructurar un gobierno corporativo ético y legal.", icon: "BookOpen" }
            ]),
            modulesJson: JSON.stringify([
              {
                title: "Módulo 1: Introducción",
                lessons: 1,
                description: "Introducción al Derecho Institucional",
                subModules: [
                  { id: 1, title: "Lección 1.1", description: "Conceptos clave" }
                ]
              }
            ])
          });
          localStorage.setItem('ipc_courses', JSON.stringify(list));
          window.dispatchEvent(new Event('storage'));
        }
      } catch (e) {
        console.error('Error synching localStorage courses:', e);
      }
    }

    // Restore existing session from localStorage if available
    const storedSession = localStorage.getItem('user_session');
    if (storedSession) {
      try {
        const parsed = JSON.parse(storedSession);
        if (parsed?.id && parsed?.role) {
          setUser(parsed);
        }
      } catch {
        localStorage.removeItem('user_session');
      }
    }

    // Check existing Supabase session on mount
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const profile = await fetchProfile(session.user.id);
        if (profile) {
          setUser(profile);
          localStorage.setItem('user_session', JSON.stringify(profile));
        }
      }
      setIsLoading(false);
    }).catch(() => {
      setIsLoading(false);
    });

    // Listen for auth state changes (login/logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const profile = await fetchProfile(session.user.id);
        if (profile) {
          setUser(profile);
          localStorage.setItem('user_session', JSON.stringify(profile));
        }
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Correo o contraseña incorrectos.');
    }

    // Predefined demo accounts for seamless presentation
    const demoAccounts: Record<string, { role: 'ADMIN' | 'EDITOR' | 'STUDENT'; name: string }> = {
      'usuario@ipc.edu.pe': { role: 'STUDENT', name: 'Usuario IPC' },
      'admin@ipdcompliance.com': { role: 'ADMIN', name: 'Admin Principal' },
      'editor@ipdcompliance.com': { role: 'EDITOR', name: 'Editor de Contenido' },
      'estudiante@ipdcompliance.com': { role: 'STUDENT', name: 'Estudiante Prueba' },
      'admin@demo.ipdcompliance': { role: 'ADMIN', name: 'Admin Principal' },
      'editor@demo.ipdcompliance': { role: 'EDITOR', name: 'Editor de Contenido' },
      'student@demo.ipdcompliance': { role: 'STUDENT', name: 'Estudiante Prueba' },
    };

    if (demoAccounts[cleanEmail] && isEnabledDomainEmail(cleanEmail)) {
      if (password === '123456' || password === 'admin123' || password === 'demo123') {
        const demoUser: User = {
          id: `demo-${cleanEmail.replace(/[^a-zA-Z0-9]/g, '-')}`,
          name: demoAccounts[cleanEmail].name,
          email: cleanEmail,
          role: demoAccounts[cleanEmail].role,
        };
        setUser(demoUser);
        localStorage.setItem('user_session', JSON.stringify(demoUser));
        return demoUser;
      }
    }

    // Check locally registered accounts if offline/demo (comparing SHA-256 hash)
    try {
      const candidateHash = await hashPasswordSha256(password);
      const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
      const localMatch = localUsers.find((u: any) =>
        u.email === cleanEmail && (u.passwordHash ? u.passwordHash === candidateHash : u.password === password)
      );
      if (localMatch) {
        const localUser: User = {
          id: localMatch.id,
          name: localMatch.name,
          email: localMatch.email,
          role: localMatch.role || 'STUDENT',
        };
        setUser(localUser);
        localStorage.setItem('user_session', JSON.stringify(localUser));
        return localUser;
      }
    } catch {
      // ignore
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) {
      throw new Error('Correo o contraseña incorrectos.');
    }

    const profile = await fetchProfile(data.user.id);
    if (!profile) throw new Error('No se encontró el perfil del usuario.');

    setUser(profile);
    localStorage.setItem('user_session', JSON.stringify(profile));
    return profile;
  };

  const register = async (data: { name: string; email: string; password: string; role?: 'ADMIN' | 'EDITOR' | 'STUDENT' }): Promise<User> => {
    const res = await authService.register(data);
    const created: User = {
      id: res.user.id,
      name: res.user.name,
      email: res.user.email,
      role: res.user.role || 'STUDENT',
    };
    setUser(created);
    localStorage.setItem('user_session', JSON.stringify(created));
    return created;
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // safe to ignore
    }
    setUser(null);
    localStorage.removeItem('user_session');
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, isDemoMode, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
