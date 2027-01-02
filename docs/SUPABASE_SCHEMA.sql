-- ==============================================================================
-- PLATAFORMA MULTI-EDU WHITE-LABEL ("THE FROG") — ESQUEMA SUPABASE PRODUCCIÓN
-- Archivo: docs/SUPABASE_SCHEMA.sql
-- Propósito: Despliegue DDL unificado, RLS estricto por rol, Triggers y Storage ($0)
-- Compatibilidad: Supabase PostgreSQL 15+ / PostgREST 11+
-- ==============================================================================

-- 1. EXTENSIONES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. TABLA: profiles (Perfiles vinculados a auth.users)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  last_name TEXT,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('ADMIN', 'EDITOR', 'STUDENT')),
  status TEXT NOT NULL DEFAULT 'Activo' CHECK (status IN ('Activo', 'Inactivo', 'Pendiente')),
  phone TEXT,
  country TEXT,
  dni TEXT,
  birthday TEXT,
  gender TEXT,
  avatar_url TEXT,
  privacy_accepted_at TIMESTAMPTZ,
  guardian_consent BOOLEAN NOT NULL DEFAULT FALSE,
  last_activity TEXT DEFAULT 'Hoy',
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Migraciones idempotentes para bases existentes
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dni TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS birthday TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS gender TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS privacy_accepted_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS guardian_consent BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ==============================================================================
-- 2.1 FUNCIONES AUXILIARES DE SEGURIDAD (Separación estricta ADMIN vs EDITOR)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'ADMIN'
      AND COALESCE(status, 'Activo') = 'Activo'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_editor()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'EDITOR'
      AND COALESCE(status, 'Activo') = 'Activo'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_editor()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_admin() OR public.is_editor();
$$;

CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT LOWER(email) FROM public.profiles WHERE id = auth.uid();
$$;

-- Políticas RLS de profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de perfiles para usuarios autenticados y anon" ON public.profiles;
DROP POLICY IF EXISTS "Lectura de perfil propio o admin" ON public.profiles;
CREATE POLICY "Lectura de perfil propio o admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Los usuarios pueden actualizar su propio perfil" ON public.profiles;
CREATE POLICY "Los usuarios pueden actualizar su propio perfil"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND status = (SELECT p.status FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS "Administradores gestionan todos los perfiles" ON public.profiles;
CREATE POLICY "Administradores gestionan todos los perfiles"
  ON public.profiles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Inserción de perfiles por sistema y auth" ON public.profiles;
CREATE POLICY "Inserción de perfiles por sistema y auth"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'STUDENT');

-- ------------------------------------------------------------------------------
-- TRIGGER SEGURO: Creación automática de Perfil al registrarse en auth.users
-- Solo acepta roles privilegiados desde raw_app_meta_data (solo modificable por
-- service_role / supabase.auth.admin en servidor). Los registros públicos siempre
-- obtienen rol STUDENT, salvo el primer usuario fundador si no existe ningún ADMIN.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_app_role TEXT;
  v_has_admin BOOLEAN;
  v_final_role TEXT;
BEGIN
  v_app_role := UPPER(COALESCE(NEW.raw_app_meta_data->>'role', ''));
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'ADMIN') INTO v_has_admin;

  IF v_app_role IN ('ADMIN', 'EDITOR', 'STUDENT') THEN
    v_final_role := v_app_role;
  ELSIF NOT v_has_admin THEN
    -- Si la instancia recién se despliega y no hay ningún ADMIN aún, el primer usuario registrado asume ADMIN
    v_final_role := 'ADMIN';
  ELSE
    v_final_role := 'STUDENT';
  END IF;

  INSERT INTO public.profiles (
    id,
    name,
    last_name,
    email,
    role,
    status,
    phone,
    country,
    dni,
    birthday,
    gender,
    privacy_accepted_at,
    guardian_consent,
    last_activity
  )
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1)),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'last_name'), ''),
    LOWER(TRIM(NEW.email)),
    v_final_role,
    'Activo',
    NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'country'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'dni'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'birthday'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'gender'), ''),
    CASE WHEN (NEW.raw_user_meta_data->>'privacy_accepted') = 'true' THEN timezone('utc'::text, now()) ELSE NULL END,
    COALESCE((NEW.raw_user_meta_data->>'guardian_consent')::boolean, FALSE),
    'Hoy'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(EXCLUDED.name, public.profiles.name);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RPC segura para que un ADMIN autenticado asigne rol tras crear usuario desde endpoint serverless
