import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { StudentSidebar } from './StudentSidebar';
import { StudentHeader } from './StudentHeader';
import { StudentFooter } from './StudentFooter';
import { BrandName } from './BrandName';
import {
  Tag,
  Copy,
  Check,
  Calendar,
  Video,
  Radio,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  BookOpen,
  PlayCircle,
  Lock,
  Keyboard,
  ArrowLeft,
} from 'lucide-react';
import { getMergedCourses, resolveCoursePath, type Course } from '../types/courses';
import { communityService } from '../services/communityService';
import { moduleConfigService } from '../services/moduleConfigService';
import { progressService } from '../services/api';
import { openSafeExternalUrl } from '../utils/security';

const IPC_UPCOMING_TRAININGS = [
  {
    id: 'plaft',
    title: 'Prevención de Lavado de Activos (PLAFT)',
    description: 'Normativa SBS, matriz de riesgos y debida diligencia reforzada.',
  },
  {
    id: 'etica',
    title: 'Ética Pública y Anticorrupción',
    description: 'Estándares ISO 37001, canales de denuncia y debida diligencia de terceros.',
  },
  {
    id: 'riesgos',
    title: 'Gestión de Riesgos Corporativos',
    description: 'Identificación, evaluación y control bajo ISO 31000 y COSO ERM.',
  },
  {
    id: 'rse',
    title: 'Responsabilidad Social Empresarial',
    description: 'Criterios ESG, sostenibilidad corporativa y reportes de impacto.',
  },
];

const GENERIC_UPCOMING_TRAININGS = [
  {
    id: 'mod-1',
    title: 'Gestión Estratégica y Liderazgo',
    description: 'Herramientas prácticas para la toma de decisiones y coordinación de equipos.',
  },
  {
    id: 'mod-2',
    title: 'Transformación Digital Aplicada',
    description: 'Automatización de flujos de trabajo, productividad y colaboración en línea.',
  },
  {
    id: 'mod-3',
    title: 'Comunicación Efectiva y Presentaciones',
    description: 'Estructuración de informes ejecutivos, argumentación y exposición clara.',
  },
  {
    id: 'mod-4',
    title: 'Innovación y Mejora Continua',
    description: 'Metodologías ágiles, indicadores de desempeño y evaluación de resultados.',
  },
];

function countCourseLessons(course: Course | null): number {
  if (!course) return 1;
  if (course.modulesJson) {
    try {
      const parsed = JSON.parse(course.modulesJson);
      if (Array.isArray(parsed)) {
        const total = parsed.reduce((acc: number, m: any) => {
          const subs = Array.isArray(m?.subModules) ? m.subModules.length : Array.isArray(m?.lessons) ? m.lessons.length : 0;
          return acc + (subs || 1);
        }, 0);
        if (total > 0) return total;
      }
    } catch {
      // fallback below
    }
  }
  return Math.max(1, (Number(course.modules) || 3) * 3);
}

