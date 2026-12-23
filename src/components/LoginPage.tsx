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
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { isEnabledDomainEmail } from '../services/domainAuthService';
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
    text: 'Participar en el Programa de Especialización en Compliance ha sido una experiencia muy valiosa, que me está permitiendo fortalecer la visión estratégica del Modelo de Cumplimiento de mi organización. Desde mi rol en control interno, compliance, protección de datos y ciberseguridad, considero que esta especialización es relevante para entender y seguir promoviendo culturas organizacionales basadas en la integridad, la transparencia y el cumplimiento de estándares, leyes y regulaciones aplicables.',
    author: 'Diana Aponte',
    role: 'Jefe de Control Interno en Toyota del Peru S.A',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'Me alegra compartir un nuevo logro en mi camino profesional. He culminado con éxito el Programa de Especialización en Compliance, dictado el IPC – Instituto Peruano de Compliance. Este aprendizaje fortalece mi propósito de seguir contribuyendo a la construcción de entornos empresariales más íntegros, responsables y alineados con las mejores prácticas internacionales.',
    author: 'Jackeline Acuña',
    role: 'Lead de Compliance Manager en Betsson Group',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'El programa más completo que he encontrado sobre compliance en el Perú. Los módulos de ISO 37301 y normativa local son invaluables. En tres meses implementé el sistema de gestión de compliance en mi empresa y superamos la auditoría de la SMV sin observaciones.',
    author: 'Carlos Mendoza',
    role: 'Gerente Legal en empresa del sector financiero',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'Aprobé la evaluación OCPD a la primera. El programa prepara muy bien para el examen y, sobre todo, para la práctica real. Hoy soy Oficial de Datos Personales certificado en OCPD y aplico estos conocimientos diariamente en mi organización.',
    author: 'Andrea Torres',
    role: 'DPO en empresa de telecomunicaciones',
    icon: <GraduationCap size={18} />,
  },
];

