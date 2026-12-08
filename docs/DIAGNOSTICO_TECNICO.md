# Diagnóstico Técnico Exhaustivo del Proyecto: Intranet Web Cursos

- **Entidad:** Instituto Peruano de Compliance (IPC)
- **Repositorio:** `intranet-web-cursos`
- **Fecha de Auditoría:** 12 de Noviembre de 2026
- **Auditoría:** Technical Writer & Systems Implementation Specialist
- **Estado de Compilación:** Frontend ✅ Pass (0 errores) | Backend ✅ Pass (0 errores)
- **Suite de Pruebas:** Vitest Frontend (11/11 tests pass) | Vitest Backend (6/6 tests pass)

---

## 1. Resumen Ejecutivo

El presente informe constituye la auditoría técnica exhaustiva del repositorio `intranet-web-cursos`, diseñado para la gestión de cursos especializados, matriculación estudiantil, acreditación y mesa de ayuda del Instituto Peruano de Compliance.

El análisis estructural determinó un **hallazgo de integración fundamental**: el repositorio aloja dos arquitecturas de backend paralelas y desacopladas:
1. **Pila A (Jamstack BaaS - Activa en Cliente):** Una aplicación de una sola página (SPA) desarrollada en **React 19** y **Vite 8**, que interactúa directamente con el SDK de **Supabase** (`@supabase/supabase-js`) para autenticación, persistencia relacional en PostgreSQL y almacenamiento de archivos multimedia, complementada con un motor de resiliencia local en **`localStorage`**.
2. **Pila B (API Monolítica Express - Inactiva en Cliente):** Un servicio backend completo ubicado en el subdirectorio `server/`, construido sobre **Node.js**, **Express 4.21**, **Prisma ORM 6.4**, **PostgreSQL**, **Cloudinary** y **JWT en cookies HttpOnly**.

A partir del commit histórico `9f1e27a`, el frontend fue refactorizado para consumir directamente los servicios en la nube de Supabase, convirtiendo el servidor Express en un componente dormido (*dormant backend*). Sin embargo, el proyecto Supabase configurado originalmente (`fbobyytjmutoyalkwhum`) quedó inactivo por la política de suspensión de proyectos gratuitos tras 7 días sin uso. En consecuencia, la aplicación frontend opera actualmente bajo un modo de contingencia local sustentado en cuentas demo hardcodeadas y almacenamiento en caché del navegador.

Para presentar una demostración 100% funcional y visible ante una empresa cliente a costo $0 mensual, el sistema cuenta con las condiciones técnicas necesarias para su despliegue inmediato mediante el aprovisionamiento de una nueva instancia en Supabase y el hosting de la SPA en Vercel Edge Network.

---

## 2. Estado de la Arquitectura del Repositorio

El proyecto presenta una estructura modular organizada en raíz (frontend) y subcarpeta `server/` (backend):

