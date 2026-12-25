import {
  SESSION_TTL_MS,
  buildCookieHeader,
  clearAuthFailures,
  createSessionToken,
  getAdminSession,
  getClientIp,
  getSigningKey,
  isRateLimited,
  readJsonBody,
  recordAuthFailure,
  safeEqual,
  sendJson,
} from './_lib/auth.js';

export default async function handler(req, res) {
  const adminUser = process.env.ADMIN_USERNAME?.trim() || '';
  const adminPass = process.env.ADMIN_PASSWORD || '';
  const configured = Boolean(adminUser && adminPass);
  const signingKey = getSigningKey();
  const isHttps =
    req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';

  if (req.method === 'GET') {
    const session = getAdminSession(req);
    return sendJson(res, 200, {
      configured,
      authenticated: Boolean(session),
      user: session ? { username: session.usr } : null,
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body.' });
  }

  if (body.action === 'logout') {
    return sendJson(
      res,
      200,
      { ok: true },
      { 'Set-Cookie': buildCookieHeader('', 0, isHttps) }
    );
  }

  if (!configured || !signingKey) {
    return sendJson(res, 503, {
      error:
        'Admin credentials are not configured. Set ADMIN_USERNAME and ADMIN_PASSWORD in your .env file (or Vercel Environment Variables).',
    });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return sendJson(res, 429, {
      error: 'Too many failed sign-in attempts. Please wait 10 minutes and try again.',
    });
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password || !safeEqual(username, adminUser) || !safeEqual(password, adminPass)) {
    recordAuthFailure(ip);
    return sendJson(res, 401, { error: 'Invalid Admin ID or password.' });
  }

  clearAuthFailures(ip);
  const token = createSessionToken(adminUser, signingKey);
  return sendJson(
    res,
    200,
    { authenticated: true, user: { username: adminUser } },
    { 'Set-Cookie': buildCookieHeader(token, Math.floor(SESSION_TTL_MS / 1000), isHttps) }
  );
}
