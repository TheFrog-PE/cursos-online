import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Video,
  Radio,
  Users,
  CheckCircle2,
  Clock,
  LayoutGrid,
  CalendarDays,
  ExternalLink,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import { StudentSidebar } from './StudentSidebar';
import { StudentHeader } from './StudentHeader';
import { StudentFooter } from './StudentFooter';
import { useAuth } from '../contexts/AuthContext';
import { getMergedCourses, resolveCoursePath, type Course } from '../types/courses';
import { communityService } from '../services/communityService';
import { openSafeExternalUrl } from '../utils/security';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function parseEventDate(raw?: string): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (!isNaN(d.getTime())) return d;
  return null;
}

function formatEventDateLabel(raw?: string): string {
  const d = parseEventDate(raw);
  if (!d) return raw || 'Fecha por confirmar';
  return d.toLocaleString('es-PE', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildGoogleCalendarUrl(event: Course): string {
  const start = parseEventDate(event.eventDate) || new Date();
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  const toGCal = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${toGCal(start)}/${toGCal(end)}`,
    details: `${event.description || ''}\nExpositor: ${event.instructor}\nEnlace: ${event.eventLink || ''}`,
    location: event.location || 'En Vivo vía Zoom',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const StudentEventsCalendarPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [viewMode, setViewMode] = useState<'calendar' | 'cards'>('calendar');
  const [filterMode, setFilterMode] = useState<'all' | 'mine'>('all');
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setCatalogVersion(v => v + 1);
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const { events, registrations, myRegisteredIds } = useMemo(() => {
    void catalogVersion;
    const allPublishedEvents = getMergedCourses()
      .filter(c => c.status === 'Publicado' && c.itemType === 'event')
      .sort((a, b) => {
        const da = parseEventDate(a.eventDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const db = parseEventDate(b.eventDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      });
    const regs = communityService.getRegistrations();
    const mine = new Set(
      regs.filter(r => user?.id && r.userId === user.id).map(r => Number(r.eventId))
    );
    return { events: allPublishedEvents, registrations: regs, myRegisteredIds: mine };
  }, [catalogVersion, user?.id]);

  const visibleEvents = useMemo(
    () => (filterMode === 'mine' ? events.filter(e => myRegisteredIds.has(e.id)) : events),
    [events, filterMode, myRegisteredIds]
  );

  const selectedEvent = useMemo(() => {
    if (selectedEventId !== null) {
      const found = events.find(e => e.id === selectedEventId);
      if (found) return found;
    }
    return visibleEvents[0] || events[0] || null;
  }, [events, visibleEvents, selectedEventId]);

  const handleToggleRegistration = (event: Course) => {
    if (!user) return;
    const res = communityService.toggleEventRegistration(event.id, {
      id: user.id,
      name: user.name,
      email: user.email,
    });
    setCatalogVersion(v => v + 1);
    setToastMsg(
      res.registered
        ? `¡Inscripción confirmada en "${event.title}"!`
        : `Se canceló tu inscripción en "${event.title}".`
    );
    window.setTimeout(() => setToastMsg(null), 2800);
  };

  // Calendar math (Monday-first grid)
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7; // 0 = Mon .. 6 = Sun
  const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;

  const eventsByDay = useMemo(() => {
    const map = new Map<number, Course[]>();
    visibleEvents.forEach(ev => {
      const d = parseEventDate(ev.eventDate);
      if (d && d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        const arr = map.get(day) || [];
        arr.push(ev);
        map.set(day, arr);
      }
    });
    return map;
  }, [visibleEvents, year, month]);

  const today = new Date();
  const monthLabel = currentMonth.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });

  const getEventExtraRegsCount = (eventId: number) =>
    registrations.filter(r => Number(r.eventId) === Number(eventId)).length;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}>
      <StudentSidebar sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)} />

      <main className="app-main" style={{ marginLeft: '280px', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <StudentHeader onMenuClick={() => setSidebarOpen(true)} />

        <div className="resp-pad" style={{ maxWidth: '1240px', width: '100%', margin: '0 auto', padding: '48px 24px 64px 24px' }}>
          {/* Toast feedback */}
          {toastMsg && (
            <div style={{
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
            }}>
              <CheckCircle2 size={16} /> {toastMsg}
            </div>
          )}

          {/* Header + Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '28px' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', backgroundColor: 'rgba(34, 197, 94, 0.14)', border: '1px solid rgba(74, 222, 128, 0.45)', color: '#4ade80', fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '10px' }}>
                <Video size={12} /> AGENDA DE LA COMUNIDAD
              </div>
              <h1 style={{ fontSize: '30px', fontWeight: 800, margin: '0 0 6px 0', fontFamily: 'var(--font-title)', letterSpacing: '-0.02em' }}>
                Calendario de Próximos Eventos
              </h1>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)' }}>
                Explora los eventos programados e inscríbete en un clic para reservar tu cupo y recibir el acceso.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {/* All vs My Registrations */}
              <div style={{ display: 'flex', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '3px', gap: '3px' }}>
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  style={{
                    padding: '7px 13px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: filterMode === 'all' ? 'var(--primary)' : 'transparent',
                    color: filterMode === 'all' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                  }}
                >
                  Todos ({events.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('mine')}
                  style={{
                    padding: '7px 13px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: filterMode === 'mine' ? 'rgba(34, 197, 94, 0.22)' : 'transparent',
                    color: filterMode === 'mine' ? '#4ade80' : 'var(--text-muted)',
                  }}
                >
                  Mis Inscripciones ({myRegisteredIds.size})
                </button>
              </div>

              {/* Calendar vs Cards toggle */}
              <div style={{ display: 'flex', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '3px', gap: '3px' }}>
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  title="Vista Calendario"
                  style={{
                    padding: '7px 11px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: viewMode === 'calendar' ? 'var(--primary)' : 'transparent',
                    color: viewMode === 'calendar' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                  }}
                >
                  <CalendarDays size={14} /> Calendario
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  title="Vista Tarjetas"
                  style={{
                    padding: '7px 11px',
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: viewMode === 'cards' ? 'var(--primary)' : 'transparent',
                    color: viewMode === 'cards' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                  }}
                >
                  <LayoutGrid size={14} /> Tarjetas
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'calendar' ? (
            <div className="admin-users-split-layout">
              {/* Left: Monthly Interactive Calendar */}
              <div className="glass-panel events-calendar-card" style={{ borderRadius: '18px', border: '1px solid var(--border-color)', padding: '22px', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
                  <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, textTransform: 'capitalize', fontFamily: 'var(--font-title)', color: 'var(--text-main)' }}>
                    {monthLabel}
                  </h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                      style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--overlay-light)', color: 'var(--text-main)', cursor: 'pointer', display: 'flex' }}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1))}
                      style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--overlay-light)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
                    >
                      Hoy
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                      style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--overlay-light)', color: 'var(--text-main)', cursor: 'pointer', display: 'flex' }}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>

                {/* Weekday headers */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px', marginBottom: '8px' }}>
                  {WEEKDAYS.map(day => (
                    <div key={day} style={{ textAlign: 'center', fontSize: '11px', fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '6px 0' }}>
                      {day}
                    </div>
                  ))}
                </div>

                {/* Days grid */}
                <div className="events-calendar-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px' }}>
                  {Array.from({ length: totalCells }, (_, idx) => {
                    const dayNum = idx - firstDayOffset + 1;
                    const isValidDay = dayNum >= 1 && dayNum <= daysInMonth;
                    const dayEvents = isValidDay ? eventsByDay.get(dayNum) || [] : [];
                    const isToday =
                      isValidDay &&
                      today.getDate() === dayNum &&
                      today.getMonth() === month &&
                      today.getFullYear() === year;
                    const hasSelected = dayEvents.some(ev => ev.id === selectedEvent?.id);

                    return (
                      <div
                        key={idx}
                        className="events-calendar-cell"
                        onClick={() => {
                          if (dayEvents.length > 0) setSelectedEventId(dayEvents[0].id);
                        }}
                        style={{
                          minHeight: '86px',
                          padding: '8px',
                          borderRadius: '10px',
                          border: hasSelected
                            ? '1.5px solid #4ade80'
                            : isToday
                            ? '1px solid var(--primary)'
                            : '1px solid var(--overlay-light)',
                          backgroundColor: !isValidDay
                            ? 'transparent'
                            : hasSelected
                            ? 'rgba(34, 197, 94, 0.1)'
                            : dayEvents.length > 0
                            ? 'rgba(34, 197, 94, 0.05)'
                            : 'var(--overlay-light)',
                          opacity: isValidDay ? 1 : 0.25,
                          cursor: dayEvents.length > 0 ? 'pointer' : 'default',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '5px',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {isValidDay && (
                          <>
                            <div className="events-calendar-day-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span style={{
                                fontSize: '12px',
                                fontWeight: isToday || dayEvents.length > 0 ? 800 : 600,
                                color: isToday ? 'var(--primary-text)' : dayEvents.length > 0 ? '#4ade80' : 'var(--text-muted)',
                              }}>
                                {dayNum}
                              </span>
                              {dayEvents.length > 0 && (
                                <span className="events-calendar-dot" style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#4ade80', boxShadow: '0 0 8px rgba(74, 222, 128, 0.8)' }} />
                              )}
                            </div>

                            {dayEvents.map(ev => {
                              const registered = myRegisteredIds.has(ev.id);
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  className="events-calendar-pill"
                                  onClick={e => {
                                    e.stopPropagation();
                                    setSelectedEventId(ev.id);
                                  }}
                                  title={ev.title}
                                  style={{
                                    width: '100%',
                                    padding: '4px 6px',
                                    borderRadius: '6px',
                                    border: registered ? '1px solid rgba(74, 222, 128, 0.65)' : '1px solid var(--primary-border)',
                                    backgroundColor: registered ? 'rgba(34, 197, 94, 0.2)' : 'var(--primary-tint)',
                                    color: registered ? '#4ade80' : 'var(--primary-text)',
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    textAlign: 'left',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {registered ? '✓ ' : ''}{ev.title}
                                </button>
                              );
                            })}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Selected Event Detail & Direct Registration Panel */}
              <aside className="glass-panel admin-users-side-panel" style={{ borderRadius: '18px', border: '1px solid var(--border-color)', overflow: 'hidden', backgroundColor: 'var(--bg-card)' }}>
                {selectedEvent ? (() => {
                  const isReg = myRegisteredIds.has(selectedEvent.id);
                  const totalAttendees = (selectedEvent.students || 0) + getEventExtraRegsCount(selectedEvent.id);
                  return (
                    <>
                      <div
                        onClick={() => navigate(resolveCoursePath(selectedEvent))}
                        style={{
                          height: '155px',
                          backgroundImage: `url("${selectedEvent.thumbnail || 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=600&q=60'}")`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                          position: 'relative',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,25,0.95) 0%, rgba(15,18,25,0.25) 100%)' }} />
                        <div style={{ position: 'absolute', top: '12px', right: '12px', padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(34, 197, 94, 0.2)', border: '1px solid rgba(74, 222, 128, 0.6)', color: '#4ade80', fontSize: '10px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Video size={11} /> EVENTO EN VIVO
                        </div>
                        {isReg && (
                          <div style={{ position: 'absolute', top: '12px', left: '12px', padding: '4px 10px', borderRadius: '6px', backgroundColor: '#22c55e', color: '#052e16', fontSize: '10px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={11} /> INSCRITO
                          </div>
                        )}
                      </div>

                      <div style={{ padding: '22px' }}>
                        <h3
                          onClick={() => navigate(resolveCoursePath(selectedEvent))}
                          style={{ margin: '0 0 8px 0', fontSize: '17px', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1.35, cursor: 'pointer' }}
                        >
                          {selectedEvent.title}
                        </h3>
                        <p style={{ margin: '0 0 16px 0', fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                          {selectedEvent.description}
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', padding: '14px', borderRadius: '12px', backgroundColor: 'var(--overlay-light)', marginBottom: '18px', fontSize: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)', fontWeight: 600 }}>
                            <CalendarIcon size={14} color="#4ade80" />
                            <span>{formatEventDateLabel(selectedEvent.eventDate)}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)' }}>
                            <Radio size={14} color="var(--primary-text)" />
                            <span>{selectedEvent.location || 'En Vivo vía Zoom'}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)' }}>
                            <Clock size={14} color="var(--text-dim)" />
                            <span>Expositor: <strong style={{ color: 'var(--text-main)' }}>{selectedEvent.instructor}</strong></span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)' }}>
                            <Users size={14} color="#4ade80" />
                            <span>{totalAttendees} miembros inscritos</span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          <button
                            type="button"
                            onClick={() => navigate(resolveCoursePath(selectedEvent))}
                            className="btn-primary"
                            style={{ width: '100%', padding: '12px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', border: 'none', cursor: 'pointer' }}
                          >
                            Ver Detalle Completo <ArrowRight size={15} />
                          </button>

                          {isReg ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openSafeExternalUrl(selectedEvent.eventLink)}
                                style={{ width: '100%', padding: '11px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, border: '1px solid rgba(74, 222, 128, 0.55)', backgroundColor: 'rgba(34, 197, 94, 0.16)', color: '#4ade80', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                              >
                                <ExternalLink size={14} /> Acceder a la Sala en Vivo
                              </button>
                              <button
                                type="button"
                                onClick={() => openSafeExternalUrl(buildGoogleCalendarUrl(selectedEvent))}
                                style={{ width: '100%', padding: '10px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, border: '1px solid var(--primary-border)', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                              >
                                <CalendarIcon size={14} /> Agregar a Google Calendar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleRegistration(selectedEvent)}
                                style={{ width: '100%', padding: '9px', borderRadius: '10px', fontSize: '11.5px', fontWeight: 600, border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                              >
                                <XCircle size={13} /> Cancelar mi inscripción
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleRegistration(selectedEvent)}
                              style={{
                                width: '100%',
                                padding: '12px',
                                borderRadius: '10px',
                                fontSize: '12.5px',
                                fontWeight: 800,
                                border: '1px solid rgba(74, 222, 128, 0.6)',
                                backgroundColor: 'rgba(34, 197, 94, 0.18)',
                                color: '#4ade80',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                boxShadow: '0 0 16px rgba(74, 222, 128, 0.18)',
                              }}
                            >
                              <CheckCircle2 size={15} /> Inscribirme en 1 Clic
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  );
                })() : (
                  <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    Selecciona un evento en el calendario para ver sus detalles e inscribirte.
                  </div>
                )}
              </aside>
            </div>
          ) : (
            /* Cards view */
            visibleEvents.length === 0 ? (
              <div className="glass-panel" style={{ padding: '56px 24px', borderRadius: '18px', textAlign: 'center', border: '1px dashed var(--border-color)' }}>
                <CalendarIcon size={32} color="var(--text-dim)" style={{ marginBottom: '12px' }} />
                <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700 }}>
                  {filterMode === 'mine' ? 'Aún no te has inscrito en ningún evento' : 'No hay eventos programados'}
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                  {filterMode === 'mine' ? 'Cambia al filtro "Todos" para explorar la agenda e inscribirte.' : 'Vuelve pronto para ver las próximas sesiones.'}
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '22px' }}>
                {visibleEvents.map(ev => {
                  const isReg = myRegisteredIds.has(ev.id);
                  const totalAttendees = (ev.students || 0) + getEventExtraRegsCount(ev.id);
                  return (
                    <div key={ev.id} className="glass-panel" style={{ borderRadius: '18px', overflow: 'hidden', border: isReg ? '1px solid rgba(74, 222, 128, 0.5)' : '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-card)' }}>
                      <div
                        onClick={() => navigate(resolveCoursePath(ev))}
                        style={{ height: '150px', backgroundImage: `url("${ev.thumbnail || 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=600&q=60'}")`, backgroundSize: 'cover', backgroundPosition: 'center', position: 'relative', cursor: 'pointer' }}
                      >
                        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(15,18,25,0.92) 0%, rgba(15,18,25,0.25) 100%)' }} />
                        <div style={{ position: 'absolute', top: '12px', right: '12px', padding: '4px 10px', borderRadius: '6px', backgroundColor: 'rgba(34, 197, 94, 0.2)', border: '1px solid rgba(74, 222, 128, 0.55)', color: '#4ade80', fontSize: '10px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <Video size={11} /> EN VIVO
                        </div>
                        {isReg && (
                          <div style={{ position: 'absolute', top: '12px', left: '12px', padding: '4px 10px', borderRadius: '6px', backgroundColor: '#22c55e', color: '#052e16', fontSize: '10px', fontWeight: 800 }}>
                            ✓ INSCRITO
                          </div>
                        )}
                      </div>

                      <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                        <h3
                          onClick={() => navigate(resolveCoursePath(ev))}
                          style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35, cursor: 'pointer' }}
                        >
                          {ev.title}
                        </h3>
                        <p style={{ margin: '0 0 14px 0', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.45 }}>{ev.description}</p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px', borderRadius: '10px', backgroundColor: 'var(--overlay-light)', marginBottom: '16px', fontSize: '12px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', fontWeight: 600 }}>
                            <CalendarIcon size={13} color="#4ade80" /> {formatEventDateLabel(ev.eventDate)}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '11px' }}>
                            <Radio size={13} color="var(--primary-text)" /> {ev.location || 'En Vivo vía Zoom'} • {totalAttendees} inscritos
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
                              onClick={() => handleToggleRegistration(ev)}
                              style={{
                                flex: 1,
                                padding: '10px',
                                borderRadius: '10px',
                                fontSize: '12px',
                                fontWeight: 700,
                                border: isReg ? '1px solid rgba(74, 222, 128, 0.55)' : '1px solid rgba(74, 222, 128, 0.45)',
                                backgroundColor: isReg ? 'rgba(34, 197, 94, 0.16)' : 'rgba(34, 197, 94, 0.08)',
                                color: '#4ade80',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                              }}
                            >
                              <CheckCircle2 size={14} /> {isReg ? 'Inscrito (Cancelar)' : 'Inscribirme'}
                            </button>
                            {isReg && (
                              <button
                                type="button"
                                onClick={() => openSafeExternalUrl(ev.eventLink)}
                                style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--primary-border)', backgroundColor: 'var(--primary-tint)', color: 'var(--primary-text)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                              >
                                <ExternalLink size={14} /> Sala
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>

        <StudentFooter />
      </main>
    </div>
  );
};