function formatEventDateShort(raw?: string): string {
  if (!raw) return 'Próximamente';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const vista = searchParams.get('vista');
  const { user } = useAuth();
  const { brand } = useBrand();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [heroProgressPct, setHeroProgressPct] = useState<number>(0);

  useEffect(() => {
    const handleStorage = () => setCatalogVersion((v) => v + 1);
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const { regularCourses, activeBenefits, liveEvents, myRegisteredIds, activeModules } = useMemo(() => {
    void catalogVersion;
    const allPublished = getMergedCourses().filter((c) => c.status === 'Publicado');
    const courses = allPublished.filter((c) => c.itemType !== 'event');
    const events = allPublished
      .filter((c) => c.itemType === 'event')
      .sort((a, b) => {
        const da = a.eventDate ? new Date(a.eventDate).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.eventDate ? new Date(b.eventDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    const benefits = communityService.getBenefits().filter((b) => b.status === 'Activo');
    const regs = communityService.getUserRegistrations(user?.id);
    const modules = moduleConfigService.getModules();

    return {
      regularCourses: courses,
      activeBenefits: benefits,
      liveEvents: events,
      myRegisteredIds: new Set(regs.map((r) => Number(r.eventId))),
      activeModules: modules,
    };
  }, [catalogVersion, user?.id]);

  const featuredCourse = useMemo(() => {
    return regularCourses.find((c) => c.id === 2) || regularCourses[0] || null;
  }, [regularCourses]);

  useEffect(() => {
    let active = true;
    if (!featuredCourse) {
      setHeroProgressPct(0);
      return;
    }
    const courseKey = featuredCourse.id === 2 ? 'compliance' : featuredCourse.id === 1 ? 'odpc' : String(featuredCourse.id);
    void progressService.getProgress(courseKey).then((res) => {
      if (!active) return;
      const total = countCourseLessons(featuredCourse);
      const pct = Math.min(100, Math.round((res.completedLessons.length / total) * 100));
      setHeroProgressPct(pct);
    });
    return () => {
      active = false;
    };
  }, [featuredCourse, catalogVersion, user?.id]);

  const isIpcBrand = brand.name.toLowerCase().includes('compliance');
  const upcomingList = isIpcBrand ? IPC_UPCOMING_TRAININGS : GENERIC_UPCOMING_TRAININGS;

  const handleCopyCoupon = (id: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleToggleRegister = (ev: Course) => {
    if (!user) return;
    const res = communityService.toggleEventRegistration(ev.id, {
      id: user.id,
      name: user.name,
      email: user.email,
    });
    setCatalogVersion((v) => v + 1);
    setToastMsg(
      res.registered
        ? `¡Te inscribiste en "${ev.title}"!`
        : `Cancelaste tu inscripción en "${ev.title}".`
    );
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const renderCourseCard = (course: Course) => {
    const isUpcoming = Boolean(course.isComingSoon) || course.modules === 0;
    const targetPath = resolveCoursePath(course);
    return (
      <div
        key={course.id}
        className="glass-panel"
        style={{
          borderRadius: '18px',
          overflow: 'hidden',
          border: '1px solid var(--border-color)',
          backgroundColor: 'var(--bg-card)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            height: '150px',
            backgroundImage: `url("${course.thumbnail || 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=60'}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            position: 'relative',
          }}
        >
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,25,0.9) 0%, rgba(15,18,25,0.18) 100%)' }} />
          <div
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              padding: '4px 9px',
              borderRadius: '6px',
              backgroundColor: 'rgba(15, 23, 42, 0.82)',
              border: '1px solid var(--primary-border)',
              color: 'var(--primary-text)',
              fontSize: '10px',
              fontWeight: 800,
              letterSpacing: '0.06em',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <BookOpen size={11} /> CURSO
          </div>
        </div>

        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          <h4 style={{ margin: '0 0 8px 0', fontSize: '15.5px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35 }}>
            {course.title}
          </h4>
          <p
            style={{
              margin: '0 0 16px 0',
              fontSize: '12.5px',
              color: 'var(--text-muted)',
              lineHeight: 1.5,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {course.description}
          </p>

          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-dim)', fontWeight: 600 }}>
              <span>{isUpcoming ? 'Próximamente' : `${course.modules} Módulos disponibles`}</span>
              {isUpcoming && <Lock size={13} />}
            </div>
            <button
              type="button"
              disabled={isUpcoming}
              onClick={() => navigate(targetPath)}
              style={{
                width: '100%',
                padding: '11px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                border: isUpcoming ? '1px solid var(--overlay-medium)' : 'none',
                backgroundColor: isUpcoming ? 'transparent' : 'var(--primary)',
                color: isUpcoming ? 'var(--text-dim)' : 'var(--primary-foreground, #ffffff)',
                cursor: isUpcoming ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              {isUpcoming ? (
                <>PRÓXIMAMENTE</>
              ) : (
                <>
                  <PlayCircle size={14} /> CONTINUAR CURSO
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const showRightClubColumn = activeModules.benefits || activeModules.events;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}>
      <StudentSidebar sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)} />

      <main className="app-main" style={{ marginLeft: '280px', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <StudentHeader onMenuClick={() => setSidebarOpen(true)} />

        {toastMsg && (
          <div
            style={{
              position: 'fixed',
              bottom: '24px',
              right: '24px',
              zIndex: 300,
              padding: '12px 18px',
              borderRadius: '12px',
              backgroundColor: 'rgba(17, 24, 39, 0.96)',
              border: '1px solid rgba(74, 222, 128, 0.55)',
              color: '#4ade80',
              fontSize: '13px',
              fontWeight: 700,
              boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <CheckCircle2 size={16} /> {toastMsg}
          </div>
        )}

        <div className="resp-pad" style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '48px 24px 64px 24px' }}>
          {vista === 'cursos' ? (
            <>
              <div style={{ marginBottom: '36px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: 0, marginBottom: '10px' }}
                  >
                    <ArrowLeft size={14} /> Volver al Inicio
                  </button>
                  <p style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.15em', margin: '0 0 6px 0', fontWeight: 700 }}>
                    PLATAFORMA E-LEARNING PROPIA • <BrandName />
                  </p>
                  <h2 style={{ fontSize: '30px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
                    Catálogo de <span style={{ color: 'var(--primary)' }}>Cursos Asíncronos</span>
                  </h2>
                </div>
              </div>

              <div style={{ marginBottom: '48px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: '22px' }}>
                  {regularCourses.map(renderCourseCard)}
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, margin: '0 0 18px 0', textTransform: 'uppercase', fontFamily: 'var(--font-title)', color: 'var(--text-main)' }}>
                  Próximas Capacitaciones
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))', gap: '18px' }}>
                  {upcomingList.map((item) => (
                    <div key={item.id} className="glass-panel" style={{ padding: '22px', borderRadius: '16px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '10px', fontWeight: 800, color: 'var(--text-dim)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>PRÓXIMAMENTE</span>
                        <Lock size={14} color="var(--text-dim)" />
                      </div>
                      <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35 }}>{item.title}</h4>
                      <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="admin-header-wrap" style={{ marginBottom: '36px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                  <p style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: '8px', fontWeight: 700 }}>
                    CAMPUS E-LEARNING &amp; COMUNIDAD • <BrandName />
                  </p>
                  <h2 style={{ fontSize: '32px', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
                    Bienvenido, <span style={{ color: 'var(--primary)' }}>{user?.name || 'Estudiante'}</span>
                  </h2>
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 14px', borderRadius: '999px', backgroundColor: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(74, 222, 128, 0.45)', color: '#4ade80', fontSize: '12px', fontWeight: 700 }}>
                  <ShieldCheck size={15} /> Cuenta Activa
                </div>
              </div>

              {/* Hero Split: Native E-Learning Active Course + Quick Club Cards */}
              <div
                className={showRightClubColumn ? 'admin-dashboard-grid' : undefined}
                style={{ marginBottom: '48px' }}
              >
                <div
                  className="glass-panel"
                  style={{
                    padding: '32px',
                    borderRadius: '20px',
                    background: 'linear-gradient(135deg, rgba(var(--primary-rgb), 0.22) 0%, var(--bg-card) 60%, var(--bg-card-alt) 100%)',
                    border: '1px solid var(--primary-border)',
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', border: '1px solid var(--primary-border)', padding: '5px 11px', borderRadius: '6px', fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '16px' }}>
                      <BookOpen size={12} /> CONTINÚA TU FORMACIÓN
                    </div>
                    <h3 style={{ fontSize: '24px', fontWeight: 800, margin: '0 0 10px 0', color: 'var(--text-main)', fontFamily: 'var(--font-title)' }}>
                      {featuredCourse ? featuredCourse.title : 'Catálogo Académico'}
                    </h3>
                    <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: '1.6', maxWidth: '520px', margin: '0 0 20px 0' }}>
                      Accede directamente a tus clases en video, módulos interactivos y evaluaciones dentro de tu campus académico integrado.
                    </p>

                    {/* Real Progress bar */}
                    <div style={{ marginBottom: '24px', maxWidth: '440px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, marginBottom: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Progreso del programa</span>
                        <span style={{ color: 'var(--primary-text)' }}>{heroProgressPct}% completado</span>
                      </div>
                      <div style={{ height: '7px', borderRadius: '999px', backgroundColor: 'var(--overlay-medium)', overflow: 'hidden' }}>
                        <div style={{ width: `${heroProgressPct}%`, height: '100%', borderRadius: '999px', background: 'linear-gradient(90deg, var(--primary) 0%, var(--accent) 100%)', transition: 'width 0.3s ease' }} />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    {featuredCourse && (
                      <button
                        type="button"
                        onClick={() => navigate(resolveCoursePath(featuredCourse))}
                        className="btn-primary"
                        style={{ padding: '12px 22px', fontSize: '13px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px', borderRadius: '10px', border: 'none', cursor: 'pointer' }}
                      >
                        <PlayCircle size={16} /> Continuar Curso
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard?vista=cursos')}
                      style={{ padding: '12px 20px', fontSize: '13px', fontWeight: 700, borderRadius: '10px', backgroundColor: 'transparent', border: '1px solid var(--overlay-medium)', color: 'var(--text-main)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                    >
                      <BookOpen size={14} color="var(--primary-text)" /> Ver Catálogo ({regularCourses.length})
                    </button>
                  </div>
                </div>

                {showRightClubColumn && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {activeModules.benefits && (
                      <div
                        className="glass-panel"
                        onClick={() => navigate('/beneficios')}
                        style={{ padding: '22px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', cursor: 'pointer', border: '1px solid var(--primary-border)', backgroundColor: 'var(--bg-card)' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'var(--primary-tint)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-text)' }}>
                            <Tag size={20} />
                          </div>
                          <div>
                            <div style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>BENEFICIOS Y CUPONES</div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-main)', marginTop: '2px' }}>{activeBenefits.length} disponibles</div>
                          </div>
                        </div>
                        <ArrowRight size={18} color="var(--primary-text)" />
                      </div>
                    )}

                    {activeModules.events && (
                      <div
                        className="glass-panel"
                        onClick={() => navigate('/eventos')}
                        style={{ padding: '22px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', cursor: 'pointer', border: '1px solid rgba(74, 222, 128, 0.25)', backgroundColor: 'var(--bg-card)' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(74, 222, 128, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4ade80' }}>
                            <Calendar size={20} />
                          </div>
                          <div>
                            <div style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                              {brand.category === 'educativas' ? 'EVALUACIONES PROGRAMADAS' : 'CALENDARIO DE EVENTOS'}
                            </div>
                            <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-main)', marginTop: '2px' }}>
                              {liveEvents.length} próximos • <span style={{ color: '#4ade80', fontSize: '14px' }}>{myRegisteredIds.size} inscrito</span>
                            </div>
                          </div>
                        </div>
                        <ArrowRight size={18} color="#4ade80" />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Catálogo de Cursos Propio (E-Learning) */}
              <div style={{ marginBottom: '52px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0, textTransform: 'uppercase', fontFamily: 'var(--font-title)', color: 'var(--text-main)' }}>
                      Mis Cursos en la Plataforma
                    </h3>
                    <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      Estudia a tu ritmo con lecciones en video, materiales descargables y certificación integrada.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard?vista=cursos')}
                    style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--primary-border)', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    Ver todos los cursos <ArrowRight size={14} />
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: '22px' }}>
                  {regularCourses.slice(0, 3).map(renderCourseCard)}
                </div>
              </div>

              {/* Beneficios y Cupones Destacados */}
              {activeModules.benefits && (
                <div style={{ marginBottom: '52px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0, textTransform: 'uppercase', fontFamily: 'var(--font-title)', color: 'var(--text-main)' }}>
                        Cupones y Beneficios Destacados
                      </h3>
                      <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        Copia tu código y aplícalo al instante en nuestros convenios activos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/beneficios')}
                      style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid var(--primary-border)', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      Ver todos los beneficios <ArrowRight size={14} />
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: '20px' }}>
                    {activeBenefits.slice(0, 3).map((benefit) => {
                      const isCopied = copiedId === benefit.id;
                      return (
                        <div key={benefit.id} className="glass-panel" style={{ padding: '22px', borderRadius: '16px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)', display: 'flex', flexDirection: 'column' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{benefit.partner}</span>
                            <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', backgroundColor: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', border: '1px solid rgba(74, 222, 128, 0.45)' }}>
                              {benefit.discountLabel}
                            </span>
                          </div>
                          <h4 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35 }}>{benefit.title}</h4>
                          <p style={{ margin: '0 0 16px 0', fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.5 }}>{benefit.description}</p>

                          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '10px 12px', borderRadius: '10px', border: '1px dashed var(--primary-border)', backgroundColor: 'var(--primary-tint)' }}>
                            <span style={{ fontFamily: 'monospace', fontSize: '14px', fontWeight: 800, color: 'var(--primary-text)', letterSpacing: '0.06em' }}>{benefit.couponCode}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyCoupon(benefit.id, benefit.couponCode)}
                              style={{ padding: '6px 11px', borderRadius: '7px', border: 'none', backgroundColor: isCopied ? 'rgba(34, 197, 94, 0.22)' : 'var(--primary-tint)', color: isCopied ? '#4ade80' : 'var(--primary-text)', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                            >
                              {isCopied ? <Check size={12} /> : <Copy size={12} />}
                              {isCopied ? '¡Copiado!' : 'Copiar'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Próximos Eventos con Inscripción Directa */}
              {activeModules.events && (
                <div style={{ marginBottom: '52px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <h3 style={{ fontSize: '20px', fontWeight: 800, margin: 0, textTransform: 'uppercase', fontFamily: 'var(--font-title)', color: 'var(--text-main)' }}>
                        {brand.category === 'educativas' ? 'Próximas Evaluaciones en Calendario' : 'Próximos Eventos en Calendario'}
                      </h3>
                      <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                        Reserva tu lugar en un clic o abre el calendario mensual completo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/eventos')}
                      style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid rgba(74, 222, 128, 0.45)', backgroundColor: 'rgba(34, 197, 94, 0.12)', color: '#4ade80', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      Abrir Calendario Completo <ArrowRight size={14} />
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: '22px' }}>
                    {liveEvents.slice(0, 3).map((ev) => {
                      const isReg = myRegisteredIds.has(ev.id);
                      return (
                        <div key={ev.id} className="glass-panel" style={{ borderRadius: '18px', overflow: 'hidden', border: isReg ? '1px solid rgba(74, 222, 128, 0.5)' : '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)', display: 'flex', flexDirection: 'column' }}>
                          <div
                            onClick={() => navigate(resolveCoursePath(ev))}
                            style={{ height: '140px', backgroundImage: `url("${ev.thumbnail || 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=600&q=60'}")`, backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative', cursor: 'pointer' }}
                          >
                            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,25,0.92) 0%, rgba(15,18,25,0.2) 100%)' }} />
                            <div style={{ position: 'absolute', top: '12px', right: '12px', padding: '4px 9px', borderRadius: '6px', backgroundColor: 'rgba(34, 197, 94, 0.2)', border: '1px solid rgba(74, 222, 128, 0.55)', color: '#4ade80', fontSize: '10px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <Video size={11} /> EN VIVO
                            </div>
                            {isReg && (
                              <div style={{ position: 'absolute', top: '12px', left: '12px', padding: '4px 9px', borderRadius: '6px', backgroundColor: '#22c55e', color: '#052e16', fontSize: '10px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Check size={11} /> INSCRITO
                              </div>
                            )}
                          </div>

                          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                            <h4
                              onClick={() => navigate(resolveCoursePath(ev))}
                              style={{ margin: '0 0 6px 0', fontSize: '15.5px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35, cursor: 'pointer' }}
                            >
                              {ev.title}
                            </h4>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', margin: '10px 0 16px 0', fontSize: '12px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', fontWeight: 600 }}>
                                <Calendar size={13} color="#4ade80" /> {formatEventDateShort(ev.eventDate)}
                              </span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '11px' }}>
                                <Radio size={13} color="var(--accent)" /> {ev.location || 'En Vivo vía Zoom'}
                              </span>
                            </div>

                            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <button
                                type="button"
                                onClick={() => navigate(resolveCoursePath(ev))}
                                className="btn-primary"
                                style={{ width: '100%', padding: '10px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                              >
                                Ver Detalle <ArrowRight size={14} />
                              </button>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={() => handleToggleRegister(ev)}
                                  style={{
                                    flex: 1,
                                    padding: '10px',
                                    borderRadius: '10px',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    border: '1px solid rgba(74, 222, 128, 0.5)',
                                    backgroundColor: isReg ? 'rgba(34, 197, 94, 0.16)' : 'rgba(34, 197, 94, 0.08)',
                                    color: '#4ade80',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px',
                                  }}
                                >
                                  <CheckCircle2 size={14} /> {isReg ? 'Inscrito' : 'Inscribirme'}
                                </button>
                                {isReg && (
                                  <button
                                    type="button"
                                    onClick={() => openSafeExternalUrl(ev.eventLink)}
                                    style={{ padding: '10px 13px', borderRadius: '10px', border: '1px solid var(--primary-border)', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                  >
                                    <ExternalLink size={13} /> Sala
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Práctica de Mecanografía (Extra Value-Add Tool) */}
              {activeModules.typing && (
                <div
                  className="glass-panel"
                  style={{
                    padding: '26px 30px',
                    borderRadius: '18px',
                    border: '1px solid var(--primary-border)',
                    background: 'linear-gradient(135deg, rgba(var(--primary-rgb), 0.14) 0%, var(--bg-card) 70%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '20px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '18px', maxWidth: '660px' }}>
                    <div style={{ width: '52px', height: '52px', borderRadius: '14px', backgroundColor: 'var(--primary-tint)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-text)', flexShrink: 0 }}>
                      <Keyboard size={24} />
                    </div>
                    <div>
                      <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--primary-text)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>
                        HERRAMIENTA COMPLEMENTARIA
                      </div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '17px', fontWeight: 800, color: 'var(--text-main)' }}>
                        Práctica de Mecanografía Profesional
                      </h4>
                      <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                        Entrena tu velocidad y precisión al redactar documentos e informes profesionales con métricas en tiempo real.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/mecanografia')}
                    className="btn-primary"
                    style={{ padding: '12px 22px', fontSize: '12.5px', fontWeight: 700, borderRadius: '10px', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    Iniciar Práctica <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <StudentFooter />
      </main>
    </div>
  );
};
