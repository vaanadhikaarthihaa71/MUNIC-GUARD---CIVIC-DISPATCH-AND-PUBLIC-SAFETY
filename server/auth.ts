import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';

export type UserRole = 'citizen' | 'admin';

export interface AuthUser {
  sub: string;
  name: string;
  mobile: string;
  role: UserRole;
  displayRole: string;
  loginTime: number;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      authTokenId?: string;
    }
  }
}

interface TokenPayload extends AuthUser {
  jti: string;
  exp: number;
}

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

// Server-only salted scrypt hashes used exclusively when ADMIN_NAME / ADMIN_MOBILE env vars are unset.
const INITIAL_ADMIN_NAME_SALT = '8aba90166440b4cc411610e15ec4f968';
const INITIAL_ADMIN_NAME_HASH = '058ce80c0957867037a3d4e517f1129ad984cf826f043639606562d8f9d5c04e';
const INITIAL_ADMIN_MOBILE_SALT = '5501ec07f43c97728ab2f5e096056318';
const INITIAL_ADMIN_MOBILE_HASH = '240747465c8b8a3cda97d8a5e7f665bffc3cf31708607dd0b49f02720a0a7bdc';

// Revoked token IDs mapped to expiration timestamp
const revokedTokens = new Map<string, number>();

// Basic per-IP failed attempt tracker
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 20;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function cleanupExpiredState(now: number): void {
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
  for (const [ip, entry] of failedAttempts.entries()) {
    if (entry.resetAt <= now) failedAttempts.delete(ip);
  }
}

function constantTimeDigestEquals(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function verifyScryptHash(value: string, saltHex: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(value, saltHex, 32);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyAdminCredentials(name: string, mobile: string): boolean {
  const envAdminName = process.env.ADMIN_NAME?.trim();
  const envAdminMobile = process.env.ADMIN_MOBILE?.trim();

  if (envAdminName && envAdminMobile) {
    const nameMatch = constantTimeDigestEquals(name, envAdminName);
    const mobileMatch = constantTimeDigestEquals(mobile, envAdminMobile);
    return nameMatch && mobileMatch;
  }

  const nameMatch = verifyScryptHash(name, INITIAL_ADMIN_NAME_SALT, INITIAL_ADMIN_NAME_HASH);
  const mobileMatch = verifyScryptHash(mobile, INITIAL_ADMIN_MOBILE_SALT, INITIAL_ADMIN_MOBILE_HASH);
  return nameMatch && mobileMatch;
}

function isValidCitizenMobile(rawMobile: string): string | null {
  const trimmed = rawMobile.trim();
  // Allow digits, spaces, hyphens, parentheses, and an optional leading +
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return trimmed.startsWith('+') ? `+${digits}` : digits;
}

function signToken(user: AuthUser): string {
  const payload: TokenPayload = {
    ...user,
    jti: crypto.randomUUID(),
    exp: Date.now() + TOKEN_TTL_MS
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload, 'utf8')
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload, 'utf8')
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed !== 'object' || !parsed.jti || !parsed.role || !parsed.exp) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    if (revokedTokens.has(parsed.jti)) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'citizen') return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
    return;
  }

  req.authUser = {
    sub: payload.sub,
    name: payload.name,
    mobile: payload.mobile,
    role: payload.role,
    displayRole: payload.displayRole,
    loginTime: payload.loginTime
  };
  req.authTokenId = payload.jti;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.authUser?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const existing = failedAttempts.get(ip);
  if (!existing || existing.resetAt <= now) {
    failedAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

export const authRouter = express.Router();

authRouter.post('/login', (req: Request, res: Response) => {
  const now = Date.now();
  cleanupExpiredState(now);

  const ip = getClientIp(req);
  const attempt = failedAttempts.get(ip);
  if (attempt && attempt.resetAt > now && attempt.count >= MAX_FAILED_ATTEMPTS) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });
    return;
  }

  const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
  const rawMobile = typeof req.body?.mobile === 'string' ? req.body.mobile : '';

  const name = rawName.trim();
  const mobile = rawMobile.trim();

  if (!name || !mobile) {
    recordFailedAttempt(ip);
    res.status(400).json({ error: 'Please enter both your full name and mobile number.' });
    return;
  }

  if (name.length > 100 || mobile.length > 30) {
    recordFailedAttempt(ip);
    res.status(400).json({ error: 'Please check your entered name and mobile number.' });
    return;
  }

  // Server-side automatic role detection (never exposed in client code)
  if (verifyAdminCredentials(name, mobile)) {
    failedAttempts.delete(ip);
    const user: AuthUser = {
      sub: `admin:${crypto.createHash('sha256').update(name).digest('hex').slice(0, 12)}`,
      name: 'Administrator',
      mobile,
      role: 'admin',
      displayRole: 'Administrator',
      loginTime: now
    };
    const token = signToken(user);
    res.json({ token, user });
    return;
  }

  // Citizen validation
  if (name.length < 2) {
    recordFailedAttempt(ip);
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }

  const normalizedMobile = isValidCitizenMobile(mobile);
  if (!normalizedMobile) {
    recordFailedAttempt(ip);
    res.status(400).json({ error: 'Please enter a valid mobile number (10 to 15 digits).' });
    return;
  }

  failedAttempts.delete(ip);
  const user: AuthUser = {
    sub: `citizen:${crypto.createHash('sha256').update(`${name}:${normalizedMobile}`).digest('hex').slice(0, 12)}`,
    name,
    mobile: normalizedMobile,
    role: 'citizen',
    displayRole: 'Verified Citizen',
    loginTime: now
  };
  const token = signToken(user);
  res.json({ token, user });
});

authRouter.get('/session', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.authUser });
});

authRouter.post('/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      revokedTokens.set(payload.jti, payload.exp);
    }
  }
  res.json({ ok: true });
});
