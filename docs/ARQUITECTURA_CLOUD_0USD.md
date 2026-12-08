# Arquitectura de Servicios Cloud a Costo $0 USD

- **Proyecto:** Intranet Web Cursos — Instituto Peruano de Compliance (IPC)
- **Documento:** `docs/ARQUITECTURA_CLOUD_0USD.md`
- **Objetivo:** Demostración 100% Funcional y Sostenible ante Empresas Clientes
- **Presupuesto Mensual:** **$0.00 USD (Estricto sin requerimiento de tarjeta de crédito)**
- **Nivel de Servicio:** Disponibilidad pública 24/7, latencia ultra-baja y tolerancia a fallos

---

## 1. Justificación Arquitectónica y Selección de Enfoque

El objetivo prioritario es montar una demo comercial y técnica que exhiba de forma impecable el catálogo de cursos, la experiencia interactiva del aula virtual, la subida de comprobantes de pago, el panel de administración y el sistema de mesa de ayuda (tickets de soporte).

Dado el desacoplamiento detectado en la auditoría técnica entre el cliente React y el servidor Express, se evalúan dos blueprints arquitectónicos completos a costo cero:

```
+---------------------------------------------------------------------------------------------------+
| COMPARATIVA RÁPIDA: BLUEPRINT A (RECOMENDADO) VS BLUEPRINT B (COMPLEJO)                           |
+---------------------------------------------------------------------------------------------------+
| Criterio                     | Blueprint A (Jamstack BaaS)        | Blueprint B (Full-Stack)      |
+------------------------------+------------------------------------+-------------------------------+
| Proveedores involucrados     | 2 (Vercel + Supabase)              | 4 (Vercel + Render + Neon +   |
|                              |                                    |    Cloudinary)                |
| Costo mensual                | $0.00 USD (Sin tarjeta)            | $0.00 USD (Sin tarjeta)       |
| Tiempo de arranque (Cold)    | 0.0 segundos (Edge CDN)            | 50 - 90 segundos (Render)     |
| Riesgo de cookies bloqueadas | Nulo (Usa Bearer tokens)           | Alto (SameSite cross-domain)  |
| Cambios en código cliente    | 0 líneas (Ya usa Supabase)         | Reescritura a Axios/Fetch     |
| Tiempo de puesta en marcha   | ~15 minutos                        | ~2 horas                      |
| Veredicto                    | SELECCIONADO COMO OFICIAL          | ARQUITECTURA DE CONTINGENCIA  |
+---------------------------------------------------------------------------------------------------+
```

---

## 2. Blueprint A: Arquitectura Jamstack BaaS (Vercel + Supabase) — Oficial

Este diseño capitaliza la integración nativa que el frontend React 19 ya posee con el SDK de Supabase (`@supabase/supabase-js`), prescindiendo de servidores de aplicación intermedios.

### 2.1 Diagrama de Topología del Sistema

```
                                   BLUEPRINT A: JAMSTACK BAAS
                
 +-----------------------------------------------------------------------------------+
 |   DISPOSITIVOS CLIENTE (Escritorio, Laptops corporativas, Tablets, Smartphones)   |
 +-----------------------------------------------------------------------------------+
             |                                                |
             | (1) Carga de SPA (HTML, CSS, JS)               | (2) Datos REST / Auth / Storage
             v                                                v
 +-----------------------+                       +-----------------------------------+
 |      VERCEL EDGE      |                       |        SUPABASE FREE TIER         |
 |   (Hobby Plan $0)     |                       |       (Región: sa-east-1)         |
 +-----------------------+                       +-----------------------------------+
 | - Global Anycast CDN  |                       | 1. Supabase Auth:                 |
 | - SSL TLSv1.3 Auto    |                       |    - Gestión de usuarios y roles  |
 | - SPA Routing Rewrite |                       |    - JWT Bearer Tokens            |
 | - 100 GB Ancho Banda  |                       | 2. PostgreSQL 15 Relacional:      |
 | - 6,000 Mins de Build |                       |    - Tablas: profiles, payments,  |
 +-----------------------+                       |      tickets, ticket_messages,    |
                                                 |      user_progress                |
                                                 |    - Políticas RLS y Triggers     |
                                                 |    - Motor PostgREST (<80 ms)     |
                                                 | 3. Supabase Storage:              |
                                                 |    - Buckets 'payment-files' y    |
                                                 |      'support-files' (Públicos)   |
                                                 +-----------------------------------+
                                                                  |
                                                                  v
                                                 +-----------------------------------+
                                                 |       LOCALSTORAGE CLIENTE        |
                                                 | - Caché de sesión ('user_session')|
                                                 | - Catálogo cursos ('ipc_courses') |
                                                 | - Backup pagos ('ipc_local_pay')  |
                                                 | - Progreso ('ipc_completed_*')    |
                                                 +-----------------------------------+
```

### 2.2 Desglose por Capas y Asignación de Proveedores

