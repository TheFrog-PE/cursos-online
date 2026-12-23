import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Building2,
  GraduationCap,
  UserCheck,
  ArrowRight,
  Sparkles,
  Check,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import type { BrandCategory } from '../services/brandingService';
import { BrandName } from './BrandName';
import { ThemeToggle } from './ThemeToggle';

interface OnboardingOption {
  category: BrandCategory;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const ONBOARDING_OPTIONS: ReadonlyArray<OnboardingOption> = [
  {
    category: 'empresas',
    label: 'Empresas e Instituciones Privadas',
    description:
      'Configura la identidad institucional, lineamientos corporativos y programas de formación empresarial.',
    icon: <Building2 size={24} />,
  },
  {
    category: 'educativas',
    label: 'Instituciones Educativas',
    description:
      'Activa un campus académico para colegios, universidades e institutos con gestión estudiantil.',
    icon: <GraduationCap size={24} />,
  },
  {
    category: 'personal',
    label: 'Uso Personal / Independiente',
    description:
      'Inicia un espacio independiente para instructores, consultores y programas formativos propios.',
    icon: <UserCheck size={24} />,
  },
];

export const WelcomeOnboardingPage: React.FC = () => {
  const { user } = useAuth();
  const { brand, applyBrandCategory } = useBrand();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<BrandCategory | null>(null);

  if (user && brand.isConfigured) {
    const target =
      user.role === 'ADMIN' || user.role === 'EDITOR' ? '/admin' : '/dashboard';
    return <Navigate to={target} replace />;
  }

  const handleConfirm = () => {
    if (!selectedCategory) return;
    applyBrandCategory(selectedCategory);
    const target =
      user?.role === 'ADMIN' || user?.role === 'EDITOR' ? '/admin' : '/dashboard';
    navigate(target, { replace: true });
  };

  return (
    <div className="welcome-page">
      <header className="welcome-topbar">
        <div className="welcome-topbar-brand">
          <Sparkles size={18} style={{ color: 'var(--primary)' }} />
          <BrandName />
        </div>
        <div className="welcome-topbar-actions">
          <ThemeToggle />
        </div>
      </header>

      <main className="welcome-main">
        <div className="welcome-header">
          <div className="welcome-eyebrow">
            <Sparkles size={13} /> Configuración Inicial
          </div>
          <h1 className="welcome-title">
            Bienvenido{user?.name ? `, ${user.name}` : ''}. Elige el tipo de organización
          </h1>
          <p className="welcome-subtitle">
            Selecciona una categoría para cargar la identidad visual y la estructura base de tu espacio en la plataforma. Podrás personalizar estos ajustes en cualquier momento.
          </p>
        </div>

        <div className="welcome-grid">
          {ONBOARDING_OPTIONS.map((option) => {
            const isSelected = selectedCategory === option.category;
            return (
              <button
                key={option.category}
                type="button"
                aria-pressed={isSelected}
                className={`welcome-option-card${isSelected ? ' selected' : ''}`}
                onClick={() => setSelectedCategory(option.category)}
              >
                <div className="welcome-option-icon">{option.icon}</div>
                <div className="welcome-option-body">
                  <span className="welcome-option-title">{option.label}</span>
                  <span className="welcome-option-desc">{option.description}</span>
                </div>
                <span className="welcome-option-arrow">
                  {isSelected ? (
                    <>
                      <Check size={16} /> Categoría seleccionada
                    </>
                  ) : (
                    <>
                      Elegir categoría <ArrowRight size={16} />
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="welcome-actions">
          <button
            type="button"
            className="btn-primary welcome-confirm-btn"
            disabled={!selectedCategory}
            onClick={handleConfirm}
          >
            Continuar <ArrowRight size={16} />
          </button>
        </div>

        <p className="welcome-footer-note">
          Dominio verificado: {user?.email || 'Acceso institucional'}. Esta selección se guardará para tus próximos ingresos.
        </p>
      </main>
    </div>
  );
};
