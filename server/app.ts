import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import {
  ADMIN_ROLES,
  CAMERA_MANAGER_ROLES,
  CAMERA_NEARBY_RADIUS_KM,
  CONTENT_WRITER_ROLES,
  LANGUAGES,
  MEDIA_MODERATOR_ROLES,
  ROLES,
  SYSTEM_ADMIN_ROLES,
  adminBootstrapSchema,
  arExperienceCreateSchema,
  arModelCreateSchema,
  assistantAskSchema,
  cameraAuthorizationSchema,
  cameraCreateSchema,
  cameraUpdateSchema,
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  locationCreateSchema,
  loginSchema,
  googleAuthSchema,
  appStateSchema,
  moderateSubmissionSchema,
  profileUpdateSchema,
  promoteSubmissionSchema,
  questProgressSchema,
  quizSubmitSchema,
  registerSchema,
  resetPasswordSchema,
  submissionCreateSchema,
  type Language,
  type Role,
} from '../shared/contracts.ts';
import { createDefense } from './lib/defense.ts';
import { GoogleTokenError, googleClientIds, verifyGoogleIdToken } from './lib/google.ts';
import { initPersistence, type SupabasePersistence } from './db/persistence.ts';
import { createStore, type AppStore, type StoredAppState, type StoredSession, type StoredUser } from './store.ts';
import { AppError, formatZodError } from './lib/errors.ts';
import {
  generateOpaqueToken,
  hashIp,
  hashPassword,
  safeFetchExternalPage,
  sha256Hex,
  verifyDummyPassword,
  verifyPassword,
} from './lib/security.ts';
import { haversineKm } from './lib/geo.ts';
import { askAssistant, listAvailableAiModels } from './services/assistant.ts';
import {
  resolveWebsitePhotorealisticThumbs,
  searchWikimediaCommonsPhoto,
} from './services/mediaResolver.ts';
import {
  enrichMonument,
  fetchDistrictGeometry,
  fetchLiveWeather,
  resolvePlaceByCoords,
  resolvePlaceByQuery,
  searchGlobalPlaces,
} from './services/worldExplorer.ts';
import {
  getGlobalCityById,
  getGlobalDirectoryStats,
  getNearbyGlobalCities,
  listAllGlobalProvinces,
  listGlobalCities,
  listGlobalCountries,
  listGlobalStates,
  queryWorldDistrictsCompat,
} from './services/globalDirectory.ts';
import {
  dedupeThumbnails,
  fetchChronosWikiSummary,
  fetchWorldMonitorNews,
  getChronosCivilizations,
  getChronosFigures,
  getFiguresTotalCount,
  getTimelineSnapshot,
  listChronosEpochs,
  resolveHubThumbnails,
  resolveWikiThumbnailsBatch,
  runPrimeResearch,
  searchWikiLive,
} from './services/chronosService.ts';
import { getLocalizedWikiArticle, getWikidataLabelsBatch, translateTextsBatch } from './services/localization.ts';

declare global {
  namespace Express {
    interface Request {
      user?: StoredUser;
      sessionId?: string;
      authViaCookie?: boolean;
      requestId?: string;
    }
  }
}

const SESSION_COOKIE = 'heritagear_session';

function parseLang(raw: unknown): Language {
  if (typeof raw === 'string' && (LANGUAGES as readonly string[]).includes(raw)) {
    return raw as Language;
  }
  return 'en';
}

function parseBody<T>(schema: { safeParse: (d: unknown) => { success: boolean; data?: T; error?: { issues: { path: PropertyKey[]; message: string }[] } } }, data: unknown): T {
  const res = schema.safeParse(data);
  if (!res.success) {
    throw new AppError(400, 'BAD_REQUEST', 'Invalid request data', formatZodError(res.error!));
  }
  return res.data as T;
}

// Bounded sliding-window rate limiter (disabled in NODE_ENV=test unless TEST_RATE_LIMITS=on).
// Two independent keys are supported: 'client' (req.ip, honours TRUST_PROXY) and 'socket'
// (the raw TCP peer address, which a client can never spoof). Running both means a spoofed
// X-Forwarded-For can at worst move a caller between client buckets, never past the socket cap.
type LimiterKind = 'client' | 'socket';
const MAX_RATE_LIMIT_KEYS = 20_000;