CREATE OR REPLACE FUNCTION public.admin_set_profile_role(target_user_id UUID, target_role TEXT)
RETURNS VOID AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acceso denegado: se requiere rol ADMIN';
  END IF;
  IF target_role NOT IN ('ADMIN', 'EDITOR', 'STUDENT') THEN
    RAISE EXCEPTION 'Rol inválido: %', target_role;
  END IF;
  UPDATE public.profiles
  SET role = target_role
  WHERE id = target_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ==============================================================================
-- 3. TABLA: brand_settings (Configuración Global White-Label y Cumplimiento Perú)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.brand_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  name TEXT NOT NULL DEFAULT 'The Frog',
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#52525B',
  background_color TEXT,
  surface_color TEXT,
  institution_category TEXT CHECK (institution_category IS NULL OR institution_category IN ('empresas', 'educativas', 'personal')),
  is_configured BOOLEAN NOT NULL DEFAULT FALSE,
  currency TEXT NOT NULL DEFAULT 'PEN' CHECK (currency IN ('PEN', 'USD')),
  bank_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  support_email TEXT,
  support_whatsapp TEXT,
  external_campus_url TEXT,
  complaints_book_url TEXT,
  privacy_policy_url TEXT,
  terms_url TEXT,
  certificate_disclaimer TEXT,
  admin_avatar_url TEXT,
  modules_config JSONB NOT NULL DEFAULT '{"benefits":true,"events":true,"typing":true,"payments":true,"engagement":true}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS background_color TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS surface_color TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'PEN';
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS bank_accounts JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS support_email TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS support_whatsapp TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS external_campus_url TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS complaints_book_url TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS privacy_policy_url TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS terms_url TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS certificate_disclaimer TEXT;
ALTER TABLE public.brand_settings ADD COLUMN IF NOT EXISTS admin_avatar_url TEXT;

ALTER TABLE public.brand_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica de brand_settings" ON public.brand_settings;
CREATE POLICY "Lectura publica de brand_settings"
  ON public.brand_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Solo admin o editor actualiza brand_settings" ON public.brand_settings;
DROP POLICY IF EXISTS "Solo ADMIN actualiza brand_settings" ON public.brand_settings;
CREATE POLICY "Solo ADMIN actualiza brand_settings"
  ON public.brand_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ==============================================================================
