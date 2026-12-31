/**
 * Vercel Serverless Function ($0 Hobby tier) for secure administrative user creation.
 * Prevents overwriting the active Admin session in the browser (which client-side signUp causes)
 * and securely assigns the requested role ('ADMIN' | 'EDITOR' | 'STUDENT') only after verifying
 * the caller holds an active ADMIN session in Supabase.
 */
interface AdminCreateUserBody {
  name?: string;
  email?: string;
  password?: string;
  role?: 'ADMIN' | 'EDITOR' | 'STUDENT';
}

export default async function handler(
  req: { method?: string; headers?: Record<string, string | string[] | undefined>; body?: AdminCreateUserBody },
  res: { status: (code: number) => { json: (data: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const authHeaderRaw = req.headers?.authorization || req.headers?.Authorization;
  const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] : authHeaderRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No autorizado: se requiere token Bearer de Administrador.' });
    return;
  }
  const adminJwt = authHeader.slice('Bearer '.length).trim();

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    res.status(503).json({ error: 'Supabase no configurado en el servidor.' });
    return;
  }

  // 1. Verify caller JWT and confirm caller is ADMIN in public.profiles
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${adminJwt}`, apikey: supabaseAnonKey },
  });
  if (!userRes.ok) {
    res.status(401).json({ error: 'Sesión de administrador inválida o expirada.' });
    return;
  }
  const caller = (await userRes.json()) as { id?: string };
  if (!caller?.id) {
    res.status(401).json({ error: 'No se pudo identificar al administrador.' });
    return;
  }

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(caller.id)}&select=role,status`,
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

  // 2. Validate payload
  const cleanName = (req.body?.name || '').trim();
  const cleanEmail = (req.body?.email || '').toLowerCase().trim();
  const password = req.body?.password || '';
  const requestedRole = req.body?.role && ['ADMIN', 'EDITOR', 'STUDENT'].includes(req.body.role)
    ? req.body.role
    : 'STUDENT';

  if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || password.length < 6) {
    res.status(400).json({ error: 'Datos inválidos. Verifica nombre, correo y contraseña (mín. 6 caracteres).' });
    return;
  }

  // 3A. Preferred path: Supabase Admin API with SUPABASE_SERVICE_ROLE_KEY (sets app_metadata.role directly)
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

    const createdData = (await adminCreateRes.json().catch(() => ({}))) as { id?: string; msg?: string; message?: string };
    if (!adminCreateRes.ok || !createdData.id) {
      res.status(adminCreateRes.status || 400).json({
        error: createdData.msg || createdData.message || 'No se pudo crear el usuario en Supabase Auth.',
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

  // 3B. $0 Anon+RLS server-side signup (does not touch Admin browser session) + admin_set_profile_role RPC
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
    msg?: string;
    error_description?: string;
  };
  const newUserId = signupData.user?.id || signupData.id;

  if (!signupRes.ok || !newUserId) {
    res.status(signupRes.status || 400).json({
      error: signupData.msg || signupData.error_description || 'Error al registrar el usuario.',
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