const EDUCATIONAL_SLIDES: ShowcaseSlide[] = [
  {
    text: 'Organiza facultades, cohortes académicas y rutas de aprendizaje con seguimiento de avance estudiantil y emisión ordenada de certificaciones.',
    author: 'Gestión Académica Integral',
    role: 'Campus para instituciones educativas',
    icon: <GraduationCap size={18} />,
  },
  {
    text: 'Facilita la interacción entre docentes y estudiantes mediante aulas digitales, recursos descargables y calendarios de actividades académicas.',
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
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showcaseSubtitle = useMemo(() => {
    if (!brand.isConfigured) {
      return 'PLATAFORMA WHITE-LABEL DE FORMACIÓN Y COMUNIDAD';
    }
    if (brand.category === 'empresas') {
      return 'CORPORATE GOVERNANCE & RISK MANAGEMENT';
    }
    if (brand.category === 'educativas') {
      return 'ENTORNO ACADÉMICO Y GESTIÓN ESTUDIANTIL';
    }
    if (brand.category === 'personal') {
      return 'ESPACIO DE APRENDIZAJE INDEPENDIENTE';
    }
    return 'CAMPUS VIRTUAL Y FORMACIÓN PROFESIONAL';
  }, [brand.isConfigured, brand.category]);

  const slides = useMemo(() => {
    if (!brand.isConfigured) {
      return BLANK_PLATFORM_SLIDES;
    }
    if (brand.category === 'empresas') {
      return IPC_ENTERPRISE_SLIDES;
    }
    if (brand.category === 'educativas') {
      return EDUCATIONAL_SLIDES;
    }
    if (brand.category === 'personal') {
      return PERSONAL_SLIDES;
    }
    return BLANK_PLATFORM_SLIDES;
  }, [brand.isConfigured, brand.category]);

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

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (authMode === 'login') {
        const loggedUser = await login(email, password);
        if (isEnabledDomainEmail(loggedUser.email) && !brand.isConfigured) {
          navigate('/bienvenida');
        } else if (loggedUser.role === 'ADMIN' || loggedUser.role === 'EDITOR') {
          navigate('/admin');
        } else {
          navigate('/dashboard');
        }
      } else if (authMode === 'register') {
        if (regPassword !== regConfirmPassword) {
          throw new Error('Las contraseñas no coinciden.');
        }
        const createdUser = await register({
          name: regName,
          email: regEmail,
          password: regPassword,
          role: 'STUDENT',
        });
        if (isEnabledDomainEmail(createdUser.email) && !brand.isConfigured) {
          navigate('/bienvenida');
        } else {
          navigate('/dashboard');
        }
      } else {
        alert('Enlace de recuperación enviado al correo.');
        setAuthMode('login');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || err.message || 'Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '14px 20px',
    fontSize: '13px',
    textAlign: 'center',
    backgroundColor: 'transparent',
    border: '1px solid var(--primary)',
    borderRadius: '9999px',
    color: 'var(--text-main)',
    outline: 'none',
  };

  const emailPlaceholder =
    brand.isConfigured && brand.category === 'empresas'
      ? 'usuario@ipc.edu.pe'
      : 'correo@organizacion.com';

  return (
    <div className="login-layout">
      {/* PANEL IZQUIERDO (Información de Plataforma o Marca Configurada) */}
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

          {/* Carrusel de tarjeta única */}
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

            {/* Indicadores de punto */}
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

        {/* Footer info izquierda */}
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
          SYSTEMS. ALL RIGHTS RESERVED.
        </div>
      </div>

      {/* PANEL DERECHO (Formulario de Login) */}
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
                marginBottom: '32px',
                fontFamily: 'var(--font-body)',
                fontWeight: 700,
                letterSpacing: '0',
              }}
            >
              {authMode === 'login' && 'Acceso Seguro'}
              {authMode === 'register' && 'Registro'}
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
              style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
            >
              {errorMsg && <div className="login-error-alert">{errorMsg}</div>}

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
                        onClick={() => setAuthMode('recover')}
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
                      marginTop: '12px',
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
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <input
                      type="email"
                      required
                      placeholder="Correo electrónico"
                      style={{
                        width: '100%',
                        padding: '16px 24px',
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
                      padding: '16px',
                      borderRadius: '9999px',
                      marginTop: '16px',
                      fontSize: '14px',
                      fontWeight: 700,
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    {loading ? 'CARGANDO...' : 'INICIAR'}
                  </button>

                  <div style={{ textAlign: 'center', marginTop: '16px' }}>
                    <span
                      onClick={() => setAuthMode('login')}
                      style={{
                        fontSize: '13px',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Volver
                    </span>
                  </div>
                </>
              )}

              {authMode === 'register' && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <input
                      type="text"
                      required
                      placeholder="Nombres y Apellidos"
                      style={inputStyle}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                    />
                    <input
                      type="email"
                      required
                      placeholder="Correo electrónico"
                      style={inputStyle}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                    />
                    <input
                      type="text"
                      required
                      placeholder="Teléfono"
                      style={inputStyle}
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                    />

                    <div
                      className="resp-grid-2"
                      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}
                    >
                      <input
                        type="text"
                        required
                        placeholder="País"
                        style={inputStyle}
                        value={regCountry}
                        onChange={(e) => setRegCountry(e.target.value)}
                      />
                      <input
                        type="text"
                        required
                        placeholder="Documento de Identidad"
                        style={inputStyle}
                        value={regDni}
                        onChange={(e) => setRegDni(e.target.value)}
                      />
                    </div>

                    <div
                      className="resp-grid-2"
                      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}
                    >
                      <input
                        type="date"
                        required
                        style={{ ...inputStyle, color: 'var(--text-muted)' }}
                        value={regBirthdate}
                        onChange={(e) => setRegBirthdate(e.target.value)}
                      />
                      <CustomSelect
                        value={regGender}
                        onChange={setRegGender}
                        placeholder="Género"
                        style={{ width: '100%', minWidth: '100%', height: '52px' }}
                        options={[
                          { value: 'm', label: 'Masculino' },
                          { value: 'f', label: 'Femenino' },
                          { value: 'o', label: 'Otro' },
                        ]}
                      />
                    </div>

                    <div style={{ position: 'relative' }}>
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        placeholder="Contraseña"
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
                          marginTop: '-8px',
                          marginBottom: '8px',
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
                        placeholder="Repetir Contraseña"
                        style={inputStyle}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary"
                    style={{
                      width: '100%',
                      justifyContent: 'center',
                      padding: '16px',
                      borderRadius: '9999px',
                      marginTop: '24px',
                      fontSize: '14px',
                      fontWeight: 700,
                      opacity: loading ? 0.7 : 1,
                    }}
                  >
                    {loading ? 'CARGANDO...' : 'REGISTRARSE'}
                  </button>
                </>
              )}
            </form>
          </div>

          {authMode !== 'recover' && (
            <div style={{ marginTop: '28px', textAlign: 'center' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                {authMode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes una cuenta? '}
                <span
                  onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                  style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}
                >
                  {authMode === 'login' ? 'Regístrate aquí' : 'Inicia Sesión aquí'}
                </span>
              </span>
            </div>
          )}

          <div
            style={{
              marginTop: '48px',
              display: 'flex',
              gap: '20px',
              fontSize: '10px',
              color: 'var(--text-dim)',
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              fontWeight: 700,
            }}
          >
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>
              Términos
            </a>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>
              Privacidad
            </a>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>
              Soporte
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