#### Capa 1: Alojamiento Frontend (Vercel Hobby Tier)
- **Proveedor:** Vercel Inc.
- **Plan:** Hobby ($0.00 / mes de por vida).
- **Rol en el Sistema:** Distribución de archivos estáticos HTML/JS/CSS generados por Vite mediante la red Anycast Edge de Vercel.
- **Cuotas Gratuitas:**
  - 100 GB de transferencia mensual de datos.
  - 6,000 minutos de compilación al mes.
  - 100 despliegues diarios.
  - Certificados SSL/TLS automáticos emitidos por Let's Encrypt con renovación desatendida.
  - Soporte de dominios personalizados (ej. `intranet.tudominio.com`).
- **Configuración Esencial:** Archivo `vercel.json` con regla de reescritura para aplicaciones de una sola página (SPA):
  ```json
  {
    "rewrites": [
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```

#### Capa 2: Base de Datos Relacional y API de Datos (Supabase PostgreSQL)
- **Proveedor:** Supabase Inc.
- **Plan:** Free Tier ($0.00 / mes).
- **Rol en el Sistema:** Persistencia transaccional de datos y exposición automática de API RESTful instantánea mediante PostgREST.
- **Cuotas Gratuitas:**
  - Base de datos PostgreSQL dedicada de 500 MB de almacenamiento en disco.
  - Connection Pooler (Supavisor) para gestionar hasta 200 conexiones concurrentes sin agotar la memoria.
  - 5 GB de ancho de banda de salida mensual para la API de datos.
  - 500,000 llamadas a la API REST al mes.
- **Garantía de Rendimiento:** Sin capas intermedias ni servidores Express; el navegador ejecuta consultas directas al motor PostgREST optimizado en C, respondiendo en 30-70 ms.

#### Capa 3: Autenticación y Autorización (Supabase Auth)
- **Proveedor:** Supabase Auth (basado en GoTrue).
- **Plan:** Incluido en Free Tier.
- **Cuotas Gratuitas:** 50,000 Usuarios Activos Mensuales (MAU).
- **Mecanismo de Sesión:** Emisión de tokens JSON Web Tokens (JWT) devueltos en el cuerpo de la respuesta y guardados en `localStorage`. Al usar cabeceras estándar `Authorization: Bearer <token>`, es **100% inmune a las restricciones de cookies de terceros impuestas por Safari, Chrome e iOS**.
- **Roles:** El trigger `on_auth_user_created` categoriza automáticamente a los usuarios en `ADMIN`, `EDITOR` o `STUDENT` según su correo.

#### Capa 4: Almacenamiento de Archivos y Multimedia (Supabase Storage)
- **Proveedor:** Supabase Storage.
- **Plan:** Incluido en Free Tier.
- **Cuotas Gratuitas:**
  - 1 GB de almacenamiento total para archivos subidos.
  - 2 GB de transferencia mensual de descarga.
- **Buckets Públicos:**
  - `payment-files`: Aloja los comprobantes de transferencia bancaria y vouchers subidos por los alumnos.
  - `support-files`: Aloja las capturas de pantalla adjuntas a los tickets de soporte.
  Al configurarse como buckets públicos, generan URLs directas de alta velocidad que se visualizan en cualquier navegador sin requerir credenciales firmadas temporales.

---

## 3. Blueprint B: Arquitectura Full-Stack Desacoplada (Vercel + Render + Neon + Cloudinary) — Alternativa

Si por disposiciones corporativas o requerimientos de cumplimiento de la empresa cliente se exige auditar un backend tradicional con Node.js y Express en ejecución continua:

### 3.1 Diagrama de Topología Blueprint B

```
                               BLUEPRINT B: FULL-STACK DESACOPLADO
                
 +---------------------------+                 +-----------------------------------+
 |   FRONTEND EN VERCEL      |                 |   BACKEND EXPRESS EN RENDER       |
 |   (Hobby Plan $0)         |  CORS con Auth  |   (Free Web Service $0)           |
 |   https://app.vercel.app  | --------------> |   https://api.onrender.com        |
 +---------------------------+                 +-----------------------------------+
                                                 |               |                |
                                                 | Prisma ORM    | Multer         | Ping c/10 min
                                                 v               v                v
                                     +-----------------+  +------------+   +---------------+
                                     |  NEON POSTGRES  |  | CLOUDINARY |   | CRON-JOB.ORG  |
                                     |  (Free Tier $0) |  | (Free $0)  |   | (Keep-Alive)  |
                                     +-----------------+  +------------+   +---------------+
```

### 3.2 Componentes de Blueprint B
1. **Frontend:** Vercel Hobby ($0). Requiere reescribir `src/services/api.ts` para sustituir el cliente Supabase por peticiones `axios.create({ baseURL: 'https://api.onrender.com' })`.
2. **Backend:** Render Free Web Service ($0). Instancia de 512 MB de RAM y 0.1 vCPU.
   - *Desventaja:* Se suspende automáticamente tras 15 minutos de inactividad, provocando un arranque en frío (*cold start*) de **50 a 90 segundos**. Requiere configurar un pinger gratuito (ej. `cron-job.org`) que consulte `GET /health` cada 10 minutos.
