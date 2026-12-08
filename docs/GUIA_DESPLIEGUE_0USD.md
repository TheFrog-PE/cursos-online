# Guía de Despliegue Cloud Paso a Paso a Costo $0 USD

- **Proyecto:** Intranet Web Cursos — Instituto Peruano de Compliance (IPC)
- **Documento:** `docs/GUIA_DESPLIEGUE_0USD.md`
- **Arquitectura Oficial:** Blueprint A (Jamstack BaaS: Vercel + Supabase)
- **Tiempo Estimado de Puesta en Marcha:** 15 a 20 minutos
- **Costo Total:** **$0.00 USD (No requiere registrar tarjeta de crédito)**

---

## 1. Requisitos Previos

Antes de comenzar, asegúrese de contar con:
1. Una cuenta activa en **GitHub** con acceso al repositorio del proyecto (`intranet-web-cursos`).
2. Conexión a Internet y un navegador moderno (Chrome, Edge, Firefox, Brave o Safari).
3. Acceso al archivo `docs/SUPABASE_SCHEMA.sql` ubicado en este repositorio.

---

## 2. Fase 1: Aprovisionamiento de la Capa de Datos y Backend (Supabase)

Supabase proporcionará la base de datos PostgreSQL, el motor de autenticación y el almacenamiento multimedia para los comprobantes de pago.

