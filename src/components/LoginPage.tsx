import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Users,
  Sparkles,
  BookOpen,
  Building2,
  Quote,
  CheckCircle2,
  BookMarked,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { isEnabledDomainEmail } from '../services/domainAuthService';
import { supabase } from '../services/supabase';
import { isSupabaseConfigured } from '../services/supabaseSyncService';
import { openSafeExternalUrl } from '../utils/security';
import { BrandName } from './BrandName';
import { CustomSelect } from './CustomSelect';
import { ThemeToggle } from './ThemeToggle';

interface ShowcaseSlide {
  text: string;
  author: string;
  role: string;
  icon: React.ReactNode;
}

const BLANK_PLATFORM_SLIDES: ShowcaseSlide[] = [
  {
    text: 'Una plataforma integral diseñada para centralizar cursos, evaluaciones, certificados digitales y seguimiento del progreso en un entorno ágil y ordenado.',
    author: 'Facilidades de la Herramienta',
    role: 'Gestión académica y aprendizaje continuo',
    icon: <Layers size={18} />,
  },
  {
    text: 'Personaliza la identidad visual de tu plataforma en minutos: nombre, logotipo, paleta de colores y vistas adaptadas tanto en modo claro como en modo oscuro.',
    author: 'Experiencia White-Label',
    role: 'Configuración flexible de marca',
    icon: <Sparkles size={18} />,
  },
  {
    text: 'Conecta instructores, coordinadores y estudiantes en una comunidad colaborativa con mensajería, calendario de eventos y beneficios exclusivos.',
    author: 'Comunidad y Networking',
    role: 'Espacios de colaboración activa',
    icon: <Users size={18} />,
  },
  {
    text: 'Capacidades completas para programas asíncronos y sesiones en vivo, control de pagos, práctica guiada y emisión verificable de constancias.',
    author: 'Capacidades de Aprendizaje',
    role: 'Campus virtual escalable',
    icon: <BookOpen size={18} />,
  },
];

const IPC_ENTERPRISE_SLIDES: ShowcaseSlide[] = [
  {
    text: 'Participar en el Programa de Especialización en Compliance ha sido una experiencia muy valiosa, que me está permitiendo fortalecer la visión estratégica del Modelo de Cumplimiento de mi organización.',
    author: 'Diana Aponte',
    role: 'Jefe de Control Interno',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'He culminado con éxito el Programa de Especialización en Compliance. Este aprendizaje fortalece mi propósito de seguir contribuyendo a entornos empresariales íntegros y responsables.',
    author: 'Jackeline Acuña',
    role: 'Compliance Manager',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'Los módulos de estándares internacionales y normativa local permiten estructurar sistemas de gestión sólidos con aplicación práctica inmediata en la organización.',
    author: 'Carlos Mendoza',
    role: 'Gerente Legal Corporativo',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'El programa prepara muy bien para la evaluación y para la práctica diaria en protección de datos personales y gobierno corporativo.',
    author: 'Andrea Torres',
    role: 'Oficial de Protección de Datos',
    icon: <GraduationCap size={18} />,
  },
];

const GENERIC_ENTERPRISE_SLIDES: ShowcaseSlide[] = [
  {
    text: 'Capacita a tus equipos y clientes con rutas formativas estructuradas, seguimiento de avance en tiempo real y certificados con verificación QR.',
    author: 'Formación Corporativa',
    role: 'Campus empresarial marca blanca',
    icon: <Building2 size={18} />,
  },
  {
    text: 'Integra cursos asíncronos, sesiones magistrales en vivo y convenios institucionales bajo la identidad visual propia de tu organización.',
    author: 'Comunidad Profesional',
    role: 'Ecosistema de aprendizaje continuo',
    icon: <Users size={18} />,
  },
  {
    text: 'Gestiona inscripciones, validaciones de abonos y emisión automática de constancias desde un panel administrativo centralizado.',
    author: 'Control Operativo',
    role: 'Administración simple y segura',
    icon: <Layers size={18} />,
  },
];

