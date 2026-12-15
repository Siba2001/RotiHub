import crypto from 'node:crypto';

const COOKIE_NAME = 'rotihub_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 12;

const failedAttempts = new Map();

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest();
}

function safeEqual(a, b) {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function getSigningKey() {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    return explicit;
  }
  const pass = process.env.ADMIN_PASSWORD || '';
  const user = process.env.ADMIN_USERNAME || '';
  if (!pass || !user) return null;
  return crypto.scryptSync(`${user}:${pass}`, 'rotihub-vercel-session-salt', 32).toString('hex');
}

function createToken(username, key) {
  const payload = {
    usr: username,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token, key) {
  if (!token || !key || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function buildCookieHeader(value, maxAgeSeconds, isHttps) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (now > entry.resetAt) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailure(ip) {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

export default async function handler(req, res) {
  const adminUser = process.env.ADMIN_USERNAME?.trim() || '';
  const adminPass = process.env.ADMIN_PASSWORD || '';
  const configured = Boolean(adminUser && adminPass);
  const signingKey = getSigningKey();
  const isHttps =
    req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';

  if (req.method === 'GET') {
    const cookies = parseCookies(req.headers.cookie);
    const session = verifyToken(cookies[COOKIE_NAME], signingKey);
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
    recordFailure(ip);
    return sendJson(res, 401, { error: 'Invalid Admin ID or password.' });
  }

  failedAttempts.delete(ip);
  const token = createToken(adminUser, signingKey);
  return sendJson(
    res,
    200,
    { authenticated: true, user: { username: adminUser } },
    { 'Set-Cookie': buildCookieHeader(token, Math.floor(SESSION_TTL_MS / 1000), isHttps) }
  );
}
