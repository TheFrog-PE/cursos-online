/**
 * Vercel Serverless Function ($0 Hobby tier) for transactional emails via Resend Free (3,000/mo).
 * Hardened against Open Relay: requires valid Supabase JWT Bearer token, validates caller role,
 * restricts allowed subject prefixes, and limits STUDENTS to sending only to their own verified email.
 */
interface EmailRequestBody {
  to?: string;
  subject?: string;
  html?: string;
}

const ALLOWED_SUBJECT_PREFIXES = [
  'Confirmación de inscripción:',
  'Acceso habilitado:',
  'Certificado emitido:',
  'Actualización de soporte:',
  'Notificación institucional:',
];

export default async function handler(
  req: { method?: string; headers?: Record<string, string | string[] | undefined>; body?: EmailRequestBody },
  res: { status: (code: number) => { json: (data: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const authHeaderRaw = req.headers?.authorization || req.headers?.Authorization;
  const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] : authHeaderRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No autorizado: se requiere token Bearer de sesión.' });
    return;
  }
  const jwt = authHeader.slice('Bearer '.length).trim();
  if (!jwt) {
    res.status(401).json({ error: 'Token Bearer vacío.' });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    res.status(503).json({ error: 'Supabase no configurado en el servidor.' });
    return;
  }

  // 1. Validate JWT against Supabase Auth
  let callerId = '';
  let callerEmail = '';
  try {
    const userRes = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${jwt}`,
        apikey: supabaseAnonKey,
      },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: 'Token de sesión inválido o expirado.' });
      return;
    }
    const authUser = (await userRes.json()) as { id?: string; email?: string };
    if (!authUser?.id || !authUser?.email) {
      res.status(401).json({ error: 'No se pudo verificar la identidad del usuario.' });
      return;
    }
    callerId = authUser.id;
    callerEmail = authUser.email.toLowerCase().trim();
  } catch {
    res.status(401).json({ error: 'Fallo al validar token con Supabase Auth.' });
    return;
  }

  // 2. Fetch caller role from public.profiles under caller's RLS context
  let callerRole = 'STUDENT';
  try {
    const profileRes = await fetch(
      `${supabaseUrl.replace(/\/$/, '')}/rest/v1/profiles?id=eq.${encodeURIComponent(callerId)}&select=role,status`,
      {
        headers: {
          Authorization: `Bearer ${jwt}`,
          apikey: supabaseAnonKey,
        },
      }
    );
    if (profileRes.ok) {
      const rows = (await profileRes.json()) as Array<{ role?: string; status?: string }>;
      if (rows[0]?.status === 'Inactivo') {
        res.status(403).json({ error: 'Cuenta inactiva.' });
        return;
      }
      callerRole = rows[0]?.role || 'STUDENT';
    }
  } catch {
    callerRole = 'STUDENT';
  }

  const { to, subject, html } = req.body || {};
  const cleanTo = typeof to === 'string' ? to.toLowerCase().trim() : '';
  const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
  const cleanHtml = typeof html === 'string' ? html.trim() : '';

  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo) || !cleanSubject || !cleanHtml) {
    res.status(400).json({ error: 'Campos requeridos inválidos (to, subject, html).' });
    return;
  }

  if (cleanHtml.length > 16000 || cleanSubject.length > 180) {
    res.status(400).json({ error: 'Contenido del correo excede el límite permitido.' });
    return;
  }

  // 3. Enforce allowed subject prefixes & recipient rules
  const hasAllowedPrefix = ALLOWED_SUBJECT_PREFIXES.some((prefix) => cleanSubject.startsWith(prefix));
  if (!hasAllowedPrefix) {
    res.status(403).json({ error: 'Asunto no permitido por la política transaccional.' });
    return;
  }

  if (callerRole !== 'ADMIN' && callerRole !== 'EDITOR' && cleanTo !== callerEmail) {
    res.status(403).json({ error: 'Un estudiante solo puede solicitar confirmaciones a su propio correo.' });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Plataforma Educativa <onboarding@resend.dev>';

  if (!apiKey) {
    res.status(200).json({
      queued: false,
      mode: 'demo',
      message: 'RESEND_API_KEY no configurada; correo omitido.',
    });
    return;
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [cleanTo], subject: cleanSubject, html: cleanHtml }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      res.status(response.status).json({ error: 'Error al enviar correo', details: data });
      return;
    }

    res.status(200).json({ queued: true, data });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Error interno' });
  }
}