const EDUCATIONAL_SLIDES: ShowcaseSlide[] = [
  {
    text: 'Organiza grados, salones académicos y rutas de aprendizaje con seguimiento de asistencia, agenda estudiantil y emisión ordenada de certificaciones.',
    author: 'Gestión Académica Integral',
    role: 'Campus para instituciones educativas',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'Facilita la interacción entre docentes y estudiantes mediante aulas digitales, evaluaciones STEM con pizarra interactiva y recursos descargables.',
    author: 'Comunidad Estudiantil',
    role: 'Acompañamiento docente continuo',
    icon: <Users size={18} />,
  },
  {
    text: 'Centraliza evaluaciones, constancias y comunicación institucional en una plataforma adaptable a la identidad de tu centro de estudios.',
    author: 'Identidad Académica Propia',
    role: 'Experiencia unificada para estudiantes',
    icon: <Building2 size={18} />,
  },
];

const PERSONAL_SLIDES: ShowcaseSlide[] = [
  {
    text: 'Publica tus propios programas formativos, mentorías y recursos prácticos desde un espacio independiente con tu estilo visual.',
    author: 'Espacio de Autor',
    role: 'Formación independiente y mentorías',
    icon: <Sparkles size={18} />,
  },
  {
    text: 'Construye una comunidad cercana alrededor de tus cursos, gestiona inscripciones de forma simple y acompaña el progreso de cada participante.',
    author: 'Comunidad Directa',
    role: 'Gestión ágil de participantes',
    icon: <Users size={18} />,
  },
  {
    text: 'Combina lecciones bajo demanda, sesiones en vivo y herramientas prácticas para ofrecer una experiencia de aprendizaje moderna.',
    author: 'Herramientas de Aprendizaje',
    role: 'Aprende y enseña a tu ritmo',
    icon: <BookOpen size={18} />,
  },
];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const { brand } = useBrand();
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'recover'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recoverEmail, setRecoverEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [regPassword, setRegPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCountry, setRegCountry] = useState('');
  const [regDni, setRegDni] = useState('');
  const [regBirthdate, setRegBirthdate] = useState('');
  const [regGender, setRegGender] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [legalNoticeModal, setLegalNoticeModal] = useState<'terms' | 'privacy' | null>(null);
  const [honeypotTrap, setHoneypotTrap] = useState('');

  const isIpcBrand = brand.name.toLowerCase().includes('compliance');

  const showcaseSubtitle = useMemo(() => {
    if (!brand.isConfigured) {
      return 'PLATAFORMA WHITE-LABEL DE FORMACIÓN Y COMUNIDAD';
    }
    if (brand.category === 'empresas') {
      return isIpcBrand
        ? 'CORPORATE GOVERNANCE & RISK MANAGEMENT'
        : 'FORMACIÓN CORPORATIVA Y ESPECIALIZACIÓN PROFESIONAL';
    }
    if (brand.category === 'educativas') {
      return 'ENTORNO ACADÉMICO Y GESTIÓN ESTUDIANTIL';
    }
    if (brand.category === 'personal') {
      return 'ESPACIO DE APRENDIZAJE INDEPENDIENTE';
    }
    return 'CAMPUS VIRTUAL Y FORMACIÓN PROFESIONAL';
  }, [brand.isConfigured, brand.category, isIpcBrand]);

  const slides = useMemo(() => {
    if (!brand.isConfigured) {
      return BLANK_PLATFORM_SLIDES;
    }
    if (brand.category === 'empresas') {
      return isIpcBrand ? IPC_ENTERPRISE_SLIDES : GENERIC_ENTERPRISE_SLIDES;
    }
    if (brand.category === 'educativas') {
      return EDUCATIONAL_SLIDES;
    }
    if (brand.category === 'personal') {
      return PERSONAL_SLIDES;
    }
    return BLANK_PLATFORM_SLIDES;
  }, [brand.isConfigured, brand.category, isIpcBrand]);

  const [testiIndex, setTestiIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setTestiIndex(0);
    setVisible(true);
  }, [brand.isConfigured, brand.category]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const goTo = (idx: number) => {
    if (idx === testiIndex) return;
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    setVisible(false);
    transitionTimerRef.current = window.setTimeout(() => {
      setTestiIndex(idx);
      setVisible(true);
    }, 350);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      setVisible(false);
      transitionTimerRef.current = window.setTimeout(() => {
        setTestiIndex((prev) => (prev + 1) % slides.length);
        setVisible(true);
      }, 350);
    }, 7000);
    return () => clearInterval(interval);
  }, [slides.length]);

  const safeIndex = testiIndex < slides.length ? testiIndex : 0;
  const currentSlide = slides[safeIndex];

  const getPasswordStrength = (pass: string) => {
    let strength = 0;
    if (pass.length > 5) strength += 1;
    if (pass.length > 8) strength += 1;
    if (/[A-Z]/.test(pass)) strength += 1;
    if (/[0-9]/.test(pass)) strength += 1;
    if (/[^A-Za-z0-9]/.test(pass)) strength += 1;
    return strength;
  };

  const switchMode = (nextMode: 'login' | 'register' | 'recover') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setAuthMode(nextMode);
  };

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Anti-bot Honeypot protection: automated bots filling hidden inputs are rejected before hitting Supabase
    if (honeypotTrap.trim().length > 0) {
      setErrorMsg('Solicitud bloqueada por protección anti-bots.');
      return;
    }

    const LOCKOUT_UNTIL_KEY = 'tf_auth_lockout_until';
    const FAILED_COUNT_KEY = 'tf_auth_failed_count';
    const RECOVER_LAST_KEY = 'tf_recover_last_ts';

    try {
      const lockedUntil = Number(sessionStorage.getItem(LOCKOUT_UNTIL_KEY) || '0');
      if (lockedUntil > Date.now()) {
        const remainingSec = Math.max(1, Math.ceil((lockedUntil - Date.now()) / 1000));
        setErrorMsg(`Demasiados intentos fallidos. Espera ${remainingSec}s antes de volver a intentar.`);
        return;
      }
    } catch {
      // ignore sessionStorage restrictions
    }

    setLoading(true);
    try {
      if (authMode === 'login') {
        try {
          const loggedUser = await login(email, password);
          try {
            sessionStorage.removeItem(FAILED_COUNT_KEY);
            sessionStorage.removeItem(LOCKOUT_UNTIL_KEY);
          } catch {
            // ignore
          }
          if (loggedUser.role === 'ADMIN' && isEnabledDomainEmail(loggedUser.email) && !brand.isConfigured) {
            navigate('/bienvenida');
          } else if (loggedUser.role === 'ADMIN' || loggedUser.role === 'EDITOR') {
            navigate('/admin');
          } else {
            navigate('/dashboard');
          }
        } catch (loginErr) {
          try {
            const nextCount = Number(sessionStorage.getItem(FAILED_COUNT_KEY) || '0') + 1;
            sessionStorage.setItem(FAILED_COUNT_KEY, String(nextCount));
            if (nextCount >= 5) {
              sessionStorage.setItem(LOCKOUT_UNTIL_KEY, String(Date.now() + 30_000));
              sessionStorage.setItem(FAILED_COUNT_KEY, '0');
            }
          } catch {
            // ignore
          }
          throw loginErr;
        }
      } else if (authMode === 'register') {
        if (regPassword.length < 6) {
          throw new Error('La contraseña debe tener al menos 6 caracteres.');
        }
        if (regPassword !== regConfirmPassword) {
          throw new Error('Las contraseñas no coinciden.');
        }
        if (!privacyAccepted) {
          throw new Error('Debes aceptar los Términos y la Política de Privacidad (Ley N.° 29733) para continuar.');
        }
        if (brand.category === 'educativas' && !guardianConsent) {
          throw new Error('En instituciones educativas es obligatorio confirmar el consentimiento del padre, madre o apoderado.');
        }

        const createdUser = await register({
          name: regName,
          email: regEmail,
          password: regPassword,
          role: 'STUDENT',
          phone: regPhone.trim() || undefined,
          country: regCountry.trim() || undefined,
          dni: regDni.trim() || undefined,
          birthday: regBirthdate || undefined,
          gender: regGender || undefined,
          privacyAccepted,
          guardianConsent: brand.category === 'educativas' ? guardianConsent : undefined,
        });
        if (createdUser.role === 'ADMIN' && isEnabledDomainEmail(createdUser.email) && !brand.isConfigured) {
          navigate('/bienvenida');
        } else {
          navigate('/dashboard');
        }
      } else {
        const targetEmail = recoverEmail.trim().toLowerCase();
        if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
          throw new Error('Ingresa un correo electrónico válido para recuperar tu contraseña.');
        }
        try {
          const lastRecoverTs = Number(sessionStorage.getItem(RECOVER_LAST_KEY) || '0');
          if (Date.now() - lastRecoverTs < 45_000) {
            const waitSec = Math.max(1, Math.ceil((45_000 - (Date.now() - lastRecoverTs)) / 1000));
            throw new Error(`Por seguridad anti-spam, espera ${waitSec}s antes de solicitar otro enlace.`);
          }
          sessionStorage.setItem(RECOVER_LAST_KEY, String(Date.now()));
        } catch (rateErr) {
          if (rateErr instanceof Error && rateErr.message.includes('anti-spam')) {
            throw rateErr;
          }
        }
        if (isSupabaseConfigured()) {
          const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
            redirectTo: `${window.location.origin}/login`,
          });
          if (error) {
            throw new Error(error.message);
          }
        }
        setSuccessMsg(
          `Si existe una cuenta asociada a ${targetEmail}, recibirás un enlace de restablecimiento en tu bandeja de entrada.`
        );
        setRecoverEmail('');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || err.message || 'Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '13px 20px',
    fontSize: '13px',
    textAlign: 'center',
    backgroundColor: 'transparent',
    border: '1px solid var(--primary)',
    borderRadius: '9999px',
    color: 'var(--text-main)',
    outline: 'none',
  };

  const emailPlaceholder =
    brand.isConfigured && isIpcBrand ? 'usuario@ipc.edu.pe' : 'correo@organizacion.com';

  return (
    <div className="login-layout">
      {/* PANEL IZQUIERDO */}
      <div className="login-showcase-panel">
        <div className="login-showcase-glow" />

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            width: '100%',
            maxWidth: '480px',
            margin: '0 auto',
          }}
        >
          <h1
            style={{
              fontSize: '32px',
              lineHeight: '1.1',
              color: brand.isConfigured
                ? 'var(--brand-primary, var(--primary))'
                : 'var(--text-main)',
              fontFamily: 'var(--font-title)',
              fontWeight: 800,
              margin: '0 0 16px 0',
              letterSpacing: '-0.02em',
              textAlign: 'center',
            }}
          >
            <BrandName style={{ display: 'block', lineHeight: '1.1' }} />
          </h1>
          <p
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--text-muted)',
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
              marginBottom: '60px',
              textAlign: 'center',
            }}
          >
            {showcaseSubtitle}
          </p>

          <div style={{ width: '100%' }}>
            <div
              className="glass-panel login-showcase-card"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? 'translateY(0)' : 'translateY(10px)',
              }}
            >
              <div
                style={{
                  color: 'var(--primary-text, var(--primary))',
                  opacity: 0.45,
                  marginBottom: '12px',
                }}
              >
                <Quote size={24} />
              </div>

              <p
                style={{
                  color: 'var(--text-main)',
                  fontSize: '14px',
                  lineHeight: '1.65',
                  fontStyle: 'italic',
                  marginBottom: '24px',
                  flexGrow: 1,
                }}
              >
                {currentSlide.text}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="login-showcase-badge">{currentSlide.icon}</div>
                <div>
                  <h4
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                      margin: '0 0 2px 0',
                    }}
                  >
                    {currentSlide.author}
                  </h4>
                  <p
                    style={{
                      fontSize: '10px',
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      fontWeight: 600,
                      letterSpacing: '0.08em',
                      margin: 0,
                    }}
                  >
                    {currentSlide.role}
                  </p>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '20px',
              }}
            >
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Diapositiva ${idx + 1}`}
                  className={`login-carousel-dot${idx === safeIndex ? ' active' : ''}`}
                  onClick={() => goTo(idx)}
                  style={{
                    width: idx === safeIndex ? '24px' : '8px',
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: '40px',
            left: '8%',
            fontSize: '10px',
            color: 'var(--text-dim)',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          &copy; {new Date().getFullYear()}{' '}
          <BrandName
            style={{
              textTransform: 'uppercase',
              fontWeight: 700,
              display: 'inline-block',
              marginRight: '4px',
            }}
          />{' '}
          • TODOS LOS DERECHOS RESERVADOS.
        </div>
      </div>

      {/* PANEL DERECHO */}
      <div className="login-form-panel">
        <div className="login-theme-toggle">
          <ThemeToggle />
        </div>

        <div
          style={{
            width: '100%',
            maxWidth: authMode === 'register' ? '700px' : '560px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div className="glass-panel login-form-card">
            <h2
              style={{
                fontSize: '28px',
                color: 'var(--text-main)',
                textAlign: 'center',
                marginBottom: '28px',
                fontFamily: 'var(--font-body)',
                fontWeight: 700,
                letterSpacing: '0',
              }}
            >
              {authMode === 'login' && 'Acceso Seguro'}
              {authMode === 'register' && 'Registro de Estudiante'}
              {authMode === 'recover' && (
                <>
                  Recuperar
                  <br />
                  Contraseña
                </>
              )}
            </h2>

            <form
              onSubmit={handleAction}
              style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}
            >
              {errorMsg && <div className="login-error-alert">{errorMsg}</div>}
              {successMsg && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(34, 197, 94, 0.12)',
                    border: '1px solid rgba(74, 222, 128, 0.45)',
                    color: '#22c55e',
                    fontSize: '12.5px',
                    lineHeight: 1.5,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                  }}
                >
                  <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{successMsg}</span>
                </div>
              )}

              {authMode === 'login' && (
                <>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label
                      className="form-label"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Mail size={12} style={{ color: 'var(--primary)' }} /> EMAIL
                    </label>
                    <input
                      type="email"
                      className="form-input"
                      required
                      placeholder={emailPlaceholder}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{ fontSize: '13.5px' }}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        width: '100%',
                      }}
                    >
                      <label
                        className="form-label"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Lock size={12} style={{ color: 'var(--primary)' }} /> PASSWORD
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setRecoverEmail(email);
                          switchMode('recover');
                        }}
                        className="login-recover-link"
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-input"
                        required
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        style={{ fontSize: '13.5px', width: '100%' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                          position: 'absolute',
                          right: '16px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '4px',
                        }}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary"
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      padding: '14px',
                      borderRadius: '8px',
                      marginTop: '10px',
                      fontSize: '13px',
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    {loading ? 'CARGANDO...' : 'INICIAR SESIÓN'}
                  </button>
                </>
              )}

              {authMode === 'recover' && (
                <>
                  <p style={{ margin: '0 0 4px 0', fontSize: '12.5px', color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
                    Ingresa tu correo registrado para enviarte un enlace seguro de restablecimiento de contraseña.
                  </p>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <input
                      type="email"
                      required
                      placeholder="Correo electrónico"
                      value={recoverEmail}
                      onChange={(e) => setRecoverEmail(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '15px 24px',
                        fontSize: '14px',
                        textAlign: 'center',
                        backgroundColor: 'transparent',
                        border: '1px solid var(--primary)',
                        borderRadius: '9999px',
                        color: 'var(--text-main)',
                        outline: 'none',
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary"
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      padding: '15px',
                      borderRadius: '9999px',
                      marginTop: '8px',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    {loading ? 'ENVIANDO...' : 'ENVIAR ENLACE DE RECUPERACIÓN'}
                  </button>

                  <div style={{ textAlign: 'center', marginTop: '8px' }}>
                    <span
                      onClick={() => switchMode('login')}
                      style={{
                        fontSize: '13px',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Volver al inicio de sesión
                    </span>
                  </div>
                </>
              )}

              {authMode === 'register' && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <input
                      type="text"
                      required
                      placeholder="Nombres y Apellidos *"
                      style={inputStyle}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                    />
                    <input
                      type="email"
                      required
                      placeholder="Correo electrónico *"
                      style={inputStyle}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                    />

                    {/* Campos opcionales — Principio de Proporcionalidad Ley N.° 29733 */}
                    <div
                      className="resp-grid-2"
                      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}
                    >
                      <input
                        type="tel"
                        placeholder="Teléfono (Opcional)"
                        style={inputStyle}
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="DNI / Documento (Opcional)"
                        style={inputStyle}
                        value={regDni}
                        onChange={(e) => setRegDni(e.target.value)}
                      />
                    </div>

                    <div
                      className="resp-grid-2"
                      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}
                    >
                      <input
                        type="text"
                        placeholder="País (Opcional)"
                        style={inputStyle}
                        value={regCountry}
                        onChange={(e) => setRegCountry(e.target.value)}
                      />
                      <CustomSelect
                        value={regGender}
                        onChange={setRegGender}
                        placeholder="Género (Opcional)"
                        style={{ width: '100%', minWidth: '100%', height: '46px' }}
                        options={[
                          { value: 'm', label: 'Masculino' },
                          { value: 'f', label: 'Femenino' },
                          { value: 'o', label: 'Prefiero no especificar' },
                        ]}
                      />
                    </div>

                    <input
                      type="date"
                      aria-label="Fecha de nacimiento (Opcional)"
                      style={{ ...inputStyle, color: regBirthdate ? 'var(--text-main)' : 'var(--text-muted)' }}
                      value={regBirthdate}
                      onChange={(e) => setRegBirthdate(e.target.value)}
                    />

                    <div style={{ position: 'relative' }}>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        placeholder="Contraseña (mín. 6 caracteres) *"
                        style={inputStyle}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        style={{
                          position: 'absolute',
                          right: '20px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {showRegPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>

                    {regPassword.length > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          gap: '6px',
                          height: '4px',
                          marginTop: '-6px',
                          marginBottom: '4px',
                          padding: '0 16px',
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((level) => {
                          const strength = getPasswordStrength(regPassword);
                          let bgColor = 'var(--overlay-medium)';
                          if (level <= strength) {
                            if (strength <= 2) bgColor = '#f44336';
                            else if (strength <= 3) bgColor = '#ff9800';
                            else bgColor = '#4caf50';
                          }
                          return (
                            <div
                              key={level}
                              style={{
                                flex: 1,
                                backgroundColor: bgColor,
                                borderRadius: '2px',
                                transition: 'all 0.3s',
                              }}
                            />
                          );
                        })}
                      </div>
                    )}

                    <div style={{ position: 'relative' }}>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        placeholder="Repetir Contraseña *"
                        style={inputStyle}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                      />
                    </div>

                    {/* Consentimiento Ley N.° 29733 — Protección de Datos Personales Perú */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        backgroundColor: 'var(--overlay-light)',
                        border: '1px solid var(--border-color)',
                        fontSize: '11.5px',
                        color: 'var(--text-muted)',
                        lineHeight: 1.5,
                        textAlign: 'left',
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={privacyAccepted}
                          onChange={(e) => setPrivacyAccepted(e.target.checked)}
                          style={{ marginTop: '3px', accentColor: 'var(--primary)', flexShrink: 0 }}
                        />
                        <span>
                          Acepto los{' '}
                          <button
                            type="button"
                            onClick={() =>
                              brand.termsUrl ? openSafeExternalUrl(brand.termsUrl) : setLegalNoticeModal('terms')
                            }
                            style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', fontSize: '11.5px' }}
                          >
                            Términos y Condiciones
                          </button>{' '}
                          y la{' '}
                          <button
                            type="button"
                            onClick={() =>
                              brand.privacyPolicyUrl ? openSafeExternalUrl(brand.privacyPolicyUrl) : setLegalNoticeModal('privacy')
                            }
                            style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', fontSize: '11.5px' }}
                          >
                            Política de Privacidad (Ley N.° 29733)
                          </button>
                          , autorizando el tratamiento académico de mis datos y su alojamiento seguro en infraestructura cloud internacional (Supabase / Vercel). *
                        </span>
                      </label>

                      {brand.category === 'educativas' && (
                        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', paddingTop: '8px', borderTop: '1px solid var(--overlay-light)' }}>
                          <input
                            type="checkbox"
                            checked={guardianConsent}
                            onChange={(e) => setGuardianConsent(e.target.checked)}
                            style={{ marginTop: '3px', accentColor: 'var(--primary)', flexShrink: 0 }}
                          />
                          <span>
                            <strong style={{ color: 'var(--text-main)' }}>Consentimiento de Padre / Apoderado:</strong> En caso de estudiante menor de edad, declaro contar con el consentimiento expreso del padre, madre o tutor legal para el registro académico conforme a la Ley N.° 29733. *
                          </span>
                        </label>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary"
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      padding: '15px',
                      borderRadius: '9999px',
                      marginTop: '12px',
                      fontSize: '14px',
                      fontWeight: 700,
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    {loading ? 'CARGANDO...' : 'REGISTRARSE'}
                  </button>
                </>
              )}

              {/* Anti-bot Honeypot Trap (invisible to humans & screen readers, catches form-stuffing bots) */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '-9999px',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                  opacity: 0,
                  pointerEvents: 'none',
                }}
              >
                <input
                  type="url"
                  name="organization_website_url"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypotTrap}
                  onChange={(e) => setHoneypotTrap(e.target.value)}
                />
              </div>
            </form>
          </div>

          {authMode !== 'recover' && (
            <div style={{ marginTop: '24px', textAlign: 'center' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                {authMode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes una cuenta? '}
                <span
                  onClick={() => switchMode(authMode === 'login' ? 'register' : 'login')}
                  style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}
                >
                  {authMode === 'login' ? 'Regístrate aquí' : 'Inicia Sesión aquí'}
                </span>
              </span>
            </div>
          )}

          {/* Enlaces legales configurables (Fase C.1.3 INDECOPI / Ley 29733) */}
          <div
            style={{
              marginTop: '36px',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '18px',
              fontSize: '10px',
              color: 'var(--text-dim)',
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              fontWeight: 700,
            }}
          >
            <button
              type="button"
              onClick={() => (brand.termsUrl ? openSafeExternalUrl(brand.termsUrl) : setLegalNoticeModal('terms'))}
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '10px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}
            >
              Términos
            </button>
            <button
              type="button"
              onClick={() =>
                brand.privacyPolicyUrl ? openSafeExternalUrl(brand.privacyPolicyUrl) : setLegalNoticeModal('privacy')
              }
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '10px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}
            >
              Privacidad
            </button>
            {brand.complaintsBookUrl && (
              <button
                type="button"
                onClick={() => openSafeExternalUrl(brand.complaintsBookUrl!)}
                style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '10px', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <BookMarked size={12} /> Libro de Reclamaciones
              </button>
            )}
            {(brand.supportEmail || brand.supportWhatsapp) && (
              <a
                href={
                  brand.supportWhatsapp
                    ? `https://wa.me/${brand.supportWhatsapp.replace(/[^0-9]/g, '')}`
                    : `mailto:${brand.supportEmail}`
                }
                target="_blank"
                rel="noreferrer"
                style={{ color: 'inherit', textDecoration: 'none' }}
              >
                Soporte
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Modal informativo de Términos / Privacidad cuando la institución no configuró URL externa */}
      {legalNoticeModal && (
        <div
          onClick={() => setLegalNoticeModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 500,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{
              maxWidth: '540px',
              width: '100%',
              padding: '28px',
              borderRadius: '18px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}
          >
            <h3 style={{ margin: '0 0 12px 0', fontSize: '17px', fontWeight: 800, color: 'var(--text-main)' }}>
              {legalNoticeModal === 'privacy'
                ? 'Política de Protección de Datos Personales (Ley N.° 29733)'
                : 'Términos y Condiciones de Uso del Campus'}
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.65 }}>
              {legalNoticeModal === 'privacy'
                ? `${brand.name} recopila únicamente los datos estrictamente necesarios para gestionar tu cuenta académica, progreso formativo, validaciones de inscripción y emisión de certificados. La información se almacena cifrada en tránsito (HTTPS/TLS) utilizando servicios cloud internacionales (Supabase y Vercel). Puedes ejercer tus derechos ARCO (Acceso, Rectificación, Cancelación y Oposición) desde tu perfil o mediante los canales de soporte de la institución.`
                : `El acceso a ${brand.name} es personal e intransferible. Los materiales audiovisuales, evaluaciones y documentos descargables son para uso exclusivamente educativo. La validación de constancias de pago en la plataforma habilita el acceso académico y no sustituye los comprobantes electrónicos tributarios (SUNAT), los cuales son emitidos directamente por la institución organizadora.`}
            </p>
            <button
              type="button"
              onClick={() => setLegalNoticeModal(null)}
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '11px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 700 }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
