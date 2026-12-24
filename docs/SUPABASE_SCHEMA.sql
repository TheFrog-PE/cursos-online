-- ==============================================================================
-- INSTITUTO PERUANO DE COMPLIANCE (IPC) — ESQUEMA DE BASE DE DATOS SUPABASE
-- Archivo: docs/SUPABASE_SCHEMA.sql
-- Propósito: Despliegue DDL completo, RLS, Triggers y Storage para Blueprint A ($0)
-- Compatibilidad: Supabase PostgreSQL 15+ / PostgREST 11+
-- ==============================================================================

-- 1. HABILITACIÓN DE EXTENSIONES CRÍTICAS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. TABLA: profiles (Perfiles vinculados al sistema de autenticación)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('ADMIN', 'EDITOR', 'STUDENT')),
  status TEXT DEFAULT 'Activo',
  last_activity TEXT DEFAULT 'Hoy',
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices de búsqueda y optimización
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Función auxiliar SECURITY DEFINER para validar roles administrativos sin recursión RLS
CREATE OR REPLACE FUNCTION public.is_admin_or_editor()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('ADMIN', 'EDITOR')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Configuración de Seguridad RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de perfiles para usuarios autenticados y anon" ON public.profiles;
CREATE POLICY "Lectura de perfiles para usuarios autenticados y anon"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Los usuarios pueden actualizar su propio perfil" ON public.profiles;
CREATE POLICY "Los usuarios pueden actualizar su propio perfil"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS "Inserción de perfiles por sistema y auth" ON public.profiles;
CREATE POLICY "Inserción de perfiles por sistema y auth"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'STUDENT');

-- ------------------------------------------------------------------------------
-- TRIGGER: Creación automática de Perfil al registrarse en auth.users
-- Asigna rol ADMIN/EDITOR únicamente a la lista blanca exacta de cuentas institucionales,
-- evitando escalación de privilegios por prefijo de correo (ej. admin123@gmail.com).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, role, status, last_activity)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1)
    ),
    NEW.email,
    CASE
      WHEN LOWER(NEW.email) IN ('admin@ipdcompliance.com', 'admin@demo.ipdcompliance') THEN 'ADMIN'
      WHEN LOWER(NEW.email) IN ('editor@ipdcompliance.com', 'editor@demo.ipdcompliance') THEN 'EDITOR'
      ELSE 'STUDENT'
    END,
    'Activo',
    'Hoy'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(EXCLUDED.name, public.profiles.name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- SINCRONIZACIÓN RETROACTIVA (BACKFILL): Perfiles para usuarios preexistentes
-- Garantiza sincronización de cuentas preexistentes en auth.users de forma idempotente.
-- ------------------------------------------------------------------------------
INSERT INTO public.profiles (id, name, email, role, status, last_activity)
SELECT 
  id,
  COALESCE(raw_user_meta_data->>'name', split_part(email, '@', 1)),
  email,
  CASE 
    WHEN LOWER(email) IN ('admin@ipdcompliance.com', 'admin@demo.ipdcompliance') THEN 'ADMIN' 
    WHEN LOWER(email) IN ('editor@ipdcompliance.com', 'editor@demo.ipdcompliance') THEN 'EDITOR' 
    ELSE 'STUDENT' 
  END,
  'Activo',
  'Hoy'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- 3. TABLA: payments (Comprobantes y Registro de Pagos de Cursos)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_title TEXT NOT NULL DEFAULT 'Especialista en Compliance',
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  voucher_url TEXT,
  status TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (status IN ('PENDIENTE', 'APROBADO', 'RECHAZADO')),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON public.payments(created_at DESC);

-- RLS para payments
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de pagos" ON public.payments;
CREATE POLICY "Lectura de pagos"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Inserción de pagos" ON public.payments;
CREATE POLICY "Inserción de pagos"
  ON public.payments FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'PENDIENTE');

DROP POLICY IF EXISTS "Actualización de pagos por administradores" ON public.payments;
CREATE POLICY "Actualización de pagos por administradores"
  ON public.payments FOR UPDATE
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- ==============================================================================
-- 4. TABLA: tickets (Mesa de Ayuda y Soporte Técnico)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  image TEXT,
  status TEXT NOT NULL DEFAULT 'ABIERTO' CHECK (status IN ('ABIERTO', 'RESUELTO')),
  date TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON public.tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON public.tickets(created_at DESC);