```
e:/intranet-web-cursos/
├── docs/                               # Documentación técnica y especificaciones DDL
│   ├── DIAGNOSTICO_TECNICO.md          # [R1] Diagnóstico de arquitectura y dependencias
│   ├── ARQUITECTURA_CLOUD_0USD.md      # [R2] Comparativa Blueprint A vs Blueprint B
│   ├── GUIA_DESPLIEGUE_0USD.md         # [R3] Manual paso a paso de aprovisionamiento
│   └── SUPABASE_SCHEMA.sql             # DDL verificado para base de datos Supabase
├── public/                             # Activos estáticos públicos (logos, favicon)
├── src/                                # Código fuente del Frontend SPA
│   ├── assets/                         # Recursos gráficos e iconos
│   ├── components/                     # Componentes visuales y módulos de vista
│   ├── contexts/                       # Contextos React (AuthContext, ThemeContext)
│   ├── services/                       # Servicios de datos (api.ts, supabase.ts)
│   ├── types/                          # Definición de tipos TypeScript y datos semilla
│   ├── App.tsx                         # Componente raíz con AuthProvider
│   ├── index.css                       # Sistema de diseño con CSS Custom Properties
│   ├── main.tsx                        # Punto de entrada del cliente React
│   └── router.tsx                      # Enrutamiento declarativo React Router v7
├── server/                             # Servicio Backend Node.js / Express
│   ├── prisma/                         # Esquema de base de datos relacional Prisma
│   │   ├── dev.db                      # Reliquia de desarrollo SQLite local
│   │   └── schema.prisma               # Modelo relacional PostgreSQL
│   ├── src/                            # Código fuente del servidor TypeScript
│   │   ├── config/                     # Configuración de Cloudinary y variables
│   │   ├── controllers/                # Controladores REST (Auth, Cursos, Pagos, Soporte)
│   │   ├── middlewares/                # Autenticación JWT y validadores de esquema
│   │   ├── routes/                     # Rutas de la API (/api/auth, /api/payments, etc.)
│   │   ├── services/                   # Limpieza programada de demo (demoCleanup.ts)
│   │   └── index.ts                    # Servidor HTTP Express y arranque
│   ├── package.json                    # Dependencias y scripts del backend
│   └── tsconfig.json                   # Configuración del compilador TypeScript NodeNext
├── .env.example                        # Plantilla de variables frontend
├── package.json                        # Dependencias y scripts del frontend
├── tsconfig.json                       # Configuración base de TypeScript
├── vercel.json                         # Reglas de reescritura SPA para despliegue en Vercel
└── vite.config.ts                      # Configuración de compilación Vite
```

---

## 3. Auditoría Exhaustiva del Frontend (React 19 + Vite)

### 3.1 Pila Tecnológica y Dependencias
- **Motor de Renderizado:** React `19.2.6` y React DOM `19.2.6`.
- **Empaquetador y Bundler:** Vite `8.0.12` con `@vitejs/plugin-react` `6.0.1`.
- **Tipado Estático:** TypeScript `6.0.2` configurado con referencias de proyecto (`tsconfig.app.json` y `tsconfig.node.json`).
- **Enrutamiento:** `react-router-dom` `7.17.0` utilizando `createBrowserRouter` con carga perezosa (*lazy loading*) mediante `React.lazy` y `Suspense`.
- **Iconografía:** `lucide-react` `1.17.0`.
- **Cliente BaaS:** `@supabase/supabase-js` `2.108.2`.
- **Dependencias Huérfanas:** `axios` `1.16.1` permanece instalada en `package.json`, pero no es importada ni invocada en ningún archivo bajo `src/`.

### 3.2 Sistema de Estilos y Diseño
- El diseño no depende de frameworks de utilidades externos (como Tailwind CSS o Bootstrap), garantizando un bundle ligero y máxima compatibilidad.
- Se implementa a través de **CSS Custom Properties** (variables CSS nativas) en `src/index.css` (2,962 líneas de estilos minuciosamente estructurados).
- Paleta institucional del Instituto Peruano de Compliance:
  - Color Primario: `#004EBB` (`--primary`).
  - Acento Cyan: `#76C0E3` (`--accent`).
  - Fondo Oscuro / Modo Noche: `#0A1128` (`--bg-primary`).
  - Fondo Claro: `#F4F6F9`.
- Soporte completo para alternancia de temas Claro/Oscuro mediante `ThemeContext.tsx` y la clase `.theme-dark` en el elemento `<html>`.