-- 4. TABLA: courses (Catálogo unificado de Cursos y Eventos)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.courses (
  id BIGINT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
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
  resources_json JSONB DEFAULT '[]'::jsonb,
  is_coming_soon BOOLEAN NOT NULL DEFAULT FALSE,
  item_type TEXT NOT NULL DEFAULT 'course' CHECK (item_type IN ('course', 'event')),
  event_date TEXT,
  event_link TEXT,
  location TEXT,
  deleted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS resources_json JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de cursos publicados" ON public.courses;
CREATE POLICY "Lectura de cursos publicados"
  ON public.courses FOR SELECT
  USING ((status = 'Publicado' AND deleted_at IS NULL) OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Admin o editor gestiona cursos" ON public.courses;
CREATE POLICY "Admin o editor gestiona cursos"
  ON public.courses FOR ALL
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- ==============================================================================
-- 5. TABLA: payments (Comprobantes de Depósito/Transferencia y Boleta/Factura SUNAT)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id TEXT,
  course_title TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  currency TEXT NOT NULL DEFAULT 'PEN',
  voucher_url TEXT,
  tax_document_url TEXT,
  rejection_reason TEXT,
  status TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (status IN ('PENDIENTE', 'APROBADO', 'RECHAZADO')),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS course_id TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'PEN';
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS tax_document_url TEXT;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON public.payments(created_at DESC);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de pagos" ON public.payments;
CREATE POLICY "Lectura de pagos"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Inserción de pagos" ON public.payments;
CREATE POLICY "Inserción de pagos"
  ON public.payments FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'PENDIENTE');

DROP POLICY IF EXISTS "Actualización de pagos por administradores" ON public.payments;
CREATE POLICY "Actualización de pagos por administradores"
  ON public.payments FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ==============================================================================
-- 6. TABLAS: tickets y ticket_messages (Mesa de Ayuda Privada: Dueño o ADMIN)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  image TEXT,
  status TEXT NOT NULL DEFAULT 'ABIERTO' CHECK (status IN ('ABIERTO', 'RESUELTO')),
  admin_agreed_to_close BOOLEAN NOT NULL DEFAULT FALSE,
  dev_agreed_to_close BOOLEAN NOT NULL DEFAULT FALSE,
  date TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS admin_agreed_to_close BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS dev_agreed_to_close BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON public.tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON public.tickets(created_at DESC);

ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de tickets" ON public.tickets;
CREATE POLICY "Lectura de tickets"
  ON public.tickets FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Creación de tickets" ON public.tickets;
CREATE POLICY "Creación de tickets"
  ON public.tickets FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Actualización de tickets" ON public.tickets;
CREATE POLICY "Actualización de tickets"
  ON public.tickets FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sender TEXT NOT NULL DEFAULT 'Student',
  dev_name TEXT,
  text TEXT NOT NULL,
  image TEXT,
  date TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id ON public.ticket_messages(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_created_at ON public.ticket_messages(created_at ASC);

ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de mensajes de tickets" ON public.ticket_messages;
CREATE POLICY "Lectura de mensajes de tickets"
  ON public.ticket_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tickets t
      WHERE t.id = ticket_messages.ticket_id
        AND (t.user_id = auth.uid() OR public.is_admin())
    )
  );

DROP POLICY IF EXISTS "Inserción de mensajes de tickets" ON public.ticket_messages;
CREATE POLICY "Inserción de mensajes de tickets"
  ON public.ticket_messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tickets t
      WHERE t.id = ticket_messages.ticket_id
        AND (t.user_id = auth.uid() OR public.is_admin())
    )
  );

-- ==============================================================================
-- 7. TABLA: user_progress (Progreso de Lecciones por Estudiante)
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

CREATE INDEX IF NOT EXISTS idx_user_progress_lookup ON public.user_progress(user_id, course_id);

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
-- 8. TABLA UNIFICADA: benefits (Beneficios y Cupones — ID TEXT consistente)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.benefits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  partner TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Educación',
  discount_label TEXT NOT NULL DEFAULT 'DESCUENTO',
  coupon_code TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  terms TEXT,
  valid_until TEXT,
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
DROP POLICY IF EXISTS "Admin o editor gestiona beneficios" ON public.benefits;
CREATE POLICY "Admin o editor gestiona beneficios"
  ON public.benefits FOR ALL
  USING (public.is_admin_or_editor())
  WITH CHECK (public.is_admin_or_editor());

-- ==============================================================================
-- 9. TABLA UNIFICADA: event_registrations (Inscripciones — ID TEXT consistente)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.event_registrations (
  id TEXT PRIMARY KEY,
  event_id BIGINT NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  registered_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT event_registrations_unique UNIQUE (event_id, user_email)
);

CREATE INDEX IF NOT EXISTS idx_event_registrations_event ON public.event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_user ON public.event_registrations(user_id);

ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura de inscripciones a eventos" ON public.event_registrations;
DROP POLICY IF EXISTS "Usuarios ven sus inscripciones y admins todas" ON public.event_registrations;
CREATE POLICY "Usuarios ven sus inscripciones y admins todas"
  ON public.event_registrations FOR SELECT
  USING (auth.uid() = user_id OR LOWER(user_email) = public.current_user_email() OR public.is_admin_or_editor());

