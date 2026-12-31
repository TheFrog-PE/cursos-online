import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';
import { authService, courseService } from '../services/api';
import { communityService } from '../services/communityService';
import { hashPasswordSha256 } from '../utils/security';
import { isEnabledDomainEmail } from '../services/domainAuthService';
import { isDemoModeEnabled, isOfflineFallbackAllowed, isSupabaseConfigured } from '../services/supabaseSyncService';
import {
  authenticateOfficialAccount,
  hasOfficialAuthConfigured,
  verifyOfficialStoredSession,
} from '../services/officialAuthService';

export interface User {
  id: string;
  name: string;
  lastName?: string;
  email: string;
  role: 'ADMIN' | 'EDITOR' | 'STUDENT';
  status?: string;
  phone?: string;
  country?: string;
  dni?: string;
  birthday?: string;
  gender?: string;
  avatarUrl?: string;
  authProof?: string;
}

export interface RegisterPayload {
  name: string;
  lastName?: string;
  email: string;
  password: string;
  role?: 'ADMIN' | 'EDITOR' | 'STUDENT';
  phone?: string;
  country?: string;
  dni?: string;
  birthday?: string;
  gender?: string;
  privacyAccepted?: boolean;
  guardianConsent?: boolean;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isDemoMode: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  updateCurrentUser: (patch: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const fetchProfile = async (userId: string): Promise<User | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, last_name, email, role, status, phone, country, dni, birthday, gender, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  if (data.status === 'Inactivo') return null;

  return {
    id: data.id,
    name: data.name,
    lastName: data.last_name ?? undefined,
    email: data.email,
    role: data.role as 'ADMIN' | 'EDITOR' | 'STUDENT',
    status: data.status ?? 'Activo',
    phone: data.phone ?? undefined,
    country: data.country ?? undefined,
    dni: data.dni ?? undefined,
    birthday: data.birthday ?? undefined,
    gender: data.gender ?? undefined,
    avatarUrl: data.avatar_url ?? undefined,
  };
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const isDemoMode = isDemoModeEnabled();

    const updateCurrentUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next: User = { ...prev, ...patch, role: prev.role, authProof: prev.authProof };
      try {
        localStorage.setItem('user_session', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    const demoActive = isDemoModeEnabled();

    // Trigger cloud catalog & community hydration when Supabase is configured
    if (isSupabaseConfigured()) {
      void courseService.syncCoursesFromSupabase();
      void communityService.syncFromSupabase();
    }

    // ONLY in explicit VITE_DEMO_MODE='true' do we restore unverified local demo sessions.
    // In Production mode, we ONLY restore sessions backed by a live Supabase JWT or a cryptographic official authProof.
    let restoredLocalDemoSession = false;
    const rawStoredSession = localStorage.getItem('user_session');
    if (demoActive && rawStoredSession) {
      try {
        const parsed = JSON.parse(rawStoredSession);
        if (parsed?.id && parsed?.role && parsed?.email) {
          setUser(parsed);
          restoredLocalDemoSession = true;
        }
      } catch {
        localStorage.removeItem('user_session');
      }
    }

    const verifiedOfficialPromise = !demoActive
      ? verifyOfficialStoredSession(rawStoredSession)
      : Promise.resolve(null);

    Promise.all([
      supabase.auth.getSession().catch(() => ({ data: { session: null } })),
      verifiedOfficialPromise,
    ])
      .then(async ([{ data: { session } }, verifiedOfficial]) => {
        if (!active) return;
        if (session?.user) {
          const profile = await fetchProfile(session.user.id);
          if (profile) {
            setUser(profile);
            localStorage.setItem('user_session', JSON.stringify(profile));
          } else {
            await supabase.auth.signOut().catch(() => {});
            setUser(null);
            localStorage.removeItem('user_session');
          }
        } else if (verifiedOfficial) {
          setUser(verifiedOfficial);
          localStorage.setItem('user_session', JSON.stringify(verifiedOfficial));
        } else if (!demoActive || !restoredLocalDemoSession) {
          // Strict AppSec rule: if Supabase returns null session and no valid official authProof exists, purge forged localStorage immediately
          setUser(null);
          localStorage.removeItem('user_session');
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        if (!demoActive) {
          setUser(null);
          localStorage.removeItem('user_session');
        }
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!active) return;
      if (session?.user) {
        const profile = await fetchProfile(session.user.id);
        if (profile) {
          setUser(profile);
          localStorage.setItem('user_session', JSON.stringify(profile));
        }
      } else if (event === 'SIGNED_OUT' || !isDemoModeEnabled()) {
        setUser(null);
        localStorage.removeItem('user_session');
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Correo o contraseña incorrectos.');
    }

    // 1. Cryptographically verified Official Credentials (salted SHA-256 hashes from VITE_OFFICIAL_AUTH_HASHES)
    if (hasOfficialAuthConfigured()) {
      const officialMatch = await authenticateOfficialAccount(cleanEmail, password);
      if (officialMatch) {
        setUser(officialMatch);
        localStorage.setItem('user_session', JSON.stringify(officialMatch));
        return officialMatch;
      }
    }

    // 2. Demo accounts and local offline users (strictly isolated behind VITE_DEMO_MODE === 'true' or official offline fallback)
    if (isDemoModeEnabled() || isOfflineFallbackAllowed()) {
      if (isDemoModeEnabled()) {
        const demoAccounts: Record<string, { role: 'ADMIN' | 'EDITOR' | 'STUDENT'; name: string }> = {
          'usuario@ipc.edu.pe': { role: 'STUDENT', name: 'Usuario Demo' },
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
      }

      try {
        const candidateHash = await hashPasswordSha256(password);
        const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
        const localMatch = localUsers.find(
          (u: { email?: string; status?: string; passwordHash?: string }) =>
            u.email?.toLowerCase().trim() === cleanEmail &&
            u.status !== 'Inactivo' &&
            u.passwordHash === candidateHash
        );
        if (localMatch) {
          const localUser: User = {
            id: localMatch.id,
            name: localMatch.name,
            lastName: localMatch.lastName,
            email: localMatch.email,
            role: localMatch.role || 'STUDENT',
            phone: localMatch.phone,
            country: localMatch.country,
            dni: localMatch.dni,
            birthday: localMatch.birthday,
            gender: localMatch.gender,
            avatarUrl: localMatch.avatarUrl,
          };
          setUser(localUser);
          localStorage.setItem('user_session', JSON.stringify(localUser));
          return localUser;
        }
      } catch {
        // ignore
      }
    }

    // Production path: ALWAYS authenticate against Supabase Auth
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data?.user) {
      throw new Error('Correo o contraseña incorrectos.');
    }

    const profile = await fetchProfile(data.user.id);
    if (!profile) {
      await supabase.auth.signOut().catch(() => {});
      throw new Error('No se encontró un perfil activo para este usuario.');
    }

    setUser(profile);
    localStorage.setItem('user_session', JSON.stringify(profile));
    return profile;
  };

  const register = async (data: RegisterPayload): Promise<User> => {
    const res = await authService.register(data);
    const created: User = {
      id: res.user.id,
      name: res.user.name,
      lastName: res.user.lastName,
      email: res.user.email,
      role: 'STUDENT',
      phone: res.user.phone,
      country: res.user.country,
      dni: res.user.dni,
      birthday: res.user.birthday,
      gender: res.user.gender,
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
    <AuthContext.Provider
      value={{ user, isLoading, isDemoMode, login, register, logout, updateCurrentUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const useOptionalAuth = (): AuthContextValue | null => {
  return useContext(AuthContext);
};
