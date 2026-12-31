import React, { useState, useEffect } from 'react';
import {
  Plus, Search, ChevronDown, BookOpen,
  Eye, Edit2, Trash2, Users, Star, X, Upload, ChevronLeft, ChevronRight, LayoutGrid, List, Clock, Play,
  GraduationCap, TrendingUp, BarChart2, Shield, Award, Banknote, ArrowLeft, Calendar, Link2, Video, Download
} from 'lucide-react';

import { getMergedCourses } from '../types/courses';
import type { Course } from '../types/courses';
import { demoService, courseService } from '../services/api';
import { communityService } from '../services/communityService';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { formatCurrencyAmount } from '../services/brandingService';
import { CustomSelect } from './CustomSelect';
import { AdminCoursesSkeleton } from './AdminCoursesSkeleton';
const statusColors: Record<string, { bg: string; color: string; dot: string }> = {
  'Publicado': { bg: 'rgba(34,197,94,0.1)', color: '#22c55e', dot: '#22c55e' },
  'Borrador':  { bg: 'rgba(245,158,11,0.1)', color: '#f59e0b', dot: '#f59e0b' },
  'Archivado': { bg: 'rgba(239,68,68,0.1)',  color: '#ef4444', dot: '#ef4444' },
};

interface CoursePreviewModalProps {
  course: Course;
  onClose: () => void;
}

const getMockSyllabus = (title: string) => {
  const map: Record<string, { title: string; lessons: string[] }[]> = {
    'Especialista en Compliance': [
      { title: 'Módulo 1: Fundamentos del Compliance y Gobierno Corporativo', lessons: ['1.1 Evolución, concepto y función del compliance', '1.2 Ética empresarial y control interno', '1.3 Gobierno corporativo y buenas prácticas'] },
      { title: 'Módulo 2: Responsabilidad Penal de la Persona Jurídica', lessons: ['2.1 Régimen peruano de responsabilidad autónoma', '2.2 Concepto y finalidad del modelo de prevención', '2.3 Factores de exención y atenuación'] },
      { title: 'Módulo 3: Gestión de Riesgos de Compliance', lessons: ['3.1 Estructura e implementación de ISO 31000', '3.2 Procesos de identificación y análisis de riesgos', '3.3 Elaboración de la matriz de riesgos'] }
    ],
    'Certificación Oficial en OCPD: Protección de Datos Personales': [
      { title: 'Módulo 1: Fundamentos de la Protección de Datos', lessons: ['1.1 Introducción a la Ley N° 29733', '1.2 Principios rectores del derecho a la privacidad', '1.3 Banco de datos personales y su registro'] },
      { title: 'Módulo 2: Derechos ARCO y Medidas de Seguridad', lessons: ['2.1 Acceso, Rectificación, Cancelación y Oposición', '2.2 Medidas de seguridad directivas y organizativas', '2.3 Seguridad técnica y flujos de transferencia transfronteriza'] }
    ]
  };
  return map[title] || [
    { title: 'Módulo 1: Conceptos Básicos e Introducción', lessons: ['1.1 Introducción al tema principal', '1.2 Glosario de términos clave', '1.3 Primeros pasos y configuración'] },
    { title: 'Módulo 2: Estrategias Prácticas y Flujo de Trabajo', lessons: ['2.1 Flujo de trabajo profesional', '2.2 Optimización de procesos cotidianos', '2.3 Resolución de problemas frecuentes'] },
  ];
};

function formatPriceDisplay(rawPrice: string, currency?: 'PEN' | 'USD'): string {
  if (!rawPrice) return formatCurrencyAmount(0, currency);
  if (/gratis|free/i.test(rawPrice)) return 'Gratis';
  const num = parseFloat(String(rawPrice).replace(/[^0-9.-]+/g, ''));
  return Number.isFinite(num) ? formatCurrencyAmount(num, currency) : rawPrice;
}

