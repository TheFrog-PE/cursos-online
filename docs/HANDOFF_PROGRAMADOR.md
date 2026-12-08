# Handoff Técnico y Estado Actual del Proyecto — Intranet IPC (Club de Miembros)

> **Propósito de este documento:** Proveer contexto técnico completo, mapa de arquitectura, decisiones de diseño, seguridad y pendientes para que un programador (o su agente de IA) pueda continuar el desarrollo y despliegue a producción sin fricción ni regresiones.
>
> **Última actualización:** Diciembre 2026 | **Repositorio local:** `e:\intranet-web-cursos`

---

## 1. Visión del Producto y Enfoque Actual

La plataforma nació como una intranet educativa para el **Instituto Peruano de Compliance (IPC)** y fue reenfocada estratégicamente a una **Intranet / Club de Miembros** (estilo *Club de Beneficios*):

- **Sin alojamiento ni streaming de video:** Las clases en video se alojan en el campus externo **LEXEDU** (URL configurable desde el panel de Administración). Esto elimina costos de CDN/video y permite operar a **costo \$0** en etapas iniciales.
- **Pilares funcionales para el Miembro (`STUDENT`):**
  1. **Inicio (`/dashboard`):** Tarjeta destacada hacia el Campus LEXEDU, resumen de beneficios/inscripciones, top 3 cupones copiables en 1 clic y próximos eventos con inscripción directa.
  2. **Beneficios y Cupones (`/beneficios`):** Catálogo filtrable por categoría (*Educación, Eventos, Librerías, Software, Asesorías*), buscador, copiado de código en 1 clic y enlace seguro de canje.
  3. **Calendario de Eventos (`/eventos`):** Calendario mensual interactivo (con vista alternativa en tarjetas), inscripción/cancelación en 1 clic, integración con **Google Calendar** y acceso directo a la sala (Zoom/Meet).
  4. **Gestión de Cuenta:** Mis Pagos (`/pagos`), Soporte Técnico (`/soporte`), Mis Certificados (`/certificados`) y Mi Perfil (`/perfil`).
- **Pilares funcionales para Gestión (`ADMIN` y `EDITOR` en `/admin`):**
  - **Beneficios y Cupones:** Grilla de tarjetas (*cards*) + formulario lateral fijo (sin modales emergentes) para crear, editar, pausar y eliminar cupones.
  - **Eventos y Cursos:** Gestión con filtros, editor completo, etiquetas de alto contraste (`#4ade80` verde claro para Eventos, `#38bdf8` cyan para Cursos), **lista de inscritos por evento en línea** y **exportación a CSV**.
  - **Usuarios y Roles (`ADMIN`):** Directorio con panel lateral fijo para crear usuarios (sin ventanas emergentes).
  - **Validador de Pagos (`ADMIN`):** KPI de **Total Recaudado (Mes)** calculado sobre pagos `APROBADO` del mes y año en curso en soles (`S/`).
  - **Configuración (`ADMIN`):** Ajuste de tema (Oscuro/Claro) y **URL del Campus LEXEDU**.

---

## 2. Stack Tecnológico

### Frontend (`/` — Activo y principal)
- **Framework:** React 19 + TypeScript 6 + Vite 8 (Rolldown).
- **Enrutamiento:** `react-router-dom` v7 (`createBrowserRouter` con `React.lazy` + `Suspense`).
- **Iconografía:** `lucide-react` (estrictamente iconos lineales, **sin emojis** en etiquetas/badges).
- **BaaS / Persistencia:** `@supabase/supabase-js` v2 con fallback automático en `localStorage` para demostraciones offline/locales instantáneas.
- **Pruebas y Calidad:** Vitest 4 + Testing Library + ESLint 10.

### Backend Opcional (`/server` — Legacy / Desacoplado)
- **Stack:** Node.js + Express + TypeScript + Prisma ORM (PostgreSQL) + Cloudinary + Multer + JWT + Zod + Helmet.
- **Estado:** Compila limpio (`npm --prefix server run build`), pero **el frontend actual no lo invoca**; opera directamente como SPA Jamstack hacia Supabase + `localStorage`.

---

## 3. Comandos de Operación y Estado de Verificación

| Comando | Descripción | Estado Verificado |
| :--- | :--- | :--- |
| `npm run dev` | Servidor de desarrollo Vite (`http://localhost:5173`) | Activo y funcional |
| `npm run build` | Type-check (`tsc -b`) + build de producción (`vite build`) | **PASS** (0 errores) |
| `npm run lint` | Auditoría ESLint en frontend y backend | **PASS** (`0 errors`) |
| `npx vitest run` | Suite de pruebas unitarias (5 archivos) | **PASS** (`20/20` tests) |
| `npm --prefix server run build` | Compilación TypeScript del backend Express | **PASS** (0 errores) |
| `npm audit --omit=dev` | Auditoría de vulnerabilidades en dependencias de producción | **PASS** (`0 vulnerabilities`) |