function createRateLimiter(
  maxRequests: number,
  windowMs: number,
  opts?: { skipPaths?: Set<string>; kind?: LimiterKind },
) {
  const hits = new Map<string, number[]>();
  const skipPaths = opts?.skipPaths;
  const kind: LimiterKind = opts?.kind ?? 'client';
  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.NODE_ENV === 'test' && process.env.TEST_RATE_LIMITS !== 'on') return next();
    if (skipPaths && skipPaths.has(req.path)) return next();
    const peer = kind === 'socket' ? req.socket.remoteAddress : req.ip;
    const key = `${kind === 'socket' ? 's' : 'c'}:${peer || 'unknown'}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const previous = hits.get(key) ?? [];
    // Sliding window: drop timestamps that fell out of the window.
    let start = 0;
    while (start < previous.length && previous[start] <= cutoff) start += 1;
    const arr = start > 0 ? previous.slice(start) : previous;
    if (arr.length >= maxRequests) {
      hits.set(key, arr);
      const retryAfterSec = Math.max(1, Math.ceil((arr[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again shortly.'));
    }
    arr.push(now);
    hits.set(key, arr);
    if (hits.size > MAX_RATE_LIMIT_KEYS) {
      // Evict empty/expired buckets first, then oldest-inserted ones to keep memory bounded.
      for (const [k, v] of hits.entries()) {
        if (v.length === 0 || v[v.length - 1] <= cutoff) hits.delete(k);
      }
      while (hits.size > MAX_RATE_LIMIT_KEYS) {
        const oldest = hits.keys().next().value;
        if (oldest === undefined) break;
        hits.delete(oldest);
      }
    }
    return next();
  };
}

// Bounded per-account login throttle: slows distributed password guessing that rotates IPs.
const LOGIN_MAX_FAILURES = 8;
const LOGIN_WINDOW_MS = 15 * 60_000;
const LOGIN_LOCKOUT_MS = 15 * 60_000;
const MAX_TRACKED_LOGIN_KEYS = 20_000;

function createLoginThrottle() {
  const failures = new Map<string, { count: number; firstAt: number; lockedUntil: number }>();

  const prune = (now: number) => {
    for (const [k, v] of failures.entries()) {
      if (v.lockedUntil <= now && now - v.firstAt > LOGIN_WINDOW_MS) failures.delete(k);
    }
    while (failures.size > MAX_TRACKED_LOGIN_KEYS) {
      const oldest = failures.keys().next().value;
      if (oldest === undefined) break;
      failures.delete(oldest);
    }
  };

  return {
    retryAfterSeconds(email: string): number {
      const entry = failures.get(email);
      if (!entry) return 0;
      const now = Date.now();
      if (entry.lockedUntil > now) return Math.ceil((entry.lockedUntil - now) / 1000);
      return 0;
    },
    recordFailure(email: string): void {
      const now = Date.now();
      const entry = failures.get(email);
      if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) {
        failures.delete(email);
        failures.set(email, { count: 1, firstAt: now, lockedUntil: 0 });
      } else {
        entry.count += 1;
        if (entry.count >= LOGIN_MAX_FAILURES) {
          entry.lockedUntil = now + LOGIN_LOCKOUT_MS;
          entry.count = 0;
          entry.firstAt = now;
        }
      }
      if (failures.size > MAX_TRACKED_LOGIN_KEYS) prune(now);
    },
    clear(email: string): void {
      failures.delete(email);
    },
    prune,
  };
}

const MAX_SESSIONS_PER_USER = 20;
const MAX_TOTAL_SESSIONS = 50_000;

export async function createApp(customStore?: AppStore) {
  const store = customStore ?? createStore();
  await store.initEnvAdmin();

  const app = express();
  // Number of reverse-proxy hops to trust for req.ip (default 1, matching the previous behaviour).
  // Set TRUST_PROXY=false when the app is exposed directly to clients so X-Forwarded-For is ignored.
  {
    const raw = process.env.TRUST_PROXY?.trim();
    let trust: boolean | number | string = 1;
    if (raw !== undefined && raw !== '') {
      if (raw === 'false' || raw === '0') trust = false;
      else if (raw === 'true') trust = true;
      else if (/^\d+$/.test(raw)) trust = Number(raw);
      else trust = raw;
    }
    app.set('trust proxy', trust);
  }
  app.disable('x-powered-by');
  // Escape <, >, & in JSON responses as defense-in-depth against JSON-in-HTML XSS.
  app.set('json escape', true);

  // Security headers. CSP is left unset (MapLibre/tiles would break) except for frame-ancestors,
  // and framing is only restricted in production (or whenever ALLOW_IFRAME_EMBED is not 'true')
  // so that trusted preview iframes keep working while real deployments cannot be clickjacked.
  const allowIframeEmbed = process.env.ALLOW_IFRAME_EMBED === 'true';
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
      // Allow Google Identity Services sign-in popups to communicate back to the opener tab.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    }),
  );
  app.use((_req, res, next) => {
    if (!allowIframeEmbed) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
    }
    next();
  });
  app.use(compression());
  app.use(cookieParser());
  // Netlify Functions (serverless-http) pre-populates req.body with the raw payload as a Buffer.
  // body-parser sees `body` already present and treats the stream as read, so decode JSON here.
  // In a normal Node server req.body is undefined at this point and this is a no-op.
  app.use((req, _res, next) => {
    const raw: unknown = req.body;
    if (Buffer.isBuffer(raw) || typeof raw === 'string') {
      const text = Buffer.isBuffer(raw) ? raw.toString('utf8') : raw;
      if (text.trim()) {
        try {
          req.body = JSON.parse(text);
        } catch {
          req.body = undefined;
        }
      } else {
        req.body = {};
      }
    }
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  // Attach request ID
  app.use((req, res, next) => {
    req.requestId = crypto.randomUUID().slice(0, 12);
    res.setHeader('X-Request-Id', req.requestId);
    next();
  });

  // Strict CORS allowlist (never wildcard with credentials)
  const configuredOrigins = new Set(
    [
      process.env.WEB_ORIGIN,
      ...(process.env.CORS_EXTRA_ORIGINS?.split(',') ?? []),
    ]
      .map((s) => s?.trim())
      .filter((s): s is string => Boolean(s)),
  );

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Vary', 'Origin');
      const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
      let sameHost = false;
      try {
        sameHost = Boolean(host) && new URL(origin).host === host;
      } catch {
        sameHost = false;
      }
      if (sameHost || configuredOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Max-Age', '600');
      }
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    return next();
  });

  // Session index: O(1) token-hash lookup instead of scanning every session on each request.
  const sessionByTokenHash = new Map<string, StoredSession>();
  const loginThrottle = createLoginThrottle();
  const pendingRegistrations = new Set<string>();

  // Passive anti-probing defense: decoy endpoints + honeytoken credentials + auto-ban of the
  // source IP (see server/lib/defense.ts — it never attacks or fingerprints the caller).
  const defense = createDefense({
    enabled: process.env.DEFENSE_DECOYS_ENABLED !== 'false',
    decoyAdminEmail: process.env.DECOY_ADMIN_EMAIL,
    decoyAdminPassword: process.env.DECOY_ADMIN_PASSWORD,
    decoyApiToken: process.env.DECOY_API_TOKEN,
    onEvent: (event) => {
      store.writeAudit({
        actorId: null,
        actorEmail: null,
        action: event.kind,
        entityType: 'Defense',
        entityId: event.kind,
        metadata: { ip: event.ip, method: event.method, path: event.path, detail: event.detail ?? null },
        ipHash: event.ip ? hashIp(event.ip) : null,
      });
    },
  });
  app.use((req, res, next) => defense.middleware(req, res, next));

  // Optional Supabase persistence (enabled when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set).
  let persistence: SupabasePersistence | null = null;
  // Any successful mutating request schedules a debounced diff-sync; periodic sync is a safety net.
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      res.on('finish', () => {
        if (persistence && res.statusCode < 400) persistence.schedule();
      });
    }
    next();
  });

  const revokeSession = (sessionId: string): void => {
    const sess = store.sessions.get(sessionId);
    if (sess) sessionByTokenHash.delete(sess.tokenHash);
    store.sessions.delete(sessionId);
  };

  const revokeUserSessions = (userId: string, exceptSessionId?: string): void => {
    for (const [sid, sess] of store.sessions.entries()) {
      if (sess.userId !== userId || sid === exceptSessionId) continue;
      sessionByTokenHash.delete(sess.tokenHash);
      store.sessions.delete(sid);
    }
  };

  // Periodically evict expired sessions and reset tokens so memory cannot grow without bound.
  const maintenanceTimer = setInterval(() => {
    const now = Date.now();
    for (const [sid, sess] of store.sessions.entries()) {
      if (sess.expiresAt <= now) {
        sessionByTokenHash.delete(sess.tokenHash);
        store.sessions.delete(sid);
      }
    }
    for (const [tid, token] of store.resetTokens.entries()) {
      if (token.expiresAt <= now || token.usedAt) store.resetTokens.delete(tid);
    }
    loginThrottle.prune(now);
  }, 5 * 60_000);
  maintenanceTimer.unref?.();

  // Attach session from Bearer token (primary) OR cookie (secondary)
  app.use((req, res, next) => {
    const authHeader = req.headers.authorization;
    let rawToken: string | undefined;
    let viaCookie = false;
    if (authHeader?.startsWith('Bearer ')) {
      rawToken = authHeader.slice(7).trim();
    } else if (req.cookies?.[SESSION_COOKIE]) {
      rawToken = String(req.cookies[SESSION_COOKIE]);
      viaCookie = true;
    }
    if (rawToken && rawToken.length >= 16 && rawToken.length <= 512) {
      const tokenHash = sha256Hex(rawToken);
      const sess = sessionByTokenHash.get(tokenHash);
      if (sess) {
        if (sess.expiresAt <= Date.now()) {
          revokeSession(sess.id);
        } else {
          const user = store.users.get(sess.userId);
          if (user) {
            req.user = user;
            req.sessionId = sess.id;
            req.authViaCookie = viaCookie;
            // Never let shared caches or intermediaries store authenticated responses.
            res.setHeader('Cache-Control', 'no-store');
            if (Date.now() - sess.lastUsedAt > 3600_000) sess.lastUsedAt = Date.now();
          } else {
            revokeSession(sess.id);
          }
        }
      }
    }
    next();
  });

  // CSRF defense for state-changing cookie-authenticated requests
  const csrfGuard = (req: Request, _res: Response, next: NextFunction) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
    if (!req.authViaCookie) return next();
    const xReq = req.headers['x-requested-with'];
    if (xReq === 'HeritageAR') return next();
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    if (origin && host) {
      try {
        if (new URL(origin).host === host) return next();
      } catch {
        // reject below
      }
    }
    return next(new AppError(403, 'FORBIDDEN', 'CSRF verification failed for cookie-authenticated mutation.'));
  };

  const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    }
    return next();
  };

  const requireRole = (allowed: readonly Role[]) => (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    if (!allowed.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Insufficient role for this action.'));
    }
    return next();
  };

  const issueSession = (res: Response, req: Request, userId: string): string => {
    // Cap concurrent sessions per user (evict the least-recently-used) and globally.
    const userSessions = [...store.sessions.values()]
      .filter((s) => s.userId === userId)
      .sort((a, b) => a.lastUsedAt - b.lastUsedAt);
    while (userSessions.length >= MAX_SESSIONS_PER_USER) {
      const oldest = userSessions.shift();
      if (oldest) revokeSession(oldest.id);
    }
    if (store.sessions.size >= MAX_TOTAL_SESSIONS) {
      const oldest = [...store.sessions.values()].sort((a, b) => a.lastUsedAt - b.lastUsedAt)[0];
      if (oldest) revokeSession(oldest.id);
    }

    const rawToken = generateOpaqueToken(32);
    const ttlHours = Math.max(1, Math.min(24 * 30, Number(process.env.SESSION_TTL_HOURS ?? 168) || 168));
    const sess: StoredSession = {
      id: `ses-${crypto.randomUUID().slice(0, 12)}`,
      tokenHash: sha256Hex(rawToken),
      userId,
      expiresAt: Date.now() + ttlHours * 3600_000,
      lastUsedAt: Date.now(),
      userAgent: req.headers['user-agent']?.slice(0, 200) ?? null,
      ipHash: hashIp(req.ip),
    };
    store.sessions.set(sess.id, sess);
    sessionByTokenHash.set(sess.tokenHash, sess);
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Max-Age=${ttlHours * 3600}; SameSite=${isHttps ? 'None; Secure; Partitioned' : 'Lax'}`,
    );
    res.setHeader('Cache-Control', 'no-store');
    return rawToken;
  };

  const clearSessionCookie = (res: Response) => {
    // Clear both the HTTP (Lax) and HTTPS (None; Secure; Partitioned) cookie variants.
    res.setHeader('Set-Cookie', [
      `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax`,
      `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure; Partitioned`,
    ]);
  };

  // Rate limiters. Each route pairs a 'client' limiter with a 'socket' limiter so spoofed
  // X-Forwarded-For headers cannot lift the per-connection ceiling.
  const apiLimiter = createRateLimiter(600, 60_000, { skipPaths: new Set(['/health', '/translate']) });
  const apiSocketLimiter = createRateLimiter(3000, 60_000, { kind: 'socket', skipPaths: new Set(['/health', '/translate']) });
  const translateLimiter = createRateLimiter(60, 60_000);
  const translateSocketLimiter = createRateLimiter(300, 60_000, { kind: 'socket' });
  const authLimiter = createRateLimiter(30, 15 * 60_000);
  const authSocketLimiter = createRateLimiter(60, 15 * 60_000, { kind: 'socket' });
  const assistantLimiter = createRateLimiter(20, 60_000);
  const assistantSocketLimiter = createRateLimiter(120, 60_000, { kind: 'socket' });
  const submissionLimiter = createRateLimiter(15, 60 * 60_000);
  const submissionSocketLimiter = createRateLimiter(60, 60 * 60_000, { kind: 'socket' });
  const quizLimiter = createRateLimiter(30, 60_000);
  const quizSocketLimiter = createRateLimiter(120, 60_000, { kind: 'socket' });

  // Dev-only password-reset capture inbox must be explicitly opted into and never runs in production.
  const devInboxEnabled =
    process.env.NODE_ENV !== 'production' && process.env.DEV_INBOX_ENABLED === 'true';

  // Liveness health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'heritage-ar-api' });
  });

  const api = express.Router();
  api.use(apiLimiter);
  api.use(apiSocketLimiter);
  api.use(csrfGuard);
  // Auth responses carry tokens/emails; never allow caching.
  api.use('/auth', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', (_req, res) => {
    const publicCams = store.getPublicCameras();
    const publicLocs = [...store.locations.values()].filter((l) => !l.quarantine).length;
    res.json({
      status: 'ok',
      db: 'ok (seeded store)',
      locations: publicLocs,
      authorizedCameras: publicCams.length,
      arStudies: store.arExperiences.size,
      aiMode: (process.env.AI_PROVIDER ?? 'none').toLowerCase() !== 'none' && process.env.AI_API_KEY ? 'configured' : 'extractive_fallback',
    });
  });

  api.get('/app/apk-status', (_req, res) => {
    const envUrl = (process.env.APK_DOWNLOAD_URL ?? '').trim();
    if (envUrl && (/^https:\/\//i.test(envUrl) || (envUrl.startsWith('/') && !envUrl.startsWith('//')))) {
      return res.json({ available: true, downloadUrl: envUrl, fileName: 'HeritageAR.apk' });
    }
    // Look in the source tree (public/downloads) and in the built frontend output
    // (dist/downloads), so the status is accurate both for `npm run dev` and serverless deploys.
    for (const candidate of [
      path.resolve(process.cwd(), 'public', 'downloads', 'HeritageAR.apk'),
      path.resolve(process.cwd(), 'dist', 'downloads', 'HeritageAR.apk'),
    ]) {
      try {
        const stat = fs.statSync(candidate);
        if (stat.isFile() && stat.size > 0) {
          return res.json({
            available: true,
            downloadUrl: '/downloads/HeritageAR.apk',
            fileName: 'HeritageAR.apk',
          });
        }
      } catch {
        // try next candidate
      }
    }
    return res.json({ available: false, downloadUrl: null, fileName: 'HeritageAR.apk' });
  });

  // ===== AUTH =====
  api.get('/auth/bootstrap-status', (_req, res) => {
    res.json({ adminClaimed: store.hasAdmin() });
  });

  // Guards against two concurrent bootstrap requests both passing the "no admin yet" check
  // while the (slow) scrypt hash is being computed — only one caller may ever claim the admin seat.
  let adminBootstrapInFlight = false;

  api.post('/auth/admin-bootstrap', authLimiter, authSocketLimiter, async (req, res, next) => {
    if (store.hasAdmin() || adminBootstrapInFlight) {
      return next(new AppError(409, 'CONFLICT', 'Administrator account is already configured.'));
    }
    adminBootstrapInFlight = true;
    try {
      const input = parseBody(adminBootstrapSchema, req.body);
      const email = input.email.toLowerCase();
      if ([...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, 'CONFLICT', 'Email is already registered.');
      }
      const passwordHash = await hashPassword(input.password);
      // Re-check after the await: another request or an env-seeded admin may have won the race.
      if (store.hasAdmin()) {
        throw new AppError(409, 'CONFLICT', 'Administrator account is already configured.');
      }
      const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
      const user: StoredUser = {
        id,
        email,
        passwordHash,
        displayName: input.displayName || 'Lead Curator',
        role: 'SUPER_ADMIN',
        preferredLanguage: 'en',
        createdAt: new Date().toISOString(),
      };
      store.users.set(id, user);
      store.markAdminClaimed();
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.admin_bootstrapped',
        entityType: 'User',
        entityId: user.id,
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ user: store.toUserDTO(user), token });
      return;
    } catch (err) {
      return next(err);
    } finally {
      adminBootstrapInFlight = false;
    }
  });

  api.post('/auth/register', authLimiter, authSocketLimiter, async (req, res, next) => {
    let reservedEmail: string | null = null;
    try {
      const input = parseBody(registerSchema, req.body);
      const email = input.email.toLowerCase();
      // Reserve the email synchronously before the async hash so concurrent registrations
      // for the same address cannot both succeed.
      if (pendingRegistrations.has(email) || [...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, 'CONFLICT', 'An account with this email already exists.');
      }
      pendingRegistrations.add(email);
      reservedEmail = email;
      const passwordHash = await hashPassword(input.password);
      if ([...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, 'CONFLICT', 'An account with this email already exists.');
      }
      const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
      const user: StoredUser = {
        id,
        email,
        passwordHash,
        displayName: input.displayName || email.split('@')[0],
        role: 'USER',
        preferredLanguage: input.preferredLanguage ?? 'en',
        createdAt: new Date().toISOString(),
      };
      store.users.set(id, user);
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.register',
        entityType: 'User',
        entityId: user.id,
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    } finally {
      if (reservedEmail) pendingRegistrations.delete(reservedEmail);
    }
  });

  api.post('/auth/login', authLimiter, authSocketLimiter, async (req, res, next) => {
    try {
      const input = parseBody(loginSchema, req.body);
      const email = input.email.toLowerCase();
      // Decoy credentials that were never valid: log + ban the source (passive honeytoken).
      if (defense.isHoneytokenLogin(email, input.password, req)) {
        res.setHeader('Retry-After', String(24 * 3600));
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password');
      }
      const retryAfter = loginThrottle.retryAfterSeconds(email);
      if (retryAfter > 0) {
        res.setHeader('Retry-After', String(retryAfter));
        throw new AppError(429, 'RATE_LIMITED', 'Too many failed sign-in attempts. Please try again later.');
      }
      const user = [...store.users.values()].find((u) => u.email === email);
      if (!user) {
        await verifyDummyPassword(input.password); // Constant-time anti-enumeration
        loginThrottle.recordFailure(email);
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password');
      }
      const ok = await verifyPassword(input.password, user.passwordHash);
      if (!ok) {
        loginThrottle.recordFailure(email);
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password');
      }
      loginThrottle.clear(email);
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.login',
        entityType: 'User',
        entityId: user.id,
        ipHash: hashIp(req.ip),
      });
      res.json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });

  // Google Sign-In: the website (Google Identity Services) and the Android app (Credential
  // Manager) send the Google-signed ID token here. We verify it server-side, link or create the
  // user (persisted in Supabase), and issue the same opaque session token as password login.
  api.get('/auth/google/status', (_req, res) => {
    res.json({ enabled: googleClientIds().length > 0 });
  });

  api.post('/auth/google', authLimiter, authSocketLimiter, async (req, res, next) => {
    try {
      if (googleClientIds().length === 0) {
        throw new AppError(
          503,
          'GOOGLE_AUTH_NOT_CONFIGURED',
          'Google Sign-In is not configured on this server yet.',
        );
      }
      const input = parseBody(googleAuthSchema, req.body);
      let identity;
      try {
        identity = await verifyGoogleIdToken(input.idToken);
      } catch (err) {
        if (err instanceof GoogleTokenError) {
          throw new AppError(401, 'UNAUTHENTICATED', 'Google sign-in could not be verified. Please try again.');
        }
        throw err;
      }
      const email = identity.email.toLowerCase();
      // 1) Returning Google user: match by stable Google subject first.
      let user = [...store.users.values()].find((u) => u.googleSub === identity.sub);
      let created = false;
      if (!user) {
        // 2) Existing password account with the same verified email: link Google to it.
        const byEmail = [...store.users.values()].find((u) => u.email === email);
        if (byEmail) {
          if (byEmail.googleSub && byEmail.googleSub !== identity.sub) {
            throw new AppError(409, 'CONFLICT', 'This email is already linked to a different Google account.');
          }
          byEmail.googleSub = identity.sub;
          if (identity.picture && !byEmail.avatarUrl) byEmail.avatarUrl = identity.picture;
          user = byEmail;
        } else {
          // 3) Brand new account created by Google Sign-In.
          const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
          user = {
            id,
            email,
            // Unusable password hash: Google-only accounts cannot use password login until they
            // set a password through a future flow. Never equals any scrypt verification.
            passwordHash: `google-oauth$${crypto.randomBytes(24).toString('hex')}`,
            displayName: identity.name || email.split('@')[0] || 'Explorer',
            role: 'USER',
            preferredLanguage: 'en',
            createdAt: new Date().toISOString(),
            googleSub: identity.sub,
            avatarUrl: identity.picture,
            hasPassword: false,
          };
          store.users.set(id, user);
          created = true;
        }
      } else if (identity.picture && !user.avatarUrl) {
        user.avatarUrl = identity.picture;
      }
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: created ? 'auth.google_register' : 'auth.google_login',
        entityType: 'User',
        entityId: user.id,
        ipHash: hashIp(req.ip),
      });
      res.status(created ? 201 : 200).json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });

  api.post('/auth/logout', (req, res) => {
    if (req.sessionId) revokeSession(req.sessionId);
    if (req.user) {
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: 'auth.logout',
        entityType: 'User',
        entityId: req.user.id,
        ipHash: hashIp(req.ip),
      });
    }
    clearSessionCookie(res);
    res.status(204).end();
  });

  api.get('/auth/me', requireAuth, (req, res) => {
    res.json({ user: store.toUserDTO(req.user!) });
  });

  api.patch('/auth/me', requireAuth, (req, res, next) => {
    try {
      const input = parseBody(profileUpdateSchema, req.body);
      const user = req.user!;
      if (input.displayName !== undefined) user.displayName = input.displayName;
      if (input.preferredLanguage !== undefined) user.preferredLanguage = input.preferredLanguage;
      res.json({ user: store.toUserDTO(user) });
    } catch (err) {
      next(err);
    }
  });

  api.post('/auth/change-password', requireAuth, async (req, res, next) => {
    try {
      const input = parseBody(changePasswordSchema, req.body);
      const user = req.user!;
      if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
        throw new AppError(400, 'BAD_REQUEST', 'Current password is incorrect.');
      }
      user.passwordHash = await hashPassword(input.newPassword);
      revokeUserSessions(user.id, req.sessionId);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.password_changed',
        entityType: 'User',
        entityId: user.id,
        ipHash: hashIp(req.ip),
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  api.post('/auth/forgot-password', authLimiter, authSocketLimiter, (req, res, next) => {
    try {
      const input = parseBody(forgotPasswordSchema, req.body);
      const email = input.email.toLowerCase();
      const user = [...store.users.values()].find((u) => u.email === email);
      if (user) {
        // Invalidate previous unused tokens
        for (const rt of store.resetTokens.values()) {
          if (rt.userId === user.id && !rt.usedAt) rt.usedAt = new Date().toISOString();
        }
        const raw = generateOpaqueToken(24);
        const rtId = `rst-${crypto.randomUUID().slice(0, 10)}`;
        store.resetTokens.set(rtId, {
          id: rtId,
          userId: user.id,
          tokenHash: sha256Hex(raw),
          expiresAt: Date.now() + 3600_000,
          usedAt: null,
          createdAt: new Date().toISOString(),
        });
        if (devInboxEnabled) {
          store.devInbox.unshift({
            id: `mail-${crypto.randomUUID().slice(0, 8)}`,
            to: user.email,
            subject: 'HeritageAR Password Reset Token (local preview capture)',
            resetToken: raw,
            createdAt: new Date().toISOString(),
          });
          if (store.devInbox.length > 20) store.devInbox.pop();
        }
        store.writeAudit({
          actorId: user.id,
          actorEmail: user.email,
          action: 'auth.password_reset_requested',
          entityType: 'User',
          entityId: user.id,
          ipHash: hashIp(req.ip),
        });
      }
      res.status(202).json({
        message: 'If an account matches that email, a password reset instruction has been queued.',
      });
    } catch (err) {
      next(err);
    }
  });

  // Explicit opt-in local mail capture inbox for testing password reset flows (DEV_INBOX_ENABLED=true).
  api.get('/auth/dev-inbox', (req, res, next) => {
    if (!devInboxEnabled) {
      return next(new AppError(404, 'NOT_FOUND', 'Not found'));
    }
    const email = typeof req.query.email === 'string' ? req.query.email.toLowerCase() : undefined;
    const items = email ? store.devInbox.filter((m) => m.to === email) : store.devInbox;
    return res.json({ messages: items.slice(0, 5) });
  });

  api.post('/auth/reset-password', authLimiter, authSocketLimiter, async (req, res, next) => {
    try {
      const input = parseBody(resetPasswordSchema, req.body);
      const tokenHash = sha256Hex(input.token);
      const rt = [...store.resetTokens.values()].find((t) => t.tokenHash === tokenHash);
      if (!rt || rt.usedAt || rt.expiresAt <= Date.now()) {
        throw new AppError(400, 'BAD_REQUEST', 'Invalid or expired reset token.');
      }
      const user = store.users.get(rt.userId);
      if (!user) throw new AppError(400, 'BAD_REQUEST', 'Invalid reset token.');
      rt.usedAt = new Date().toISOString();
      user.passwordHash = await hashPassword(input.newPassword);
      store.resetTokens.delete(rt.id);
      revokeUserSessions(user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'auth.password_reset_completed',
        entityType: 'User',
        entityId: user.id,
        ipHash: hashIp(req.ip),
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // Self-service GDPR/KVKK data export (fixes PRIVACY.md gap!)
  api.get('/auth/export', requireAuth, (req, res) => {
    const u = req.user!;
    const payload = {
      exportedAt: new Date().toISOString(),
      account: store.toUserDTO(u),
      bookmarks: store.bookmarks
        .filter((b) => b.userId === u.id)
        .map((b) => ({
          createdAt: b.createdAt,
          location: store.locations.get(b.locationId)?.officialName ?? b.locationId,
        })),
      quests: store.getQuestsForUser(u.id).filter((q) => q.progress.status !== 'NOT_STARTED'),
      quizResults: store.quizResults.filter((r) => r.userId === u.id),
      achievements: store.getAchievementsForUser(u.id).filter((a) => a.earned),
      submissions: [...store.submissions.values()]
        .filter((s) => s.userId === u.id)
        .map((s) => store.mapSubmissionDTO(s)),
      notifications: store.getNotificationsForUser(u.id),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="heritage-ar-data-export.json"');
    res.json(payload);
  });

  // Account deletion WITH anonymized audit entry (fixes SECURITY.md / ROADMAP.md gap!)
  api.delete('/auth/account', requireAuth, async (req, res, next) => {
    try {
      const input = parseBody(deleteAccountSchema, req.body);
      const user = req.user!;
      if (!(await verifyPassword(input.password, user.passwordHash))) {
        throw new AppError(400, 'BAD_REQUEST', 'Password confirmation failed.');
      }
      store.writeAudit({
        actorId: null,
        actorEmail: null,
        action: 'auth.account_deleted',
        entityType: 'User',
        entityId: sha256Hex(user.id).slice(0, 16),
        metadata: { anonymized: true },
        ipHash: hashIp(req.ip),
      });
      store.users.delete(user.id);
      revokeUserSessions(user.id);
      for (let i = store.bookmarks.length - 1; i >= 0; i -= 1) {
        if (store.bookmarks[i].userId === user.id) store.bookmarks.splice(i, 1);
      }
      for (const [k, p] of store.questProgress.entries()) {
        if (p.userId === user.id) store.questProgress.delete(k);
      }
      for (const [id, s] of store.submissions.entries()) {
        if (s.userId === user.id) store.submissions.delete(id);
      }
      for (const [id, t] of store.resetTokens.entries()) {
        if (t.userId === user.id) store.resetTokens.delete(id);
      }
      for (let i = store.quizResults.length - 1; i >= 0; i -= 1) {
        if (store.quizResults[i].userId === user.id) store.quizResults.splice(i, 1);
      }
      for (let i = store.userAchievements.length - 1; i >= 0; i -= 1) {
        if (store.userAchievements[i].userId === user.id) store.userAchievements.splice(i, 1);
      }
      for (let i = store.notifications.length - 1; i >= 0; i -= 1) {
        if (store.notifications[i].userId === user.id) store.notifications.splice(i, 1);
      }
      for (let i = store.devInbox.length - 1; i >= 0; i -= 1) {
        if (store.devInbox[i].to === user.email) store.devInbox.splice(i, 1);
      }
      store.appStates.delete(user.id);
      clearSessionCookie(res);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // ===== LOCATIONS, MAP, SEARCH, CAMERAS =====
  api.get('/locations/categories', (_req, res) => {
    const counts = new Map<string, number>();
    for (const l of store.locations.values()) {
      if (l.quarantine) continue;
      counts.set(l.category, (counts.get(l.category) ?? 0) + 1);
    }
    const categories = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([slug, count]) => ({ slug, count }));
    res.json({ categories });
  });

  api.get('/locations/nearby', (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Math.min(200, Math.max(0.05, Number(req.query.radiusKm ?? 10)));
      const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
      const lang = parseLang(req.query.lang);
      const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid lat and lng query parameters are required.');
      }
      const items = [...store.locations.values()]
        .filter((l) => !l.quarantine && (!category || l.category === category))
        .map((l) => ({ l, distanceKm: haversineKm(lat, lng, l.latitude, l.longitude) }))
        .filter((x) => x.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, limit)
        .map((x) => store.getLocationSummary(x.l, lang, x.distanceKm));
      res.json({ items, radiusKm });
    } catch (err) {
      next(err);
    }
  });

  api.get('/locations/bbox', (req, res, next) => {
    try {
      const west = Number(req.query.west);
      const south = Number(req.query.south);
      const east = Number(req.query.east);
      const north = Number(req.query.north);
      const lang = parseLang(req.query.lang);
      const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
      if (![west, south, east, north].every(Number.isFinite)) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid west, south, east, north coordinates are required.');
      }
      const items = [...store.locations.values()]
        .filter(
          (l) =>
            !l.quarantine &&
            (!category || l.category === category) &&
            l.longitude >= west &&
            l.longitude <= east &&
            l.latitude >= south &&
            l.latitude <= north,
        )
        .map((l) => store.getLocationSummary(l, lang));
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  api.get('/locations', async (req, res) => {
    const limit = Math.min(250, Math.max(1, Number(req.query.limit ?? 120)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const lang = parseLang(req.query.lang);
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const city = typeof req.query.city === 'string' && req.query.city ? req.query.city : undefined;
    const region = typeof req.query.region === 'string' && req.query.region ? req.query.region : undefined;
    const period = typeof req.query.period === 'string' && req.query.period ? req.query.period : undefined;

    const filtered = [...store.locations.values()].filter((l) => {
      if (l.quarantine) return false;
      if (category && l.category !== category) return false;
      if (city && l.city.toLowerCase() !== city.toLowerCase()) return false;
      if (region && l.region.toLowerCase() !== region.toLowerCase()) return false;
      if (period && l.periodSlug !== period) return false;
      return true;
    });
    const slice = filtered.slice(offset, offset + limit);
    const items = slice.map((l) => store.getLocationSummary(l, lang));

    if (lang !== 'en' && lang !== 'tr' && lang !== 'ar') {
      const qids = slice.map((l) => l.wikidataId).filter((q): q is string => Boolean(q));
      const labels = await getWikidataLabelsBatch(qids, lang);
      for (let i = 0; i < slice.length; i += 1) {
        const qid = slice[i].wikidataId;
        if (!qid) continue;
        const localized = labels.get(qid);
        if (localized?.label) {
          items[i] = {
            ...items[i],
            localizedName: localized.label,
            excerpt: localized.description || items[i].excerpt,
          };
        }
      }
    }

    // Batch-resolve any missing monument photos from Wikipedia and cache onto store locations
    const missingPairs = slice
      .filter((loc) => !loc.thumbnailUrl)
      .map((loc) => {
        const wikiPart = loc.wikipediaUrl?.split('/wiki/')[1];
        const title = wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, ' ').trim() : loc.officialName.trim();
        return { loc, title };
      });
    if (missingPairs.length > 0) {
      const resolvedThumbs = await resolveWikiThumbnailsBatch(
        missingPairs.map((p) => p.title),
        'en',
      );
      for (let i = 0; i < slice.length; i += 1) {
        if (items[i].thumbnailUrl) continue;
        const pair = missingPairs.find((p) => p.loc.id === slice[i].id);
        const url = pair ? resolvedThumbs.get(pair.title) ?? null : null;
        if (url) {
          slice[i].thumbnailUrl = url;
          items[i] = { ...items[i], thumbnailUrl: url };
        }
      }
    }

    res.json({ items: dedupeThumbnails(items), total: filtered.length });
  });

  api.get('/locations/:id', async (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc || loc.quarantine) {
      return next(new AppError(404, 'NOT_FOUND', 'Location not found.'));
    }
    const lang = parseLang(req.query.lang);
    const detail = store.getLocationDetail(loc, lang);

    if (lang !== 'en' && lang !== 'tr' && lang !== 'ar') {
      const [labels, article] = await Promise.all([
        loc.wikidataId ? getWikidataLabelsBatch([loc.wikidataId], lang) : Promise.resolve(new Map()),
        getLocalizedWikiArticle(loc.officialName, lang, loc.wikidataId),
      ]);
      const wd = loc.wikidataId ? labels.get(loc.wikidataId) : undefined;
      if (wd?.label) {
        detail.localizedName = wd.label;
      } else if (article?.title) {
        detail.localizedName = article.title;
      }
      if (article?.extract) {
        detail.description = article.extract;
        detail.excerpt = article.extract.length > 155 ? `${article.extract.slice(0, 152)}…` : article.extract;
        detail.localizedArticle = article;
      } else if (wd?.description) {
        detail.excerpt = wd.description;
      }
    }

    return res.json(detail);
  });

  api.get('/locations/:id/cameras', (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc || loc.quarantine) return next(new AppError(404, 'NOT_FOUND', 'Location not found.'));
    const radiusKm = Math.min(50, Math.max(0.2, Number(req.query.radiusKm ?? CAMERA_NEARBY_RADIUS_KM)));
    return res.json(store.getNearbyCameras(loc.latitude, loc.longitude, radiusKm));
  });

  const extractCameraWikiTitle = (cam: { name: string; locationId: string | null }): string => {
    if (cam.locationId) {
      const loc = store.findLocationByKey(cam.locationId);
      if (loc) {
        const wikiPart = loc.wikipediaUrl?.split('/wiki/')[1];
        return wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, ' ').trim() : loc.officialName.trim();
      }
    }
    const dashParts = cam.name.split('—').map((s) => s.trim()).filter(Boolean);
    const rawPart = dashParts.length >= 2 ? dashParts[1] : dashParts[0] || cam.name;
    return rawPart.split('&')[0].split('/')[0].replace(/\s+/g, ' ').trim();
  };

  api.get('/cameras', async (req, res) => {
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const rawCameras = store.getPublicCameras(category);
    const titles = rawCameras.map((c) => extractCameraWikiTitle(c));
    const thumbMap = await resolveWikiThumbnailsBatch(titles, 'en');
    const enriched = dedupeThumbnails(
      rawCameras.map((cam, idx) => {
        const loc = cam.locationId ? store.findLocationByKey(cam.locationId) : null;
        const resolved = thumbMap.get(titles[idx]) ?? loc?.thumbnailUrl ?? null;
        return { ...cam, thumbnailUrl: resolved };
      }),
    );
    res.json({
      cameras: enriched,
      total: enriched.length,
      policy: 'Only active, publisher-authorized, non-offline public camera portals are listed.',
    });
  });

  api.get('/cameras/nearby', (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Math.min(200, Math.max(0.05, Number(req.query.radiusKm ?? CAMERA_NEARBY_RADIUS_KM)));
      const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid lat and lng query parameters are required.');
      }
      res.json(store.getNearbyCameras(lat, lng, radiusKm, limit));
    } catch (err) {
      next(err);
    }
  });

  // Live Global District Scanner, Mythology & Weather Enrichment
  api.get('/world/scan', async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid lat and lng query parameters are required.');
      }
      const dossier = await resolvePlaceByCoords(lat, lng, parseLang(req.query.lang));
      res.json(dossier);
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/resolve', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 2 and 140 characters.');
      }
      const dossier = await resolvePlaceByQuery(q, parseLang(req.query.lang));
      if (!dossier) {
        throw new AppError(404, 'NOT_FOUND', `Could not resolve "${q}" on the global map.`);
      }
      res.json(dossier);
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/weather', async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid lat and lng query parameters are required.');
      }
      const weather = await fetchLiveWeather(lat, lng);
      res.json({ weather });
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/enrich', async (req, res, next) => {
    try {
      const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 140) : '';
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!title || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new AppError(400, 'BAD_REQUEST', 'title, lat, and lng are required.');
      }
      const data = await enrichMonument(title, lat, lng, parseLang(req.query.lang));
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/stats', (_req, res) => {
    res.json(getGlobalDirectoryStats());
  });

  api.get('/world/countries', (req, res) => {
    const region = typeof req.query.region === 'string' ? req.query.region.trim() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const countries = listGlobalCountries({ region, q });
    res.json({ countries, total: countries.length });
  });

  api.get('/world/states', (req, res, next) => {
    try {
      const country = typeof req.query.country === 'string' ? req.query.country.trim().toUpperCase() : '';
      if (!country || country.length !== 2) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter country (2-letter ISO code) is required.');
      }
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
      const states = listGlobalStates(country, q);
      res.json({ states, total: states.length, country });
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/provinces', async (req, res) => {
    const region = typeof req.query.region === 'string' ? req.query.region.trim() : undefined;
    const countryCode = typeof req.query.country === 'string' ? req.query.country.trim().toUpperCase() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const limit = Number(req.query.limit) || 120;
    const offset = Number(req.query.offset) || 0;
    const page = listAllGlobalProvinces({ region, countryCode, q, limit, offset });
    const titleQueries = page.items.flatMap((st) => [st.name.trim(), `${st.name.trim()}, ${st.countryName.trim()}`]);
    const thumbMap = await resolveWikiThumbnailsBatch(titleQueries, 'en');
    const enrichedItems = dedupeThumbnails(
      page.items.map((st) => ({
        ...st,
        thumbnailUrl:
          thumbMap.get(`${st.name.trim()}, ${st.countryName.trim()}`) ??
          thumbMap.get(st.name.trim()) ??
          null,
      })),
    );
    res.json({ ...page, items: enrichedItems });
  });

  api.get('/world/cities', (req, res) => {
    const countryCode = typeof req.query.country === 'string' ? req.query.country.trim() : undefined;
    const stateCode = typeof req.query.state === 'string' ? req.query.state.trim() : undefined;
    const region = typeof req.query.region === 'string' ? req.query.region.trim() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
    const limit = Number(req.query.limit) || 120;
    const offset = Number(req.query.offset) || 0;
    res.json(listGlobalCities({ countryCode, stateCode, region, q, limit, offset }));
  });

  api.get('/world/place/:id', (req, res, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const place = getGlobalCityById(id);
      if (!place) {
        throw new AppError(404, 'NOT_FOUND', 'District or city not found in global directory.');
      }
      const lang = parseLang(req.query.lang);
      const nearby = getNearbyGlobalCities(place.lat, place.lng, place.countryCode, place.id, 12);
      const curatedMatches = [...store.locations.values()]
        .filter((loc) => !loc.quarantine)
        .map((loc) => {
          const distanceKm = Math.round(haversineKm(place.lat, place.lng, loc.latitude, loc.longitude) * 10) / 10;
          return { ...store.getLocationSummary(loc, lang, distanceKm), distanceKm };
        })
        .filter((loc) => loc.distanceKm <= 35)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 6);
      res.json({ place, nearby, curatedMatches });
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/nearby', (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid lat and lng query parameters are required.');
      }
      const lang = parseLang(req.query.lang);
      const country = typeof req.query.country === 'string' && req.query.country.trim() ? req.query.country.trim() : undefined;
      const nearby = getNearbyGlobalCities(lat, lng, country, undefined, 12);
      const curatedMatches = [...store.locations.values()]
        .filter((loc) => !loc.quarantine)
        .map((loc) => {
          const distanceKm = Math.round(haversineKm(lat, lng, loc.latitude, loc.longitude) * 10) / 10;
          return { ...store.getLocationSummary(loc, lang, distanceKm), distanceKm };
        })
        .filter((loc) => loc.distanceKm <= 35)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 6);
      res.json({ nearby, curatedMatches });
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/geometry', async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new AppError(400, 'BAD_REQUEST', 'Valid lat and lng query parameters are required.');
      }
      const geom = await fetchDistrictGeometry(lat, lng);
      res.json(geom);
    } catch (err) {
      next(err);
    }
  });

  api.get('/world/districts', (req, res) => {
    const region = typeof req.query.region === 'string' && req.query.region.trim() ? req.query.region.trim() : undefined;
    const q = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : undefined;
    const limit = Number(req.query.limit) || 240;
    const offset = Number(req.query.offset) || 0;
    res.json(queryWorldDistrictsCompat({ region, q, limit, offset }));
  });

  api.get('/world/search', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 120) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 2 and 120 characters.');
      }
      const results = await searchGlobalPlaces(q, parseLang(req.query.lang));
      res.json({ results, total: results.length });
    } catch (err) {
      next(err);
    }
  });

  // Historical Atlas — Figures (15,000+), Civilizations, Living Timeline, Prime Research & News
  const handleSummary = async (_req: Request, res: Response) => {
    const dir = getGlobalDirectoryStats();
    const civs = getChronosCivilizations({ limit: 1 });
    const epochs = listChronosEpochs();
    const publicCameras = store.getPublicCameras().length;
    const locationsCount = [...store.locations.values()].filter((l) => !l.quarantine).length;
    const hubThumbs = await resolveHubThumbnails();
    res.json({
      figures: getFiguresTotalCount(),
      civilizations: civs.total,
      epochs: epochs.length,
      monuments: locationsCount,
      cameras: publicCameras,
      countries: dir.countries,
      states: dir.states,
      districts: dir.cities,
      moduleThumbs: hubThumbs.moduleThumbs,
      categoryThumbs: hubThumbs.categoryThumbs,
      topicThumbs: hubThumbs.topicThumbs,
    });
  };
  api.get('/atlas/summary', handleSummary);
  api.get('/chronos/summary', handleSummary);

  const parseMonumentYear = (loc: { constructionDateText: string; events: { startYear: number | null }[] }): number | null => {
    const years = loc.events
      .map((e) => e.startYear)
      .filter((y): y is number => typeof y === 'number' && Number.isFinite(y));
    if (years.length > 0) return Math.min(...years);
    const text = loc.constructionDateText || '';
    const m = text.match(/(\d{1,4})/);
    if (!m) return null;
    const n = Number(m[1]);
    return /\b(BCE|BC)\b/i.test(text) ? -n : n;
  };

  const EPOCH_COVER_TITLES: Record<string, string> = {
    ancient: 'Göbekli Tepe',
    classical: 'Parthenon',
    medieval: 'Alhambra',
    early_modern: 'Florence Cathedral',
    industrial: 'Eiffel Tower',
    modern: 'Apollo 8',
  };

  api.get('/atlas/epochs', async (_req, res) => {
    const epochs = listChronosEpochs();
    const thumbMap = await resolveWikiThumbnailsBatch(Object.values(EPOCH_COVER_TITLES), 'en');
    const enriched = dedupeThumbnails(
      epochs.map((ep) => {
        const figures = getChronosFigures({ epoch: ep.id, limit: 1 }).total;
        const civilizations = getChronosCivilizations({ epoch: ep.id, limit: 1 }).total;
        const monuments = [...store.locations.values()].filter((loc) => {
          if (loc.quarantine) return false;
          const yr = parseMonumentYear(loc);
          return yr !== null && yr >= ep.startYear && yr <= ep.endYear;
        }).length;
        const wikiTitle = EPOCH_COVER_TITLES[ep.id];
        return {
          ...ep,
          figuresCount: figures,
          civilizationsCount: civilizations,
          monumentsCount: monuments,
          thumbnailUrl: wikiTitle ? thumbMap.get(wikiTitle) ?? null : null,
        };
      }),
    );
    res.json({ epochs: enriched });
  });

  const TOPIC_CATEGORY_QUERIES: Record<string, string> = {
    architecture: 'famous architectural monument style history',
    battles: 'decisive historical battle treaty empire',
    inventions: 'major scientific invention discovery history',
    mythology: 'ancient mythology folklore legends',
    capitals: 'historic capital city world civilization',
    unesco: 'UNESCO World Heritage Site ancient',
    'trade-routes': 'Silk Road maritime trade route ancient',
    philosophy: 'history of philosophy ancient thinkers',
    'art-movements': 'art movement renaissance baroque literature history',
    archaeology: 'archaeological discovery ancient ruins excavation',
  };

  api.get('/categories/explore', async (req, res, next) => {
    try {
      const slug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
      const baseQuery = TOPIC_CATEGORY_QUERIES[slug];
      if (!baseQuery) {
        throw new AppError(400, 'BAD_REQUEST', 'Unknown topic category slug.');
      }
      const lang = parseLang(req.query.lang);
      const userQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const finalQ = userQ.length >= 2 ? `${userQ} ${slug.replace('-', ' ')}` : baseQuery;
      const hits = await searchWikiLive(finalQ, lang, 12);
      res.json({ slug, lang, query: userQ || baseQuery, items: hits, total: hits.length });
    } catch (err) {
      next(err);
    }
  });

  const handleFigures = async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const region = typeof req.query.region === 'string' ? req.query.region : undefined;
    const role = typeof req.query.role === 'string' ? req.query.role : undefined;
    const epoch = typeof req.query.epoch === 'string' ? req.query.epoch : undefined;
    const limit = Number(req.query.limit) || 60;
    const offset = Number(req.query.offset) || 0;
    const data = getChronosFigures({ q, region, role, epoch, limit, offset });
    const thumbMap = await resolveWikiThumbnailsBatch(
      data.items.slice(0, 120).map((f) => (f.wikiTitle || f.name).trim()),
      'en',
    );
    res.json({
      ...data,
      items: dedupeThumbnails(
        data.items.map((f) => ({
          ...f,
          thumbnailUrl: f.thumbnailUrl ?? thumbMap.get((f.wikiTitle || f.name).trim()) ?? null,
        })),
      ),
    });
  };
  api.get('/figures', handleFigures);
  api.get('/chronos/figures', handleFigures);

  const handleCivilizations = async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const region = typeof req.query.region === 'string' ? req.query.region : undefined;
    const epoch = typeof req.query.epoch === 'string' ? req.query.epoch : undefined;
    const limit = Number(req.query.limit) || 300;
    const offset = Number(req.query.offset) || 0;
    const data = getChronosCivilizations({ q, region, epoch, limit, offset });
    const thumbMap = await resolveWikiThumbnailsBatch(
      data.items.slice(0, 120).map((c) => (c.wikiTitle || c.name).trim()),
      'en',
    );
    res.json({
      ...data,
      items: dedupeThumbnails(
        data.items.map((c) => ({
          ...c,
          thumbnailUrl: c.thumbnailUrl ?? thumbMap.get((c.wikiTitle || c.name).trim()) ?? null,
        })),
      ),
    });
  };
  api.get('/civilizations', handleCivilizations);
  api.get('/chronos/civilizations', handleCivilizations);

  const handleTimeline = async (req: Request, res: Response) => {
    const yearParam = Number(req.query.year);
    const year = Number.isFinite(yearParam) ? yearParam : 1453;
    const snap = getTimelineSnapshot(year);
    const titles = [
      ...snap.civilizations.slice(0, 50).map((c) => (c.wikiTitle || c.name).trim()),
      ...snap.figures.slice(0, 50).map((f) => (f.wikiTitle || f.name).trim()),
    ];
    const thumbMap = await resolveWikiThumbnailsBatch(titles, 'en');
    const sharedUsed = new Set<string>();
    res.json({
      ...snap,
      civilizations: dedupeThumbnails(
        snap.civilizations.map((c) => ({
          ...c,
          thumbnailUrl: c.thumbnailUrl ?? thumbMap.get((c.wikiTitle || c.name).trim()) ?? null,
        })),
        sharedUsed,
      ),
      figures: dedupeThumbnails(
        snap.figures.map((f) => ({
          ...f,
          thumbnailUrl: f.thumbnailUrl ?? thumbMap.get((f.wikiTitle || f.name).trim()) ?? null,
        })),
        sharedUsed,
      ),
    });
  };
  api.get('/timeline', handleTimeline);
  api.get('/chronos/timeline', handleTimeline);

  const handleWikiSummary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
      if (title.length < 2 || title.length > 160) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter title must be between 2 and 160 characters.');
      }
      const data = await fetchChronosWikiSummary(title, parseLang(req.query.lang));
      res.json({ article: data });
    } catch (err) {
      next(err);
    }
  };
  api.get('/wiki/summary', handleWikiSummary);
  api.get('/chronos/wiki', handleWikiSummary);

  api.get('/wiki/search', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 2 and 140 characters.');
      }
      const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 20);
      const items = await searchWikiLive(q, parseLang(req.query.lang), limit);
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });

  api.get('/research', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 2 and 140 characters.');
      }
      const result = await runPrimeResearch(q, parseLang(req.query.lang), store);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  api.post('/translate', translateLimiter, translateSocketLimiter, async (req, res, next) => {
    try {
      const body = req.body as { texts?: unknown; targetLang?: unknown };
      const targetLang = parseLang(body?.targetLang);
      const rawTexts = Array.isArray(body?.texts) ? body.texts : [];
      const texts = rawTexts
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.trim())
        .filter((x) => x.length > 0 && x.length <= 2000)
        .slice(0, 40);
      if (texts.length === 0) {
        res.json({ translations: {}, missing: [] });
        return;
      }
      const result = await translateTextsBatch(texts, targetLang);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  api.get('/subject-essay', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 2 and 140 characters.');
      }
      const lang = parseLang(req.query.lang);
      const article = await getLocalizedWikiArticle(q, lang);
      res.json({ article });
    } catch (err) {
      next(err);
    }
  });

  const handleNews = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const region = typeof req.query.region === 'string' ? req.query.region : undefined;
      const lang = parseLang(req.query.lang);
      const data = await fetchWorldMonitorNews({ q, region, lang });
      res.json(data);
    } catch (err) {
      next(err);
    }
  };
  api.get('/news', handleNews);
  api.get('/monitor/news', handleNews);

  api.get('/search', (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q || q.length > 120) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 1 and 120 characters.');
      }
      const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
      const city = typeof req.query.city === 'string' && req.query.city ? req.query.city : undefined;
      const period = typeof req.query.period === 'string' && req.query.period ? req.query.period : undefined;
      const lang = parseLang(req.query.lang);
      res.json(store.searchLocations(q, { category, city, period }, lang));
    } catch (err) {
      next(err);
    }
  });

  // ===== ASSISTANT =====
  api.get('/assistant/models', (_req, res) => {
    res.json({
      models: listAvailableAiModels(),
      groundedDate: new Date().toISOString().slice(0, 10),
    });
  });

  api.post('/assistant/ask', assistantLimiter, assistantSocketLimiter, async (req, res, next) => {
    try {
      const input = parseBody(assistantAskSchema, req.body);
      const answer = await askAssistant(store, input);
      res.json(answer);
    } catch (err) {
      next(err);
    }
  });

  // ===== PHOTOREALISTIC MEDIA RESOLVER =====
  api.get('/websites/thumbs', async (_req, res, next) => {
    try {
      const thumbs = await resolveWebsitePhotorealisticThumbs();
      res.json({ thumbs });
    } catch (err) {
      next(err);
    }
  });

  api.get('/media/photo', async (req, res, next) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 120) {
        throw new AppError(400, 'BAD_REQUEST', 'Query parameter q must be between 2 and 120 characters.');
      }
      const url = await searchWikimediaCommonsPhoto(q);
      res.json({ url });
    } catch (err) {
      next(err);
    }
  });

  // ===== EXPLORATION: QUESTS, QUIZZES, BOOKMARKS, NOTIFICATIONS =====
  api.get('/quests', async (req, res) => {
    const rawQuests = store.getQuestsForUser(req.user?.id);
    const stepLocTitles: string[] = [];
    for (const qst of rawQuests) {
      for (const st of qst.steps) {
        if (!st.locationSlug) continue;
        const loc = store.findLocationByKey(st.locationSlug);
        if (loc && !loc.thumbnailUrl) {
          const wikiPart = loc.wikipediaUrl?.split('/wiki/')[1];
          stepLocTitles.push(wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, ' ').trim() : loc.officialName.trim());
        }
      }
    }
    const thumbMap = await resolveWikiThumbnailsBatch(stepLocTitles, 'en');
    const usedQuestQuizUrls = new Set<string>();
    const enriched = dedupeThumbnails(
      rawQuests.map((qst) => {
        for (const st of qst.steps) {
          if (!st.locationSlug) continue;
          const loc = store.findLocationByKey(st.locationSlug);
          if (!loc) continue;
          const wikiPart = loc.wikipediaUrl?.split('/wiki/')[1];
          const title = wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, ' ').trim() : loc.officialName.trim();
          const url = loc.thumbnailUrl ?? thumbMap.get(title) ?? null;
          if (url && !usedQuestQuizUrls.has(url)) {
            if (!loc.thumbnailUrl) loc.thumbnailUrl = url;
            return { ...qst, thumbnailUrl: url };
          }
        }
        return { ...qst, thumbnailUrl: null };
      }),
      usedQuestQuizUrls,
    );
    res.json({ quests: enriched });
  });

  api.post('/quests/:id/progress', requireAuth, (req, res, next) => {
    try {
      const quest = store.quests.get(String(req.params.id));
      if (!quest) throw new AppError(404, 'NOT_FOUND', 'Quest not found.');
      const { stepIndex } = parseBody(questProgressSchema, req.body);
      if (stepIndex >= quest.steps.length) {
        throw new AppError(400, 'BAD_REQUEST', 'Step index out of range.');
      }
      const key = `${req.user!.id}:${quest.id}`;
      const existing = store.questProgress.get(key) ?? {
        userId: req.user!.id,
        questId: quest.id,
        status: 'IN_PROGRESS' as const,
        completedSteps: [],
        startedAt: new Date().toISOString(),
        completedAt: null,
      };
      if (!existing.completedSteps.includes(stepIndex)) {
        existing.completedSteps.push(stepIndex);
        existing.completedSteps.sort((a, b) => a - b);
      }
      if (existing.completedSteps.length >= quest.steps.length) {
        existing.status = 'COMPLETED';
        existing.completedAt = existing.completedAt ?? new Date().toISOString();
        store.pushNotification(
          req.user!.id,
          'QUEST_COMPLETED',
          `Quest completed: ${quest.title}`,
          `You completed all ${quest.steps.length} stops and unlocked "${quest.reward}".`,
        );
      } else {
        existing.status = 'IN_PROGRESS';
      }
      store.questProgress.set(key, existing);
      store.evaluateAchievements(req.user!.id);
      res.json({
        questId: quest.id,
        status: existing.status,
        completedSteps: existing.completedSteps,
        completedAt: existing.completedAt,
      });
    } catch (err) {
      next(err);
    }
  });

  const QUIZ_COVER_TITLES: Record<string, string> = {
    'qz-byzantine': 'Basilica Cistern',
    'qz-ottoman': 'Topkapi Palace',
    'qz-thrace-aegean': 'Library of Celsus',
    'qz-governance': 'World Heritage Site',
  };

  // Never leak correctIndex or explanation before submission!
  api.get('/quizzes', async (_req, res) => {
    const thumbMap = await resolveWikiThumbnailsBatch(Object.values(QUIZ_COVER_TITLES), 'en');
    const enriched = dedupeThumbnails(
      [...store.quizzes.values()].map((q) => {
        const title = QUIZ_COVER_TITLES[q.id];
        return {
          id: q.id,
          title: q.title,
          description: q.description,
          questionCount: q.questions.length,
          locationSlug: q.locationSlug,
          thumbnailUrl: title ? thumbMap.get(title) ?? null : null,
        };
      }),
    );
    res.json({ quizzes: enriched });
  });

  api.get('/quizzes/:id', (req, res, next) => {
    const q = store.quizzes.get(String(req.params.id));
    if (!q) return next(new AppError(404, 'NOT_FOUND', 'Quiz not found.'));
    return res.json({
      id: q.id,
      title: q.title,
      description: q.description,
      questionCount: q.questions.length,
      locationSlug: q.locationSlug,
      questions: q.questions.map((item) => ({
        id: item.id,
        question: item.question,
        options: item.options,
      })),
    });
  });

  api.post('/quizzes/:id/submit', quizLimiter, quizSocketLimiter, (req, res, next) => {
    try {
      const q = store.quizzes.get(String(req.params.id));
      if (!q) throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
      const { answers } = parseBody(quizSubmitSchema, req.body);
      if (answers.length !== q.questions.length) {
        throw new AppError(400, 'BAD_REQUEST', `Expected ${q.questions.length} answers.`);
      }
      let score = 0;
      const review = q.questions.map((item, idx) => {
        const selectedIndex = answers[idx];
        const correct = selectedIndex === item.correctIndex;
        if (correct) score += 1;
        const src = store.sources.get(item.sourceId);
        return {
          questionId: item.id,
          selectedIndex,
          correctIndex: item.correctIndex,
          correct,
          explanation: item.explanation,
          sourceLabel: src ? `${src.title} (${src.publisher})` : 'HeritageAR citation',
          sourceUrl: src?.url ?? null,
        };
      });
      if (req.user) {
        store.quizResults.push({
          id: `qr-${crypto.randomUUID().slice(0, 10)}`,
          quizId: q.id,
          userId: req.user.id,
          score,
          total: q.questions.length,
          answers,
          completedAt: new Date().toISOString(),
        });
        // Keep the in-memory result store bounded under sustained submissions.
        if (store.quizResults.length > 20_000) {
          store.quizResults.splice(0, store.quizResults.length - 20_000);
        }
        store.evaluateAchievements(req.user.id);
      }
      res.json({ quizId: q.id, score, total: q.questions.length, review });
    } catch (err) {
      next(err);
    }
  });

  api.get('/achievements', requireAuth, (req, res) => {
    res.json({ achievements: store.getAchievementsForUser(req.user!.id) });
  });

  api.get('/notifications', requireAuth, (req, res) => {
    res.json({ notifications: store.getNotificationsForUser(req.user!.id) });
  });

  api.post('/notifications/read-all', requireAuth, (req, res) => {
    const now = new Date().toISOString();
    for (const n of store.notifications) {
      if (n.userId === req.user!.id && !n.readAt) n.readAt = now;
    }
    res.status(204).end();
  });

  api.post('/notifications/:id/read', requireAuth, (req, res, next) => {
    const n = store.notifications.find((item) => item.id === req.params.id && item.userId === req.user!.id);
    if (!n) return next(new AppError(404, 'NOT_FOUND', 'Notification not found.'));
    n.readAt = new Date().toISOString();
    return res.status(204).end();
  });

  // ===== APP PROGRESS STATE (offline-first Android app sync) =====
  api.get('/me/app-state', requireAuth, (req, res) => {
    const saved = store.appStates.get(req.user!.id);
    if (!saved) return res.json({ state: null, updatedAt: null });
    const { userId: _userId, updatedAt, ...state } = saved;
    return res.json({ state, updatedAt });
  });

  api.put('/me/app-state', requireAuth, (req, res, next) => {
    try {
      const input = parseBody(appStateSchema, req.body);
      const state: StoredAppState = {
        userId: req.user!.id,
        visitedSlugs: [...new Set(input.visitedSlugs)],
        completedSteps: [...new Set(input.completedSteps)],
        quizScores: input.quizScores,
        savedNewsIds: [...new Set(input.savedNewsIds)],
        submissions: input.submissions,
        updatedAt: new Date().toISOString(),
      };
      store.appStates.set(req.user!.id, state);
      return res.json({ ok: true, updatedAt: state.updatedAt });
    } catch (err) {
      return next(err);
    }
  });

  // ===== BOOKMARKS =====
  api.get('/me/bookmarks', requireAuth, (req, res) => {
    const lang = parseLang(req.query.lang);
    const items = store.bookmarks
      .filter((b) => b.userId === req.user!.id)
      .map((b) => {
        const loc = store.locations.get(b.locationId);
        if (!loc || loc.quarantine) return null;
        return {
          id: b.id,
          createdAt: b.createdAt,
          location: store.getLocationSummary(loc, lang),
        };
      })
      .filter(Boolean);
    res.json({ bookmarks: items });
  });

  api.post('/me/bookmarks', requireAuth, (req, res, next) => {
    try {
      const locationId = typeof req.body?.locationId === 'string' ? req.body.locationId : '';
      const loc = store.findLocationByKey(locationId);
      if (!loc || loc.quarantine) throw new AppError(404, 'NOT_FOUND', 'Location not found.');
      if (store.bookmarks.some((b) => b.userId === req.user!.id && b.locationId === loc.id)) {
        throw new AppError(409, 'CONFLICT', 'Location is already bookmarked.');
      }
      store.bookmarks.unshift({
        id: `bm-${crypto.randomUUID().slice(0, 10)}`,
        userId: req.user!.id,
        locationId: loc.id,
        createdAt: new Date().toISOString(),
      });
      store.evaluateAchievements(req.user!.id);
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  api.delete('/me/bookmarks/:locationId', requireAuth, (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.locationId));
    const targetId = loc?.id ?? String(req.params.locationId);
    const idx = store.bookmarks.findIndex((b) => b.userId === req.user!.id && b.locationId === targetId);
    if (idx === -1) return next(new AppError(404, 'NOT_FOUND', 'Bookmark not found.'));
    store.bookmarks.splice(idx, 1);
    return res.status(204).end();
  });

  // ===== SUBMISSIONS =====
  api.post('/submissions', requireAuth, submissionLimiter, submissionSocketLimiter, (req, res, next) => {
    try {
      const input = parseBody(submissionCreateSchema, req.body);
      if (input.locationId && !store.findLocationByKey(input.locationId)) {
        throw new AppError(400, 'BAD_REQUEST', 'Referenced location does not exist.');
      }
      const pendingForUser = [...store.submissions.values()].filter(
        (s) => s.userId === req.user!.id && s.status === 'PENDING',
      ).length;
      if (pendingForUser >= 25) {
        throw new AppError(429, 'RATE_LIMITED', 'You already have 25 submissions awaiting review.');
      }
      if (store.submissions.size >= 10_000) {
        throw new AppError(429, 'RATE_LIMITED', 'Submission queue is currently full. Please try again later.');
      }
      const id = `sub-${crypto.randomUUID().slice(0, 10)}`;
      const loc = input.locationId ? store.findLocationByKey(input.locationId) : undefined;
      const sub = {
        id,
        userId: req.user!.id,
        locationId: loc?.id ?? null,
        type: input.type,
        title: input.title,
        description: input.description,
        sourceUrl: input.sourceUrl ?? null,
        sourceName: input.sourceName || null,
        rightsConfirmed: true,
        status: 'PENDING' as const,
        reviewerId: null,
        reviewNotes: null,
        promotedTo: null,
        createdAt: new Date().toISOString(),
        reviewedAt: null,
      };
      store.submissions.set(id, sub);
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'submission.created',
        entityType: 'UserSubmission',
        entityId: id,
        metadata: { type: sub.type, locationId: sub.locationId },
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ submission: store.mapSubmissionDTO(sub) });
    } catch (err) {
      next(err);
    }
  });

  api.get('/submissions/mine', requireAuth, (req, res) => {
    const items = [...store.submissions.values()]
      .filter((s) => s.userId === req.user!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => store.mapSubmissionDTO(s));
    res.json({ submissions: items });
  });

  // ===== ADMIN AREA =====
  const admin = express.Router();
  admin.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  admin.use(requireRole(ADMIN_ROLES));

  admin.get('/stats', (_req, res) => {
    const locs = [...store.locations.values()];
    const cams = [...store.cameras.values()];
    const subs = [...store.submissions.values()];
    res.json({
      locations: locs.length,
      activeLocations: locs.filter((l) => !l.quarantine).length,
      quarantinedLocations: locs.filter((l) => l.quarantine).length,
      events: locs.reduce((acc, l) => acc + l.events.length, 0),
      claims: locs.reduce((acc, l) => acc + l.claims.length, 0),
      sources: store.sources.size,
      totalCameras: cams.length,
      authorizedPublicCameras: cams.filter((c) => c.active && c.authorizationState === 'AUTHORIZED' && c.lastKnownStatus !== 'OFFLINE').length,
      pendingCameras: cams.filter((c) => c.authorizationState === 'PENDING_REVIEW').length,
      arModels: store.arModels.size,
      arExperiences: store.arExperiences.size,
      pendingSubmissions: subs.filter((s) => s.status === 'PENDING').length,
      users: store.users.size,
      auditEntries: store.auditLogs.length,
    });
  });

  admin.get('/audit-logs', (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);
    const action = typeof req.query.action === 'string' ? req.query.action : undefined;
    res.json(store.getAuditLogs({ limit, offset, action }));
  });

  admin.get('/locations', (_req, res) => {
    const items = [...store.locations.values()].map((l) => ({
      ...store.getLocationSummary(l, 'en'),
      quarantine: l.quarantine,
    }));
    res.json({ items });
  });

  admin.post('/locations', requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const input = parseBody(locationCreateSchema, req.body);
      if (store.findLocationByKey(input.slug)) {
        throw new AppError(409, 'CONFLICT', 'A location with this slug already exists.');
      }
      const id = `loc-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();
      const loc = {
        id,
        slug: input.slug,
        accessionCode: `HAR-CUS-${String(store.locations.size + 1).padStart(3, '0')}`,
        officialName: input.officialName,
        altNames: input.altNames,
        historicalNames: input.historicalNames,
        description: input.description,
        city: input.city,
        region: input.region,
        country: input.country,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        elevationM: null,
        category: input.category,
        periodSlug: input.periodSlug,
        periodLabel: input.periodLabel,
        constructionDateText: input.constructionDateText,
        datePrecision: input.datePrecision,
        currentCondition: input.currentCondition,
        historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
        verificationStatus: input.verificationStatus,
        confidence: input.confidence,
        wikidataId: input.wikidataId ?? null,
        wikipediaUrl: input.wikipediaUrl ?? null,
        thumbnailUrl: null,
        quarantine: false,
        lastVerifiedAt: now,
        updatedAt: now,
        translations: {
          en: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel,
          },
          tr: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel,
          },
          ar: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel,
          },
        },
        presentInfo: {
          presentName: input.officialName,
          accessibility: 'Verify locally before visiting.',
          openingHours: 'Check official site notices.',
          restorationStatus: input.currentCondition,
          visitorInfo: 'Curator-submitted entry.',
          recentUpdates: 'Added via HeritageAR Editorial Console.',
          officialUrl: input.wikipediaUrl ?? null,
        },
        events: [],
        claims: [],
        media: [],
        comparisons: [],
      };
      store.locations.set(id, loc);
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'location.created',
        entityType: 'Location',
        entityId: id,
        metadata: { slug: loc.slug },
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ location: store.getLocationSummary(loc) });
    } catch (err) {
      next(err);
    }
  });

  admin.post('/locations/:id/quarantine', requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc) return next(new AppError(404, 'NOT_FOUND', 'Location not found.'));
    loc.quarantine = true;
    store.writeAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'location.quarantined',
      entityType: 'Location',
      entityId: loc.id,
      ipHash: hashIp(req.ip),
    });
    return res.status(204).end();
  });

  admin.post('/locations/:id/restore', requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc) return next(new AppError(404, 'NOT_FOUND', 'Location not found.'));
    loc.quarantine = false;
    store.writeAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'location.restored',
      entityType: 'Location',
      entityId: loc.id,
      ipHash: hashIp(req.ip),
    });
    return res.status(204).end();
  });

  // Admin Camera Governance
  admin.get('/cameras', (_req, res) => {
    const list = [...store.cameras.values()].map((c) => ({
      ...store.mapCameraDTO(c),
      active: c.active,
      verificationNotes: c.verificationNotes,
      verifiedBy: c.verifiedBy,
    }));
    res.json({ cameras: list });
  });

  admin.post('/cameras', requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    try {
      if (req.body?.authorizationState === 'AUTHORIZED') {
        throw new AppError(
          400,
          'BAD_REQUEST',
          'New cameras cannot be created as AUTHORIZED. Independent admin authorization with notes is required.',
        );
      }
      const input = parseBody(cameraCreateSchema, req.body);
      const id = `cam-${crypto.randomUUID().slice(0, 8)}`;
      const loc = input.locationId ? store.findLocationByKey(input.locationId) : undefined;
      const cam = {
        id,
        locationId: loc?.id ?? null,
        name: input.name,
        publisher: input.publisher,
        publisherWebsite: input.publisherWebsite,
        category: input.category,
        latitude: input.latitude,
        longitude: input.longitude,
        viewerPageUrl: input.viewerPageUrl,
        streamUrl: input.streamUrl ?? null,
        streamType: input.streamType,
        embeddable: input.embeddable,
        accessConditions: input.accessConditions,
        license: input.license,
        coverage: input.coverage,
        authorizationState: input.authorizationState,
        lastKnownStatus: 'NOT_VERIFIED' as const,
        active: true,
        verificationNotes: input.verificationNotes,
        verifiedBy: null,
        lastVerifiedAt: null,
        lastCheckedAt: null,
      };
      store.cameras.set(id, cam);
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'camera.created',
        entityType: 'CameraSource',
        entityId: id,
        metadata: { authorizationState: cam.authorizationState, publisher: cam.publisher },
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ id, authorizationState: cam.authorizationState });
    } catch (err) {
      next(err);
    }
  });

  admin.patch('/cameras/:id', requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, 'NOT_FOUND', 'Camera not found.');
      const input = parseBody(cameraUpdateSchema, req.body);
      Object.assign(cam, input);
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'camera.updated',
        entityType: 'CameraSource',
        entityId: cam.id,
        ipHash: hashIp(req.ip),
      });
      res.json({ camera: store.mapCameraDTO(cam) });
    } catch (err) {
      next(err);
    }
  });

  admin.delete('/cameras/:id', requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    const cam = store.cameras.get(String(req.params.id));
    if (!cam) return next(new AppError(404, 'NOT_FOUND', 'Camera not found.'));
    cam.active = false;
    cam.authorizationState = 'REVOKED';
    cam.lastKnownStatus = 'NOT_VERIFIED';
    store.writeAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'camera.revoked',
      entityType: 'CameraSource',
      entityId: cam.id,
      ipHash: hashIp(req.ip),
    });
    return res.status(204).end();
  });

  // Strict separation of duties: only SYSTEM_ADMIN_ROLES can authorize
  admin.patch('/cameras/:id/authorization', requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, 'NOT_FOUND', 'Camera not found.');
      const input = parseBody(cameraAuthorizationSchema, req.body);
      if (input.authorizationState === 'AUTHORIZED' && !input.notes?.trim()) {
        throw new AppError(400, 'BAD_REQUEST', 'Non-blank verification notes are required to authorize a camera.');
      }
      cam.authorizationState = input.authorizationState;
      if (input.notes) cam.verificationNotes = input.notes;
      cam.lastVerifiedAt = new Date().toISOString();
      cam.verifiedBy = req.user!.email;
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: `camera.authorization.${input.authorizationState.toLowerCase()}`,
        entityType: 'CameraSource',
        entityId: cam.id,
        metadata: { notes: input.notes ?? null },
        ipHash: hashIp(req.ip),
      });
      res.json({
        id: cam.id,
        authorizationState: cam.authorizationState,
        lastVerifiedAt: cam.lastVerifiedAt,
      });
    } catch (err) {
      next(err);
    }
  });

  admin.get('/cameras/:id/health', (req, res, next) => {
    const cam = store.cameras.get(String(req.params.id));
    if (!cam) return next(new AppError(404, 'NOT_FOUND', 'Camera not found.'));
    const history = store.cameraHealthChecks.get(cam.id) ?? [];
    return res.json({ history: history.slice(0, 50) });
  });

  // Hardened SSRF-safe check with manual redirect re-validation
  admin.post('/cameras/:id/check', requireRole(CAMERA_MANAGER_ROLES), async (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, 'NOT_FOUND', 'Camera not found.');
      const timeoutMs = Math.min(15000, Math.max(1500, Number(process.env.CAMERA_CHECK_TIMEOUT_MS ?? 8000)));
      let status: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'OFFLINE' = 'OFFLINE';
      let httpStatus: number | null = null;
      let latencyMs = 0;
      let note = '';

      try {
        const result = await safeFetchExternalPage(cam.viewerPageUrl, timeoutMs, 3);
        httpStatus = result.status;
        latencyMs = result.latencyMs;
        if (result.status >= 200 && result.status < 300) {
          status = 'AVAILABLE';
          note = `Publisher page responded HTTP ${result.status} (${result.redirectsFollowed} redirect hop(s) validated).`;
        } else if (result.status === 429 || result.status >= 500) {
          status = 'TEMPORARILY_UNAVAILABLE';
          note = `Publisher page returned HTTP ${result.status}.`;
        } else {
          status = 'OFFLINE';
          note = `Publisher page returned HTTP ${result.status}.`;
        }
      } catch (err) {
        status = 'OFFLINE';
        note = err instanceof Error ? `Reachability check failed: ${err.message}` : 'Network error during check.';
      }

      const checkedAt = new Date().toISOString();
      cam.lastKnownStatus = status;
      cam.lastCheckedAt = checkedAt;
      const list = store.cameraHealthChecks.get(cam.id) ?? [];
      list.unshift({
        id: `hc-${crypto.randomUUID().slice(0, 8)}`,
        cameraId: cam.id,
        checkedAt,
        status,
        httpStatus,
        latencyMs,
        note,
      });
      store.cameraHealthChecks.set(cam.id, list.slice(0, 50));
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'camera.checked',
        entityType: 'CameraSource',
        entityId: cam.id,
        metadata: { status, httpStatus },
        ipHash: hashIp(req.ip),
      });
      res.json({ status, httpStatus, latencyMs, note });
    } catch (err) {
      next(err);
    }
  });

  // Admin AR models & experiences UI endpoints (closes ROADMAP gap!)
  admin.get('/ar', (_req, res) => {
    res.json({
      models: [...store.arModels.values()],
      experiences: [...store.arExperiences.values()],
    });
  });

  admin.post('/models', requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const input = parseBody(arModelCreateSchema, req.body);
      const id = `arm-${crypto.randomUUID().slice(0, 8)}`;
      const model = {
        id,
        title: input.title,
        format: input.format,
        url: input.url ?? null,
        creator: input.creator,
        sourceMaterial: input.sourceMaterial,
        reconstructionMethod: input.reconstructionMethod,
        periodLabel: input.periodLabel,
        architecturalReferences: input.architecturalReferences,
        estimatedAccuracy: input.estimatedAccuracy,
        knownUncertainties: input.knownUncertainties,
        license: input.license,
        licenseUrl: input.licenseUrl ?? null,
        version: input.version,
        verificationStatus: input.verificationStatus,
      };
      store.arModels.set(id, model);
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'model.created',
        entityType: 'ArModel',
        entityId: id,
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ model });
    } catch (err) {
      next(err);
    }
  });

  admin.post('/locations/:id/ar-experiences', requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const loc = store.findLocationByKey(String(req.params.id));
      if (!loc) throw new AppError(404, 'NOT_FOUND', 'Location not found.');
      const input = parseBody(arExperienceCreateSchema, req.body);
      const model = store.arModels.get(input.modelId);
      if (!model) throw new AppError(400, 'BAD_REQUEST', 'Referenced AR model does not exist.');
      const id = `arx-${crypto.randomUUID().slice(0, 8)}`;
      const exp = {
        id,
        locationId: loc.id,
        title: input.title,
        periodLabel: input.periodLabel,
        anchorType: input.anchorType,
        supportedDevices: input.supportedDevices,
        verificationStatus: input.verificationStatus,
        version: input.version,
        preset: input.preset ?? 'domed-basilica',
        model,
      };
      store.arExperiences.set(id, exp);
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'ar_experience.created',
        entityType: 'ArExperience',
        entityId: id,
        metadata: { locationId: loc.id, modelId: model.id },
        ipHash: hashIp(req.ip),
      });
      res.status(201).json({ experience: exp });
    } catch (err) {
      next(err);
    }
  });

  // Admin Submissions moderation + Promote to draft content
  admin.get('/submissions', (req, res) => {
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const items = [...store.submissions.values()]
      .filter((s) => !status || s.status === status)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => store.mapSubmissionDTO(s));
    res.json({ submissions: items });
  });

  admin.post('/submissions/:id/moderate', requireRole(MEDIA_MODERATOR_ROLES), (req, res, next) => {
    try {
      const sub = store.submissions.get(String(req.params.id));
      if (!sub) throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
      const input = parseBody(moderateSubmissionSchema, req.body);
      if (sub.status === input.decision) {
        throw new AppError(400, 'BAD_REQUEST', 'Submission is already in that status.');
      }
      sub.status = input.decision;
      sub.reviewerId = req.user!.id;
      sub.reviewNotes = input.reviewNotes ?? null;
      sub.reviewedAt = new Date().toISOString();
      store.pushNotification(
        sub.userId,
        'MODERATION',
        `Submission ${input.decision.toLowerCase()}: ${sub.title}`,
        input.reviewNotes || `Moderators updated your contribution to ${input.decision}.`,
      );
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: `submission.${input.decision.toLowerCase()}`,
        entityType: 'UserSubmission',
        entityId: sub.id,
        metadata: { notes: input.reviewNotes ?? null },
        ipHash: hashIp(req.ip),
      });
      res.json({ id: sub.id, status: sub.status });
    } catch (err) {
      next(err);
    }
  });

  admin.post('/submissions/:id/promote', requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const sub = store.submissions.get(String(req.params.id));
      if (!sub) throw new AppError(404, 'NOT_FOUND', 'Submission not found.');
      if (sub.status !== 'APPROVED') {
        throw new AppError(400, 'BAD_REQUEST', 'Only APPROVED submissions can be promoted to draft content.');
      }
      if (!sub.locationId) {
        throw new AppError(400, 'BAD_REQUEST', 'Submission must be linked to a location before promotion.');
      }
      const loc = store.locations.get(sub.locationId);
      if (!loc) throw new AppError(404, 'NOT_FOUND', 'Linked location not found.');
      const input = parseBody(promoteSubmissionSchema, req.body);

      const srcId = `src-sub-${sub.id}`;
      store.sources.set(srcId, {
        id: srcId,
        title: sub.sourceName || sub.title,
        publisher: 'Community submission (curator promoted)',
        url: sub.sourceUrl,
        sourceType: 'COMMUNITY_SUBMISSION',
        license: 'Contributor rights confirmed',
      });

      if (input.target === 'claim') {
        loc.claims.push({
          id: `cl-sub-${crypto.randomUUID().slice(0, 6)}`,
          text: `${sub.title}: ${sub.description}`,
          verificationStatus: 'SINGLE_SOURCE',
          confidence: 'MEDIUM',
          sourceId: srcId,
        });
        sub.promotedTo = `claim:${loc.slug}`;
      } else {
        loc.events.push({
          id: `ev-sub-${crypto.randomUUID().slice(0, 6)}`,
          title: sub.title,
          description: sub.description,
          startYear: input.startYear ?? null,
          endYear: input.startYear ?? null,
          datePrecision: input.startYear ? 'EXACT_YEAR' : 'UNKNOWN',
          periodLabel: 'Community Draft',
          confidence: 'MEDIUM',
          verificationStatus: 'UNVERIFIED',
          sourceId: srcId,
        });
        sub.promotedTo = `event:${loc.slug}`;
      }
      store.writeAudit({
        actorId: req.user!.id,
        actorEmail: req.user!.email,
        action: 'submission.promoted',
        entityType: 'UserSubmission',
        entityId: sub.id,
        metadata: { target: input.target, locationId: loc.id },
        ipHash: hashIp(req.ip),
      });
      res.json({ id: sub.id, promotedTo: sub.promotedTo });
    } catch (err) {
      next(err);
    }
  });

  // Admin Users & Role management
  admin.get('/users', requireRole(SYSTEM_ADMIN_ROLES), (_req, res) => {
    res.json({ users: [...store.users.values()].map((u) => store.toUserDTO(u)) });
  });

  admin.patch('/users/:id/role', requireRole(['SUPER_ADMIN']), (req, res, next) => {
    const target = store.users.get(String(req.params.id));
    if (!target) return next(new AppError(404, 'NOT_FOUND', 'User not found.'));
    const nextRole = req.body?.role;
    if (!(ROLES as readonly string[]).includes(nextRole)) {
      return next(new AppError(400, 'BAD_REQUEST', 'Invalid role.'));
    }
    // Never allow the platform to be left without a SUPER_ADMIN (lockout / denial of service).
    if (target.role === 'SUPER_ADMIN' && nextRole !== 'SUPER_ADMIN') {
      const superAdmins = [...store.users.values()].filter((u) => u.role === 'SUPER_ADMIN').length;
      if (superAdmins <= 1) {
        return next(new AppError(400, 'BAD_REQUEST', 'Cannot demote the last remaining SUPER_ADMIN.'));
      }
    }
    target.role = nextRole as Role;
    store.writeAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'user.role_changed',
      entityType: 'User',
      entityId: target.id,
      metadata: { role: nextRole },
      ipHash: hashIp(req.ip),
    });
    return res.status(204).end();
  });

  app.get('/downloads/HeritageAR.apk', (_req, res, next) => {
    const apkCandidates = [
      path.resolve(process.cwd(), 'public', 'downloads', 'HeritageAR.apk'),
      path.resolve(process.cwd(), 'dist', 'downloads', 'HeritageAR.apk'),
    ];
    const localApkPath = apkCandidates.find((p) => {
      try {
        return fs.statSync(p).isFile();
      } catch {
        return false;
      }
    });
    if (!localApkPath) return next(new AppError(404, 'NOT_FOUND', 'APK file not found.'));
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="HeritageAR.apk"');
    return res.sendFile(localApkPath);
  });

  api.use('/admin', admin);
  api.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'API endpoint not found.'));
  });
  app.use('/api/v1', api);

  // Centralized error handler (maps malformed JSON explicitly to 400 BAD_REQUEST!)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      return res.status(400).json({
        error: {
          code: 'BAD_REQUEST',
          message: 'Malformed JSON request body.',
        },
      });
    }
    // Client errors raised by body-parser/Express middleware (oversized body, bad charset, etc.)
    // are safe to report as 4xx instead of masking them as 500s.
    if (err && typeof err === 'object' && 'status' in err) {
      const status = Number((err as { status?: unknown }).status);
      if (Number.isInteger(status) && status >= 400 && status < 500) {
        const code =
          status === 413 ? 'PAYLOAD_TOO_LARGE' : status === 415 ? 'UNSUPPORTED_MEDIA_TYPE' : 'BAD_REQUEST';
        const message =
          status === 413
            ? 'Request body is too large (maximum 64 KB).'
            : status === 415
              ? 'Unsupported request encoding or content type.'
              : 'Invalid request.';
        return res.status(status).json({ error: { code, message } });
      }
    }
    console.error('[HeritageAR] Unexpected server error:', err instanceof Error ? err.message : 'unknown');
    return res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    });
  });

  if (process.env.NODE_ENV !== 'test' && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      persistence = await initPersistence(store);
      if (persistence) console.log('[HeritageAR] Supabase persistence enabled');
    } catch (err) {
      console.error(
        '[HeritageAR] Supabase persistence unavailable, continuing in-memory:',
        err instanceof Error ? err.message : 'unknown',
      );
      persistence = null;
    }
  }

  return { app, store, persistence, defense };
}