### 3.3 Enrutamiento y Despliegue SPA
El enrutador central `src/router.tsx` define 12 rutas organizadas por rol:
- `/` -> Redirección inteligente al Dashboard según estado de autenticación.
- `/login` -> Pantalla de acceso institucional con credenciales demo visibles.
- `/dashboard` -> Panel principal del estudiante (progreso de cursos y accesos rápidos).
- `/cursos` -> Catálogo completo de formación compliance.
- `/curso/especialista-en-compliance` -> Módulo interactivo con reproductor de lecciones.
- `/curso/oficial-cumplimiento-datos-personales` -> Segundo curso troncal con módulos y evaluaciones.
- `/perfil` -> Datos personales, biografía y personalización del usuario.
- `/mecanografia` -> Módulo de entrenamiento de redacción y typing para oficiales de cumplimiento.
- `/soporte` -> Mesa de ayuda con generación de tickets y carga de evidencias.
- `/ticket/:id` -> Visor público de seguimiento y conversación en tickets.
- `/pagos` -> Pasarela de carga de comprobantes bancarios y estados de validación.
- `/certificados` -> Visor y descarga de acreditaciones en PDF/HTML.
- `/admin` -> Consola integral para administradores y editores (aprobación de pagos, edición curricular, gestión de usuarios y métricas).

**Compatibilidad con Hosting Estático:**  
El archivo `vercel.json` en la raíz contiene la regla de reescritura indispensable para evitar errores 404 al recargar rutas profundas:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

### 3.4 Scripts de Ejecución del Frontend
- `npm run dev`: Inicia el servidor de desarrollo Vite en `http://localhost:5173`.
- `npm run build`: Ejecuta `tsc -b && vite build`. Compila en modo producción hacia la carpeta `dist/`.
- `npm run preview`: Sirve localmente los artefactos generados en `dist/`.
- `npm run lint`: Ejecuta ESLint sobre el código TypeScript.
- `npx vitest run`: Ejecuta la suite de pruebas unitarias con Vitest.

---

## 4. Auditoría Exhaustiva del Backend (`server/`)

### 4.1 Pila Tecnológica y Arquitectura de la API
- **Plataforma:** Node.js (probado en runtime v24.14.1) con ESM nativo (`"type": "module"` en `server/package.json`).
- **Framework Web:** Express `4.21.2`.
- **Capa ORM:** Prisma Client `6.4.1` con `@prisma/client`.
- **Seguridad:** `helmet` `8.2.0`, `cors` `2.8.5` y `cookie-parser` `1.4.7`.
- **Validación de Datos:** Zod `4.4.3` para validación estricta de payloads en controladores.
- **Manejo de Archivos:** `multer` `1.4.5-lts.1` integrado con `multer-storage-cloudinary` `4.0.0` y SDK `cloudinary` `2.5.1`.

### 4.2 Estado de la Base de Datos Prisma
- **Configuración:** En `server/prisma/schema.prisma`:
  - `provider = "postgresql"`
  - `url = env("DATABASE_URL")`
- **Modelos Definidos:** `User`, `Course`, `Payment`, `SupportTicket`, `TicketMessage`, `UserProgress`.
- **Observación Crítica 1:** No existe el directorio de migraciones `server/prisma/migrations/`. La base de datos no puede inicializarse mediante `npx prisma migrate deploy` en un entorno CI/CD; debe usarse `npx prisma db push` o generarse la primera migración con `prisma migrate dev`.
- **Observación Crítica 2:** El archivo `server/prisma/dev.db` es un archivo binario SQLite legado que ya no se utiliza en el código pero continúa versionado en Git.

### 4.3 Falla de Conectividad a la Base de Datos
Al ejecutar una consulta directa hacia la URL configurada en `server/.env` (`postgresql://postgres.fbobyytjmutoyalkwhum:...@aws-1-sa-east-1.pooler.supabase.com:5432/postgres`), el cliente arroja el siguiente error fatal:
```text
PrismaClientInitializationError: Invalid `prisma.user.findMany()` invocation:
Error querying the database: FATAL: (ENOTFOUND) tenant/user postgres.fbobyytjmutoyalkwhum not found
```
Esto confirma que la instancia Supabase original a la que apuntaba el backend fue suspendida y dada de baja del DNS del proveedor por inactividad.