### Optimizaciones de Bundle Aplicadas
- `vite.config.ts` separa `vendor-react` y `vendor-supabase` en *chunks* independientes cacheables (`index.js` ~22 kB / ~7.5 kB gzip).
- `AdminDashboardPage.tsx` carga bajo demanda (`React.lazy` + `Suspense` + Skeletons) las 6 subvistas administrativas (`AdminUsersPage`, `AdminBenefitsPage`, `AdminCoursesPage`, `AdminCourseEditorPage`, `AdminPaymentsPage`, `AdminSettingsPage`, `AdminSupportPage`).

---

## 4. Mapa de Rutas, Roles y Credenciales Demo

Definidas en `src/router.tsx` (todas las rutas privadas pasan por `ProtectedRoute.tsx`):

| Ruta | Acceso | Componente |
| :--- | :--- | :--- |
| `/login` | Pública | `LoginPage.tsx` (Login + Registro funcional) |
| `/ticket/:ticketId` | Pública | `TicketViewerPage.tsx` |
| `/dashboard` | Autenticada | `DashboardPage.tsx` (Inicio Club de Miembros + LEXEDU) |
| `/beneficios` | Autenticada | `StudentBenefitsPage.tsx` (Catálogo de cupones) |
| `/eventos` | Autenticada | `StudentEventsCalendarPage.tsx` (Calendario + Inscripción) |
| `/pagos` | Autenticada | `StudentPaymentsPage.tsx` |
| `/soporte` | Autenticada | `StudentSupportPage.tsx` |
| `/certificados` | Autenticada | `StudentCertificatesPage.tsx` |
| `/perfil` | Autenticada | `ProfilePage.tsx` |
| `/cursos/compliance`, `/cursos/odpc`, `/cursos/:courseId` | Autenticada | `EspecialistaCompliancePage.tsx` / `ODPCPage.tsx` (preservadas por compatibilidad) |
| `/mecanografia` | Autenticada | `TypingPracticePage.tsx` (ruta legacy oculta del menú principal) |
| `/admin` | `ADMIN`, `EDITOR` | `AdminDashboardPage.tsx` |

### Credenciales Demo Locales (`src/contexts/AuthContext.tsx`)
| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| **Miembro (`STUDENT`)** | `estudiante@ipdcompliance.com` | `123456` |
| **Maestro / Editor (`EDITOR`)** | `editor@ipdcompliance.com` | `123456` |
| **Administrador (`ADMIN`)** | `admin@ipdcompliance.com` | `123456` |

---

## 5. Arquitectura de Datos y Archivos Clave