-- RLS para tickets
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de tickets" ON public.tickets;
CREATE POLICY "Lectura de tickets"
  ON public.tickets FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Creación de tickets" ON public.tickets;
CREATE POLICY "Creación de tickets"
  ON public.tickets FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Actualización de tickets" ON public.tickets;
CREATE POLICY "Actualización de tickets"
  ON public.tickets FOR UPDATE
  USING (true);

-- ==============================================================================
-- 5. TABLA: ticket_messages (Mensajes y Conversaciones en Tickets)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sender TEXT NOT NULL DEFAULT 'Soporte',
  dev_name TEXT,
  text TEXT NOT NULL,
  image TEXT,
  date TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id ON public.ticket_messages(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_created_at ON public.ticket_messages(created_at ASC);

-- RLS para ticket_messages
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de mensajes de tickets" ON public.ticket_messages;
CREATE POLICY "Lectura de mensajes de tickets"
  ON public.ticket_messages FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Inserción de mensajes de tickets" ON public.ticket_messages;
CREATE POLICY "Inserción de mensajes de tickets"
  ON public.ticket_messages FOR INSERT
  WITH CHECK (true);

-- ==============================================================================
-- 6. TABLA: user_progress (Progreso de Lecciones por Estudiante)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.user_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL,
  lesson_key TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT user_progress_unique UNIQUE (user_id, course_id, lesson_key)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_user_progress_lookup ON public.user_progress(user_id, course_id);

-- RLS para user_progress
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de progreso" ON public.user_progress;
CREATE POLICY "Lectura de progreso"
  ON public.user_progress FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Gestión integral de progreso (ALL)" ON public.user_progress;
CREATE POLICY "Gestión integral de progreso (ALL)"
  ON public.user_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ==============================================================================
-- 7. TABLA: benefits (Beneficios y Cupones de Descuento del Club de Miembros)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.benefits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  partner TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Educación',
  discount_label TEXT NOT NULL DEFAULT 'DESCUENTO',
  coupon_code TEXT NOT NULL,
  description TEXT,
  terms TEXT,
  valid_until DATE,
  redeem_url TEXT,
  status TEXT NOT NULL DEFAULT 'Activo' CHECK (status IN ('Activo', 'Pausado')),
  featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_benefits_status ON public.benefits(status);
CREATE INDEX IF NOT EXISTS idx_benefits_category ON public.benefits(category);

ALTER TABLE public.benefits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de beneficios activos" ON public.benefits;
CREATE POLICY "Lectura de beneficios activos"
  ON public.benefits FOR SELECT
  USING (status = 'Activo' OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Gestión de beneficios por admin y editor" ON public.benefits;
CREATE POLICY "Gestión de beneficios por admin y editor"
  ON public.benefits FOR ALL
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- ==============================================================================
-- 8. TABLA: event_registrations (Inscripciones desde el Calendario de Eventos)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  registered_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT event_registrations_unique UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_registrations_event ON public.event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_user ON public.event_registrations(user_id);

ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de inscripciones a eventos" ON public.event_registrations;
CREATE POLICY "Lectura de inscripciones a eventos"
  ON public.event_registrations FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Inscripción propia a eventos" ON public.event_registrations;
CREATE POLICY "Inscripción propia a eventos"
  ON public.event_registrations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Cancelación propia de inscripción" ON public.event_registrations;
CREATE POLICY "Cancelación propia de inscripción"
  ON public.event_registrations FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

-- ==============================================================================
-- 9. CONFIGURACIÓN DE STORAGE BUCKETS (Públicos para Demos)
-- ==============================================================================
-- Creación e inicialización de buckets requeridos por el frontend
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('payment-files', 'payment-files', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('support-files', 'support-files', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET 
  public = true,
  file_size_limit = 5242880;

-- Políticas de acceso para storage.objects
DROP POLICY IF EXISTS "Lectura pública de comprobantes de pago" ON storage.objects;
CREATE POLICY "Lectura pública de comprobantes de pago"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-files');

DROP POLICY IF EXISTS "Subida pública de comprobantes de pago" ON storage.objects;
CREATE POLICY "Subida pública de comprobantes de pago"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'payment-files');

DROP POLICY IF EXISTS "Lectura pública de archivos de soporte" ON storage.objects;
CREATE POLICY "Lectura pública de archivos de soporte"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'support-files');

DROP POLICY IF EXISTS "Subida pública de archivos de soporte" ON storage.objects;
CREATE POLICY "Subida pública de archivos de soporte"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'support-files');

-- ==============================================================================
-- 8. DATOS SEMILLA PARA DEMOSTRACIÓN EMPRESARIAL (Opcional / Inicial)
-- ==============================================================================
-- NOTA: Para asociar perfiles a usuarios reales de auth.users, se recomienda
-- crear primero los usuarios en Supabase Auth Dashboard o la pantalla de Login:
-- 1. admin@ipdcompliance.com (Contraseña: 123456)
-- 2. editor@ipdcompliance.com (Contraseña: 123456)
-- 3. estudiante@ipdcompliance.com (Contraseña: 123456)
-- El trigger 'on_auth_user_created' creará los perfiles con roles automáticamente.


-- ==============================================================================
-- 7. FASE 1 MULTI-EDU: TABLAS CLOUD ADICIONALES (WHITE-LABEL, CLUB, Q&A, QUIZ, CERTS, AUDIT)
-- ==============================================================================

-- 7.1 Configuración de marca e interruptores de módulos por institución
CREATE TABLE IF NOT EXISTS public.brand_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  name TEXT NOT NULL DEFAULT 'Instituto Peruano de Compliance',
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#004EBB',
  institution_category TEXT,
  is_configured BOOLEAN NOT NULL DEFAULT FALSE,
  modules_config JSONB NOT NULL DEFAULT '{"benefits":true,"events":true,"typing":true,"payments":true,"engagement":true}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.brand_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica de brand_settings" ON public.brand_settings;
CREATE POLICY "Lectura publica de brand_settings"
  ON public.brand_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Solo admin o editor actualiza brand_settings" ON public.brand_settings;
CREATE POLICY "Solo admin o editor actualiza brand_settings"
  ON public.brand_settings FOR ALL
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- 7.2 Catálogo unificado de Cursos y Eventos
CREATE TABLE IF NOT EXISTS public.courses (
  id BIGINT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Legal',
  instructor TEXT NOT NULL DEFAULT 'Equipo Académico',
  students INTEGER NOT NULL DEFAULT 0,
  duration TEXT NOT NULL DEFAULT '10h 00m',
  rating NUMERIC(3,1) NOT NULL DEFAULT 5.0,
  status TEXT NOT NULL DEFAULT 'Borrador' CHECK (status IN ('Publicado', 'Borrador', 'Archivado')),
  price TEXT NOT NULL DEFAULT '0.00',
  modules INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  description_top TEXT,
  description_bottom TEXT,
  icon TEXT,
  thumbnail TEXT,
  topics_json JSONB,
  modules_json JSONB,
  is_coming_soon BOOLEAN NOT NULL DEFAULT FALSE,
  item_type TEXT NOT NULL DEFAULT 'course' CHECK (item_type IN ('course', 'event')),
  event_date TEXT,
  event_link TEXT,
  location TEXT,
  deleted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de cursos publicados" ON public.courses;
CREATE POLICY "Lectura de cursos publicados"
  ON public.courses FOR SELECT
  USING (status = 'Publicado' OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Admin o editor gestiona cursos" ON public.courses;
CREATE POLICY "Admin o editor gestiona cursos"
  ON public.courses FOR ALL
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- 7.3 Beneficios y Cupones del Club de Miembros
CREATE TABLE IF NOT EXISTS public.benefits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  partner TEXT NOT NULL,
  category TEXT NOT NULL,
  discount_label TEXT NOT NULL,
  coupon_code TEXT NOT NULL,
  description TEXT NOT NULL,
  valid_until TEXT,
  redeem_url TEXT,
  terms TEXT,
  status TEXT NOT NULL DEFAULT 'Activo' CHECK (status IN ('Activo', 'Pausado')),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.benefits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de beneficios activos" ON public.benefits;
CREATE POLICY "Lectura de beneficios activos"
  ON public.benefits FOR SELECT
  USING (status = 'Activo' OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Admin o editor gestiona beneficios" ON public.benefits;
CREATE POLICY "Admin o editor gestiona beneficios"
  ON public.benefits FOR ALL
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- 7.4 Inscripciones a Eventos en 1 clic
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id TEXT PRIMARY KEY,
  event_id BIGINT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  registered_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(event_id, user_email)
);

ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios ven sus inscripciones y admins todas" ON public.event_registrations;
CREATE POLICY "Usuarios ven sus inscripciones y admins todas"
  ON public.event_registrations FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Usuarios gestionan su propia inscripcion" ON public.event_registrations;
CREATE POLICY "Usuarios gestionan su propia inscripcion"
  ON public.event_registrations FOR ALL
  USING (auth.uid() = user_id OR public.is_admin_or_editor())
  WITH CHECK (auth.uid() = user_id OR public.is_admin_or_editor());

-- 7.5 Comentarios / Preguntas y Reseñas de Cursos
CREATE TABLE IF NOT EXISTS public.course_comments (
  id TEXT PRIMARY KEY,
  course_id BIGINT NOT NULL,
  lesson_key TEXT NOT NULL DEFAULT 'general',
  lesson_label TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL DEFAULT 'STUDENT',
  content TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  replies JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.course_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de comentarios para autenticados" ON public.course_comments;
CREATE POLICY "Lectura de comentarios para autenticados"
  ON public.course_comments FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Autenticados publican y moderadores editan comentarios" ON public.course_comments;
CREATE POLICY "Autenticados publican y moderadores editan comentarios"
  ON public.course_comments FOR ALL
  USING (auth.uid() = user_id OR public.is_admin_or_editor())
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE TABLE IF NOT EXISTS public.course_reviews (
  id TEXT PRIMARY KEY,
  course_id BIGINT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_title TEXT,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(course_id, user_id)
);

ALTER TABLE public.course_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica de resenas" ON public.course_reviews;
CREATE POLICY "Lectura publica de resenas"
  ON public.course_reviews FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Usuarios gestionan su resena y moderadores eliminan" ON public.course_reviews;
CREATE POLICY "Usuarios gestionan su resena y moderadores eliminan"
  ON public.course_reviews FOR ALL
  USING (auth.uid() = user_id OR public.is_admin_or_editor())
  WITH CHECK (auth.uid() = user_id OR public.is_admin_or_editor());

-- 7.6 Certificados Verificables con QR (Fase 3)
CREATE TABLE IF NOT EXISTS public.certificates (
  verification_code TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  course_id BIGINT NOT NULL,
  course_title TEXT NOT NULL,
  institution_name TEXT NOT NULL,
  issued_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  score NUMERIC(5,2)
);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Verificacion publica de certificados por codigo" ON public.certificates;
CREATE POLICY "Verificacion publica de certificados por codigo"
  ON public.certificates FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Emision de certificados por usuario o admin" ON public.certificates;
CREATE POLICY "Emision de certificados por usuario o admin"
  ON public.certificates FOR INSERT
  WITH CHECK (auth.uid() = user_id OR public.is_admin_or_editor());

-- 7.7 Evaluaciones / Intentos de Quiz (Fase 4)
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id TEXT PRIMARY KEY,
  course_id BIGINT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios ven sus intentos y docentes todos" ON public.quiz_attempts;
CREATE POLICY "Usuarios ven sus intentos y docentes todos"
  ON public.quiz_attempts FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Usuarios registran sus intentos" ON public.quiz_attempts;
CREATE POLICY "Usuarios registran sus intentos"
  ON public.quiz_attempts FOR INSERT
  WITH CHECK (auth.uid() = user_id OR public.is_admin_or_editor());

-- 7.8 Registro de Auditoría (Fase 2 - ISO 27001)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Solo administradores ven audit_logs" ON public.audit_logs;
CREATE POLICY "Solo administradores ven audit_logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin_or_editor());

DROP POLICY IF EXISTS "Autenticados registran eventos de auditoria" ON public.audit_logs;
CREATE POLICY "Autenticados registran eventos de auditoria"
  ON public.audit_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- 7.9 Bucket de Storage para logos y miniaturas comprimidas
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('media', 'media', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Lectura publica de bucket media" ON storage.objects;
CREATE POLICY "Lectura publica de bucket media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'media');

DROP POLICY IF EXISTS "Admin o editor sube archivos en media" ON storage.objects;
CREATE POLICY "Admin o editor sube archivos en media"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'media' AND public.is_admin_or_editor());


-- ==============================================================================
-- MODO INSTITUCIÓN EDUCATIVA: Salones, Miembros/Docentes, Asistencia y Agenda
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.classrooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('Inicial', 'Primaria', 'Secundaria', 'Superior')),
  grade TEXT NOT NULL,
  section TEXT NOT NULL,
  academic_year TEXT NOT NULL DEFAULT '2026',
  tutor_name TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.classroom_members (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('STUDENT', 'TEACHER', 'TUTOR')),
  subject TEXT,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.classroom_attendance (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  student_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PRESENTE', 'TARDANZA', 'FALTA', 'JUSTIFICADA')),
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.classroom_agenda (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ANOTACION', 'TAREA', 'FELICITACION', 'LLAMADO_ATENCION')),
  severity TEXT CHECK (severity IN ('LEVE', 'MODERADO', 'GRAVE')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  author_name TEXT NOT NULL,
  parent_seen BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_classroom_members_cid ON public.classroom_members(classroom_id);
CREATE INDEX IF NOT EXISTS idx_classroom_attendance_cid_date ON public.classroom_attendance(classroom_id, date);
CREATE INDEX IF NOT EXISTS idx_classroom_agenda_cid ON public.classroom_agenda(classroom_id);

ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_agenda ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura salones autenticados" ON public.classrooms;
CREATE POLICY "Lectura salones autenticados" ON public.classrooms FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Gestión salones admin/docente" ON public.classrooms;
CREATE POLICY "Gestión salones admin/docente" ON public.classrooms FOR ALL USING (public.is_admin_or_editor()) WITH CHECK (public.is_admin_or_editor());

DROP POLICY IF EXISTS "Lectura miembros salon" ON public.classroom_members;
CREATE POLICY "Lectura miembros salon" ON public.classroom_members FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Gestión miembros salon" ON public.classroom_members;
CREATE POLICY "Gestión miembros salon" ON public.classroom_members FOR ALL USING (public.is_admin_or_editor()) WITH CHECK (public.is_admin_or_editor());

DROP POLICY IF EXISTS "Lectura asistencia salon" ON public.classroom_attendance;
CREATE POLICY "Lectura asistencia salon" ON public.classroom_attendance FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Gestión asistencia salon" ON public.classroom_attendance;
CREATE POLICY "Gestión asistencia salon" ON public.classroom_attendance FOR ALL USING (public.is_admin_or_editor()) WITH CHECK (public.is_admin_or_editor());

DROP POLICY IF EXISTS "Lectura agenda salon" ON public.classroom_agenda;
CREATE POLICY "Lectura agenda salon" ON public.classroom_agenda FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Gestión agenda salon" ON public.classroom_agenda;
CREATE POLICY "Gestión agenda salon" ON public.classroom_agenda FOR ALL USING (public.is_admin_or_editor()) WITH CHECK (public.is_admin_or_editor());


-- ==============================================================================
-- MODO INSTITUCIÓN EDUCATIVA (FASE 2): Evaluaciones STEM y Entregas
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.classroom_assessments (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL,
  due_date DATE NOT NULL,
  pdf_url TEXT,
  attachment_image TEXT,
  author_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.classroom_submissions (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.classroom_assessments(id) ON DELETE CASCADE,
  classroom_id TEXT NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  answer_text TEXT NOT NULL,
  sketch_image TEXT,
  grade NUMERIC(4,2),
  feedback TEXT,
  submitted_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assessments_cid ON public.classroom_assessments(classroom_id);
CREATE INDEX IF NOT EXISTS idx_submissions_aid ON public.classroom_submissions(assessment_id);

ALTER TABLE public.classroom_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura evaluaciones salon" ON public.classroom_assessments;
CREATE POLICY "Lectura evaluaciones salon" ON public.classroom_assessments FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Gestión evaluaciones admin/docente" ON public.classroom_assessments;
CREATE POLICY "Gestión evaluaciones admin/docente" ON public.classroom_assessments FOR ALL USING (public.is_admin_or_editor()) WITH CHECK (public.is_admin_or_editor());

DROP POLICY IF EXISTS "Lectura entregas evaluaciones" ON public.classroom_submissions;
CREATE POLICY "Lectura entregas evaluaciones" ON public.classroom_submissions FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Inserción entregas estudiantes" ON public.classroom_submissions;
CREATE POLICY "Inserción entregas estudiantes" ON public.classroom_submissions FOR INSERT WITH CHECK (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Calificación entregas admin/docente" ON public.classroom_submissions;
CREATE POLICY "Calificación entregas admin/docente" ON public.classroom_submissions FOR UPDATE USING (public.is_admin_or_editor());