DROP POLICY IF EXISTS "Inscripción propia a eventos" ON public.event_registrations;
DROP POLICY IF EXISTS "Cancelación propia de inscripción" ON public.event_registrations;
DROP POLICY IF EXISTS "Usuarios gestionan su propia inscripcion" ON public.event_registrations;
CREATE POLICY "Usuarios gestionan su propia inscripcion"
  ON public.event_registrations FOR ALL
  USING (auth.uid() = user_id OR LOWER(user_email) = public.current_user_email() OR public.is_admin_or_editor())
  WITH CHECK (auth.uid() = user_id OR LOWER(user_email) = public.current_user_email() OR public.is_admin_or_editor());

-- ==============================================================================
-- 10. TABLAS: course_comments y course_reviews (Interacción Académica)
-- ==============================================================================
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
DROP POLICY IF EXISTS "Usuarios crean sus propios comentarios" ON public.course_comments;
CREATE POLICY "Usuarios crean sus propios comentarios"
  ON public.course_comments FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Autores y moderadores actualizan o eliminan comentarios" ON public.course_comments;
CREATE POLICY "Autores y moderadores actualizan o eliminan comentarios"
  ON public.course_comments FOR UPDATE
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Trigger que impide a usuarios no moderadores alterar el texto, autor o fijado de comentarios ajenos (solo permite agregar respuestas)
CREATE OR REPLACE FUNCTION public.protect_course_comment_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_or_editor() AND (OLD.user_id IS DISTINCT FROM auth.uid()) THEN
    IF NEW.content IS DISTINCT FROM OLD.content
       OR NEW.is_pinned IS DISTINCT FROM OLD.is_pinned
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.user_name IS DISTINCT FROM OLD.user_name
       OR NEW.course_id IS DISTINCT FROM OLD.course_id THEN
      RAISE EXCEPTION 'Solo el autor o un moderador puede modificar el contenido principal del comentario.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_course_comment_fields ON public.course_comments;
CREATE TRIGGER trg_protect_course_comment_fields
  BEFORE UPDATE ON public.course_comments
  FOR EACH ROW EXECUTE FUNCTION public.protect_course_comment_fields();

DROP POLICY IF EXISTS "Autores y moderadores eliminan comentarios" ON public.course_comments;
CREATE POLICY "Autores y moderadores eliminan comentarios"
  ON public.course_comments FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin_or_editor());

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

-- ==============================================================================
-- 11. TABLAS: certificates, quiz_attempts y audit_logs
-- ==============================================================================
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
  USING (public.is_admin());

DROP POLICY IF EXISTS "Autenticados registran eventos de auditoria" ON public.audit_logs;
CREATE POLICY "Autenticados registran eventos de auditoria"
  ON public.audit_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND LOWER(actor_email) = public.current_user_email());

-- ==============================================================================
-- 12. MODO INSTITUCIÓN EDUCATIVA: Salones, Docentes, Asistencia, Agenda y STEM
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

CREATE INDEX IF NOT EXISTS idx_classroom_members_cid ON public.classroom_members(classroom_id);
CREATE INDEX IF NOT EXISTS idx_classroom_members_email ON public.classroom_members(LOWER(user_email));
CREATE INDEX IF NOT EXISTS idx_classroom_attendance_cid_date ON public.classroom_attendance(classroom_id, date);
CREATE INDEX IF NOT EXISTS idx_classroom_agenda_cid ON public.classroom_agenda(classroom_id);
CREATE INDEX IF NOT EXISTS idx_assessments_cid ON public.classroom_assessments(classroom_id);
CREATE INDEX IF NOT EXISTS idx_submissions_aid ON public.classroom_submissions(assessment_id);

