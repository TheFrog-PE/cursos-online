import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { isEnabledDomainEmail } from '../services/domainAuthService';
import { moduleConfigService, type PlatformModulesConfig } from '../services/moduleConfigService';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Array<'ADMIN' | 'EDITOR' | 'STUDENT'>;
  requiredModule?: keyof PlatformModulesConfig;
  requireEducationalMode?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
  requiredModule,
  requireEducationalMode,
}) => {
  const { user, isLoading } = useAuth();
  const { brand } = useBrand();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          backgroundColor: 'var(--bg-main)',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
        <div
          style={{
            width: 48,
            height: 48,
            border: '3px solid var(--overlay-medium)',
            borderTopColor: 'var(--primary)',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }}
        />
        <span
          style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          Verificando sesión...
        </span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const defaultHome =
    user.role === 'ADMIN' || user.role === 'EDITOR' ? '/admin' : '/dashboard';

  // Strict security rule (A.2.4): ONLY an ADMIN with an enabled institutional domain
  // can access /bienvenida to select company category and initialize brand_settings.
  // Students and Editors can NEVER access /bienvenida or overwrite brand_settings.
  const canInitializeBrand =
    user.role === 'ADMIN' && isEnabledDomainEmail(user.email);
  const needsWelcomeOnboarding = canInitializeBrand && !brand.isConfigured;
  const isWelcomeRoute = location.pathname === '/bienvenida';

  if (isWelcomeRoute && user.role !== 'ADMIN') {
    return <Navigate to={defaultHome} replace />;
  }

  if (needsWelcomeOnboarding && !isWelcomeRoute) {
    return <Navigate to="/bienvenida" replace />;
  }

  if (!needsWelcomeOnboarding && isWelcomeRoute) {
    return <Navigate to={defaultHome} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={defaultHome} replace />;
  }

  if (requireEducationalMode && brand.category !== 'educativas') {
    return <Navigate to={defaultHome} replace />;
  }

  // Module toggle enforcement (B.4): block direct URL access to disabled modules
  if (requiredModule) {
    const activeModules = moduleConfigService.getModules();
    if (!activeModules[requiredModule]) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <>{children}</>;
};