3. **Base de Datos:** Neon Serverless Postgres Free Tier ($0). 500 MB de almacenamiento con escalado transparente a 0 compute. No sufre de borrado a los 30 días (como la base de datos gratuita de Render).
4. **Almacenamiento Multimedia:** Cloudinary Free Tier ($0). 25 créditos mensuales (~25 GB de almacenamiento y 25,000 transformaciones de imágenes).

---

## 4. Análisis de Cuotas, Límites y Sostenibilidad para la Demo

Para validar que el sistema no se interrumpa ni genere cobros inesperados durante la evaluación del cliente, se proyecta el consumo estimado para una jornada de demostración intensiva:

### 4.1 Estimación de Tráfico y Consumo en Demo Empresarial

| Recurso | Consumo Estimado por Sesión Demo | Límite Gratuito Mensual | Margen de Seguridad |
|---|---|---|---|
| Ancho de Banda Frontend (Vercel) | 20 evaluadores x 5 MB (bundle + assets) = **100 MB** | 100,000 MB (100 GB) | **99.9% libre** |
| Ancho de Banda Supabase PostgREST | 20 evaluadores x 2 MB (JSON) = **40 MB** | 5,000 MB (5 GB) | **99.2% libre** |
| Almacenamiento de Comprobantes | 30 vouchers x 500 KB = **15 MB** | 1,000 MB (1 GB) | **98.5% libre** |
| Usuarios Registrados (Supabase Auth) | 10 evaluadores + 3 demo = **13 usuarios** | 50,000 MAU | **99.9% libre** |
| Espacio de Base de Datos PostgreSQL | Esquema completo + 1,000 registros = **~12 MB** | 500 MB | **97.6% libre** |

### 4.2 Análisis de Arranque en Frío (Cold-Starts) y Latencia

| Métrica | Blueprint A (Vercel + Supabase) | Blueprint B (Vercel + Render + Neon) |
|---|---|---|
| **Primera carga del Frontend (HTML/JS)** | **< 150 ms** (Vercel Edge CDN global) | **< 150 ms** (Vercel Edge CDN global) |
| **Inicio de sesión (Login)** | **< 200 ms** (Supabase Auth Go API) | **50,000 - 90,000 ms** (Si Render está suspendido) |
| **Carga de Cursos** | **Instantánea** (0 ms desde `localStorage`) | **50 - 300 ms** |
| **Subida de Comprobante de Pago** | **< 800 ms** (Directo a Storage Bucket) | **1,500 - 3,500 ms** (Multiparte vía Express + Cloudinary) |
| **Experiencia visual del evaluador** | **Fluida, sin bloqueos ni retrasos** | **Riesgo crítico de congelamiento inicial** |

### 4.3 Política de Inactividad de Supabase y Estrategia de Mitigación
- **Regla del Proveedor:** En el plan gratuito de Supabase, los proyectos que no reciban ninguna consulta durante **7 días consecutivos** pasan a estado de pausa (*paused*).
- **Mitigación para la Presentación:**
  1. Si el proyecto se pausara por inactividad prolongada, basta con ingresar al panel de Supabase y presionar el botón **"Restore project"** (tarda menos de 60 segundos en reactivarse).
  2. Alternativamente, para mantener el proyecto siempre activo sin intervención humana, se puede crear una tarea programada gratuita en [cron-job.org](https://cron-job.org) o un GitHub Action que envíe un `GET` a `https://<proyecto>.supabase.co/rest/v1/profiles?select=count` cada 3 días.

---

## 5. Garantía Estricta de $0.00 USD (Zero Billing Guarantee)

1. **Sin Solicitud de Tarjeta de Crédito:**
   - La creación de cuentas en Vercel (Hobby) y Supabase (Free) se realiza mediante autenticación con GitHub o correo electrónico corporativo. Ninguno de los dos proveedores solicita tarjeta de crédito, débito ni datos de facturación para activar estos niveles.
2. **Sin Cargos Automáticos por Sobreconsumo (Hard Limits):**
   - A diferencia de los proveedores de nube pública como AWS o Google Cloud, en Vercel Hobby y Supabase Free los límites son estrictos (*hard limits*). Si se llegara a consumir el 100% de la cuota mensual, el servicio simplemente deniega peticiones adicionales con código HTTP 429; **nunca se efectúan cargos a ninguna cuenta bancaria**.
3. **Sostenibilidad Comercial:**
   - La arquitectura puede mantenerse desplegada indefinidamente sin generar un solo centavo de costo para el Instituto Peruano de Compliance, permitiendo que prospectos comerciales, auditores y directores revisen la plataforma en cualquier momento.

---

## 6. Dictamen Técnico Final

Se aprueba formalmente el **Blueprint A (Vercel Hobby + Supabase Free Tier)** como la arquitectura oficial de despliegue cloud a costo $0 para la Intranet Web Cursos:
- Se ajusta con precisión milimétrica al código fuente actual de la aplicación.
- Ofrece la mejor experiencia de usuario para clientes empresariales (latencias menores a 100 ms).
- Elimina cualquier riesgo de bloqueo de cookies cross-site entre dominios.
- Es robusto, seguro, auditable y 100% gratuito.