-- Función de verificación de Docente asignado al salón (EDITOR solo opera en sus propios salones)
CREATE OR REPLACE FUNCTION public.is_classroom_teacher(target_classroom_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_admin() OR (
    public.is_editor() AND EXISTS (
      SELECT 1 FROM public.classroom_members cm
      WHERE cm.classroom_id = target_classroom_id
        AND LOWER(cm.user_email) = public.current_user_email()
        AND cm.role IN ('TEACHER', 'TUTOR')
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_classroom_member(target_classroom_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.classroom_members cm
    WHERE cm.classroom_id = target_classroom_id
      AND LOWER(cm.user_email) = public.current_user_email()
  );
$$;

ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_agenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_submissions ENABLE ROW LEVEL SECURITY;

-- Salones: lectura autenticados (para validar código de invitación); creación/borrado solo ADMIN; edición ADMIN o docente asignado
DROP POLICY IF EXISTS "Lectura salones autenticados" ON public.classrooms;
CREATE POLICY "Lectura salones autenticados"
  ON public.classrooms FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Gestión salones admin/docente" ON public.classrooms;
DROP POLICY IF EXISTS "Solo ADMIN gestiona estructura de salones" ON public.classrooms;
CREATE POLICY "Solo ADMIN gestiona estructura de salones"
  ON public.classrooms FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Miembros del salón: lectura solo miembros del salón o ADMIN; auto-unión de estudiante propio; gestión por ADMIN o docente del salón
DROP POLICY IF EXISTS "Lectura miembros salon" ON public.classroom_members;
CREATE POLICY "Lectura miembros salon"
  ON public.classroom_members FOR SELECT
  USING (public.is_classroom_member(classroom_id) OR LOWER(user_email) = public.current_user_email());

DROP POLICY IF EXISTS "Gestión miembros salon" ON public.classroom_members;
CREATE POLICY "Gestión miembros salon"
  ON public.classroom_members FOR ALL
  USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

DROP POLICY IF EXISTS "Estudiante se une con código a salón" ON public.classroom_members;
CREATE POLICY "Estudiante se une con código a salón"
  ON public.classroom_members FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND role = 'STUDENT'
    AND LOWER(user_email) = public.current_user_email()
  );

-- Asistencia: el estudiante SOLO lee su propia asistencia; solo ADMIN o docente asignado al salón registra/lee todas
DROP POLICY IF EXISTS "Lectura asistencia salon" ON public.classroom_attendance;
CREATE POLICY "Lectura asistencia salon"
  ON public.classroom_attendance FOR SELECT
  USING (
    public.is_classroom_teacher(classroom_id)
    OR LOWER(student_email) = public.current_user_email()
  );

DROP POLICY IF EXISTS "Gestión asistencia salon" ON public.classroom_attendance;
CREATE POLICY "Gestión asistencia salon"
  ON public.classroom_attendance FOR ALL
  USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

-- Agenda: el estudiante SOLO lee sus anotaciones o comunicados 'ALL' de su propio salón (jamás amonestaciones de otros)
DROP POLICY IF EXISTS "Lectura agenda salon" ON public.classroom_agenda;
CREATE POLICY "Lectura agenda salon"
  ON public.classroom_agenda FOR SELECT
  USING (
    public.is_classroom_teacher(classroom_id)
    OR LOWER(student_email) = public.current_user_email()
    OR (student_email = 'ALL' AND public.is_classroom_member(classroom_id))
  );

DROP POLICY IF EXISTS "Gestión agenda salon" ON public.classroom_agenda;
CREATE POLICY "Gestión agenda salon"
  ON public.classroom_agenda FOR ALL
  USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

-- Evaluaciones STEM: visibles para miembros del salón o docentes asignados
DROP POLICY IF EXISTS "Lectura evaluaciones salon" ON public.classroom_assessments;
CREATE POLICY "Lectura evaluaciones salon"
  ON public.classroom_assessments FOR SELECT
  USING (public.is_classroom_member(classroom_id) OR public.is_classroom_teacher(classroom_id));

DROP POLICY IF EXISTS "Gestión evaluaciones admin/docente" ON public.classroom_assessments;
CREATE POLICY "Gestión evaluaciones admin/docente"
  ON public.classroom_assessments FOR ALL
  USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

-- Entregas STEM: cada estudiante SOLO lee e inserta sus propias entregas; prohibido ver notas ajenas
DROP POLICY IF EXISTS "Lectura entregas evaluaciones" ON public.classroom_submissions;
CREATE POLICY "Lectura entregas evaluaciones"
  ON public.classroom_submissions FOR SELECT
  USING (
    public.is_classroom_teacher(classroom_id)
    OR LOWER(student_email) = public.current_user_email()
  );

DROP POLICY IF EXISTS "Inserción entregas estudiantes" ON public.classroom_submissions;
CREATE POLICY "Inserción entregas estudiantes"
  ON public.classroom_submissions FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND LOWER(student_email) = public.current_user_email()
    AND public.is_classroom_member(classroom_id)
  );

DROP POLICY IF EXISTS "Calificación entregas admin/docente" ON public.classroom_submissions;
CREATE POLICY "Calificación entregas admin/docente"
  ON public.classroom_submissions FOR UPDATE
  USING (public.is_classroom_teacher(classroom_id))
  WITH CHECK (public.is_classroom_teacher(classroom_id));

-- ==============================================================================
-- 13. CONFIGURACIÓN DE STORAGE BUCKETS (Privacidad Estricta por Dueño y ADMIN)
-- ==============================================================================
-- payment-files y support-files SON PRIVADOS (acceso vía createSignedUrl).
-- media ES PÚBLICO solo para lectura (logos, miniaturas y avatares comprimidos).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('payment-files', 'payment-files', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('support-files', 'support-files', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('media', 'media', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Eliminar políticas públicas antiguas
DROP POLICY IF EXISTS "Lectura pública de comprobantes de pago" ON storage.objects;
DROP POLICY IF EXISTS "Subida pública de comprobantes de pago" ON storage.objects;
DROP POLICY IF EXISTS "Lectura pública de archivos de soporte" ON storage.objects;
DROP POLICY IF EXISTS "Subida pública de archivos de soporte" ON storage.objects;
DROP POLICY IF EXISTS "Lectura publica de bucket media" ON storage.objects;
DROP POLICY IF EXISTS "Admin o editor sube archivos en media" ON storage.objects;

-- Políticas privadas por carpeta `<auth.uid()>/archivo` para payment-files y support-files
DROP POLICY IF EXISTS "Lectura restringida de payment-files (dueño o ADMIN)" ON storage.objects;
CREATE POLICY "Lectura restringida de payment-files (dueño o ADMIN)"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'payment-files'
    AND auth.uid() IS NOT NULL
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Subida autenticada en carpeta propia de payment-files" ON storage.objects;
CREATE POLICY "Subida autenticada en carpeta propia de payment-files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'payment-files'
    AND auth.uid() IS NOT NULL
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Lectura restringida de support-files (dueño o ADMIN)" ON storage.objects;
CREATE POLICY "Lectura restringida de support-files (dueño o ADMIN)"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'support-files'
    AND auth.uid() IS NOT NULL
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

DROP POLICY IF EXISTS "Subida autenticada en carpeta propia de support-files" ON storage.objects;
CREATE POLICY "Subida autenticada en carpeta propia de support-files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'support-files'
    AND auth.uid() IS NOT NULL
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

-- Políticas del bucket media: lectura pública; subida de avatares propios en `avatars/<uid>/...` o recursos por ADMIN/EDITOR
CREATE POLICY "Lectura publica de bucket media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'media');

DROP POLICY IF EXISTS "Usuarios autenticados suben su avatar y admins media" ON storage.objects;
CREATE POLICY "Usuarios autenticados suben su avatar y admins media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'media'
    AND auth.uid() IS NOT NULL
    AND (
      public.is_admin_or_editor()
      OR ((storage.foldername(name))[1] = 'avatars' AND (storage.foldername(name))[2] = auth.uid()::text)
    )
  );
