/**
 * Vercel Serverless Function ($0 Hobby tier) for secure administrative user creation.
 * Hardened with:
 * - Same-origin verification & sliding-window rate limiting per IP and Admin user (429)
 * - Strict Supabase JWT validation + UUID check + active ADMIN verification in public.profiles
 * - Server-only SUPABASE_SERVICE_ROLE_KEY isolation (never exposed to browser)
 */
import {
  checkSlidingRateLimit,
  getClientIp,
  isTrustedSameOrigin,
  isValidUuid,
  type ServerlessRequestLike,
  type ServerlessResponseLike,
} from './_security';

interface AdminCreateUserBody {
  name?: string;
  email?: string;
  password?: string;
  role?: 'ADMIN' | 'EDITOR' | 'STUDENT';
  _hp?: string;
}

export default async function handler(
  req: ServerlessRequestLike & { body?: AdminCreateUserBody },
  res: ServerlessResponseLike
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isTrustedSameOrigin(req)) {
    res.status(403).json({ error: 'Solicitud bloqueada por política de origen.' });
    return;
  }

  if (typeof req.body?._hp === 'string' && req.body._hp.trim().length > 0) {
    res.status(400).json({ error: 'Solicitud inválida.' });
    return;
  }

  const clientIp = getClientIp(req);
  const ipLimit = checkSlidingRateLimit(`admin-create:ip:${clientIp}`, 12, 60_000);
  if (!ipLimit.allowed) {
    res.setHeader?.('Retry-After', String(ipLimit.retryAfterSeconds));
    res.status(429).json({
      error: `Demasiadas solicitudes de creación. Espera ${ipLimit.retryAfterSeconds}s.`,
    });
    return;
  }

  const authHeaderRaw = req.headers?.authorization || req.headers?.Authorization;
  const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] : authHeaderRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No autorizado: se requiere token Bearer de Administrador.' });
    return;
  }
  const adminJwt = authHeader.slice('Bearer '.length).trim();
  if (!adminJwt || adminJwt.length > 4096) {
    res.status(401).json({ error: 'Token Bearer inválido.' });
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    res.status(503).json({ error: 'Servicio de autenticación no configurado en el servidor.' });
    return;
  }

  // 1. Verify caller JWT and confirm caller is an active ADMIN in public.profiles
  let callerId = '';
  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${adminJwt}`, apikey: supabaseAnonKey },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: 'Sesión de administrador inválida o expirada.' });
      return;
    }
    const caller = (await userRes.json()) as { id?: string };
    if (!isValidUuid(caller?.id)) {
      res.status(401).json({ error: 'No se pudo identificar al administrador.' });
      return;
    }
    callerId = caller.id.trim();
  } catch {
    res.status(401).json({ error: 'Fallo al verificar sesión de administrador.' });
    return;
  }

  const adminLimit = checkSlidingRateLimit(`admin-create:user:${callerId}`, 10, 60_000);
  if (!adminLimit.allowed) {
    res.setHeader?.('Retry-After', String(adminLimit.retryAfterSeconds));
    res.status(429).json({
      error: `Límite temporal alcanzado. Espera ${adminLimit.retryAfterSeconds}s.`,
    });
    return;
  }

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(callerId)}&select=role,status`,
    {
      headers: { Authorization: `Bearer ${adminJwt}`, apikey: supabaseAnonKey },
    }
  );
  const profiles = profileRes.ok
    ? ((await profileRes.json()) as Array<{ role?: string; status?: string }>)
    : [];
  if (profiles[0]?.role !== 'ADMIN' || profiles[0]?.status === 'Inactivo') {
    res.status(403).json({ error: 'Acceso denegado: solo un ADMIN activo puede crear usuarios.' });
    return;
  }

  // 2. Validate payload strictly
  const cleanName = (req.body?.name || '').trim().slice(0, 120);
  const cleanEmail = (req.body?.email || '').toLowerCase().trim();
  const password = req.body?.password || '';
  const requestedRole =
    req.body?.role && ['ADMIN', 'EDITOR', 'STUDENT'].includes(req.body.role)
      ? req.body.role
      : 'STUDENT';

  if (
    !cleanName ||
    !cleanEmail ||
    cleanEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
    password.length < 6 ||
    password.length > 128
  ) {
    res.status(400).json({ error: 'Datos inválidos. Verifica nombre, correo y contraseña (mín. 6 caracteres).' });
    return;
  }

  // 3A. Preferred path: Supabase Admin API with server-only SUPABASE_SERVICE_ROLE_KEY
  if (serviceRoleKey) {
    const adminCreateRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: { name: cleanName },
        app_metadata: { role: requestedRole },
      }),
    });

    const createdData = (await adminCreateRes.json().catch(() => ({}))) as { id?: string };
    if (!adminCreateRes.ok || !createdData.id) {
      res.status(400).json({
        error: 'No se pudo crear el usuario (verifica que el correo no esté registrado).',
      });
      return;
    }

    res.status(200).json({
      user: {
        id: createdData.id,
        name: cleanName,
        email: cleanEmail,
        role: requestedRole,
        status: 'Activo',
        lastActivity: 'Ahora',
      },
    });
    return;
  }

  // 3B. $0 Anon+RLS server-side signup (does not overwrite Admin browser session) + admin_set_profile_role RPC
  const signupRes = await fetch(`${supabaseUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: cleanEmail,
      password,
      data: { name: cleanName },
    }),
  });

  const signupData = (await signupRes.json().catch(() => ({}))) as {
    id?: string;
    user?: { id?: string };
  };
  const newUserId = signupData.user?.id || signupData.id;

  if (!signupRes.ok || !isValidUuid(newUserId)) {
    res.status(400).json({
      error: 'No se pudo registrar el usuario (verifica que el correo no exista).',
    });
    return;
  }

  if (requestedRole !== 'STUDENT') {
    await fetch(`${supabaseUrl}/rest/v1/rpc/admin_set_profile_role`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminJwt}`,
        apikey: supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target_user_id: newUserId,
        target_role: requestedRole,
      }),
    });
  }

  res.status(200).json({
    user: {
      id: newUserId,
      name: cleanName,
      email: cleanEmail,
      role: requestedRole,
      status: 'Activo',
      lastActivity: 'Ahora',
    },
  });
}