### Servicios y Utilidades (`src/`)
- `src/services/supabase.ts`: Cliente Supabase con respaldo seguro si faltan `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (evita pantalla en blanco en modo demo local).
- `src/services/api.ts`: Servicios de `authService` (registro y usuarios), `paymentService`, `supportService`, `progressService`, `courseService`, con timeouts estrictos y fallback local.
- `src/services/communityService.ts`: Persistencia y operaciones de **Beneficios/Cupones**, **Inscripciones a Eventos**, exportación CSV con BOM UTF-8 y configuración de **URL LEXEDU**.
- `src/utils/security.ts`:
  - `hashPasswordSha256()`: Hashing SHA-256 con salt vía Web Crypto API para cuentas locales.
  - `openSafeExternalUrl()`: Valida estrictamente protocolos `http:`/`https:` y abre enlaces con `noopener,noreferrer` (previene XSS por `javascript:` URI y *reverse tabnabbing*).
- `src/types/courses.ts`: Define `Course`, `initialCourses` (incluyendo 3 eventos programados en diciembre 2026), `getMergedCourses()` (respetando papelera) y `resolveCoursePath()`.
- `src/types/benefits.ts`: Define `Benefit`, `EventRegistration`, categorías y `initialBenefits`.
- `src/components/SidebarCatalogMenu.tsx`: Componente compartido de menú lateral desplegable animado al *hover*, fijación independiente en la flecha y paneo tipo *marquee* para títulos largos.

### Claves de `localStorage` Utilizadas en Modo Demo
- `user_session`: Sesión activa del usuario.
- `ipc_local_users`: Usuarios creados/registrados localmente (contraseñas hasheadas en `passwordHash`).
- `ipc_benefits`: Catálogo de beneficios y cupones.
- `ipc_event_registrations`: Inscripciones a eventos desde el calendario.
- `ipc_lexedu_url`: URL configurable del Campus LEXEDU.
- `ipc_courses` / `ipc_courses_trash`: Catálogo de cursos/eventos y papelera de 7 días.
- `ipc_local_payments` / `ipc_local_tickets`: Respaldo local de pagos y soporte.

### Base de Datos Supabase (`docs/SUPABASE_SCHEMA.sql`)
Esquema SQL idempotente listo para ejecutar en Supabase SQL Editor. Incluye:
- Tablas: `profiles`, `payments`, `tickets`, `ticket_messages`, `user_progress`, **`benefits`** y **`event_registrations`**.
- Trigger `on_auth_user_created` + función auxiliar `public.is_admin_or_editor()` (`SECURITY DEFINER`).
- Políticas RLS estrictas y buckets de Storage (`payment-files`, `support-files`).

---

## 6. Seguridad — Parches ya Aplicados (No Regresar)

1. **Sin bypass de contraseña en `AuthContext.tsx`:** El bloque `catch` de `login()` ya no permite entrar a cuentas demo con contraseñas incorrectas.
2. **Sin escalación de privilegios en `docs/SUPABASE_SCHEMA.sql`:**
   - El trigger de roles usa lista blanca exacta (`LOWER(email) IN (...)`) y **nunca** `ILIKE 'admin%'`.
   - `profiles` impide que un usuario cambie su propia columna `role`.
   - `payments` solo permite `INSERT` con `status = 'PENDIENTE'` al dueño y `UPDATE` exclusivo a `is_admin_or_editor()`.
3. **Sin contraseñas en texto plano:** Los registros locales se guardan con `passwordHash` (SHA-256).
4. **Enlaces externos sanitizados:** Todos los enlaces dinámicos (`eventLink`, `redeemUrl`, `lexeduUrl`) pasan por `openSafeExternalUrl()`.
5. **Backend `server/` endurecido:** `POST /api/config/reset-demo` protegido con `requireAuth + requireRole(['ADMIN'])`, secreto JWT efímero en dev (`crypto.randomBytes`), respuestas `401` unificadas contra enumeración de correos y contraseñas temporales con `crypto.randomBytes`.
6. **Dependencias de producción limpias:** `0 vulnerabilities` en `npm audit --omit=dev`.

---

## 7. Próximos Pasos Recomendados para el Programador / Agente

### Prioridad Alta (Para Producción Real con Clientes)
1. **Conectar `communityService.ts` y `courses` a Supabase:**
   - Actualmente `benefits`, `event_registrations` y `ipc_courses` leen/escriben en `localStorage` para garantizar latencia 0ms en demos locales.
   - Migrar las lecturas/escrituras de `communityService.ts` a las tablas `public.benefits` y `public.event_registrations` (ya definidas en `docs/SUPABASE_SCHEMA.sql`) y crear una tabla `public.events` (o `public.catalog_items`) para sincronización multi-dispositivo en tiempo real.
2. **Despliegue a Costo \$0 (Vercel + Supabase):**
   - Seguir paso a paso `docs/GUIA_DESPLIEGUE_0USD.md`: crear proyecto Supabase, ejecutar `docs/SUPABASE_SCHEMA.sql`, configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel y desplegar.
3. **Retirar o integrar `/server`:**
   - Si se confirma la arquitectura Jamstack (Vercel + Supabase), la carpeta `/server` puede archivarse o eliminarse para simplificar el repositorio.

### Prioridad Media (Mejoras de Valor)
4. **Pasarela de pagos / Membresías recurrentes:** Conectar Culqi, Niubiz, Mercado Pago o Stripe vía webhook para activar membresías automáticamente sin validación manual de vouchers.
5. **Notificaciones de eventos por correo:** Enviar confirmación automática al inscribirse desde `/eventos` (ej. Supabase Edge Function + Resend Free Tier).
6. **Refactorización de archivos extensos legacy:** Si se continúan usando `AdminCourseEditorPage.tsx` o `AdminUsersPage.tsx`, modularizarlos en subcomponentes más pequeños.

---

## 8. Documentación Complementaria en `/docs`
- `docs/DIAGNOSTICO_TECNICO.md`: Inventario técnico detallado del repositorio.
- `docs/ARQUITECTURA_CLOUD_0USD.md`: Justificación de topología free-tier (Vercel + Supabase) y cuotas.
- `docs/GUIA_DESPLIEGUE_0USD.md`: Guía secuencial paso a paso para poner la intranet online en ~10 minutos.
- `docs/SUPABASE_SCHEMA.sql`: Script DDL + Triggers + RLS + Storage completo.
