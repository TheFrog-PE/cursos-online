/**
 * Vercel Serverless Function ($0 Hobby tier) for transactional emails via Resend Free (3,000/mo).
 * Configure RESEND_API_KEY and optional EMAIL_FROM in Vercel Environment Variables to activate.
 */
interface EmailRequestBody {
  to?: string;
  subject?: string;
  html?: string;
}

export default async function handler(
  req: { method?: string; body?: EmailRequestBody },
  res: { status: (code: number) => { json: (data: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'Plataforma Educativa <onboarding@resend.dev>';
  const { to, subject, html } = req.body || {};

  if (!to || !subject || !html) {
    res.status(400).json({ error: 'Faltan campos requeridos (to, subject, html).' });
    return;
  }

  if (!apiKey) {
    res.status(200).json({
      queued: false,
      mode: 'demo',
      message: 'RESEND_API_KEY no configurada; correo omitido en modo demo.',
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
      body: JSON.stringify({ from, to: [to], subject, html }),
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
