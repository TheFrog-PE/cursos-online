import React from 'react';
import { 
  Home, 
  BookOpen,
  Tag,
  User, 
  LogOut,
  ArrowUpRight,
  HelpCircle,
  X,
  Keyboard,
  CreditCard,
  Award,
  Calendar,
  PanelLeftClose,
  PanelLeftOpen,
  School,
  ClipboardCheck,
  ChevronDown
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { CustomSelect } from './CustomSelect';
import { getMergedCourses, resolveCoursePath } from '../types/courses';
import { communityService } from '../services/communityService';
import { moduleConfigService } from '../services/moduleConfigService';
import { SidebarCatalogMenu } from './SidebarCatalogMenu';
import { BrandLogo } from './BrandLogo';
import { BrandName } from './BrandName';
import { useSidebarCollapsed } from '../hooks/useSidebarCollapsed';

interface StudentSidebarProps {
  sidebarOpen?: boolean;
  onCloseSidebar?: () => void;
}

export const StudentSidebar: React.FC<StudentSidebarProps> = ({ 
  sidebarOpen = false,
  onCloseSidebar
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();
  const { brand } = useBrand();
  const isEducational = brand.category === 'educativas';
  const { collapsed: sidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } = useSidebarCollapsed();

  const [catalogVersion, setCatalogVersion] = React.useState(0);
  const [mobileExpanded, setMobileExpanded] = React.useState<'courses' | 'events' | null>(null);

  React.useEffect(() => {
    const handleStorage = () => setCatalogVersion(v => v + 1);
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [location]);

  const { publishedCourses, publishedEvents, coursesCount, activeBenefitsCount, eventsCount, activeModules } = React.useMemo(() => {
    void catalogVersion;
    const merged = getMergedCourses();
    const published = merged.filter(c => c.status === 'Publicado');
    const courses = published.filter(c => c.itemType !== 'event');
    const events = published.filter(c => c.itemType === 'event');
    const activeBenefits = communityService.getBenefits().filter(b => b.status === 'Activo');
    return {
      publishedCourses: courses,
      publishedEvents: events,
      coursesCount: courses.length,
      activeBenefitsCount: activeBenefits.length,
      eventsCount: events.length,
      activeModules: moduleConfigService.getModules(),
    };
  }, [catalogVersion]);

  const go = (path: string) => {
    navigate(path);
    onCloseSidebar?.();
  };

  const currentVista = new URLSearchParams(location.search).get('vista');

  const isPathActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' && !currentVista;
    }
    if (path === '/dashboard?vista=cursos') {
      return (location.pathname === '/dashboard' && currentVista === 'cursos') || location.pathname.startsWith('/cursos/');
    }
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const getNavStyle = (path: string) => {
    const isActive = isPathActive(path);
    return {
      display: 'flex', 
      alignItems: 'center', 
      gap: '12px', 
      padding: '11px 15px', 
      borderRadius: '8px', 
      backgroundColor: isActive ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', 
      color: isActive ? 'var(--text-main)' : 'var(--text-muted)', 
      textDecoration: 'none', 
      fontSize: '13px', 
      fontWeight: isActive ? 700 : 500, 
      transition: 'all 0.25s ease',
      cursor: 'pointer',
      border: isActive ? '1px solid var(--primary)' : '1px solid transparent',
      boxShadow: isActive ? '0 0 15px rgba(var(--primary-rgb), 0.25)' : 'none'
    };
  };


  return (
    <>
      {/* Sliding Mobile Drawer Menu for Student */}
      {sidebarOpen && (
        <div className="mobile-drawer-overlay" onClick={onCloseSidebar} style={{ zIndex: 150 }}>
          <div className="mobile-drawer-panel" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '14px', marginBottom: '12px', borderBottom: '1px solid var(--overlay-light)', gap: '10px', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <BrandLogo size={30} />
                <h2 style={{ fontSize: '14px', color: '#ffffff', margin: 0, fontFamily: 'var(--font-title)', fontWeight: 800, textTransform: 'uppercase', lineHeight: 1.15 }}>
                  <BrandName />
                </h2>
              </div>
              <button onClick={onCloseSidebar} aria-label="Cerrar menú" style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4 }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, overflowY: 'auto', minHeight: 0, paddingRight: '2px' }}>
              <button onClick={() => { go('/dashboard'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/dashboard') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/dashboard') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                <Home size={16} /> Inicio
              </button>
              {isEducational && (
                <button onClick={() => { go('/mi-salon'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/mi-salon') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/mi-salon') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                  <School size={16} /> Mi Salón y Agenda
                </button>
              )}

              {/* Cursos / Materias desplegable */}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: '8px', backgroundColor: isPathActive('/dashboard?vista=cursos') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent' }}>
                  <button onClick={() => { go('/dashboard?vista=cursos'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', flex: 1, background: 'none', border: 'none', color: isPathActive('/dashboard?vista=cursos') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                    <BookOpen size={16} /> {isEducational ? 'Materias' : 'Cursos'}
                  </button>
                  <button
                    type="button"
                    aria-label="Desplegar cursos"
                    onClick={() => setMobileExpanded(prev => (prev === 'courses' ? null : 'courses'))}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 10px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    {coursesCount > 0 && <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', fontWeight: 700 }}>{coursesCount}</span>}
                    <ChevronDown size={14} style={{ transition: 'transform 0.2s', transform: mobileExpanded === 'courses' ? 'rotate(180deg)' : 'rotate(0deg)' }} />
                  </button>
                </div>
                {mobileExpanded === 'courses' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '4px 0 6px 26px' }}>
                    {publishedCourses.length === 0 ? (
                      <span style={{ fontSize: '11px', color: 'var(--text-dim)', padding: '4px 8px' }}>Sin elementos publicados</span>
                    ) : (
                      publishedCourses.map(c => {
                        const target = resolveCoursePath(c);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => go(target)}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', borderRadius: '6px', border: 'none', background: location.pathname === target ? 'var(--primary-tint)' : 'transparent', color: location.pathname === target ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '12px', fontWeight: 500, cursor: 'pointer', textAlign: 'left' }}
                          >
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'var(--primary-text)', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Calendario Eventos / Evaluaciones desplegable */}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: '8px', backgroundColor: isPathActive('/eventos') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent' }}>
                  <button onClick={() => { go('/eventos'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', flex: 1, background: 'none', border: 'none', color: isPathActive('/eventos') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                    {isEducational ? <ClipboardCheck size={16} /> : <Calendar size={16} />} {isEducational ? 'Evaluaciones' : 'Calendario Eventos'}
                  </button>
                  <button
                    type="button"
                    aria-label="Desplegar eventos"
                    onClick={() => setMobileExpanded(prev => (prev === 'events' ? null : 'events'))}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 10px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    {eventsCount > 0 && <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '999px', backgroundColor: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', fontWeight: 700 }}>{eventsCount}</span>}
                    <ChevronDown size={14} style={{ transition: 'transform 0.2s', transform: mobileExpanded === 'events' ? 'rotate(180deg)' : 'rotate(0deg)' }} />
                  </button>
                </div>
                {mobileExpanded === 'events' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '4px 0 6px 26px' }}>
                    {publishedEvents.length === 0 ? (
                      <span style={{ fontSize: '11px', color: 'var(--text-dim)', padding: '4px 8px' }}>Sin eventos programados</span>
                    ) : (
                      publishedEvents.map(ev => {
                        const target = resolveCoursePath(ev);
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => go(target)}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', borderRadius: '6px', border: 'none', background: location.pathname === target ? 'rgba(34, 197, 94, 0.15)' : 'transparent', color: location.pathname === target ? '#4ade80' : 'var(--text-muted)', fontSize: '12px', fontWeight: 500, cursor: 'pointer', textAlign: 'left' }}
                          >
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#4ade80', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.title}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {activeModules.benefits && (
                <button onClick={() => { go('/beneficios'); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/beneficios') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/beneficios') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '12px' }}><Tag size={16} /> Beneficios y Cupones</span>
                  {activeBenefitsCount > 0 && <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', fontWeight: 700 }}>{activeBenefitsCount}</span>}
                </button>
              )}
              <button onClick={() => { go('/perfil'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/perfil') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/perfil') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                <User size={16} /> Mi Perfil
              </button>
              <button onClick={() => { go('/soporte'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/soporte') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/soporte') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                <HelpCircle size={16} /> Soporte Técnico
              </button>
              {activeModules.payments && (
                <button onClick={() => { go('/pagos'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/pagos') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/pagos') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                  <CreditCard size={16} /> Mis Pagos
                </button>
              )}
              <button onClick={() => { go('/certificados'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/certificados') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/certificados') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s' }}>
                <Award size={16} /> Mis Certificados
              </button>
              {activeModules.typing && (
                <button onClick={() => { go('/mecanografia'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: isPathActive('/mecanografia') ? 'rgba(var(--primary-rgb), 0.15)' : 'transparent', color: isPathActive('/mecanografia') ? 'var(--primary-text)' : 'var(--text-muted)', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', transition: 'all 0.2s', marginTop: '4px' }}>
                  <Keyboard size={16} /> Mecanografía
                </button>
              )}
            </div>

            <div style={{ paddingTop: '12px', marginTop: '10px', borderTop: '1px solid var(--overlay-light)', display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}>
              <ThemeToggle />
              <CustomSelect
                value={localStorage.getItem('ipc_lang') || 'es'}
                onChange={(val) => {
                  localStorage.setItem('ipc_lang', val);
                  window.dispatchEvent(new Event('storage'));
                  window.location.reload();
                }}
                style={{ width: '100%', minWidth: '100%' }}
                options={[
                  { value: "es", label: "Español" },
                  { value: "en", label: "English" }
                ]}
              />
              <button onClick={async () => { await logout(); navigate('/login'); }} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', color: '#ef4444', background: 'none', border: 'none', fontSize: '13px', fontWeight: 600, cursor: 'pointer', width: '100%', borderRadius: '8px', textAlign: 'left' }}>
                <LogOut size={16} /> Cerrar Sesión
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Backdrop for mobile */}
      <div 
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={onCloseSidebar}
      />

      <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}>
        {/* Logo */}
        <div
          style={{
            padding: sidebarCollapsed ? '20px 12px' : '24px 20px',
            display: 'flex',
            flexDirection: sidebarCollapsed ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: sidebarCollapsed ? 'center' : 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, cursor: 'pointer' }} onClick={() => go('/dashboard')}>
            <BrandLogo size={34} />
            {!sidebarCollapsed && (
              <div style={{ minWidth: 0 }}>
                <h1 style={{
                  fontSize: '17px',
                  lineHeight: '1.1',
                  color: '#ffffff',
                  fontFamily: 'var(--font-title)',
                  fontWeight: 800,
                  margin: 0,
                  letterSpacing: '-0.02em',
                  textTransform: 'uppercase',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  <BrandName />
                </h1>
                <p style={{
                  fontSize: '8px',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  marginTop: '3px',
                  marginBottom: 0,
                }}>
                  CAMPUS E-LEARNING
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Expandir menú' : 'Minimizar menú'}
            aria-label={sidebarCollapsed ? 'Expandir menú' : 'Minimizar menú'}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
          {/* Close button — only visible on mobile */}
          {onCloseSidebar && (
            <button 
              className="hamburger-btn"
              onClick={onCloseSidebar}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav
          style={{
            padding: sidebarCollapsed ? '0 12px' : '0 16px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: sidebarCollapsed ? 'center' : 'stretch',
            gap: '8px',
            flexGrow: 1,
          }}
        >
          <div className="sidebar-item-wrap">
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); go('/dashboard'); }}
              aria-label="Inicio"
              style={{
                ...getNavStyle('/dashboard'),
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                padding: sidebarCollapsed ? '11px' : '11px 15px',
                width: sidebarCollapsed ? '44px' : 'auto',
                height: sidebarCollapsed ? '44px' : 'auto',
              }}
              className={`hover-nav ${isPathActive('/dashboard') ? 'active' : ''}`}
            >
              <Home size={16} /> {!sidebarCollapsed && <span>Inicio</span>}
            </a>
            {sidebarCollapsed && <div className="sidebar-hover-bubble">Inicio</div>}
          </div>

          {isEducational && (
            <div className="sidebar-item-wrap">
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); go('/mi-salon'); }}
                aria-label="Mi Salón y Agenda"
                style={{
                  ...getNavStyle('/mi-salon'),
                  justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                  padding: sidebarCollapsed ? '11px' : '11px 15px',
                  width: sidebarCollapsed ? '44px' : 'auto',
                  height: sidebarCollapsed ? '44px' : 'auto',
                }}
                className={`hover-nav ${isPathActive('/mi-salon') ? 'active' : ''}`}
              >
                <School size={16} /> {!sidebarCollapsed && <span>Mi Salón y Agenda</span>}
              </a>
              {sidebarCollapsed && <div className="sidebar-hover-bubble">Mi Salón y Agenda</div>}
            </div>
          )}

          <SidebarCatalogMenu
            collapsed={sidebarCollapsed}
            groups={[
              {
                key: 'courses',
                label: isEducational ? 'Materias' : 'Cursos',
                icon: <BookOpen size={16} />,
                isActive: isPathActive('/dashboard?vista=cursos'),
                onSelectGeneral: () => go('/dashboard?vista=cursos'),
                navStyle: getNavStyle('/dashboard?vista=cursos'),
                accentColor: 'var(--primary-text)',
                badgeBg: 'var(--primary-tint)',
                badgeBorder: 'var(--primary-border)',
                emptyLabel: isEducational ? 'Sin materias publicadas' : 'Sin cursos publicados',
                items: publishedCourses.map(item => {
                  const targetRoute = resolveCoursePath(item);
                  return {
                    id: item.id,
                    title: item.title,
                    isActive: location.pathname === targetRoute,
                    onSelect: () => go(targetRoute),
                  };
                }),
              },
              {
                key: 'events',
                label: isEducational ? 'Evaluaciones' : 'Calendario Eventos',
                icon: isEducational ? <ClipboardCheck size={16} /> : <Calendar size={16} />,
                isActive: isPathActive('/eventos'),
                onSelectGeneral: () => go('/eventos'),
                navStyle: getNavStyle('/eventos'),
                accentColor: '#4ade80',
                badgeBg: 'rgba(34, 197, 94, 0.15)',
                badgeBorder: 'rgba(74, 222, 128, 0.35)',
                emptyLabel: isEducational ? 'Sin evaluaciones programadas' : 'Sin eventos programados',
                items: publishedEvents.map(item => {
                  const targetRoute = resolveCoursePath(item);
                  return {
                    id: item.id,
                    title: item.title,
                    isActive: location.pathname === targetRoute,
                    onSelect: () => go(targetRoute),
                  };
                }),
              },
            ]}
          />

          {activeModules.benefits && (
            <div className="sidebar-item-wrap">
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); go('/beneficios'); }}
                aria-label="Beneficios y Cupones"
                style={{
                  ...getNavStyle('/beneficios'),
                  justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                  padding: sidebarCollapsed ? '11px' : '11px 15px',
                  width: sidebarCollapsed ? '44px' : 'auto',
                  height: sidebarCollapsed ? '44px' : 'auto',
                }}
                className={`hover-nav ${isPathActive('/beneficios') ? 'active' : ''}`}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <Tag size={16} /> {!sidebarCollapsed && <span>Beneficios y Cupones</span>}
                </span>
                {!sidebarCollapsed && activeBenefitsCount > 0 && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', border: '1px solid var(--primary-border)' }}>
                      {activeBenefitsCount}
                    </span>
                    <span style={{ width: '22px', height: '22px', flexShrink: 0 }} aria-hidden="true" />
                  </span>
                )}
              </a>
              {sidebarCollapsed && (
                <div className="sidebar-hover-bubble">
                  Beneficios y Cupones
                  {activeBenefitsCount > 0 && (
                    <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '999px', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)' }}>
                      {activeBenefitsCount}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="sidebar-item-wrap mobile-hide-nav">
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); go('/soporte'); }}
              aria-label="Soporte Técnico"
              style={{
                ...getNavStyle('/soporte'),
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                padding: sidebarCollapsed ? '11px' : '11px 15px',
                width: sidebarCollapsed ? '44px' : 'auto',
                height: sidebarCollapsed ? '44px' : 'auto',
              }}
              className={`hover-nav ${location.pathname === '/soporte' ? 'active' : ''}`}
            >
              <HelpCircle size={16} /> {!sidebarCollapsed && <span>Soporte Técnico</span>}
            </a>
            {sidebarCollapsed && <div className="sidebar-hover-bubble">Soporte Técnico</div>}
          </div>

          {activeModules.payments && (
            <div className="sidebar-item-wrap mobile-hide-nav">
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); go('/pagos'); }}
                aria-label="Mis Pagos"
                style={{
                  ...getNavStyle('/pagos'),
                  justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                  padding: sidebarCollapsed ? '11px' : '11px 15px',
                  width: sidebarCollapsed ? '44px' : 'auto',
                  height: sidebarCollapsed ? '44px' : 'auto',
                }}
                className={`hover-nav ${location.pathname === '/pagos' ? 'active' : ''}`}
              >
                <CreditCard size={16} /> {!sidebarCollapsed && <span>Mis Pagos</span>}
              </a>
              {sidebarCollapsed && <div className="sidebar-hover-bubble">Mis Pagos</div>}
            </div>
          )}

          <div className="sidebar-item-wrap mobile-hide-nav">
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); go('/certificados'); }}
              aria-label="Mis Certificados"
              style={{
                ...getNavStyle('/certificados'),
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                padding: sidebarCollapsed ? '11px' : '11px 15px',
                width: sidebarCollapsed ? '44px' : 'auto',
                height: sidebarCollapsed ? '44px' : 'auto',
              }}
              className={`hover-nav ${location.pathname === '/certificados' ? 'active' : ''}`}
            >
              <Award size={16} /> {!sidebarCollapsed && <span>Mis Certificados</span>}
            </a>
            {sidebarCollapsed && <div className="sidebar-hover-bubble">Mis Certificados</div>}
          </div>

          {activeModules.typing && (
            <div className="desktop-only sidebar-item-wrap" style={{ marginTop: 'auto', marginBottom: '16px' }}>
              {sidebarCollapsed ? (
                <>
                  <button
                    type="button"
                    onClick={() => go('/mecanografia')}
                    aria-label="Mecanografía"
                    style={{
                      width: '44px',
                      height: '44px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '10px',
                      background: 'linear-gradient(135deg, rgba(var(--primary-rgb), 0.18) 0%, rgba(var(--primary-rgb), 0.28) 100%)',
                      border: '1px solid rgba(var(--primary-rgb), 0.35)',
                      color: 'var(--primary-text, var(--primary))',
                      cursor: 'pointer',
                    }}
                  >
                    <Keyboard size={16} />
                  </button>
                  <div className="sidebar-hover-bubble">Mejora tu Mecanografía</div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => go('/mecanografia')}
                  style={{
                    width: '100%',
                    display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
                    padding: '16px', borderRadius: '12px',
                    background: 'linear-gradient(135deg, rgba(var(--primary-rgb), 0.18) 0%, rgba(var(--primary-rgb), 0.28) 100%)',
                    border: '1px solid rgba(var(--primary-rgb), 0.35)',
                    boxShadow: '0 4px 16px rgba(var(--primary-rgb), 0.12), inset 0 1px 0 rgba(255,255,255,0.04)',
                    cursor: 'pointer', transition: 'all 0.25s ease', textAlign: 'left'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'linear-gradient(135deg, rgba(var(--primary-rgb), 0.28) 0%, rgba(var(--primary-rgb), 0.40) 100%)';
                    e.currentTarget.style.borderColor = 'rgba(var(--primary-rgb), 0.6)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'linear-gradient(135deg, rgba(var(--primary-rgb), 0.18) 0%, rgba(var(--primary-rgb), 0.28) 100%)';
                    e.currentTarget.style.borderColor = 'rgba(var(--primary-rgb), 0.35)';
                  }}
                >
                  <div style={{ fontSize: '10px', color: 'var(--accent)', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '4px' }}>MEJORA TU</div>
                  <div style={{ fontSize: '14px', color: 'var(--text-main)', fontWeight: 800 }}>MECANOGRAFÍA</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    Iniciar práctica <ArrowUpRight size={12} />
                  </div>
                </button>
              )}
            </div>
          )}
        </nav>

        {/* Bottom Actions */}
        <div
          style={{
            padding: sidebarCollapsed ? '16px 12px' : '24px 16px',
            borderTop: '1px solid var(--overlay-light)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: sidebarCollapsed ? 'center' : 'stretch',
            gap: '6px',
          }}
        >
          <div className="sidebar-item-wrap">
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); go('/perfil'); }}
              aria-label="Mi Perfil"
              style={{
                ...getNavStyle('/perfil'),
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                padding: sidebarCollapsed ? '11px' : '11px 15px',
                width: sidebarCollapsed ? '44px' : 'auto',
                height: sidebarCollapsed ? '44px' : 'auto',
              }}
            >
              <User size={16} /> {!sidebarCollapsed && <span>Mi Perfil</span>}
            </a>
            {sidebarCollapsed && <div className="sidebar-hover-bubble">Mi Perfil</div>}
          </div>
          <div className="sidebar-item-wrap">
            <a
              href="#"
              onClick={async (e) => { e.preventDefault(); await logout(); navigate('/login'); }}
              aria-label="Cerrar Sesión"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                gap: '12px',
                padding: sidebarCollapsed ? '11px' : '12px 16px',
                width: sidebarCollapsed ? '44px' : 'auto',
                height: sidebarCollapsed ? '44px' : 'auto',
                color: '#ef4444',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              <LogOut size={16} /> {!sidebarCollapsed && 'Logout'}
            </a>
            {sidebarCollapsed && <div className="sidebar-hover-bubble" style={{ color: '#f87171' }}>Cerrar Sesión</div>}
          </div>
          {!sidebarCollapsed && <ThemeToggle />}
        </div>
      </aside>
    </>
  );
};