function CoursePreviewModal({ course, onClose }: CoursePreviewModalProps) {
  const { brand } = useBrand();
  const formatCoursePrice = (rawPrice: string) => formatPriceDisplay(rawPrice, brand.currency);
  const syllabus = getMockSyllabus(course.title);
  const [activeModuleIdx, setActiveModuleIdx] = useState<number | null>(0);

  const getCategoryImage = (category: string) => {
    const map: Record<string, string> = {
      'Finanzas': 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=800&q=60',
      'Arbitraje': 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=800&q=60',
      'Legal': 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=60',
      'Seguridad': 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=800&q=60',
    };
    return map[category] || 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=800&q=60';
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(8px)', zIndex: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 20, width: '100%', maxWidth: 720, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 32px 80px rgba(0,0,0,0.7)', position: 'relative' }}>
        
        {/* Cover image & Title */}
        <div style={{ position: 'relative', height: '220px', width: '100%', overflow: 'hidden' }}>
          <img src={getCategoryImage(course.category)} alt={course.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.35 }} />
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(to bottom, rgba(19,21,26,0), var(--bg-card))' }} />
          
          <button onClick={onClose} style={{ position: 'absolute', top: 20, right: 20, background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, zIndex: 10 }}>
            <X size={16} />
          </button>
          
          <div style={{ position: 'absolute', bottom: 20, left: 32, right: 32 }}>
            <span style={{ fontSize: '10px', fontWeight: 700, backgroundColor: 'var(--primary)', color: 'var(--primary-foreground, #ffffff)', padding: '4px 10px', borderRadius: 20, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {course.category}
            </span>
            <h2 style={{ fontSize: '28px', fontWeight: 800, margin: '12px 0 6px 0', fontFamily: 'var(--font-title)', color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '-0.01em' }}>
              {course.title}
            </h2>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Instructor: <strong style={{ color: 'var(--text-main)' }}>{course.instructor}</strong>
            </div>
          </div>
        </div>

        {/* Info Grid */}
        <div style={{ padding: '0 32px 32px 32px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '16px', marginBottom: '28px' }}>
            {[
              { label: 'ESTUDIANTES', value: course.students.toLocaleString(), icon: <Users size={16} color="var(--primary)" /> },
              { label: 'MÓDULOS', value: course.modules || syllabus.length, icon: <BookOpen size={16} color="var(--primary)" /> },
              { label: 'DURACIÓN', value: course.duration, icon: <Clock size={16} color="var(--primary)" /> },
              { label: 'VALORACIÓN', value: course.rating > 0 ? `${course.rating} ★` : 'N/A', icon: <Star size={16} fill={course.rating > 0 ? "var(--primary)" : "none"} color="var(--primary)" /> },
            ].map((item, i) => (
              <div key={i} style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                {item.icon}
                <div style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>{item.label}</div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>{item.value}</div>
              </div>
            ))}
          </div>

          {/* Syllabus Accordions */}
          <div style={{ marginBottom: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '16px', letterSpacing: '0.02em' }}>
              Plan de Estudio ({syllabus.length} Módulos)
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {syllabus.map((mod, modIdx) => {
                const isOpen = activeModuleIdx === modIdx;
                return (
                  <div key={modIdx} style={{ border: '1px solid var(--border-color)', borderRadius: 12, overflow: 'hidden', backgroundColor: 'var(--overlay-light)' }}>
                    <button
                      onClick={() => setActiveModuleIdx(isOpen ? null : modIdx)}
                      style={{ width: '100%', padding: '16px 20px', background: 'none', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-main)', cursor: 'pointer', outline: 'none' }}
                    >
                      <span style={{ fontSize: '13px', fontWeight: 700, textAlign: 'left' }}>{mod.title}</span>
                      <ChevronDown size={16} color="var(--text-muted)" style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                    </button>
                    
                    {isOpen && (
                      <div style={{ padding: '0 20px 20px 20px', display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border-color)', paddingTop: 16 }}>
                        {mod.lessons.map((lesson, lessonIdx) => (
                          <div key={lessonIdx} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '12px', color: 'var(--text-muted)' }}>
                            <Play size={10} fill="var(--primary)" color="var(--primary)" />
                            <span>{lesson}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Price & Action */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '32px', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.05em' }}>VALOR DEL CURSO</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--primary)' }}>{formatCoursePrice(course.price)}</div>
            </div>
            <button onClick={onClose} className="btn-primary" style={{ padding: '12px 28px', borderRadius: 8, fontSize: '13px', fontWeight: 700 }}>
              Cerrar Vista Previa
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}

interface AdminCoursesPageProps {
  onEditCourse?: (courseName: string) => void;
  initialFilterType?: 'Todos' | 'Cursos' | 'Eventos';
  mode?: 'course' | 'event';
}

const COURSES_PAGE_SIZE = 8;

export const AdminCoursesPage: React.FC<AdminCoursesPageProps> = ({ onEditCourse, initialFilterType, mode }) => {
  const { brand } = useBrand();
  const isEventSection = mode ? mode === 'event' : initialFilterType === 'Eventos';
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('Todos');
  const [filterCat, setFilterCat] = useState('Todas');
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editCourse, setEditCourse] = useState<Course | null>(null);
  const [courses, setCourses] = useState<Course[]>(() => {
    const rawCourses: Course[] = getMergedCourses();
    try {
      const stored = JSON.parse(localStorage.getItem('ipc_admin_notifications') || '[]');
      const approvedNotifs = stored.filter((n: any) => n.type === 'payment_voucher' && n.status === 'approved');
      return rawCourses.map(course => {
        const count = approvedNotifs.filter((n: any) => {
          const courseTitle = n.courseTitle || '';
          return courseTitle.toLowerCase().includes(course.title.toLowerCase()) || 
                 course.title.toLowerCase().includes(courseTitle.toLowerCase());
        }).length;
        return { ...course, students: Math.max(course.students || 0, count) };
      });
    } catch {
      return rawCourses;
    }
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void courseService.syncCoursesFromSupabase().then((cloudCourses) => {
      if (active && cloudCourses && cloudCourses.length > 0) {
        setCourses(cloudCourses);
      }
      if (active) setLoading(false);
    });
    const timer = setTimeout(() => {
      if (active) setLoading(false);
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('ipc_courses', JSON.stringify(courses));
  }, [courses]);

  const [previewingCourse, setPreviewingCourse] = useState<Course | null>(null);
  const [attendeesEventId, setAttendeesEventId] = useState<number | null>(null);

  const { isDemoMode } = useAuth();

  // Form state
  const [form, setForm] = useState({ 
    title: '', 
    category: 'Legal', 
    instructor: brand.name || 'Equipo Académico', 
    price: '', 
    status: 'Borrador' as Course['status'], 
    modules: '5', 
    duration: '10h 00m', 
    description: '',
    itemType: 'course' as 'course' | 'event',
    eventDate: '',
    eventLink: '',
    location: 'Transmisión en Vivo vía Zoom'
  });
  const [deletingCourseId, setDeletingCourseId] = useState<number | null>(null);
  
  const [showTrash, setShowTrash] = useState(false);
  const [trash, setTrash] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('ipc_courses_trash');
      const parsed = saved ? JSON.parse(saved) : [];
      return parsed.filter((c: any) => {
        const deletedAt = new Date(c.deletedAt);
        const diffTime = Date.now() - deletedAt.getTime();
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        return diffDays < 7;
      });
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('ipc_courses_trash', JSON.stringify(trash));
  }, [trash]);

  const getDaysRemaining = (deletedAtStr: string) => {
    const deletedAt = new Date(deletedAtStr);
    const diffTime = Date.now() - deletedAt.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const remaining = 7 - diffDays;
    return remaining > 0 ? remaining : 0;
  };

  const handleRestore = (id: number) => {
    const courseToRestore = trash.find(c => c.id === id);
    if (courseToRestore) {
      const { deletedAt: _deletedAt, ...rest } = courseToRestore;
      setCourses(prev => [...prev, rest]);
      setTrash(prev => prev.filter(c => c.id !== id));
      void courseService.upsertCourse(rest, null);
    }
  };

  const handlePermanentDelete = (id: number) => {
    setTrash(prev => prev.filter(c => c.id !== id));
    void courseService.hardDeleteCourse(id);
  };

  const categories = ['Todas', 'Finanzas', 'Arbitraje', 'Legal', 'Seguridad'];
  const statuses = ['Todos', 'Publicado', 'Borrador', 'Archivado'];

  const sectionItems = courses.filter(c => (isEventSection ? c.itemType === 'event' : c.itemType !== 'event'));
  const sectionTrash = trash.filter(c => (isEventSection ? c.itemType === 'event' : c.itemType !== 'event'));

  const filtered = sectionItems.filter(c => {
    const matchSearch = c.title.toLowerCase().includes(search.toLowerCase()) || c.instructor.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'Todos' || c.status === filterStatus;
    const matchCat = filterCat === 'Todas' || c.category === filterCat;
    return matchSearch && matchStatus && matchCat;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / COURSES_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCourses = filtered.slice((safePage - 1) * COURSES_PAGE_SIZE, safePage * COURSES_PAGE_SIZE);

  const formatCoursePrice = (rawPrice: string): string => {
    if (!rawPrice) return formatCurrencyAmount(0, brand.currency);
    if (/gratis|free/i.test(rawPrice)) return 'Gratis';
    const num = parseFloat(String(rawPrice).replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(num) ? formatCurrencyAmount(num, brand.currency) : rawPrice;
  };

  const openCreate = () => {
    const isEventContext = isEventSection;
    if (onEditCourse) {
      onEditCourse(isEventContext ? 'Nuevo Evento' : 'Nuevo Curso');
      return;
    }
    setEditCourse(null);
    setForm({ 
      title: '', 
      category: 'Legal', 
      instructor: brand.name || 'Equipo Académico', 
      price: '', 
      status: 'Borrador', 
      modules: isEventContext ? '1' : '5', 
      duration: isEventContext ? '2h 00m' : '10h 00m', 
      description: '',
      itemType: isEventContext ? 'event' : 'course',
      eventDate: '',
      eventLink: '',
      location: 'Transmisión en Vivo vía Zoom'
    });
    setShowModal(true);
  };

  const openEdit = (c: Course) => {
    if (onEditCourse) {
      onEditCourse(c.title);
      return;
    }
    setEditCourse(c);
    setForm({ 
      title: c.title, 
      category: c.category, 
      instructor: c.instructor, 
      price: c.price, 
      status: c.status, 
      modules: String(c.modules || 1), 
      duration: c.duration, 
      description: c.description || '',
      itemType: c.itemType || 'course',
      eventDate: c.eventDate || '',
      eventLink: c.eventLink || '',
      location: c.location || 'Transmisión en Vivo vía Zoom'
    });
    setShowModal(true);
    setOpenMenu(null);
  };

  const handleDelete = (id: number) => {
    const courseToDelete = courses.find(c => c.id === id);
    if (courseToDelete) {
      const deletedAtIso = new Date().toISOString();
      const trashedItem = {
        ...courseToDelete,
        deletedAt: deletedAtIso
      };
      setTrash(prev => [...prev, trashedItem]);
      void courseService.softDeleteCourse(courseToDelete, deletedAtIso);
    }
    setCourses(prev => prev.filter(c => c.id !== id));
    setDeletingCourseId(null);
    setOpenMenu(null);
  };

  const handleToggleStatus = (id: number) => {
    setCourses(prev => prev.map(c => {
      if (c.id !== id) return c;
      const next: Course = { ...c, status: c.status === 'Publicado' ? 'Borrador' : 'Publicado' };
      void courseService.upsertCourse(next, null);
      return next;
    }));
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;

    if (isDemoMode && !editCourse) {
      try {
        await demoService.createCourse({
          title: form.title,
          description: form.description || (form.itemType === 'event' ? "Evento magistral en vivo" : "Curso creado dinámicamente en demo"),
          price: parseFloat(form.price.toString().replace('$', '').replace('S/', '')) || 0,
          lessons: Number(form.modules) || (form.itemType === 'event' ? 1 : 5)
        });
      } catch (err) {
        console.error("Error al crear el curso en demo:", err);
      }
    }

    if (editCourse) {
      const updatedCourse: Course = {
        ...editCourse,
        ...form,
        modules: Number(form.modules) || (form.itemType === 'event' ? 1 : 0),
        lastUpdated: 'Ahora',
      };
      setCourses(prev => prev.map(c => c.id === editCourse.id ? updatedCourse : c));
      void courseService.upsertCourse(updatedCourse, null);
    } else {
      const createdCourse: Course = {
        id: Date.now(),
        title: form.title,
        category: form.category,
        instructor: form.instructor,
        students: 0,
        duration: form.duration || (form.itemType === 'event' ? '2h 30m' : '10h 00m'),
        rating: 5.0,
        status: form.status,
        price: form.price || (form.itemType === 'event' ? '49.00' : '99.00'),
        modules: Number(form.modules) || (form.itemType === 'event' ? 1 : 5),
        lastUpdated: 'Ahora',
        itemType: form.itemType,
        eventDate: form.eventDate,
        eventLink: form.eventLink,
        location: form.location,
        icon: form.itemType === 'event' ? 'Shield' : 'BookOpen',
        thumbnail: form.itemType === 'event'
          ? 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=400&q=60'
          : 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=400&q=60',
      };
      setCourses(prev => [...prev, createdCourse]);
      void courseService.upsertCourse(createdCourse, null);
    }
    setShowModal(false);
  };

  return (
    <div style={{ position: 'relative' }}>
      {/* Header */}
      <div style={{ marginBottom: '40px' }}>
        <h2 style={{ fontSize: '36px', fontWeight: 800, fontFamily: 'var(--font-title)', margin: '0 0 8px 0', textTransform: 'uppercase', color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
          {isEventSection ? 'Gestión de Eventos' : 'Gestión de Cursos'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
          {isEventSection
            ? 'Administra y publica los eventos en vivo, webinars y sesiones sincrónicas de la comunidad.'
            : 'Administra y publica los cursos asíncronos y programas de especialización de la plataforma.'}
        </p>
      </div>

      {loading ? (
        <AdminCoursesSkeleton />
      ) : (
        <>
          {/* Stats Row */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '40px' }}>
        {[
          { label: isEventSection ? 'Eventos Publicados' : 'Cursos Publicados', value: sectionItems.filter(c => c.status === 'Publicado').length, color: '#22c55e' },
          { label: 'En Borrador', value: sectionItems.filter(c => c.status !== 'Publicado').length, color: 'var(--primary-text)' },
          { label: isEventSection ? 'Total Inscritos' : 'Total Alumnos', value: sectionItems.reduce((s, c) => s + c.students, 0).toLocaleString(), color: 'var(--primary)' },
          { label: 'Calificación Prom.', value: (sectionItems.filter(c=>c.rating>0).reduce((s,c)=>s+c.rating,0)/sectionItems.filter(c=>c.rating>0).length||0).toFixed(1)+'★', color: '#f59e0b' },
        ].map((stat, i) => (
          <div key={i} className="glass-panel" style={{ padding: '20px 24px', borderRadius: '12px', border: '1px solid var(--overlay-light)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.1em' }}>{stat.label}</div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: stat.color }}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="admin-courses-toolbar" style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
        {/* Search + View mode toggle first */}
        <div className="admin-courses-search-row" style={{ display: 'flex', gap: '10px', alignItems: 'center', flexGrow: 1, minWidth: '280px', width: '100%' }}>
          <div style={{ position: 'relative', flexGrow: 1, minWidth: 0 }}>
            <Search size={14} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', transition: 'color 0.2s' }} />
            <input
              type="text"
              placeholder="Buscar por título o instructor..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ 
                width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '10px 40px 10px 40px', color: 'var(--text-main)', fontSize: '13px', outline: 'none',
                transition: 'all 0.2s ease', boxSizing: 'border-box'
              }}
              onFocus={e => {
                e.target.style.borderColor = 'var(--primary)';
                e.target.style.backgroundColor = 'var(--overlay-light)';
                e.target.style.boxShadow = '0 0 0 2px rgba(var(--primary-rgb), 0.25)';
              }}
              onBlur={e => {
                e.target.style.borderColor = 'var(--overlay-light)';
                e.target.style.backgroundColor = 'var(--overlay-light)';
                e.target.style.boxShadow = 'none';
              }}
            />
            <div style={{
              position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
              backgroundColor: 'var(--overlay-light)', color: 'var(--text-muted)',
              padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 700, pointerEvents: 'none', letterSpacing: '1px'
            }}>
              ⌘F
            </div>
          </div>

          <div style={{ display: 'flex', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '2px', gap: '2px', flexShrink: 0 }}>
            <button
              onClick={() => setViewMode('list')}
              style={{
                background: viewMode === 'list' ? 'var(--primary)' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 10px',
                color: viewMode === 'list' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
              title="Vista de Lista"
            >
              <List size={16} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              style={{
                background: viewMode === 'grid' ? 'var(--primary)' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 10px',
                color: viewMode === 'grid' ? 'var(--primary-foreground, #ffffff)' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease',
              }}
              title="Vista de Cuadrícula"
            >
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>

        {/* Category & Status filters side-by-side */}
        <div className="admin-courses-filters-pair" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative', zIndex: 30 }}>
            <CustomSelect
              value={filterCat}
              onChange={setFilterCat}
              style={{ width: '200px' }}
              options={categories.map(c => ({
                value: c,
                label: c === 'Todas' ? 'Todas las Categorías' : c
              }))}
            />
          </div>

          <div style={{ position: 'relative', zIndex: 20 }}>
            <CustomSelect
              value={filterStatus}
              onChange={setFilterStatus}
              style={{ width: '200px' }}
              options={statuses.map(s => ({
                value: s,
                label: s === 'Todos' ? 'Cualquier Estado' : s
              }))}
            />
          </div>
        </div>

        {/* Basurero + Create buttons pair */}
        <div className="admin-courses-actions-pair" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button 
            onClick={() => setShowTrash(!showTrash)} 
            style={{ 
              padding: '10px 16px', 
              borderRadius: '8px', 
              fontSize: '12px', 
              fontWeight: 700, 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              gap: '8px', 
              whiteSpace: 'nowrap',
              backgroundColor: showTrash ? '#16a34a' : (sectionTrash.length > 0 ? 'rgba(239, 68, 68, 0.1)' : 'var(--overlay-light)'), 
              border: showTrash ? 'none' : (sectionTrash.length > 0 ? '1px solid #ef4444' : '1px solid var(--border-color)'),
              color: showTrash ? '#ffffff' : (sectionTrash.length > 0 ? '#ef4444' : 'var(--text-main)'),
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {showTrash ? (
              <><ArrowLeft size={16} /> {isEventSection ? 'Ver Eventos Activos' : 'Ver Cursos Activos'}</>
            ) : (
              <><Trash2 size={16} /> Basurero ({sectionTrash.length})</>
            )}
          </button>

          {/* Create button */}
          <button onClick={openCreate} className="btn-primary" style={{ padding: '10px 20px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
            <Plus size={16} /> {isEventSection ? 'Nuevo Evento' : 'Nuevo Curso'}
          </button>
        </div>
      </div>

      {/* View Content */}
      {showTrash ? (
        <div className="glass-panel" style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--overlay-light)' }}>
          <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Trash2 size={18} color="#ef4444" /> {isEventSection ? 'Basurero (Eventos eliminados temporalmente)' : 'Basurero (Cursos eliminados temporalmente)'}
            </h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {isEventSection ? 'Los eventos se eliminarán permanentemente después de 7 días.' : 'Los cursos se eliminarán permanentemente después de 7 días.'}
            </span>
          </div>
          <div className="table-scroll-wrap" style={{ overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  {[isEventSection ? 'EVENTO' : 'CURSO', 'CATEGORÍA', 'ELIMINADO EL', 'DÍAS RESTANTES', 'ACCIONES'].map(h => (
                    <th key={h} style={{ padding: '14px 20px', fontSize: '10px', color: 'var(--primary)', letterSpacing: '0.1em', fontWeight: 700, textAlign: 'left' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sectionTrash.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                      El basurero está vacío.
                    </td>
                  </tr>
                ) : (
                  sectionTrash.map((course) => {
                    const daysRemaining = getDaysRemaining(course.deletedAt);
                    return (
                      <tr key={course.id} style={{ borderBottom: '1px solid var(--overlay-light)' }}>
                        <td style={{ padding: '16px 20px' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '14px' }}>{course.title}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>por {course.instructor}</div>
                        </td>
                        <td style={{ padding: '16px 20px', fontSize: '13px', color: 'var(--text-muted)' }}>{course.category}</td>
                        <td style={{ padding: '16px 20px', fontSize: '13px', color: 'var(--text-muted)' }}>{new Date(course.deletedAt).toLocaleDateString('es-PE')}</td>
                        <td style={{ padding: '16px 20px' }}>
                          <span style={{ padding: '4px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 700, backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
                            {daysRemaining} {daysRemaining === 1 ? 'día restante' : 'días restantes'}
                          </span>
                        </td>
                        <td style={{ padding: '16px 20px' }}>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button 
                              onClick={() => handleRestore(course.id)} 
                              className="btn-primary" 
                              style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', backgroundColor: 'var(--primary)', color: 'var(--primary-foreground, #ffffff)', border: 'none' }}
                            >
                              Restaurar
                            </button>
                            <button 
                              onClick={() => handlePermanentDelete(course.id)} 
                              style={{ padding: '6px 12px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', backgroundColor: 'transparent', color: '#ef4444', border: '1px solid #ef4444' }}
                            >
                              Eliminar permanente
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="glass-panel" style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--overlay-light)' }}>
          <div className="table-scroll-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '950px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                {['CURSO', 'CATEGORÍA', 'ESTUDIANTES', 'MÓDULOS', 'PRECIO', 'ESTADO', 'ACCIONES'].map(h => (
                  <th key={h} style={{ padding: '14px 20px', fontSize: '10px', color: 'var(--primary)', letterSpacing: '0.1em', fontWeight: 700, textAlign: 'left' }}>
                    {h === 'PRECIO' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Banknote size={12} /> {h}
                      </span>
                    ) : h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedCourses.map((course) => {
                const sc = statusColors[course.status];
                const isDeleting = deletingCourseId === course.id;

                if (isDeleting) {
                  return (
                    <tr key={course.id} style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', borderBottom: '1px solid rgba(239, 68, 68, 0.3)' }}>
                      <td colSpan={7} style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <span style={{ color: '#fca5a5', fontWeight: 600, fontSize: '13px' }}>
                            ¿Estás seguro de querer eliminar el curso &ldquo;{course.title}&rdquo;?
                          </span>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button onClick={() => setDeletingCourseId(null)} style={{ backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', padding: '6px 12px', color: '#fff', fontSize: '11px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                              onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.15)'}
                              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)'}
                            >
                              Cancelar
                            </button>
                            <button onClick={() => handleDelete(course.id)} style={{ backgroundColor: '#ef4444', border: 'none', borderRadius: '6px', padding: '6px 12px', color: '#fff', fontSize: '11px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#dc2626'}
                              onMouseLeave={e => e.currentTarget.style.backgroundColor = '#ef4444'}
                            >
                              Sí, eliminar
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={course.id} style={{ borderBottom: '1px solid var(--overlay-light)', transition: 'background 0.15s' }}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--overlay-light)')}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                  >
                    {/* Course info */}
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: 'rgba(var(--primary-rgb), 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {(() => {
                            if (course.icon === 'GraduationCap') return <GraduationCap size={16} color="var(--primary)" />;
                            if (course.icon === 'TrendingUp') return <TrendingUp size={16} color="var(--primary)" />;
                            if (course.icon === 'BarChart2') return <BarChart2 size={16} color="var(--primary)" />;
                            if (course.icon === 'BookOpen') return <BookOpen size={16} color="var(--primary)" />;
                            if (course.icon === 'Shield') return <Shield size={16} color="var(--primary)" />;
                            if (course.icon === 'Award') return <Award size={16} color="var(--primary)" />;
                            return <BookOpen size={16} color="var(--primary)" />;
                          })()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>{course.title}</span>
                            {course.itemType === 'event' ? (
                              <span style={{
                                fontSize: '9.5px',
                                fontWeight: 800,
                                letterSpacing: '0.07em',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                backgroundColor: 'rgba(34, 197, 94, 0.15)',
                                color: '#4ade80',
                                border: '1px solid rgba(74, 222, 128, 0.55)',
                                boxShadow: '0 0 10px rgba(74, 222, 128, 0.15)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                whiteSpace: 'nowrap'
                              }}>
                                <Video size={10} strokeWidth={2.4} /> EVENTO
                              </span>
                            ) : (
                              <span style={{
                                fontSize: '9.5px',
                                fontWeight: 800,
                                letterSpacing: '0.07em',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                backgroundColor: 'var(--primary-tint)',
                                color: 'var(--primary-text)',
                                border: '1px solid var(--primary-border)',
                                boxShadow: '0 0 10px var(--primary-glow)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                whiteSpace: 'nowrap'
                              }}>
                                <BookOpen size={10} strokeWidth={2.4} /> CURSO
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{course.instructor} · {course.duration}</div>
                          {course.rating > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                              <Star size={10} fill="#f59e0b" color="#f59e0b" />
                              <span style={{ fontSize: '10px', color: '#f59e0b', fontWeight: 600 }}>{course.rating}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', backgroundColor: 'var(--overlay-light)', padding: '4px 8px', borderRadius: '4px' }}>{course.category}</span>
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-main)', fontSize: '13px', fontWeight: 600 }}>
                        <Users size={13} color="var(--text-muted)" />
                        {course.students.toLocaleString()}
                      </div>
                    </td>
                    <td style={{ padding: '16px 20px', fontSize: '13px', color: 'var(--text-main)', fontWeight: 600 }}>
                      {course.itemType === 'event' ? (
                        <span style={{ color: 'var(--accent)', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={13} /> {course.eventDate || 'En Vivo'}
                        </span>
                      ) : (
                        `${course.modules} mód.`
                      )}
                    </td>
                    <td style={{ padding: '16px 20px', fontSize: '13px', color: 'var(--primary)', fontWeight: 700 }}>
                      {course.price}
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: sc.bg, color: sc.color, padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, width: 'fit-content' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: sc.dot }} />
                        {course.status}
                      </span>
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span className="action-tooltip" data-tooltip="Vista previa">
                          <button onClick={() => setPreviewingCourse(course)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--overlay-light)'; e.currentTarget.style.color = 'var(--text-main)'; }}
                            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                          >
                            <Eye size={15} />
                          </button>
                        </span>
                        <span className="action-tooltip" data-tooltip="Editar">
                          <button onClick={() => openEdit(course)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--overlay-light)'; e.currentTarget.style.color = 'var(--text-main)'; }}
                            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                          >
                            <Edit2 size={15} />
                          </button>
                        </span>
                        <span className="action-tooltip" data-tooltip={course.status === 'Publicado' ? 'Despublicar' : 'Publicar'}>
                          <button onClick={() => handleToggleStatus(course.id)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--overlay-light)'; e.currentTarget.style.color = 'var(--text-main)'; }}
                            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                          >
                            <Upload size={15} />
                          </button>
                        </span>
                        <span className="action-tooltip" data-tooltip="Eliminar">
                          <button onClick={() => setDeletingCourseId(course.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.1)'; }}
                            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>

          {filtered.length === 0 && (
            <div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No se encontraron cursos con los filtros aplicados.
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
          {paginatedCourses.map(course => {
            const sc = statusColors[course.status];
            const isDeleting = deletingCourseId === course.id;

            if (isDeleting) {
              return (
                <div key={course.id} className="glass-panel" style={{ borderRadius: '16px', padding: '24px', backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.4)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', minHeight: '280px', transition: 'all 0.3s' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
                    <Trash2 size={24} color="#ef4444" />
                  </div>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 8px 0', color: '#fff' }}>¿Eliminar este curso?</h3>
                  <p style={{ fontSize: '12px', color: '#fca5a5', margin: '0 0 20px 0', lineHeight: '1.5' }}>¿Estás seguro de querer eliminar el curso &ldquo;{course.title}&rdquo;? Esta acción no se puede deshacer.</p>
                  <div style={{ display: 'flex', gap: '10px', width: '100%' }}>
                    <button onClick={() => setDeletingCourseId(null)} style={{ flex: 1, padding: '10px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.15)'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)'}
                    >
                      Cancelar
                    </button>
                    <button onClick={() => handleDelete(course.id)} style={{ flex: 1, padding: '10px', borderRadius: '8px', backgroundColor: '#ef4444', border: 'none', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = '#dc2626'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = '#ef4444'}
                    >
                      Sí, eliminar
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={course.id} className="glass-panel" style={{ borderRadius: '16px', padding: '24px', border: '1px solid var(--overlay-light)', position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(var(--primary-rgb), 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {(() => {
                      if (course.icon === 'GraduationCap') return <GraduationCap size={20} color="var(--primary)" />;
                      if (course.icon === 'TrendingUp') return <TrendingUp size={20} color="var(--primary)" />;
                      if (course.icon === 'BarChart2') return <BarChart2 size={20} color="var(--primary)" />;
                      if (course.icon === 'BookOpen') return <BookOpen size={20} color="var(--primary)" />;
                      if (course.icon === 'Shield') return <Shield size={20} color="var(--primary)" />;
                      if (course.icon === 'Award') return <Award size={20} color="var(--primary)" />;
                      return <BookOpen size={20} color="var(--primary)" />;
                    })()}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span className="action-tooltip" data-tooltip="Vista previa">
                      <button onClick={() => setPreviewingCourse(course)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--overlay-light)'; e.currentTarget.style.color = 'var(--text-main)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                      >
                        <Eye size={15} />
                      </button>
                    </span>
                    <span className="action-tooltip" data-tooltip="Editar">
                      <button onClick={() => openEdit(course)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--overlay-light)'; e.currentTarget.style.color = 'var(--text-main)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                      >
                        <Edit2 size={15} />
                      </button>
                    </span>
                    <span className="action-tooltip" data-tooltip={course.status === 'Publicado' ? 'Despublicar' : 'Publicar'}>
                      <button onClick={() => handleToggleStatus(course.id)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--overlay-light)'; e.currentTarget.style.color = 'var(--text-main)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                      >
                        <Upload size={15} />
                      </button>
                    </span>
                    <span className="action-tooltip" data-tooltip="Eliminar">
                      <button onClick={() => setDeletingCourseId(course.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '6px', borderRadius: '6px', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(239,68,68,0.1)'; }}
                        onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </span>
                  </div>
                </div>
                {course.itemType === 'event' ? (
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '9.5px',
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    backgroundColor: 'rgba(34, 197, 94, 0.15)',
                    color: '#4ade80',
                    border: '1px solid rgba(74, 222, 128, 0.55)',
                    boxShadow: '0 0 10px rgba(74, 222, 128, 0.15)',
                    marginBottom: '10px',
                    width: 'fit-content'
                  }}>
                    <Video size={10} strokeWidth={2.4} /> EVENTO EN VIVO
                  </div>
                ) : (
                  <div style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '9.5px',
                    fontWeight: 800,
                    letterSpacing: '0.07em',
                    backgroundColor: 'var(--primary-tint)',
                    color: 'var(--primary-text)',
                    border: '1px solid var(--primary-border)',
                    boxShadow: '0 0 10px var(--primary-glow)',
                    marginBottom: '10px',
                    width: 'fit-content'
                  }}>
                    <BookOpen size={10} strokeWidth={2.4} /> CURSO ASÍNCRONO
                  </div>
                )}
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0', color: 'var(--text-main)' }}>{course.title}</h3>
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 16px 0' }}>{course.instructor}</p>
                
                <div className="admin-course-meta-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Inscritos</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
                      <Users size={12} color="var(--text-muted)" /> {course.students.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Rating</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
                      <Star size={12} fill="#f59e0b" color="#f59e0b" /> {course.rating > 0 ? course.rating : 'N/A'}
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
                      <Banknote size={12} color="var(--primary)" /> Precio
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--primary)' }}>{formatCoursePrice(course.price)}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Modalidad</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{course.itemType === 'event' ? 'En Vivo (Zoom)' : course.category}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid var(--overlay-light)', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: sc.bg, color: sc.color, padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600 }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: sc.dot }} />
                    {course.status}
                  </span>
                  {course.itemType === 'event' ? (
                    <button
                      type="button"
                      onClick={() => setAttendeesEventId(prev => (prev === course.id ? null : course.id))}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '5px 10px',
                        borderRadius: '7px',
                        border: attendeesEventId === course.id ? '1px solid rgba(74, 222, 128, 0.6)' : '1px solid var(--primary-border)',
                        backgroundColor: attendeesEventId === course.id ? 'rgba(34, 197, 94, 0.16)' : 'var(--primary-tint)',
                        color: attendeesEventId === course.id ? '#4ade80' : 'var(--primary-text)',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Users size={12} /> Inscritos ({communityService.getEventRegistrations(course.id).length})
                    </button>
                  ) : (
                    <span style={{ fontSize: '11px', color: 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {`${course.modules} mód. · ${course.duration}`}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ gridColumn: '1 / -1', padding: '48px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px', backgroundColor: 'var(--overlay-light)', borderRadius: '16px', border: '1px dashed var(--overlay-medium)' }}>
              No se encontraron cursos con los filtros aplicados.
            </div>
          )}
        </div>
      )}

      {/* Inline Attendees Panel for Selected Event (No Modal Popup) */}
      {attendeesEventId !== null && (() => {
        const targetEvent = courses.find(c => c.id === attendeesEventId);
        if (!targetEvent) return null;
        const regs = communityService.getEventRegistrations(targetEvent.id);
        return (
          <div className="glass-panel" style={{ marginTop: '24px', padding: '24px', borderRadius: '16px', border: '1px solid rgba(74, 222, 128, 0.35)', backgroundColor: 'var(--bg-card)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div>
                <div style={{ fontSize: '10px', fontWeight: 800, color: '#4ade80', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '4px' }}>
                  LISTA DE INSCRITOS DESDE EL CALENDARIO
                </div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-main)' }}>
                  {targetEvent.title} ({regs.length} {regs.length === 1 ? 'inscrito' : 'inscritos'})
                </h3>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  disabled={regs.length === 0}
                  onClick={() => communityService.exportRegistrationsCsv(targetEvent.title, regs)}
                  className="btn-primary"
                  style={{ padding: '8px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px', border: 'none', cursor: regs.length === 0 ? 'not-allowed' : 'pointer', opacity: regs.length === 0 ? 0.5 : 1 }}
                >
                  <Download size={14} /> Exportar CSV
                </button>
                <button
                  type="button"
                  onClick={() => setAttendeesEventId(null)}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--text-muted)', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cerrar
                </button>
              </div>
            </div>

            {regs.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)', backgroundColor: 'var(--overlay-light)', borderRadius: '10px' }}>
                Aún no hay miembros inscritos desde el calendario para este evento.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-dim)', fontSize: '11px', textTransform: 'uppercase' }}>
                      <th style={{ padding: '10px 12px' }}>Miembro</th>
                      <th style={{ padding: '10px 12px' }}>Correo Electrónico</th>
                      <th style={{ padding: '10px 12px' }}>Fecha de Inscripción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regs.map(r => (
                      <tr key={r.id} style={{ borderBottom: '1px solid var(--overlay-light)' }}>
                        <td style={{ padding: '10px 12px', fontWeight: 600, color: 'var(--text-main)' }}>{r.userName}</td>
                        <td style={{ padding: '10px 12px', color: 'var(--text-muted)' }}>{r.userEmail}</td>
                        <td style={{ padding: '10px 12px', color: 'var(--text-dim)', fontSize: '12px' }}>
                          {new Date(r.registeredAt).toLocaleString('es-PE')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* Pagination footer */}
      <div className="app-pagination-bar" style={{ marginTop: '24px', padding: '14px 20px', backgroundColor: 'var(--overlay-light)', borderRadius: '14px', border: '1px solid var(--overlay-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>{paginatedCourses.length} / {filtered.length}</span>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
            className="app-pagination-btn"
            style={{ minWidth: '28px', height: '28px' }}
          >
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
            <button
              key={p}
              type="button"
              onClick={() => setCurrentPage(p)}
              className={`app-pagination-btn ${p === safePage ? 'active' : ''}`}
              style={{ minWidth: '28px', height: '28px' }}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
            className="app-pagination-btn"
            style={{ minWidth: '28px', height: '28px' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
        </>
      )}
      {/* Create/Edit Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}
          onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}
        >
          <div className="glass-panel" style={{ backgroundColor: 'var(--bg-card)', borderRadius: '20px', padding: 'clamp(22px, 5vw, 40px)', width: '480px', maxWidth: '92vw', maxHeight: '90vh', overflowY: 'auto', border: '1px solid var(--border-color)', position: 'relative' }}>
            <button onClick={() => setShowModal(false)} style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={20} />
            </button>
            <h3 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '20px' }}>
              {editCourse 
                ? (form.itemType === 'event' ? 'Editar Evento en Vivo' : 'Editar Curso') 
                : (form.itemType === 'event' ? 'Nuevo Evento / Masterclass' : 'Nuevo Curso')}
            </h3>

            {/* Selector de Tipo: Curso vs Evento */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
                Tipo de Publicación
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', backgroundColor: 'var(--overlay-light)', padding: '4px', borderRadius: '10px' }}>
                <button
                  type="button"
                  onClick={() => setForm(p => ({ ...p, itemType: 'course' }))}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: form.itemType === 'course' ? '1px solid var(--primary-border)' : '1px solid transparent',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    backgroundColor: form.itemType === 'course' ? 'var(--primary-tint)' : 'transparent',
                    color: form.itemType === 'course' ? 'var(--primary-text)' : 'var(--text-muted)',
                    boxShadow: form.itemType === 'course' ? '0 0 12px var(--primary-glow)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <BookOpen size={14} strokeWidth={2.2} /> Curso Asíncrono
                </button>
                <button
                  type="button"
                  onClick={() => setForm(p => ({ ...p, itemType: 'event' }))}
                  style={{
                    padding: '10px',
                    borderRadius: '8px',
                    border: form.itemType === 'event' ? '1px solid rgba(74, 222, 128, 0.6)' : '1px solid transparent',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    backgroundColor: form.itemType === 'event' ? 'rgba(34, 197, 94, 0.18)' : 'transparent',
                    color: form.itemType === 'event' ? '#4ade80' : 'var(--text-muted)',
                    boxShadow: form.itemType === 'event' ? '0 0 12px rgba(74, 222, 128, 0.2)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <Video size={14} strokeWidth={2.2} /> Evento en Vivo
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Common Fields */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {form.itemType === 'event' ? 'Título del Evento / Webinar' : 'Título del Curso'}
                </label>
                <input
                  type="text"
                  placeholder={form.itemType === 'event' ? 'Ej. Masterclass Internacional de Compliance 2026' : 'Ej. Especialista en Compliance'}
                  value={form.title}
                  onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                  style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Descripción
                </label>
                <input
                  type="text"
                  placeholder="Breve resumen o descripción..."
                  value={form.description}
                  onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                  style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                />
              </div>

              <div className="resp-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    {form.itemType === 'event' ? 'Ponente / Expositor' : 'Instructor'}
                  </label>
                  <input
                    type="text"
                    placeholder="Nombre del instructor o ponente"
                    value={form.instructor}
                    onChange={e => setForm(prev => ({ ...prev, instructor: e.target.value }))}
                    style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    <Banknote size={12} color="var(--primary)" /> Precio
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. $49 o Gratis"
                    value={form.price}
                    onChange={e => setForm(prev => ({ ...prev, price: e.target.value }))}
                    style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                  />
                </div>
              </div>

              {/* Conditional Course vs Event Fields */}
              {form.itemType === 'event' ? (
                <>
                  <div className="resp-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#ef4444', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
                        <Calendar size={12} /> Fecha y Hora
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 20 Noviembre, 19:00 hrs"
                        value={form.eventDate}
                        onChange={e => setForm(prev => ({ ...prev, eventDate: e.target.value }))}
                        style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        Duración Estimada
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 2h 30m"
                        value={form.duration}
                        onChange={e => setForm(prev => ({ ...prev, duration: e.target.value }))}
                        style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      <Link2 size={12} color="var(--primary)" /> Enlace de Transmisión (Zoom / Meet)
                    </label>
                    <input
                      type="text"
                      placeholder="https://zoom.us/j/... o Google Meet"
                      value={form.eventLink}
                      onChange={e => setForm(prev => ({ ...prev, eventLink: e.target.value }))}
                      style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                    />
                  </div>
                </>
              ) : (
                <div className="resp-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Duración Total</label>
                    <input
                      type="text"
                      placeholder="Ej. 28h 00m"
                      value={form.duration}
                      onChange={e => setForm(prev => ({ ...prev, duration: e.target.value }))}
                      style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>N° de Módulos</label>
                    <input
                      type="number"
                      placeholder="Ej. 8"
                      value={form.modules}
                      onChange={e => setForm(prev => ({ ...prev, modules: e.target.value }))}
                      style={{ width: '100%', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 14px', color: 'var(--text-main)', fontSize: '13px', outline: 'none' }}
                    />
                  </div>
                </div>
              )}

              <div className="resp-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Categoría</label>
                  <CustomSelect
                    value={form.category}
                    onChange={(val) => setForm(p => ({ ...p, category: val }))}
                    style={{ width: '100%', minWidth: '100%' }}
                    options={['Finanzas', 'Arbitraje', 'Legal', 'Seguridad'].map(c => ({ value: c, label: c }))}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Estado</label>
                  <CustomSelect
                    value={form.status}
                    onChange={(val) => setForm(p => ({ ...p, status: val as Course['status'] }))}
                    style={{ width: '100%', minWidth: '100%' }}
                    options={['Publicado', 'Borrador', 'Archivado'].map(s => ({ value: s, label: s }))}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '32px' }}>
              <button onClick={() => setShowModal(false)} style={{ flex: 1, padding: '14px', borderRadius: '10px', backgroundColor: 'transparent', border: '2px solid var(--text-main)', color: 'var(--text-main)', fontSize: '14px', fontWeight: 800, cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.05em', transition: 'all 0.2s' }}>
                Cancelar
              </button>
              <button onClick={handleSave} style={{ flex: 1, padding: '14px', borderRadius: '10px', backgroundColor: 'var(--text-main)', color: 'var(--bg-card)', border: 'none', fontSize: '14px', fontWeight: 800, cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: 'all 0.2s', boxShadow: '0 8px 20px rgba(0,0,0,0.3)' }}>
                {editCourse ? 'Guardar Cambios' : (form.itemType === 'event' ? 'Publicar Evento' : 'Crear Curso')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Click outside to close menu */}
      {openMenu !== null && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setOpenMenu(null)} />
      )}

      {previewingCourse && (
        <CoursePreviewModal
          course={previewingCourse}
          onClose={() => setPreviewingCourse(null)}
        />
      )}
    </div>
  );
};