### Paso 1.1: Registro y Creación del Proyecto
1. Ingrese a [https://supabase.com](https://supabase.com) y haga clic en **"Start your project"**.
2. Inicie sesión utilizando su cuenta de **GitHub** (recomendado para vinculación inmediata).
3. En la consola principal, haga clic en el botón verde **"New project"**.
4. Complete el formulario de nuevo proyecto con los siguientes parámetros:
   - **Name:** `ipc-intranet-demo` (o el nombre de su preferencia).
   - **Database Password:** Genere una contraseña segura y anótela (ej. `IPC_Cursos_2026_Secure!`).
   - **Region:** Seleccione la región más cercana a sus clientes:
     - Para Perú y Sudamérica: **South America (São Paulo) - `sa-east-1`**.
     - Para Centro/Norteamérica: **US East (N. Virginia) - `us-east-1`**.
   - **Pricing Plan:** Seleccione **Free ($0 / month)**.
5. Haga clic en **"Create new project"**. La infraestructura tardará entre 60 y 90 segundos en aprovisionarse.

---

### Paso 1.2: Ejecución del Script DDL (Tablas, Triggers y Storage)
1. En el menú lateral izquierdo de Supabase, haga clic en el icono de **"SQL Editor"** (icono de consola/terminal con `>_`).
2. Haga clic en **"New query"** (o **"+"**).
3. Abra el archivo `docs/SUPABASE_SCHEMA.sql` de este repositorio, copie su contenido íntegro y péguelo en el editor de Supabase.
4. Presione el botón **"Run"** (o `Ctrl + Enter`).
5. Verifique que la consola inferior muestre:
   ```text
   Success. No rows returned.
   ```
6. En el menú lateral, diríjase a **"Table Editor"** y confirme la existencia de las 5 tablas creadas:
   - `profiles` (con trigger y sincronización retroactiva / backfill de usuarios existentes)
   - `payments`
   - `tickets` (con columnas `date` y `created_at` sincronizadas)
   - `ticket_messages` (con columnas `sender`, `dev_name`, `date` y `created_at`)
   - `user_progress`

---

### Paso 1.3: Verificación de Buckets de Almacenamiento (Storage)
1. En el menú lateral, ingrese a **"Storage"**.
2. Verifique que aparezcan listados los dos buckets creados por el script:
   - `payment-files` (con la etiqueta **Public**).
   - `support-files` (con la etiqueta **Public**).
3. *Comprobación de Seguridad:* Si alguno de los buckets no tuviera la etiqueta verde **Public**, haga clic en los tres puntos del bucket -> **"Edit bucket"** -> active la casilla **"Public bucket"** -> Guardar.

---

### Paso 1.4: Configuración Crítica de Autenticación (Desactivar Confirmación de Email)
Por defecto, Supabase exige confirmación de correo. Para que los evaluadores de la empresa cliente puedan registrarse o iniciar sesión sin requerir un servidor SMTP:
1. En el menú lateral, diríjase a **"Authentication"** (icono de candado o dos usuarios).
2. En el submenú, haga clic en **"Providers"**.
3. Haga clic sobre la tarjeta de **"Email"** para desplegar sus opciones.
4. Desactive el switch **"Confirm email"** (ponerlo en estado OFF / desactivado).
5. Haga clic en **"Save"** en la parte inferior.

---

### Paso 1.5: Obtención de Credenciales de Conexión
1. En el menú lateral, diríjase a **"Project Settings"** (icono de engranaje abajo a la izquierda).
2. En el menú de configuración, seleccione **"API"**.
3. En la sección **"Project API keys"** y **"Project URL"**, copie los siguientes dos valores a un bloc de notas:
   - **Project URL:** `https://xxxxxxxxxxxxxxxxxxxx.supabase.co`
   - **anon / public key:** `eyJh......` (cadena de caracteres extensa que comienza con `eyJ` o similar).

*(Estas dos claves alimentarán las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`).*

---

## 3. Fase 2: Despliegue del Frontend SPA (Vercel)

Vercel compilará la aplicación React 19 + Vite y la distribuirá globalmente a través de su CDN Edge.

### Paso 2.1: Vinculación del Repositorio a Vercel
1. Ingrese a [https://vercel.com](https://vercel.com) e inicie sesión con su cuenta de **GitHub**.
2. En el Dashboard de Vercel, haga clic en el botón **"Add New..."** -> **"Project"**.
3. En la lista de repositorios de GitHub, busque `intranet-web-cursos` y haga clic en **"Import"**.

---

### Paso 2.2: Configuración del Proyecto y Variables de Entorno
1. En la pantalla **"Configure Project"**:
   - **Project Name:** `intranet-web-cursos` (o el subdominio deseado).
   - **Framework Preset:** Vercel detectará automáticamente **Vite**.
   - **Root Directory:** Déjelo en `./` (la raíz del repositorio).
   - **Build Command:** `npm run build` (por defecto).
   - **Output Directory:** `dist` (por defecto).
2. Despliegue la sección **"Environment Variables"** y agregue exactamente las dos variables copiadas de Supabase:

| Key (Nombre de Variable) | Value (Valor Exacto) |
|---|---|
| `VITE_SUPABASE_URL` | `https://xxxxxxxxxxxxxxxxxxxx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | *(Su anon public key copiada en el Paso 1.5)* |

3. Haga clic en **"Deploy"**.

---

### Paso 2.3: Monitoreo de Compilación y Publicación
1. Vercel ejecutará automáticamente la instalación de dependencias y el comando `npm run build`.
2. En aproximadamente **45 a 60 segundos**, la pantalla mostrará una animación de felicitaciones (*Congratulations!*).
3. Vercel le asignará una URL pública y segura con certificado SSL automático, por ejemplo:
   `https://intranet-web-cursos-xxxx.vercel.app`
4. Haga clic sobre la previsualización para abrir la aplicación en vivo en su navegador.

---

## 4. Fase 3: Creación de Usuarios Iniciales para la Demostración

Para que la demostración comercial cuente con perfiles activos desde el primer segundo:

### Opción A: Registro desde la Interfaz Web (Recomendada)
1. Abra la URL pública de Vercel (`https://tu-app.vercel.app/login`).
2. Puede iniciar sesión directamente con los usuarios de demostración predefinidos en el sistema:
   - **Administrador:** `admin@ipdcompliance.com` / `123456`
   - **Editor:** `editor@ipdcompliance.com` / `123456`
   - **Estudiante:** `estudiante@ipdcompliance.com` / `123456`

### Opción B: Creación en Supabase Auth Dashboard
1. Vaya a Supabase -> **"Authentication"** -> **"Users"**.
2. Haga clic en **"Add user"** -> **"Create user"**.
3. Ingrese el correo `admin@ipdcompliance.com` y la contraseña `123456`.
4. Deje activada la casilla **"Auto Confirm User"** y haga clic en **"Create user"**.
5. Repita para `editor@ipdcompliance.com` y `estudiante@ipdcompliance.com`.
6. Gracias al trigger `on_auth_user_created`, los registros correspondientes en la tabla `profiles` se generarán instantáneamente con sus respectivos roles (`ADMIN`, `EDITOR`, `STUDENT`).

---

## 5. Fase 4 (Opcional): Despliegue de Blueprint B (Backend Express en Render + Neon)

Si la empresa cliente exige expresamente evaluar la API REST en Express de `server/`:

1. **Base de Datos en Neon:**
   - Ingrese a [https://neon.tech](https://neon.tech) (plan gratuito).
   - Cree una base de datos PostgreSQL llamada `neondb`.
   - Copie la cadena de conexión con connection pooler (`postgresql://user:pass@ep-xyz-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require`).
   - En su máquina local, abra la terminal en `server/` y ejecute:
     ```powershell
     cd server
     npx prisma db push
     npm run seed
     ```
2. **Servicio Web en Render:**
   - Ingrese a [https://render.com](https://render.com) (plan gratuito).
   - Cree un **"New Web Service"** conectado al repositorio de GitHub.
   - **Root Directory:** `server`
   - **Environment:** `Node`
   - **Build Command:** `npm install && npx prisma generate && npm run build`
   - **Start Command:** `npm run start`
   - **Variables de Entorno en Render:**
     - `PORT` = `3000`
     - `DATABASE_URL` = *(Cadena de conexión de Neon)*
     - `JWT_SECRET` = `un_secreto_seguro_de_mas_de_32_caracteres`
     - `CLIENT_URL` = `https://tu-app.vercel.app`
     - `NODE_ENV` = `production`
     - `CLOUDINARY_CLOUD_NAME` = *(Su cuenta Cloudinary)*
     - `CLOUDINARY_API_KEY` = *(Su API Key)*
     - `CLOUDINARY_API_SECRET` = *(Su API Secret)*
     - `DEMO_MODE` = `false` *(Para evitar que el reseteo borre datos en cada reinicio)*
3. **Keep-Alive (Prevención de Cold Starts):**
   - Regístrese en [https://cron-job.org](https://cron-job.org) y configure un trabajo que ejecute una petición HTTP cada 10 minutos a `https://tu-api.onrender.com/health`.

---

## 6. Checklist de Validación Post-Despliegue

Ejecute la siguiente batería de pruebas funcionales para validar al 100% la demo antes de la presentación oficial:

```
+---------------------------------------------------------------------------------------------------+
| BATERÍA DE PRUEBAS DE HOMOLOGACIÓN Y ACEPTACIÓN COMERCIAL                                         |
+---------------------------------------------------------------------------------------------------+
| #  | Prueba Funcional                      | Procedimiento y Criterio de Éxito            | Estado |
+----+---------------------------------------+----------------------------------------------+--------+
| 01 | Acceso Multidispositivo y Responsive  | Abrir la URL en Desktop (Chrome/Edge) y      |  [ ]   |
|    |                                       | Móvil (iOS Safari / Android Chrome). El      |        |
|    |                                       | diseño debe adaptarse fluidamente.          |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 02 | Recarga de Rutas SPA (Deep Linking)   | Ingresar a /dashboard, /cursos y /admin.     |  [ ]   |
|    |                                       | Presionar F5 (recargar página). No debe      |        |
|    |                                       | mostrar error 404 de Vercel.                 |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 03 | Autenticación con Credenciales Demo   | Iniciar sesión con admin@ipdcompliance.com   |  [ ]   |
|    |                                       | y clave 123456. Debe redirigir al panel.     |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 04 | Alternancia de Tema (Modo Noche)      | En el menú lateral o superior, alternar el   |  [ ]   |
|    |                                       | botón de luna/sol. La paleta institucional   |        |
|    |                                       | debe cambiar instantáneamente.               |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 05 | Carga y Visualización de Cursos       | Navegar al curso "Especialista en            |  [ ]   |
|    |                                       | Compliance". Seleccionar lecciones y marcar  |        |
|    |                                       | casillas de completado.                      |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 06 | Persistencia de Progreso de Alumno    | Cerrar sesión, refrescar el navegador y      |  [ ]   |
|    |                                       | volver a ingresar. Las lecciones marcadas    |        |
|    |                                       | deben permanecer completadas.                |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 07 | Subida de Comprobante de Pago         | Como estudiante, ingresar a /pagos. Subir una|  [ ]   |
|    |                                       | imagen de voucher (PNG/JPG). La imagen debe  |        |
|    |                                       | cargarse en el bucket y aparecer en lista.   |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 08 | Aprobación de Pagos en Consola Admin  | Iniciar sesión como admin. Ir a /admin.      |  [ ]   |
|    |                                       | Ver el comprobante subido por el alumno y    |        |
|    |                                       | presionar el botón "Aprobar".                |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 09 | Mesa de Ayuda y Generación de Tickets | Ir a /soporte. Crear un ticket con título,   |  [ ]   |
|    |                                       | descripción y captura adjunta. El ticket     |        |
|    |                                       | debe crearse y abrirse con ID único.         |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 10 | Visor Público de Tickets (/ticket/:id)| Copiar la URL del ticket generado y abrirla  |  [ ]   |
|    |                                       | en una ventana de incógnito. La consulta     |        |
|    |                                       | y las respuestas deben ser legibles.         |        |
+----+---------------------------------------+----------------------------------------------+--------+
| 11 | Módulo de Mecanografía (Typing)       | Acceder a /mecanografia. Realizar un test de |  [ ]   |
|    |                                       | redacción legal. Debe computar PPM y errores.|  [ ]   |
+----+---------------------------------------+----------------------------------------------+--------+
| 12 | Descarga de Certificados              | Ingresar a /certificados con un usuario con  |  [ ]   |
|    |                                       | curso aprobado. Visualizar acreditación.     |  [ ]   |
+---------------------------------------------------------------------------------------------------+
```

---

## 7. Solución de Problemas Frecuentes (Troubleshooting)

### Error 1: "Faltan las variables de entorno VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY"
- **Causa:** No se configuraron las variables en Vercel o los nombres tienen un error tipográfico.
- **Solución:** En Vercel -> Project Settings -> Environment Variables, asegúrese de que comiencen exactamente con el prefijo `VITE_` y vuelva a desplegar (**Redeploy**).

### Error 2: Las imágenes de los comprobantes aparecen con icono roto o error 403 Forbidden
- **Causa:** Los buckets de Supabase Storage fueron creados en modo Privado (*Private*).
- **Solución:** En Supabase Storage, edite el bucket `payment-files` y active la casilla **"Public bucket"**.

### Error 3: El registro de usuarios arroja "Error sending confirmation email"
- **Causa:** La confirmación de correo está activada en Supabase y no hay un servidor SMTP configurado.
- **Solución:** En Supabase -> Authentication -> Providers -> Email, desactive **"Confirm email"**.

### Error 4: Recargar la página en `/dashboard` arroja "404 Not Found" en Vercel
- **Causa:** Falta el archivo `vercel.json` con la regla de reescritura.
- **Solución:** Verifique que el archivo `vercel.json` se encuentre en la raíz del repositorio y contenga la directiva de rewrites hacia `/index.html`.