### 4.4 Mecanismo de Limpieza en Modo Demo
En `server/src/index.ts` (línea 62), si la variable de entorno `DEMO_MODE !== 'false'`, el servidor inicializa un cronjob con `startDemoCleanupJob()` (`server/src/services/demoCleanup.ts`).
**Riesgo Detectado:** Dicho servicio ejecuta `resetDemoDatabase()` inmediatamente al arrancar el proceso Node.js, borrando todos los registros no predeterminados. Si este backend se desplegara en una plataforma con reinicios frecuentes o suspensión por inactividad (como Render Free), cada despertar del contenedor eliminaría los comprobantes o tickets subidos por los evaluadores de la empresa cliente.

---

## 5. Diagnóstico de Integración y Desacoplamiento (Hallazgo Crítico)

### 5.1 Evidencia del Desacoplamiento Frontend-Backend
El análisis forense del código reveló que el frontend React no consume los endpoints del servidor Express:
1. **Conteo de Llamadas HTTP:** Cero ocurrencias de `fetch()`, `axios.get/post` ni referencias a `http://localhost:3000` o rutas relativas `/api/` en toda la carpeta `src/`.
2. **Stubs Vacíos en `api.ts`:** En `src/services/api.ts` (líneas 527-531), el objeto `api` exporta funciones inertes:
   ```typescript
   export const api = {
     get: async (_url: string) => ({ data: {} }),
     post: async (_url: string, _data?: any) => ({ data: {} }),
     put: async (_url: string, _data?: any) => ({ data: {} }),
   };
   ```
3. **Historial de Control de Versiones:** El commit `9f1e27a` documenta la decisión de sustituir el backend tradicional de Express por llamadas directas al cliente Supabase en el frontend.

### 5.2 Capa de Resiliencia y Fallback en Frontend
Ante la inaccesibilidad del backend y de la instancia remota de Supabase, los desarrolladores implementaron una sólida arquitectura de tolerancia a fallos en `src/services/api.ts` y `src/contexts/AuthContext.tsx`:
- **Envoltorio de Tiempo Límite (`withTimeout`):** Todas las consultas a Supabase compiten contra un timeout de 1,500 ms a 1,800 ms. Si la red no responde en ese intervalo, la promesa se resuelve automáticamente con datos predeterminados.
- **Cuentas Demo Integradas (`AuthContext.tsx:136-156`):**
  - Administrador: `admin@ipdcompliance.com` / `123456` (Rol: `ADMIN`).
  - Editor: `editor@ipdcompliance.com` / `123456` (Rol: `EDITOR`).
  - Estudiante: `estudiante@ipdcompliance.com` / `123456` (Rol: `STUDENT`).
  Permiten acceso inmediato al panel sin requerir conexión a base de datos.
- **Persistencia en `localStorage`:**
  - `user_session`: Mantiene el token y la sesión activa entre recargas de página.
  - `ipc_courses`: Mantiene el catálogo de cursos editable por el administrador.
  - `ipc_local_payments`: Almacena el historial y las nuevas subidas de comprobantes.
  - `ipc_completed_{userId}_{courseId}`: Registra las lecciones completadas por cada estudiante.
  - `theme`: Mantiene la preferencia de modo oscuro o claro.

### 5.3 Brecha de Resiliencia Identificada (Soporte Técnico)
En `src/services/api.ts` (líneas 340-345), el método `supportService.createTicket` no posee mecanismo de contingencia:
```typescript
const { data, error } = await supabase
  .from('tickets')
  .insert({ title, description, image: imageUrl, status: 'ABIERTO', user_id: user?.id ?? null })
  .select().single();
if (error) throw error; // Arroja excepción si Supabase no responde o la tabla no existe
```
A diferencia de los pagos, si un evaluador intenta crear un ticket de soporte mientras Supabase esté desconectado o sin el esquema DDL creado, la aplicación lanzará un error no capturado en la consola. Esto hace indispensable aprovisionar el esquema en Supabase antes de la demo.

---

## 6. Auditoría de Variables de Entorno

### 6.1 Frontend (`.env.local` / `.env.example`)
El cliente React requiere dos únicas variables de entorno para conectarse con la nube:

| Variable | Descripción | Estado Actual |
|---|---|---|
| `VITE_SUPABASE_URL` | Endpoint HTTPS de la API REST de Supabase | Configurado en `.env.local` (apuntando a proyecto suspendido) |
| `VITE_SUPABASE_ANON_KEY` | Clave pública anónima de PostgREST | Configurado en `.env.local` |

*Acción Realizada:* Se ha creado el archivo `.env.example` en la raíz del repositorio con la documentación correspondiente.

### 6.2 Backend (`server/.env` / `server/.env.example`)
El servidor Express requiere las siguientes configuraciones:

| Variable | Propósito | Estado Actual |
|---|---|---|
| `PORT` | Puerto de escucha HTTP del servidor Express | `3000` |
| `DATABASE_URL` | Cadena de conexión TCP PostgreSQL para Prisma | Apunta a Supabase suspendido (`tenant not found`) |
| `JWT_SECRET` | Firma criptográfica para tokens de sesión | Clave segura presente |
| `CLIENT_URL` | Origen autorizado en cabeceras CORS | `http://localhost:5173` |
| `NODE_ENV` | Entorno de ejecución (`development` / `production`) | `development` |
| `CLOUDINARY_CLOUD_NAME` | Cuenta de almacenamiento multimedia | Clave configurada |
| `CLOUDINARY_API_KEY` | Llave de API de Cloudinary | Clave configurada |
| `CLOUDINARY_API_SECRET` | Secreto de API de Cloudinary | Clave configurada |
| `DEMO_MODE` | Activa tareas periódicas de reseteo | `true` |

*Acción Realizada:* Se actualizó `server/.env.example` corrigiendo la discrepancia con SQLite e instruyendo el uso de connection poolers de PostgreSQL.

---

## 7. Resultados de Verificación y Compilación

Se ejecutaron las pruebas técnicas oficiales en el entorno de trabajo:

| Proceso | Directorio | Comando | Código Salida | Resultado |
|---|---|---|---|---|
| Compilación TypeScript & Vite | Raíz | `npm run build` | `0` | Exitoso (8.54s). Generó `dist/` completo (bundle optimizado y chunks diferidos). |
| Compilación TypeScript Backend | `server/` | `npm run build` | `0` | Exitoso. Generó `server/dist/` sin errores de tipo. |
| Pruebas Unitarias Frontend | Raíz | `npx vitest run` | `0` | Exitoso (978ms). 3 archivos pasados, 11 tests superados. |
| Pruebas Unitarias Backend | `server/` | `npx vitest run` | `0` | Exitoso (773ms). 2 archivos pasados, 6 tests superados. |

---

## 8. Conclusiones y Diagnóstico Final

1. **Estado del Repositorio:** El código base se encuentra en excelente estado de salud, con tipado estricto en TypeScript y una interfaz de usuario fluida, reactiva y atractiva.
2. **Independencia del Backend:** La aplicación cliente en producción no requiere ni depende del despliegue del servidor Express en `server/`. Todo el flujo de navegación, autenticación, visualización curricular, carga de pagos y persistencia opera mediante Supabase BaaS y `localStorage`.
3. **Causa Raíz de Bloqueo para la Demo:** La única traba técnica para una demostración en vivo impecable radica en la suspensión por inactividad del proyecto Supabase original.
4. **Vía de Solución Recomendada:** Aprovisionar un nuevo proyecto gratuito en Supabase, ejecutar el esquema DDL `docs/SUPABASE_SCHEMA.sql` y desplegar el frontend en Vercel Hobby Tier. Esta solución garantiza **costo $0 mensual, cero arranques en frío y disponibilidad multidispositivo inmediata**.
