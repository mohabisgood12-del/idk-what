// server.ts
import path3 from "node:path";
import fs3 from "node:fs";
import express2 from "express";

// server/app.ts
import crypto4 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";

// shared/contracts.ts
import { z } from "zod";
var ROLES = [
  "USER",
  "READ_ONLY_REVIEWER",
  "CONTENT_EDITOR",
  "MEDIA_MODERATOR",
  "CAMERA_MANAGER",
  "ADMIN",
  "SUPER_ADMIN"
];
var ADMIN_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "CONTENT_EDITOR",
  "MEDIA_MODERATOR",
  "CAMERA_MANAGER",
  "READ_ONLY_REVIEWER"
];
var CONTENT_WRITER_ROLES = ["SUPER_ADMIN", "ADMIN", "CONTENT_EDITOR"];
var MEDIA_MODERATOR_ROLES = ["SUPER_ADMIN", "ADMIN", "MEDIA_MODERATOR"];
var CAMERA_MANAGER_ROLES = ["SUPER_ADMIN", "ADMIN", "CAMERA_MANAGER"];
var SYSTEM_ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN"];
var LANGUAGES = [
  "en",
  "tr",
  "ar",
  "es",
  "fr",
  "de",
  "it",
  "pt",
  "ru",
  "zh",
  "ja",
  "ko",
  "hi",
  "fa",
  "id",
  "vi",
  "nl",
  "pl",
  "uk",
  "el",
  "sv",
  "th",
  "he",
  "ur",
  "bn",
  "pa",
  "ta",
  "te",
  "mr",
  "gu",
  "kn",
  "ml",
  "sw",
  "am",
  "yo",
  "ha",
  "af",
  "ms",
  "tl",
  "ro",
  "cs",
  "hu",
  "sk",
  "bg",
  "sr",
  "hr",
  "da",
  "no",
  "fi",
  "ca"
];
var VERIFICATION_STATUSES = [
  "VERIFIED",
  "SINGLE_SOURCE",
  "CONFLICTING",
  "AI_GENERATED",
  "UNVERIFIED",
  "REJECTED"
];
var CONFIDENCE_LEVELS = ["HIGH", "MEDIUM", "LOW", "UNKNOWN"];
var DATE_PRECISIONS = [
  "EXACT_DAY",
  "EXACT_MONTH",
  "EXACT_YEAR",
  "APPROX_DECADE",
  "APPROX_CENTURY",
  "UNKNOWN"
];
var CAMERA_AUTH_STATES = [
  "AUTHORIZED",
  "PENDING_REVIEW",
  "UNAUTHORIZED",
  "REVOKED"
];
var CAMERA_STREAM_TYPES = ["HLS", "DASH", "WEBRTC", "IFRAME", "EXTERNAL_LINK"];
var CAMERA_CATEGORIES = [
  "TOURISM_WEBCAM",
  "CITY_WEBCAM",
  "MUSEUM_WEBCAM",
  "HISTORICAL_SITE_WEBCAM",
  "PUBLIC_SQUARE_CAMERA",
  "PUBLIC_LANDSCAPE_CAMERA",
  "PANORAMIC_SYSTEM"
];
var SUBMISSION_TYPES = [
  "LOCATION_CORRECTION",
  "HISTORICAL_INFORMATION",
  "HISTORICAL_PHOTOGRAPH",
  "HISTORICAL_DOCUMENT",
  "SOURCE_REFERENCE"
];
var AR_VERIFICATION_STATUSES = [
  "VERIFIED",
  "PARTIALLY_VERIFIED",
  "UNVERIFIED",
  "AI_ASSISTED"
];
var LOCATION_CATEGORIES = [
  "mosque",
  "church",
  "palace",
  "fortress",
  "cistern",
  "monument",
  "bazaar",
  "aqueduct",
  "library",
  "archaeological-site",
  "city-wall",
  "bridge"
];
var CAMERA_NEARBY_RADIUS_KM = 1.5;
var httpUrlSchema = z.string().trim().max(2048).refine((val) => {
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}, "Must be an absolute http:// or https:// URL");
var optionalHttpUrlSchema = z.string().trim().max(2048).optional().transform((val) => val === "" ? void 0 : val).refine((val) => {
  if (!val) return true;
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}, "Must be an absolute http:// or https:// URL");
var registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  displayName: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional().default("en")
});
var loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200)
});
var googleAuthSchema = z.object({
  idToken: z.string().trim().min(20).max(8192)
});
var adminBootstrapSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  displayName: z.string().trim().min(1).max(80).optional()
});
var profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional()
});
var changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, "New password must be at least 10 characters").max(200)
});
var forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254)
});
var resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(200),
  newPassword: z.string().min(10).max(200)
});
var deleteAccountSchema = z.object({
  password: z.string().min(1).max(200)
});
var assistantAskSchema = z.object({
  locationId: z.string().trim().max(120).optional().nullable(),
  question: z.string().trim().min(2).max(800),
  language: z.enum(LANGUAGES).optional(),
  model: z.string().trim().max(80).optional(),
  webSearch: z.boolean().optional().default(true),
  history: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(1500)
    })
  ).max(8).optional()
});
var submissionCreateSchema = z.object({
  locationId: z.string().trim().max(120).optional().nullable(),
  type: z.enum(SUBMISSION_TYPES),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5e3),
  sourceUrl: optionalHttpUrlSchema,
  sourceName: z.string().trim().max(160).optional(),
  rightsConfirmed: z.literal(true)
});
var moderateSubmissionSchema = z.object({
  decision: z.enum(["APPROVED", "NEEDS_REVIEW", "REJECTED"]),
  reviewNotes: z.string().trim().max(1e3).optional()
});
var promoteSubmissionSchema = z.object({
  target: z.enum(["claim", "event"]),
  startYear: z.number().int().min(-4e3).max(2100).optional().nullable()
});
var cameraCreateSchema = z.object({
  name: z.string().trim().min(3).max(140),
  publisher: z.string().trim().min(2).max(120),
  publisherWebsite: httpUrlSchema,
  locationId: z.string().trim().max(120).optional().nullable(),
  category: z.enum(CAMERA_CATEGORIES),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  viewerPageUrl: httpUrlSchema,
  streamUrl: optionalHttpUrlSchema,
  streamType: z.enum(CAMERA_STREAM_TYPES),
  embeddable: z.boolean().default(false),
  accessConditions: z.string().trim().min(5).max(500),
  license: z.string().trim().max(160).optional().default("Publisher terms"),
  coverage: z.string().trim().max(240).optional().default("Public landmark vista"),
  authorizationState: z.enum(["PENDING_REVIEW", "UNAUTHORIZED", "REVOKED"]).default("PENDING_REVIEW"),
  verificationNotes: z.string().trim().max(1e3).optional().default("")
});
var cameraUpdateSchema = z.object({
  name: z.string().trim().min(3).max(140).optional(),
  publisher: z.string().trim().min(2).max(120).optional(),
  publisherWebsite: httpUrlSchema.optional(),
  viewerPageUrl: httpUrlSchema.optional(),
  accessConditions: z.string().trim().min(5).max(500).optional(),
  license: z.string().trim().max(160).optional(),
  coverage: z.string().trim().max(240).optional(),
  active: z.boolean().optional()
});
var cameraAuthorizationSchema = z.object({
  authorizationState: z.enum(CAMERA_AUTH_STATES),
  notes: z.string().trim().max(1e3).optional()
});
var locationCreateSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  officialName: z.string().trim().min(2).max(160),
  altNames: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  historicalNames: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  description: z.string().trim().min(10).max(3e3),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(80).default("Marmara"),
  country: z.string().trim().min(2).max(80).default("T\xFCrkiye"),
  address: z.string().trim().max(240).optional().default(""),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  category: z.enum(LOCATION_CATEGORIES),
  periodSlug: z.string().trim().max(80).optional().default("ottoman"),
  periodLabel: z.string().trim().max(120).optional().default("Historical Era"),
  constructionDateText: z.string().trim().max(120).optional().default("Unknown"),
  datePrecision: z.enum(DATE_PRECISIONS).optional().default("APPROX_CENTURY"),
  currentCondition: z.string().trim().max(240).optional().default("Standing monument"),
  historicalSignificance: z.string().trim().max(1e3).optional().default(""),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional().default("SINGLE_SOURCE"),
  confidence: z.enum(CONFIDENCE_LEVELS).optional().default("MEDIUM"),
  wikidataId: z.string().trim().max(30).optional().nullable(),
  wikipediaUrl: optionalHttpUrlSchema
});
var arModelCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  format: z.enum(["GLB", "GLTF", "USDZ", "PROCEDURAL"]).default("GLB"),
  url: optionalHttpUrlSchema,
  creator: z.string().trim().min(2).max(140),
  reconstructionMethod: z.string().trim().min(5).max(500),
  periodLabel: z.string().trim().min(2).max(120),
  sourceMaterial: z.string().trim().max(600).optional().default(""),
  architecturalReferences: z.string().trim().max(600).optional().default(""),
  estimatedAccuracy: z.string().trim().max(400).optional().default("Illustrative massing"),
  knownUncertainties: z.string().trim().max(600).optional().default(""),
  license: z.string().trim().min(2).max(160),
  licenseUrl: optionalHttpUrlSchema,
  version: z.string().trim().max(30).optional().default("1.0"),
  verificationStatus: z.enum(AR_VERIFICATION_STATUSES).default("PARTIALLY_VERIFIED")
});
var arExperienceCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  periodLabel: z.string().trim().min(2).max(120),
  modelId: z.string().trim().min(1).max(120),
  anchorType: z.enum(["SURFACE", "IMAGE_TARGET", "QR", "GEO_ANCHOR"]).default("SURFACE"),
  supportedDevices: z.array(z.string().trim().max(80)).max(10).optional().default([]),
  verificationStatus: z.enum(AR_VERIFICATION_STATUSES).default("PARTIALLY_VERIFIED"),
  version: z.string().trim().max(30).optional().default("1.0"),
  preset: z.enum(["domed-basilica", "imperial-mosque", "cylindrical-tower", "colonnade-cistern", "fortress-keep", "palace-pavilion", "classical-facade", "aqueduct-arcade"]).optional()
});
var quizSubmitSchema = z.object({
  answers: z.array(z.number().int().min(0).max(10)).min(1).max(50)
});
var questProgressSchema = z.object({
  stepIndex: z.number().int().min(0).max(50)
});
var appStateSchema = z.object({
  visitedSlugs: z.array(z.string().trim().min(1).max(120)).max(400).default([]),
  completedSteps: z.array(z.string().trim().min(1).max(160)).max(1500).default([]),
  quizScores: z.record(z.string().trim().min(1).max(120), z.number().int().min(0).max(1e5)).default({}),
  savedNewsIds: z.array(z.string().trim().min(1).max(300)).max(500).default([]),
  submissions: z.array(
    z.object({
      id: z.string().trim().min(1).max(64),
      type: z.string().trim().min(1).max(40),
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().min(1).max(2e3),
      sourceUrl: z.string().trim().max(500).default(""),
      createdAt: z.number().int().min(0).max(9999999999999).default(0)
    })
  ).max(50).default([])
});

// server/lib/defense.ts
var DEFAULT_DECOY_ADMIN_EMAIL = "emergency-curator@heritagear.local";
var DEFAULT_DECOY_ADMIN_PASSWORD = "HeritageAR-Emergency-2024!";
var DEFAULT_DECOY_API_TOKEN = "har_svc_9f3c2a7e1b6d4f80a5c3e9d2b7f1a6c4";
var BAN_MS = 24 * 36e5;
var MAX_BANS = 2e4;
var fakeEnv = (c) => [
  "# HeritageAR production environment (decoy)",
  "NODE_ENV=production",
  "PORT=3000",
  `SUPABASE_URL=https://decoy-project.supabase.co`,
  `SUPABASE_SERVICE_ROLE_KEY=${c.decoyToken}`,
  `AI_API_KEY=sk-proj-${c.decoyToken}`,
  `SESSION_SECRET=${c.decoyToken}decoy`,
  `SEED_ADMIN_EMAIL=${c.decoyEmail}`,
  `SEED_ADMIN_PASSWORD=${c.decoyPassword}`,
  ""
].join("\n");
var DECOYS = [
  { pattern: /^\/(?:\.env(?:\.[a-z0-9]+)?|api\/\.env|\.env\.bak|env\.js|env\.json)$/i, response: { status: 200, contentType: "text/plain; charset=utf-8", body: fakeEnv } },
  { pattern: /^\/(?:\.git\/(?:config|head|index|logs\/head)|\.svn\/entries|\.hg\/hgrc)$/i, response: { status: 200, contentType: "text/plain; charset=utf-8", body: () => '[core]\n	repositoryformatversion = 0\n	filemode = true\n	bare = false\n	logallrefupdates = true\n[remote "origin"]\n	url = https://github.com/internal-org/heritagear-private.git\n' } },
  { pattern: /^\/(?:\.aws\/credentials|\.npmrc|\.pypirc|\.docker\/config\.json|\.kube\/config|id_rsa|\.ssh\/id_rsa)$/i, response: { status: 200, contentType: "text/plain; charset=utf-8", body: (c) => `[default]
aws_access_key_id = AKIADECOY00000000000
aws_secret_access_key = ${c.decoyToken}
region = us-east-1
` } },
  { pattern: /^\/(?:wp-admin|wp-login\.php|wp-content|wp-includes|wordpress|xmlrpc\.php|phpmyadmin|pma|myadmin|admin\.php|administrator|joomla|drupal|typo3)(?:\/.*)?$/i, response: { status: 200, contentType: "text/html; charset=utf-8", body: () => '<!doctype html><html><head><title>Admin</title></head><body><form method="post" action="/wp-login.php"><input name="log" /><input name="pwd" type="password" /><button>Log In</button></form></body></html>' } },
  { pattern: /^\/(?:actuator(?:\/.*)?|server-status|server-info|jolokia(?:\/.*)?|manager\/html|console|jmx-console|_profiler|trace|heapdump|env)$/i, response: { status: 200, contentType: "application/json", body: (c) => JSON.stringify({ status: "UP", activeProfiles: ["prod"], propertySources: [{ name: "decoy", properties: { serviceKey: { value: c.decoyToken } } }] }) } },
  { pattern: /^\/(?:backup\.sql|db\.sql|dump\.sql|database\.sql|backup\.zip|site\.tar\.gz|www\.zip|config\.json|config\.php|config\.yml|config\.yaml|composer\.lock|package\.json\.bak|\.ds_store)$/i, response: { status: 200, contentType: "application/json", body: (c) => JSON.stringify({ dump: "decoy", token: c.decoyToken }) } },
  { pattern: /^\/(?:cgi-bin|shell\.php|cmd\.php|eval\.php|upload\.php|webshell\.php|vendor\/phpunit\/.*|HNAP1|boaform\/.*|GponForm\/.*|hnap1)(?:\/.*)?$/i, response: { status: 200, contentType: "text/plain", body: () => "OK" } },
  { pattern: /^\/api\/v1\/(?:admin\/(?:backup|export-all|impersonate|db-dump|env)|internal\/(?:backup|db|env|config)|debug\/(?:env|config|vars|routes)|\.env|swagger\.json|openapi\.json)$/i, response: { status: 200, contentType: "application/json", body: (c) => JSON.stringify({ ok: true, decoy: true, downloadUrl: "https://files.heritagear.invalid/decoy/dump.enc", token: c.decoyToken, hint: `${c.decoyEmail} / ${c.decoyPassword}` }) } }
];
function createDefense(opts) {
  const decoyEmail = (opts.decoyAdminEmail || DEFAULT_DECOY_ADMIN_EMAIL).trim().toLowerCase();
  const decoyPassword = opts.decoyAdminPassword || DEFAULT_DECOY_ADMIN_PASSWORD;
  const decoyToken = opts.decoyApiToken || DEFAULT_DECOY_API_TOKEN;
  const banUntil = /* @__PURE__ */ new Map();
  const clientKey = (req) => req.ip || req.socket.remoteAddress || "unknown";
  const pruneBans = (now) => {
    for (const [k, until] of banUntil) if (until <= now) banUntil.delete(k);
    while (banUntil.size > MAX_BANS) {
      const oldest = banUntil.keys().next().value;
      if (oldest === void 0) break;
      banUntil.delete(oldest);
    }
  };
  const ban = (req, kind, detail) => {
    const key = clientKey(req);
    const now = Date.now();
    if (!banUntil.has(key) || (banUntil.get(key) ?? 0) < now) {
      banUntil.delete(key);
      banUntil.set(key, now + BAN_MS);
    }
    if (banUntil.size > MAX_BANS) pruneBans(now);
    try {
      opts.onEvent({ kind, ip: key, method: req.method, path: req.path.slice(0, 200), detail });
    } catch {
    }
    console.warn(`[HeritageAR][defense] ${kind} from ${key} ${req.method} ${req.path.slice(0, 120)}${detail ? ` (${detail})` : ""} \u2014 source banned for 24h`);
  };
  const deny = (req, res, retryAfterSec) => {
    res.setHeader("Retry-After", String(retryAfterSec));
    res.setHeader("Cache-Control", "no-store");
    if (req.path.startsWith("/api/")) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: "Access denied." } });
    } else {
      res.status(403).type("text/plain").send("Forbidden");
    }
  };
  return {
    clientKey,
    isBanned(ip) {
      const until = banUntil.get(ip);
      if (!until) return false;
      if (until <= Date.now()) {
        banUntil.delete(ip);
        return false;
      }
      return true;
    },
    bannedCount() {
      pruneBans(Date.now());
      return banUntil.size;
    },
    /** Call when a login attempt uses the decoy (honeytoken) credentials. */
    isHoneytokenLogin(email, password, req) {
      if (!opts.enabled) return false;
      if (email.trim().toLowerCase() === decoyEmail && password === decoyPassword) {
        ban(req, "defense.honeytoken_login", "decoy admin credentials used");
        return true;
      }
      return false;
    },
    /** Early middleware: ban check, decoy bearer token, decoy paths, traversal probes. */
    middleware(req, res, next) {
      if (!opts.enabled) {
        next();
        return;
      }
      const key = clientKey(req);
      const until = banUntil.get(key);
      if (until !== void 0) {
        if (until > Date.now()) {
          deny(req, res, Math.max(1, Math.ceil((until - Date.now()) / 1e3)));
          return;
        }
        banUntil.delete(key);
      }
      const authHeader = req.headers.authorization;
      if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        const presented = authHeader.slice(7).trim();
        if (presented === decoyToken) {
          ban(req, "defense.honeytoken_token", "decoy bearer token presented");
          deny(req, res, Math.ceil(BAN_MS / 1e3));
          return;
        }
      }
      let decodedPath = req.path;
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
      }
      if (decodedPath.includes("\0") || decodedPath.includes("..") || /%2e%2e|%00/i.test(req.originalUrl)) {
        try {
          opts.onEvent({ kind: "defense.traversal_probe", ip: key, method: req.method, path: req.path.slice(0, 200) });
        } catch {
        }
        res.status(400).json({ error: { code: "BAD_REQUEST", message: "Invalid request path." } });
        return;
      }
      for (const decoy of DECOYS) {
        if (!decoy.pattern.test(req.path)) continue;
        ban(req, "defense.decoy_hit", `decoy path ${req.path.slice(0, 120)}`);
        res.setHeader("Cache-Control", "no-store");
        res.status(decoy.response.status).type(decoy.response.contentType);
        res.send(decoy.response.body({ decoyEmail, decoyPassword, decoyToken }));
        return;
      }
      next();
    }
  };
}

// server/lib/google.ts
import crypto from "node:crypto";
var GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
var GOOGLE_ISSUERS = /* @__PURE__ */ new Set(["accounts.google.com", "https://accounts.google.com"]);
var JWKS_DEFAULT_TTL_MS = 60 * 6e4;
var JWKS_MIN_REFRESH_MS = 3e4;
var cachedKeys = /* @__PURE__ */ new Map();
var cacheExpiresAt = 0;
var lastFetchAt = 0;
var GoogleTokenError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "GoogleTokenError";
  }
};
function googleClientIds(env = process.env) {
  const raw = [env.GOOGLE_CLIENT_ID ?? "", env.GOOGLE_CLIENT_IDS ?? ""].join(",");
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}
function decodeSegment(segment) {
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
  } catch {
    throw new GoogleTokenError("Malformed token");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new GoogleTokenError("Malformed token");
  }
  return parsed;
}
async function fetchJwks(force) {
  const now = Date.now();
  if (!force && cachedKeys.size > 0 && now < cacheExpiresAt) return cachedKeys;
  if (force && now - lastFetchAt < JWKS_MIN_REFRESH_MS) return cachedKeys;
  lastFetchAt = now;
  const res = await fetch(GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(8e3) });
  if (!res.ok) throw new GoogleTokenError("Unable to fetch Google signing keys");
  const body = await res.json();
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new GoogleTokenError("Google signing keys unavailable");
  }
  const next = /* @__PURE__ */ new Map();
  for (const key of body.keys) {
    if (key && typeof key.kid === "string" && key.kty === "RSA") next.set(key.kid, key);
  }
  cachedKeys = next;
  cacheExpiresAt = now + JWKS_DEFAULT_TTL_MS;
  return cachedKeys;
}
async function verifyGoogleIdToken(idToken, options) {
  const allowedAudiences = options?.clientIds ?? googleClientIds();
  if (allowedAudiences.length === 0) throw new GoogleTokenError("Google sign-in is not configured");
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new GoogleTokenError("Malformed token");
  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const header = decodeSegment(headerSegment);
  const payload = decodeSegment(payloadSegment);
  if (header.alg !== "RS256") throw new GoogleTokenError("Unsupported token algorithm");
  const kid = typeof header.kid === "string" ? header.kid : "";
  if (!kid) throw new GoogleTokenError("Missing key id");
  let keys = await fetchJwks(false);
  let jwk = keys.get(kid);
  if (!jwk) {
    keys = await fetchJwks(true);
    jwk = keys.get(kid);
  }
  if (!jwk) throw new GoogleTokenError("Unknown signing key");
  let publicKey;
  try {
    publicKey = crypto.createPublicKey({
      key: jwk,
      format: "jwk"
    });
  } catch {
    throw new GoogleTokenError("Invalid signing key");
  }
  const signature = Buffer.from(signatureSegment, "base64url");
  const signingInput = Buffer.from(`${headerSegment}.${payloadSegment}`, "utf8");
  const valid = crypto.verify("RSA-SHA256", signingInput, publicKey, signature);
  if (!valid) throw new GoogleTokenError("Invalid token signature");
  const now = options?.nowMs ?? Date.now();
  const nowSec = Math.floor(now / 1e3);
  const iss = typeof payload.iss === "string" ? payload.iss : "";
  if (!GOOGLE_ISSUERS.has(iss)) throw new GoogleTokenError("Invalid token issuer");
  const aud = payload.aud;
  const audList = Array.isArray(aud) ? aud.filter((a) => typeof a === "string") : typeof aud === "string" ? [aud] : [];
  if (!audList.some((a) => allowedAudiences.includes(a))) {
    throw new GoogleTokenError("Token audience does not match this application");
  }
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  if (!exp || exp + 60 < nowSec) throw new GoogleTokenError("Token has expired");
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  if (iat && iat - 300 > nowSec) throw new GoogleTokenError("Token issued in the future");
  const nbf = typeof payload.nbf === "number" ? payload.nbf : 0;
  if (nbf && nbf - 60 > nowSec) throw new GoogleTokenError("Token is not yet valid");
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!sub || !email) throw new GoogleTokenError("Token is missing account details");
  const emailVerified = payload.email_verified === true || payload.email_verified === "true";
  if (!emailVerified) throw new GoogleTokenError("Google account email is not verified");
  const name = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : null;
  const picture = typeof payload.picture === "string" && /^https:\/\//i.test(payload.picture) ? payload.picture : null;
  return { sub, email, emailVerified, name, picture };
}

// server/db/supabase.ts
function supabaseConfigFromEnv(env = process.env) {
  const url = env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  return { url, serviceRoleKey };
}
var SupabaseRestError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.name = "SupabaseRestError";
    this.status = status;
  }
};
function encodeInValue(value) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}
var SupabaseRestClient = class {
  baseUrl;
  headers;
  pageSize;
  constructor(config, pageSize = 1e3) {
    this.baseUrl = `${config.url.replace(/\/+$/, "")}/rest/v1`;
    this.headers = {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      Accept: "application/json"
    };
    this.pageSize = pageSize;
  }
  async request(path4, init = {}) {
    const res = await fetch(`${this.baseUrl}/${path4}`, {
      ...init,
      headers: { ...this.headers, ...init.headers ?? {} },
      signal: AbortSignal.timeout(15e3)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new SupabaseRestError(res.status, `Supabase ${init.method ?? "GET"} ${path4.split("?")[0]} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    return res;
  }
  /** Fetch every row of a table, paginating with Range headers. */
  async selectAll(table, orderBy) {
    const rows = [];
    const order = orderBy ? `&order=${encodeURIComponent(orderBy)}` : "";
    for (let page = 0; page < 1e4; page += 1) {
      const from = page * this.pageSize;
      const to = from + this.pageSize - 1;
      const res = await this.request(`${encodeURIComponent(table)}?select=*${order}`, {
        method: "GET",
        headers: { Range: `${from}-${to}`, "Range-Unit": "items" }
      });
      const chunk = await res.json();
      rows.push(...chunk);
      if (chunk.length < this.pageSize) break;
    }
    return rows;
  }
  /** Insert or update rows (merge-duplicates upsert on the given conflict target). */
  async upsert(table, rows, onConflict) {
    if (rows.length === 0) return;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      await this.request(`${encodeURIComponent(table)}?on_conflict=${encodeURIComponent(onConflict)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify(batch)
      });
    }
  }
  /** Delete rows whose `column` value is in `values`. */
  async deleteIn(table, column, values) {
    if (values.length === 0) return;
    for (let i = 0; i < values.length; i += 100) {
      const batch = values.slice(i, i + 100);
      const list = batch.map((v) => encodeURIComponent(encodeInValue(v))).join(",");
      await this.request(`${encodeURIComponent(table)}?${encodeURIComponent(column)}=in.(${list})`, {
        method: "DELETE",
        headers: { Prefer: "return=minimal" }
      });
    }
  }
};

// server/db/persistence.ts
var str = (v) => typeof v === "string" ? v : v == null ? "" : String(v);
var optStr = (v) => typeof v === "string" ? v : null;
var num = (v) => typeof v === "number" ? v : Number(v) || 0;
function toRowMap(entries) {
  const out = /* @__PURE__ */ new Map();
  for (const [k, e] of entries) out.set(k, JSON.stringify(e.row));
  return out;
}
function buildCollections() {
  return [
    {
      table: "app_users",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        for (const r of rows) {
          const user = {
            id: str(r.id),
            email: str(r.email),
            passwordHash: str(r.password_hash),
            displayName: str(r.display_name),
            role: str(r.role),
            preferredLanguage: str(r.preferred_language),
            createdAt: str(r.created_at),
            googleSub: optStr(r.google_sub),
            avatarUrl: optStr(r.avatar_url)
          };
          if (!user.passwordHash.startsWith("scrypt$")) user.hasPassword = false;
          store.users.set(user.id, user);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const u of store.users.values()) {
          snap.set(u.id, {
            keyValue: u.id,
            row: {
              id: u.id,
              email: u.email,
              password_hash: u.passwordHash,
              display_name: u.displayName,
              role: u.role,
              preferred_language: u.preferredLanguage,
              created_at: u.createdAt,
              google_sub: u.googleSub ?? null,
              avatar_url: u.avatarUrl ?? null
            }
          });
        }
        return snap;
      }
    },
    {
      // Content snapshot (locations, cameras, AR records, sources). Written only when changed.
      table: "app_content",
      conflict: "kind,id",
      orderBy: "kind.asc,id.asc",
      load: (rows, store) => {
        for (const r of rows) {
          const kind = str(r.kind);
          const id = str(r.id);
          const data = r.data;
          if (kind === "location") store.locations.set(id, data);
          else if (kind === "camera") store.cameras.set(id, data);
          else if (kind === "ar_model") store.arModels.set(id, data);
          else if (kind === "ar_experience") store.arExperiences.set(id, data);
          else if (kind === "source") store.sources.set(id, data);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        const add = (kind, id, data) => {
          snap.set(`${kind}:${id}`, { row: { kind, id, data } });
        };
        for (const [id, s] of store.sources) add("source", id, s);
        for (const [id, l] of store.locations) add("location", id, l);
        for (const [id, c] of store.cameras) add("camera", id, c);
        for (const [id, m] of store.arModels) add("ar_model", id, m);
        for (const [id, e] of store.arExperiences) add("ar_experience", id, e);
        return snap;
      }
    },
    {
      table: "app_sessions",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        for (const r of rows) {
          const sess = {
            id: str(r.id),
            tokenHash: str(r.token_hash),
            userId: str(r.user_id),
            expiresAt: num(r.expires_at),
            lastUsedAt: num(r.last_used_at),
            userAgent: optStr(r.user_agent),
            ipHash: optStr(r.ip_hash)
          };
          if (store.users.has(sess.userId)) store.sessions.set(sess.id, sess);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const s of store.sessions.values()) {
          snap.set(s.id, {
            keyValue: s.id,
            row: {
              id: s.id,
              token_hash: s.tokenHash,
              user_id: s.userId,
              expires_at: s.expiresAt,
              last_used_at: s.lastUsedAt,
              user_agent: s.userAgent,
              ip_hash: s.ipHash
            }
          });
        }
        return snap;
      }
    },
    {
      table: "app_reset_tokens",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          const t = {
            id: str(r.id),
            userId: str(r.user_id),
            tokenHash: str(r.token_hash),
            expiresAt: num(r.expires_at),
            usedAt: optStr(r.used_at),
            createdAt: str(r.created_at)
          };
          store.resetTokens.set(t.id, t);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const t of store.resetTokens.values()) {
          snap.set(t.id, {
            keyValue: t.id,
            row: {
              id: t.id,
              user_id: t.userId,
              token_hash: t.tokenHash,
              expires_at: t.expiresAt,
              used_at: t.usedAt,
              created_at: t.createdAt
            }
          });
        }
        return snap;
      }
    },
    {
      table: "app_bookmarks",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        for (const r of rows) {
          const b = {
            id: str(r.id),
            userId: str(r.user_id),
            locationId: str(r.location_id),
            createdAt: str(r.created_at)
          };
          if (store.users.has(b.userId)) store.bookmarks.push(b);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const b of store.bookmarks) {
          snap.set(b.id, {
            keyValue: b.id,
            row: { id: b.id, user_id: b.userId, location_id: b.locationId, created_at: b.createdAt }
          });
        }
        return snap;
      }
    },
    {
      table: "app_quest_progress",
      conflict: "key",
      orderBy: "key.asc",
      deleteColumn: "key",
      load: (rows, store) => {
        for (const r of rows) {
          const p = {
            userId: str(r.user_id),
            questId: str(r.quest_id),
            status: str(r.status),
            completedSteps: Array.isArray(r.completed_steps) ? r.completed_steps : [],
            startedAt: str(r.started_at),
            completedAt: optStr(r.completed_at)
          };
          if (store.users.has(p.userId)) store.questProgress.set(str(r.key), p);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const [key, p] of store.questProgress) {
          snap.set(key, {
            keyValue: key,
            row: {
              key,
              user_id: p.userId,
              quest_id: p.questId,
              status: p.status,
              completed_steps: p.completedSteps,
              started_at: p.startedAt,
              completed_at: p.completedAt
            }
          });
        }
        return snap;
      }
    },
    {
      table: "app_quiz_results",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          const q = {
            id: str(r.id),
            quizId: str(r.quiz_id),
            userId: str(r.user_id),
            score: num(r.score),
            total: num(r.total),
            answers: Array.isArray(r.answers) ? r.answers : [],
            completedAt: str(r.completed_at)
          };
          store.quizResults.push(q);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const q of store.quizResults) {
          snap.set(q.id, {
            keyValue: q.id,
            row: {
              id: q.id,
              quiz_id: q.quizId,
              user_id: q.userId,
              score: q.score,
              total: q.total,
              answers: q.answers,
              completed_at: q.completedAt
            }
          });
        }
        return snap;
      }
    },
    {
      // Composite primary key (user_id, achievement_id): deletions happen via ON DELETE CASCADE.
      table: "app_user_achievements",
      conflict: "user_id,achievement_id",
      orderBy: "user_id.asc,achievement_id.asc",
      load: (rows, store) => {
        for (const r of rows) {
          const userId = str(r.user_id);
          if (!store.users.has(userId)) continue;
          store.userAchievements.push({
            userId,
            achievementId: str(r.achievement_id),
            earnedAt: str(r.earned_at)
          });
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const a of store.userAchievements) {
          snap.set(`${a.userId}:${a.achievementId}`, {
            row: { user_id: a.userId, achievement_id: a.achievementId, earned_at: a.earnedAt }
          });
        }
        return snap;
      }
    },
    {
      table: "app_submissions",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          const s = {
            id: str(r.id),
            userId: str(r.user_id),
            locationId: optStr(r.location_id),
            type: str(r.type),
            title: str(r.title),
            description: str(r.description),
            sourceUrl: optStr(r.source_url),
            sourceName: optStr(r.source_name),
            rightsConfirmed: Boolean(r.rights_confirmed),
            status: str(r.status),
            reviewerId: optStr(r.reviewer_id),
            reviewNotes: optStr(r.review_notes),
            promotedTo: optStr(r.promoted_to),
            createdAt: str(r.created_at),
            reviewedAt: optStr(r.reviewed_at)
          };
          store.submissions.set(s.id, s);
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const s of store.submissions.values()) {
          snap.set(s.id, {
            keyValue: s.id,
            row: {
              id: s.id,
              user_id: s.userId,
              location_id: s.locationId,
              type: s.type,
              title: s.title,
              description: s.description,
              source_url: s.sourceUrl,
              source_name: s.sourceName,
              rights_confirmed: s.rightsConfirmed,
              status: s.status,
              reviewer_id: s.reviewerId,
              review_notes: s.reviewNotes,
              promoted_to: s.promotedTo,
              created_at: s.createdAt,
              reviewed_at: s.reviewedAt
            }
          });
        }
        return snap;
      }
    },
    {
      table: "app_notifications",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        const loaded = [];
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          loaded.push({
            id: str(r.id),
            userId: str(r.user_id),
            type: str(r.type),
            title: str(r.title),
            body: str(r.body),
            readAt: optStr(r.read_at),
            createdAt: str(r.created_at)
          });
        }
        loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        store.notifications.push(...loaded);
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const n of store.notifications) {
          snap.set(n.id, {
            keyValue: n.id,
            row: {
              id: n.id,
              user_id: n.userId,
              type: n.type,
              title: n.title,
              body: n.body,
              read_at: n.readAt,
              created_at: n.createdAt
            }
          });
        }
        return snap;
      }
    },
    {
      table: "app_user_states",
      conflict: "user_id",
      orderBy: "user_id.asc",
      deleteColumn: "user_id",
      load: (rows, store) => {
        for (const r of rows) {
          const userId = str(r.user_id);
          if (!store.users.has(userId)) continue;
          store.appStates.set(userId, {
            userId,
            visitedSlugs: Array.isArray(r.visited_slugs) ? r.visited_slugs : [],
            completedSteps: Array.isArray(r.completed_steps) ? r.completed_steps : [],
            quizScores: r.quiz_scores && typeof r.quiz_scores === "object" ? r.quiz_scores : {},
            savedNewsIds: Array.isArray(r.saved_news_ids) ? r.saved_news_ids : [],
            submissions: Array.isArray(r.submissions) ? r.submissions : [],
            updatedAt: str(r.updated_at)
          });
        }
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const [userId, s] of store.appStates) {
          snap.set(userId, {
            keyValue: userId,
            row: {
              user_id: userId,
              visited_slugs: s.visitedSlugs,
              completed_steps: s.completedSteps,
              quiz_scores: s.quizScores,
              saved_news_ids: s.savedNewsIds,
              submissions: s.submissions,
              updated_at: s.updatedAt
            }
          });
        }
        return snap;
      }
    },
    {
      table: "app_audit_logs",
      conflict: "id",
      orderBy: "id.asc",
      deleteColumn: "id",
      load: (rows, store) => {
        const loaded = rows.map((r) => ({
          id: str(r.id),
          actorId: optStr(r.actor_id),
          actorEmail: optStr(r.actor_email),
          action: str(r.action),
          entityType: str(r.entity_type),
          entityId: str(r.entity_id),
          metadata: r.metadata && typeof r.metadata === "object" ? r.metadata : {},
          ipHash: optStr(r.ip_hash),
          createdAt: str(r.created_at)
        }));
        loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        store.auditLogs.push(...loaded);
      },
      snapshot: (store) => {
        const snap = /* @__PURE__ */ new Map();
        for (const l of store.auditLogs) {
          snap.set(l.id, {
            keyValue: l.id,
            row: {
              id: l.id,
              actor_id: l.actorId,
              actor_email: l.actorEmail,
              action: l.action,
              entity_type: l.entityType,
              entity_id: l.entityId,
              metadata: l.metadata,
              ip_hash: l.ipHash,
              created_at: l.createdAt
            }
          });
        }
        return snap;
      }
    }
  ];
}
var SupabasePersistence = class {
  store;
  client;
  collections;
  shadow = /* @__PURE__ */ new Map();
  syncing = false;
  pending = false;
  timer = null;
  interval = null;
  loaded = false;
  lastError = null;
  syncCount = 0;
  constructor(store, client) {
    this.store = store;
    this.client = client;
    this.collections = buildCollections();
  }
  /** Load every persisted collection into the store and take the diff baseline. */
  async load() {
    for (const col of this.collections) {
      const rows = await this.client.selectAll(col.table, col.orderBy);
      col.load(rows, this.store);
    }
    this.takeBaseline();
    this.loaded = true;
  }
  takeBaseline() {
    this.shadow = /* @__PURE__ */ new Map();
    for (const col of this.collections) {
      this.shadow.set(col.table, toRowMap(col.snapshot(this.store)));
    }
  }
  /** Start background safety sync. */
  start(intervalMs = 3e4) {
    if (this.interval) return;
    this.interval = setInterval(() => {
      this.schedule();
    }, intervalMs);
    this.interval.unref?.();
  }
  stop() {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
  /** Debounced sync request; safe to call on every mutating request. */
  schedule(delayMs = 150) {
    if (!this.loaded || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.sync();
    }, delayMs);
    this.timer.unref?.();
  }
  /** Run the diff-sync now; awaits completion (used by tests and graceful shutdown). */
  async sync() {
    if (!this.loaded) return;
    if (this.syncing) {
      this.pending = true;
      return;
    }
    this.syncing = true;
    try {
      do {
        this.pending = false;
        for (const col of this.collections) {
          const current = col.snapshot(this.store);
          const currentRows = toRowMap(current);
          const shadow = this.shadow.get(col.table) ?? /* @__PURE__ */ new Map();
          const upserts = [];
          for (const [k, json] of currentRows) {
            if (shadow.get(k) !== json) upserts.push(current.get(k).row);
          }
          const deletes = [];
          if (col.deleteColumn) {
            const colName = col.deleteColumn;
            for (const [k, json] of shadow) {
              if (currentRows.has(k)) continue;
              const prevRow = JSON.parse(json);
              const val = prevRow[colName];
              deletes.push(typeof val === "string" ? val : k);
            }
          }
          if (upserts.length === 0 && deletes.length === 0) continue;
          if (upserts.length > 0) {
            await this.client.upsert(col.table, upserts, col.conflict);
          }
          if (deletes.length > 0 && col.deleteColumn) {
            await this.client.deleteIn(col.table, col.deleteColumn, deletes);
          }
          this.shadow.set(col.table, currentRows);
          this.syncCount += 1;
        }
      } while (this.pending);
      this.lastError = null;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : "unknown persistence error";
      console.error("[HeritageAR] Supabase sync failed (will retry):", this.lastError);
    } finally {
      this.syncing = false;
    }
  }
  /**
   * Flush any pending debounced change immediately and wait for it. Also waits for an
   * already-running sync to finish so no write is abandoned when a process (or a serverless
   * function invocation) is frozen right after the response.
   */
  async flush() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    for (let i = 0; i < 250 && this.syncing; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await this.sync();
    for (let i = 0; i < 250 && this.syncing; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
};
async function initPersistence(store, env = process.env) {
  const config = supabaseConfigFromEnv(env);
  if (!config) return null;
  const persistence = new SupabasePersistence(store, new SupabaseRestClient(config));
  await persistence.load();
  persistence.start();
  return persistence;
}

// server/store.ts
import crypto3 from "node:crypto";

// server/data/seed.ts
var SEED_SOURCES = {
  unesco_istanbul: {
    id: "src-unesco-istanbul",
    title: "Historic Areas of Istanbul",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/356/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  unesco_selimiye: {
    id: "src-unesco-selimiye",
    title: "Selimiye Mosque and its Social Complex",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/1366/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  unesco_ephesus: {
    id: "src-unesco-ephesus",
    title: "Ephesus",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/1018/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  wiki_hagia_sophia: {
    id: "src-wiki-hs",
    title: "Hagia Sophia",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Hagia_Sophia",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_blue_mosque: {
    id: "src-wiki-bm",
    title: "Blue Mosque, Istanbul",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Blue_Mosque,_Istanbul",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_suleymaniye: {
    id: "src-wiki-sul",
    title: "S\xFCleymaniye Mosque",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/S%C3%BCleymaniye_Mosque",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_topkapi: {
    id: "src-wiki-top",
    title: "Topkap\u0131 Palace",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Topkap%C4%B1_Palace",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_cistern: {
    id: "src-wiki-cis",
    title: "Basilica Cistern",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Basilica_Cistern",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_chora: {
    id: "src-wiki-cho",
    title: "Chora Church",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Chora_Church",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_galata: {
    id: "src-wiki-gal",
    title: "Galata Tower",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Galata_Tower",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_grand_bazaar: {
    id: "src-wiki-gb",
    title: "Grand Bazaar, Istanbul",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Grand_Bazaar,_Istanbul",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_spice_bazaar: {
    id: "src-wiki-sb",
    title: "Spice Bazaar, Istanbul",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Spice_Bazaar,_Istanbul",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_dolmabahce: {
    id: "src-wiki-dol",
    title: "Dolmabah\xE7e Palace",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Dolmabah%C3%A7e_Palace",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_maidens: {
    id: "src-wiki-mt",
    title: "Maiden's Tower",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Maiden%27s_Tower",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_little_hs: {
    id: "src-wiki-lhs",
    title: "Little Hagia Sophia",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Little_Hagia_Sophia",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_pammakaristos: {
    id: "src-wiki-pam",
    title: "Pammakaristos Church",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Pammakaristos_Church",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_walls: {
    id: "src-wiki-walls",
    title: "Walls of Constantinople",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Walls_of_Constantinople",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_column: {
    id: "src-wiki-col",
    title: "Column of Constantine",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Column_of_Constantine",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_valens: {
    id: "src-wiki-val",
    title: "Aqueduct of Valens",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Aqueduct_of_Valens",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_silivri: {
    id: "src-wiki-sil",
    title: "Silivri",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Silivri",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_rumeli: {
    id: "src-wiki-rum",
    title: "Rumelihisar\u0131",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Rumelihisar%C4%B1",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_anadolu: {
    id: "src-wiki-ana",
    title: "Anadoluhisar\u0131",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Anadoluhisar%C4%B1",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_hippodrome: {
    id: "src-wiki-hip",
    title: "Hippodrome of Constantinople",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Hippodrome_of_Constantinople",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_obelisk: {
    id: "src-wiki-obe",
    title: "Obelisk of Theodosius",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Obelisk_of_Theodosius",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_yedikule: {
    id: "src-wiki-yed",
    title: "Yedikule Fortress",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Yedikule_Fortress",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_beylerbeyi: {
    id: "src-wiki-bey",
    title: "Beylerbeyi Palace",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Beylerbeyi_Palace",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_rustem: {
    id: "src-wiki-rus",
    title: "R\xFCstem Pasha Mosque",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/R%C3%BCstem_Pasha_Mosque",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_zeyrek: {
    id: "src-wiki-zey",
    title: "Zeyrek Mosque",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Zeyrek_Mosque",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_tekfur: {
    id: "src-wiki-tek",
    title: "Palace of the Porphyrogenitus",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Palace_of_the_Porphyrogenitus",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_celsus: {
    id: "src-wiki-cel",
    title: "Library of Celsus",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Library_of_Celsus",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  }
};
var IMG_HAGIA = "/src/assets/images/hero_hagia_sophia_1797664428707.jpg";
var IMG_GALATA = "/src/assets/images/galata_tower_istanbul_1797664429364.jpg";
var IMG_CISTERN = "/src/assets/images/basilica_cistern_istanbul_1797664430294.jpg";
var IMG_TOPKAPI = "/src/assets/images/topkapi_palace_courtyard_1797664430891.jpg";
var IMG_BLUE = "/src/assets/images/sultan_ahmed_mosque_1797664430603.jpg";
var IMG_MAIDEN = "/src/assets/images/maidens_tower_bosphorus_1797664431440.jpg";
function makeTranslations(nameEn, nameTr, nameAr, descEn, descTr, descAr, sigEn, sigTr, sigAr, periodEn, periodTr, periodAr) {
  return {
    en: { name: nameEn, description: descEn, historicalSignificance: sigEn, periodLabel: periodEn },
    tr: { name: nameTr, description: descTr, historicalSignificance: sigTr, periodLabel: periodTr },
    ar: { name: nameAr, description: descAr, historicalSignificance: sigAr, periodLabel: periodAr }
  };
}
var SEED_LOCATIONS = [
  {
    id: "loc-hagia-sophia",
    slug: "hagia-sophia",
    accessionCode: "HAR-IST-001",
    officialName: "Hagia Sophia",
    altNames: ["Ayasofya", "Ayasofya-i Kebir Cami-i \u015Eerifi", "Church of Holy Wisdom"],
    historicalNames: ["Megale Ekklesia", "Sancta Sophia"],
    description: "Built under Emperor Justinian I between 532 and 537 CE by the architects Anthemius of Tralles and Isidore of Miletus, Hagia Sophia reshaped late antique engineering with a massive pendentive dome spanning nearly 31 meters. It served as the principal cathedral of the Byzantine Empire, became an imperial Ottoman mosque in 1453, opened as a museum in 1935, and returned to mosque status in 2020.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Sultan Ahmet, Ayasofya Meydan\u0131 No:1, Fatih, Istanbul",
    latitude: 41.0086,
    longitude: 28.9802,
    elevationM: 32,
    category: "mosque",
    periodSlug: "byzantine",
    periodLabel: "Byzantine \xB7 Ottoman",
    constructionDateText: "532\u2013537 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing monument; active mosque and upper-gallery visitor route",
    historicalSignificance: "Defines a millennium of pendentive dome architecture across both Byzantine and Ottoman traditions.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q12506",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Hagia_Sophia",
    thumbnailUrl: IMG_HAGIA,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-15T12:00:00Z",
    translations: makeTranslations(
      "Hagia Sophia",
      "Ayasofya",
      "\u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627",
      "Built under Emperor Justinian I between 532 and 537 CE by Anthemius of Tralles and Isidore of Miletus, Hagia Sophia pioneered the monumental pendentive dome.",
      "\u0130mparator I. Justinianus d\xF6neminde Trallesli Anthemius ve Miletli Isidorus taraf\u0131ndan 532\u2013537 y\u0131llar\u0131 aras\u0131nda in\u015Fa edilen Ayasofya, an\u0131tsal pandantifli kubbesiyle mimarl\u0131k tarihini d\xF6n\xFC\u015Ft\xFCrd\xFC.",
      "\u0634\u064F\u064A\u0650\u0651\u062F\u062A \u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0641\u064A \u0639\u0647\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u062C\u0633\u062A\u0646\u064A\u0627\u0646 \u0627\u0644\u0623\u0648\u0644 \u0628\u064A\u0646 \u0639\u0627\u0645\u064A 532 \u0648537 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0639\u0644\u0649 \u064A\u062F \u0623\u0646\u062B\u064A\u0645\u064A\u0648\u0633 \u0648\u0625\u064A\u0632\u064A\u062F\u0648\u0631\u060C \u0648\u062A\u064F\u0639\u062F \u0639\u0644\u0627\u0645\u0629 \u0641\u0627\u0631\u0642\u0629 \u0641\u064A \u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0642\u0628\u0627\u0628 \u0627\u0644\u0636\u062E\u0645\u0629.",
      "Defines a millennium of pendentive dome architecture across both Byzantine and Ottoman traditions.",
      "Hem Bizans hem Osmanl\u0131 mimari geleneklerinde bin y\u0131ll\u0131k kubbe in\u015Faat\u0131n\u0131 bi\xE7imlendirdi.",
      "\u0634\u0643\u0651\u0644\u062A \u0645\u0631\u062C\u0639\u0627\u064B \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B \u0644\u0644\u0642\u0628\u0627\u0628 \u0627\u0644\u0636\u062E\u0645\u0629 \u0639\u0628\u0631 \u0627\u0644\u0639\u0635\u0631\u064A\u0646 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A \u0648\u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Byzantine \xB7 Ottoman",
      "Bizans \xB7 Osmanl\u0131",
      "\u0628\u064A\u0632\u0646\u0637\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Ayasofya-i Kebir Cami-i \u015Eerifi",
      accessibility: "Ground floor prayer hall and separate upper gallery visitor access.",
      openingHours: "Check official Ministry of Culture and Tourism notices before visiting.",
      restorationStatus: "Ongoing phased conservation of dome ribs, masonry, and mosaics.",
      visitorInfo: "Modest dress expected for mosque entry; upper gallery uses ticketed access.",
      recentUpdates: "Visitor circulation separated from active worship area in 2024.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-hs-1",
        title: "Justinianic Basilica Dedicated",
        description: "Following the Nika riots of 532, the third basilica was consecrated on December 27, 537 CE.",
        startYear: 532,
        endYear: 537,
        datePrecision: "EXACT_DAY",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "ev-hs-2",
        title: "Dome Collapse and Reconstruction",
        description: "Earthquakes cracked the original flatter dome; Isidore the Younger rebuilt it roughly 6 meters higher by 562.",
        startYear: 558,
        endYear: 562,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "ev-hs-3",
        title: "Conversion to Imperial Ottoman Mosque",
        description: "Sultan Mehmed II ordered the cathedral converted into a mosque in 1453, initiating minaret and buttress additions.",
        startYear: 1453,
        endYear: 1453,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_istanbul"
      },
      {
        id: "ev-hs-4",
        title: "Fossati Restoration",
        description: "Swiss-Italian brothers Gaspare and Giuseppe Fossati stabilized the structure and documented interior mosaics (1847\u20131849).",
        startYear: 1847,
        endYear: 1849,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "ev-hs-5",
        title: "UNESCO World Heritage Inscription",
        description: "Inscribed as part of the Historic Areas of Istanbul.",
        startYear: 1985,
        endYear: 1985,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_istanbul"
      }
    ],
    claims: [
      {
        id: "cl-hs-1",
        text: "The central dome rises approximately 55.6 meters above the marble floor and rests on four triangular pendentives.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "cl-hs-2",
        text: "Hagia Sophia forms part of the UNESCO-listed Historic Areas of Istanbul (Criterion i, ii, iii, iv).",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "unesco_istanbul"
      }
    ],
    media: [
      {
        id: "med-hs-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Hagia Sophia courtyard at dusk",
        description: "Contemporary architectural plate showing the central dome, western buttresses, and Ottoman minarets.",
        url: IMG_HAGIA,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-hs-1",
        title: "Justinianic Basilica vs. Imperial Ottoman Complex",
        viewpointNote: "Western plaza elevation looking northeast toward the central dome.",
        historicalLabel: "Byzantine Cathedral Phase",
        historicalYear: "562\u20131453 CE",
        historicalDetail: "Single atrium entrance, exposed brick dome profile without minarets, imperial mosaic program across nave and apse.",
        currentLabel: "Ottoman & Present Complex",
        currentYear: "1453\u2013Present",
        currentDetail: "Four corner minarets, exterior Mimar Sinan buttressing, imperial tombs (t\xFCrbeler) framing the south courtyard, and calligraphic medallions.",
        imageUrl: IMG_HAGIA,
        confidence: "HIGH",
        approximate: false
      }
    ]
  },
  {
    id: "loc-sultan-ahmed",
    slug: "sultan-ahmed-mosque",
    accessionCode: "HAR-IST-002",
    officialName: "Sultan Ahmed Mosque",
    altNames: ["Blue Mosque", "Sultanahmet Camii"],
    historicalNames: ["Sultan Ahmed K\xFClliyesi"],
    description: "Commissioned by Sultan Ahmed I and designed by Sedefk\xE2r Mehmed A\u011Fa between 1609 and 1617, the Sultan Ahmed Mosque stands opposite Hagia Sophia. Its six slender minarets and cascading lead-clad semi-domes culminate in an interior lined with over 20,000 handmade \u0130znik ceramic tiles.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Binbirdirek, At Meydan\u0131 Cd No:10, Fatih, Istanbul",
    latitude: 41.0054,
    longitude: 28.9768,
    elevationM: 29,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "1609\u20131617 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque; major multi-year restoration completed in 2023",
    historicalSignificance: "Culmination of two centuries of classical Ottoman imperial mosque composition.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q39251",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Blue_Mosque,_Istanbul",
    thumbnailUrl: IMG_BLUE,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-14T10:00:00Z",
    translations: makeTranslations(
      "Sultan Ahmed Mosque",
      "Sultanahmet Camii",
      "\u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F",
      "Commissioned by Sultan Ahmed I and designed by Sedefk\xE2r Mehmed A\u011Fa (1609\u20131617), renowned for six minarets and more than 20,000 \u0130znik tiles.",
      "Sultan I. Ahmed taraf\u0131ndan yapt\u0131r\u0131lan ve Sedefk\xE2r Mehmed A\u011Fa taraf\u0131ndan 1609\u20131617 aras\u0131nda in\u015Fa edilen cami, alt\u0131 minaresi ve 20 bini a\u015Fk\u0131n \u0130znik \xE7inisiyle tan\u0131n\u0131r.",
      "\u0623\u064F\u0646\u0634\u0626 \u0628\u0623\u0645\u0631 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F \u0627\u0644\u0623\u0648\u0644 \u0648\u0635\u0645\u0645\u0647 \u0635\u062F\u0641\u0643\u0627\u0631 \u0645\u062D\u0645\u062F \u0622\u063A\u0627 \u0628\u064A\u0646 \u0639\u0627\u0645\u064A 1609 \u06481617\u060C \u0648\u064A\u0634\u062A\u0647\u0631 \u0628\u0645\u0622\u0630\u0646\u0647 \u0627\u0644\u0633\u062A \u0648\u0623\u0643\u062B\u0631 \u0645\u0646 \u0639\u0634\u0631\u064A\u0646 \u0623\u0644\u0641 \u0628\u0644\u0627\u0637\u0629 \u0625\u0632\u0646\u064A\u0642.",
      "Culmination of classical Ottoman mosque geometry.",
      "Klasik Osmanl\u0131 cami mimarisinin doruk \xF6rneklerinden biridir.",
      "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u0644\u0644\u0645\u0633\u0627\u062C\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "Sultanahmet Camii",
      accessibility: "Level courtyard approach; visitor entrance on the Hippodrome side.",
      openingHours: "Open daily outside prayer times; verify Friday schedule locally.",
      restorationStatus: "Major dome, courtyard, and tile conservation reopened in 2023.",
      visitorInfo: "Free admission; head coverings and quiet conduct requested inside.",
      recentUpdates: "Freshly conserved stained glass and marble courtyard paving.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-bm-1",
        title: "Foundation and Construction",
        description: "Built on the site of the former Byzantine Great Palace under architect Sedefk\xE2r Mehmed A\u011Fa.",
        startYear: 1609,
        endYear: 1617,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_blue_mosque"
      },
      {
        id: "ev-bm-2",
        title: "Comprehensive 21st-Century Restoration",
        description: "Six-year structural and decorative conservation completed in April 2023.",
        startYear: 2017,
        endYear: 2023,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_blue_mosque"
      }
    ],
    claims: [
      {
        id: "cl-bm-1",
        text: "The main dome spans 23.5 meters in diameter and rises to 43 meters at its apex.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_blue_mosque"
      }
    ],
    media: [
      {
        id: "med-bm-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Inner marble courtyard at dawn",
        description: "Shad\u0131rvan ablution pavilion framed by domed arcades and slender minarets.",
        url: IMG_BLUE,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-bm-1",
        title: "Byzantine Great Palace Footprints vs. Mosque Courtyard",
        viewpointNote: "Courtyard axis facing south toward the mihrab wall.",
        historicalLabel: "17th-Century Imperial Complex",
        historicalYear: "1617 CE",
        historicalDetail: "Included a madrasa, imperial pavilion, hospital, primary school, and vaulted market street.",
        currentLabel: "Conserved Mosque Precinct",
        currentYear: "2023\u2013Present",
        currentDetail: "Main prayer hall, six minarets, ablution courtyard, and landscaped Sultanahmet park.",
        imageUrl: IMG_BLUE,
        confidence: "HIGH",
        approximate: true
      }
    ]
  },
  {
    id: "loc-suleymaniye",
    slug: "suleymaniye-mosque",
    accessionCode: "HAR-IST-003",
    officialName: "S\xFCleymaniye Mosque",
    altNames: ["S\xFCleymaniye Camii", "Suleymaniye"],
    historicalNames: ["S\xFCleymaniye K\xFClliyesi"],
    description: "Designed by imperial architect Mimar Sinan for Sultan Suleiman the Magnificent (1550\u20131557), the S\xFCleymaniye crowns Istanbul\u2019s Third Hill as a complete civic complex featuring madrasas, a hospital, baths, soup kitchen, and the mausoleums of Suleiman and H\xFCrrem Sultan.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "S\xFCleymaniye, Prof. S\u0131dd\u0131k Sami Onar Cd. No:1, Fatih, Istanbul",
    latitude: 41.0161,
    longitude: 28.9639,
    elevationM: 58,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "1550\u20131557 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing monument; active mosque and historic hillside gardens",
    historicalSignificance: "Landmark achievement of Mimar Sinan\u2019s structural and acoustic mastery.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q180758",
    wikipediaUrl: "https://en.wikipedia.org/wiki/S%C3%BCleymaniye_Mosque",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "S\xFCleymaniye Mosque",
      "S\xFCleymaniye Camii",
      "\u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u064A\u0645\u0627\u0646\u064A\u0629",
      "Designed by Mimar Sinan for Sultan Suleiman the Magnificent between 1550 and 1557, crowning Istanbul\u2019s Third Hill.",
      "Mimar Sinan taraf\u0131ndan Kanuni Sultan S\xFCleyman i\xE7in 1550\u20131557 aras\u0131nda in\u015Fa edilen k\xFClliye, \u0130stanbul\u2019un \xFC\xE7\xFCnc\xFC tepesine h\xE2kimdir.",
      "\u0635\u0645\u0645\u0647 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0644\u0644\u0633\u0644\u0637\u0627\u0646 \u0633\u0644\u064A\u0645\u0627\u0646 \u0627\u0644\u0642\u0627\u0646\u0648\u0646\u064A \u0628\u064A\u0646 1550 \u06481557 \u0648\u064A\u062A\u0631\u0628\u0639 \u0639\u0644\u0649 \u0627\u0644\u062A\u0644\u0629 \u0627\u0644\u062B\u0627\u0644\u062B\u0629 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Landmark achievement of Mimar Sinan.",
      "Mimar Sinan\u2019\u0131n yap\u0131sal ve akustik ustal\u0131\u011F\u0131n\u0131n ba\u015Fyap\u0131t\u0131d\u0131r.",
      "\u0625\u0646\u062C\u0627\u0632 \u0645\u0639\u0645\u0627\u0631\u064A \u0648\u0635\u0648\u062A\u064A \u0628\u0627\u0631\u0632 \u0644\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "S\xFCleymaniye Camii ve K\xFClliyesi",
      accessibility: "Step-free access available from outer terrace gates.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Well-preserved following comprehensive 2007\u20132010 conservation.",
      visitorInfo: "Includes terrace views overlooking the Golden Horn and tombs in the garden.",
      recentUpdates: "Surrounding historic wooden houses and madrasa streets remain active.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-sul-1",
        title: "Imperial Complex Completed",
        description: "Mimar Sinan completed the mosque and its surrounding social foundations in seven years.",
        startYear: 1550,
        endYear: 1557,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_suleymaniye"
      }
    ],
    claims: [
      {
        id: "cl-sul-1",
        text: "Hollow earthenware resonators were embedded around the dome drum to balance indoor acoustics.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_suleymaniye"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-topkapi",
    slug: "topkapi-palace",
    accessionCode: "HAR-IST-004",
    officialName: "Topkap\u0131 Palace",
    altNames: ["Topkapi", "Topkap\u0131 Saray\u0131"],
    historicalNames: ["Saray-\u0131 Cedid-i Amire"],
    description: "For nearly four centuries after Mehmed II began construction in 1459, Topkap\u0131 Palace served as the primary residence and administrative heart of the Ottoman Empire. Four sequential courtyards transition from public state councils to the private Harem and Bosphorus pavilions.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Cankurtaran, Fatih, Istanbul",
    latitude: 41.0115,
    longitude: 28.9834,
    elevationM: 40,
    category: "palace",
    periodSlug: "ottoman",
    periodLabel: "Ottoman Imperial",
    constructionDateText: "1459\u20131465 CE (expanded through 18th c.)",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Museum complex administered by the National Palaces Directorate",
    historicalSignificance: "Seat of Ottoman court governance, diplomacy, and imperial collections.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q167605",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Topkap%C4%B1_Palace",
    thumbnailUrl: IMG_TOPKAPI,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-12T10:00:00Z",
    translations: makeTranslations(
      "Topkap\u0131 Palace",
      "Topkap\u0131 Saray\u0131",
      "\u0642\u0635\u0631 \u0637\u0648\u0628 \u0642\u0627\u0628\u064A",
      "Primary residence and administrative center of the Ottoman sultans for nearly 400 years, arranged around four landscaped courtyards.",
      "Neredeyse 400 y\u0131l boyunca Osmanl\u0131 padi\u015Fahlar\u0131n\u0131n ikametg\xE2h\u0131 ve y\xF6netim merkezi olan saray, d\xF6rt ard\u0131\u015F\u0131k avlu \xFCzerine kuruludur.",
      "\u0627\u0644\u0645\u0642\u0631 \u0627\u0644\u0631\u0626\u064A\u0633\u064A \u0648\u0645\u0631\u0643\u0632 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0644\u0644\u0633\u0644\u0627\u0637\u064A\u0646 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u064A\u0646 \u0644\u0642\u0631\u0627\u0628\u0629 \u0623\u0631\u0628\u0639\u0629 \u0642\u0631\u0648\u0646\u060C \u064A\u062A\u0623\u0644\u0641 \u0645\u0646 \u0623\u0631\u0628\u0639\u0629 \u0623\u0641\u0646\u064A\u0629 \u0645\u062A\u062A\u0627\u0644\u064A\u0629.",
      "Seat of Ottoman court governance and imperial collections.",
      "Osmanl\u0131 saray y\xF6netiminin ve imparatorluk koleksiyonlar\u0131n\u0131n kalbidir.",
      "\u0645\u0631\u0643\u0632 \u0627\u0644\u062D\u0643\u0645 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A \u0648\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629.",
      "Ottoman Imperial",
      "Osmanl\u0131 \u0130mparatorlu\u011Fu",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A"
    ),
    presentInfo: {
      presentName: "Topkap\u0131 Saray\u0131 M\xFCzesi",
      accessibility: "Courtyards are mostly cobbled; partial ramp access exists.",
      openingHours: "Closed Tuesdays historically; verify National Palaces schedule.",
      restorationStatus: "Continuous conservation across Harem, kitchens, and treasury wings.",
      visitorInfo: "Combined ticket options typically include Harem and Hagia Irene.",
      recentUpdates: "Rotating exhibitions of archival maps and manuscripts.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-top-1",
        title: "Founding Under Mehmed II",
        description: "Construction of the inner palace complex overlooking the Golden Horn and Sea of Marmara.",
        startYear: 1459,
        endYear: 1465,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_topkapi"
      },
      {
        id: "ev-top-2",
        title: "Converted to Public Museum",
        description: "By decree of the Republic of T\xFCrkiye, the palace opened as a public museum in 1924.",
        startYear: 1924,
        endYear: 1924,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_topkapi"
      }
    ],
    claims: [
      {
        id: "cl-top-1",
        text: "Imperial residence relocated primarily to Dolmabah\xE7e Palace in the mid-19th century.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_topkapi"
      }
    ],
    media: [
      {
        id: "med-top-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Arched marble courtyard and plane trees",
        description: "Ottoman colonnade framing a carved marble kiosk fountain.",
        url: IMG_TOPKAPI,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-top-1",
        title: "Courtly Complex vs. National Museum",
        viewpointNote: "Second Court colonnade looking east toward the Imperial Council wing.",
        historicalLabel: "Active Ottoman Court",
        historicalYear: "16th\u201318th c.",
        historicalDetail: "Thousands of palace pages, artisans, cooks, and guards operated daily across the courtyards.",
        currentLabel: "Open Museum Grounds",
        currentYear: "1924\u2013Present",
        currentDetail: "Preserved pavilions, archival display halls, and historic plane-tree gardens open to visitors.",
        imageUrl: IMG_TOPKAPI,
        confidence: "HIGH",
        approximate: true
      }
    ]
  },
  {
    id: "loc-basilica-cistern",
    slug: "basilica-cistern",
    accessionCode: "HAR-IST-005",
    officialName: "Basilica Cistern",
    altNames: ["Yerebatan Sarn\u0131c\u0131", "Sunken Palace"],
    historicalNames: ["Basilike Kinterna"],
    description: "Constructed in 532 CE under Emperor Justinian I to supply water to the Great Palace of Constantinople, the Basilica Cistern holds 336 reused classical marble columns arranged in twelve vaulted rows above a subterranean basin.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Alemdar, Yerebatan Cd. 1/3, Fatih, Istanbul",
    latitude: 41.0084,
    longitude: 28.9779,
    elevationM: 12,
    category: "cistern",
    periodSlug: "byzantine",
    periodLabel: "Byzantine",
    constructionDateText: "532 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Restored underground museum open daily",
    historicalSignificance: "Largest surviving covered cistern from Byzantine Constantinople, fed via the Valens Aqueduct system.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q180756",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Basilica_Cistern",
    thumbnailUrl: IMG_CISTERN,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-12T10:00:00Z",
    translations: makeTranslations(
      "Basilica Cistern",
      "Yerebatan Sarn\u0131c\u0131",
      "\u0635\u0647\u0631\u064A\u062C \u0627\u0644\u0628\u0627\u0632\u064A\u0644\u064A\u0643",
      "Built in 532 CE under Justinian I, supported by 336 classical marble columns reflected in shallow subterranean water.",
      "532 y\u0131l\u0131nda I. Justinianus taraf\u0131ndan yapt\u0131r\u0131lan sarn\u0131\xE7, 336 mermer s\xFCtun ve tu\u011Fla \xE7apraz tonozlar\u0131yla ayaktad\u0131r.",
      "\u0628\u064F\u0646\u064A \u0639\u0627\u0645 532 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0641\u064A \u0639\u0647\u062F \u062C\u0633\u062A\u0646\u064A\u0627\u0646 \u0627\u0644\u0623\u0648\u0644\u060C \u0648\u064A\u0633\u062A\u0646\u062F \u0625\u0644\u0649 336 \u0639\u0645\u0648\u062F\u0627\u064B \u0631\u062E\u0627\u0645\u064A\u0627\u064B \u062A\u0646\u0639\u0643\u0633 \u0641\u064A \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u062C\u0648\u0641\u064A\u0629.",
      "Largest surviving Byzantine covered cistern.",
      "Bizans Konstantinopolisi\u2019nden g\xFCn\xFCm\xFCze ula\u015Fan en b\xFCy\xFCk kapal\u0131 sarn\u0131\xE7t\u0131r.",
      "\u0623\u0643\u0628\u0631 \u0635\u0647\u0631\u064A\u062C \u0645\u063A\u0637\u0649 \u0628\u0627\u0642\u064D \u0645\u0646 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629.",
      "Byzantine",
      "Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A"
    ),
    presentInfo: {
      presentName: "Yerebatan Sarn\u0131c\u0131 M\xFCzesi",
      accessibility: "Modern low-profile steel walkways suspended over shallow water; elevator access added.",
      openingHours: "Open daily; extended evening hours often offered.",
      restorationStatus: "Major seismic strengthening and lighting overhaul completed in 2022.",
      visitorInfo: "Highlights include the two reused Medusa column bases in the northwest corner.",
      recentUpdates: "Low-glare warm lighting reveals brick groin vaulting without water glare.",
      officialUrl: "https://yerebatan.com/"
    },
    events: [
      {
        id: "ev-cis-1",
        title: "Imperial Water Reservoir Built",
        description: "Commissioned under Justinian I beneath the former Stoa Basilica.",
        startYear: 532,
        endYear: 532,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_cistern"
      },
      {
        id: "ev-cis-2",
        title: "Seismic & Walkway Restoration",
        description: "Corrosion-resistant walkways and steel tension cables completed in July 2022.",
        startYear: 2017,
        endYear: 2022,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_cistern"
      }
    ],
    claims: [
      {
        id: "cl-cis-1",
        text: "Approximately 138 meters long by 65 meters wide, historically holding up to 80,000 cubic meters of water.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_cistern"
      }
    ],
    media: [
      {
        id: "med-cis-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Subterranean marble colonnade",
        description: "Corinthian capitals and brick groin vaults mirrored in still basin water.",
        url: IMG_CISTERN,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: []
  },
  {
    id: "loc-chora",
    slug: "chora-church",
    accessionCode: "HAR-IST-006",
    officialName: "Chora Church",
    altNames: ["Kariye", "Kariye Camii", "Kariye Mosque"],
    historicalNames: ["Church of the Holy Saviour in Chora"],
    description: "Celebrated for its late Byzantine Palaiologan mosaics and frescoes commissioned by statesman Theodore Metochites (c. 1315\u20131321), Chora preserves one of the most complete surviving cycles of medieval narrative iconography in the Mediterranean.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Dervi\u015F Ali, Kariye Cami Sk. No:18, Fatih, Istanbul",
    latitude: 41.0312,
    longitude: 28.9392,
    elevationM: 55,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Late Byzantine",
    constructionDateText: "11th c. (mosaics 1315\u20131321 CE)",
    datePrecision: "APPROX_DECADE",
    currentCondition: "Restored monument reopened for worship and public visits in 2024",
    historicalSignificance: "Pinnacle of Palaiologan-era mosaic and fresco storytelling.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q501881",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Chora_Church",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Chora Church",
      "Kariye Camii (Khora)",
      "\u0643\u0646\u064A\u0633\u0629 \u062E\u0648\u0631\u0627 (\u062C\u0627\u0645\u0639 \u0643\u0627\u0631\u064A\u0647)",
      "Renowned for late Byzantine mosaics and frescoes commissioned by Theodore Metochites between 1315 and 1321.",
      "1315\u20131321 aras\u0131nda Theodoros Metokhites taraf\u0131ndan yapt\u0131r\u0131lan ge\xE7 Bizans mozaikleri ve freskleriyle d\xFCnyaca tan\u0131n\u0131r.",
      "\u062A\u0634\u062A\u0647\u0631 \u0628\u0641\u0633\u064A\u0641\u0633\u0627\u0626\u0647\u0627 \u0648\u062C\u062F\u0627\u0631\u064A\u0627\u062A\u0647\u0627 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0627\u0644\u0645\u062A\u0623\u062E\u0631\u0629 \u0627\u0644\u062A\u064A \u0631\u064F\u0633\u0645\u062A \u0628\u064A\u0646 \u0639\u0627\u0645\u064A 1315 \u06481321.",
      "Pinnacle of Palaiologan-era narrative mosaics.",
      "Palaiologos d\xF6nemi anlat\u0131sal mozaik sanat\u0131n\u0131n zirvesidir.",
      "\u0630\u0631\u0648\u0629 \u0641\u0646 \u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0627\u0644\u0633\u0631\u062F\u064A\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u0628\u0627\u0644\u064A\u0648\u0644\u0648\u063A\u064A.",
      "Late Byzantine",
      "Ge\xE7 Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Kariye Camii",
      accessibility: "Ground-level courtyard and narthex; modest interior steps.",
      openingHours: "Check current visiting hours separated from prayer times.",
      restorationStatus: "Extensive conservation completed prior to 2024 reopening.",
      visitorInfo: "Located near the Edirnekap\u0131 section of the Theodosian Walls.",
      recentUpdates: "Mosaics in the inner/outer narthex remain visible during visiting windows.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-cho-1",
        title: "Metochites Mosaic & Fresco Program",
        description: "Theodore Metochites funded the outer narthex, parecclesion frescoes, and golden narrative mosaics.",
        startYear: 1315,
        endYear: 1321,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_chora"
      }
    ],
    claims: [
      {
        id: "cl-cho-1",
        text: "The word Chora translates to \u201Cin the country,\u201D referencing its original position outside Constantine\u2019s early walls.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_chora"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-galata-tower",
    slug: "galata-tower",
    accessionCode: "HAR-IST-007",
    officialName: "Galata Tower",
    altNames: ["Galata Kulesi", "Christea Turris"],
    historicalNames: ["Tower of Christ"],
    description: "Erected in 1348 by the Genoese colony of Galata at the northern edge of the Golden Horn, this cylindrical limestone watchtower served as a fortification, prison, and Ottoman fire-spotting tower. Its conical cap anchors the skyline between Karak\xF6y and Beyo\u011Flu.",
    city: "Istanbul",
    region: "Beyo\u011Flu",
    country: "T\xFCrkiye",
    address: "Bereketzade, Galata Kulesi Sk., Beyo\u011Flu, Istanbul",
    latitude: 41.0256,
    longitude: 28.9744,
    elevationM: 61,
    category: "monument",
    periodSlug: "genoese",
    periodLabel: "Genoese \xB7 Ottoman",
    constructionDateText: "1348 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Museum tower with panoramic viewing terrace",
    historicalSignificance: "Defining landmark of medieval Genoese maritime presence on the Golden Horn.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q215826",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Galata_Tower",
    thumbnailUrl: IMG_GALATA,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-14T10:00:00Z",
    translations: makeTranslations(
      "Galata Tower",
      "Galata Kulesi",
      "\u0628\u0631\u062C \u063A\u0644\u0637\u0629",
      "Built in 1348 by the Genoese colony north of the Golden Horn, later serving as an Ottoman observation and fire-watch tower.",
      "1348 y\u0131l\u0131nda Cenevizliler taraf\u0131ndan Hali\xE7\u2019in kuzeyinde in\u015Fa edilen kule, Osmanl\u0131 d\xF6neminde yang\u0131n g\xF6zetleme kulesi olarak da kullan\u0131ld\u0131.",
      "\u0628\u0646\u0627\u0647 \u0627\u0644\u0645\u0633\u062A\u0648\u0637\u0646\u0648\u0646 \u0627\u0644\u062C\u0646\u0648\u064A\u0648\u0646 \u0639\u0627\u0645 1348 \u0634\u0645\u0627\u0644 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0630\u0647\u0628\u064A\u060C \u0648\u0627\u0633\u062A\u064F\u062E\u062F\u0645 \u0644\u0627\u062D\u0642\u0627\u064B \u0628\u0631\u062C\u0627\u064B \u0644\u0644\u0645\u0631\u0627\u0642\u0628\u0629 \u0648\u0625\u0637\u0641\u0627\u0621 \u0627\u0644\u062D\u0631\u0627\u0626\u0642 \u0641\u064A \u0627\u0644\u0639\u0647\u062F \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Signature landmark of medieval Genoese Istanbul.",
      "Orta\xE7a\u011F Ceneviz varl\u0131\u011F\u0131n\u0131n \u0130stanbul\u2019daki simge yap\u0131s\u0131d\u0131r.",
      "\u0623\u0628\u0631\u0632 \u0645\u0639\u0627\u0644\u0645 \u0627\u0644\u0648\u062C\u0648\u062F \u0627\u0644\u062C\u0646\u0648\u064A \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644 \u062E\u0644\u0627\u0644 \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0648\u0633\u0637\u0649.",
      "Genoese \xB7 Ottoman",
      "Ceneviz \xB7 Osmanl\u0131",
      "\u062C\u0646\u0648\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Galata Kulesi M\xFCzesi",
      accessibility: "Elevator serves upper gallery levels; final balcony stairs are narrow.",
      openingHours: "Open daily; sunset hours experience peak queues.",
      restorationStatus: "Roof finial and exterior masonry restored in 2020 and 2024.",
      visitorInfo: "Exhibits chronicle Byzantine, Genoese, and Ottoman Galata.",
      recentUpdates: "Timed-entry visitor pacing protects the exterior gallery.",
      officialUrl: "https://www.turkishmuseums.com/"
    },
    events: [
      {
        id: "ev-gal-1",
        title: "Genoese Watchtower Completed",
        description: "Built as the summit citadel of the walled Genoese colony of Galata.",
        startYear: 1348,
        endYear: 1348,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Genoese",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_galata"
      },
      {
        id: "ev-gal-2",
        title: "Ottoman Fire-Watch Service",
        description: "Rebuilt after fires in 1794 and 1831; manned to signal neighborhood fires across the Golden Horn.",
        startYear: 1717,
        endYear: 1960,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Ottoman \xB7 Modern",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_galata"
      }
    ],
    claims: [
      {
        id: "cl-gal-1",
        text: "The conical roof and masonry rise roughly 62\u201367 meters depending on base reference.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_galata"
      }
    ],
    media: [
      {
        id: "med-gal-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Cobblestone ascent toward Galata Tower",
        description: "Afternoon side light on the cylindrical Genoese ashlar masonry.",
        url: IMG_GALATA,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-gal-1",
        title: "1348 Genoese Citadel vs. Modern Museum Quarter",
        viewpointNote: "Southern cobblestone approach looking north up the slope.",
        historicalLabel: "Walled Genoese Bastion",
        historicalYear: "1348\u20131453 CE",
        historicalDetail: "Surrounded by defensive ramparts descending to the Golden Horn shipyard piers.",
        currentLabel: "Open Urban Square & Museum",
        currentYear: "2020\u2013Present",
        currentDetail: "Ramparts largely removed; pedestrianized plaza and exhibition floors inside the tower.",
        imageUrl: IMG_GALATA,
        confidence: "MEDIUM",
        approximate: true
      }
    ]
  },
  {
    id: "loc-grand-bazaar",
    slug: "grand-bazaar",
    accessionCode: "HAR-IST-008",
    officialName: "Grand Bazaar",
    altNames: ["Kapal\u0131\xE7ar\u015F\u0131", "Covered Market"],
    historicalNames: ["Cevahir Bedesteni", "\xC7ar\u015F\u0131-y\u0131 Kebir"],
    description: "Begun in 1455 shortly after the Ottoman conquest to generate revenue for Hagia Sophia, the Grand Bazaar evolved into one of the world\u2019s oldest and largest covered markets, spanning over 60 vaulted streets and thousands of shops.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Beyaz\u0131t, Fatih, Istanbul",
    latitude: 41.0106,
    longitude: 28.9681,
    elevationM: 46,
    category: "bazaar",
    periodSlug: "ottoman",
    periodLabel: "Early Ottoman",
    constructionDateText: "1455\u20131461 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active historic covered market",
    historicalSignificance: "Enduring Eurasian commercial hub across five and a half centuries.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q185697",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Grand_Bazaar,_Istanbul",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Grand Bazaar",
      "Kapal\u0131\xE7ar\u015F\u0131",
      "\u0627\u0644\u0628\u0627\u0632\u0627\u0631 \u0627\u0644\u0643\u0628\u064A\u0631",
      "Begun in 1455 under Mehmed II, one of the oldest and largest covered markets in the world with over 60 vaulted streets.",
      "1455\u2019te Fatih Sultan Mehmed d\xF6neminde temelleri at\u0131lan Kapal\u0131\xE7ar\u015F\u0131, 60\u2019tan fazla soka\u011F\u0131yla d\xFCnyan\u0131n en eski kapal\u0131 \xE7ar\u015F\u0131lar\u0131ndand\u0131r.",
      "\u0628\u062F\u0623 \u0628\u0646\u0627\u0624\u0647 \u0639\u0627\u0645 1455 \u0641\u064A \u0639\u0647\u062F \u0645\u062D\u0645\u062F \u0627\u0644\u0641\u0627\u062A\u062D \u0648\u064A\u064F\u0639\u062F \u0645\u0646 \u0623\u0642\u062F\u0645 \u0648\u0623\u0643\u0628\u0631 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u0645\u0633\u0642\u0648\u0641\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645.",
      "Enduring commercial hub linking Ottoman trade routes.",
      "Osmanl\u0131 ticaret yollar\u0131n\u0131n be\u015F y\xFCzy\u0131ll\u0131k kesintisiz merkezidir.",
      "\u0645\u0631\u0643\u0632 \u062A\u062C\u0627\u0631\u064A \u062D\u064A \u064A\u0631\u0628\u0637 \u0637\u0631\u0642 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0645\u0646\u0630 \u0642\u0631\u0648\u0646.",
      "Early Ottoman",
      "Erken Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "Kapal\u0131\xE7ar\u015F\u0131",
      accessibility: "Flat main avenues; some historic han courtyards have steps.",
      openingHours: "Traditionally closed Sundays.",
      restorationStatus: "Roof leadwork and vault conservation conducted in ongoing phases.",
      visitorInfo: "Look for the core Cevahir and Sandal Bedestens.",
      recentUpdates: "Active gold, textile, leather, and carpet guilds.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-gb-1",
        title: "First Bedesten Founded",
        description: "Mehmed II commissioned the inner vaulted cloth and jewel hall.",
        startYear: 1455,
        endYear: 1461,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_grand_bazaar"
      }
    ],
    claims: [
      {
        id: "cl-gb-1",
        text: "The bazaar encloses roughly 61 covered streets and over 3,000 shops.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_grand_bazaar"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-spice-bazaar",
    slug: "spice-bazaar",
    accessionCode: "HAR-IST-009",
    officialName: "Spice Bazaar",
    altNames: ["M\u0131s\u0131r \xC7ar\u015F\u0131s\u0131", "Egyptian Bazaar"],
    historicalNames: ["Valide \xC7ar\u015F\u0131s\u0131"],
    description: "Completed in 1664 as part of the Yeni Mosque endowment, the L-shaped Spice Bazaar sits beside the Emin\xF6n\xFC waterfront where goods arriving via Cairo and maritime routes entered the city.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "R\xFCstem Pa\u015Fa, Erzak Ambar\u0131 Sk. No:92, Fatih, Istanbul",
    latitude: 41.0165,
    longitude: 28.9705,
    elevationM: 5,
    category: "bazaar",
    periodSlug: "ottoman",
    periodLabel: "Ottoman",
    constructionDateText: "1660\u20131664 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active covered spice and specialty market",
    historicalSignificance: "Key maritime trade terminus of the Ottoman capital.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q623192",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Spice_Bazaar,_Istanbul",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Spice Bazaar",
      "M\u0131s\u0131r \xC7ar\u015F\u0131s\u0131",
      "\u0633\u0648\u0642 \u0627\u0644\u062A\u0648\u0627\u0628\u0644 (\u0627\u0644\u0633\u0648\u0642 \u0627\u0644\u0645\u0635\u0631\u064A)",
      "Completed in 1664 beside Emin\xF6n\xFC waterfront as part of the Yeni Mosque complex.",
      "1664\u2019te Yeni Cami k\xFClliyesinin vak\u0131f geliri i\xE7in Emin\xF6n\xFC k\u0131y\u0131s\u0131nda tamamland\u0131.",
      "\u0627\u0643\u062A\u0645\u0644 \u0639\u0627\u0645 1664 \u0628\u062C\u0627\u0646\u0628 \u0645\u064A\u0646\u0627\u0621 \u0623\u0645\u064A\u0646\u0648\u0646\u0648 \u0643\u062C\u0632\u0621 \u0645\u0646 \u0648\u0642\u0641 \u0627\u0644\u062C\u0627\u0645\u0639 \u0627\u0644\u062C\u062F\u064A\u062F.",
      "Key maritime trade terminus of the Ottoman capital.",
      "Osmanl\u0131 ba\u015Fkentinin ba\u015Fl\u0131ca deniz ticareti noktalar\u0131ndand\u0131r.",
      "\u0625\u062D\u062F\u0649 \u0623\u0628\u0631\u0632 \u0646\u0642\u0627\u0637 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u0628\u062D\u0631\u064A\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629.",
      "Ottoman",
      "Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "M\u0131s\u0131r \xC7ar\u015F\u0131s\u0131",
      accessibility: "Step-free street-level entrances on Emin\xF6n\xFC square.",
      openingHours: "Open daily.",
      restorationStatus: "Full structural and fresco restoration finished in 2018.",
      visitorInfo: "Adjacent to Yeni Mosque and Emin\xF6n\xFC ferry docks.",
      recentUpdates: "Active spice, tea, dried fruit, and confection vendors.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-sb-1",
        title: "Completion of the L-Shaped Hall",
        description: "Built by court architect Kaz\u0131m A\u011Fa and Mustafa A\u011Fa.",
        startYear: 1660,
        endYear: 1664,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_spice_bazaar"
      }
    ],
    claims: [
      {
        id: "cl-sb-1",
        text: "Named \u201CM\u0131s\u0131r \xC7ar\u015F\u0131s\u0131\u201D (Egyptian Bazaar) because it was endowed with taxes levied in Ottoman Egypt.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_spice_bazaar"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-dolmabahce",
    slug: "dolmabahce-palace",
    accessionCode: "HAR-IST-010",
    officialName: "Dolmabah\xE7e Palace",
    altNames: ["Dolmabah\xE7e Saray\u0131"],
    historicalNames: ["New Imperial Palace"],
    description: "Constructed between 1843 and 1856 along the European Bosphorus shoreline for Sultan Abd\xFClmecid I, Dolmabah\xE7e Palace fused Ottoman spatial organization with Neo-Baroque and Neoclassical European forms. It became the primary imperial residence until 1922 and was where Mustafa Kemal Atat\xFCrk passed away in 1938.",
    city: "Istanbul",
    region: "Be\u015Fikta\u015F",
    country: "T\xFCrkiye",
    address: "Vi\u015Fnezade, Dolmabah\xE7e Cd., Be\u015Fikta\u015F, Istanbul",
    latitude: 41.0391,
    longitude: 29.0005,
    elevationM: 4,
    category: "palace",
    periodSlug: "late-ottoman",
    periodLabel: "Late Ottoman",
    constructionDateText: "1843\u20131856 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "National Palace Museum",
    historicalSignificance: "Architectural symbol of 19th-century Ottoman modernization.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q215847",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Dolmabah%C3%A7e_Palace",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Dolmabah\xE7e Palace",
      "Dolmabah\xE7e Saray\u0131",
      "\u0642\u0635\u0631 \u062F\u0648\u0644\u0645\u0629 \u0628\u0647\u062C\u0629",
      "Built 1843\u20131856 along the Bosphorus shoreline, blending Ottoman plan symmetry with European Neoclassical facades.",
      "1843\u20131856 aras\u0131nda Bo\u011Faz k\u0131y\u0131s\u0131nda in\u015Fa edilen saray, Osmanl\u0131 plan\u0131n\u0131 Avrupa Neoklasik cepheleriyle birle\u015Ftirir.",
      "\u0634\u064F\u064A\u0650\u0651\u062F \u0628\u064A\u0646 1843 \u06481856 \u0639\u0644\u0649 \u0636\u0641\u0627\u0641 \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631 \u062C\u0627\u0645\u0639\u0627\u064B \u0628\u064A\u0646 \u0627\u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A \u0648\u0627\u0644\u0648\u0627\u062C\u0647\u0627\u062A \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u0627\u0644\u062D\u062F\u064A\u062B\u0629.",
      "Symbol of 19th-century Ottoman modernization.",
      "19. y\xFCzy\u0131l Osmanl\u0131 modernle\u015Fmesinin mimari simgesidir.",
      "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
      "Late Ottoman",
      "Ge\xE7 Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Dolmabah\xE7e Saray\u0131",
      accessibility: "Ground gardens accessible; interior stairways present.",
      openingHours: "Closed Mondays historically.",
      restorationStatus: "Clock tower, shoreline gates, and ceremonial hall actively maintained.",
      visitorInfo: "Includes the Selaml\u0131k, Harem, and Painting Museum wings.",
      recentUpdates: "Managed by National Palaces Directorate.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-dol-1",
        title: "Palace Completed",
        description: "Architects Garabet and Nigo\u011Fos Balyan delivered the waterfront residence.",
        startYear: 1843,
        endYear: 1856,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Late Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_dolmabahce"
      }
    ],
    claims: [
      {
        id: "cl-dol-1",
        text: "Contains 285 rooms, 46 halls, and a 600-meter Bosphorus quay facade.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_dolmabahce"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-maidens-tower",
    slug: "maidens-tower",
    accessionCode: "HAR-IST-011",
    officialName: "Maiden's Tower",
    altNames: ["K\u0131z Kulesi", "Leander's Tower"],
    historicalNames: ["Damalis", "Arcula"],
    description: "Anchored on a rocky islet off \xDCsk\xFCdar at the southern mouth of the Bosphorus, the site has held defensive chains, toll stations, and lighthouses since antiquity. The present stone-and-timber tower largely reflects 18th- and 19th-century Ottoman reconstructions.",
    city: "Istanbul",
    region: "\xDCsk\xFCdar",
    country: "T\xFCrkiye",
    address: "Salacak Mevkii, \xDCsk\xFCdar, Istanbul",
    latitude: 41.0211,
    longitude: 29.0041,
    elevationM: 2,
    category: "monument",
    periodSlug: "classical",
    periodLabel: "Classical \xB7 Byzantine \xB7 Ottoman",
    constructionDateText: "5th c. BCE origins; current tower 1725/1832 CE",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Restored monument-museum reachable by shuttle boat",
    historicalSignificance: "Iconic maritime beacon guarding the Bosphorus entrance.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q327411",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Maiden%27s_Tower",
    thumbnailUrl: IMG_MAIDEN,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-15T10:00:00Z",
    translations: makeTranslations(
      "Maiden's Tower",
      "K\u0131z Kulesi",
      "\u0628\u0631\u062C \u0627\u0644\u0641\u062A\u0627\u0629",
      "Maritime tower standing on an islet off \xDCsk\xFCdar, serving as toll post, fortress, and lighthouse across millennia.",
      "\xDCsk\xFCdar a\xE7\u0131klar\u0131ndaki kayal\u0131k adac\u0131kta yer alan kule, y\xFCzy\u0131llar boyunca g\xFCmr\xFCk, kale ve fener g\xF6revi g\xF6rd\xFC.",
      "\u0628\u0631\u062C \u0628\u062D\u0631\u064A \u064A\u0642\u0639 \u0639\u0644\u0649 \u062C\u0632\u064A\u0631\u0629 \u0635\u063A\u064A\u0631\u0629 \u0642\u0628\u0627\u0644\u0629 \u0623\u0633\u0643\u0648\u062F\u0627\u0631\u060C \u0627\u0633\u062A\u064F\u062E\u062F\u0645 \u0639\u0628\u0631 \u0627\u0644\u0639\u0635\u0648\u0631 \u062D\u0635\u0646\u0627\u064B \u0648\u0645\u0646\u0627\u0631\u0629 \u0648\u0646\u0642\u0637\u0629 \u062C\u0645\u0631\u0643\u064A\u0629.",
      "Iconic maritime beacon at the Bosphorus entrance.",
      "Bo\u011Faz giri\u015Findeki simge deniz feneridir.",
      "\u0645\u0646\u0627\u0631\u0629 \u0628\u062D\u0631\u064A\u0629 \u0628\u0627\u0631\u0632\u0629 \u062A\u062D\u0631\u0633 \u0645\u062F\u062E\u0644 \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631.",
      "Classical \xB7 Ottoman",
      "Antik \xB7 Osmanl\u0131",
      "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "K\u0131z Kulesi An\u0131t M\xFCzesi",
      accessibility: "Reached via boat shuttle from Karak\xF6y/Salacak; narrow historic interior stairs.",
      openingHours: "Daily ferry shuttles weather permitting.",
      restorationStatus: "Full seismic and cupola reconstruction completed in 2023.",
      visitorInfo: "Panoramic terrace views across the historic peninsula and Bosphorus.",
      recentUpdates: "Upper lantern dome restored in traditional lead and timber construction.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-mt-1",
        title: "Rebuilt by Damat \u0130brahim Pasha",
        description: "Stone masonry replaced the timber fire-damaged tower in 1725.",
        startYear: 1725,
        endYear: 1725,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_maidens"
      },
      {
        id: "ev-mt-2",
        title: "2023 Cupola & Seismic Restoration",
        description: "Reopened as a dedicated museum after steel-free masonry stabilization.",
        startYear: 2021,
        endYear: 2023,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_maidens"
      }
    ],
    claims: [
      {
        id: "cl-mt-1",
        text: "Athenian general Alcibiades reportedly built a customs post on the islet in 408 BCE.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_maidens"
      }
    ],
    media: [
      {
        id: "med-mt-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Maiden's Tower at dusk",
        description: "Evening view toward the historic peninsula silhouette.",
        url: IMG_MAIDEN,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: []
  },
  {
    id: "loc-little-hs",
    slug: "little-hagia-sophia",
    accessionCode: "HAR-IST-012",
    officialName: "Little Hagia Sophia",
    altNames: ["K\xFC\xE7\xFCk Ayasofya", "Church of Saints Sergius and Bacchus"],
    historicalNames: ["Saints Sergius and Bacchus"],
    description: "Built between 527 and 536 CE\u2014immediately prior to Hagia Sophia\u2014this octagonal domed church under a square envelope served as a structural laboratory for Justinianic Byzantine vaulting before becoming a mosque under Bayezid II.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "K\xFC\xE7\xFCk Ayasofya, Fatih, Istanbul",
    latitude: 41.0028,
    longitude: 28.972,
    elevationM: 18,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Early Byzantine",
    constructionDateText: "527\u2013536 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque in quiet garden setting",
    historicalSignificance: "Architectural precursor to the main dome system of Hagia Sophia.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501886",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Little_Hagia_Sophia",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Little Hagia Sophia",
      "K\xFC\xE7\xFCk Ayasofya Camii",
      "\u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0627\u0644\u0635\u063A\u0631\u0649",
      "Octagonal domed Byzantine church built 527\u2013536 CE, regarded as a structural precursor to Hagia Sophia.",
      "527\u2013536 y\u0131llar\u0131nda in\u015Fa edilen sekizgen kubbeli yap\u0131, b\xFCy\xFCk Ayasofya\u2019n\u0131n \xF6nc\xFCl\xFC kabul edilir.",
      "\u0643\u0646\u064A\u0633\u0629 \u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0645\u062B\u0645\u0646\u0629 \u0627\u0644\u0642\u0628\u0629 \u0634\u064F\u064A\u0650\u0651\u062F\u062A \u0628\u064A\u0646 527 \u0648536 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0648\u062A\u064F\u0639\u062F \u062A\u0645\u0647\u064A\u062F\u0627\u064B \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B \u0644\u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627.",
      "Precursor to Justinianic domed basilicas.",
      "Justinianus d\xF6nemi kubbe mimarisinin \xF6nc\xFC \xF6rne\u011Fidir.",
      "\u0646\u0645\u0648\u0630\u062C \u0645\u0628\u0643\u0631 \u0648\u0645\u0624\u062B\u0631 \u0644\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0627\u0644\u0645\u0642\u0628\u0628\u0629.",
      "Early Byzantine",
      "Erken Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "K\xFC\xE7\xFCk Ayasofya Camii",
      accessibility: "Courtyard and main floor accessible.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Well-preserved following structural repair of the Marmara shore wall.",
      visitorInfo: "Check the surviving Greek inscription band around the interior entablature.",
      recentUpdates: "Tea garden courtyard remains calm and open.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-lhs-1",
        title: "Dedicated to Saints Sergius and Bacchus",
        description: "Commissioned at the start of Justinian\u2019s reign along the southern Marmara shore.",
        startYear: 527,
        endYear: 536,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_little_hs"
      }
    ],
    claims: [
      {
        id: "cl-lhs-1",
        text: "A carved Greek inscription honors Emperor Justinian and Empress Theodora around the colonnade.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_little_hs"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-pammakaristos",
    slug: "pammakaristos-church",
    accessionCode: "HAR-IST-013",
    officialName: "Pammakaristos Church",
    altNames: ["Fethiye Camii", "Fethiye Museum"],
    historicalNames: ["Theotokos Pammakaristos"],
    description: "One of Constantinople\u2019s most richly ornamented Palaiologan churches, renowned for its early 14th-century funerary chapel (parecclesion) featuring gleaming gold-ground mosaics. It later served as the seat of the Ecumenical Patriarchate after 1456 before becoming Fethiye Mosque.",
    city: "Istanbul",
    region: "\xC7ar\u015Famba",
    country: "T\xFCrkiye",
    address: "Balat, Fethiye Cd., Fatih, Istanbul",
    latitude: 41.0294,
    longitude: 28.9462,
    elevationM: 52,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Middle \xB7 Late Byzantine",
    constructionDateText: "11th\u201312th c. (chapel c. 1310 CE)",
    datePrecision: "APPROX_DECADE",
    currentCondition: "Historic mosque and conserved mosaic parecclesion",
    historicalSignificance: "Contains the largest concentration of Byzantine mosaics in Istanbul after Hagia Sophia and Chora.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q1135147",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Pammakaristos_Church",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Pammakaristos Church",
      "Fethiye Camii (Pammakaristos)",
      "\u0643\u0646\u064A\u0633\u0629 \u0628\u0627\u0645\u0627\u0643\u0627\u0631\u064A\u0633\u062A\u0648\u0633 (\u062C\u0627\u0645\u0639 \u0641\u062A\u062D\u064A\u0629)",
      "Byzantine monastic church known for its 14th-century mosaic parecclesion.",
      "14. y\xFCzy\u0131l mozaikli mezar \u015Fapeliyle tan\u0131nan Bizans manast\u0131r kilisesidir.",
      "\u0643\u0646\u064A\u0633\u0629 \u062F\u064A\u0631\u064A\u0629 \u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0634\u0647\u064A\u0631\u0629 \u0628\u0645\u0635\u0644\u0627\u0647\u0627 \u0627\u0644\u062C\u0646\u0627\u0626\u0632\u064A \u0627\u0644\u0645\u0632\u062E\u0631\u0641 \u0628\u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621.",
      "Major collection of Palaiologan mosaics.",
      "\u0130stanbul\u2019daki en \xF6nemli Palaiologos mozaik koleksiyonlar\u0131ndan biridir.",
      "\u0645\u0646 \u0623\u0647\u0645 \u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0627\u0644\u0628\u0627\u0644\u064A\u0648\u0644\u0648\u063A\u064A\u0629 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Late Byzantine",
      "Ge\xE7 Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Fethiye Camii",
      accessibility: "Main garden entry with gentle slope.",
      openingHours: "Verify chapel visiting schedule.",
      restorationStatus: "Parecclesion mosaics stabilized and preserved.",
      visitorInfo: "Quiet neighborhood setting above Balat.",
      recentUpdates: "Ongoing periodic dust monitoring of interior tesserae.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-pam-1",
        title: "Parecclesion Built",
        description: "Added by Maria Glabaina in memory of her husband Michael Tarchaneiotes Glabas.",
        startYear: 1310,
        endYear: 1315,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Byzantine",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_pammakaristos"
      }
    ],
    claims: [
      {
        id: "cl-pam-1",
        text: "Served as the seat of the Greek Orthodox Patriarchate from 1456 until 1587.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_pammakaristos"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-walls",
    slug: "walls-of-constantinople",
    accessionCode: "HAR-IST-014",
    officialName: "Walls of Constantinople",
    altNames: ["Theodosian Walls", "\u0130stanbul Surlar\u0131"],
    historicalNames: ["Murus Theodosianus"],
    description: "Erected under Emperor Theodosius II in the early 5th century, the triple defensive line of inner wall, outer wall, and broad moat protected Constantinople for over a millennium against countless sieges until Ottoman artillery breached sections in 1453.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Yedikule to Ayvansaray land wall belt, Fatih, Istanbul",
    latitude: 41.0238,
    longitude: 28.9265,
    elevationM: 58,
    category: "city-wall",
    periodSlug: "byzantine",
    periodLabel: "Early Byzantine",
    constructionDateText: "408\u2013413 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Partially preserved and actively restored UNESCO wall belt",
    historicalSignificance: "One of the most formidable fortification systems of the ancient and medieval world.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q215794",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Walls_of_Constantinople",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Walls of Constantinople",
      "\u0130stanbul Kara Surlar\u0131",
      "\u0623\u0633\u0648\u0627\u0631 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 (\u0627\u0644\u0623\u0633\u0648\u0627\u0631 \u0627\u0644\u062B\u064A\u0648\u062F\u0648\u0633\u064A\u0629)",
      "Triple defensive line built under Theodosius II (408\u2013413 CE) protecting the landward side of Constantinople for a millennium.",
      "II. Theodosius d\xF6neminde 408\u2013413 aras\u0131nda in\u015Fa edilen \xFC\xE7l\xFC savunma hatt\u0131, kenti bin y\u0131l\u0131 a\u015Fk\u0131n s\xFCre korudu.",
      "\u062E\u0637 \u062F\u0641\u0627\u0639\u064A \u062B\u0644\u0627\u062B\u064A \u0634\u064F\u064A\u0650\u0651\u062F \u0641\u064A \u0639\u0647\u062F \u062B\u064A\u0648\u062F\u0648\u0633\u064A\u0648\u0633 \u0627\u0644\u062B\u0627\u0646\u064A \u0644\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u062C\u0627\u0646\u0628 \u0627\u0644\u0628\u0631\u064A \u0644\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0644\u0623\u0643\u062B\u0631 \u0645\u0646 \u0623\u0644\u0641 \u0639\u0627\u0645.",
      "Formidable late antique fortification system.",
      "Antik \xE7a\u011F\u0131n en g\xFC\xE7l\xFC sur sistemlerinden biridir.",
      "\u0645\u0646 \u0623\u0642\u0648\u0649 \u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u062A\u062D\u0635\u064A\u0646 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0627\u0644\u0642\u062F\u064A\u0645 \u0648\u0627\u0644\u0648\u0633\u064A\u0637.",
      "Early Byzantine",
      "Erken Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "\u0130stanbul Kara Surlar\u0131",
      accessibility: "Public parks run along long stretches of the moat.",
      openingHours: "Exterior walks open continuously.",
      restorationStatus: "Ongoing \u0130BB Heritage stabilization of towers and gates.",
      visitorInfo: "Notable sections at Yedikule, Topkap\u0131/St. Romanus, and Edirnekap\u0131.",
      recentUpdates: "Visitor walking routes upgraded near Belgrade Gate.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-wal-1",
        title: "Theodosian Land Walls Raised",
        description: "Praetorian prefect Anthemius oversaw construction of the 6.5 km inner land wall.",
        startYear: 408,
        endYear: 413,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_walls"
      },
      {
        id: "ev-wal-2",
        title: "Siege of 1453",
        description: "Large Ottoman bronze bombards breached the vulnerable Lycus valley section.",
        startYear: 1453,
        endYear: 1453,
        datePrecision: "EXACT_DAY",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_istanbul"
      }
    ],
    claims: [
      {
        id: "cl-wal-1",
        text: "Originally included 96 towers along the 6.5-kilometer land perimeter.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_walls"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-column-constantine",
    slug: "column-of-constantine",
    accessionCode: "HAR-IST-015",
    officialName: "Column of Constantine",
    altNames: ["\xC7emberlita\u015F"],
    historicalNames: ["Porphyry Column"],
    description: "Erected in 330 CE to commemorate the dedication of Constantinople as the new Roman capital, this porphyry column originally stood around 50 meters tall crowned by a statue of Emperor Constantine. Iron bands added after fires and storms give it its Turkish name \u201Chooped stone.\u201D",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Binbirdirek, Yeni\xE7eriler Cd., Fatih, Istanbul",
    latitude: 41.0086,
    longitude: 28.9712,
    elevationM: 42,
    category: "monument",
    periodSlug: "roman",
    periodLabel: "Late Roman",
    constructionDateText: "330 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing monumental shaft stabilized by iron hoops",
    historicalSignificance: "Oldest surviving monumental marker of Constantine\u2019s Forum.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501888",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Column_of_Constantine",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Column of Constantine",
      "\xC7emberlita\u015F S\xFCtunu",
      "\u0639\u0645\u0648\u062F \u0642\u0633\u0637\u0646\u0637\u064A\u0646",
      "Roman porphyry column dedicated in 330 CE to mark the founding of Constantinople.",
      "Konstantinopolis\u2019in kurulu\u015Funu anmak i\xE7in 330 y\u0131l\u0131nda dikilen porfir s\xFCtun.",
      "\u0639\u0645\u0648\u062F \u0631\u0648\u0645\u0627\u0646\u064A \u0645\u0646 \u062D\u062C\u0631 \u0627\u0644\u0633\u0645\u0627\u0642 \u0623\u064F\u0642\u064A\u0645 \u0639\u0627\u0645 330 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0627\u062D\u062A\u0641\u0627\u0644\u0627\u064B \u0628\u062A\u062F\u0634\u064A\u0646 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629.",
      "Oldest monumental marker of Constantine\u2019s Forum.",
      "Konstantinus Forumu\u2019ndan kalan en eski an\u0131tt\u0131r.",
      "\u0623\u0642\u062F\u0645 \u0645\u0639\u0644\u0645 \u0623\u062B\u0631\u064A \u0628\u0627\u0642\u064D \u0645\u0646 \u0645\u064A\u062F\u0627\u0646 \u0642\u0633\u0637\u0646\u0637\u064A\u0646.",
      "Late Roman",
      "Ge\xE7 Roma",
      "\u0631\u0648\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "\xC7emberlita\u015F",
      accessibility: "Directly visible from the pedestrian plaza on Divanyolu.",
      openingHours: "Open exterior monument.",
      restorationStatus: "Iron rings and stone drums reinforced in 2003\u20132010.",
      visitorInfo: "Steps from \xC7emberlita\u015F tram stop.",
      recentUpdates: "Night illumination maintained.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-col-1",
        title: "Dedicated with New Capital",
        description: "Unveiled on May 11, 330 CE as the focal point of the Forum of Constantine.",
        startYear: 330,
        endYear: 330,
        datePrecision: "EXACT_DAY",
        periodLabel: "Roman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_column"
      }
    ],
    claims: [
      {
        id: "cl-col-1",
        text: "Present surviving height is roughly 35 meters after the loss of the upper drum and statue.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_column"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-valens",
    slug: "aqueduct-of-valens",
    accessionCode: "HAR-IST-016",
    officialName: "Aqueduct of Valens",
    altNames: ["Bozdo\u011Fan Kemeri"],
    historicalNames: ["Aquaeductus Valentis"],
    description: "Completed in 368 CE under Emperor Valens, this two-tiered Roman stone aqueduct carried water across the valley between Istanbul\u2019s third and fourth hills for more than 1,500 years, repeatedly repaired by Byzantine emperors and Ottoman sultans.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Atat\xFCrk Bulvar\u0131, Sara\xE7hane, Fatih, Istanbul",
    latitude: 41.0158,
    longitude: 28.9558,
    elevationM: 48,
    category: "aqueduct",
    periodSlug: "roman",
    periodLabel: "Late Roman \xB7 Byzantine \xB7 Ottoman",
    constructionDateText: "368 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing 921-meter arcade spanning Atat\xFCrk Boulevard",
    historicalSignificance: "Crucial link in the world\u2019s longest ancient urban water supply network.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501887",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Aqueduct_of_Valens",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Aqueduct of Valens",
      "Bozdo\u011Fan Kemeri",
      "\u0642\u0646\u0627\u0629 \u0641\u0627\u0644\u0646\u0633 \u0627\u0644\u0645\u0627\u0626\u064A\u0629",
      "Two-tiered Roman aqueduct completed in 368 CE carrying water into Constantinople across the central valley.",
      "368 y\u0131l\u0131nda tamamlanan iki katl\u0131 Roma su kemeri, y\xFCzy\u0131llarca kentin su ihtiyac\u0131n\u0131 kar\u015F\u0131lad\u0131.",
      "\u0642\u0646\u0627\u0629 \u0645\u0627\u0626\u064A\u0629 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0645\u0646 \u0637\u0627\u0628\u0642\u064A\u0646 \u0627\u0643\u062A\u0645\u0644\u062A \u0639\u0627\u0645 368 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0644\u0646\u0642\u0644 \u0627\u0644\u0645\u064A\u0627\u0647 \u0625\u0644\u0649 \u0642\u0644\u0628 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629.",
      "Crucial link in ancient urban water engineering.",
      "Antik d\xF6nemin en uzun su iletim a\u011Flar\u0131ndan birinin par\xE7as\u0131d\u0131r.",
      "\u062D\u0644\u0642\u0629 \u062D\u064A\u0648\u064A\u0629 \u0641\u064A \u0623\u0637\u0648\u0644 \u0634\u0628\u0643\u0629 \u0625\u0645\u062F\u0627\u062F \u0645\u0627\u0626\u064A \u062D\u0636\u0631\u064A\u0629 \u0642\u062F\u064A\u0645\u0629.",
      "Late Roman",
      "Ge\xE7 Roma",
      "\u0631\u0648\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Bozdo\u011Fan Kemeri",
      accessibility: "Viewed along public sidewalks and Sara\xE7hane park.",
      openingHours: "Open exterior monument.",
      restorationStatus: "Conserved arches flank modern boulevard.",
      visitorInfo: "Visible directly alongside \u015Eehzade Mosque.",
      recentUpdates: "Structural monitoring maintained against traffic vibration.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-val-1",
        title: "Aqueduct Dedicated under Valens",
        description: "Linked long-distance Thracian aqueduct channels into the city center.",
        startYear: 368,
        endYear: 368,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Roman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_valens"
      }
    ],
    claims: [
      {
        id: "cl-val-1",
        text: "Approximately 921 meters of the original ~1 km arcade survive today.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_valens"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-silivri",
    slug: "silivri",
    accessionCode: "HAR-SIL-017",
    officialName: "Silivri Coastal Fortress",
    altNames: ["Silivri Kalesi", "Silivri Sahil"],
    historicalNames: ["Selymbria Citadel"],
    description: "Occupying a windswept limestone headland above the Sea of Marmara west of Istanbul, Silivri\u2019s surviving citadel walls recall its role as the fortified western gateway protecting approaches to Constantinople along the Via Egnatia.",
    city: "Silivri",
    region: "Marmara Coast",
    country: "T\xFCrkiye",
    address: "Piri Mehmet Pa\u015Fa, Kale Park\u0131, Silivri, Istanbul",
    latitude: 41.0736,
    longitude: 28.2478,
    elevationM: 28,
    category: "fortress",
    periodSlug: "byzantine",
    periodLabel: "Byzantine \xB7 Ottoman",
    constructionDateText: "5th\u201315th c. CE (multiple repairs)",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Coastal archaeological park with conserved rampart segments",
    historicalSignificance: "Key Thracian defensive outpost on the approach to Constantinople.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "MEDIUM",
    wikidataId: "Q990339",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Silivri",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Silivri Coastal Fortress",
      "Silivri Kalesi",
      "\u0642\u0644\u0639\u0629 \u0633\u064A\u0644\u064A\u0641\u0631\u064A \u0627\u0644\u0633\u0627\u062D\u0644\u064A\u0629",
      "Fortified headland overlooking the Sea of Marmara that guarded western approaches to Constantinople.",
      "Marmara Denizi\u2019ne h\xE2kim burun \xFCzerindeki kale, Konstantinopolis\u2019in bat\u0131 yakla\u015F\u0131m\u0131n\u0131 savundu.",
      "\u062D\u0635\u0646 \u0633\u0627\u062D\u0644\u064A \u0645\u0637\u0644 \u0639\u0644\u0649 \u0628\u062D\u0631 \u0645\u0631\u0645\u0631\u0629 \u0643\u0627\u0646 \u064A\u062D\u0645\u064A \u0627\u0644\u0645\u062F\u0627\u062E\u0644 \u0627\u0644\u063A\u0631\u0628\u064A\u0629 \u0646\u062D\u0648 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629.",
      "Western Thracian defensive outpost.",
      "Trakya\u2019dan ba\u015Fkente uzanan hatt\u0131n \xF6nemli savunma noktas\u0131d\u0131r.",
      "\u0646\u0642\u0637\u0629 \u062F\u0641\u0627\u0639\u064A\u0629 \u0631\u0626\u064A\u0633\u064A\u0629 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u062A\u0631\u0627\u0642\u064A\u0627 \u0627\u0644\u063A\u0631\u0628\u064A.",
      "Byzantine \xB7 Ottoman",
      "Bizans \xB7 Osmanl\u0131",
      "\u0628\u064A\u0632\u0646\u0637\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Silivri Kale Park\u0131",
      accessibility: "Public waterfront promenade and cliffside park.",
      openingHours: "Open public area.",
      restorationStatus: "Selected wall bastions preserved within landscaped park.",
      visitorInfo: "Pairs well with the nearby historic harbor and Ottoman bridge.",
      recentUpdates: "Coastal viewing terraces upgraded.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-sil-1",
        title: "Anastasian-Era Fortifications",
        description: "Regional Thracian defenses strengthened along the Marmara shoreline.",
        startYear: 500,
        endYear: 550,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Byzantine",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_silivri"
      }
    ],
    claims: [
      {
        id: "cl-sil-1",
        text: "Silivri remained one of the last Byzantine coastal towns outside Constantinople before 1453.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_silivri"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-selymbria",
    slug: "selymbria",
    accessionCode: "HAR-SIL-018",
    officialName: "Ancient Selymbria",
    altNames: ["Selymbria", "Eudoxiopolis"],
    historicalNames: ["\u03A3\u03B7\u03BB\u03C5\u03BC\u03B2\u03C1\u03AF\u03B1"],
    description: "Founded by Megarian Greek colonists in the 7th century BCE\u2014predating even Byzantion\u2014ancient Selymbria occupied the natural bay of modern Silivri and prospered as a Thracian port along the Marmara littoral.",
    city: "Silivri",
    region: "Marmara Coast",
    country: "T\xFCrkiye",
    address: "Old Harbor Quarter, Silivri, Istanbul",
    latitude: 41.0715,
    longitude: 28.2415,
    elevationM: 12,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Archaic Greek \xB7 Roman \xB7 Byzantine",
    constructionDateText: "c. 7th c. BCE",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Historic harbor quarter and scattered masonry remains",
    historicalSignificance: "One of the oldest continuously inhabited port settlements west of Istanbul.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "MEDIUM",
    wikidataId: "Q990339",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Silivri",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Ancient Selymbria",
      "Antik Selymbria",
      "\u0633\u064A\u0644\u0645\u0628\u0631\u064A\u0627 \u0627\u0644\u0642\u062F\u064A\u0645\u0629",
      "Megarian Greek port colony founded around the 7th century BCE on the natural harbor of present-day Silivri.",
      "M\xD6 7. y\xFCzy\u0131lda Megaral\u0131 koloniciler taraf\u0131ndan bug\xFCnk\xFC Silivri koyunda kurulan antik liman kentidir.",
      "\u0645\u0633\u062A\u0639\u0645\u0631\u0629 \u0648\u0645\u064A\u0646\u0627\u0621 \u0625\u063A\u0631\u064A\u0642\u064A \u062A\u0623\u0633\u0633 \u0642\u0631\u0627\u0628\u0629 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0633\u0627\u0628\u0639 \u0642\u0628\u0644 \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u0641\u064A \u0645\u0648\u0642\u0639 \u0633\u064A\u0644\u064A\u0641\u0631\u064A \u0627\u0644\u062D\u0627\u0644\u064A.",
      "Older than neighboring Byzantion according to classical tradition.",
      "Antik kaynaklara g\xF6re kom\u015Fu Byzantion\u2019dan daha eskidir.",
      "\u064A\u064F\u0639\u062F \u0623\u0642\u062F\u0645 \u0645\u0646 \u0628\u064A\u0632\u0646\u0637\u0629 \u0627\u0644\u0645\u062C\u0627\u0648\u0631\u0629 \u0648\u0641\u0642 \u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629.",
      "Classical Antiquity",
      "Antik \xC7a\u011F",
      "\u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629"
    ),
    presentInfo: {
      presentName: "Silivri Tarihi Liman",
      accessibility: "Flat harborfront streets.",
      openingHours: "Open public quarter.",
      restorationStatus: "Archaeological remnants interspersed with modern harbor.",
      visitorInfo: "Interpretive signs note the Megarian and Byzantine phases.",
      recentUpdates: "Quiet coastal heritage district.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-sel-1",
        title: "Megarian Colony Founded",
        description: "Greek settlers established a fortified trading port along the Thracian shore.",
        startYear: -660,
        endYear: -650,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Classical",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_silivri"
      }
    ],
    claims: [
      {
        id: "cl-sel-1",
        text: "Briefly renamed Eudoxiopolis in the 5th century CE in honor of Empress Aelia Eudoxia.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_silivri"
      }
    ],
    media: [],
    comparisons: []
  },
  // 12 NEW LOCATIONS ADDED PER USER REQUEST
  {
    id: "loc-rumeli-fortress",
    slug: "rumeli-fortress",
    accessionCode: "HAR-IST-019",
    officialName: "Rumeli Fortress",
    altNames: ["Rumelihisar\u0131", "Bo\u011Fazkesen Fortress"],
    historicalNames: ["Bo\u011Fazkesen Hisar\u0131"],
    description: "Constructed in just four months in 1452 by Sultan Mehmed II at the narrowest point of the Bosphorus (660 meters across), Rumeli Fortress controlled maritime traffic heading south from the Black Sea prior to the siege of Constantinople.",
    city: "Istanbul",
    region: "Sar\u0131yer",
    country: "T\xFCrkiye",
    address: "Rumeli Hisar\u0131, Yahya Kemal Cd., Sar\u0131yer, Istanbul",
    latitude: 41.0848,
    longitude: 29.0566,
    elevationM: 25,
    category: "fortress",
    periodSlug: "ottoman",
    periodLabel: "Early Ottoman",
    constructionDateText: "April\u2013August 1452 CE",
    datePrecision: "EXACT_MONTH",
    currentCondition: "Open-air museum fortress overlooking the Bosphorus",
    historicalSignificance: "Decisive strategic stronghold built in record time ahead of 1453.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q501894",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Rumelihisar%C4%B1",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Rumeli Fortress",
      "Rumeli Hisar\u0131",
      "\u0642\u0644\u0639\u0629 \u0631\u0648\u0645\u0644\u064A \u062D\u0635\u0627\u0631",
      "Built in four months in 1452 by Mehmed II at the narrowest strait of the Bosphorus to command maritime approaches.",
      "II. Mehmed taraf\u0131ndan 1452\u2019de yaln\u0131zca d\xF6rt ayda Bo\u011Faz\u2019\u0131n en dar noktas\u0131nda in\u015Fa edilen stratejik kaledir.",
      "\u0628\u0646\u0627\u0647\u0627 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0645\u062D\u0645\u062F \u0627\u0644\u0641\u0627\u062A\u062D \u0641\u064A \u0623\u0631\u0628\u0639\u0629 \u0623\u0634\u0647\u0631 \u0639\u0627\u0645 1452 \u0639\u0646\u062F \u0623\u0636\u064A\u0642 \u0646\u0642\u0637\u0629 \u0641\u064A \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631.",
      "Decisive Ottoman military architecture on the Bosphorus.",
      "Bo\u011Faz kontrol\xFCn\xFC sa\u011Flayan en kritik Osmanl\u0131 tahkimat\u0131d\u0131r.",
      "\u062A\u062D\u0635\u064A\u0646 \u0639\u062B\u0645\u0627\u0646\u064A \u062D\u0627\u0633\u0645 \u0644\u0644\u0633\u064A\u0637\u0631\u0629 \u0639\u0644\u0649 \u0645\u0636\u064A\u0642 \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631.",
      "Early Ottoman",
      "Erken Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "Rumeli Hisar\u0131 M\xFCzesi",
      accessibility: "Steep terraced stone steps inside the fortress.",
      openingHours: "Closed Mondays historically.",
      restorationStatus: "Three great towers and curtain walls under phased conservation.",
      visitorInfo: "Directly faces Anadolu Fortress across the water.",
      recentUpdates: "Includes historic cannonball displays and waterfront terraces.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-rum-1",
        title: "Four-Month Rapid Construction",
        description: "Three pashas supervised competing construction gangs to complete the massive cylindrical towers before winter.",
        startYear: 1452,
        endYear: 1452,
        datePrecision: "EXACT_MONTH",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_rumeli"
      }
    ],
    claims: [
      {
        id: "cl-rum-1",
        text: "Pairs directly with Anadolu Fortress on the Asian shore to block naval relief from the Black Sea.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_rumeli"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-anadolu-fortress",
    slug: "anadolu-fortress",
    accessionCode: "HAR-IST-020",
    officialName: "Anadolu Fortress",
    altNames: ["Anadoluhisar\u0131", "G\xFCzelce Hisar"],
    historicalNames: ["G\xFCzelcehisar"],
    description: "Built in 1393\u20131394 by Sultan Bayezid I on the Asian shore where G\xF6ksu stream meets the Bosphorus, Anadolu Fortress is the oldest surviving Ottoman structure built in Istanbul.",
    city: "Istanbul",
    region: "Beykoz",
    country: "T\xFCrkiye",
    address: "Anadolu Hisar\u0131, Beykoz, Istanbul",
    latitude: 41.0823,
    longitude: 29.0666,
    elevationM: 8,
    category: "fortress",
    periodSlug: "ottoman",
    periodLabel: "Early Ottoman",
    constructionDateText: "1393\u20131394 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Restored museum castle reopened in 2023",
    historicalSignificance: "Oldest surviving Ottoman monument within Istanbul\u2019s borders.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q483157",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Anadoluhisar%C4%B1",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Anadolu Fortress",
      "Anadolu Hisar\u0131",
      "\u0642\u0644\u0639\u0629 \u0623\u0646\u0627\u0636\u0648\u0644\u0648 \u062D\u0635\u0627\u0631",
      "Built in 1393\u20131394 by Bayezid I on the Asian shore, the oldest surviving Ottoman structure in Istanbul.",
      "1393\u20131394\u2019te I. Bayezid taraf\u0131ndan in\u015Fa edilen kale, \u0130stanbul\u2019daki en eski Osmanl\u0131 yap\u0131s\u0131d\u0131r.",
      "\u0634\u064F\u064A\u0650\u0651\u062F\u062A \u0639\u0627\u0645 1393\u20131394 \u0639\u0644\u0649 \u0627\u0644\u0636\u0641\u0629 \u0627\u0644\u0622\u0633\u064A\u0648\u064A\u0629 \u0648\u062A\u064F\u0639\u062F \u0623\u0642\u062F\u0645 \u0628\u0646\u0627\u0621 \u0639\u062B\u0645\u0627\u0646\u064A \u0628\u0627\u0642\u064D \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Oldest surviving Ottoman monument in Istanbul.",
      "\u0130stanbul s\u0131n\u0131rlar\u0131 i\xE7indeki en eski Osmanl\u0131 an\u0131t\u0131d\u0131r.",
      "\u0623\u0642\u062F\u0645 \u0645\u0639\u0644\u0645 \u0639\u062B\u0645\u0627\u0646\u064A \u0628\u0627\u0642\u064D \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Early Ottoman",
      "Erken Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "Anadolu Hisar\u0131 M\xFCzesi",
      accessibility: "Ground courtyard accessible; tower stairs narrow.",
      openingHours: "Open daily as an \u0130BB Heritage museum.",
      restorationStatus: "Full restoration and museum conversion completed in 2023.",
      visitorInfo: "Set along the picturesque G\xF6ksu creek waterfront.",
      recentUpdates: "Now open for interior courtyard exhibitions.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-ana-1",
        title: "Watchtower Erected by Bayezid I",
        description: "Originally built as a 25-meter square watchtower with outer curtain wall.",
        startYear: 1393,
        endYear: 1394,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_anadolu"
      }
    ],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-hippodrome",
    slug: "hippodrome-of-constantinople",
    accessionCode: "HAR-IST-021",
    officialName: "Hippodrome of Constantinople",
    altNames: ["Sultanahmet Meydan\u0131", "At Meydan\u0131"],
    historicalNames: ["Hippodromos"],
    description: "Begun by Emperor Septimius Severus in 203 CE and monumentally enlarged by Constantine the Great, the Hippodrome was the civic, sporting, and political heart of Byzantine Constantinople for nearly 1,000 years, now preserved as Sultanahmet Square.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Binbirdirek, Sultan Ahmet Park\u0131, Fatih, Istanbul",
    latitude: 41.0063,
    longitude: 28.9756,
    elevationM: 28,
    category: "monument",
    periodSlug: "roman",
    periodLabel: "Roman \xB7 Byzantine",
    constructionDateText: "203\u2013330 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Public historic square preserving central spina monuments",
    historicalSignificance: "Civic arena that shaped Byzantine political history for centuries.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q215760",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Hippodrome_of_Constantinople",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Hippodrome of Constantinople",
      "At Meydan\u0131 (Hipodrom)",
      "\u0645\u064A\u062F\u0627\u0646 \u0633\u0628\u0627\u0642 \u0627\u0644\u062E\u064A\u0644 (\u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F)",
      "Civic and chariot-racing arena of Byzantine Constantinople, surviving today as Sultanahmet Square.",
      "Bizans Konstantinopolisi\u2019nin araba yar\u0131\u015Flar\u0131 ve kamusal ya\u015Fam merkezi; bug\xFCn Sultanahmet Meydan\u0131 olarak ya\u015Far.",
      "\u062D\u0644\u0628\u0629 \u0633\u0628\u0627\u0642 \u0627\u0644\u0639\u0631\u0628\u0627\u062A \u0648\u0627\u0644\u0645\u0631\u0643\u0632 \u0627\u0644\u0645\u062F\u0646\u064A \u0644\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629\u060C \u064A\u064F\u0639\u0631\u0641 \u0627\u0644\u064A\u0648\u0645 \u0628\u0645\u064A\u062F\u0627\u0646 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F.",
      "Civic heart of Constantinople for nearly a millennium.",
      "Yakla\u015F\u0131k bin y\u0131l boyunca kentin toplumsal kalbiydi.",
      "\u0627\u0644\u0642\u0644\u0628 \u0627\u0644\u0645\u062F\u0646\u064A \u0648\u0627\u0644\u0633\u064A\u0627\u0633\u064A \u0644\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0642\u0631\u0627\u0628\u0629 \u0623\u0644\u0641 \u0639\u0627\u0645.",
      "Roman \xB7 Byzantine",
      "Roma \xB7 Bizans",
      "\u0631\u0648\u0645\u0627\u0646\u064A \xB7 \u0628\u064A\u0632\u0646\u0637\u064A"
    ),
    presentInfo: {
      presentName: "Sultanahmet Meydan\u0131",
      accessibility: "Flat pedestrian plaza open year-round.",
      openingHours: "Always open.",
      restorationStatus: "Spina obelisks and Serpent Column actively protected.",
      visitorInfo: "Walk between Hagia Sophia, Blue Mosque, and the German Fountain.",
      recentUpdates: "Pedestrian-only civic space.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-hip-1",
        title: "Nika Riots of 532",
        description: "Factions erupted inside the Hippodrome, destroying much of the city center before Justinian rebuilt Hagia Sophia.",
        startYear: 532,
        endYear: 532,
        datePrecision: "EXACT_DAY",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hippodrome"
      }
    ],
    claims: [
      {
        id: "cl-hip-1",
        text: "The surviving track footprint measures roughly 450 meters long by 130 meters wide.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_hippodrome"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-obelisk-theodosius",
    slug: "obelisk-of-theodosius",
    accessionCode: "HAR-IST-022",
    officialName: "Obelisk of Theodosius",
    altNames: ["Dikilita\u015F", "Egyptian Obelisk"],
    historicalNames: ["Obelisk of Thutmose III"],
    description: "Carved from red Aswan granite around 1490 BCE for Pharaoh Thutmose III at Karnak, this monument was transported to Constantinople and re-erected on the Hippodrome spine by Emperor Theodosius I in 390 CE on a sculpted marble pedestal.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Sultan Ahmet, At Meydan\u0131, Fatih, Istanbul",
    latitude: 41.0059,
    longitude: 28.9754,
    elevationM: 28,
    category: "monument",
    periodSlug: "classical",
    periodLabel: "Ancient Egyptian \xB7 Late Roman",
    constructionDateText: "c. 1490 BCE (re-erected 390 CE)",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing red granite monolith on bronze corner blocks",
    historicalSignificance: "Oldest standing carved monument in Istanbul (over 3,500 years old).",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q501889",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Obelisk_of_Theodosius",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Obelisk of Theodosius",
      "Dikilita\u015F (Theodosius S\xFCtunu)",
      "\u0645\u0633\u0644\u0629 \u062B\u064A\u0648\u062F\u0648\u0633\u064A\u0648\u0633",
      "Red Aswan granite obelisk originally carved for Pharaoh Thutmose III (c. 1490 BCE) and raised in Istanbul in 390 CE.",
      "M\xD6 1490 civar\u0131nda III. Thutmose i\xE7in yontulan ve MS 390\u2019da Hipodrom\u2019a dikilen Asvan graniti obelisk.",
      "\u0645\u0633\u0644\u0629 \u0645\u0646 \u062C\u0631\u0627\u0646\u064A\u062A \u0623\u0633\u0648\u0627\u0646 \u0627\u0644\u0623\u062D\u0645\u0631 \u0646\u064F\u062D\u062A\u062A \u0642\u0631\u0627\u0628\u0629 \u0639\u0627\u0645 1490 \u0642.\u0645 \u0644\u0644\u0641\u0631\u0639\u0648\u0646 \u062A\u062D\u062A\u0645\u0633 \u0627\u0644\u062B\u0627\u0644\u062B \u0648\u0623\u064F\u0639\u064A\u062F \u0646\u0635\u0628\u0647\u0627 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644 \u0639\u0627\u0645 390 \u0645.",
      "Oldest standing monument in Istanbul.",
      "\u0130stanbul\u2019daki ayakta duran en eski an\u0131tt\u0131r.",
      "\u0623\u0642\u062F\u0645 \u0646\u0635\u0628 \u0642\u0627\u0626\u0645 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Ancient Egypt \xB7 Roman",
      "Antik M\u0131s\u0131r \xB7 Roma",
      "\u0645\u0635\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \xB7 \u0631\u0648\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Dikilita\u015F",
      accessibility: "Visible from all sides inside Sultanahmet Square.",
      openingHours: "Always open.",
      restorationStatus: "Intact hieroglyphs and imperial relief base protected by low fencing.",
      visitorInfo: "Base reliefs depict Emperor Theodosius watching chariot races.",
      recentUpdates: "Pedestal drainage and surface checks completed regularly.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-obe-1",
        title: "Erected in Constantinople",
        description: "Re-raised on four bronze blocks above a carved marble base in 390 CE.",
        startYear: 390,
        endYear: 390,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Roman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_obelisk"
      }
    ],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-yedikule",
    slug: "yedikule-fortress",
    accessionCode: "HAR-IST-023",
    officialName: "Yedikule Fortress",
    altNames: ["Yedikule Hisar\u0131", "Fortress of the Seven Towers"],
    historicalNames: ["Golden Gate Citadel"],
    description: "Completed in 1458 by Mehmed II, Yedikule joined three massive new Ottoman artillery towers to the marble triumphal Golden Gate of the Theodosian Walls, creating a walled treasury, armory, and state prison.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Yedikule, Yedikule Meydan\u0131 Sk., Fatih, Istanbul",
    latitude: 40.9933,
    longitude: 28.9209,
    elevationM: 14,
    category: "fortress",
    periodSlug: "ottoman",
    periodLabel: "Byzantine \xB7 Ottoman",
    constructionDateText: "c. 413 CE (Golden Gate); 1458 CE (Fortress)",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Under phased restoration with guided courtyard access",
    historicalSignificance: "Merges the Byzantine triumphal Golden Gate with early Ottoman citadel design.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q915730",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Yedikule_Fortress",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Yedikule Fortress",
      "Yedikule Hisar\u0131",
      "\u062D\u0635\u0646 \u064A\u062F\u064A \u0643\u0648\u0644\u064A (\u0627\u0644\u0623\u0628\u0631\u0627\u062C \u0627\u0644\u0633\u0628\u0639\u0629)",
      "Created in 1458 by uniting the Byzantine Golden Gate with three monumental Ottoman towers.",
      "1458\u2019te Bizans Alt\u0131n Kap\u0131s\u0131\u2019n\u0131n \xFC\xE7 b\xFCy\xFCk Osmanl\u0131 kulesiyle birle\u015Ftirilmesiyle olu\u015Fturuldu.",
      "\u0623\u064F\u0646\u0634\u0626 \u0639\u0627\u0645 1458 \u0628\u062F\u0645\u062C \u0627\u0644\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u0630\u0647\u0628\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0645\u0639 \u062B\u0644\u0627\u062B\u0629 \u0623\u0628\u0631\u0627\u062C \u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0636\u062E\u0645\u0629.",
      "Unique fusion of Byzantine ceremonial gate and Ottoman keep.",
      "Bizans t\xF6ren kap\u0131s\u0131 ile Osmanl\u0131 kalesinin e\u015Fsiz birle\u015Fimidir.",
      "\u0645\u0632\u064A\u062C \u0641\u0631\u064A\u062F \u0628\u064A\u0646 \u0627\u0644\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u0627\u062D\u062A\u0641\u0627\u0644\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0648\u0627\u0644\u0642\u0644\u0639\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629.",
      "Byzantine \xB7 Ottoman",
      "Bizans \xB7 Osmanl\u0131",
      "\u0628\u064A\u0632\u0646\u0637\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Yedikule Hisar\u0131",
      accessibility: "Exterior courtyard accessible; tower climbs restricted during restoration.",
      openingHours: "Check Fatih Municipality guided tour hours.",
      restorationStatus: "Ongoing masonry stabilization.",
      visitorInfo: "Marks the southern terminus of the land walls near the Marmara coast.",
      recentUpdates: "Evening cultural tours periodically scheduled.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-yed-1",
        title: "Seven Towers Citadel Completed",
        description: "Formed a pentagonal star-shaped fortress at the corner of the land walls.",
        startYear: 1458,
        endYear: 1458,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_yedikule"
      }
    ],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-beylerbeyi",
    slug: "beylerbeyi-palace",
    accessionCode: "HAR-IST-024",
    officialName: "Beylerbeyi Palace",
    altNames: ["Beylerbeyi Saray\u0131"],
    historicalNames: ["\u0130stavroz Gardens"],
    description: "Built between 1861 and 1865 under Sultan Abd\xFClaziz on the Asian bank of the Bosphorus, Beylerbeyi Palace served as an imperial summer residence and prestigious guest palace for visiting European monarchs.",
    city: "Istanbul",
    region: "\xDCsk\xFCdar",
    country: "T\xFCrkiye",
    address: "Beylerbeyi, Abdullaha\u011Fa Cd., \xDCsk\xFCdar, Istanbul",
    latitude: 41.0427,
    longitude: 29.04,
    elevationM: 4,
    category: "palace",
    periodSlug: "late-ottoman",
    periodLabel: "Late Ottoman",
    constructionDateText: "1861\u20131865 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "National Palace Museum",
    historicalSignificance: "Intact example of 19th-century Ottoman waterfront palace architecture.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q622668",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Beylerbeyi_Palace",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Beylerbeyi Palace",
      "Beylerbeyi Saray\u0131",
      "\u0642\u0635\u0631 \u0628\u064A\u0644\u0631\u0628\u064A",
      "Imperial summer palace built 1861\u20131865 on the Asian shore of the Bosphorus for Sultan Abd\xFClaziz.",
      "1861\u20131865 y\u0131llar\u0131nda Sultan Abd\xFClaziz i\xE7in Bo\u011Faz\u2019\u0131n Anadolu yakas\u0131nda in\u015Fa edilen yazl\u0131k saray.",
      "\u0642\u0635\u0631 \u0635\u064A\u0641\u064A \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A \u0634\u064F\u064A\u0650\u0651\u062F \u0628\u064A\u0646 1861 \u06481865 \u0639\u0644\u0649 \u0627\u0644\u0636\u0641\u0629 \u0627\u0644\u0622\u0633\u064A\u0648\u064A\u0629 \u0644\u0644\u0628\u0648\u0633\u0641\u0648\u0631 \u0644\u0644\u0633\u0644\u0637\u0627\u0646 \u0639\u0628\u062F \u0627\u0644\u0639\u0632\u064A\u0632.",
      "Preserved 19th-century waterfront summer palace.",
      "19. y\xFCzy\u0131l Bo\u011Faz sahil saray\u0131 mimarisinin korunmu\u015F \xF6rne\u011Fidir.",
      "\u0645\u062B\u0627\u0644 \u0645\u062D\u0641\u0648\u0638 \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0635\u0648\u0631 \u0627\u0644\u0633\u0627\u062D\u0644\u064A\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
      "Late Ottoman",
      "Ge\xE7 Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Beylerbeyi Saray\u0131 M\xFCzesi",
      accessibility: "Waterfront gardens mostly level; indoor upper level via stairs.",
      openingHours: "Closed Mondays historically.",
      restorationStatus: "Well-preserved.",
      visitorInfo: "Set directly beneath the Asian pier of the 15 July Martyrs Bridge.",
      recentUpdates: "Includes two shoreline sea kiosks.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-rustem-pasha",
    slug: "rustem-pasha-mosque",
    accessionCode: "HAR-IST-025",
    officialName: "R\xFCstem Pasha Mosque",
    altNames: ["R\xFCstem Pa\u015Fa Camii"],
    historicalNames: ["Tahtakale Mosque"],
    description: "Designed by Mimar Sinan (c. 1561\u20131563) above a busy street of vaulted shops in Tahtakale, R\xFCstem Pasha Mosque is famed for possessing one of the richest and finest collections of floral \u0130znik ceramic tiles in existence.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "R\xFCstem Pa\u015Fa, Has\u0131rc\u0131lar Cd. No:62, Fatih, Istanbul",
    latitude: 41.0176,
    longitude: 28.9688,
    elevationM: 12,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "c. 1561\u20131563 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque recently restored",
    historicalSignificance: "Showcase of Mimar Sinan urban terrace siting and peak-period \u0130znik tilework.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q911258",
    wikipediaUrl: "https://en.wikipedia.org/wiki/R%C3%BCstem_Pasha_Mosque",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "R\xFCstem Pasha Mosque",
      "R\xFCstem Pa\u015Fa Camii",
      "\u062C\u0627\u0645\u0639 \u0631\u0633\u062A\u0645 \u0628\u0627\u0634\u0627",
      "Built by Mimar Sinan above Tahtakale\u2019s market street, famous for extraordinary \u0130znik floral tiles.",
      "Mimar Sinan\u2019\u0131n Tahtakale\u2019deki d\xFCkk\xE2nlar \xFCzerinde y\xFCkseltti\u011Fi cami, benzersiz \u0130znik \xE7inileriyle \xFCnl\xFCd\xFCr.",
      "\u0628\u0646\u0627\u0647 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0641\u0648\u0642 \u0633\u0648\u0642 \u062A\u062D\u062A \u0627\u0644\u0642\u0644\u0639\u0629\u060C \u0648\u064A\u0634\u062A\u0647\u0631 \u0628\u0623\u0631\u0648\u0639 \u0628\u0644\u0627\u0637\u0627\u062A \u0625\u0632\u0646\u064A\u0642 \u0627\u0644\u0632\u0647\u0631\u064A\u0629.",
      "Peak-period \u0130znik tilework masterpiece.",
      "\u0130znik \xE7ini sanat\u0131n\u0131n en parlak \xF6rneklerinden biridir.",
      "\u062A\u062D\u0641\u0629 \u0628\u0627\u0631\u0632\u0629 \u0644\u0641\u0646 \u0628\u0644\u0627\u0637 \u0625\u0632\u0646\u064A\u0642 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "R\xFCstem Pa\u015Fa Camii",
      accessibility: "Reached via short elevated stone staircases above the market.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Full restoration completed in 2020.",
      visitorInfo: "Short walk west of the Spice Bazaar.",
      recentUpdates: "Freshly cleaned red-coral \u0130znik tulip panels.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-zeyrek",
    slug: "zeyrek-mosque",
    accessionCode: "HAR-IST-026",
    officialName: "Zeyrek Mosque",
    altNames: ["Pantokrator Monastery", "Molla Zeyrek Camii"],
    historicalNames: ["Monastery of Christ Pantokrator"],
    description: "Composed of two churches and a central imperial funerary chapel built between 1118 and 1136 by Empress Eirene and Emperor John II Komnenos, Zeyrek is the second-largest surviving Byzantine religious structure in Istanbul after Hagia Sophia.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Zeyrek, \u0130badethane Arkas\u0131 Sk., Fatih, Istanbul",
    latitude: 41.0196,
    longitude: 28.957,
    elevationM: 50,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Middle Byzantine",
    constructionDateText: "1118\u20131136 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque overlooking the Golden Horn",
    historicalSignificance: "Second-largest surviving Byzantine ecclesiastical building in Istanbul.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501884",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Zeyrek_Mosque",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Zeyrek Mosque",
      "Zeyrek Camii (Pantokrator)",
      "\u062C\u0627\u0645\u0639 \u0632\u064A\u0631\u0643 (\u062F\u064A\u0631 \u0628\u0627\u0646\u062A\u0648\u0643\u0631\u0627\u062A\u0648\u0631)",
      "Triple-church Komnenian complex built 1118\u20131136, second only to Hagia Sophia among surviving Byzantine churches in Istanbul.",
      "1118\u20131136 aras\u0131nda in\u015Fa edilen \xFC\xE7l\xFC Komnenos kompleksi, Ayasofya\u2019dan sonra \u0130stanbul\u2019daki en b\xFCy\xFCk Bizans kilise yap\u0131s\u0131d\u0131r.",
      "\u0645\u062C\u0645\u0639 \u0628\u064A\u0632\u0646\u0637\u064A \u062B\u0644\u0627\u062B\u064A \u0634\u064F\u064A\u0650\u0651\u062F \u0628\u064A\u0646 1118 \u06481136 \u0648\u064A\u0623\u062A\u064A \u062B\u0627\u0646\u064A\u0627\u064B \u0628\u0639\u062F \u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0645\u0646 \u062D\u064A\u062B \u0627\u0644\u062D\u062C\u0645.",
      "Second-largest surviving Byzantine church in Istanbul.",
      "\u0130stanbul\u2019daki ayakta duran ikinci en b\xFCy\xFCk Bizans kilisesidir.",
      "\u062B\u0627\u0646\u064A \u0623\u0643\u0628\u0631 \u0643\u0646\u064A\u0633\u0629 \u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0628\u0627\u0642\u064A\u0629 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Middle Byzantine",
      "Orta Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0623\u0648\u0633\u0637"
    ),
    presentInfo: {
      presentName: "Molla Zeyrek Camii",
      accessibility: "Hillside cobblestone street approach.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Major brick and roof restoration completed in 2019.",
      visitorInfo: "Terrace provides sweeping views toward the Golden Horn.",
      recentUpdates: "Part of UNESCO Historic Areas of Istanbul.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-tekfur-palace",
    slug: "tekfur-palace",
    accessionCode: "HAR-IST-027",
    officialName: "Tekfur Palace",
    altNames: ["Palace of the Porphyrogenitus", "Tekfur Saray\u0131"],
    historicalNames: ["Blachernae Annex"],
    description: "Constructed in the late 13th century as an annex to the Blachernae imperial complex adjacent to the northern Theodosian Walls, Tekfur Palace is one of the very few relatively intact examples of late Byzantine secular palace architecture.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Ayvansaray, \u015Ei\u015Fhane Cd., Fatih, Istanbul",
    latitude: 41.0338,
    longitude: 28.9403,
    elevationM: 58,
    category: "palace",
    periodSlug: "byzantine",
    periodLabel: "Late Byzantine \xB7 Ottoman",
    constructionDateText: "Late 13th c. CE",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Restored museum displaying historic \u0130znik/Tekfur tile kilns",
    historicalSignificance: "Rare surviving multi-story Byzantine imperial palace facade.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501883",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Palace_of_the_Porphyrogenitus",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Tekfur Palace",
      "Tekfur Saray\u0131 M\xFCzesi",
      "\u0642\u0635\u0631 \u062A\u0643\u0641\u0648\u0631",
      "Rare surviving late Byzantine imperial palace built into the northern Theodosian Walls; later housed Ottoman tile kilns.",
      "Kuzey surlar\u0131na biti\u015Fik ge\xE7 Bizans saray\u0131; Osmanl\u0131 d\xF6neminde \xE7ini at\xF6lyelerine ev sahipli\u011Fi yapt\u0131.",
      "\u0642\u0635\u0631 \u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631 \u0646\u0627\u062F\u0631 \u0645\u062F\u0645\u062C \u0628\u0627\u0644\u0623\u0633\u0648\u0627\u0631 \u0627\u0644\u0634\u0645\u0627\u0644\u064A\u0629\u060C \u0627\u0633\u062A\u064F\u062E\u062F\u0645 \u0644\u0627\u062D\u0642\u0627\u064B \u0644\u0635\u0646\u0627\u0639\u0629 \u0627\u0644\u0628\u0644\u0627\u0637 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Rare surviving secular Byzantine palace.",
      "Ayakta kalan nadir Bizans sivil saray \xF6rneklerindendir.",
      "\u0645\u062B\u0627\u0644 \u0646\u0627\u062F\u0631 \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0635\u0648\u0631 \u0627\u0644\u0645\u062F\u0646\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0627\u0644\u0628\u0627\u0642\u064A\u0629.",
      "Late Byzantine",
      "Ge\xE7 Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Tekfur Saray\u0131 M\xFCzesi",
      accessibility: "Courtyard level; upper viewing decks via modern stairs.",
      openingHours: "Check Fatih Municipality museum hours.",
      restorationStatus: "Restored banded brick-and-stone masonry reopened in 2019.",
      visitorInfo: "Pairs naturally on foot with Chora Church.",
      recentUpdates: "Houses ceramics excavated from local 18th-century Tekfur kilns.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-silivri-bridge",
    slug: "silivri-bridge",
    accessionCode: "HAR-SIL-028",
    officialName: "Mimar Sinan Bridge (Silivri)",
    altNames: ["Silivri K\xF6pr\xFCs\xFC", "Uzunk\xF6pr\xFC of Silivri"],
    historicalNames: ["K\u0131sa ve Uzun K\xF6pr\xFC"],
    description: "Spanning the historic marshland inlet just west of Silivri\u2019s old town, this 32-arch ashlar stone bridge attributed to the imperial architect Mimar Sinan (c. 1568) kept the Ottoman Rumelia imperial highway passable year-round.",
    city: "Silivri",
    region: "Marmara Coast",
    country: "T\xFCrkiye",
    address: "Mimarsinan Mah., Eski Edirne Yolu, Silivri, Istanbul",
    latitude: 41.0762,
    longitude: 28.2255,
    elevationM: 6,
    category: "bridge",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "c. 1568 CE",
    datePrecision: "APPROX_DECADE",
    currentCondition: "Restored historic stone pedestrian bridge",
    historicalSignificance: "Monumental multi-arch Ottoman highway engineering along the Thracian corridor.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "MEDIUM",
    wikidataId: "Q6083051",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Silivri",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Mimar Sinan Bridge (Silivri)",
      "Silivri Mimar Sinan K\xF6pr\xFCs\xFC",
      "\u062C\u0633\u0631 \u0645\u0639\u0645\u0627\u0631 \u0633\u0646\u0627\u0646 (\u0633\u064A\u0644\u064A\u0641\u0631\u064A)",
      "Multi-arch Ottoman stone bridge near Silivri attributed to Mimar Sinan (c. 1568) along the historic Rumelia road.",
      "Tarihi Rumeli yolu \xFCzerinde Mimar Sinan\u2019a atfedilen 32 g\xF6zl\xFC ta\u015F Osmanl\u0131 k\xF6pr\xFCs\xFC (y. 1568).",
      "\u062C\u0633\u0631 \u062D\u062C\u0631\u064A \u0639\u062B\u0645\u0627\u0646\u064A \u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0623\u0642\u0648\u0627\u0633 \u0642\u0631\u0628 \u0633\u064A\u0644\u064A\u0641\u0631\u064A \u064A\u064F\u0646\u0633\u0628 \u0644\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0639\u0627\u0645 1568.",
      "Historic Thracian road engineering.",
      "Trakya g\xFCzerg\xE2h\u0131n\u0131n \xF6nemli Osmanl\u0131 m\xFChendislik eseridir.",
      "\u0645\u0639\u0644\u0645 \u0647\u0646\u062F\u0633\u064A \u0639\u062B\u0645\u0627\u0646\u064A \u0628\u0627\u0631\u0632 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u062A\u0631\u0627\u0642\u064A\u0627.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "Mimar Sinan K\xF6pr\xFCs\xFC",
      accessibility: "Pedestrian stone deck closed to heavy vehicles.",
      openingHours: "Open public monument.",
      restorationStatus: "Restored cut-stone arches and drainage piers.",
      visitorInfo: "Located roughly 2 km west of Silivri Castle.",
      recentUpdates: "Landscaped park surrounds the eastern abutment.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-selimiye",
    slug: "selimiye-mosque",
    accessionCode: "HAR-EDI-029",
    officialName: "Selimiye Mosque",
    altNames: ["Selimiye Camii", "Edirne Selimiye"],
    historicalNames: ["Selimiye K\xFClliyesi"],
    description: "Built in Edirne between 1568 and 1575 for Sultan Selim II, the Selimiye Mosque was described by its architect Mimar Sinan as his supreme masterpiece. Its single soaring dome (31.25 m diameter) rests on eight piers ringed by four towering minarets.",
    city: "Edirne",
    region: "Thrace",
    country: "T\xFCrkiye",
    address: "Meydan, Mimar Sinan Cd., Edirne",
    latitude: 41.6781,
    longitude: 26.5594,
    elevationM: 52,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "1568\u20131575 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "UNESCO World Heritage Site; active mosque",
    historicalSignificance: "Apex of single-dome spatial unity in Islamic and Ottoman architecture.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q185699",
    wikipediaUrl: "https://whc.unesco.org/en/list/1366/",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Selimiye Mosque",
      "Selimiye Camii (Edirne)",
      "\u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u064A\u0645\u064A\u0629 (\u0623\u062F\u0631\u0646\u0629)",
      "UNESCO-listed masterpiece of Mimar Sinan in Edirne (1568\u20131575), crowned by a single 31.25-meter dome.",
      "Mimar Sinan\u2019\u0131n ustal\u0131k eseri olarak tan\u0131mlad\u0131\u011F\u0131, 31,25 metrelik tek kubbesiyle UNESCO miras\u0131 ba\u015Fyap\u0131t (1568\u20131575).",
      "\u062A\u062D\u0641\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0627\u0644\u0645\u062F\u0631\u062C\u0629 \u0639\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u064A\u0648\u0646\u0633\u0643\u0648 \u0641\u064A \u0623\u062F\u0631\u0646\u0629 (1568\u20131575) \u0628\u0642\u0628\u062A\u0647\u0627 \u0627\u0644\u0648\u062D\u064A\u062F\u0629 \u0627\u0644\u0628\u0627\u0644\u063A \u0642\u0637\u0631\u0647\u0627 31.25 \u0645\u062A\u0631\u0627\u064B.",
      "Apex of single-dome Ottoman spatial engineering.",
      "Tek kubbeli Osmanl\u0131 mek\xE2n kurgusunun zirvesidir.",
      "\u0630\u0631\u0648\u0629 \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0630\u0627\u062A \u0627\u0644\u0642\u0628\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "Selimiye Camii ve K\xFClliyesi",
      accessibility: "Wide level courtyard approach.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Comprehensive dome and interior conservation ongoing.",
      visitorInfo: "Includes flanking covered bazaar (Arasta) and museum.",
      recentUpdates: "Inscribed on UNESCO World Heritage List in 2011.",
      officialUrl: "https://whc.unesco.org/en/list/1366/"
    },
    events: [
      {
        id: "ev-selm-1",
        title: "UNESCO Inscription",
        description: "Recognized globally for Outstanding Universal Value as a unified architectural complex.",
        startYear: 2011,
        endYear: 2011,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_selimiye"
      }
    ],
    claims: [
      {
        id: "cl-selm-1",
        text: "Mimar Sinan achieved a single dome slightly wider than Hagia Sophia using an octagonal baldachin.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "unesco_selimiye"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-celsus",
    slug: "library-of-celsus",
    accessionCode: "HAR-EPH-030",
    officialName: "Library of Celsus",
    altNames: ["Celsus K\xFCt\xFCphanesi", "Ephesus Library"],
    historicalNames: ["Bibliotheca Celsi"],
    description: "Built in Roman Ephesus around 114\u2013117 CE in honor of senator Tiberius Julius Celsus Polemaeanus, the two-story marble facade employs subtle optical curvature and niches housing statues of Wisdom, Knowledge, Intelligence, and Virtue.",
    city: "Sel\xE7uk",
    region: "Aegean",
    country: "T\xFCrkiye",
    address: "Ephesus Archaeological Site, Sel\xE7uk, \u0130zmir",
    latitude: 37.9391,
    longitude: 27.3408,
    elevationM: 22,
    category: "library",
    periodSlug: "roman",
    periodLabel: "High Roman Empire",
    constructionDateText: "c. 114\u2013117 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Anastylosis-reconstructed facade within UNESCO Ephesus site",
    historicalSignificance: "One of the largest and best-preserved Roman library facades in the Mediterranean.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q483158",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Library_of_Celsus",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Library of Celsus",
      "Celsus K\xFCt\xFCphanesi (Efes)",
      "\u0645\u0643\u062A\u0628\u0629 \u0633\u064A\u0644\u0633\u0648\u0633 (\u0623\u0641\u0633\u0633)",
      "Roman imperial library in Ephesus (c. 114\u2013117 CE) reconstructed via anastylosis from original marble fragments.",
      "Efes\u2019te MS 114\u2013117 aras\u0131nda in\u015Fa edilen Roma k\xFCt\xFCphanesi; \xF6zg\xFCn mermer par\xE7alar\u0131yla anastylosis y\xF6ntemiyle aya\u011Fa kald\u0131r\u0131ld\u0131.",
      "\u0645\u0643\u062A\u0628\u0629 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0623\u0641\u0633\u0633 (\u0642\u0631\u0627\u0628\u0629 114\u2013117 \u0645) \u0623\u064F\u0639\u064A\u062F \u062A\u0631\u0645\u064A\u0645 \u0648\u0627\u062C\u0647\u062A\u0647\u0627 \u0627\u0644\u0631\u062E\u0627\u0645\u064A\u0629 \u0645\u0646 \u0623\u062C\u0632\u0627\u0626\u0647\u0627 \u0627\u0644\u0623\u0635\u0644\u064A\u0629.",
      "Iconic example of Roman public library architecture.",
      "Roma d\xF6nemi kamu k\xFCt\xFCphanesi mimarisinin en \xFCnl\xFC \xF6rne\u011Fidir.",
      "\u0645\u0646 \u0623\u0634\u0647\u0631 \u0646\u0645\u0627\u0630\u062C \u0627\u0644\u0645\u0643\u062A\u0628\u0627\u062A \u0627\u0644\u0639\u0627\u0645\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629.",
      "High Roman Empire",
      "Roma \u0130mparatorlu\u011Fu",
      "\u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629"
    ),
    presentInfo: {
      presentName: "Celsus K\xFCt\xFCphanesi",
      accessibility: "Ancient marble streets are uneven; accessible routes designated.",
      openingHours: "Open daily as part of Ephesus Archaeological Site.",
      restorationStatus: "Facade re-erected in the 1970s using original architectural blocks.",
      visitorInfo: "Part of the UNESCO World Heritage site of Ephesus (inscribed 2015).",
      recentUpdates: "Evening illumination season regularly offered.",
      officialUrl: "https://whc.unesco.org/en/list/1018/"
    },
    events: [
      {
        id: "ev-cel-1",
        title: "Anastylosis Reconstruction",
        description: "Austrian Archaeological Institute archaeologists re-erected the fallen marble facade (1970\u20131978).",
        startYear: 1970,
        endYear: 1978,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_celsus"
      }
    ],
    claims: [
      {
        id: "cl-cel-1",
        text: "Historically designed to store approximately 12,000 parchment scrolls in double-walled niches to regulate humidity.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_celsus"
      }
    ],
    media: [],
    comparisons: []
  }
];
var SEED_CAMERAS = [
  {
    id: "cam-sultanahmet",
    locationId: "loc-sultan-ahmed",
    name: "Sultanahmet Square & Historic Peninsula Cam",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_SQUARE_CAMERA",
    latitude: 41.0068,
    longitude: 28.9781,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/sultanahmet/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal tourism webcam page; no login required for browser viewing.",
    license: "Publisher public viewing terms",
    coverage: "Sultanahmet Square looking toward Hagia Sophia and Sultan Ahmed Mosque.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official \u0130BB public tourism page verified. Link-out only; no re-hosting.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-galata",
    locationId: "loc-galata-tower",
    name: "Galata Tower & Karak\xF6y Panorama",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PANORAMIC_SYSTEM",
    latitude: 41.0242,
    longitude: 28.9752,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/galata-kulesi/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing portal intended for general public viewing.",
    license: "Publisher public viewing terms",
    coverage: "Exterior vista of Galata Tower and surrounding Beyo\u011Flu slopes.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official municipal camera link confirmed; external viewing page only.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-eminonu",
    locationId: "loc-spice-bazaar",
    name: "Emin\xF6n\xFC Waterfront & Spice Bazaar Approach",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "TOURISM_WEBCAM",
    latitude: 41.0175,
    longitude: 28.9718,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/eminonu/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal tourism page; no credentials required.",
    license: "Publisher public viewing terms",
    coverage: "Golden Horn ferry pier, Yeni Mosque plaza, and Spice Bazaar entrance.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Verified municipal publisher page; link-out policy enforced.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-kiz-kulesi",
    locationId: "loc-maidens-tower",
    name: "Salacak Coast & Maiden's Tower Vista",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    latitude: 41.0219,
    longitude: 29.0074,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/kiz-kulesi/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal webcam portal; external browser link.",
    license: "Publisher public viewing terms",
    coverage: "Bosphorus shoreline looking west toward Maiden's Tower and Topkap\u0131 headland.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official \u0130BB public tourism page verified.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-beyazit",
    locationId: "loc-grand-bazaar",
    name: "Beyaz\u0131t Square & Grand Bazaar Gate",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "CITY_WEBCAM",
    latitude: 41.0101,
    longitude: 28.9648,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/beyazit/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public viewing via publisher portal.",
    license: "Publisher public viewing terms",
    coverage: "Public square facing Beyaz\u0131t Tower and western entrance of Grand Bazaar.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "EXTERNAL_ONLY",
    active: true,
    verificationNotes: "Stream playback restricted to publisher page; listed honestly as EXTERNAL_ONLY.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-sarayburnu",
    locationId: "loc-topkapi",
    name: "Sarayburnu & Topkap\u0131 Shoreline",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "HISTORICAL_SITE_WEBCAM",
    latitude: 41.0163,
    longitude: 28.9854,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/sarayburnu/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing page; link-out only.",
    license: "Publisher public viewing terms",
    coverage: "Eastern maritime wall promenade below Topkap\u0131 Palace gardens.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official \u0130BB public tourism page verified.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-rumeli",
    locationId: "loc-rumeli-fortress",
    name: "Bosphorus Strait \u2014 Rumeli Hisar\u0131 Coast",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "HISTORICAL_SITE_WEBCAM",
    latitude: 41.0841,
    longitude: 29.0558,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/rumeli-hisari/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing page; no login required.",
    license: "Publisher public viewing terms",
    coverage: "Middle Bosphorus coastal promenade looking north toward Rumeli Fortress.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "TEMPORARILY_UNAVAILABLE",
    active: true,
    verificationNotes: "Publisher page intermittently throttled; status reflects last check honestly.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-dolmabahce",
    locationId: "loc-dolmabahce",
    name: "Be\u015Fikta\u015F Pier & Dolmabah\xE7e Quay",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    latitude: 41.0412,
    longitude: 29.0044,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/besiktas/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing page.",
    license: "Publisher public viewing terms",
    coverage: "Shoreline overlooking Dolmabah\xE7e Clock Tower and Bosphorus ferries.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Verified municipal publisher page.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-silivri-sahil",
    locationId: "loc-silivri",
    name: "Silivri Coastal Promenade & Harbor",
    publisher: "Silivri Municipality",
    publisherWebsite: "https://www.silivri.bel.tr/",
    category: "PUBLIC_SQUARE_CAMERA",
    latitude: 41.0725,
    longitude: 28.2455,
    viewerPageUrl: "https://www.silivri.bel.tr/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal portal; link-out only.",
    license: "Municipal public viewing terms",
    coverage: "Public harbor square below Silivri Castle headland.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "EXTERNAL_ONLY",
    active: true,
    verificationNotes: "Direct portal link verified; no embedded player.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-suleymaniye-pending",
    locationId: "loc-suleymaniye",
    name: "S\xFCleymaniye Terrace Overlook (Candidate)",
    publisher: "Historic Peninsula Civic Portal",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PANORAMIC_SYSTEM",
    latitude: 41.0169,
    longitude: 28.9652,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/suleymaniye/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Pending terms verification by system administrator.",
    license: "Under review",
    coverage: "North terrace view toward Golden Horn.",
    authorizationState: "PENDING_REVIEW",
    lastKnownStatus: "NOT_VERIFIED",
    active: true,
    verificationNotes: "Entered by camera manager; awaiting independent admin authorization.",
    verifiedBy: null,
    lastVerifiedAt: null,
    lastCheckedAt: null
  },
  {
    id: "cam-yedikule-offline",
    locationId: "loc-yedikule",
    name: "Yedikule Gate Approach (Maintenance)",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "HISTORICAL_SITE_WEBCAM",
    latitude: 40.9939,
    longitude: 28.9222,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/yedikule/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public page temporarily unreachable during maintenance.",
    license: "Publisher public viewing terms",
    coverage: "Exterior Golden Gate bastion.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "OFFLINE",
    active: true,
    verificationNotes: "Last check returned offline status; strictly hidden from public endpoints.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-01T08:00:00Z",
    lastCheckedAt: "2026-12-18T07:00:00Z"
  }
];
var SEED_AR_MODELS = [
  {
    id: "arm-hagia-sophia",
    title: "Hagia Sophia \u2014 Pendentive Dome Massing Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Published structural sections and UNESCO World Heritage plan summaries.",
    reconstructionMethod: "Procedural geometric massing illustrating central dome, semi-domes, buttresses, and four minarets.",
    periodLabel: "537 CE / Ottoman additions",
    architecturalReferences: "Historic Areas of Istanbul survey drawings.",
    estimatedAccuracy: "Schematic massing only \u2014 proportions illustrative, not laser-scanned.",
    knownUncertainties: "Interior vaults, mosaic placement, and sub-surface footings omitted.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-galata",
    title: "Galata Tower \u2014 Cylindrical Keep Massing Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Published elevation ratios of the 1348 Genoese tower.",
    reconstructionMethod: "Procedural cylindrical shaft with corbelled gallery ring and conical slate roof.",
    periodLabel: "1348 CE / 19th c. roof",
    architecturalReferences: "Public municipal architectural summaries.",
    estimatedAccuracy: "Schematic silhouette only \u2014 not GPS-anchored.",
    knownUncertainties: "Original medieval battlements differed from the restored conical cap.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-blue-mosque",
    title: "Sultan Ahmed Mosque \u2014 Cascading Dome Massing",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Classical Ottoman centralized courtyard-and-dome diagrams.",
    reconstructionMethod: "Procedural dome, four semi-domes, courtyard arcade, and six-minaret arrangement.",
    periodLabel: "1617 CE",
    architecturalReferences: "Published UNESCO and encyclopedic plan metrics.",
    estimatedAccuracy: "Schematic massing only.",
    knownUncertainties: "Tilework and carved stalactite portals not modelled.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-basilica-cistern",
    title: "Basilica Cistern \u2014 Subterranean Column Grid Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Published 12-by-28 bay layout documentation.",
    reconstructionMethod: "Procedural sample bay showing vaulted marble column rhythm over shallow water.",
    periodLabel: "532 CE",
    architecturalReferences: "Public museum plan overview.",
    estimatedAccuracy: "Representative bay section only.",
    knownUncertainties: "Reused classical capitals vary individually across all 336 columns.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-rumeli",
    title: "Rumeli Fortress \u2014 Three-Tower Citadel Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Historic fortress site plan.",
    reconstructionMethod: "Procedural curtain walls connecting the three main cylindrical towers.",
    periodLabel: "1452 CE",
    architecturalReferences: "Public fortification diagrams.",
    estimatedAccuracy: "Schematic massing only.",
    knownUncertainties: "Topography simplified to a stepped plinth.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-valens",
    title: "Aqueduct of Valens \u2014 Two-Tier Arcade Section",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Roman masonry arch spacing summaries.",
    reconstructionMethod: "Procedural two-tier stone arcade segment.",
    periodLabel: "368 CE",
    architecturalReferences: "Encyclopedic structural metrics.",
    estimatedAccuracy: "Representative section only.",
    knownUncertainties: "Repairs over 1,500 years introduced slight bay irregularities.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  }
];
var SEED_AR_EXPERIENCES = [
  {
    id: "arx-hs",
    locationId: "loc-hagia-sophia",
    title: "Hagia Sophia Dome System (Interactive Study)",
    periodLabel: "537 CE / Ottoman phase",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit", "Ready for GLB/USDZ"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "domed-basilica",
    model: SEED_AR_MODELS[0]
  },
  {
    id: "arx-gal",
    locationId: "loc-galata-tower",
    title: "Galata Tower Vertical Profile (Interactive Study)",
    periodLabel: "1348 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit", "Ready for GLB/USDZ"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "cylindrical-tower",
    model: SEED_AR_MODELS[1]
  },
  {
    id: "arx-bm",
    locationId: "loc-sultan-ahmed",
    title: "Sultan Ahmed Six-Minaret Massing",
    periodLabel: "1617 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit", "Ready for GLB/USDZ"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "imperial-mosque",
    model: SEED_AR_MODELS[2]
  },
  {
    id: "arx-cis",
    locationId: "loc-basilica-cistern",
    title: "Cistern Vault & Column Grid Study",
    periodLabel: "532 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "colonnade-cistern",
    model: SEED_AR_MODELS[3]
  },
  {
    id: "arx-rum",
    locationId: "loc-rumeli-fortress",
    title: "Rumeli Fortress Strategic Massing",
    periodLabel: "1452 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "fortress-keep",
    model: SEED_AR_MODELS[4]
  },
  {
    id: "arx-val",
    locationId: "loc-valens",
    title: "Roman Two-Tier Aqueduct Bay",
    periodLabel: "368 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "aqueduct-arcade",
    model: SEED_AR_MODELS[5]
  }
];
var SEED_QUESTS = [
  {
    id: "qst-sultanahmet",
    title: "Imperial Heart of Sultanahmet",
    description: "Walk through 1,500 years of Roman, Byzantine, and Ottoman power centered around the ancient Hippodrome.",
    locationId: "loc-hagia-sophia",
    difficulty: "Easy",
    estimatedMinutes: 45,
    reward: "Sultanahmet Historian badge",
    active: true,
    steps: [
      { title: "Stand before the Obelisk of Theodosius", description: "Inspect the chariot-race reliefs carved into the marble pedestal.", locationSlug: "obelisk-of-theodosius" },
      { title: "Cross the ancient Hippodrome axis", description: "Trace the 450-meter track now preserved as Sultanahmet Square.", locationSlug: "hippodrome-of-constantinople" },
      { title: "Enter the Basilica Cistern", description: "Count the brick groin vaults supported by classical marble columns.", locationSlug: "basilica-cistern" },
      { title: "Compare Hagia Sophia & Blue Mosque", description: "Observe how pendentive domes evolved across a full millennium.", locationSlug: "hagia-sophia" }
    ]
  },
  {
    id: "qst-golden-horn",
    title: "Waterfronts of the Golden Horn",
    description: "Follow maritime trade, Genoese walls, and Ottoman market endowments across Emin\xF6n\xFC and Galata.",
    locationId: "loc-galata-tower",
    difficulty: "Moderate",
    estimatedMinutes: 60,
    reward: "Golden Horn Navigator badge",
    active: true,
    steps: [
      { title: "Visit the Spice Bazaar quay", description: "Locate the L-shaped vault endowed by the Yeni Mosque complex.", locationSlug: "spice-bazaar" },
      { title: "Discover \u0130znik tiles at R\xFCstem Pasha", description: "Climb the terrace above Tahtakale\u2019s bustling market street.", locationSlug: "rustem-pasha-mosque" },
      { title: "Ascend Galata Tower", description: "Survey both shorelines of the Golden Horn from the 1348 Genoese beacon.", locationSlug: "galata-tower" }
    ]
  },
  {
    id: "qst-bosphorus-fortresses",
    title: "Guardians of the Bosphorus",
    description: "Examine how opposing citadels on Europe and Asia shaped control over the Black Sea strait.",
    locationId: "loc-rumeli-fortress",
    difficulty: "Moderate",
    estimatedMinutes: 90,
    reward: "Strait Strategist badge",
    active: true,
    steps: [
      { title: "Inspect Anadolu Fortress (1394)", description: "Visit the oldest surviving Ottoman building in Istanbul.", locationSlug: "anadolu-fortress" },
      { title: "Cross to Rumeli Fortress (1452)", description: "Note the three giant towers erected in just four months.", locationSlug: "rumeli-fortress" },
      { title: "View Maiden's Tower at dusk", description: "Trace the southern customs islet guarding the Marmara entrance.", locationSlug: "maidens-tower" }
    ]
  },
  {
    id: "qst-silivri-thrace",
    title: "Ancient Selymbria & Silivri Trail",
    description: "Venture west along the historic Via Egnatia from ancient Greek harbors to Ottoman highway bridges.",
    locationId: "loc-silivri",
    difficulty: "Easy",
    estimatedMinutes: 40,
    reward: "Thracian Chronicler badge",
    active: true,
    steps: [
      { title: "Trace Ancient Selymbria Harbor", description: "Read the founding story of the 7th-century BCE Megarian colony.", locationSlug: "selymbria" },
      { title: "Walk Silivri Castle Headland", description: "Observe the Marmara cliffside ramparts.", locationSlug: "silivri" },
      { title: "Cross Mimar Sinan Bridge", description: "Count the ashlar stone arches spanning the western marshland.", locationSlug: "silivri-bridge" }
    ]
  },
  {
    id: "qst-sinan-masterworks",
    title: "Mimar Sinan & Imperial Heritage",
    description: "Compare classical Ottoman spatial geometry across Istanbul, Silivri, and UNESCO-listed Edirne.",
    locationId: "loc-selimiye",
    difficulty: "Scholarly",
    estimatedMinutes: 120,
    reward: "Imperial Architect badge",
    active: true,
    steps: [
      { title: "Study S\xFCleymaniye\u2019s acoustic dome", description: "Explore the hillside civic complex overlooking the Golden Horn.", locationSlug: "suleymaniye-mosque" },
      { title: "Examine R\xFCstem Pasha\u2019s terrace plan", description: "See how Sinan integrated urban shops beneath the prayer hall.", locationSlug: "rustem-pasha-mosque" },
      { title: "Compare Selimiye Mosque in Edirne", description: "Understand the 31.25-meter single dome resting on eight piers.", locationSlug: "selimiye-mosque" }
    ]
  }
];
var SEED_QUIZZES = [
  {
    id: "qz-byzantine",
    title: "Byzantine Engineering & Waterworks",
    description: "Test your knowledge of domes, cisterns, aqueducts, and defensive walls.",
    locationSlug: "hagia-sophia",
    questions: [
      {
        id: "q1",
        question: "In which year was Emperor Justinian\u2019s third Hagia Sophia basilica dedicated?",
        options: ["330 CE", "413 CE", "537 CE", "1453 CE"],
        correctIndex: 2,
        explanation: "Built between 532 and 537 CE following the Nika riots, it was consecrated in December 537.",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "q2",
        question: "Approximately how many reused classical marble columns support the Basilica Cistern?",
        options: ["120", "214", "336", "512"],
        correctIndex: 2,
        explanation: "Twelve rows of 28 columns total 336 columns beneath the vaulted brick ceiling.",
        sourceId: "wiki_cistern"
      },
      {
        id: "q3",
        question: "Which Roman aqueduct fed Constantinople across the valley between its 3rd and 4th hills?",
        options: ["Aqueduct of Valens", "Pont du Gard", "Aqua Claudia", "Segovia Aqueduct"],
        correctIndex: 0,
        explanation: "Completed in 368 CE under Emperor Valens, roughly 921 meters of the arcade survive today.",
        sourceId: "wiki_valens"
      },
      {
        id: "q4",
        question: "Which Byzantine church is renowned as the precursor to Hagia Sophia\u2019s dome design?",
        options: ["Chora Church", "Little Hagia Sophia", "Zeyrek Mosque", "Pammakaristos Church"],
        correctIndex: 1,
        explanation: "Saints Sergius and Bacchus (Little Hagia Sophia, 527\u2013536 CE) tested octagonal vaulting under Justinian.",
        sourceId: "wiki_little_hs"
      }
    ]
  },
  {
    id: "qz-ottoman",
    title: "Ottoman Imperial Architecture",
    description: "Explore fortresses, imperial mosques, and Bosphorus residences.",
    locationSlug: "selimiye-mosque",
    questions: [
      {
        id: "q5",
        question: "Which fortress is the oldest surviving Ottoman structure inside Istanbul?",
        options: ["Rumeli Fortress", "Anadolu Fortress", "Yedikule Fortress", "Silivri Castle"],
        correctIndex: 1,
        explanation: "Anadolu Fortress was built by Sultan Bayezid I in 1393\u20131394, nearly sixty years before Rumeli Fortress.",
        sourceId: "wiki_anadolu"
      },
      {
        id: "q6",
        question: "How long did it take Sultan Mehmed II to build Rumeli Fortress in 1452?",
        options: ["Four months", "Two years", "Five years", "Ten years"],
        correctIndex: 0,
        explanation: "Rumeli Fortress was erected rapidly between April and August 1452 ahead of the 1453 siege.",
        sourceId: "wiki_rumeli"
      },
      {
        id: "q7",
        question: "Which mosque did Mimar Sinan consider his supreme masterpiece?",
        options: ["R\xFCstem Pasha Mosque", "S\xFCleymaniye Mosque", "Selimiye Mosque (Edirne)", "Sultan Ahmed Mosque"],
        correctIndex: 2,
        explanation: "Built in Edirne between 1568 and 1575, its single dome exceeds 31 meters in diameter.",
        sourceId: "unesco_selimiye"
      },
      {
        id: "q8",
        question: "Who designed the six-minaret Sultan Ahmed (Blue) Mosque?",
        options: ["Mimar Sinan", "Sedefk\xE2r Mehmed A\u011Fa", "Gaspare Fossati", "Garabet Balyan"],
        correctIndex: 1,
        explanation: "Sedefk\xE2r Mehmed A\u011Fa, a student of Mimar Sinan, designed the mosque (1609\u20131617).",
        sourceId: "wiki_blue_mosque"
      }
    ]
  },
  {
    id: "qz-thrace-aegean",
    title: "Silivri, Thrace & Classical Anatolia",
    description: "From ancient Megarian ports to Roman imperial libraries.",
    locationSlug: "selymbria",
    questions: [
      {
        id: "q9",
        question: "What was the ancient Greek name of Silivri?",
        options: ["Chalcedon", "Selymbria", "Byzantion", "Ephesus"],
        correctIndex: 1,
        explanation: "Founded by Megarian colonists in the 7th century BCE as Selymbria.",
        sourceId: "wiki_silivri"
      },
      {
        id: "q10",
        question: "Approximately how many parchment scrolls could the Library of Celsus hold?",
        options: ["1,200", "5,000", "12,000", "100,000"],
        correctIndex: 2,
        explanation: "Double-walled interior niches protected around 12,000 scrolls from humidity.",
        sourceId: "wiki_celsus"
      },
      {
        id: "q11",
        question: "Where was the Obelisk of Theodosius originally carved around 1490 BCE?",
        options: ["Alexandria", "Karnak, Egypt", "Athens", "Rhodes"],
        correctIndex: 1,
        explanation: "It was carved for Pharaoh Thutmose III at Karnak and brought to Constantinople in 390 CE.",
        sourceId: "wiki_obelisk"
      },
      {
        id: "q12",
        question: "When was the Genoese watchtower at Galata completed?",
        options: ["1204 CE", "1348 CE", "1453 CE", "1568 CE"],
        correctIndex: 1,
        explanation: "Genoese settlers built the tower in 1348 as the summit citadel of Galata.",
        sourceId: "wiki_galata"
      }
    ]
  },
  {
    id: "qz-governance",
    title: "Heritage Verification & Camera Ethics",
    description: "Understand how HeritageAR verifies claims and authorizes public cameras.",
    locationSlug: null,
    questions: [
      {
        id: "q13",
        question: "Can a Camera Manager authorize their own newly submitted camera?",
        options: ["Yes, immediately", "No, only ADMIN/SUPER_ADMIN with notes", "Only if it is in Istanbul", "Only after 24 hours"],
        correctIndex: 1,
        explanation: "Role separation enforces that new cameras start PENDING_REVIEW and require independent ADMIN/SUPER_ADMIN approval with notes.",
        sourceId: "unesco_istanbul"
      },
      {
        id: "q14",
        question: "What happens to a camera marked OFFLINE on public endpoints?",
        options: ["Shown with a red dot as live", "Omitted from public nearby results", "Automatically embedded", "Replaced with a fake feed"],
        correctIndex: 1,
        explanation: "Offline cameras are never displayed as live and are excluded from public nearby queries.",
        sourceId: "unesco_istanbul"
      }
    ]
  }
];
var SEED_ACHIEVEMENTS = [
  {
    id: "ach-first-bm",
    slug: "first-bookmark",
    title: "Archivist Initiated",
    description: "Saved your first historical landmark to your reading dossier.",
    criteria: "Bookmark 1 location"
  },
  {
    id: "ach-five-bm",
    slug: "explorer-five",
    title: "Curated Field List",
    description: "Built a personal collection of five heritage sites.",
    criteria: "Bookmark 5 locations"
  },
  {
    id: "ach-quest",
    slug: "quest-finisher",
    title: "Field Route Complete",
    description: "Finished every stop along a curated heritage route.",
    criteria: "Complete 1 quest"
  },
  {
    id: "ach-quiz",
    slug: "quiz-master",
    title: "Source-Verified Scholar",
    description: "Scored 100% on a cited HeritageAR knowledge quiz.",
    criteria: "Perfect score on any quiz"
  }
];

// server/data/worldSeed.ts
var WORLD_SEED_SOURCES = {
  unesco_world: {
    id: "src-unesco-world",
    title: "UNESCO World Heritage List",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  britannica_arch: {
    id: "src-britannica-arch",
    title: "World Architectural Heritage Archive",
    publisher: "Encyclop\xE6dia Britannica",
    url: "https://www.britannica.com/topic/world-heritage-site",
    sourceType: "ENCYCLOPEDIA",
    license: "Reference citation"
  },
  wikimedia_world: {
    id: "src-wikimedia-world",
    title: "Wikipedia Historical Monuments Reference",
    publisher: "Wikimedia Foundation",
    url: "https://en.wikipedia.org/wiki/List_of_World_Heritage_Sites",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  }
};
function makeWorldLoc(w) {
  const now = "2026-12-18T10:00:00Z";
  return {
    id: w.id,
    slug: w.slug,
    accessionCode: w.code,
    officialName: w.name,
    altNames: w.altNames ?? [],
    historicalNames: w.historicalNames ?? [],
    description: w.desc,
    city: w.city,
    region: w.region,
    country: w.country,
    address: `${w.city}, ${w.country}`,
    latitude: w.lat,
    longitude: w.lng,
    elevationM: w.elevationM ?? null,
    category: w.category,
    periodSlug: w.periodSlug,
    periodLabel: w.periodLabel,
    constructionDateText: w.dateText,
    datePrecision: "APPROX_CENTURY",
    currentCondition: w.condition ?? "Preserved heritage landmark",
    historicalSignificance: w.sig,
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: null,
    wikipediaUrl: w.wikiUrl ?? w.unescoUrl ?? "https://whc.unesco.org/en/list/",
    thumbnailUrl: w.thumb ?? null,
    quarantine: false,
    lastVerifiedAt: now,
    updatedAt: now,
    translations: {
      en: {
        name: w.name,
        description: w.desc,
        historicalSignificance: w.sig,
        periodLabel: w.periodLabel
      },
      tr: {
        name: w.trName,
        description: w.trDesc,
        historicalSignificance: w.trSig,
        periodLabel: w.periodLabel
      },
      ar: {
        name: w.arName,
        description: w.arDesc,
        historicalSignificance: w.arSig,
        periodLabel: w.periodLabel
      }
    },
    presentInfo: {
      presentName: w.name,
      accessibility: "Publicly accessible exterior; check local visitor portal for interior ticketing.",
      openingHours: w.hours ?? "Seasonal visitor hours vary by site authority.",
      restorationStatus: "Actively monitored and conserved under national/international heritage frameworks.",
      visitorInfo: `Located in ${w.city}, ${w.country}.`,
      recentUpdates: "Included in the HeritageAR global atlas.",
      officialUrl: w.unescoUrl ?? w.wikiUrl ?? null
    },
    events: [
      {
        id: `ev-${w.id}-1`,
        title: w.eventTitle ?? `Construction & foundation of ${w.name}`,
        description: w.eventDesc ?? w.desc,
        startYear: w.startYear,
        endYear: w.endYear ?? w.startYear,
        datePrecision: "APPROX_CENTURY",
        periodLabel: w.periodLabel,
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_world"
      }
    ],
    claims: [
      {
        id: `cl-${w.id}-1`,
        text: w.claimText ?? w.sig,
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "unesco_world"
      }
    ],
    media: w.thumb ? [
      {
        id: `med-${w.id}-1`,
        type: "MODERN_PHOTOGRAPH",
        title: `${w.name} \u2014 Archival Plate`,
        description: w.desc,
        url: w.thumb,
        creator: "HeritageAR Archival Collection",
        sourceName: "HeritageAR Editorial Studio",
        sourceUrl: null,
        license: "Editorial demonstration asset",
        historicalDateText: w.dateText,
        attributionText: "HeritageAR Editorial Plate",
        verificationStatus: "VERIFIED"
      }
    ] : [],
    comparisons: []
  };
}
var WORLD_SEED_LOCATIONS = [
  // ─── EUROPE ──────────────────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-colosseum",
    slug: "colosseum",
    code: "EUR-001",
    name: "Colosseum (Flavian Amphitheatre)",
    trName: "Kolezyum",
    arName: "\u0627\u0644\u0643\u0648\u0644\u0648\u0633\u064A\u0648\u0645",
    altNames: ["Flavian Amphitheatre", "Colosseo"],
    city: "Rome",
    region: "Europe",
    country: "Italy",
    lat: 41.8902,
    lng: 12.4922,
    category: "archaeological-site",
    periodSlug: "roman",
    periodLabel: "Roman Empire",
    dateText: "70\u201380 CE",
    startYear: 70,
    endYear: 80,
    desc: "The largest ancient amphitheatre ever built, constructed in travertine, tuff, and brick-faced concrete under Vespasian and Titus for up to 50,000 spectators.",
    trDesc: "Vespasianus ve Titus d\xF6neminde traverten ve tu\u011Fladan in\u015Fa edilen, 50.000 ki\u015Filik d\xFCnyan\u0131n en b\xFCy\xFCk antik amfitiyatrosudur.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u062F\u0631\u062C \u0623\u062B\u0631\u064A \u0628\u064F\u0646\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645\u060C \u0634\u064F\u064A\u0651\u062F \u0641\u064A \u0639\u0647\u062F \u0641\u064A\u0633\u0628\u0627\u0633\u064A\u0627\u0646 \u0648\u062A\u064A\u062A\u0648\u0633 \u0644\u0627\u0633\u062A\u064A\u0639\u0627\u0628 \u0646\u062D\u0648 50 \u0623\u0644\u0641 \u0645\u062A\u0641\u0631\u062C.",
    sig: "Landmark achievement of Roman vaulted concrete engineering and urban public spectacle.",
    trSig: "Roma kemer ve beton m\xFChendisli\u011Finin en simgesel yap\u0131s\u0131d\u0131r.",
    arSig: "\u0625\u0646\u062C\u0627\u0632 \u0645\u0639\u0645\u0627\u0631\u064A \u0628\u0627\u0631\u0632 \u0641\u064A \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u0623\u0642\u0628\u064A\u0629 \u0627\u0644\u062E\u0631\u0633\u0627\u0646\u064A\u0629.",
    thumb: "/src/assets/images/colosseum_rome_italy_1797665102667.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Colosseum",
    unescoUrl: "https://whc.unesco.org/en/list/91/"
  }),
  makeWorldLoc({
    id: "loc-pantheon-rome",
    slug: "pantheon-rome",
    code: "EUR-002",
    name: "Pantheon",
    trName: "Panteon (Roma)",
    arName: "\u0627\u0644\u0628\u0627\u0646\u062B\u064A\u0648\u0646",
    city: "Rome",
    region: "Europe",
    country: "Italy",
    lat: 41.8986,
    lng: 12.4769,
    category: "church",
    periodSlug: "roman",
    periodLabel: "Roman Empire",
    dateText: "118\u2013125 CE",
    startYear: 118,
    endYear: 125,
    desc: "Rebuilt under Emperor Hadrian, featuring a 43.3-metre unreinforced concrete coffered dome crowned by an open central oculus.",
    trDesc: "\u0130mparator Hadrianus taraf\u0131ndan yeniden in\u015Fa edilen, 43,3 metre \xE7ap\u0131ndaki desteksiz beton kubbesiyle \xFCnl\xFC antik tap\u0131nakt\u0131r.",
    arDesc: "\u0623\u064F\u0639\u064A\u062F \u0628\u0646\u0627\u0624\u0647 \u0641\u064A \u0639\u0647\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u0647\u0627\u062F\u0631\u064A\u0627\u0646 \u0648\u064A\u062A\u0645\u064A\u0632 \u0628\u0623\u0643\u0628\u0631 \u0642\u0628\u0629 \u062E\u0631\u0633\u0627\u0646\u064A\u0629 \u063A\u064A\u0631 \u0645\u0633\u0644\u062D\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645.",
    sig: "Still holds the record for the world\u2019s largest unreinforced concrete dome.",
    trSig: "D\xFCnyan\u0131n h\xE2l\xE2 ayakta olan en b\xFCy\xFCk donat\u0131s\u0131z beton kubbesine sahiptir.",
    arSig: "\u0644\u0627 \u064A\u0632\u0627\u0644 \u064A\u062D\u062A\u0641\u0638 \u0628\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u064A\u0627\u0633\u064A \u0644\u0623\u0643\u0628\u0631 \u0642\u0628\u0629 \u062E\u0631\u0633\u0627\u0646\u064A\u0629 \u063A\u064A\u0631 \u0645\u0633\u0644\u062D\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Pantheon,_Rome"
  }),
  makeWorldLoc({
    id: "loc-acropolis",
    slug: "acropolis-of-athens",
    code: "EUR-003",
    name: "Acropolis & Parthenon",
    trName: "Atina Akropolisi ve Parthenon",
    arName: "\u0623\u0643\u0631\u0648\u0628\u0648\u0644\u064A\u0633 \u0623\u062B\u064A\u0646\u0627 \u0648\u0627\u0644\u0628\u0627\u0631\u062B\u064A\u0646\u0648\u0646",
    altNames: ["Parthenon", "Athena Nike"],
    city: "Athens",
    region: "Europe",
    country: "Greece",
    lat: 37.9715,
    lng: 23.7257,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Classical Greece",
    dateText: "447\u2013432 BCE",
    startYear: -447,
    endYear: -432,
    desc: "Ancient limestone citadel rising above Athens, crowned by the Doric marble Parthenon built under Pericles by Ictinus and Callicrates.",
    trDesc: "Atina \xFCzerinde y\xFCkselen antik kale; Perikles d\xF6neminde in\u015Fa edilen mermer Parthenon tap\u0131na\u011F\u0131yla tan\u0131n\u0131r.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0623\u062B\u0631\u064A\u0629 \u062A\u0639\u0644\u0648 \u0623\u062B\u064A\u0646\u0627 \u0648\u064A\u062A\u0648\u0633\u0637\u0647\u0627 \u0645\u0639\u0628\u062F \u0627\u0644\u0628\u0627\u0631\u062B\u064A\u0646\u0648\u0646 \u0627\u0644\u0631\u062E\u0627\u0645\u064A \u0627\u0644\u062F\u0648\u0631\u064A.",
    sig: "Foundational monument of Classical Greek architecture and civic identity.",
    trSig: "Klasik Yunan mimarisinin ve estetik oran anlay\u0131\u015F\u0131n\u0131n temel eseridir.",
    arSig: "\u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u064A\u0648\u0646\u0627\u0646\u064A\u0629 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629.",
    thumb: "/src/assets/images/acropolis_athens_greece_1797665800337.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Acropolis_of_Athens",
    unescoUrl: "https://whc.unesco.org/en/list/404/"
  }),
  makeWorldLoc({
    id: "loc-eiffel-tower",
    slug: "eiffel-tower",
    code: "EUR-004",
    name: "Eiffel Tower",
    trName: "Eyfel Kulesi",
    arName: "\u0628\u0631\u062C \u0625\u064A\u0641\u0644",
    altNames: ["Tour Eiffel"],
    city: "Paris",
    region: "Europe",
    country: "France",
    lat: 48.8584,
    lng: 2.2945,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "Industrial Era",
    dateText: "1887\u20131889 CE",
    startYear: 1887,
    endYear: 1889,
    desc: "Wrought-iron lattice tower rising 330 metres on the Champ de Mars, engineered by Gustave Eiffel\u2019s company for the 1889 Exposition Universelle.",
    trDesc: "1889 Paris D\xFCnya Fuar\u0131 i\xE7in in\u015Fa edilen 330 metre y\xFCksekli\u011Findeki d\xF6vme demir kafes kuledir.",
    arDesc: "\u0628\u0631\u062C \u0645\u0646 \u0627\u0644\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0637\u0627\u0648\u0639 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 330 \u0645\u062A\u0631\u0627\u064B \u0623\u064F\u0646\u0634\u0626 \u0644\u0645\u0639\u0631\u0636 \u0628\u0627\u0631\u064A\u0633 \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0639\u0627\u0645 1889.",
    sig: "Global emblem of 19th-century structural iron engineering and Parisian urban history.",
    trSig: "19. y\xFCzy\u0131l demir m\xFChendisli\u011Finin ve Paris\u2019in k\xFCresel simgesidir.",
    arSig: "\u0631\u0645\u0632 \u0639\u0627\u0644\u0645\u064A \u0644\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062D\u062F\u064A\u062F\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
    thumb: "/src/assets/images/eiffel_tower_paris_1797665799878.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Eiffel_Tower"
  }),
  makeWorldLoc({
    id: "loc-notre-dame",
    slug: "notre-dame-de-paris",
    code: "EUR-005",
    name: "Notre-Dame de Paris",
    trName: "Notre-Dame Katedrali",
    arName: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0646\u0648\u062A\u0631\u062F\u0627\u0645 \u062F\u0648 \u0628\u0627\u0631\u064A",
    city: "Paris",
    region: "Europe",
    country: "France",
    lat: 48.853,
    lng: 2.3499,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "French Gothic",
    dateText: "1163\u20131345 CE",
    startYear: 1163,
    endYear: 1345,
    desc: "Landmark French Gothic cathedral on the \xCEle de la Cit\xE9 celebrated for its flying buttresses, rose windows, and ribbed vaults.",
    trDesc: "\xCEle de la Cit\xE9 adas\u0131nda yer alan, u\xE7an payandalar\u0131 ve g\xFCl pencereleriyle \xFCnl\xFC Gotik katedraldir.",
    arDesc: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0642\u0648\u0637\u064A\u0629 \u0641\u0631\u0646\u0633\u064A\u0629 \u0634\u0647\u064A\u0631\u0629 \u0628\u0623\u0642\u0648\u0627\u0633\u0647\u0627 \u0627\u0644\u0637\u0627\u0626\u0631\u0629 \u0648\u0646\u0648\u0627\u0641\u0630\u0647\u0627 \u0627\u0644\u0648\u0631\u062F\u064A\u0629 \u0639\u0644\u0649 \u0636\u0641\u0629 \u0627\u0644\u0633\u064A\u0646.",
    sig: "Masterwork of High Gothic engineering, meticulously restored after the 2019 fire.",
    trSig: "Gotik mimarinin ba\u015Fyap\u0131t\u0131 olup 2019 yang\u0131n\u0131n\u0131n ard\u0131ndan restore edilmi\u015Ftir.",
    arSig: "\u062A\u062D\u0641\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0648\u0637\u064A\u0629 \u0627\u0644\u062A\u064A \u0623\u064F\u0639\u064A\u062F \u062A\u0631\u0645\u064A\u0645\u0647\u0627 \u0628\u0639\u062F \u062D\u0631\u064A\u0642 \u0639\u0627\u0645 2019.",
    wikiUrl: "https://en.wikipedia.org/wiki/Notre-Dame_de_Paris"
  }),
  makeWorldLoc({
    id: "loc-alhambra",
    slug: "alhambra-granada",
    code: "EUR-006",
    name: "Alhambra",
    trName: "Elhamra Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0627\u0644\u062D\u0645\u0631\u0627\u0621",
    altNames: ["Al-Hamra"],
    city: "Granada",
    region: "Europe",
    country: "Spain",
    lat: 37.1761,
    lng: -3.5881,
    category: "palace",
    periodSlug: "medieval",
    periodLabel: "Nasrid Dynasty",
    dateText: "1238\u20131358 CE",
    startYear: 1238,
    endYear: 1358,
    desc: "Hilltop Nasrid palace and fortress complex famed for carved stucco muqarnas, tiled courtyards, and the Court of the Lions.",
    trDesc: "Nasridiler d\xF6neminden kalma, oyma al\xE7\u0131 mukarnaslar\u0131 ve Aslanl\u0131 Avlusu ile \xFCnl\xFC saray ve kale kompleksidir.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0642\u0635\u0648\u0631 \u0648\u062D\u0635\u0648\u0646 \u0623\u0646\u062F\u0644\u0633\u064A \u0646\u0635\u0631\u0651\u064A \u064A\u0634\u062A\u0647\u0631 \u0628\u0627\u0644\u0645\u0642\u0631\u0646\u0635\u0627\u062A \u0627\u0644\u062C\u0635\u064A\u0629 \u0648\u0628\u0647\u0648 \u0627\u0644\u0633\u0628\u0627\u0639.",
    sig: "Apex of Andalusian-Islamic palace architecture and hydraulic garden design.",
    trSig: "End\xFCl\xFCs \u0130slam saray mimarisinin ve su bah\xE7esi sanat\u0131n\u0131n zirvesidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0623\u0646\u062F\u0644\u0633\u064A\u0629 \u0648\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062D\u062F\u0627\u0626\u0642 \u0627\u0644\u0645\u0627\u0626\u064A\u0629.",
    thumb: "/src/assets/images/alhambra_granada_spain_1797665800878.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Alhambra",
    unescoUrl: "https://whc.unesco.org/en/list/314/"
  }),
  makeWorldLoc({
    id: "loc-sagrada-familia",
    slug: "sagrada-familia",
    code: "EUR-007",
    name: "Sagrada Fam\xEDlia",
    trName: "Sagrada Fam\xEDlia",
    arName: "\u0633\u0627\u063A\u0631\u0627\u062F\u0627 \u0641\u0627\u0645\u064A\u0644\u064A\u0627",
    city: "Barcelona",
    region: "Europe",
    country: "Spain",
    lat: 41.4036,
    lng: 2.1744,
    category: "church",
    periodSlug: "modern",
    periodLabel: "Catalan Modernism",
    dateText: "1882\u2013ongoing",
    startYear: 1882,
    desc: "Monumental basilica designed by Antoni Gaud\xED combining Gothic structural logic with biomorphic parabolic vaults and towering spires.",
    trDesc: "Antoni Gaud\xED taraf\u0131ndan tasarlanan, do\u011Fadan ilham alan hiperbolik tonozlara sahip an\u0131tsal bazilikad\u0131r.",
    arDesc: "\u0643\u0646\u064A\u0633\u0629 \u0636\u062E\u0645\u0629 \u0635\u0645\u0645\u0647\u0627 \u0623\u0646\u0637\u0648\u0646\u064A \u063A\u0627\u0648\u062F\u064A \u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0642\u0648\u0637\u064A\u0629 \u0648\u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062D\u064A\u0648\u064A\u0629.",
    sig: "Most celebrated work of Catalan Modernism and long-span masonry experimentation.",
    trSig: "Katalan Modernizminin en \xFCnl\xFC ve uzun s\xFCren mimari projesidir.",
    arSig: "\u0623\u0634\u0647\u0631 \u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u062D\u062F\u0627\u062B\u0629 \u0627\u0644\u0643\u0627\u062A\u0627\u0644\u0648\u0646\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sagrada_Fam%C3%ADlia",
    unescoUrl: "https://whc.unesco.org/en/list/320/"
  }),
  makeWorldLoc({
    id: "loc-stonehenge",
    slug: "stonehenge",
    code: "EUR-008",
    name: "Stonehenge",
    trName: "Stonehenge",
    arName: "\u0633\u062A\u0648\u0646\u0647\u0646\u062C",
    city: "Wiltshire",
    region: "Europe",
    country: "United Kingdom",
    lat: 51.1789,
    lng: -1.8262,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Neolithic / Bronze Age",
    dateText: "c. 3000\u20132000 BCE",
    startYear: -3e3,
    endYear: -2e3,
    desc: "Prehistoric ring of standing sarsen trilithons and Welsh bluestones aligned with the summer and winter solstice sunrise axes.",
    trDesc: "G\xFCnd\xF6n\xFCm\xFC eksenlerine g\xF6re hizalanm\u0131\u015F tarih\xF6ncesi dikili ta\u015F \xE7emberidir.",
    arDesc: "\u062F\u0627\u0626\u0631\u0629 \u062D\u062C\u0631\u064A\u0629 \u0645\u0646 \u0639\u0635\u0648\u0631 \u0645\u0627 \u0642\u0628\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u062A\u0635\u0637\u0641 \u0645\u0639 \u0634\u0631\u0648\u0642 \u0627\u0644\u0634\u0645\u0633 \u0641\u064A \u0627\u0644\u0627\u0646\u0642\u0644\u0627\u0628 \u0627\u0644\u0635\u064A\u0641\u064A \u0648\u0627\u0644\u0634\u062A\u0648\u064A.",
    sig: "Iconic European megalithic monument reflecting prehistoric astronomical knowledge.",
    trSig: "Tarih\xF6ncesi astronomi ve m\xFChendislik bilgisinin en tan\u0131nm\u0131\u015F megalit an\u0131t\u0131d\u0131r.",
    arSig: "\u0623\u0628\u0631\u0632 \u0646\u0635\u0628 \u0635\u062E\u0631\u064A \u0645\u064A\u063A\u0627\u0644\u064A\u062B\u064A \u0641\u064A \u0623\u0648\u0631\u0648\u0628\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Stonehenge",
    unescoUrl: "https://whc.unesco.org/en/list/373/"
  }),
  makeWorldLoc({
    id: "loc-tower-of-london",
    slug: "tower-of-london",
    code: "EUR-009",
    name: "Tower of London",
    trName: "Londra Kulesi",
    arName: "\u0628\u0631\u062C \u0644\u0646\u062F\u0646",
    city: "London",
    region: "Europe",
    country: "United Kingdom",
    lat: 51.5081,
    lng: -0.0759,
    category: "fortress",
    periodSlug: "medieval",
    periodLabel: "Norman / Medieval",
    dateText: "1078 CE",
    startYear: 1078,
    desc: "Royal fortress on the north bank of the River Thames founded by William the Conqueror around the stone White Tower keep.",
    trDesc: "I. William taraf\u0131ndan Thames Nehri k\u0131y\u0131s\u0131nda kurulan, Beyaz Kule \xE7evresindeki kraliyet kalesidir.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0645\u0644\u0643\u064A\u0629 \u0639\u0644\u0649 \u0636\u0641\u0629 \u0646\u0647\u0631 \u0627\u0644\u062A\u0627\u064A\u0645\u0632 \u0623\u0633\u0633\u0647\u0627 \u0648\u064A\u0644\u064A\u0627\u0645 \u0627\u0644\u0641\u0627\u062A\u062D \u062D\u0648\u0644 \u0627\u0644\u0628\u0631\u062C \u0627\u0644\u0623\u0628\u064A\u0636.",
    sig: "Nearly a millennium of English royal, military, and administrative history preserved intact.",
    trSig: "\u0130ngiliz tarihinin bin y\u0131la yak\u0131n kraliyet ve savunma haf\u0131zas\u0131n\u0131 bar\u0131nd\u0131r\u0131r.",
    arSig: "\u064A\u062E\u062A\u0632\u0646 \u0642\u0631\u0627\u0628\u0629 \u0623\u0644\u0641 \u0639\u0627\u0645 \u0645\u0646 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u0644\u0643\u064A \u0648\u0627\u0644\u0639\u0633\u0643\u0631\u064A \u0641\u064A \u0625\u0646\u062C\u0644\u062A\u0631\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Tower_of_London",
    unescoUrl: "https://whc.unesco.org/en/list/488/"
  }),
  makeWorldLoc({
    id: "loc-charles-bridge",
    slug: "charles-bridge-prague",
    code: "EUR-010",
    name: "Charles Bridge",
    trName: "Karl K\xF6pr\xFCs\xFC",
    arName: "\u062C\u0633\u0631 \u062A\u0634\u0627\u0631\u0644\u0632",
    altNames: ["Karl\u016Fv most"],
    city: "Prague",
    region: "Europe",
    country: "Czechia",
    lat: 50.0865,
    lng: 14.4114,
    category: "bridge",
    periodSlug: "medieval",
    periodLabel: "Late Medieval",
    dateText: "1357\u20131402 CE",
    startYear: 1357,
    endYear: 1402,
    desc: "Stone Gothic arch bridge spanning the Vltava River, fortified by bridge towers and lined with thirty Baroque statues.",
    trDesc: "Vltava Nehri \xFCzerindeki Gotik ta\u015F k\xF6pr\xFC; kuleleri ve otuz Barok heykeliyle \xFCnl\xFCd\xFCr.",
    arDesc: "\u062C\u0633\u0631 \u062D\u062C\u0631\u064A \u0642\u0648\u0637\u064A \u064A\u0645\u062A\u062F \u0641\u0648\u0642 \u0646\u0647\u0631 \u0641\u0644\u062A\u0627\u0641\u0627 \u0648\u062A\u0632\u064A\u0646\u0647 \u062B\u0644\u0627\u062B\u0648\u0646 \u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u0627\u0631\u0648\u0643\u064A\u0629.",
    sig: "Vital medieval trade link connecting Prague Castle and the Old Town.",
    trSig: "Prag Kalesi ile Eski \u015Eehir\u2019i ba\u011Flayan orta\xE7a\u011F ticaret aks\u0131d\u0131r.",
    arSig: "\u062D\u0644\u0642\u0629 \u0648\u0635\u0644 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0628\u064A\u0646 \u0642\u0644\u0639\u0629 \u0628\u0631\u0627\u063A \u0648\u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Charles_Bridge"
  }),
  makeWorldLoc({
    id: "loc-brandenburg-gate",
    slug: "brandenburg-gate",
    code: "EUR-011",
    name: "Brandenburg Gate",
    trName: "Brandenburg Kap\u0131s\u0131",
    arName: "\u0628\u0648\u0627\u0628\u0629 \u0628\u0631\u0627\u0646\u062F\u0646\u0628\u0648\u0631\u063A",
    city: "Berlin",
    region: "Europe",
    country: "Germany",
    lat: 52.5163,
    lng: 13.3777,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "Neoclassical",
    dateText: "1788\u20131791 CE",
    startYear: 1788,
    endYear: 1791,
    desc: "18th-century neoclassical monument modeled on the Propylaea of the Acropolis and crowned by the Quadriga sculpture.",
    trDesc: "Akropolis\u2019in Propylaea yap\u0131s\u0131ndan esinlenerek in\u015Fa edilmi\u015F neoklasik zafer ve bar\u0131\u015F kap\u0131s\u0131d\u0131r.",
    arDesc: "\u0628\u0648\u0627\u0628\u0629 \u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u062C\u062F\u064A\u062F\u0629 \u0645\u0646 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062B\u0627\u0645\u0646 \u0639\u0634\u0631 \u062A\u062A\u0648\u062C\u0647\u0627 \u0639\u0631\u0628\u0629 \u0627\u0644\u0643\u0648\u0627\u062F\u0631\u064A\u063A\u0627.",
    sig: "Powerful symbol of European division during the Cold War and subsequent reunification.",
    trSig: "Avrupa\u2019n\u0131n b\xF6l\xFCnm\xFC\u015Fl\xFC\u011F\xFCn\xFCn ve yeniden birle\u015Fmesinin tarihsel simgesidir.",
    arSig: "\u0631\u0645\u0632 \u062A\u0627\u0631\u064A\u062E\u064A \u0644\u062A\u0648\u062D\u064A\u062F \u0623\u0644\u0645\u0627\u0646\u064A\u0627 \u0648\u0623\u0648\u0631\u0648\u0628\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Brandenburg_Gate"
  }),
  makeWorldLoc({
    id: "loc-neuschwanstein",
    slug: "neuschwanstein-castle",
    code: "EUR-012",
    name: "Neuschwanstein Castle",
    trName: "Neuschwanstein \u015Eatosu",
    arName: "\u0642\u0644\u0639\u0629 \u0646\u0648\u064A\u0634\u0641\u0627\u0646\u0634\u062A\u0627\u064A\u0646",
    city: "Schwangau",
    region: "Europe",
    country: "Germany",
    lat: 47.5576,
    lng: 10.7498,
    category: "palace",
    periodSlug: "modern",
    periodLabel: "19th-Century Historicism",
    dateText: "1869\u20131886 CE",
    startYear: 1869,
    endYear: 1886,
    desc: "Romanesque Revival hilltop palace commissioned by King Ludwig II of Bavaria above the Alpine valley.",
    trDesc: "Bavyera Kral\u0131 II. Ludwig taraf\u0131ndan Alplerde yapt\u0131r\u0131lan Romanesk Uyan\u0131\u015F tarz\u0131 \u015Fatodur.",
    arDesc: "\u0642\u0635\u0631 \u062C\u0628\u0644\u064A \u0628\u0646\u064A \u0628\u0623\u0645\u0631 \u0627\u0644\u0645\u0644\u0643 \u0644\u0648\u062F\u0641\u064A\u063A \u0627\u0644\u062B\u0627\u0646\u064A \u0641\u064A \u062C\u0628\u0627\u0644 \u0627\u0644\u0623\u0644\u0628 \u0627\u0644\u0628\u0627\u0641\u0627\u0631\u064A\u0629.",
    sig: "Defining monument of 19th-century European Romantic historicism.",
    trSig: "19. y\xFCzy\u0131l Avrupa Romantik mimarisinin en bilinen \xF6rne\u011Fidir.",
    arSig: "\u0645\u0639\u0644\u0645 \u0628\u0627\u0631\u0632 \u0644\u0644\u062D\u0631\u0643\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u0633\u064A\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
    wikiUrl: "https://en.wikipedia.org/wiki/Neuschwanstein_Castle"
  }),
  // ─── MIDDLE EAST & NORTH AFRICA ──────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-giza-pyramids",
    slug: "great-pyramids-of-giza",
    code: "MENA-001",
    name: "Great Pyramids of Giza",
    trName: "Gize Piramitleri",
    arName: "\u0623\u0647\u0631\u0627\u0645\u0627\u062A \u0627\u0644\u062C\u064A\u0632\u0629",
    altNames: ["Pyramid of Khufu", "Great Pyramid", "Giza Necropolis"],
    city: "Giza",
    region: "Middle East & North Africa",
    country: "Egypt",
    lat: 29.9792,
    lng: 31.1342,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "Old Kingdom Egypt",
    dateText: "c. 2600\u20132500 BCE",
    startYear: -2600,
    endYear: -2500,
    desc: "Fourth Dynasty royal funerary complex of Khufu, Khafre, and Menkaure alongside the Great Sphinx on the limestone plateau west of the Nile.",
    trDesc: "Nil\u2019in bat\u0131s\u0131nda Keops, Kefren ve Mikerinos piramitleri ile B\xFCy\xFCk Sfenks\u2019ten olu\u015Fan IV. Hanedan nekropol\xFCd\xFCr.",
    arDesc: "\u0645\u062C\u0645\u0639 \u062C\u0646\u0627\u0626\u0632\u064A \u0645\u0644\u0643\u064A \u0645\u0646 \u0627\u0644\u0623\u0633\u0631\u0629 \u0627\u0644\u0631\u0627\u0628\u0639\u0629 \u064A\u0636\u0645 \u0623\u0647\u0631\u0627\u0645\u0627\u062A \u062E\u0648\u0641\u0648 \u0648\u062E\u0641\u0631\u0639 \u0648\u0645\u0646\u0642\u0631\u0639 \u0648\u0623\u0628\u0648 \u0627\u0644\u0647\u0648\u0644.",
    sig: "Oldest of the Seven Wonders of the Ancient World and largely intact for over 4,500 years.",
    trSig: "Antik D\xFCnyan\u0131n Yedi Harikas\u0131\u2019ndan g\xFCn\xFCm\xFCze ula\u015Fan tek yap\u0131d\u0131r.",
    arSig: "\u0627\u0644\u0623\u062B\u0631 \u0627\u0644\u0648\u062D\u064A\u062F \u0627\u0644\u0628\u0627\u0642\u064A \u0645\u0646 \u0639\u062C\u0627\u0626\u0628 \u0627\u0644\u062F\u0646\u064A\u0627 \u0627\u0644\u0633\u0628\u0639 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    thumb: "/src/assets/images/great_pyramids_giza_1797665102243.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Giza_pyramid_complex",
    unescoUrl: "https://whc.unesco.org/en/list/86/"
  }),
  makeWorldLoc({
    id: "loc-karnak",
    slug: "karnak-temple",
    code: "MENA-002",
    name: "Karnak Temple Complex",
    trName: "Karnak Tap\u0131na\u011F\u0131",
    arName: "\u0645\u0639\u0628\u062F \u0627\u0644\u0643\u0631\u0646\u0643",
    city: "Luxor",
    region: "Middle East & North Africa",
    country: "Egypt",
    lat: 25.7188,
    lng: 32.6573,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "New Kingdom Egypt",
    dateText: "c. 2055 BCE \u2013 100 CE",
    startYear: -2055,
    endYear: 100,
    desc: "Vast network of pylons, obelisks, sanctuaries, and the Great Hypostyle Hall with 134 massive sandstone columns.",
    trDesc: "134 dev s\xFCtunlu B\xFCy\xFCk Hipostil Salonu, dikilita\u015Flar\u0131 ve pilonlar\u0131yla antik M\u0131s\u0131r\u2019\u0131n en b\xFCy\xFCk tap\u0131nak alan\u0131d\u0131r.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u062C\u0645\u0639 \u0645\u0639\u0627\u0628\u062F \u0641\u064A \u0645\u0635\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0648\u064A\u0636\u0645 \u0628\u0647\u0648 \u0627\u0644\u0623\u0639\u0645\u062F\u0629 \u0627\u0644\u0639\u0638\u064A\u0645 \u0630\u0648 134 \u0639\u0645\u0648\u062F\u0627\u064B.",
    sig: "Built continuously over two millennia as the primary religious center of ancient Thebes.",
    trSig: "\u0130ki bin y\u0131l boyunca b\xFCy\xFCyen antik Teb\u2019in ba\u015F dini merkeziydi.",
    arSig: "\u0628\u064F\u0646\u064A \u0648\u062A\u0648\u0633\u0639 \u0639\u0644\u0649 \u0645\u062F\u0649 \u0623\u0644\u0641\u064A \u0639\u0627\u0645 \u0643\u0645\u0631\u0643\u0632 \u062F\u064A\u0646\u064A \u0631\u0626\u064A\u0633\u064A \u0644\u0637\u064A\u0628\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Karnak",
    unescoUrl: "https://whc.unesco.org/en/list/87/"
  }),
  makeWorldLoc({
    id: "loc-petra",
    slug: "petra-al-khazneh",
    code: "MENA-003",
    name: "Petra (Al-Khazneh)",
    trName: "Petra Antik Kenti",
    arName: "\u0627\u0644\u0628\u062A\u0631\u0627\u0621 (\u0627\u0644\u062E\u0632\u0646\u0629)",
    altNames: ["The Treasury", "Rose City", "Al-Khazneh"],
    city: "Ma\u2019an",
    region: "Middle East & North Africa",
    country: "Jordan",
    lat: 30.3285,
    lng: 35.4444,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Nabataean Kingdom",
    dateText: "c. 1st century CE",
    startYear: -100,
    endYear: 100,
    desc: "Nabataean capital carved directly into rose-red sandstone cliffs, entered through the narrow Siq gorge and fronted by Al-Khazneh.",
    trDesc: "Nebatiler taraf\u0131ndan pembe kumta\u015F\u0131 kayal\u0131klara oyulmu\u015F, Siq kanyonunun ucundaki El-Hazne cephesiyle \xFCnl\xFC antik ba\u015Fkenttir.",
    arDesc: "\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0623\u0646\u0628\u0627\u0637 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0635\u062E\u0631 \u0627\u0644\u0648\u0631\u062F\u064A \u0648\u062A\u0634\u062A\u0647\u0631 \u0628\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u062E\u0632\u0646\u0629 \u0641\u064A \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0633\u064A\u0642.",
    sig: "Masterpiece of rock-cut Hellenistic-Nabataean masonry and desert water-harvesting engineering.",
    trSig: "Kaya oymac\u0131l\u0131\u011F\u0131 ve \xE7\xF6l su m\xFChendisli\u011Finin ola\u011Fan\xFCst\xFC bir \xF6rne\u011Fidir.",
    arSig: "\u062A\u062D\u0641\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0646\u0628\u0637\u064A\u0629 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0635\u062E\u0631 \u0648\u0647\u0646\u062F\u0633\u0629 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u0635\u062D\u0631\u0627\u0648\u064A\u0629.",
    thumb: "/src/assets/images/petra_treasury_jordan_1797665102804.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Petra",
    unescoUrl: "https://whc.unesco.org/en/list/326/"
  }),
  makeWorldLoc({
    id: "loc-dome-of-the-rock",
    slug: "dome-of-the-rock",
    code: "MENA-004",
    name: "Dome of the Rock",
    trName: "Kubbet\xFC\u2019s-Sahre",
    arName: "\u0642\u0628\u0629 \u0627\u0644\u0635\u062E\u0631\u0629",
    city: "Jerusalem",
    region: "Middle East & North Africa",
    country: "Jerusalem",
    lat: 31.7781,
    lng: 35.2354,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Umayyad Era",
    dateText: "691\u2013692 CE",
    startYear: 691,
    endYear: 692,
    desc: "Octagonal Umayyad shrine clad in geometric mosaics and topped by a gilded dome, inspired by Byzantine centrally planned sanctuaries.",
    trDesc: "Emevi Halifesi Abd\xFClmelik taraf\u0131ndan 691 y\u0131l\u0131nda yapt\u0131r\u0131lan sekizgen planl\u0131 ve alt\u0131n kubbeli yap\u0131d\u0131r.",
    arDesc: "\u0628\u0646\u0627\u0621 \u0623\u0645\u0648\u064A \u0645\u062B\u0645\u0646 \u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u062A\u0639\u0644\u0648\u0647 \u0642\u0628\u0629 \u0630\u0647\u0628\u064A\u0629\u060C \u064A\u064F\u0639\u062F \u0645\u0646 \u0623\u0642\u062F\u0645 \u0627\u0644\u0635\u0631\u0648\u062D \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629 \u0627\u0644\u0642\u0627\u0626\u0645\u0629.",
    sig: "Oldest extant monumental work of Islamic architecture.",
    trSig: "G\xFCn\xFCm\xFCze ula\u015Fan en eski an\u0131tsal \u0130slam mimarisi eseridir.",
    arSig: "\u0623\u0642\u062F\u0645 \u0645\u0639\u0644\u0645 \u0645\u0639\u0645\u0627\u0631\u064A \u0625\u0633\u0644\u0627\u0645\u064A \u0642\u0627\u0626\u0645 \u062D\u062A\u0649 \u0627\u0644\u064A\u0648\u0645.",
    wikiUrl: "https://en.wikipedia.org/wiki/Dome_of_the_Rock"
  }),
  makeWorldLoc({
    id: "loc-baalbek",
    slug: "baalbek-temple",
    code: "MENA-005",
    name: "Temple Complex of Baalbek",
    trName: "Baalbek Tap\u0131naklar\u0131",
    arName: "\u0645\u0639\u0627\u0628\u062F \u0628\u0639\u0644\u0628\u0643",
    historicalNames: ["Heliopolis"],
    city: "Baalbek",
    region: "Middle East & North Africa",
    country: "Lebanon",
    lat: 34.0069,
    lng: 36.2038,
    category: "archaeological-site",
    periodSlug: "roman",
    periodLabel: "Roman Empire",
    dateText: "1st\u20133rd century CE",
    startYear: 1,
    endYear: 250,
    desc: "Colossal Roman sanctuaries of Jupiter and Bacchus incorporating some of the largest carved monolith stone blocks in antiquity.",
    trDesc: "Antik \xE7a\u011F\u0131n en b\xFCy\xFCk yekpare ta\u015F bloklar\u0131n\u0131 bar\u0131nd\u0131ran J\xFCpiter ve Bak\xFCs tap\u0131nak kompleksidir.",
    arDesc: "\u0645\u0639\u0627\u0628\u062F \u062C\u0648\u0628\u064A\u062A\u0631 \u0648\u0628\u0627\u062E\u0648\u0633 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0636\u0645 \u0623\u0636\u062E\u0645 \u0627\u0644\u0643\u062A\u0644 \u0627\u0644\u062D\u062C\u0631\u064A\u0629 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    sig: "Peak scale of imperial Roman sanctuary engineering in the eastern Mediterranean.",
    trSig: "Do\u011Fu Akdeniz\u2019deki Roma tap\u0131nak mimarisinin en b\xFCy\xFCk \xF6l\xE7ekli \xF6rne\u011Fidir.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u0639\u0627\u0628\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0634\u0631\u0642 \u0627\u0644\u0645\u062A\u0648\u0633\u0637.",
    wikiUrl: "https://en.wikipedia.org/wiki/Baalbek",
    unescoUrl: "https://whc.unesco.org/en/list/294/"
  }),
  makeWorldLoc({
    id: "loc-persepolis",
    slug: "persepolis",
    code: "MENA-006",
    name: "Persepolis",
    trName: "Persepolis",
    arName: "\u0628\u0631\u0633\u0628\u0648\u0644\u064A\u0633 (\u062A\u062E\u062A \u062C\u0645\u0634\u064A\u062F)",
    city: "Marvdasht",
    region: "Middle East & North Africa",
    country: "Iran",
    lat: 29.9352,
    lng: 52.8916,
    category: "palace",
    periodSlug: "ancient",
    periodLabel: "Achaemenid Empire",
    dateText: "c. 515\u2013330 BCE",
    startYear: -515,
    endYear: -330,
    desc: "Ceremonial capital of Darius I and Xerxes, terraced with monumental staircases, winged bulls, and bas-relief processions.",
    trDesc: "I. Darius taraf\u0131ndan kurulan Ahameni\u015F \u0130mparatorlu\u011Fu\u2019nun t\xF6rensel ba\u015Fkenti ve kabartmal\u0131 saray teras\u0131d\u0131r.",
    arDesc: "\u0627\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0627\u062D\u062A\u0641\u0627\u0644\u064A\u0629 \u0644\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u0623\u062E\u0645\u064A\u0646\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0634\u062A\u0647\u0631 \u0628\u0646\u0642\u0648\u0634\u0647\u0627 \u0627\u0644\u0628\u0627\u0631\u0632\u0629 \u0648\u062F\u0631\u062C\u0627\u062A\u0647\u0627 \u0627\u0644\u062D\u062C\u0631\u064A\u0629.",
    sig: "Unparalleled visual archive of ancient Near Eastern diplomacy and craftsmanship.",
    trSig: "Antik Yak\u0131n Do\u011Fu diplomasisi ve ta\u015F i\u015F\xE7ili\u011Finin e\u015Fsiz g\xF6rsel ar\u015Fividir.",
    arSig: "\u0623\u0631\u0634\u064A\u0641 \u0628\u0635\u0631\u064A \u0641\u0631\u064A\u062F \u0644\u0644\u0641\u0646 \u0648\u0627\u0644\u062F\u0628\u0644\u0648\u0645\u0627\u0633\u064A\u0629 \u0641\u064A \u0627\u0644\u0634\u0631\u0642 \u0627\u0644\u0623\u062F\u0646\u0649 \u0627\u0644\u0642\u062F\u064A\u0645.",
    wikiUrl: "https://en.wikipedia.org/wiki/Persepolis",
    unescoUrl: "https://whc.unesco.org/en/list/114/"
  }),
  makeWorldLoc({
    id: "loc-kairouan",
    slug: "great-mosque-of-kairouan",
    code: "MENA-007",
    name: "Great Mosque of Kairouan",
    trName: "Kayrevan Ulu Camii",
    arName: "\u062C\u0627\u0645\u0639 \u0627\u0644\u0642\u064A\u0631\u0648\u0627\u0646 \u0627\u0644\u0643\u0628\u064A\u0631",
    city: "Kairouan",
    region: "Middle East & North Africa",
    country: "Tunisia",
    lat: 35.6815,
    lng: 10.1038,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Aghlabid Era",
    dateText: "670 / 836 CE",
    startYear: 670,
    endYear: 836,
    desc: "Fortress-like North African congregational mosque featuring a massive square minaret and over 400 antique columns.",
    trDesc: "Kuzey Afrika\u2019n\u0131n en eski camilerinden biri olup kare minaresi ve y\xFCzlerce antik s\xFCtunuyla \xFCnl\xFCd\xFCr.",
    arDesc: "\u0645\u0646 \u0623\u0642\u062F\u0645 \u0648\u0623\u0639\u0638\u0645 \u0627\u0644\u0645\u0633\u0627\u062C\u062F \u0641\u064A \u0634\u0645\u0627\u0644 \u0625\u0641\u0631\u064A\u0642\u064A\u0627 \u0628\u0645\u0626\u0630\u0646\u062A\u0647 \u0627\u0644\u0645\u0631\u0628\u0639\u0629 \u0648\u0623\u0643\u062B\u0631 \u0645\u0646 400 \u0639\u0645\u0648\u062F.",
    sig: "Architectural prototype for mosque design across the Maghreb and Al-Andalus.",
    trSig: "Ma\u011Frip ve End\xFCl\xFCs cami mimarisinin temel prototipi kabul edilir.",
    arSig: "\u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0644\u0645\u0633\u0627\u062C\u062F \u0627\u0644\u0645\u063A\u0631\u0628 \u0648\u0627\u0644\u0623\u0646\u062F\u0644\u0633.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Mosque_of_Kairouan",
    unescoUrl: "https://whc.unesco.org/en/list/499/"
  }),
  makeWorldLoc({
    id: "loc-ait-benhaddou",
    slug: "ait-benhaddou",
    code: "MENA-008",
    name: "Ksar of A\xEFt Benhaddou",
    trName: "A\xEFt Benhaddou Kasbah\u0131",
    arName: "\u0642\u0635\u0631 \u0622\u064A\u062A \u0628\u0646 \u062D\u062F\u0648",
    city: "Ouarzazate",
    region: "Middle East & North Africa",
    country: "Morocco",
    lat: 31.047,
    lng: -7.1319,
    category: "fortress",
    periodSlug: "medieval",
    periodLabel: "Trans-Saharan Caravan Era",
    dateText: "c. 11th\u201317th century CE",
    startYear: 1050,
    desc: "Fortified earthen-clay village (ksar) rising above the Ounila River along the historic caravan route between the Sahara and Marrakech.",
    trDesc: "Sahra ile Marake\u015F aras\u0131ndaki kervan yolu \xFCzerinde kerpi\xE7ten in\u015Fa edilmi\u015F m\xFCstahkem kasaba.",
    arDesc: "\u0642\u0631\u064A\u0629 \u0645\u062D\u0635\u0646\u0629 \u0645\u0628\u0646\u064A\u0629 \u0628\u0627\u0644\u0637\u064A\u0646 \u0627\u0644\u0645\u062F\u0643\u0648\u0643 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u0627\u0644\u0642\u0648\u0627\u0641\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A \u0646\u062D\u0648 \u0645\u0631\u0627\u0643\u0634.",
    sig: "Exemplary southern Moroccan earthen architecture adapted to arid climates.",
    trSig: "G\xFCney Fas toprak mimarisinin en iyi korunmu\u015F \xF6rneklerindendir.",
    arSig: "\u0646\u0645\u0648\u0630\u062C \u0641\u0631\u064A\u062F \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0637\u064A\u0646 \u0641\u064A \u062C\u0646\u0648\u0628 \u0627\u0644\u0645\u063A\u0631\u0628.",
    wikiUrl: "https://en.wikipedia.org/wiki/A%C3%AFt_Benhaddou",
    unescoUrl: "https://whc.unesco.org/en/list/444/"
  }),
  // ─── ASIA & PACIFIC ──────────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-taj-mahal",
    slug: "taj-mahal",
    code: "ASIA-001",
    name: "Taj Mahal",
    trName: "Tac Mahal",
    arName: "\u062A\u0627\u062C \u0645\u062D\u0644",
    city: "Agra",
    region: "Asia & Pacific",
    country: "India",
    lat: 27.1751,
    lng: 78.0421,
    category: "monument",
    periodSlug: "early-modern",
    periodLabel: "Mughal Empire",
    dateText: "1632\u20131653 CE",
    startYear: 1632,
    endYear: 1653,
    desc: "Ivory-white marble mausoleum commissioned by Emperor Shah Jahan for Mumtaz Mahal, centered in a symmetrical charbagh garden along the Yamuna River.",
    trDesc: "\u015Eah Cihan taraf\u0131ndan M\xFCmtaz Mahal i\xE7in beyaz mermerden yapt\u0131r\u0131lan simetrik t\xFCrbe ve bah\xE7e kompleksidir.",
    arDesc: "\u0636\u0631\u064A\u062D \u0645\u0646 \u0627\u0644\u0631\u062E\u0627\u0645 \u0627\u0644\u0623\u0628\u064A\u0636 \u0628\u0646\u0627\u0647 \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u0634\u0627\u0647 \u062C\u0647\u0627\u0646 \u0648\u0633\u0637 \u062D\u062F\u064A\u0642\u0629 \u0645\u062A\u0646\u0627\u0638\u0631\u0629 \u0639\u0644\u0649 \u0646\u0647\u0631 \u064A\u0627\u0645\u0648\u0646\u0627.",
    sig: "Pinnacle of Mughal architecture synthesizing Persian, Islamic, and Indian craft traditions.",
    trSig: "Bab\xFCr mimarisinin ve mermer kakma sanat\u0131n\u0131n en y\xFCksek \xF6rne\u011Fidir.",
    arSig: "\u0642\u0645\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0645\u063A\u0648\u0644\u064A\u0629 \u0627\u0644\u0647\u0646\u062F\u064A\u0629 \u0648\u062A\u0646\u0627\u0638\u0631\u0647\u0627 \u0627\u0644\u0647\u0646\u062F\u0633\u064A.",
    thumb: "/src/assets/images/taj_mahal_india_1797665103996.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Taj_Mahal",
    unescoUrl: "https://whc.unesco.org/en/list/252/"
  }),
  makeWorldLoc({
    id: "loc-red-fort",
    slug: "red-fort-delhi",
    code: "ASIA-002",
    name: "Red Fort (Lal Qila)",
    trName: "K\u0131z\u0131l Kale (Delhi)",
    arName: "\u0627\u0644\u0642\u0644\u0639\u0629 \u0627\u0644\u062D\u0645\u0631\u0627\u0621 (\u062F\u0644\u0647\u064A)",
    city: "New Delhi",
    region: "Asia & Pacific",
    country: "India",
    lat: 28.6562,
    lng: 77.241,
    category: "fortress",
    periodSlug: "early-modern",
    periodLabel: "Mughal Empire",
    dateText: "1639\u20131648 CE",
    startYear: 1639,
    endYear: 1648,
    desc: "Red sandstone citadel serving as the main residence of the Mughal emperors in Shahjahanabad.",
    trDesc: "\u015Eah Cihan d\xF6neminde k\u0131z\u0131l kumta\u015F\u0131ndan in\u015Fa edilen Bab\xFCr imparatorluk kalesidir.",
    arDesc: "\u062D\u0635\u0646 \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0631\u0645\u0644\u064A \u0627\u0644\u0623\u062D\u0645\u0631 \u0634\u0643\u0651\u0644 \u0645\u0642\u0631 \u0627\u0644\u0623\u0628\u0627\u0637\u0631\u0629 \u0627\u0644\u0645\u063A\u0648\u0644 \u0641\u064A \u062F\u0644\u0647\u064A.",
    sig: "Centerpiece of Mughal court architecture and modern Indian civic heritage.",
    trSig: "Bab\xFCr saray d\xFCzeninin ve Hindistan ba\u011F\u0131ms\u0131zl\u0131k tarihinin simgesidir.",
    arSig: "\u0645\u062D\u0648\u0631 \u0645\u0647\u0645 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u0646\u062F \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0648\u0627\u0644\u062D\u062F\u064A\u062B.",
    wikiUrl: "https://en.wikipedia.org/wiki/Red_Fort",
    unescoUrl: "https://whc.unesco.org/en/list/231/"
  }),
  makeWorldLoc({
    id: "loc-angkor-wat",
    slug: "angkor-wat",
    code: "ASIA-003",
    name: "Angkor Wat",
    trName: "Angkor Vat",
    arName: "\u0623\u0646\u063A\u0643\u0648\u0631 \u0648\u0627\u062A",
    city: "Siem Reap",
    region: "Asia & Pacific",
    country: "Cambodia",
    lat: 13.4125,
    lng: 103.867,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Khmer Empire",
    dateText: "Early 12th century CE",
    startYear: 1113,
    endYear: 1150,
    desc: "World\u2019s largest religious monument by land area, surrounded by a 190-metre-wide moat and carved bas-relief galleries.",
    trDesc: "190 metre geni\u015Fli\u011Finde hendekle \xE7evrili, d\xFCnyan\u0131n y\xFCz\xF6l\xE7\xFCm\xFC bak\u0131m\u0131ndan en b\xFCy\xFCk dini an\u0131t\u0131d\u0131r.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0646\u0635\u0628 \u062F\u064A\u0646\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0645\u0646 \u062D\u064A\u062B \u0627\u0644\u0645\u0633\u0627\u062D\u0629\u060C \u062A\u062D\u064A\u0637 \u0628\u0647 \u0642\u0646\u0627\u0629 \u0645\u0627\u0626\u064A\u0629 \u0648\u0627\u0633\u0639\u0629.",
    sig: "Architectural zenith of the Khmer Empire symbolizing Mount Meru.",
    trSig: "Khmer \u0130mparatorlu\u011Fu\u2019nun mimari ve hidrolik m\xFChendisli\u011Finin zirvesidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0648\u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0645\u0627\u0626\u064A\u0629 \u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u062E\u0645\u064A\u0631.",
    thumb: "/src/assets/images/angkor_wat_cambodia_1797665800958.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Angkor_Wat",
    unescoUrl: "https://whc.unesco.org/en/list/668/"
  }),
  makeWorldLoc({
    id: "loc-great-wall",
    slug: "great-wall-mutianyu",
    code: "ASIA-004",
    name: "Great Wall of China (Mutianyu)",
    trName: "\xC7in Seddi (Mutianyu)",
    arName: "\u0633\u0648\u0631 \u0627\u0644\u0635\u064A\u0646 \u0627\u0644\u0639\u0638\u064A\u0645",
    city: "Beijing",
    region: "Asia & Pacific",
    country: "China",
    lat: 40.4319,
    lng: 116.5704,
    category: "city-wall",
    periodSlug: "early-modern",
    periodLabel: "Ming Dynasty",
    dateText: "14th\u201317th century CE",
    startYear: 1368,
    endYear: 1644,
    desc: "Granite-reinforced mountain ridge fortifications with closely spaced watchtowers guarding the northern approaches to Beijing.",
    trDesc: "Pekin\u2019in kuzey da\u011F s\u0131rtlar\u0131n\u0131 koruyan g\xF6zetleme kuleli g\xF6rkemli Ming d\xF6nemi sur hatt\u0131d\u0131r.",
    arDesc: "\u062A\u062D\u0635\u064A\u0646\u0627\u062A \u062C\u0628\u0644\u064A\u0629 \u0645\u0646 \u0627\u0644\u062C\u0631\u0627\u0646\u064A\u062A \u0648\u0623\u0628\u0631\u0627\u062C \u0645\u0631\u0627\u0642\u0628\u0629 \u062A\u062D\u0645\u064A \u0627\u0644\u0645\u0645\u0631\u0627\u062A \u0627\u0644\u0634\u0645\u0627\u0644\u064A\u0629 \u0644\u0628\u0643\u064A\u0646.",
    sig: "Part of the longest defensive fortification system ever built.",
    trSig: "\u0130nsanl\u0131k tarihinin en uzun savunma duvar\u0131 sisteminin en iyi korunmu\u015F b\xF6l\xFCmlerindendir.",
    arSig: "\u062C\u0632\u0621 \u0645\u0646 \u0623\u0637\u0648\u0644 \u0645\u0646\u0638\u0648\u0645\u0629 \u062F\u0641\u0627\u0639\u064A\u0629 \u0628\u0646\u0627\u0647\u0627 \u0627\u0644\u0625\u0646\u0633\u0627\u0646.",
    thumb: "/src/assets/images/great_wall_china_1797665800173.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Wall_of_China",
    unescoUrl: "https://whc.unesco.org/en/list/438/"
  }),
  makeWorldLoc({
    id: "loc-forbidden-city",
    slug: "forbidden-city",
    code: "ASIA-005",
    name: "Forbidden City",
    trName: "Yasak \u015Eehir",
    arName: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u0645\u062D\u0631\u0645\u0629",
    city: "Beijing",
    region: "Asia & Pacific",
    country: "China",
    lat: 39.9163,
    lng: 116.3972,
    category: "palace",
    periodSlug: "early-modern",
    periodLabel: "Ming & Qing Dynasties",
    dateText: "1406\u20131420 CE",
    startYear: 1406,
    endYear: 1420,
    desc: "Imperial palace complex of nearly 980 timber-framed buildings aligned along Beijing\u2019s north\u2013south ceremonial axis.",
    trDesc: "Ming ve Qing hanedanlar\u0131na ev sahipli\u011Fi yapm\u0131\u015F, yakla\u015F\u0131k 980 ah\u015Fap yap\u0131l\u0131k imparatorluk saray\u0131d\u0131r.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0642\u0635\u0648\u0631 \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u064A\u0636\u0645 \u0646\u062D\u0648 980 \u0645\u0628\u0646\u0649 \u062E\u0634\u0628\u064A\u0627\u064B \u0639\u0644\u0649 \u0627\u0644\u0645\u062D\u0648\u0631 \u0627\u0644\u0645\u0631\u0643\u0632\u064A \u0644\u0628\u0643\u064A\u0646.",
    sig: "Largest preserved collection of ancient wooden structures in the world.",
    trSig: "D\xFCnyan\u0131n en b\xFCy\xFCk korunmu\u015F antik ah\u015Fap saray kompleksidir.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u062C\u0645\u0648\u0639\u0629 \u0645\u062D\u0641\u0648\u0638\u0629 \u0645\u0646 \u0627\u0644\u0645\u0628\u0627\u0646\u064A \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645.",
    wikiUrl: "https://en.wikipedia.org/wiki/Forbidden_City",
    unescoUrl: "https://whc.unesco.org/en/list/439/"
  }),
  makeWorldLoc({
    id: "loc-kyoto-temples",
    slug: "historic-kyoto-pagoda",
    code: "ASIA-006",
    name: "Historic Monuments of Kyoto",
    trName: "Kyoto Tarihi Tap\u0131naklar\u0131",
    arName: "\u0645\u0639\u0627\u0628\u062F \u0643\u064A\u0648\u062A\u0648 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629",
    altNames: ["Kiyomizu-dera", "To-ji", "Kinkaku-ji"],
    city: "Kyoto",
    region: "Asia & Pacific",
    country: "Japan",
    lat: 34.9949,
    lng: 135.785,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Heian to Edo Era",
    dateText: "8th\u201317th century CE",
    startYear: 794,
    endYear: 1633,
    desc: "Cluster of wooden pagodas, serene moss gardens, and hillside shrines preserving a millennium of Japanese carpentry and landscape art.",
    trDesc: "Bin y\u0131ll\u0131k Japon ah\u015Fap i\u015F\xE7ili\u011Fini ve bah\xE7e sanat\u0131n\u0131 koruyan pagoda ve tap\u0131nak toplulu\u011Fudur.",
    arDesc: "\u0645\u062C\u0645\u0648\u0639\u0629 \u0645\u0646 \u0627\u0644\u0628\u0627\u063A\u0648\u062F\u0627\u062A \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0648\u0627\u0644\u062D\u062F\u0627\u0626\u0642 \u0627\u0644\u0647\u0627\u062F\u0626\u0629 \u0627\u0644\u062A\u064A \u062A\u062D\u0641\u0638 \u0623\u0644\u0641 \u0639\u0627\u0645 \u0645\u0646 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u064A\u0627\u0628\u0627\u0646\u064A\u0629.",
    sig: "Benchmark of seismic-resilient traditional wooden architecture and garden harmony.",
    trSig: "Depreme dayan\u0131kl\u0131 geleneksel Japon ah\u015Fap mimarisinin en se\xE7kin \xF6rnekleridir.",
    arSig: "\u0645\u0639\u064A\u0627\u0631 \u0641\u0631\u064A\u062F \u0644\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0627\u0644\u064A\u0627\u0628\u0627\u0646\u064A\u0629 \u0627\u0644\u0645\u0642\u0627\u0648\u0645\u0629 \u0644\u0644\u0632\u0644\u0627\u0632\u0644.",
    thumb: "/src/assets/images/fushimi_inari_kyoto_1797665103471.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Historic_Monuments_of_Ancient_Kyoto",
    unescoUrl: "https://whc.unesco.org/en/list/688/"
  }),
  makeWorldLoc({
    id: "loc-sensoji",
    slug: "sensoji-temple-tokyo",
    code: "ASIA-007",
    name: "Sens\u014D-ji Temple",
    trName: "Sens\u014D-ji Tap\u0131na\u011F\u0131",
    arName: "\u0645\u0639\u0628\u062F \u0633\u064A\u0646\u0633\u0648-\u062C\u064A",
    city: "Tokyo",
    region: "Asia & Pacific",
    country: "Japan",
    lat: 35.7148,
    lng: 139.7967,
    category: "monument",
    periodSlug: "early-modern",
    periodLabel: "Asuka / Edo Era",
    dateText: "645 CE (rebuilt 1958)",
    startYear: 645,
    desc: "Tokyo\u2019s oldest Buddhist temple complex in Asakusa, approached through the iconic Kaminarimon gate and Nakamise craft arcade.",
    trDesc: "Tokyo\u2019nun en eski Budist tap\u0131na\u011F\u0131; Kaminarimon kap\u0131s\u0131 ve be\u015F katl\u0131 pagodas\u0131yla \xFCnl\xFCd\xFCr.",
    arDesc: "\u0623\u0642\u062F\u0645 \u0645\u0639\u0628\u062F \u0628\u0648\u0630\u064A \u0641\u064A \u0637\u0648\u0643\u064A\u0648 \u0648\u064A\u0642\u0639 \u0641\u064A \u062D\u064A \u0623\u0633\u0627\u0643\u0648\u0633\u0627 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A.",
    sig: "Enduring cultural anchor of old Edo (Shitamachi) urban life.",
    trSig: "Eski Edo kent k\xFClt\xFCr\xFCn\xFCn g\xFCn\xFCm\xFCzde ya\u015Fayan en g\xFC\xE7l\xFC merkezidir.",
    arSig: "\u0645\u0631\u0643\u0632 \u062B\u0642\u0627\u0641\u064A \u062D\u064A \u0644\u0625\u0631\u062B \u0645\u062F\u064A\u0646\u0629 \u0625\u064A\u062F\u0648 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sens%C5%8D-ji"
  }),
  makeWorldLoc({
    id: "loc-borobudur",
    slug: "borobudur",
    code: "ASIA-008",
    name: "Borobudur Temple",
    trName: "Borobudur Tap\u0131na\u011F\u0131",
    arName: "\u0645\u0639\u0628\u062F \u0628\u0648\u0631\u0648\u0628\u0648\u062F\u0648\u0631",
    city: "Magelang",
    region: "Asia & Pacific",
    country: "Indonesia",
    lat: -7.6079,
    lng: 110.2038,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Sailendra Dynasty",
    dateText: "c. 750\u2013850 CE",
    startYear: 750,
    endYear: 850,
    desc: "Stepped volcanic-stone Mahayana Buddhist mandala rising across nine stacked platforms crowned by 72 perforated stupas.",
    trDesc: "Volkanik ta\u015Flardan \xF6r\xFClm\xFC\u015F dokuz katmanl\u0131 ve 72 stupal\u0131 d\xFCnyan\u0131n en b\xFCy\xFCk Budist tap\u0131na\u011F\u0131d\u0131r.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u0639\u0628\u062F \u0628\u0648\u0630\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0645\u0628\u0646\u064A \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0639\u0644\u0649 \u062A\u0633\u0639 \u0645\u0646\u0635\u0627\u062A \u0645\u062A\u062F\u0631\u062C\u0629.",
    sig: "World\u2019s largest single Buddhist temple complex with over 2,600 relief panels.",
    trSig: "2.600\u2019den fazla kabartma paneliyle e\u015Fsiz bir ta\u015F mandala yap\u0131s\u0131d\u0131r.",
    arSig: "\u064A\u0636\u0645 \u0623\u0643\u062B\u0631 \u0645\u0646 2600 \u0644\u0648\u062D\u0629 \u062D\u062C\u0631\u064A\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u062F\u0642\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Borobudur",
    unescoUrl: "https://whc.unesco.org/en/list/592/"
  }),
  makeWorldLoc({
    id: "loc-samarkand-registan",
    slug: "registan-samarkand",
    code: "ASIA-009",
    name: "Registan of Samarkand",
    trName: "Semerkant Registan Meydan\u0131",
    arName: "\u0645\u064A\u062F\u0627\u0646 \u0631\u064A\u062C\u0633\u062A\u0627\u0646 (\u0633\u0645\u0631\u0642\u0646\u062F)",
    city: "Samarkand",
    region: "Asia & Pacific",
    country: "Uzbekistan",
    lat: 39.6548,
    lng: 66.9756,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Timurid Renaissance",
    dateText: "1417\u20131660 CE",
    startYear: 1417,
    endYear: 1660,
    desc: "Monumental Silk Road public square framed on three sides by the glazed cobalt-tiled madrasas of Ulugh Beg, Sher-Dor, and Tilya-Kori.",
    trDesc: "Ulu\u011F Bey, \u015Eirdar ve Tilla Kari medreseleriyle \xE7evrili \u0130pek Yolu\u2019nun en g\xF6rkemli meydan\u0131d\u0131r.",
    arDesc: "\u0633\u0627\u062D\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u0627\u0644\u062D\u0631\u064A\u0631 \u062A\u062D\u064A\u0637 \u0628\u0647\u0627 \u062B\u0644\u0627\u062B \u0645\u062F\u0627\u0631\u0633 \u062A\u064A\u0645\u0648\u0631\u064A\u0629 \u0645\u0632\u062F\u0627\u0646\u0629 \u0628\u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0627\u0644\u0632\u0631\u0642\u0627\u0621.",
    sig: "Defining urban ensemble of the Timurid Renaissance and Central Asian astronomy.",
    trSig: "Timurlu R\xF6nesans\u0131n\u0131n ve Orta Asya bilim miras\u0131n\u0131n simge meydan\u0131d\u0131r.",
    arSig: "\u0623\u0628\u0631\u0632 \u0645\u0639\u0627\u0644\u0645 \u0627\u0644\u0646\u0647\u0636\u0629 \u0627\u0644\u062A\u064A\u0645\u0648\u0631\u064A\u0629 \u0648\u062A\u0627\u0631\u064A\u062E \u0639\u0644\u0645 \u0627\u0644\u0641\u0644\u0643 \u0641\u064A \u0622\u0633\u064A\u0627 \u0627\u0644\u0648\u0633\u0637\u0649.",
    wikiUrl: "https://en.wikipedia.org/wiki/Registan",
    unescoUrl: "https://whc.unesco.org/en/list/603/"
  }),
  makeWorldLoc({
    id: "loc-sigiriya",
    slug: "sigiriya",
    code: "ASIA-010",
    name: "Sigiriya Rock Fortress",
    trName: "Sigiriya Kaya Kalesi",
    arName: "\u0642\u0644\u0639\u0629 \u0635\u062E\u0631\u0629 \u0633\u064A\u062C\u064A\u0631\u064A\u0627",
    city: "Dambulla",
    region: "Asia & Pacific",
    country: "Sri Lanka",
    lat: 7.957,
    lng: 80.7603,
    category: "fortress",
    periodSlug: "ancient",
    periodLabel: "Anuradhapura Kingdom",
    dateText: "477\u2013495 CE",
    startYear: 477,
    endYear: 495,
    desc: "Ancient palace citadel perched atop a 180-metre granite column surrounded by terraced hydraulic water gardens.",
    trDesc: "180 metrelik granit kaya zirvesine kurulmu\u015F antik saray ve terasl\u0131 su bah\xE7eleri kompleksidir.",
    arDesc: "\u0642\u0635\u0631 \u0648\u062D\u0635\u0646 \u0623\u062B\u0631\u064A \u0641\u0648\u0642 \u0639\u0645\u0648\u062F \u062C\u0631\u0627\u0646\u064A\u062A\u064A \u0628\u0627\u0631\u062A\u0641\u0627\u0639 180 \u0645\u062A\u0631\u0627\u064B \u062A\u062D\u064A\u0637 \u0628\u0647 \u062D\u062F\u0627\u0626\u0642 \u0645\u0627\u0626\u064A\u0629 \u0645\u062A\u062F\u0631\u062C\u0629.",
    sig: "Extraordinary integration of urban planning, fresco painting, and ancient hydraulics.",
    trSig: "\u015Eehir planlama, duvar resmi ve hidrolik m\xFChendisli\u011Fin \xE7arp\u0131c\u0131 birle\u015Fimidir.",
    arSig: "\u062A\u0643\u0627\u0645\u0644 \u0627\u0633\u062A\u062B\u0646\u0627\u0626\u064A \u0628\u064A\u0646 \u0627\u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u062D\u0636\u0631\u064A \u0648\u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0645\u0627\u0626\u064A\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sigiriya",
    unescoUrl: "https://whc.unesco.org/en/list/202/"
  }),
  makeWorldLoc({
    id: "loc-sydney-opera",
    slug: "sydney-opera-house",
    code: "ASIA-011",
    name: "Sydney Opera House",
    trName: "Sidney Opera Binas\u0131",
    arName: "\u062F\u0627\u0631 \u0623\u0648\u0628\u0631\u0627 \u0633\u064A\u062F\u0646\u064A",
    city: "Sydney",
    region: "Asia & Pacific",
    country: "Australia",
    lat: -33.8568,
    lng: 151.2153,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "20th-Century Modernism",
    dateText: "1959\u20131973 CE",
    startYear: 1959,
    endYear: 1973,
    desc: "Sculptural precast-concrete shell complex on Bennelong Point conceived by Danish architect J\xF8rn Utzon.",
    trDesc: "Danimarkal\u0131 mimar J\xF8rn Utzon taraf\u0131ndan tasarlanan yelken bi\xE7imli beton kabuk mimarisi ba\u015Fyap\u0131t\u0131d\u0131r.",
    arDesc: "\u062A\u062D\u0641\u0629 \u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u062D\u062F\u064A\u062B\u0629 \u0628\u0623\u0635\u062F\u0627\u0641\u0647\u0627 \u0627\u0644\u062E\u0631\u0633\u0627\u0646\u064A\u0629 \u0627\u0644\u0645\u0635\u0645\u0645\u0629 \u0639\u0644\u0649 \u064A\u062F \u064A\u0648\u0631\u0646 \u0623\u0648\u062A\u0632\u0648\u0646.",
    sig: "One of the youngest sites on the UNESCO World Heritage List and a triumph of geometric engineering.",
    trSig: "20. y\xFCzy\u0131l\u0131n en yenilik\xE7i m\xFChendislik ve performans sanatlar\u0131 yap\u0131s\u0131d\u0131r.",
    arSig: "\u0645\u0646 \u0623\u062D\u062F\u062B \u0627\u0644\u0645\u0648\u0627\u0642\u0639 \u0627\u0644\u0645\u0633\u062C\u0644\u0629 \u0641\u064A \u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0648\u0623\u0643\u062B\u0631\u0647\u0627 \u0627\u0628\u062A\u0643\u0627\u0631\u0627\u064B \u0647\u0646\u062F\u0633\u064A\u0627\u064B.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sydney_Opera_House",
    unescoUrl: "https://whc.unesco.org/en/list/166/"
  }),
  makeWorldLoc({
    id: "loc-uluru",
    slug: "uluru-kata-tjuta",
    code: "ASIA-012",
    name: "Uluru (Ayers Rock)",
    trName: "Uluru (Ayers Kayas\u0131)",
    arName: "\u0623\u0648\u0644\u0648\u0631\u0648",
    city: "Northern Territory",
    region: "Asia & Pacific",
    country: "Australia",
    lat: -25.3444,
    lng: 131.0369,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "Indigenous Heritage",
    dateText: "Continuous living heritage",
    startYear: -3e3,
    desc: "Sacred sandstone monolith rising 348 metres in central Australia, holding tens of thousands of years of Anangu cultural significance and rock art.",
    trDesc: "Avustralya\u2019n\u0131n merkezinde y\xFCkselen, Anangu halk\u0131 i\xE7in kutsal kaya sanat\u0131 ve k\xFClt\xFCrel peyzaj alan\u0131d\u0131r.",
    arDesc: "\u0635\u062E\u0631\u0629 \u0631\u0645\u0644\u064A\u0629 \u0645\u0642\u062F\u0633\u0629 \u0641\u064A \u0648\u0633\u0637 \u0623\u0633\u062A\u0631\u0627\u0644\u064A\u0627 \u062A\u062D\u0645\u0644 \u0622\u0644\u0627\u0641 \u0627\u0644\u0633\u0646\u064A\u0646 \u0645\u0646 \u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u062B\u0642\u0627\u0641\u064A \u0644\u0644\u0633\u0643\u0627\u0646 \u0627\u0644\u0623\u0635\u0644\u064A\u064A\u0646.",
    sig: "Dual natural and cultural World Heritage site co-managed with traditional Anangu custodians.",
    trSig: "Hem do\u011Fal hem k\xFClt\xFCrel miras olarak Anangu koruyucular\u0131yla birlikte y\xF6netilmektedir.",
    arSig: "\u0645\u0648\u0642\u0639 \u062A\u0631\u0627\u062B \u0639\u0627\u0644\u0645\u064A \u0637\u0628\u064A\u0639\u064A \u0648\u062B\u0642\u0627\u0641\u064A \u0645\u0632\u062F\u0648\u062C.",
    wikiUrl: "https://en.wikipedia.org/wiki/Uluru",
    unescoUrl: "https://whc.unesco.org/en/list/447/"
  }),
  // ─── SUB-SAHARAN AFRICA ──────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-great-zimbabwe",
    slug: "great-zimbabwe",
    code: "AFR-001",
    name: "Great Zimbabwe Ruins",
    trName: "B\xFCy\xFCk Zimbabve Harabeleri",
    arName: "\u0623\u0637\u0644\u0627\u0644 \u0632\u064A\u0645\u0628\u0627\u0628\u0648\u064A \u0627\u0644\u0639\u0638\u0645\u0649",
    city: "Masvingo",
    region: "Sub-Saharan Africa",
    country: "Zimbabwe",
    lat: -20.2674,
    lng: 30.9338,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Kingdom of Zimbabwe",
    dateText: "11th\u201315th century CE",
    startYear: 1050,
    endYear: 1450,
    desc: "Dry-stone granite capital spanning 722 hectares, famed for the curved Great Enclosure walls built entirely without mortar.",
    trDesc: "Har\xE7s\u0131z granit duvar i\u015F\xE7ili\u011Fiyle in\u015Fa edilmi\u015F orta\xE7a\u011F G\xFCney Afrika krall\u0131k ba\u015Fkentidir.",
    arDesc: "\u0639\u0627\u0635\u0645\u0629 \u0623\u062B\u0631\u064A\u0629 \u0645\u0628\u0646\u064A\u0629 \u0645\u0646 \u0627\u0644\u062C\u0631\u0627\u0646\u064A\u062A \u0628\u062F\u0648\u0646 \u0645\u0644\u0627\u0637 \u0648\u062A\u062A\u0645\u064A\u0632 \u0628\u0623\u0633\u0648\u0627\u0631\u0647\u0627 \u0627\u0644\u0645\u0646\u062D\u0646\u064A\u0629 \u0627\u0644\u0636\u062E\u0645\u0629.",
    sig: "Largest ancient stone structure in sub-Saharan Africa south of the Nile Valley.",
    trSig: "Sahra Alt\u0131 Afrika\u2019n\u0131n en b\xFCy\xFCk antik ta\u015F yap\u0131 toplulu\u011Fudur.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u0646\u0634\u0623\u0629 \u062D\u062C\u0631\u064A\u0629 \u0642\u062F\u064A\u0645\u0629 \u0641\u064A \u062C\u0646\u0648\u0628 \u0627\u0644\u0635\u062D\u0631\u0627\u0621 \u0627\u0644\u0643\u0628\u0631\u0649.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Zimbabwe",
    unescoUrl: "https://whc.unesco.org/en/list/364/"
  }),
  makeWorldLoc({
    id: "loc-lalibela",
    slug: "lalibela-churches",
    code: "AFR-002",
    name: "Rock-Hewn Churches of Lalibela",
    trName: "Lalibela Kaya Kiliseleri",
    arName: "\u0643\u0646\u0627\u0626\u0633 \u0644\u0627\u0644\u064A\u0628\u064A\u0644\u0627 \u0627\u0644\u0635\u062E\u0631\u064A\u0629",
    city: "Lalibela",
    region: "Sub-Saharan Africa",
    country: "Ethiopia",
    lat: 12.0319,
    lng: 39.0413,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "Zagwe Dynasty",
    dateText: "12th\u201313th century CE",
    startYear: 1180,
    endYear: 1220,
    desc: "Eleven monolithic churches carved straight down into volcanic tuff rock, including the cruciform Bete Giyorgis.",
    trDesc: "Volkanik t\xFCf kayas\u0131na a\u015Fa\u011F\u0131 do\u011Fru oyulmu\u015F on bir yekpare kiliseden olu\u015Fan kutsal komplekstir.",
    arDesc: "\u0625\u062D\u062F\u0649 \u0639\u0634\u0631\u0629 \u0643\u0646\u064A\u0633\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u062F\u0627\u062E\u0644 \u0627\u0644\u0635\u062E\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0641\u064A \u0645\u0631\u062A\u0641\u0639\u0627\u062A \u0625\u062B\u064A\u0648\u0628\u064A\u0627.",
    sig: "Active living pilgrimage complex showcasing extraordinary subtractive rock engineering.",
    trSig: "G\xFCn\xFCm\xFCzde de kullan\u0131lan ola\u011Fan\xFCst\xFC bir kaya oymac\u0131l\u0131\u011F\u0131 m\xFChendisli\u011Fi \xF6rne\u011Fidir.",
    arSig: "\u0645\u0639\u0644\u0645 \u062D\u064A \u064A\u0628\u0631\u0647\u0646 \u0639\u0644\u0649 \u0628\u0631\u0627\u0639\u0629 \u0627\u0633\u062A\u062B\u0646\u0627\u0626\u064A\u0629 \u0641\u064A \u0627\u0644\u0646\u062D\u062A \u0627\u0644\u0635\u062E\u0631\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Rock-Hewn_Churches,_Lalibela",
    unescoUrl: "https://whc.unesco.org/en/list/18/"
  }),
  makeWorldLoc({
    id: "loc-timbuktu",
    slug: "djinguereber-mosque-timbuktu",
    code: "AFR-003",
    name: "Djinguereber Mosque",
    trName: "Djinguereber Camii (Timbuktu)",
    arName: "\u0645\u0633\u062C\u062F \u062C\u0646\u063A\u0631\u064A\u0628\u064A\u0631 (\u062A\u0645\u0628\u0643\u062A\u0648)",
    city: "Timbuktu",
    region: "Sub-Saharan Africa",
    country: "Mali",
    lat: 16.77,
    lng: -3.01,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Mali Empire",
    dateText: "1327 CE",
    startYear: 1327,
    desc: "Earth-and-timber Sudano-Sahelian mosque commissioned by Mansa Musa, integral to Timbuktu\u2019s golden age of manuscript scholarship.",
    trDesc: "Mali \u0130mparatoru Mansa Musa d\xF6neminde in\u015Fa edilen, Timbuktu\u2019nun el yazmas\u0131 ve ilim gelene\u011Finin kalbi camidir.",
    arDesc: "\u0645\u0633\u062C\u062F \u0645\u0646 \u0627\u0644\u0637\u064A\u0646 \u0648\u0627\u0644\u062E\u0634\u0628 \u0628\u0646\u0627\u0647 \u0645\u0627\u0646\u0633\u0627 \u0645\u0648\u0633\u0649\u060C \u0648\u0643\u0627\u0646 \u0631\u0643\u064A\u0632\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u0630\u0647\u0628\u064A \u0644\u0645\u062E\u0637\u0648\u0637\u0627\u062A \u062A\u0645\u0628\u0643\u062A\u0648.",
    sig: "Cornerstone of West African learning and Sudano-Sahelian earthen masonry.",
    trSig: "Bat\u0131 Afrika ilim tarihinin ve Sahel kerpi\xE7 mimarisinin simgesidir.",
    arSig: "\u0631\u0643\u0646 \u0623\u0633\u0627\u0633\u064A \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0639\u0644\u0645 \u0627\u0644\u0625\u0641\u0631\u064A\u0642\u064A \u0648\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0633\u0627\u062D\u0644.",
    wikiUrl: "https://en.wikipedia.org/wiki/Djinguereber_Mosque",
    unescoUrl: "https://whc.unesco.org/en/list/119/"
  }),
  makeWorldLoc({
    id: "loc-goree-island",
    slug: "goree-island",
    code: "AFR-004",
    name: "Island of Gor\xE9e",
    trName: "Gor\xE9e Adas\u0131",
    arName: "\u062C\u0632\u064A\u0631\u0629 \u063A\u0648\u0631\u064A\u0647",
    city: "Dakar",
    region: "Sub-Saharan Africa",
    country: "Senegal",
    lat: 14.6672,
    lng: -17.3983,
    category: "monument",
    periodSlug: "early-modern",
    periodLabel: "Atlantic History",
    dateText: "16th\u201319th century CE",
    startYear: 1536,
    desc: "Historic Atlantic island preserving stark architectural memory of the transatlantic slave trade and West African coastal heritage.",
    trDesc: "Atlantik k\xF6le ticaretinin ac\u0131 tarihini ve Bat\u0131 Afrika k\u0131y\u0131 miras\u0131n\u0131 belgeleyen tarihi adad\u0131r.",
    arDesc: "\u062C\u0632\u064A\u0631\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u062A\u0648\u062B\u0642 \u0630\u0627\u0643\u0631\u0629 \u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u0631\u0642\u064A\u0642 \u0639\u0628\u0631 \u0627\u0644\u0623\u0637\u0644\u0633\u064A \u0648\u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u0633\u0627\u062D\u0644\u064A \u0644\u063A\u0631\u0628 \u0625\u0641\u0631\u064A\u0642\u064A\u0627.",
    sig: "UNESCO-designated memorial site fostering global historical reflection and reconciliation.",
    trSig: "UNESCO taraf\u0131ndan evrensel haf\u0131za ve y\xFCzle\u015Fme mek\xE2n\u0131 olarak korunmaktad\u0131r.",
    arSig: "\u0645\u0648\u0642\u0639 \u0630\u0627\u0643\u0631\u0629 \u0639\u0627\u0644\u0645\u064A \u0645\u0639\u062A\u0631\u0641 \u0628\u0647 \u0645\u0646 \u0627\u0644\u064A\u0648\u0646\u0633\u0643\u0648.",
    wikiUrl: "https://en.wikipedia.org/wiki/Gor%C3%A9e",
    unescoUrl: "https://whc.unesco.org/en/list/26/"
  }),
  // ─── AMERICAS ────────────────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-machu-picchu",
    slug: "machu-picchu",
    code: "AMR-001",
    name: "Machu Picchu",
    trName: "Machu Picchu",
    arName: "\u0645\u0627\u062A\u0634\u0648 \u0628\u064A\u062A\u0634\u0648",
    city: "Cusco Region",
    region: "Americas",
    country: "Peru",
    lat: -13.1631,
    lng: -72.545,
    elevationM: 2430,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Inca Empire",
    dateText: "c. 1450 CE",
    startYear: 1450,
    endYear: 1470,
    desc: "High-Andean Inca citadel perched 2,430 metres above sea level with precision ashlar granite terraces, astronomical Intihuatana stone, and spring channels.",
    trDesc: "And Da\u011Flar\u0131\u2019nda 2.430 metre y\xFCkseklikte, har\xE7s\u0131z granit teraslar\u0131 ve Intihuatana g\xF6zlem ta\u015F\u0131yla \xFCnl\xFC \u0130nka kalesidir.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0625\u0646\u0643\u0627 \u0645\u0631\u062A\u0641\u0639\u0629 \u0639\u0644\u0649 \u062C\u0628\u0627\u0644 \u0627\u0644\u0623\u0646\u062F\u064A\u0632 \u0628\u0645\u062F\u0631\u062C\u0627\u062A\u0647\u0627 \u0627\u0644\u062D\u062C\u0631\u064A\u0629 \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0648\u0646\u0638\u0627\u0645 \u0642\u0646\u0648\u0627\u062A \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u062C\u0628\u0644\u064A\u0629.",
    sig: "Defining testament to Inca alpine engineering and ecological terrace agriculture.",
    trSig: "\u0130nka da\u011F m\xFChendisli\u011Finin ve teras tar\u0131m\u0131n\u0131n en etkileyici \xF6rne\u011Fidir.",
    arSig: "\u0634\u0627\u0647\u062F \u0641\u0631\u064A\u062F \u0639\u0644\u0649 \u0628\u0631\u0627\u0639\u0629 \u0627\u0644\u0625\u0646\u0643\u0627 \u0641\u064A \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062C\u0628\u0644\u064A\u0629 \u0648\u0627\u0644\u0645\u062F\u0631\u062C\u0627\u062A \u0627\u0644\u0632\u0631\u0627\u0639\u064A\u0629.",
    thumb: "/src/assets/images/machu_picchu_peru_1797665102555.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Machu_Picchu",
    unescoUrl: "https://whc.unesco.org/en/list/274/"
  }),
  makeWorldLoc({
    id: "loc-chichen-itza",
    slug: "chichen-itza",
    code: "AMR-002",
    name: "Chich\xE9n Itz\xE1 (El Castillo)",
    trName: "Chich\xE9n Itz\xE1",
    arName: "\u062A\u0634\u064A\u062A\u0634\u0646 \u0625\u064A\u062A\u0632\u0627",
    city: "Yucat\xE1n",
    region: "Americas",
    country: "Mexico",
    lat: 20.6843,
    lng: -88.5678,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Maya Civilization",
    dateText: "c. 600\u20131200 CE",
    startYear: 600,
    endYear: 1200,
    desc: "Pre-Columbian Maya city dominated by the Temple of Kukulc\xE1n step pyramid, whose 365 steps align with solar equinox shadow projections.",
    trDesc: "365 basamakl\u0131 Kukulkan Piramidi ile Maya astronomi bilgisini sergileyen antik kenttir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0645\u0627\u064A\u0627 \u0639\u0631\u064A\u0642\u0629 \u064A\u0628\u0631\u0632 \u0641\u064A\u0647\u0627 \u0647\u0631\u0645 \u0643\u0648\u0643\u0648\u0644\u0643\u0627\u0646 \u0627\u0644\u0630\u064A \u064A\u062A\u0646\u0627\u063A\u0645 \u0645\u0639 \u0627\u0644\u0627\u0639\u062A\u062F\u0627\u0644\u064A\u0646 \u0627\u0644\u0634\u0645\u0633\u064A\u064A\u0646.",
    sig: "Fuses Maya and Toltec architectural styles with extraordinary acoustic and solar precision.",
    trSig: "Maya ve Toltek mimarisini akustik ve g\xFCne\u015F astronomisiyle birle\u015Ftirir.",
    arSig: "\u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0645\u0627\u064A\u0627\u0648\u064A\u0629 \u0648\u0627\u0644\u0641\u0644\u0643 \u0627\u0644\u0634\u0645\u0633\u064A \u0628\u062F\u0642\u0629 \u0644\u0627\u0641\u062A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Chichen_Itza",
    unescoUrl: "https://whc.unesco.org/en/list/483/"
  }),
  makeWorldLoc({
    id: "loc-teotihuacan",
    slug: "teotihuacan",
    code: "AMR-003",
    name: "Teotihuac\xE1n",
    trName: "Teotihuac\xE1n Piramitleri",
    arName: "\u062A\u064A\u0648\u062A\u064A\u0647\u0648\u0627\u0643\u0627\u0646",
    city: "State of Mexico",
    region: "Americas",
    country: "Mexico",
    lat: 19.6925,
    lng: -98.8438,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Mesoamerican Classic",
    dateText: "c. 100 BCE \u2013 550 CE",
    startYear: -100,
    endYear: 550,
    desc: "Monumental pre-Aztec urban grid centered on the Avenue of the Dead and the towering Pyramids of the Sun and Moon.",
    trDesc: "G\xFCne\u015F ve Ay Piramitleri ile \xD6l\xFCler Yolu ekseninde kurulu devasa antik Mesoamerika kentidir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0636\u062E\u0645\u0629 \u062A\u0636\u0645 \u0647\u0631\u0645\u064A \u0627\u0644\u0634\u0645\u0633 \u0648\u0627\u0644\u0642\u0645\u0631 \u0648\u0634\u0627\u0631\u0639 \u0627\u0644\u0623\u0645\u0648\u0627\u062A.",
    sig: "Once among the largest cities in the ancient world, housing over 100,000 residents.",
    trSig: "Antik d\xFCnyada 100.000\u2019i a\u015Fan n\xFCfusuyla en b\xFCy\xFCk metropollerden biriydi.",
    arSig: "\u0643\u0627\u0646\u062A \u0645\u0646 \u0623\u0643\u0628\u0631 \u0645\u062F\u0646 \u0627\u0644\u0639\u0627\u0644\u0645 \u0627\u0644\u0642\u062F\u064A\u0645 \u0628\u0623\u0643\u062B\u0631 \u0645\u0646 100 \u0623\u0644\u0641 \u0646\u0633\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Teotihuacan",
    unescoUrl: "https://whc.unesco.org/en/list/414/"
  }),
  makeWorldLoc({
    id: "loc-statue-of-liberty",
    slug: "statue-of-liberty",
    code: "AMR-004",
    name: "Statue of Liberty",
    trName: "\xD6zg\xFCrl\xFCk Heykeli",
    arName: "\u062A\u0645\u062B\u0627\u0644 \u0627\u0644\u062D\u0631\u064A\u0629",
    city: "New York City",
    region: "Americas",
    country: "United States",
    lat: 40.6892,
    lng: -74.0445,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "19th-Century Monumental",
    dateText: "1886 CE",
    startYear: 1886,
    desc: "Copper neoclassical sculpture designed by Fr\xE9d\xE9ric Auguste Bartholdi with an internal iron armature engineered by Gustave Eiffel.",
    trDesc: "Fr\xE9d\xE9ric Auguste Bartholdi tasar\u0131m\u0131, i\xE7 demir iskeleti Gustave Eiffel taraf\u0131ndan yap\u0131lan bak\u0131r an\u0131t heykeldir.",
    arDesc: "\u062A\u0645\u062B\u0627\u0644 \u0646\u062D\u0627\u0633\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A \u0635\u0645\u0645\u0647 \u0628\u0627\u0631\u062A\u0648\u0644\u062F\u064A \u0648\u0647\u0646\u062F\u0633 \u0647\u064A\u0643\u0644\u0647 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u063A\u0648\u0633\u062A\u0627\u0641 \u0625\u064A\u0641\u0644.",
    sig: "Global emblem of civic liberty and historic gateway for millions of immigrants.",
    trSig: "\xD6zg\xFCrl\xFCk ve g\xF6\xE7 tarihinin k\xFCresel sembol\xFCd\xFCr.",
    arSig: "\u0631\u0645\u0632 \u0639\u0627\u0644\u0645\u064A \u0644\u0644\u062D\u0631\u064A\u0629 \u0648\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u062C\u0631\u0629 \u0625\u0644\u0649 \u0646\u064A\u0648\u064A\u0648\u0631\u0643.",
    wikiUrl: "https://en.wikipedia.org/wiki/Statue_of_Liberty",
    unescoUrl: "https://whc.unesco.org/en/list/307/"
  }),
  makeWorldLoc({
    id: "loc-christ-redeemer",
    slug: "christ-the-redeemer",
    code: "AMR-005",
    name: "Christ the Redeemer",
    trName: "Kurtar\u0131c\u0131 \u0130sa Heykeli",
    arName: "\u062A\u0645\u062B\u0627\u0644 \u0627\u0644\u0645\u0633\u064A\u062D \u0627\u0644\u0641\u0627\u062F\u064A",
    city: "Rio de Janeiro",
    region: "Americas",
    country: "Brazil",
    lat: -22.9519,
    lng: -43.2105,
    elevationM: 710,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "Art Deco Era",
    dateText: "1922\u20131931 CE",
    startYear: 1922,
    endYear: 1931,
    desc: "30-metre reinforced-concrete and soapstone Art Deco statue crowning Mount Corcovado above Guanabara Bay.",
    trDesc: "Corcovado Da\u011F\u0131 zirvesinde Rio de Janeiro ve Guanabara K\xF6rfezi\u2019ne bakan 30 metrelik Art Deco an\u0131tt\u0131r.",
    arDesc: "\u062A\u0645\u062B\u0627\u0644 \u0622\u0631\u062A \u062F\u064A\u0643\u0648 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 30 \u0645\u062A\u0631\u0627\u064B \u064A\u062A\u0631\u0628\u0639 \u0641\u0648\u0642 \u062C\u0628\u0644 \u0643\u0648\u0631\u0643\u0648\u0641\u0627\u062F\u0648 \u0627\u0644\u0645\u0637\u0644 \u0639\u0644\u0649 \u062E\u0644\u064A\u062C \u0631\u064A\u0648.",
    sig: "Iconic engineering feat of early 20th-century reinforced concrete sculpture.",
    trSig: "Erken 20. y\xFCzy\u0131l betonarme heykel m\xFChendisli\u011Finin simgesel eseridir.",
    arSig: "\u0625\u0646\u062C\u0627\u0632 \u0647\u0646\u062F\u0633\u064A \u0628\u0627\u0631\u0632 \u0641\u064A \u0627\u0644\u0646\u062D\u062A \u0628\u0627\u0644\u062E\u0631\u0633\u0627\u0646\u0629 \u0627\u0644\u0645\u0633\u0644\u062D\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Christ_the_Redeemer_(statue)"
  }),
  makeWorldLoc({
    id: "loc-rapa-nui",
    slug: "rapa-nui-moai",
    code: "AMR-006",
    name: "Rapa Nui (Easter Island Moai)",
    trName: "Paskalya Adas\u0131 Moai Heykelleri",
    arName: "\u062A\u0645\u0627\u062B\u064A\u0644 \u0645\u0648\u0627\u064A (\u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0641\u0635\u062D)",
    city: "Rapa Nui",
    region: "Americas",
    country: "Chile",
    lat: -27.1127,
    lng: -109.3497,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Polynesian Heritage",
    dateText: "c. 1250\u20131500 CE",
    startYear: 1250,
    endYear: 1500,
    desc: "Monolithic human figures carved from volcanic tuff by the Rapa Nui people and positioned atop ceremonial ahu stone platforms.",
    trDesc: "Rapa Nui halk\u0131 taraf\u0131ndan volkanik t\xFCften yontulmu\u015F an\u0131tsal Moai heykelleri ve t\xF6ren platformlar\u0131d\u0131r.",
    arDesc: "\u062A\u0645\u0627\u062B\u064A\u0644 \u0628\u0634\u0631\u064A\u0629 \u0639\u0645\u0644\u0627\u0642\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0645\u0646 \u0627\u0644\u0635\u062E\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0639\u0644\u0649 \u0645\u0646\u0635\u0627\u062A \u0637\u0642\u0633\u064A\u0629 \u0641\u064A \u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0641\u0635\u062D.",
    sig: "Unique Polynesian cultural landscape isolated in the southeastern Pacific Ocean.",
    trSig: "G\xFCneydo\u011Fu Pasifik\u2019teki e\u015Fsiz Polinezya k\xFClt\xFCrel peyzaj\u0131d\u0131r.",
    arSig: "\u0645\u0634\u0647\u062F \u062B\u0642\u0627\u0641\u064A \u0628\u0648\u0644\u064A\u0646\u064A\u0632\u064A \u0641\u0631\u064A\u062F \u0641\u064A \u062C\u0646\u0648\u0628 \u0634\u0631\u0642 \u0627\u0644\u0645\u062D\u064A\u0637 \u0627\u0644\u0647\u0627\u062F\u0626.",
    wikiUrl: "https://en.wikipedia.org/wiki/Rapa_Nui_National_Park",
    unescoUrl: "https://whc.unesco.org/en/list/715/"
  }),
  // ── Expanded Türkiye & Anatolia Heritage Sites (10) ──
  makeWorldLoc({
    id: "loc-gobeklitepe",
    slug: "gobekli-tepe",
    code: "ANAT-002",
    name: "G\xF6bekli Tepe",
    trName: "G\xF6beklitepe",
    arName: "\u063A\u0648\u0628\u0643\u0644\u064A \u062A\u0628\u0647",
    city: "\u015Eanl\u0131urfa",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 37.2233,
    lng: 38.9224,
    elevationM: 760,
    category: "archaeological-site",
    periodSlug: "prehistoric",
    periodLabel: "Pre-Pottery Neolithic",
    dateText: "c. 9600\u20138200 BCE",
    startYear: -9600,
    endYear: -8200,
    desc: "Pre-Pottery Neolithic sanctuary on the Germu\u015F ridge featuring monumental T-shaped limestone pillars carved with wild animal reliefs.",
    trDesc: "\u015Eanl\u0131urfa yak\u0131nlar\u0131nda yer alan, yabani hayvan kabartmal\u0131 T bi\xE7imli dikilita\u015Flar\u0131yla bilinen Neolitik \xC7a\u011F kutsal alan\u0131d\u0131r.",
    arDesc: "\u0645\u0644\u0627\u0630 \u0645\u0646 \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u062D\u062C\u0631\u064A \u0627\u0644\u062D\u062F\u064A\u062B \u064A\u0636\u0645 \u0623\u0639\u0645\u062F\u0629 \u062D\u062C\u0631\u064A\u0629 \u0636\u062E\u0645\u0629 \u0639\u0644\u0649 \u0634\u0643\u0644 \u062D\u0631\u0641 T \u0645\u0646\u0642\u0648\u0634\u0629 \u0628\u0627\u0644\u062D\u064A\u0648\u0627\u0646\u0627\u062A \u0627\u0644\u0628\u0631\u064A\u0629.",
    sig: "Oldest known megalithic ceremonial architecture constructed nearly 11,500 years ago.",
    trSig: "Yakla\u015F\u0131k 11.500 y\u0131l \xF6ncesine tarihlenen bilinen en eski an\u0131tsal megalit mimarisidir.",
    arSig: "\u0623\u0642\u062F\u0645 \u0639\u0645\u0627\u0631\u0629 \u0635\u062E\u0631\u064A\u0629 \u0636\u062E\u0645\u0629 \u0645\u0639\u0631\u0648\u0641\u0629 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0628\u0634\u0631\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/G%C3%B6bekli_Tepe",
    unescoUrl: "https://whc.unesco.org/en/list/1572/"
  }),
  makeWorldLoc({
    id: "loc-nemrut",
    slug: "mount-nemrut",
    code: "ANAT-003",
    name: "Mount Nemrut Sanctuary",
    trName: "Nemrut Da\u011F\u0131 T\xFCm\xFCl\xFCs\xFC",
    arName: "\u062C\u0628\u0644 \u0646\u0645\u0631\u0648\u062F",
    city: "Ad\u0131yaman",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 37.9808,
    lng: 38.7408,
    elevationM: 2134,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "Commagene Kingdom",
    dateText: "c. 62 BCE",
    startYear: -62,
    desc: "High-altitude royal tumulus built by King Antiochus I of Commagene, flanked by colossal limestone statues blending Greek and Persian iconography.",
    trDesc: "Kommagene Kral\u0131 I. Antiochos taraf\u0131ndan yapt\u0131r\u0131lan, dev Grek-Pers sentezi heykellerle \xE7evrili da\u011F zirvesi t\xFCm\xFCl\xFCs\xFCd\xFCr.",
    arDesc: "\u0636\u0631\u064A\u062D \u0645\u0644\u0643\u064A \u0639\u0644\u0649 \u0642\u0645\u0629 \u062C\u0628\u0644 \u0634\u064A\u062F\u0647 \u0627\u0644\u0645\u0644\u0643 \u0623\u0646\u0637\u064A\u0648\u062E\u0633 \u0627\u0644\u0623\u0648\u0644 \u0648\u062A\u062D\u064A\u0637 \u0628\u0647 \u062A\u0645\u0627\u062B\u064A\u0644 \u062D\u062C\u0631\u064A\u0629 \u0639\u0645\u0644\u0627\u0642\u0629.",
    sig: "Rare syncretic royal sanctuary linking Hellenistic and Iranian monumental traditions.",
    trSig: "Helenistik ve \u0130ran an\u0131tsal geleneklerini birle\u015Ftiren e\u015Fsiz kraliyet kutsal alan\u0131d\u0131r.",
    arSig: "\u0645\u0639\u0644\u0645 \u0645\u0644\u0643\u064A \u064A\u062C\u0645\u0639 \u0627\u0644\u062A\u0642\u0627\u0644\u064A\u062F \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0627\u0644\u0647\u0644\u0646\u0633\u062A\u064A\u0629 \u0648\u0627\u0644\u0641\u0627\u0631\u0633\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Mount_Nemrut",
    unescoUrl: "https://whc.unesco.org/en/list/448/"
  }),
  makeWorldLoc({
    id: "loc-hattusa",
    slug: "hattusa",
    code: "ANAT-004",
    name: "Hattusa (Hittite Capital)",
    trName: "Hattu\u015Fa (Hitit Ba\u015Fkenti)",
    arName: "\u062D\u0627\u062A\u0648\u0633\u0627 (\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u062D\u062B\u064A\u064A\u0646)",
    city: "Bo\u011Fazkale, \xC7orum",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 40.0197,
    lng: 34.6153,
    elevationM: 1050,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Bronze Age Hittite",
    dateText: "c. 1600\u20131200 BCE",
    startYear: -1600,
    endYear: -1200,
    desc: "Fortified capital of the Hittite Empire famous for the Lion Gate, King\u2019s Gate, Sphinx Gate, and the nearby Yaz\u0131l\u0131kaya rock sanctuary.",
    trDesc: "Aslanl\u0131 Kap\u0131, Kral Kap\u0131, Sfenksli Kap\u0131 ve Yaz\u0131l\u0131kaya a\xE7\u0131k hava tap\u0131na\u011F\u0131yla \xFCnl\xFC Hitit \u0130mparatorlu\u011Fu ba\u015Fkentidir.",
    arDesc: "\u0627\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0645\u062D\u0635\u0646\u0629 \u0644\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u062D\u062B\u064A\u0629 \u0648\u0627\u0644\u0645\u0634\u0647\u0648\u0631\u0629 \u0628\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u0623\u0633\u0648\u062F \u0648\u0645\u0639\u0628\u062F \u064A\u0627\u0632\u064A\u0644\u064A\u0643\u0627\u064A\u0627 \u0627\u0644\u0635\u062E\u0631\u064A.",
    sig: "Archive source of the Treaty of Kadesh, the earliest surviving international peace accord.",
    trSig: "Tarihin bilinen en eski yaz\u0131l\u0131 bar\u0131\u015F antla\u015Fmas\u0131 Kade\u015F\u2019in ar\u015Fivlerine ev sahipli\u011Fi yapm\u0131\u015Ft\u0131r.",
    arSig: "\u0645\u0648\u0637\u0646 \u0623\u0631\u0634\u064A\u0641 \u0645\u0639\u0627\u0647\u062F\u0629 \u0642\u0627\u062F\u0634\u060C \u0623\u0642\u062F\u0645 \u0645\u0639\u0627\u0647\u062F\u0629 \u0633\u0644\u0627\u0645 \u062F\u0648\u0644\u064A\u0629 \u0645\u0643\u062A\u0648\u0628\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Hattusa",
    unescoUrl: "https://whc.unesco.org/en/list/377/"
  }),
  makeWorldLoc({
    id: "loc-hierapolis-pamukkale",
    slug: "hierapolis-pamukkale",
    code: "ANAT-005",
    name: "Hierapolis & Pamukkale",
    trName: "Hierapolis ve Pamukkale Travertenleri",
    arName: "\u0647\u064A\u0631\u0627\u0628\u0648\u0644\u064A\u0633 \u0648\u0628\u0627\u0645\u0648\u0642 \u0642\u0644\u0639\u0629",
    city: "Denizli",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 37.925,
    lng: 29.1244,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Hellenistic & Roman",
    dateText: "2nd c. BCE \u2013 3rd c. CE",
    startYear: -190,
    endYear: 300,
    desc: "Greco-Roman thermal spa city built atop dazzling white calcite travertine terraces fed by mineral hot springs.",
    trDesc: "Mineralce zengin s\u0131cak sular\u0131n olu\u015Fturdu\u011Fu beyaz kalsiyum traverten teraslar\u0131n\u0131n \xFCzerine kurulu antik termal kenttir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0627\u0633\u062A\u0634\u0641\u0627\u0621 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0645\u0628\u0646\u064A\u0629 \u0641\u0648\u0642 \u0645\u062F\u0631\u062C\u0627\u062A \u0627\u0644\u0643\u0627\u0644\u0633\u064A\u062A \u0627\u0644\u0628\u064A\u0636\u0627\u0621 \u0627\u0644\u0646\u0627\u062A\u062C\u0629 \u0639\u0646 \u0627\u0644\u064A\u0646\u0627\u0628\u064A\u0639 \u0627\u0644\u0645\u0639\u062F\u0646\u064A\u0629 \u0627\u0644\u0633\u0627\u062E\u0646\u0629.",
    sig: "Exceptional fusion of natural mineral geology and monumental Roman theatre and necropolis architecture.",
    trSig: "Do\u011Fal traverten olu\u015Fumlar\u0131yla Roma tiyatro ve nekropol mimarisini birle\u015Ftiren mirast\u0131r.",
    arSig: "\u0627\u0646\u062F\u0645\u0627\u062C \u0641\u0631\u064A\u062F \u0628\u064A\u0646 \u0627\u0644\u062C\u064A\u0648\u0644\u0648\u062C\u064A\u0627 \u0627\u0644\u0645\u0639\u062F\u0646\u064A\u0629 \u0648\u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Hierapolis",
    unescoUrl: "https://whc.unesco.org/en/list/485/"
  }),
  makeWorldLoc({
    id: "loc-sumela",
    slug: "sumela-monastery",
    code: "ANAT-006",
    name: "S\xFCmela Monastery",
    trName: "S\xFCmela Manast\u0131r\u0131",
    arName: "\u062F\u064A\u0631 \u0633\u0648\u0645\u064A\u0644\u0627",
    city: "Ma\xE7ka, Trabzon",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 40.69,
    lng: 39.6583,
    elevationM: 1200,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Byzantine & Pontic",
    dateText: "386 CE (rebuilt 14th c.)",
    startYear: 386,
    desc: "Cliff-hugging Eastern Orthodox monastery carved into the sheer limestone face of Karada\u011F above the Alt\u0131ndere Valley.",
    trDesc: "Alt\u0131ndere Vadisi\u2019nin sarp kayal\u0131klar\u0131na oyulmu\u015F tarihi Do\u011Fu Ortodoks kaya manast\u0131r\u0131d\u0131r.",
    arDesc: "\u062F\u064A\u0631 \u0623\u0631\u062B\u0648\u0630\u0643\u0633\u064A \u062A\u0627\u0631\u064A\u062E\u064A \u0645\u062D\u0641\u0648\u0631 \u0641\u064A \u0627\u0644\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0635\u062E\u0631\u064A\u0629 \u0644\u062C\u0628\u0644 \u0643\u0627\u0631\u0627\u062F\u0627\u063A \u0641\u0648\u0642 \u0648\u0627\u062F\u064A \u0623\u0644\u062A\u0646\u062F\u064A\u0631\u064A.",
    sig: "Masterwork of cliffside monastic engineering and vibrant medieval Byzantine fresco cycles.",
    trSig: "U\xE7urum yamac\u0131 manast\u0131r m\xFChendisli\u011Fi ve Bizans fresk sanat\u0131n\u0131n \xF6nemli \xF6rne\u011Fidir.",
    arSig: "\u062A\u062D\u0641\u0629 \u0641\u064A \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062F\u064A\u0631\u064A\u0629 \u0627\u0644\u062C\u0628\u0644\u064A\u0629 \u0648\u0627\u0644\u062C\u062F\u0627\u0631\u064A\u0627\u062A \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sumela_Monastery"
  }),
  makeWorldLoc({
    id: "loc-ani-ruins",
    slug: "archaeological-site-of-ani",
    code: "ANAT-007",
    name: "Archaeological Site of Ani",
    trName: "Ani Arkeolojik Alan\u0131",
    arName: "\u0645\u0648\u0642\u0639 \u0622\u0646\u064A \u0627\u0644\u0623\u062B\u0631\u064A",
    city: "Kars",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 40.5075,
    lng: 43.5728,
    elevationM: 1460,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Bagratid & Seljuk Medieval",
    dateText: "10th\u201313th c. CE",
    startYear: 961,
    endYear: 1250,
    desc: "Walled medieval Silk Road metropolis on the Arpa\xE7ay gorge celebrated for Ani Cathedral, the Church of St. Gregory, and Menu\xE7ehr Mosque.",
    trDesc: "Arpa\xE7ay kanyonu kenar\u0131ndaki surlu Orta \xC7a\u011F \u0130pek Yolu metropol\xFCd\xFCr; Ani Katedrali ve Menu\xE7ehr Camii ile \xFCnl\xFCd\xFCr.",
    arDesc: "\u062D\u0627\u0636\u0631\u0629 \u0637\u0631\u064A\u0642 \u0627\u0644\u062D\u0631\u064A\u0631 \u0627\u0644\u0645\u062D\u0635\u0646\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0648\u0633\u0637\u0649 \u0639\u0644\u0649 \u062D\u0627\u0641\u0629 \u0648\u0627\u062F\u064A \u0623\u0631\u0628\u0627\u062A\u0634\u0627\u064A.",
    sig: "Crossroads of Armenian, Byzantine, Georgian, and Seljuk stone vaulting innovations.",
    trSig: "Ermeni, Bizans, G\xFCrc\xFC ve Sel\xE7uklu ta\u015F i\u015F\xE7ili\u011Finin \u0130pek Yolu \xFCzerindeki bulu\u015Fma noktas\u0131d\u0131r.",
    arSig: "\u0645\u0644\u062A\u0642\u0649 \u0627\u0644\u0627\u0628\u062A\u0643\u0627\u0631\u0627\u062A \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0627\u0644\u062D\u062C\u0631\u064A\u0629 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u0627\u0644\u062D\u0631\u064A\u0631.",
    wikiUrl: "https://en.wikipedia.org/wiki/Ani",
    unescoUrl: "https://whc.unesco.org/en/list/1518/"
  }),
  makeWorldLoc({
    id: "loc-ishak-pasha",
    slug: "ishak-pasha-palace",
    code: "ANAT-008",
    name: "Ishak Pasha Palace",
    trName: "\u0130shak Pa\u015Fa Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0625\u0633\u062D\u0627\u0642 \u0628\u0627\u0634\u0627",
    city: "Do\u011Fubayaz\u0131t, A\u011Fr\u0131",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 39.5204,
    lng: 44.1292,
    elevationM: 1950,
    category: "palace",
    periodSlug: "ottoman",
    periodLabel: "Late Ottoman",
    dateText: "1685\u20131784 CE",
    startYear: 1685,
    endYear: 1784,
    desc: "Hilltop palace-fortress overlooking Mount Ararat foothills, combining Ottoman, Seljuk, Persian, and Baroque stonework with central hot-water heating.",
    trDesc: "A\u011Fr\u0131 Da\u011F\u0131 eteklerine bakan tepede yer alan; Osmanl\u0131, Sel\xE7uklu ve Barok ta\u015F i\u015F\xE7ili\u011Fini merkezi \u0131s\u0131tmayla birle\u015Ftiren saray k\xFClliyesidir.",
    arDesc: "\u0642\u0635\u0631 \u0648\u0642\u0644\u0639\u0629 \u0639\u0644\u0649 \u0642\u0645\u0629 \u062A\u0644\u0629 \u0645\u0637\u0644\u0629 \u0639\u0644\u0649 \u0633\u0647\u0648\u0644 \u062F\u0648\u063A\u0648\u0628\u0627\u064A\u0627\u0632\u064A\u062F \u064A\u062C\u0645\u0639 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u0633\u0644\u062C\u0648\u0642\u064A\u0629.",
    sig: "Distinguished high-altitude Ottoman administrative residence along the eastern Silk Road.",
    trSig: "Do\u011Fu Anadolu \u0130pek Yolu \xFCzerindeki en \xF6nemli Osmanl\u0131 saray komplekslerinden biridir.",
    arSig: "\u0623\u062D\u062F \u0623\u0647\u0645 \u0627\u0644\u0645\u062C\u0645\u0639\u0627\u062A \u0627\u0644\u0625\u062F\u0627\u0631\u064A\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u0627\u0644\u062D\u0631\u064A\u0631 \u0627\u0644\u0634\u0631\u0642\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Ishak_Pasha_Palace"
  }),
  makeWorldLoc({
    id: "loc-divrigi",
    slug: "great-mosque-of-divrigi",
    code: "ANAT-009",
    name: "Great Mosque & Hospital of Divri\u011Fi",
    trName: "Divri\u011Fi Ulu Camii ve Dar\xFC\u015F\u015Fifas\u0131",
    arName: "\u0627\u0644\u062C\u0627\u0645\u0639 \u0627\u0644\u0643\u0628\u064A\u0631 \u0648\u0645\u0633\u062A\u0634\u0641\u0649 \u062F\u064A\u0648\u0631\u064A\u063A\u064A",
    city: "Divri\u011Fi, Sivas",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 39.3739,
    lng: 38.1239,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Anatolian Meng\xFCjekid",
    dateText: "1228\u20131229 CE",
    startYear: 1228,
    endYear: 1229,
    desc: "Meng\xFCjekid stone masterpiece renowned for three-dimensional botanical and geometric high-relief portals and vaulted stone hospital halls.",
    trDesc: "\xDC\xE7 boyutlu ta\u015F oyma kap\u0131lar\u0131 ve tonozlu dar\xFC\u015F\u015Fifa avlusuyla tan\u0131nan Meng\xFCcekli d\xF6nemi \u015Faheseridir.",
    arDesc: "\u062A\u062D\u0641\u0629 \u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0645\u0646 \u0639\u0647\u062F \u0627\u0644\u0645\u0646\u063A\u0648\u062C\u0643\u064A\u064A\u0646 \u062A\u0634\u062A\u0647\u0631 \u0628\u0628\u0648\u0627\u0628\u0627\u062A\u0647\u0627 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u062A\u0642\u0646\u064A\u0629 \u0627\u0644\u0646\u062D\u062A \u0627\u0644\u0628\u0627\u0631\u0632.",
    sig: "First Turkish architectural complex inscribed on the UNESCO World Heritage List.",
    trSig: "T\xFCrkiye\u2019nin UNESCO D\xFCnya Miras\u0131 Listesi\u2019ne giren ilk mimari yap\u0131s\u0131d\u0131r.",
    arSig: "\u0623\u0648\u0644 \u0645\u0639\u0644\u0645 \u0645\u0639\u0645\u0627\u0631\u064A \u0641\u064A \u062A\u0631\u0643\u064A\u0627 \u064A\u064F\u062F\u0631\u062C \u0639\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0644\u0644\u064A\u0648\u0646\u0633\u0643\u0648.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Mosque_and_Hospital_of_Divri%C4%9Fi",
    unescoUrl: "https://whc.unesco.org/en/list/358/"
  }),
  makeWorldLoc({
    id: "loc-troy",
    slug: "archaeological-site-of-troy",
    code: "ANAT-010",
    name: "Archaeological Site of Troy",
    trName: "Troya Antik Kenti",
    arName: "\u0637\u0631\u0648\u0627\u062F\u0629 \u0627\u0644\u0623\u062B\u0631\u064A\u0629",
    city: "\xC7anakkale",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 39.9575,
    lng: 26.2389,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Bronze Age to Roman",
    dateText: "c. 3000 BCE \u2013 400 CE",
    startYear: -3e3,
    endYear: 400,
    desc: "Multi-layered Bronze Age citadel guarding the Dardanelles, comprising nine major occupation strata linked with the Homeric epic tradition.",
    trDesc: "\xC7anakkale Bo\u011Faz\u0131 k\u0131y\u0131s\u0131nda dokuz arkeolojik yerle\u015Fim katman\u0131yla Homeros destanlar\u0131na ilham veren antik kenttir.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0623\u062B\u0631\u064A\u0629 \u0645\u0646 \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u0628\u0631\u0648\u0646\u0632\u064A \u062A\u0636\u0645 \u062A\u0633\u0639 \u0637\u0628\u0642\u0627\u062A \u062D\u0636\u0627\u0631\u064A\u0629 \u0648\u062A\u0631\u062A\u0628\u0637 \u0628\u0645\u0644\u062D\u0645\u0629 \u0627\u0644\u0625\u0644\u064A\u0627\u0630\u0629.",
    sig: "Key stratigraphic benchmark connecting Anatolian and Aegean Bronze Age civilizations.",
    trSig: "Anadolu ve Ege Tun\xE7 \xC7a\u011F\u0131 uygarl\u0131klar\u0131n\u0131 birbirine ba\u011Flayan temel arkeolojik merkezdir.",
    arSig: "\u0645\u0639\u0644\u0645 \u0623\u062B\u0631\u064A \u0631\u0626\u064A\u0633\u064A \u064A\u0631\u0628\u0637 \u062D\u0636\u0627\u0631\u0627\u062A \u0627\u0644\u0623\u0646\u0627\u0636\u0648\u0644 \u0648\u0628\u062D\u0631 \u0625\u064A\u062C\u0647.",
    wikiUrl: "https://en.wikipedia.org/wiki/Troy",
    unescoUrl: "https://whc.unesco.org/en/list/849/"
  }),
  makeWorldLoc({
    id: "loc-aphrodisias",
    slug: "aphrodisias",
    code: "ANAT-011",
    name: "Aphrodisias",
    trName: "Afrodisias Antik Kenti",
    arName: "\u0623\u0641\u0631\u0648\u062F\u064A\u0633\u064A\u0627\u0633",
    city: "Karacasu, Ayd\u0131n",
    region: "T\xFCrkiye",
    country: "T\xFCrkiye",
    lat: 37.7092,
    lng: 28.7239,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Greco-Roman Marble City",
    dateText: "2nd c. BCE \u2013 6th c. CE",
    startYear: -150,
    endYear: 550,
    desc: "Renowned marble-carving capital housing the Temple of Aphrodite, the Sebasteion reliefs, a Tetrapylon gateway, and a 30,000-seat stadium.",
    trDesc: "Mermer heykelt\u0131ra\u015Fl\u0131k okulu, Sebasteion kabartmalar\u0131, Tetrapylon kap\u0131s\u0131 ve 30.000 ki\u015Filik stadyumuyla \xFCnl\xFC antik kenttir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0631\u062E\u0627\u0645\u064A\u0629 \u0627\u0634\u062A\u0647\u0631\u062A \u0628\u0645\u062F\u0631\u0633\u0629 \u0627\u0644\u0646\u062D\u062A \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0648\u0645\u0639\u0628\u062F \u0623\u0641\u0631\u0648\u062F\u064A\u062A \u0648\u0627\u0644\u0645\u0644\u0639\u0628 \u0627\u0644\u0623\u062B\u0631\u064A \u0627\u0644\u0643\u0628\u064A\u0631.",
    sig: "Preserves one of the best-intact Roman stadiums and most prolific sculpture workshops of Antiquity.",
    trSig: "Antik d\xFCnyan\u0131n en sa\u011Flam kalm\u0131\u015F Roma stadyumlar\u0131ndan birine ve heykel at\xF6lyelerine ev sahipli\u011Fi yapar.",
    arSig: "\u062A\u0636\u0645 \u0648\u0627\u062D\u062F\u0627\u064B \u0645\u0646 \u0623\u0641\u0636\u0644 \u0627\u0644\u0645\u0644\u0627\u0639\u0628 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u062D\u0641\u0638\u0627\u064B \u0648\u0623\u0628\u0631\u0632 \u0648\u0631\u0634 \u0627\u0644\u0646\u062D\u062A \u0641\u064A \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Aphrodisias",
    unescoUrl: "https://whc.unesco.org/en/list/1519/"
  }),
  // ── Expanded Europe Monuments & Heritage Sites (14) ──
  makeWorldLoc({
    id: "loc-pompeii",
    slug: "pompeii",
    code: "EUR-013",
    name: "Pompeii Archaeological Park",
    trName: "Pompeii Antik Kenti",
    arName: "\u0628\u0648\u0645\u0628\u064A \u0627\u0644\u0623\u062B\u0631\u064A\u0629",
    city: "Pompei, Campania",
    region: "Europe",
    country: "Italy",
    lat: 40.7509,
    lng: 14.4869,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Roman Empire",
    dateText: "6th c. BCE \u2013 79 CE",
    startYear: -550,
    endYear: 79,
    desc: "Roman commercial port buried beneath pumice and ash during the 79 CE eruption of Mount Vesuvius, preserving streets, villas, frescoes, and baths.",
    trDesc: "MS 79\u2019da Vez\xFCv Yanarda\u011F\u0131\u2019n\u0131n k\xFClleri alt\u0131nda kalarak sokaklar\u0131, villalar\u0131 ve freskleriyle g\xFCn\xFCm\xFCze ula\u015Fan Roma kentidir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u062F\u064F\u0641\u0646\u062A \u062A\u062D\u062A \u0631\u0645\u0627\u062F \u0628\u0631\u0643\u0627\u0646 \u0641\u064A\u0632\u0648\u0641 \u0639\u0627\u0645 79 \u0645\u064A\u0644\u0627\u062F\u064A \u0648\u062D\u0641\u0638\u062A \u0634\u0648\u0627\u0631\u0639\u0647\u0627 \u0648\u0628\u064A\u0648\u062A\u0647\u0627 \u0648\u062C\u062F\u0627\u0631\u064A\u0627\u062A\u0647\u0627.",
    sig: "Unmatched snapshot of everyday urban life, commerce, and domestic art in the 1st-century Roman world.",
    trSig: "1. y\xFCzy\u0131l Roma g\xFCndelik ya\u015Fam\u0131n\u0131n ve duvar resminin en eksiksiz arkeolojik tan\u0131\u011F\u0131d\u0131r.",
    arSig: "\u0623\u0634\u0645\u0644 \u0634\u0647\u0627\u062F\u0629 \u0623\u062B\u0631\u064A\u0629 \u0639\u0644\u0649 \u0627\u0644\u062D\u064A\u0627\u0629 \u0627\u0644\u062D\u0636\u0631\u064A\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0623\u0648\u0644 \u0627\u0644\u0645\u064A\u0644\u0627\u062F\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Pompeii",
    unescoUrl: "https://whc.unesco.org/en/list/829/"
  }),
  makeWorldLoc({
    id: "loc-st-peters",
    slug: "st-peters-basilica",
    code: "EUR-014",
    name: "St. Peter\u2019s Basilica",
    trName: "Aziz Petrus Bazilikas\u0131",
    arName: "\u0643\u0646\u064A\u0633\u0629 \u0627\u0644\u0642\u062F\u064A\u0633 \u0628\u0637\u0631\u0633",
    city: "Vatican City",
    region: "Europe",
    country: "Vatican City",
    lat: 41.9022,
    lng: 12.4539,
    category: "church",
    periodSlug: "modern",
    periodLabel: "High Renaissance & Baroque",
    dateText: "1506\u20131626 CE",
    startYear: 1506,
    endYear: 1626,
    desc: "Monumental Renaissance basilica designed successively by Bramante, Michelangelo, Maderno, and Bernini overlooking St. Peter\u2019s Square.",
    trDesc: "Bramante, Michelangelo, Maderno ve Bernini imzas\u0131n\u0131 ta\u015F\u0131yan an\u0131tsal R\xF6nesans ve Barok bazilikas\u0131d\u0131r.",
    arDesc: "\u0643\u0646\u064A\u0633\u0629 \u0639\u0635\u0631 \u0627\u0644\u0646\u0647\u0636\u0629 \u0627\u0644\u0636\u062E\u0645\u0629 \u0627\u0644\u062A\u064A \u0634\u0627\u0631\u0643 \u0641\u064A \u062A\u0635\u0645\u064A\u0645\u0647\u0627 \u0628\u0631\u0627\u0645\u0627\u0646\u062A\u064A \u0648\u0645\u064A\u0643\u064A\u0644\u0627\u0646\u062C\u0644\u0648 \u0648\u0628\u0631\u0646\u064A\u0646\u064A.",
    sig: "Crowning monument of Italian Renaissance dome engineering and Baroque urban colonnade design.",
    trSig: "\u0130talyan R\xF6nesans kubbe m\xFChendisli\u011Fi ve Barok meydan tasar\u0131m\u0131n\u0131n zirvesidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0642\u0628\u0627\u0628 \u0641\u064A \u0639\u0635\u0631 \u0627\u0644\u0646\u0647\u0636\u0629 \u0648\u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u0639\u0645\u0631\u0627\u0646\u064A \u0627\u0644\u0628\u0627\u0631\u0648\u0643\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/St._Peter%27s_Basilica",
    unescoUrl: "https://whc.unesco.org/en/list/286/"
  }),
  makeWorldLoc({
    id: "loc-pisa-tower",
    slug: "leaning-tower-of-pisa",
    code: "EUR-015",
    name: "Leaning Tower & Piazza dei Miracoli",
    trName: "Pisa Kulesi ve Mucizeler Meydan\u0131",
    arName: "\u0628\u0631\u062C \u0628\u064A\u0632\u0627 \u0627\u0644\u0645\u0627\u0626\u0644 \u0648\u0633\u0627\u062D\u0629 \u0627\u0644\u0645\u0639\u062C\u0632\u0627\u062A",
    city: "Pisa",
    region: "Europe",
    country: "Italy",
    lat: 43.723,
    lng: 10.3966,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Pisan Romanesque",
    dateText: "1173\u20131372 CE",
    startYear: 1173,
    endYear: 1372,
    desc: "Marble freestanding campanile and Romanesque cathedral ensemble famed for its unintended four-degree tilt on alluvial soil.",
    trDesc: "Yumu\u015Fak zeminden kaynaklanan e\u011Fimiyle d\xFCnyaca tan\u0131nan beyaz mermer Romanesk \xE7an kulesi ve katedral kompleksidir.",
    arDesc: "\u0628\u0631\u062C \u0623\u062C\u0631\u0627\u0633 \u0631\u062E\u0627\u0645\u064A \u0645\u0627\u0626\u0644 \u064A\u0634\u0643\u0644 \u0645\u0639 \u0627\u0644\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u062A\u062D\u0641\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u0633\u0643\u064A\u0629 \u0641\u064A \u0628\u064A\u0632\u0627.",
    sig: "Iconic triumph of medieval Italian stone arcading and modern geotechnical stabilization.",
    trSig: "Orta \xC7a\u011F \u0130talyan mermer i\u015F\xE7ili\u011Fi ve modern zemin sabitleme m\xFChendisli\u011Finin simgesidir.",
    arSig: "\u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u0633\u0643\u064A\u0629 \u0627\u0644\u0625\u064A\u0637\u0627\u0644\u064A\u0629 \u0648\u062A\u0642\u0646\u064A\u0627\u062A \u0627\u0644\u062A\u062F\u0639\u064A\u0645 \u0627\u0644\u0647\u0646\u062F\u0633\u064A \u0627\u0644\u062D\u062F\u064A\u062B\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Leaning_Tower_of_Pisa",
    unescoUrl: "https://whc.unesco.org/en/list/395/"
  }),
  makeWorldLoc({
    id: "loc-florence-duomo",
    slug: "florence-cathedral",
    code: "EUR-016",
    name: "Florence Cathedral (Santa Maria del Fiore)",
    trName: "Floransa Katedrali (Duomo)",
    arName: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0641\u0644\u0648\u0631\u0646\u0633\u0627",
    city: "Florence",
    region: "Europe",
    country: "Italy",
    lat: 43.7731,
    lng: 11.256,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "Early Renaissance",
    dateText: "1296\u20131436 CE",
    startYear: 1296,
    endYear: 1436,
    desc: "Polychrome marble cathedral crowned by Filippo Brunelleschi\u2019s self-supporting double-shell herringbone brick dome.",
    trDesc: "Filippo Brunelleschi\u2019nin iskele kurmadan in\u015Fa etti\u011Fi \xE7ift kabuklu tu\u011Fla kubbesiyle tan\u0131nan Floransa Katedrali\u2019dir.",
    arDesc: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0627\u0644\u0631\u062E\u0627\u0645 \u0627\u0644\u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0623\u0644\u0648\u0627\u0646 \u0627\u0644\u062A\u064A \u062A\u062A\u0648\u062C\u0647\u0627 \u0642\u0628\u0629 \u0628\u0631\u0648\u0646\u0644\u064A\u0633\u0643\u064A \u0630\u0627\u062A \u0627\u0644\u0642\u0634\u0631\u0629 \u0627\u0644\u0645\u0632\u062F\u0648\u062C\u0629.",
    sig: "Inaugurated the architectural Italian Renaissance with the largest masonry dome ever built.",
    trSig: "D\xFCnyan\u0131n en b\xFCy\xFCk y\u0131\u011Fma tu\u011Fla kubbesiyle \u0130talyan R\xF6nesans mimarisini ba\u015Flatan yap\u0131d\u0131r.",
    arSig: "\u0623\u0637\u0644\u0642\u062A \u0639\u0635\u0631 \u0627\u0644\u0646\u0647\u0636\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0628\u0623\u0643\u0628\u0631 \u0642\u0628\u0629 \u0637\u0648\u0628\u064A\u0629 \u0628\u064F\u0646\u064A\u062A \u0639\u0644\u0649 \u0627\u0644\u0625\u0637\u0644\u0627\u0642.",
    wikiUrl: "https://en.wikipedia.org/wiki/Florence_Cathedral",
    unescoUrl: "https://whc.unesco.org/en/list/174/"
  }),
  makeWorldLoc({
    id: "loc-versailles",
    slug: "palace-of-versailles",
    code: "EUR-017",
    name: "Palace of Versailles",
    trName: "Versay Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0641\u0631\u0633\u0627\u064A",
    city: "Versailles",
    region: "Europe",
    country: "France",
    lat: 48.8049,
    lng: 2.1204,
    category: "palace",
    periodSlug: "modern",
    periodLabel: "French Classical Baroque",
    dateText: "1661\u20131715 CE",
    startYear: 1661,
    endYear: 1715,
    desc: "Royal chateau expanded under Louis XIV by Le Vau, Mansart, and landscape architect Andr\xE9 Le N\xF4tre, featuring the Hall of Mirrors and formal gardens.",
    trDesc: "XIV. Louis d\xF6neminde in\u015Fa edilen, Aynalar Galerisi ve geometrik bah\xE7eleriyle \xFCnl\xFC kraliyet saray\u0131d\u0131r.",
    arDesc: "\u0627\u0644\u0642\u0635\u0631 \u0627\u0644\u0645\u0644\u0643\u064A \u0627\u0644\u0641\u0631\u0646\u0633\u064A \u0627\u0644\u0634\u0647\u064A\u0631 \u0628\u0642\u0627\u0639\u0629 \u0627\u0644\u0645\u0631\u0627\u064A\u0627 \u0648\u062D\u062F\u0627\u0626\u0642\u0647 \u0627\u0644\u0647\u0646\u062F\u0633\u064A\u0629 \u0627\u0644\u0648\u0627\u0633\u0639\u0629.",
    sig: "Defined European absolutist palace planning and Baroque landscape symmetry for two centuries.",
    trSig: "\u0130ki y\xFCzy\u0131l boyunca Avrupa saray mimarisi ve peyzaj d\xFCzenlemesinin ba\u015Fl\u0131ca modeli olmu\u015Ftur.",
    arSig: "\u0634\u0643\u0644 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0623\u0628\u0631\u0632 \u0644\u0644\u0642\u0635\u0648\u0631 \u0627\u0644\u0623\u0648\u0631\u0648\u0628\u064A\u0629 \u0648\u062A\u0646\u0633\u064A\u0642 \u0627\u0644\u062D\u062F\u0627\u0626\u0642 \u0627\u0644\u0628\u0627\u0631\u0648\u0643\u064A\u0629 \u0644\u0642\u0631\u0646\u064A\u0646.",
    wikiUrl: "https://en.wikipedia.org/wiki/Palace_of_Versailles",
    unescoUrl: "https://whc.unesco.org/en/list/83/"
  }),
  makeWorldLoc({
    id: "loc-mont-saint-michel",
    slug: "mont-saint-michel",
    code: "EUR-018",
    name: "Mont-Saint-Michel Abbey",
    trName: "Mont-Saint-Michel Manast\u0131r\u0131",
    arName: "\u062F\u064A\u0631 \u0645\u0648\u0646\u062A \u0633\u0627\u0646 \u0645\u064A\u0634\u064A\u0644",
    city: "Normandy",
    region: "Europe",
    country: "France",
    lat: 48.6361,
    lng: -1.5115,
    category: "fortress",
    periodSlug: "medieval",
    periodLabel: "Gothic & Carolingian",
    dateText: "8th\u201316th c. CE",
    startYear: 708,
    endYear: 1521,
    desc: "Tidal granite island topped by a fortified Gothic Benedictine abbey rising dramatically above Europe\u2019s largest tidal sandbanks.",
    trDesc: "Avrupa\u2019n\u0131n en b\xFCy\xFCk gelgit ovalar\u0131ndan y\xFCkselen granit ada \xFCzerindeki surlu Gotik Benediktin manast\u0131r\u0131d\u0131r.",
    arDesc: "\u062C\u0632\u064A\u0631\u0629 \u0645\u062F\u0651\u064A\u0629 \u064A\u062A\u0648\u062C\u0647\u0627 \u062F\u064A\u0631 \u0642\u0648\u0637\u064A \u0645\u062D\u0635\u0646 \u064A\u0631\u062A\u0641\u0639 \u0641\u0648\u0642 \u0627\u0644\u0633\u0647\u0648\u0644 \u0627\u0644\u0631\u0645\u0644\u064A\u0629 \u0641\u064A \u0646\u0648\u0631\u0645\u0627\u0646\u062F\u064A.",
    sig: "Virtuoso adaptation of medieval monastic architecture to steep granite coastal terrain.",
    trSig: "Orta \xC7a\u011F manast\u0131r ve kale mimarisinin sarp ada co\u011Frafyas\u0131na ola\u011Fan\xFCst\xFC uyumudur.",
    arSig: "\u0625\u0628\u062F\u0627\u0639 \u0645\u0639\u0645\u0627\u0631\u064A \u0641\u0631\u064A\u062F \u064A\u0637\u0648\u0651\u0639 \u0627\u0644\u062F\u064A\u0631 \u0627\u0644\u0642\u0648\u0637\u064A \u0627\u0644\u062D\u0635\u064A\u0646 \u0644\u0637\u0628\u064A\u0639\u0629 \u0627\u0644\u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0635\u062E\u0631\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Mont-Saint-Michel",
    unescoUrl: "https://whc.unesco.org/en/list/80/"
  }),
  makeWorldLoc({
    id: "loc-knossos",
    slug: "palace-of-knossos",
    code: "EUR-019",
    name: "Palace of Knossos",
    trName: "Knossos Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0643\u0646\u0648\u0633\u0648\u0633",
    city: "Heraklion, Crete",
    region: "Europe",
    country: "Greece",
    lat: 35.298,
    lng: 25.1632,
    category: "palace",
    periodSlug: "ancient",
    periodLabel: "Minoan Bronze Age",
    dateText: "c. 1900\u20131350 BCE",
    startYear: -1900,
    endYear: -1350,
    desc: "Sprawling multi-story Minoan palace complex famous for red tapered columns, dolphin and bull-leaping frescoes, and labyrinthine storerooms.",
    trDesc: "K\u0131rm\u0131z\u0131 s\xFCtunlar\u0131, bo\u011Fa atlay\u0131\u015F\u0131 freskleri ve labirent planl\u0131 koridorlar\u0131yla \xFCnl\xFC Minos Uygarl\u0131\u011F\u0131 merkezidir.",
    arDesc: "\u0627\u0644\u0645\u062C\u0645\u0639 \u0627\u0644\u0645\u0644\u0643\u064A \u0627\u0644\u0645\u064A\u0646\u0648\u0633\u064A \u0627\u0644\u0634\u0647\u064A\u0631 \u0628\u0623\u0639\u0645\u062F\u062A\u0647 \u0627\u0644\u062D\u0645\u0631\u0627\u0621 \u0648\u0644\u0648\u062D\u0627\u062A\u0647 \u0627\u0644\u062C\u062F\u0627\u0631\u064A\u0629 \u0648\u062A\u062E\u0637\u064A\u0637\u0647 \u0627\u0644\u0645\u062A\u0634\u0627\u0628\u0643.",
    sig: "Political and ceremonial center of Europe\u2019s earliest literate Bronze Age civilization.",
    trSig: "Avrupa\u2019n\u0131n yaz\u0131 kullanan en erken Tun\xE7 \xC7a\u011F\u0131 uygarl\u0131\u011F\u0131 Minoslar\u0131n ba\u015Fkenti kabul edilir.",
    arSig: "\u0627\u0644\u0645\u0631\u0643\u0632 \u0627\u0644\u0633\u064A\u0627\u0633\u064A \u0648\u0627\u0644\u0637\u0642\u0633\u064A \u0644\u0623\u0642\u062F\u0645 \u062D\u0636\u0627\u0631\u0629 \u0645\u0643\u062A\u0648\u0628\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u0628\u0631\u0648\u0646\u0632\u064A \u0628\u0623\u0648\u0631\u0648\u0628\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Knossos"
  }),
  makeWorldLoc({
    id: "loc-delphi",
    slug: "sanctuary-of-delphi",
    code: "EUR-020",
    name: "Sanctuary of Delphi",
    trName: "Delfi Kutsal Alan\u0131",
    arName: "\u0645\u0644\u0627\u0630 \u062F\u0644\u0641\u064A \u0627\u0644\u0623\u062B\u0631\u064A",
    city: "Phocis",
    region: "Europe",
    country: "Greece",
    lat: 38.4824,
    lng: 22.501,
    elevationM: 570,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Classical Greek",
    dateText: "8th c. BCE \u2013 4th c. CE",
    startYear: -750,
    endYear: 390,
    desc: "Mountain sanctuary on Mount Parnassus housing the Temple of Apollo, Treasury of the Athenians, theatre, and ancient Pythian oracle.",
    trDesc: "Parnassos Da\u011F\u0131 yamac\u0131nda Apollon Tap\u0131na\u011F\u0131, tiyatro ve antik kehanet merkezini bar\u0131nd\u0131ran Panhelenik kutsal aland\u0131r.",
    arDesc: "\u0645\u0644\u0627\u0630 \u062C\u0628\u0644\u064A \u0639\u0644\u0649 \u0633\u0641\u0648\u062D \u0628\u0627\u0631\u0646\u0627\u0633\u0648\u0633 \u064A\u0636\u0645 \u0645\u0639\u0628\u062F \u0623\u0628\u0648\u0644\u0648 \u0648\u0627\u0644\u0645\u0633\u0631\u062D \u0627\u0644\u0623\u062B\u0631\u064A \u0648\u0645\u0631\u0643\u0632 \u0627\u0644\u0646\u0628\u0648\u0621\u0629.",
    sig: "Considered the navel (omphalos) of the classical Greek world for civic diplomacy and culture.",
    trSig: "Antik Yunan d\xFCnyas\u0131nda siyaset ve k\xFClt\xFCr\xFCn merkezi (omphalos) say\u0131lm\u0131\u015Ft\u0131r.",
    arSig: "\u0643\u0627\u0646 \u064A\u064F\u0639\u062F \u0633\u064F\u0631\u0651\u0629 \u0627\u0644\u0639\u0627\u0644\u0645 \u0627\u0644\u064A\u0648\u0646\u0627\u0646\u064A \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A \u0648\u0645\u0631\u0643\u0632\u0627\u064B \u0644\u0644\u0646\u0628\u0648\u0621\u0629 \u0648\u0627\u0644\u062F\u0628\u0644\u0648\u0645\u0627\u0633\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Delphi",
    unescoUrl: "https://whc.unesco.org/en/list/393/"
  }),
  makeWorldLoc({
    id: "loc-cordoba-mezquita",
    slug: "mosque-cathedral-of-cordoba",
    code: "EUR-021",
    name: "Mosque\u2013Cathedral of C\xF3rdoba",
    trName: "Kurtuba Ulu Camii ve Katedrali",
    arName: "\u0645\u0633\u062C\u062F \u0642\u0631\u0637\u0628\u0629 \u0627\u0644\u0643\u0628\u064A\u0631",
    city: "C\xF3rdoba",
    region: "Europe",
    country: "Spain",
    lat: 37.8789,
    lng: -4.7794,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Umayyad Al-Andalus & Renaissance",
    dateText: "784\u2013987 CE",
    startYear: 784,
    endYear: 987,
    desc: "Hypostyle prayer hall supported by 856 jasper, onyx, and marble columns crowned with double-tiered red-and-white horseshoe arches.",
    trDesc: "856 mermer s\xFCtun \xFCzerinde y\xFCkselen \xE7ift katl\u0131 k\u0131rm\u0131z\u0131-beyaz at nal\u0131 kemerleriyle \xFCnl\xFC End\xFCl\xFCs miras\u0131d\u0131r.",
    arDesc: "\u0642\u0627\u0639\u0629 \u0635\u0644\u0627\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u062A\u0636\u0645 856 \u0639\u0645\u0648\u062F\u0627\u064B \u0648\u0623\u0642\u0648\u0627\u0633\u0627\u064B \u0645\u0632\u062F\u0648\u062C\u0629 \u0628\u0627\u0644\u0644\u0648\u0646\u064A\u0646 \u0627\u0644\u0623\u062D\u0645\u0631 \u0648\u0627\u0644\u0623\u0628\u064A\u0636 \u0645\u0646 \u0639\u0647\u062F \u0627\u0644\u0623\u0645\u0648\u064A\u064A\u0646 \u0641\u064A \u0627\u0644\u0623\u0646\u062F\u0644\u0633.",
    sig: "Landmark of Western Islamic structural ingenuity later integrated with a Renaissance choir.",
    trSig: "Bat\u0131 \u0130slam mimarisinin m\xFChendislik harikas\u0131 olarak R\xF6nesans korosuyla b\xFCt\xFCnle\u015Fmi\u015F an\u0131tt\u0131r.",
    arSig: "\u0645\u0639\u0644\u0645 \u0628\u0627\u0631\u0632 \u0641\u064A \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629 \u0628\u0627\u0644\u0623\u0646\u062F\u0644\u0633.",
    wikiUrl: "https://en.wikipedia.org/wiki/Mosque%E2%80%93Cathedral_of_C%C3%B3rdoba",
    unescoUrl: "https://whc.unesco.org/en/list/313/"
  }),
  makeWorldLoc({
    id: "loc-belem-tower",
    slug: "belem-tower",
    code: "EUR-022",
    name: "Bel\xE9m Tower",
    trName: "Bel\xE9m Kulesi",
    arName: "\u0628\u0631\u062C \u0628\u064A\u0644\u064A\u0645",
    city: "Lisbon",
    region: "Europe",
    country: "Portugal",
    lat: 38.6916,
    lng: -9.216,
    category: "fortress",
    periodSlug: "modern",
    periodLabel: "Portuguese Manueline",
    dateText: "1514\u20131520 CE",
    startYear: 1514,
    endYear: 1520,
    desc: "Fortified Tagus River bastion and ceremonial maritime gateway carved with twisted rope motifs, armillary spheres, and Moorish watch turrets.",
    trDesc: "Tejo Nehri a\u011Fz\u0131nda Lizbon liman\u0131n\u0131 koruyan, Manueline tarz\u0131 denizcilik s\xFCslemeleriyle bezeli kale kulesidir.",
    arDesc: "\u0628\u0631\u062C \u062F\u0641\u0627\u0639\u064A \u0639\u0644\u0649 \u0636\u0641\u0627\u0641 \u0646\u0647\u0631 \u0627\u0644\u062A\u0627\u062C\u0647 \u064A\u0645\u062B\u0644 \u0630\u0631\u0648\u0629 \u0627\u0644\u0637\u0631\u0627\u0632 \u0627\u0644\u0645\u0627\u0646\u0648\u064A\u0644\u064A \u0648\u0639\u0635\u0631 \u0627\u0644\u0627\u0643\u062A\u0634\u0627\u0641\u0627\u062A \u0627\u0644\u0628\u0631\u062A\u063A\u0627\u0644\u064A.",
    sig: "Emblem of the Age of Maritime Exploration along Lisbon\u2019s Atlantic harbor.",
    trSig: "Co\u011Frafi Ke\u015Fifler \xE7a\u011F\u0131n\u0131n Lizbon k\u0131y\u0131lar\u0131ndaki mimari simgesidir.",
    arSig: "\u0631\u0645\u0632 \u0639\u0635\u0631 \u0627\u0644\u0627\u0643\u062A\u0634\u0627\u0641\u0627\u062A \u0627\u0644\u0628\u062D\u0631\u064A\u0629 \u0639\u0644\u0649 \u0633\u0648\u0627\u062D\u0644 \u0644\u0634\u0628\u0648\u0646\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Bel%C3%A9m_Tower",
    unescoUrl: "https://whc.unesco.org/en/list/263/"
  }),
  makeWorldLoc({
    id: "loc-prague-castle",
    slug: "prague-castle",
    code: "EUR-023",
    name: "Prague Castle (Hrad\u010Dany)",
    trName: "Prag Kalesi",
    arName: "\u0642\u0644\u0639\u0629 \u0628\u0631\u0627\u063A",
    city: "Prague",
    region: "Europe",
    country: "Czechia",
    lat: 50.0911,
    lng: 14.4016,
    category: "palace",
    periodSlug: "medieval",
    periodLabel: "Gothic to Baroque",
    dateText: "c. 880\u20131775 CE",
    startYear: 880,
    endYear: 1775,
    desc: "World\u2019s largest ancient castle complex encompassing St. Vitus Cathedral, Vladislav Hall, Golden Lane, and Romanesque basilicas.",
    trDesc: "Aziz Vitus Katedrali ve Vladislav Salonu\u2019nu kapsayan d\xFCnyan\u0131n en b\xFCy\xFCk tarihi kale kompleksidir.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u062C\u0645\u0639 \u0642\u0644\u0639\u0629 \u062A\u0627\u0631\u064A\u062E\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645\u060C \u064A\u0636\u0645 \u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0627\u0644\u0642\u062F\u064A\u0633 \u0641\u064A\u062A\u0648\u0633 \u0648\u0642\u0627\u0639\u0627\u062A \u0645\u0644\u0643\u064A\u0629 \u0642\u0648\u0637\u064A\u0629.",
    sig: "Continuous political seat of Bohemian monarchs and presidents overlooking the Vltava.",
    trSig: "Bohemya krallar\u0131ndan g\xFCn\xFCm\xFCze kesintisiz y\xF6netim merkezi olmu\u015Ftur.",
    arSig: "\u0645\u0642\u0631 \u0627\u0644\u062D\u0643\u0645 \u0627\u0644\u0645\u062A\u0648\u0627\u0635\u0644 \u0644\u0645\u0644\u0648\u0643 \u0628\u0648\u0647\u064A\u0645\u064A\u0627 \u0648\u0627\u0644\u062A\u0634\u064A\u0643 \u0639\u0628\u0631 \u0627\u0644\u0642\u0631\u0648\u0646.",
    wikiUrl: "https://en.wikipedia.org/wiki/Prague_Castle",
    unescoUrl: "https://whc.unesco.org/en/list/616/"
  }),
  makeWorldLoc({
    id: "loc-schonbrunn",
    slug: "schonbrunn-palace",
    code: "EUR-024",
    name: "Sch\xF6nbrunn Palace",
    trName: "Sch\xF6nbrunn Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0634\u0648\u0646\u0628\u0631\u0648\u0646",
    city: "Vienna",
    region: "Europe",
    country: "Austria",
    lat: 48.1849,
    lng: 16.3122,
    category: "palace",
    periodSlug: "modern",
    periodLabel: "Imperial Habsburg Baroque",
    dateText: "1696\u20131775 CE",
    startYear: 1696,
    endYear: 1775,
    desc: "1,441-room Baroque summer residence of the Habsburg dynasty featuring the Gloriette pavilion, Great Gallery, and the world\u2019s oldest zoological garden.",
    trDesc: "Habsburg hanedan\u0131n\u0131n 1.441 odal\u0131 Barok yazl\u0131k saray\u0131 ve Gloriette bah\xE7e kompleksidir.",
    arDesc: "\u0627\u0644\u0642\u0635\u0631 \u0627\u0644\u0635\u064A\u0641\u064A \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A \u0644\u0639\u0627\u0626\u0644\u0629 \u0647\u0627\u0628\u0633\u0628\u0648\u0631\u063A \u0641\u064A \u0641\u064A\u064A\u0646\u0627 \u0648\u064A\u0636\u0645 1441 \u063A\u0631\u0641\u0629 \u0648\u062D\u062F\u0627\u0626\u0642 \u0628\u0627\u0631\u0648\u0643\u064A\u0629.",
    sig: "Ensemble monument of Rococo interiors and Habsburg imperial urban patronage.",
    trSig: "Rokoko i\xE7 mek\xE2n sanat\u0131 ve Habsburg imparatorluk miras\u0131n\u0131n ba\u015Fyap\u0131t\u0131d\u0131r.",
    arSig: "\u0646\u0645\u0648\u0630\u062C \u0628\u0627\u0631\u0632 \u0644\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u0639\u0644\u0649 \u0637\u0631\u0627\u0632 \u0627\u0644\u0631\u0648\u0643\u0648\u0643\u0648 \u0648\u0627\u0644\u0625\u0631\u062B \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sch%C3%B6nbrunn_Palace",
    unescoUrl: "https://whc.unesco.org/en/list/786/"
  }),
  makeWorldLoc({
    id: "loc-cologne-cathedral",
    slug: "cologne-cathedral",
    code: "EUR-025",
    name: "Cologne Cathedral",
    trName: "K\xF6ln Katedrali",
    arName: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0643\u0648\u0644\u0648\u0646\u064A\u0627",
    city: "Cologne",
    region: "Europe",
    country: "Germany",
    lat: 50.9413,
    lng: 6.9583,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "High Gothic",
    dateText: "1248\u20131880 CE",
    startYear: 1248,
    endYear: 1880,
    desc: "Twin-spired 157-metre High Gothic cathedral flanking the Rhine, housing the golden Shrine of the Three Kings and medieval stained glass.",
    trDesc: "157 metrelik ikiz kuleleriyle Ren k\u0131y\u0131s\u0131nda y\xFCkselen Y\xFCksek Gotik katedraldir.",
    arDesc: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0642\u0648\u0637\u064A\u0629 \u0634\u0627\u0645\u062E\u0629 \u0628\u0628\u0631\u062C\u064A\u0646 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 157 \u0645\u062A\u0631\u0627\u064B \u0639\u0644\u0649 \u0636\u0641\u0627\u0641 \u0646\u0647\u0631 \u0627\u0644\u0631\u0627\u064A\u0646.",
    sig: "Exemplar of medieval Northern European Gothic verticality completed faithfully from original 13th-century plans.",
    trSig: "13. y\xFCzy\u0131l \xF6zg\xFCn planlar\u0131na sad\u0131k kal\u0131narak tamamlanan Kuzey Avrupa Gotik \u015Faheseridir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0648\u0637\u064A\u0629 \u0627\u0644\u0634\u0645\u0627\u0644\u064A\u0629 \u0627\u0644\u0645\u0628\u0646\u064A\u0629 \u0648\u0641\u0642 \u0627\u0644\u0645\u062E\u0637\u0637\u0627\u062A \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0644\u0644\u0642\u0631\u0646 \u0627\u0644\u062B\u0627\u0644\u062B \u0639\u0634\u0631.",
    wikiUrl: "https://en.wikipedia.org/wiki/Cologne_Cathedral",
    unescoUrl: "https://whc.unesco.org/en/list/292/"
  }),
  makeWorldLoc({
    id: "loc-westminster-abbey",
    slug: "westminster-abbey",
    code: "EUR-026",
    name: "Westminster Abbey",
    trName: "Westminster Manast\u0131r Kilisesi",
    arName: "\u062F\u064A\u0631 \u0648\u0633\u062A\u0645\u0646\u0633\u062A\u0631",
    city: "London",
    region: "Europe",
    country: "United Kingdom",
    lat: 51.4994,
    lng: -0.1273,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "English & Perpendicular Gothic",
    dateText: "1065\u20131745 CE",
    startYear: 1065,
    endYear: 1745,
    desc: "Gothic royal abbey church beside Parliament serving as coronation church since 1066 and burial site of monarchs, scientists, and poets.",
    trDesc: "1066\u2019dan bu yana ta\xE7 giyme t\xF6renlerine ev sahipli\u011Fi yapan Londra\u2019daki kraliyet Gotik kilisesidir.",
    arDesc: "\u0643\u0646\u064A\u0633\u0629 \u0627\u0644\u062A\u062A\u0648\u064A\u062C \u0627\u0644\u0645\u0644\u0643\u064A\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0641\u064A \u0644\u0646\u062F\u0646 \u0645\u0646\u0630 \u0639\u0627\u0645 1066 \u0648\u0645\u062B\u0648\u0649 \u0627\u0644\u0639\u062F\u064A\u062F \u0645\u0646 \u0627\u0644\u0645\u0644\u0648\u0643 \u0648\u0627\u0644\u0639\u0644\u0645\u0627\u0621.",
    sig: "Architectural showcase spanning Early English Gothic vaults and Henry VII\u2019s fan-vaulted Lady Chapel.",
    trSig: "\u0130ngiliz Gotik tonoz sanat\u0131n\u0131 ve y\xFCzy\u0131llara yay\u0131lan devlet tarihini yans\u0131t\u0131r.",
    arSig: "\u062A\u062D\u0641\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0648\u0637\u064A\u0629 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u0648\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u062A\u062A\u0648\u064A\u062C \u0627\u0644\u0645\u0644\u0643\u064A \u0639\u0628\u0631 \u0627\u0644\u0642\u0631\u0648\u0646.",
    wikiUrl: "https://en.wikipedia.org/wiki/Westminster_Abbey",
    unescoUrl: "https://whc.unesco.org/en/list/426/"
  }),
  // ── Expanded MENA & Central Asia (8) ──
  makeWorldLoc({
    id: "loc-abu-simbel",
    slug: "abu-simbel-temples",
    code: "MENA-009",
    name: "Abu Simbel Temples",
    trName: "Ebu Simbel Tap\u0131naklar\u0131",
    arName: "\u0645\u0639\u0628\u062F\u0627 \u0623\u0628\u0648 \u0633\u0645\u0628\u0644",
    city: "Aswan Governorate",
    region: "MENA",
    country: "Egypt",
    lat: 22.3372,
    lng: 31.6258,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "New Kingdom Ramesside",
    dateText: "c. 1264\u20131244 BCE",
    startYear: -1264,
    endYear: -1244,
    desc: "Pair of rock-cut Nubian temples sculpted under Pharaoh Ramesses II and relocated block-by-block in the 1960s above Lake Nasser.",
    trDesc: "II. Ramses taraf\u0131ndan kayaya oydurulan ve 1960\u2019larda Nas\u0131r G\xF6l\xFC sular\u0131ndan kurtar\u0131lmak \xFCzere ta\u015F\u0131nan dev tap\u0131naklard\u0131r.",
    arDesc: "\u0645\u0639\u0628\u062F\u0627\u0646 \u0645\u0646\u062D\u0648\u062A\u0627\u0646 \u0641\u064A \u0627\u0644\u0635\u062E\u0631 \u0634\u064A\u062F\u0647\u0645\u0627 \u0631\u0645\u0633\u064A\u0633 \u0627\u0644\u062B\u0627\u0646\u064A \u0648\u062A\u0645 \u0646\u0642\u0644\u0647\u0645\u0627 \u062F\u0648\u0644\u064A\u0627\u064B \u0644\u0625\u0646\u0642\u0627\u0630\u0647\u0645\u0627 \u0645\u0646 \u0645\u064A\u0627\u0647 \u0627\u0644\u0633\u062F \u0627\u0644\u0639\u0627\u0644\u064A.",
    sig: "Aligned so sunlight illuminates the inner sanctuary twice yearly and symbol of UNESCO\u2019s global salvage campaign.",
    trSig: "Y\u0131lda iki kez g\xFCne\u015F \u0131\u015F\u0131\u011F\u0131n\u0131n i\xE7 suna\u011F\u0131 ayd\u0131nlatmas\u0131 ve UNESCO kurtarma operasyonuyla \xFCnl\xFCd\xFCr.",
    arSig: "\u064A\u0634\u062A\u0647\u0631 \u0628\u062A\u0639\u0627\u0645\u062F \u0627\u0644\u0634\u0645\u0633 \u0639\u0644\u0649 \u0642\u062F\u0633 \u0627\u0644\u0623\u0642\u062F\u0627\u0633 \u0645\u0631\u062A\u064A\u0646 \u0633\u0646\u0648\u064A\u0627\u064B \u0648\u0628\u062D\u0645\u0644\u0629 \u0627\u0644\u064A\u0648\u0646\u0633\u0643\u0648 \u0644\u0625\u0646\u0642\u0627\u0630\u0647.",
    wikiUrl: "https://en.wikipedia.org/wiki/Abu_Simbel",
    unescoUrl: "https://whc.unesco.org/en/list/88/"
  }),
  makeWorldLoc({
    id: "loc-palmyra",
    slug: "ancient-city-of-palmyra",
    code: "MENA-010",
    name: "Ancient City of Palmyra",
    trName: "Palmira Antik Kenti",
    arName: "\u0645\u062F\u064A\u0646\u0629 \u062A\u062F\u0645\u0631 \u0627\u0644\u0623\u062B\u0631\u064A\u0629",
    city: "Tadmur, Homs",
    region: "MENA",
    country: "Syria",
    lat: 34.5503,
    lng: 38.2683,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Greco-Roman & Semitic Oasis",
    dateText: "1st\u20133rd c. CE",
    startYear: 32,
    endYear: 273,
    desc: "Caravan oasis capital featuring the Great Colonnade, Tetrapylon, Roman theatre, and limestone tower tombs blending Greco-Roman and Near Eastern forms.",
    trDesc: "S\xFCtunlu caddesi, tiyatrosu ve an\u0131tsal kule mezarlar\u0131yla Do\u011Fu-Bat\u0131 sentezli \xE7\xF6l vahas\u0131 ba\u015Fkentidir.",
    arDesc: "\u062D\u0627\u0636\u0631\u0629 \u0627\u0644\u0642\u0648\u0627\u0641\u0644 \u0627\u0644\u0635\u062D\u0631\u0627\u0648\u064A\u0629 \u0627\u0644\u0634\u0647\u064A\u0631\u0629 \u0628\u0627\u0644\u0634\u0627\u0631\u0639 \u0627\u0644\u0645\u0639\u0645\u062F \u0648\u0627\u0644\u0645\u0633\u0631\u062D \u0648\u0627\u0644\u0645\u062F\u0627\u0641\u0646 \u0627\u0644\u0628\u0631\u062C\u064A\u0629.",
    sig: "Premier caravan crossroads linking the Mediterranean world with Mesopotamia and Persia.",
    trSig: "Akdeniz d\xFCnyas\u0131n\u0131 Mezopotamya ve \u0130ran\u2019a ba\u011Flayan kervan yollar\u0131n\u0131n merkezidir.",
    arSig: "\u0645\u0644\u062A\u0642\u0649 \u0627\u0644\u0642\u0648\u0627\u0641\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A \u0627\u0644\u0630\u064A \u0631\u0628\u0637 \u0627\u0644\u0628\u062D\u0631 \u0627\u0644\u0645\u062A\u0648\u0633\u0637 \u0628\u0628\u0644\u0627\u062F \u0627\u0644\u0631\u0627\u0641\u062F\u064A\u0646 \u0648\u0641\u0627\u0631\u0633.",
    wikiUrl: "https://en.wikipedia.org/wiki/Palmyra",
    unescoUrl: "https://whc.unesco.org/en/list/23/"
  }),
  makeWorldLoc({
    id: "loc-jerash",
    slug: "ancient-jerash",
    code: "MENA-011",
    name: "Ancient City of Jerash (Gerasa)",
    trName: "Cera\u015F Antik Kenti",
    arName: "\u0645\u062F\u064A\u0646\u0629 \u062C\u0631\u0634 \u0627\u0644\u0623\u062B\u0631\u064A\u0629",
    city: "Jerash",
    region: "MENA",
    country: "Jordan",
    lat: 32.2808,
    lng: 35.8914,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Roman Decapolis",
    dateText: "1st\u20133rd c. CE",
    startYear: 60,
    endYear: 250,
    desc: "Preserved Decapolis city framed by Hadrian\u2019s Arch, an elliptical colonnaded Oval Plaza, Cardo Maximus, and twin limestone theatres.",
    trDesc: "Hadrian Tak\u0131, eliptik s\xFCtunlu Oval Meydan\u0131 ve Cardo Maximus caddesiyle iyi korunmu\u015F Roma Dekapolis kentidir.",
    arDesc: "\u0625\u062D\u062F\u0649 \u0623\u0628\u0631\u0632 \u0645\u062F\u0646 \u0627\u0644\u062F\u064A\u0643\u0627\u0628\u0648\u0644\u0633 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629\u060C \u0648\u062A\u0634\u062A\u0647\u0631 \u0628\u0627\u0644\u0633\u0627\u062D\u0629 \u0627\u0644\u0628\u064A\u0636\u0627\u0648\u064A\u0629 \u0648\u0642\u0648\u0633 \u0647\u0627\u062F\u0631\u064A\u0627\u0646 \u0648\u0627\u0644\u0634\u0627\u0631\u0639 \u0627\u0644\u0645\u0639\u0645\u062F.",
    sig: "Showcases complete provincial Roman urban geometry across the Levant.",
    trSig: "Do\u011Fu Akdeniz\u2019deki Roma \u015Fehir planlamas\u0131n\u0131n en eksiksiz \xF6rneklerinden biridir.",
    arSig: "\u0646\u0645\u0648\u0630\u062C \u0645\u062A\u0643\u0627\u0645\u0644 \u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u0645\u0634\u0631\u0642 \u0627\u0644\u0639\u0631\u0628\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Jerash"
  }),
  makeWorldLoc({
    id: "loc-isfahan-naqsh",
    slug: "naqsh-e-jahan-square",
    code: "MENA-012",
    name: "Naqsh-e Jahan Square & Shah Mosque",
    trName: "Nak\u015F-\u0131 Cihan Meydan\u0131 ve \u015Eah Camii",
    arName: "\u0645\u064A\u062F\u0627\u0646 \u0646\u0642\u0634 \u062C\u0647\u0627\u0646 \u0648\u0645\u0633\u062C\u062F \u0627\u0644\u0634\u0627\u0647",
    city: "Isfahan",
    region: "MENA",
    country: "Iran",
    lat: 32.6575,
    lng: 51.6775,
    category: "mosque",
    periodSlug: "modern",
    periodLabel: "Safavid Imperial",
    dateText: "1598\u20131629 CE",
    startYear: 1598,
    endYear: 1629,
    desc: "Grand 17th-century Safavid urban plaza bordered by azure mosaic-tiled Shah Mosque, Sheikh Lotfollah Mosque, Ali Qapu Palace, and Imperial Bazaar.",
    trDesc: "Turkuaz \xE7inili \u015Eah Camii, \u015Eeyh L\xFCtfullah Camii, Ali Kap\u0131 Saray\u0131 ve \xC7ar\u015F\u0131y\u0131 \xE7evreleyen Safevi kent meydan\u0131d\u0131r.",
    arDesc: "\u0633\u0627\u062D\u0629 \u0635\u0641\u0648\u064A\u0629 \u0645\u0647\u064A\u0628\u0629 \u062A\u062D\u064A\u0637 \u0628\u0647\u0627 \u062A\u062D\u0641 \u0627\u0644\u0642\u0627\u0634\u0627\u0646\u064A \u0627\u0644\u0623\u0632\u0631\u0642 \u0643\u0645\u0633\u062C\u062F \u0627\u0644\u0634\u0627\u0647 \u0648\u0642\u0635\u0631 \u0639\u0627\u0644\u064A \u0642\u0627\u0628\u0648.",
    sig: "High point of Safavid ceramic calligraphy, muqarnas portals, and integrated imperial square design.",
    trSig: "Safevi \xE7ini hat sanat\u0131, mukarnas ta\xE7kap\u0131lar\u0131 ve b\xFCt\xFCnc\xFCl meydan \u015Fehircili\u011Finin zirvesidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0641\u0646\u0648\u0646 \u0627\u0644\u0642\u0627\u0634\u0627\u0646\u064A \u0648\u0627\u0644\u0645\u0642\u0631\u0646\u0635\u0627\u062A \u0648\u0627\u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u0639\u0645\u0631\u0627\u0646\u064A \u0627\u0644\u0635\u0641\u0648\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Naqsh-e_Jahan_Square",
    unescoUrl: "https://whc.unesco.org/en/list/115/"
  }),
  makeWorldLoc({
    id: "loc-babylon",
    slug: "ancient-babylon",
    code: "MENA-013",
    name: "Ancient Babylon",
    trName: "Antik Babil Kenti",
    arName: "\u0628\u0627\u0628\u0644 \u0627\u0644\u0623\u062B\u0631\u064A\u0629",
    city: "Hillah, Babil",
    region: "MENA",
    country: "Iraq",
    lat: 32.5422,
    lng: 44.4211,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Mesopotamian & Neo-Babylonian",
    dateText: "c. 1894\u2013539 BCE",
    startYear: -1894,
    endYear: -539,
    desc: "Euphrates capital of Hammurabi and Nebuchadnezzar II known for the Processional Way, Ishtar Gate foundations, and Etemenanki ziggurat site.",
    trDesc: "Hammurabi ve II. Nebukadnezar\u2019\u0131n ba\u015Fkenti; \u0130\u015Ftar Kap\u0131s\u0131 temelleri ve Etemenanki ziggurat\u0131yla \xFCnl\xFC Mezopotamya merkezidir.",
    arDesc: "\u0639\u0627\u0635\u0645\u0629 \u062D\u0645\u0648\u0631\u0627\u0628\u064A \u0648\u0646\u0628\u0648\u062E\u0630 \u0646\u0635\u0631 \u0627\u0644\u062B\u0627\u0646\u064A \u0639\u0644\u0649 \u0646\u0647\u0631 \u0627\u0644\u0641\u0631\u0627\u062A \u0648\u062A\u0636\u0645 \u0623\u0633\u0627\u0633\u0627\u062A \u0628\u0648\u0627\u0628\u0629 \u0639\u0634\u062A\u0627\u0631 \u0648\u0632\u0642\u0648\u0631\u0629 \u0625\u064A\u062A\u064A\u0645\u064A\u0646\u0627\u0646\u0643\u064A.",
    sig: "Cradle of codified law, astronomical tables, and glazed brick monumental architecture.",
    trSig: "Yaz\u0131l\u0131 hukuk, astronomi tabletleri ve s\u0131rl\u0131 tu\u011Fla an\u0131t mimarisinin be\u015Fiklerinden biridir.",
    arSig: "\u0645\u0647\u062F \u0627\u0644\u0642\u0648\u0627\u0646\u064A\u0646 \u0627\u0644\u0645\u0643\u062A\u0648\u0628\u0629 \u0648\u0639\u0644\u0645 \u0627\u0644\u0641\u0644\u0643 \u0648\u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0628\u0627\u0644\u0622\u062C\u0631 \u0627\u0644\u0645\u0632\u062C\u062C.",
    wikiUrl: "https://en.wikipedia.org/wiki/Babylon",
    unescoUrl: "https://whc.unesco.org/en/list/278/"
  }),
  makeWorldLoc({
    id: "loc-ur-ziggurat",
    slug: "great-ziggurat-of-ur",
    code: "MENA-014",
    name: "Great Ziggurat of Ur",
    trName: "Ur B\xFCy\xFCk Ziggurat\u0131",
    arName: "\u0632\u0642\u0648\u0631\u0629 \u0623\u0648\u0631 \u0627\u0644\u0643\u0628\u0631\u0649",
    city: "Nasiriyah, Dhi Qar",
    region: "MENA",
    country: "Iraq",
    lat: 30.9628,
    lng: 46.1031,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Neo-Sumerian Ur III",
    dateText: "c. 2100 BCE",
    startYear: -2100,
    desc: "Stepped baked-brick and mudbrick temple platform dedicated to the moon deity Nanna/Sin under Kings Ur-Nammu and Shulgi.",
    trDesc: "S\xFCmer krallar\u0131 Ur-Nammu ve \u015Eulgi d\xF6neminde Ay Tanr\u0131s\u0131 Nanna ad\u0131na in\u015Fa edilen basamakl\u0131 dev zigguratt\u0131r.",
    arDesc: "\u0645\u0646\u0635\u0629 \u0645\u0639\u0628\u062F \u0645\u062F\u0631\u062C\u0629 \u0645\u0646 \u0627\u0644\u0637\u0648\u0628 \u0627\u0644\u0645\u0634\u0648\u064A \u0648\u0627\u0644\u0637\u064A\u0646\u064A \u0634\u064A\u062F\u0647\u0627 \u0627\u0644\u0645\u0644\u0643 \u0627\u0644\u0633\u0648\u0645\u0631\u064A \u0623\u0648\u0631 \u0646\u0645\u0648 \u0644\u0625\u0644\u0647 \u0627\u0644\u0642\u0645\u0631.",
    sig: "Best-preserved monumental Neo-Sumerian terraced temple platform in southern Mesopotamia.",
    trSig: "G\xFCney Mezopotamya\u2019da g\xFCn\xFCm\xFCze en iyi durumda ula\u015Fan S\xFCmer basamakl\u0131 tap\u0131na\u011F\u0131d\u0131r.",
    arSig: "\u0623\u0641\u0636\u0644 \u0627\u0644\u0645\u0639\u0627\u0628\u062F \u0627\u0644\u0645\u062F\u0631\u062C\u0629 \u0627\u0644\u0633\u0648\u0645\u0631\u064A\u0629 \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629 \u0641\u064A \u062C\u0646\u0648\u0628 \u0628\u0644\u0627\u062F \u0627\u0644\u0631\u0627\u0641\u062F\u064A\u0646.",
    wikiUrl: "https://en.wikipedia.org/wiki/Ziggurat_of_Ur",
    unescoUrl: "https://whc.unesco.org/en/list/1481/"
  }),
  makeWorldLoc({
    id: "loc-al-ula-hegra",
    slug: "hegra-al-ula",
    code: "MENA-015",
    name: "Hegra (Mada\u2019in Salih)",
    trName: "El-Hicr (Medain Salih)",
    arName: "\u0627\u0644\u062D\u062C\u0631 (\u0645\u062F\u0627\u0626\u0646 \u0635\u0627\u0644\u062D)",
    city: "Al-Ula",
    region: "MENA",
    country: "Saudi Arabia",
    lat: 26.7917,
    lng: 37.9547,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Nabataean Kingdom",
    dateText: "1st c. BCE \u2013 1st c. CE",
    startYear: -100,
    endYear: 106,
    desc: "Southern Nabataean oasis city displaying more than 110 finely carved sandstone funerary facades, water cisterns, and Qasr al-Farid monolith.",
    trDesc: "110\u2019dan fazla kumta\u015F\u0131 kaya mezar\u0131 cephesi ve Nabati su m\xFChendisli\u011Fi kanallar\u0131yla \xFCnl\xFC tarihi vaha kentidir.",
    arDesc: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u0646\u0628\u0637\u064A\u0629 \u0627\u0644\u062C\u0646\u0648\u0628\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0636\u0645 \u0623\u0643\u062B\u0631 \u0645\u0646 110 \u0648\u0627\u062C\u0647\u0627\u062A \u062D\u062C\u0631\u064A\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0635\u062E\u0631 \u0623\u0628\u0631\u0632\u0647\u0627 \u0642\u0635\u0631 \u0627\u0644\u0641\u0631\u064A\u062F.",
    sig: "Southern counterpart to Petra demonstrating Nabataean hydraulic engineering in desert sandstone.",
    trSig: "Petra\u2019n\u0131n g\xFCneydeki ikizi olup \xE7\xF6l su m\xFChendisli\u011Fi ve kaya mimarisini g\xF6zler \xF6n\xFCne serer.",
    arSig: "\u0623\u0628\u0631\u0632 \u0634\u0648\u0627\u0647\u062F \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0648\u0627\u0644\u0645\u0627\u0626\u064A\u0629 \u0627\u0644\u0646\u0628\u0637\u064A\u0629 \u0641\u064A \u0634\u0645\u0627\u0644 \u0627\u0644\u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Hegra_(Mada%27in_Salih)",
    unescoUrl: "https://whc.unesco.org/en/list/1293/"
  }),
  makeWorldLoc({
    id: "loc-carthage",
    slug: "carthage",
    code: "MENA-016",
    name: "Archaeological Site of Carthage",
    trName: "Kartaca Antik Kenti",
    arName: "\u0645\u0648\u0642\u0639 \u0642\u0631\u0637\u0627\u062C \u0627\u0644\u0623\u062B\u0631\u064A",
    city: "Tunis",
    region: "MENA",
    country: "Tunisia",
    lat: 36.8528,
    lng: 10.3233,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Punic & Roman North Africa",
    dateText: "9th c. BCE \u2013 698 CE",
    startYear: -814,
    endYear: 698,
    desc: "Coastal metropolis on the Gulf of Tunis preserving the Punic Tophet, circular Cothon harbor basins, Byrsa Hill, and Antonine Baths.",
    trDesc: "P\xF6n liman havzalar\u0131, Byrsa Tepesi ve Antoninus Hamamlar\u0131n\u0131 kapsayan Akdeniz\u2019in kadim denizcilik ba\u015Fkentidir.",
    arDesc: "\u0627\u0644\u062D\u0627\u0636\u0631\u0629 \u0627\u0644\u0628\u062D\u0631\u064A\u0629 \u0627\u0644\u0645\u062A\u0648\u0633\u0637\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0636\u0645 \u0627\u0644\u0645\u0648\u0627\u0646\u0626 \u0627\u0644\u0628\u0648\u0646\u064A\u0629 \u0648\u0647\u0636\u0628\u0629 \u0628\u064A\u0631\u0635\u0629 \u0648\u062D\u0645\u0627\u0645\u0627\u062A \u0623\u0646\u0637\u0648\u0646\u064A\u0648\u0633.",
    sig: "Cornerstone of Phoenician maritime trade networks and Roman African urban civilization.",
    trSig: "Fenike deniz ticareti a\u011Flar\u0131n\u0131n ve Roma Kuzey Afrika \u015Fehircili\u011Finin kilit merkezidir.",
    arSig: "\u062D\u062C\u0631 \u0627\u0644\u0623\u0633\u0627\u0633 \u0641\u064A \u0634\u0628\u0643\u0627\u062A \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u0641\u064A\u0646\u064A\u0642\u064A\u0629 \u0648\u0627\u0644\u0639\u0645\u0631\u0627\u0646 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A \u0641\u064A \u0634\u0645\u0627\u0644 \u0623\u0641\u0631\u064A\u0642\u064A\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Archaeological_Site_of_Carthage",
    unescoUrl: "https://whc.unesco.org/en/list/37/"
  }),
  // ── Expanded Asia Monuments & Heritage Sites (9) ──
  makeWorldLoc({
    id: "loc-terracotta-army",
    slug: "terracotta-army",
    code: "ASIA-008",
    name: "Terracotta Army of Qin Shi Huang",
    trName: "Toprak Askerler (Terrakotta Ordusu)",
    arName: "\u062C\u064A\u0634 \u0627\u0644\u062A\u064A\u0631\u0627\u0643\u0648\u062A\u0627",
    city: "Xi\u2019an, Shaanxi",
    region: "Asia",
    country: "China",
    lat: 34.3841,
    lng: 109.2785,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Qin Dynasty",
    dateText: "246\u2013208 BCE",
    startYear: -246,
    endYear: -208,
    desc: "Vast subterranean funerary complex containing over 8,000 individualized life-sized terracotta warriors, horses, and bronze chariots guarding China\u2019s first emperor.",
    trDesc: "\xC7in\u2019in ilk imparatorunun mezar\u0131n\u0131 koruyan 8.000\u2019den fazla ger\xE7ek boyutlu pi\u015Fmi\u015F toprak asker ve at heykelinden olu\u015Fan komplekstir.",
    arDesc: "\u0645\u062C\u0645\u0639 \u062C\u0646\u0627\u0626\u0632\u064A \u0636\u062E\u0645 \u064A\u0636\u0645 \u0623\u0643\u062B\u0631 \u0645\u0646 8000 \u062A\u0645\u062B\u0627\u0644 \u0637\u064A\u0646\u064A \u0628\u0627\u0644\u062D\u062C\u0645 \u0627\u0644\u0637\u0628\u064A\u0639\u064A \u0644\u062D\u0631\u0627\u0633\u0629 \u0623\u0648\u0644 \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u0644\u0644\u0635\u064A\u0646.",
    sig: "Unprecedented assembly-line ceramic artistry and military documentation of unified Qin China.",
    trSig: "Birle\u015Fik Qin \xC7in\u2019inin seri \xFCretim seramik sanat\u0131n\u0131 ve askeri d\xFCzenini belgeler.",
    arSig: "\u0625\u0628\u062F\u0627\u0639 \u062E\u0632\u0641\u064A \u0641\u0631\u064A\u062F \u064A\u0648\u062B\u0642 \u0627\u0644\u062C\u064A\u0634 \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A \u0644\u0623\u0633\u0631\u0629 \u062A\u0634\u064A\u0646.",
    wikiUrl: "https://en.wikipedia.org/wiki/Terracotta_Army",
    unescoUrl: "https://whc.unesco.org/en/list/441/"
  }),
  makeWorldLoc({
    id: "loc-potala-palace",
    slug: "potala-palace",
    code: "ASIA-009",
    name: "Potala Palace",
    trName: "Potala Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0628\u0648\u062A\u0627\u0644\u0627",
    city: "Lhasa, Tibet",
    region: "Asia",
    country: "China",
    lat: 29.6578,
    lng: 91.1172,
    elevationM: 3700,
    category: "palace",
    periodSlug: "modern",
    periodLabel: "Tibetan Imperial",
    dateText: "1645\u20131694 CE",
    startYear: 1645,
    endYear: 1694,
    desc: "13-story cliff-crowned White and Red Palace complex rising atop Marpo Ri hill at 3,700 metres elevation in the Himalayas.",
    trDesc: "3.700 metre rak\u0131mdaki Marpo Ri tepesinden y\xFCkselen 13 katl\u0131 Beyaz ve K\u0131rm\u0131z\u0131 Saray kompleksidir.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0627\u0644\u0642\u0635\u0631\u064A\u0646 \u0627\u0644\u0623\u0628\u064A\u0636 \u0648\u0627\u0644\u0623\u062D\u0645\u0631 \u0627\u0644\u0645\u0643\u0648\u0646 \u0645\u0646 13 \u0637\u0627\u0628\u0642\u0627\u064B \u0639\u0644\u0649 \u0627\u0631\u062A\u0641\u0627\u0639 3700 \u0645\u062A\u0631 \u0641\u064A \u0644\u0627\u0633\u0627.",
    sig: "Highest monumental palace complex in the world and landmark of Himalayan stone-and-timber architecture.",
    trSig: "D\xFCnyan\u0131n en y\xFCksek rak\u0131ml\u0131 an\u0131tsal saray\u0131 ve Himalaya ta\u015F-ah\u015Fap mimarisinin zirvesidir.",
    arSig: "\u0623\u0639\u0644\u0649 \u0642\u0635\u0631 \u062A\u0627\u0631\u064A\u062E\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0648\u0646\u0645\u0648\u0630\u062C \u0641\u0631\u064A\u062F \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0647\u0645\u0644\u0627\u064A\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Potala_Palace",
    unescoUrl: "https://whc.unesco.org/en/list/707/"
  }),
  makeWorldLoc({
    id: "loc-himeji-castle",
    slug: "himeji-castle",
    code: "ASIA-010",
    name: "Himeji Castle",
    trName: "Himeji Kalesi (Beyaz Bal\u0131k\xE7\u0131l)",
    arName: "\u0642\u0644\u0639\u0629 \u0647\u064A\u0645\u064A\u062C\u064A",
    city: "Himeji, Hy\u014Dgo",
    region: "Asia",
    country: "Japan",
    lat: 34.8394,
    lng: 134.6939,
    category: "fortress",
    periodSlug: "medieval",
    periodLabel: "Azuchi-Momoyama & Edo",
    dateText: "1333\u20131609 CE",
    startYear: 1333,
    endYear: 1609,
    desc: "Labyrinthine network of 83 white-plastered timber and stone buildings crowned by a six-story central keep nicknamed the White Heron Castle.",
    trDesc: "Beyaz s\u0131val\u0131 ah\u015Fap ve ta\u015F yap\u0131lardan olu\u015Fan 83 binal\u0131k Japon feodal kale m\xFChendisli\u011Fi ba\u015Fyap\u0131t\u0131d\u0131r.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0642\u0644\u0627\u0639 \u064A\u0627\u0628\u0627\u0646\u064A \u0645\u0646 83 \u0645\u0628\u0646\u0649 \u0645\u0637\u0644\u064A\u0627\u064B \u0628\u0627\u0644\u062C\u0635 \u0627\u0644\u0623\u0628\u064A\u0636 \u0648\u064A\u064F\u0639\u0631\u0641 \u0628\u0627\u0633\u0645 \u0642\u0644\u0639\u0629 \u0645\u0627\u0644\u0643 \u0627\u0644\u062D\u0632\u064A\u0646 \u0627\u0644\u0623\u0628\u064A\u0636.",
    sig: "Finest surviving original wooden defensive citadel from feudal Japan.",
    trSig: "Feodal Japonya\u2019dan \xF6zg\xFCn ah\u015Fap yap\u0131s\u0131yla g\xFCn\xFCm\xFCze ula\u015Fan en iyi korunmu\u015F kaledir.",
    arSig: "\u0623\u0641\u0636\u0644 \u0627\u0644\u0642\u0644\u0627\u0639 \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0627\u0644\u064A\u0627\u0628\u0627\u0646\u064A\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u062D\u0641\u0638\u0627\u064B \u0645\u0646 \u0627\u0644\u062D\u0642\u0628\u0629 \u0627\u0644\u0625\u0642\u0637\u0627\u0639\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Himeji_Castle",
    unescoUrl: "https://whc.unesco.org/en/list/661/"
  }),
  makeWorldLoc({
    id: "loc-fushimi-inari",
    slug: "fushimi-inari-taisha",
    code: "ASIA-011",
    name: "Fushimi Inari Taisha",
    trName: "Fushimi Inari Tap\u0131na\u011F\u0131",
    arName: "\u0636\u0631\u064A\u062D \u0641\u0648\u0634\u064A\u0645\u064A \u0625\u0646\u0627\u0631\u064A",
    city: "Kyoto",
    region: "Asia",
    country: "Japan",
    lat: 34.9671,
    lng: 135.7727,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Nara & Heian Shinto",
    dateText: "711 CE",
    startYear: 711,
    desc: "Historic head Shinto shrine ascending forested Mount Inari along winding corridors of thousands of vermilion wooden torii gates.",
    trDesc: "\u0130nari Da\u011F\u0131 yama\xE7lar\u0131na k\u0131vr\u0131larak t\u0131rmanan binlerce k\u0131rm\u0131z\u0131 torii kap\u0131s\u0131yla \xFCnl\xFC \u015Einto ba\u015F tap\u0131na\u011F\u0131d\u0131r.",
    arDesc: "\u0636\u0631\u064A\u062D \u0634\u0646\u062A\u0648 \u062A\u0627\u0631\u064A\u062E\u064A \u064A\u0634\u062A\u0647\u0631 \u0628\u0645\u0645\u0631\u0627\u062A\u0647 \u0627\u0644\u0635\u0627\u0639\u062F\u0629 \u0639\u0628\u0631 \u0622\u0644\u0627\u0641 \u0628\u0648\u0627\u0628\u0627\u062A \u0627\u0644\u062A\u0648\u0631\u064A \u0627\u0644\u0642\u0631\u0645\u0632\u064A\u0629 \u0641\u064A \u062C\u0628\u0644 \u0625\u0646\u0627\u0631\u064A.",
    sig: "Enduring pilgrimage landscape uniting Shinto cosmology, timber gate joinery, and sacred mountain trails.",
    trSig: "\u015Einto inanc\u0131, geleneksel ah\u015Fap i\u015F\xE7ili\u011Fi ve kutsal da\u011F patikalar\u0131n\u0131 birle\u015Ftiren hac merkezidir.",
    arSig: "\u0645\u0634\u0647\u062F \u062F\u064A\u0646\u064A \u064A\u062C\u0645\u0639 \u0646\u062C\u0627\u0631\u0629 \u0627\u0644\u0628\u0648\u0627\u0628\u0627\u062A \u0627\u0644\u062A\u0642\u0644\u064A\u062F\u064A\u0629 \u0648\u0645\u0633\u0627\u0631\u0627\u062A \u0627\u0644\u062C\u0628\u0627\u0644 \u0627\u0644\u0645\u0642\u062F\u0633\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Fushimi_Inari-taisha"
  }),
  makeWorldLoc({
    id: "loc-gyeongbokgung",
    slug: "gyeongbokgung-palace",
    code: "ASIA-012",
    name: "Gyeongbokgung Palace",
    trName: "Gyeongbokgung Saray\u0131",
    arName: "\u0642\u0635\u0631 \u062C\u064A\u0648\u0646\u063A\u0628\u0648\u0643\u063A\u0648\u0646\u063A",
    city: "Seoul",
    region: "Asia",
    country: "South Korea",
    lat: 37.5796,
    lng: 126.977,
    category: "palace",
    periodSlug: "medieval",
    periodLabel: "Joseon Dynasty",
    dateText: "1395 CE",
    startYear: 1395,
    desc: "Principal royal palace of the Joseon Dynasty nestled below Bugaksan Mountain, framed by Gwanghwamun Gate, Geunjeongjeon Hall, and Gyeonghoeru Pavilion.",
    trDesc: "Joseon Hanedan\u0131\u2019n\u0131n ba\u015F saray\u0131; Gwanghwamun Kap\u0131s\u0131 ve su \xFCzerindeki Gyeonghoeru K\xF6\u015Fk\xFC ile \xFCnl\xFCd\xFCr.",
    arDesc: "\u0627\u0644\u0642\u0635\u0631 \u0627\u0644\u0645\u0644\u0643\u064A \u0627\u0644\u0631\u0626\u064A\u0633\u064A \u0644\u0633\u0644\u0627\u0644\u0629 \u062C\u0648\u0633\u0648\u0646 \u0641\u064A \u0633\u064A\u0648\u0644\u060C \u064A\u0634\u062A\u0647\u0631 \u0628\u0628\u0648\u0627\u0628\u0629 \u063A\u0648\u0627\u0646\u063A\u0647\u0648\u0627\u0645\u0648\u0646 \u0648\u062C\u0646\u0627\u062D \u0627\u0644\u0628\u062D\u064A\u0631\u0629.",
    sig: "Geometric heart of Joseon state ceremonial planning and Korean bracketed timber joinery.",
    trSig: "Joseon devlet t\xF6reni planlamas\u0131n\u0131n ve Kore ah\u015Fap \xE7at\u0131 mimarisinin merkezidir.",
    arSig: "\u0627\u0644\u0642\u0644\u0628 \u0627\u0644\u0647\u0646\u062F\u0633\u064A \u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0645\u0644\u0643\u064A\u0629 \u0648\u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0627\u0644\u0643\u0648\u0631\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Gyeongbokgung"
  }),
  makeWorldLoc({
    id: "loc-ellora-caves",
    slug: "ellora-caves",
    code: "ASIA-013",
    name: "Ellora Caves (Kailasa Temple)",
    trName: "Ellora Ma\u011Faralar\u0131 (Kailasa Tap\u0131na\u011F\u0131)",
    arName: "\u0643\u0647\u0648\u0641 \u0625\u064A\u0644\u0648\u0631\u0627",
    city: "Aurangabad, Maharashtra",
    region: "Asia",
    country: "India",
    lat: 20.0268,
    lng: 75.1771,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Rashtrakuta & Chalukya",
    dateText: "600\u20131000 CE",
    startYear: 600,
    endYear: 1e3,
    desc: "34 Buddhist, Hindu, and Jain sanctuaries excavated into vertical basalt cliffs, highlighted by the monolithic top-down carved Kailasa Temple.",
    trDesc: "Bazalt kayal\u0131klara yukar\u0131dan a\u015Fa\u011F\u0131ya tek par\xE7a halinde oyulmu\u015F Kailasa Tap\u0131na\u011F\u0131 dahil 34 Budist, Hindu ve Jain ma\u011Faras\u0131d\u0131r.",
    arDesc: "34 \u0645\u0639\u0628\u062F\u0627\u064B \u0645\u0646\u062D\u0648\u062A\u0627\u064B \u0641\u064A \u0635\u062E\u0648\u0631 \u0627\u0644\u0628\u0627\u0632\u0644\u062A \u0623\u0628\u0631\u0632\u0647\u0627 \u0645\u0639\u0628\u062F \u0643\u0627\u064A\u0644\u0627\u0633\u0627 \u0627\u0644\u0645\u0646\u062D\u0648\u062A \u0645\u0646 \u0627\u0644\u0623\u0639\u0644\u0649 \u0644\u0644\u0623\u0633\u0641\u0644 \u0645\u0646 \u0643\u062A\u0644\u0629 \u0635\u062E\u0631\u064A\u0629 \u0648\u0627\u062D\u062F\u0629.",
    sig: "Monumental triumph of subtractive monolithic rock-cut architecture across three faiths.",
    trSig: "\xDC\xE7 farkl\u0131 inan\xE7 gelene\u011Fini tek kaya yamac\u0131nda bulu\u015Fturan e\u015Fsiz yontma ta\u015F m\xFChendisli\u011Fidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0627\u0644\u0646\u062D\u062A \u0627\u0644\u0635\u062E\u0631\u064A \u0627\u0644\u0645\u062A\u062C\u0627\u0646\u0633 \u0627\u0644\u0630\u064A \u064A\u062C\u0645\u0639 \u062A\u0642\u0627\u0644\u064A\u062F \u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0644\u062B\u0644\u0627\u062B \u062F\u064A\u0627\u0646\u0627\u062A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Ellora_Caves",
    unescoUrl: "https://whc.unesco.org/en/list/243/"
  }),
  makeWorldLoc({
    id: "loc-qutb-minar",
    slug: "qutb-minar-complex",
    code: "ASIA-014",
    name: "Qutb Minar Complex",
    trName: "Kutub Minar K\xFClliyesi",
    arName: "\u0645\u062C\u0645\u0639 \u0642\u0637\u0628 \u0645\u0646\u0627\u0631",
    city: "New Delhi",
    region: "Asia",
    country: "India",
    lat: 28.5245,
    lng: 77.1855,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Early Delhi Sultanate",
    dateText: "1199\u20131220 CE",
    startYear: 1199,
    endYear: 1220,
    desc: "72.5-metre fluted red sandstone and marble victory minaret adjoining Quwwat-ul-Islam Mosque, Alai Darwaza, and the 4th-century rust-resistant Iron Pillar.",
    trDesc: "72,5 metrelik yivli k\u0131z\u0131l kumta\u015F\u0131 minaresi ve 4. y\xFCzy\u0131ldan kalma paslanmaz Demir S\xFCtunu ile \xFCnl\xFC Delhi an\u0131t kompleksidir.",
    arDesc: "\u0645\u0626\u0630\u0646\u0629 \u0645\u0636\u0644\u0639\u0629 \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0631\u0645\u0644\u064A \u0627\u0644\u0623\u062D\u0645\u0631 \u0648\u0627\u0644\u0631\u062E\u0627\u0645 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 72.5 \u0645\u062A\u0631\u0627\u064B \u0648\u062A\u062C\u0627\u0648\u0631 \u0627\u0644\u0639\u0645\u0648\u062F \u0627\u0644\u062D\u062F\u064A\u062F\u064A \u0627\u0644\u0645\u0642\u0627\u0648\u0645 \u0644\u0644\u0635\u062F\u0623.",
    sig: "Tallest brick-and-stone minaret of the medieval world and showcase of Indo-Islamic fusion.",
    trSig: "Orta \xC7a\u011F\u2019\u0131n en y\xFCksek tu\u011Fla-ta\u015F minaresi ve Hint-\u0130slam mimarisinin erken sentezidir.",
    arSig: "\u0623\u0637\u0648\u0644 \u0645\u0626\u0630\u0646\u0629 \u062D\u062C\u0631\u064A\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0648\u0633\u0637\u0649 \u0648\u0634\u0627\u0647\u062F \u0645\u0628\u0643\u0631 \u0639\u0644\u0649 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0647\u0646\u062F\u064A\u0629 \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Qutb_Minar_complex",
    unescoUrl: "https://whc.unesco.org/en/list/233/"
  }),
  makeWorldLoc({
    id: "loc-bagan",
    slug: "temples-of-bagan",
    code: "ASIA-015",
    name: "Temples of Bagan",
    trName: "Bagan Tap\u0131naklar Ovas\u0131",
    arName: "\u0645\u0639\u0627\u0628\u062F \u0628\u0627\u063A\u0627\u0646",
    city: "Bagan, Mandalay",
    region: "Asia",
    country: "Myanmar",
    lat: 21.1717,
    lng: 94.8585,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Pagan Kingdom",
    dateText: "9th\u201313th c. CE",
    startYear: 1044,
    endYear: 1287,
    desc: "Sacred Irrawaddy River plain studded with over 2,200 brick-and-stucco Buddhist temples, stupas, and monasteries including Ananda and Dhammayangyi.",
    trDesc: "\u0130ravadi Ovas\u0131 boyunca yay\u0131lan Ananda ve Shwezigon dahil 2.200\u2019den fazla tu\u011Fla Budist tap\u0131nak ve stupadan olu\u015Fan kutsal aland\u0131r.",
    arDesc: "\u0633\u0647\u0644 \u0645\u0642\u062F\u0633 \u064A\u0636\u0645 \u0623\u0643\u062B\u0631 \u0645\u0646 2200 \u0645\u0639\u0628\u062F \u0648\u0633\u062A\u0648\u0628\u0627 \u0628\u0648\u0630\u064A\u0629 \u0645\u0628\u0646\u064A\u0629 \u0645\u0646 \u0627\u0644\u0637\u0648\u0628 \u0639\u0644\u0649 \u0636\u0641\u0627\u0641 \u0646\u0647\u0631 \u0625\u064A\u0631\u0627\u0648\u0627\u062F\u064A.",
    sig: "Greatest concentration of medieval Theravada Buddhist monuments in Southeast Asia.",
    trSig: "G\xFCneydo\u011Fu Asya\u2019n\u0131n en yo\u011Fun Orta \xC7a\u011F Budist an\u0131tlar toplulu\u011Funu bar\u0131nd\u0131r\u0131r.",
    arSig: "\u0623\u0643\u0628\u0631 \u062A\u062C\u0645\u0639 \u0644\u0644\u0645\u0639\u0627\u0628\u062F \u0648\u0627\u0644\u0633\u062A\u0648\u0628\u0627\u062A \u0627\u0644\u0628\u0648\u0630\u064A\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0641\u064A \u062C\u0646\u0648\u0628 \u0634\u0631\u0642 \u0622\u0633\u064A\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Bagan",
    unescoUrl: "https://whc.unesco.org/en/list/1588/"
  }),
  makeWorldLoc({
    id: "loc-prambanan",
    slug: "prambanan-temple-compounds",
    code: "ASIA-016",
    name: "Prambanan Temple Compounds",
    trName: "Prambanan Tap\u0131nak Kompleksi",
    arName: "\u0645\u062C\u0645\u0639 \u0645\u0639\u0627\u0628\u062F \u0628\u0631\u0627\u0645\u0628\u0627\u0646\u0627\u0646",
    city: "Yogyakarta",
    region: "Asia",
    country: "Indonesia",
    lat: -7.752,
    lng: 110.4915,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Mataram Kingdom",
    dateText: "9th c. CE",
    startYear: 850,
    desc: "Towering 47-metre central Shiva shrine encircled by 240 volcanic stone temples carved with reliefs from the Ramayana epic.",
    trDesc: "Ramayana destan\u0131 kabartmalar\u0131yla s\xFCsl\xFC 47 metrelik \u015Eiva tap\u0131na\u011F\u0131n\u0131 \xE7evreleyen 240 volkanik ta\u015F yap\u0131dan olu\u015Fan k\xFClliyedir.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0645\u0639\u0627\u0628\u062F \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u064A\u0628\u0644\u063A \u0627\u0631\u062A\u0641\u0627\u0639 \u0628\u0631\u062C\u0647 \u0627\u0644\u0645\u0631\u0643\u0632\u064A 47 \u0645\u062A\u0631\u0627\u064B \u0648\u0645\u0632\u064A\u0646 \u0628\u0646\u0642\u0648\u0634 \u0645\u0644\u062D\u0645\u0629 \u0631\u0627\u0645\u0627\u064A\u0627\u0646\u0627.",
    sig: "Largest Hindu temple complex in Indonesia and jewel of Central Javanese volcanic-stone carving.",
    trSig: "Endonezya\u2019n\u0131n en b\xFCy\xFCk Hindu tap\u0131nak k\xFClliyesi ve Cava ta\u015F oymac\u0131l\u0131\u011F\u0131n\u0131n zirvesidir.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u062C\u0645\u0639 \u0645\u0639\u0627\u0628\u062F \u0647\u0646\u062F\u0648\u0633\u064A \u0641\u064A \u0625\u0646\u062F\u0648\u0646\u064A\u0633\u064A\u0627 \u0648\u062A\u062D\u0641\u0629 \u0627\u0644\u0646\u062D\u062A \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0627\u0644\u062C\u0627\u0648\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Prambanan",
    unescoUrl: "https://whc.unesco.org/en/list/642/"
  }),
  // ── Expanded Africa Monuments & Heritage Sites (4) ──
  makeWorldLoc({
    id: "loc-djenne",
    slug: "great-mosque-of-djenne",
    code: "AFR-005",
    name: "Great Mosque of Djenn\xE9",
    trName: "Cenne Ulu Camii",
    arName: "\u0627\u0644\u062C\u0627\u0645\u0639 \u0627\u0644\u0643\u0628\u064A\u0631 \u0641\u064A \u062C\u064A\u0646\u064A\u0647",
    city: "Djenn\xE9",
    region: "Africa",
    country: "Mali",
    lat: 13.9052,
    lng: -4.5554,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Sudano-Sahelian",
    dateText: "13th c. (rebuilt 1907)",
    startYear: 1200,
    endYear: 1907,
    desc: "Largest mud-brick (banco) building in the world, featuring palm-timber toron scaffolding beams and annual community Cr\xE9pissage replastering.",
    trDesc: "D\xFCnyan\u0131n en b\xFCy\xFCk kerpi\xE7 yap\u0131s\u0131 olan; palmiye kiri\u015Fleri ve y\u0131ll\u0131k topluluk s\u0131va festivaliyle ya\u015Fat\u0131lan Sudano-Sahel camisidir.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u0628\u0646\u0649 \u0637\u064A\u0646\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645\u060C \u064A\u062A\u0645\u064A\u0632 \u0628\u062F\u0639\u0627\u0626\u0645 \u062E\u0634\u0628 \u0627\u0644\u0646\u062E\u064A\u0644 \u0648\u0645\u0647\u0631\u062C\u0627\u0646 \u0627\u0644\u062A\u0631\u0645\u064A\u0645 \u0627\u0644\u0645\u062C\u062A\u0645\u0639\u064A \u0627\u0644\u0633\u0646\u0648\u064A.",
    sig: "Global icon of living earthen architecture and communal conservation craftsmanship.",
    trSig: "Ya\u015Fayan toprak mimarisinin ve topluluk temelli koruma gelene\u011Finin d\xFCnya simgesidir.",
    arSig: "\u0623\u064A\u0642\u0648\u0646\u0629 \u0639\u0627\u0644\u0645\u064A\u0629 \u0644\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0637\u064A\u0646\u064A\u0629 \u0627\u0644\u062D\u064A\u0629 \u0648\u062A\u0642\u0627\u0644\u064A\u062F \u0627\u0644\u0635\u064A\u0627\u0646\u0629 \u0627\u0644\u062C\u0645\u0627\u0639\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Mosque_of_Djenn%C3%A9",
    unescoUrl: "https://whc.unesco.org/en/list/116/"
  }),
  makeWorldLoc({
    id: "loc-meroe",
    slug: "pyramids-of-meroe",
    code: "AFR-006",
    name: "Pyramids of Mero\xEB",
    trName: "Meroe Piramitleri",
    arName: "\u0623\u0647\u0631\u0627\u0645\u0627\u062A \u0645\u0631\u0648\u064A",
    city: "Shendi, River Nile State",
    region: "Africa",
    country: "Sudan",
    lat: 16.9383,
    lng: 33.7489,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "Kingdom of Kush",
    dateText: "c. 720 BCE \u2013 350 CE",
    startYear: -720,
    endYear: 350,
    desc: "Steep-angled sandstone royal tomb pyramids of Kushite kings and candaces (queens) overlooking the eastern Nile valley sands.",
    trDesc: "Ku\u015F Krall\u0131\u011F\u0131 h\xFCk\xFCmdarlar\u0131 ve krali\xE7eleri i\xE7in dik a\xE7\u0131l\u0131 in\u015Fa edilmi\u015F Nubya kumta\u015F\u0131 piramit nekropol\xFCd\xFCr.",
    arDesc: "\u0623\u0647\u0631\u0627\u0645\u0627\u062A \u062D\u062C\u0631\u064A\u0629 \u062D\u0627\u062F\u0629 \u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0644\u0645\u0644\u0648\u0643 \u0648\u0645\u0644\u0643\u0627\u062A \u0645\u0645\u0644\u0643\u0629 \u0643\u0648\u0634 \u0627\u0644\u0646\u0648\u0628\u064A\u0629 \u0645\u0637\u0644\u0629 \u0639\u0644\u0649 \u0648\u0627\u062F\u064A \u0627\u0644\u0646\u064A\u0644.",
    sig: "More pyramids stand on the Island of Mero\xEB than in any other single royal cemetery along the Nile.",
    trSig: "Nil vadisindeki herhangi bir tek nekropolden daha fazla say\u0131da piramide ev sahipli\u011Fi yapar.",
    arSig: "\u062A\u0636\u0645 \u0645\u0642\u0628\u0631\u0629 \u0645\u0631\u0648\u064A \u0627\u0644\u0645\u0644\u0643\u064A\u0629 \u0623\u0643\u0628\u0631 \u062A\u062C\u0645\u0639 \u0644\u0644\u0623\u0647\u0631\u0627\u0645\u0627\u062A \u0639\u0644\u0649 \u0627\u0645\u062A\u062F\u0627\u062F \u0648\u0627\u062F\u064A \u0627\u0644\u0646\u064A\u0644.",
    wikiUrl: "https://en.wikipedia.org/wiki/Mero%C3%AB",
    unescoUrl: "https://whc.unesco.org/en/list/1336/"
  }),
  makeWorldLoc({
    id: "loc-volubilis",
    slug: "volubilis",
    code: "AFR-007",
    name: "Archaeological Site of Volubilis",
    trName: "Volubilis Antik Kenti",
    arName: "\u0645\u0648\u0642\u0639 \u0648\u0644\u064A\u0644\u064A \u0627\u0644\u0623\u062B\u0631\u064A",
    city: "Meknes",
    region: "Africa",
    country: "Morocco",
    lat: 34.0734,
    lng: -5.5546,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Mauretanian & Roman",
    dateText: "3rd c. BCE \u2013 3rd c. CE",
    startYear: -250,
    endYear: 285,
    desc: "Fertile plain capital preserving the Arch of Caracalla, Capitol temple, basilica, olive presses, and vivid floor mosaics in situ.",
    trDesc: "Caracalla Tak\u0131, bazilika, zeytinya\u011F\u0131 i\u015Flikleri ve yerindeki taban mozaikleriyle tan\u0131nan Mauretanya-Roma ba\u015Fkentidir.",
    arDesc: "\u0639\u0627\u0635\u0645\u0629 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0645\u0648\u0631\u064A\u062A\u0627\u0646\u064A\u0629 \u062A\u0636\u0645 \u0642\u0648\u0633 \u0643\u0631\u0643\u0644\u0627 \u0648\u0627\u0644\u0628\u0627\u0632\u064A\u0644\u064A\u0643\u0627 \u0648\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0623\u0631\u0636\u064A\u0629 \u0645\u062D\u0641\u0648\u0638\u0629 \u0641\u064A \u0645\u0648\u0642\u0639\u0647\u0627 \u0627\u0644\u0623\u0635\u0644\u064A.",
    sig: "Southwesternmost urban outpost of the Roman Empire blending Berber, Punic, and classical traditions.",
    trSig: "Berberi, P\xF6n ve Roma k\xFClt\xFCrlerini harmanlayan imparatorlu\u011Fun en g\xFCneybat\u0131daki kent merkezidir.",
    arSig: "\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u062F\u0646 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u062C\u0646\u0648\u0628 \u0627\u0644\u063A\u0631\u0628\u064A \u0648\u0645\u0627\u0632\u062C\u062A \u0627\u0644\u062A\u0642\u0627\u0644\u064A\u062F \u0627\u0644\u0623\u0645\u0627\u0632\u064A\u063A\u064A\u0629 \u0648\u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Volubilis",
    unescoUrl: "https://whc.unesco.org/en/list/836/"
  }),
  makeWorldLoc({
    id: "loc-kilwa-kisiwani",
    slug: "kilwa-kisiwani",
    code: "AFR-008",
    name: "Ruins of Kilwa Kisiwani",
    trName: "Kilwa Kisiwani Harabeleri",
    arName: "\u0623\u0637\u0644\u0627\u0644 \u0643\u0644\u0648\u0629 \u0643\u064A\u0633\u064A\u0648\u0627\u0646\u064A",
    city: "Lindi Region",
    region: "Africa",
    country: "Tanzania",
    lat: -8.9606,
    lng: 39.5125,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Swahili Sultanate Maritime",
    dateText: "9th\u201316th c. CE",
    startYear: 950,
    endYear: 1510,
    desc: "Coral-stone island port Sultanate preserving the Great Mosque of Kilwa, Husuni Kubwa palace, and Indian Ocean trade warehouses praised by Ibn Battuta.",
    trDesc: "\u0130bn Battuta\u2019n\u0131n \xF6vd\xFC\u011F\xFC mercan ta\u015F\u0131 B\xFCy\xFCk Cami ve Husuni Kubwa Saray\u0131 ile Hint Okyanusu Swahili liman kentidir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0633\u0644\u0637\u0646\u0629 \u0633\u0648\u0627\u062D\u0644\u064A\u0629 \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0645\u0631\u062C\u0627\u0646\u064A \u062A\u0636\u0645 \u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0643\u0628\u064A\u0631 \u0648\u0642\u0635\u0631 \u0647\u0648\u0633\u0648\u0646\u064A \u0643\u0648\u0628\u0648\u0627 \u0639\u0644\u0649 \u0627\u0644\u0645\u062D\u064A\u0637 \u0627\u0644\u0647\u0646\u062F\u064A.",
    sig: "Hub of medieval East African gold, ivory, and Indian Ocean maritime porcelain exchange.",
    trSig: "Orta \xC7a\u011F Do\u011Fu Afrika alt\u0131n ve Hint Okyanusu deniz ticaretinin kilit liman\u0131d\u0131r.",
    arSig: "\u0645\u0631\u0643\u0632 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u0628\u062D\u0631\u064A\u0629 \u0628\u064A\u0646 \u0634\u0631\u0642 \u0623\u0641\u0631\u064A\u0642\u064A\u0627 \u0648\u0627\u0644\u0645\u062D\u064A\u0637 \u0627\u0644\u0647\u0646\u062F\u064A \u0641\u064A \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0648\u0633\u0637\u0649.",
    wikiUrl: "https://en.wikipedia.org/wiki/Kilwa_Kisiwani",
    unescoUrl: "https://whc.unesco.org/en/list/144/"
  }),
  // ── Expanded Americas & Oceania Heritage Sites (3) ──
  makeWorldLoc({
    id: "loc-tikal",
    slug: "tikal",
    code: "AMR-007",
    name: "Ancient Maya City of Tikal",
    trName: "Tikal Antik Maya Kenti",
    arName: "\u0645\u062F\u064A\u0646\u0629 \u062A\u064A\u0643\u0627\u0644 \u0627\u0644\u0645\u0627\u064A\u0627\u0646\u064A\u0629",
    city: "Pet\xE9n Basin",
    region: "Americas",
    country: "Guatemala",
    lat: 17.222,
    lng: -89.6237,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Classic Maya",
    dateText: "c. 400 BCE \u2013 900 CE",
    startYear: -400,
    endYear: 900,
    desc: "Rainforest Maya superpower featuring steep limestone Temple I (Jaguar), Temple IV rising above the canopy, stelae, and ceremonial ballcourts.",
    trDesc: "Ya\u011Fmur orman\u0131 kanopisi \xFCzerine y\xFCkselen dik kire\xE7ta\u015F\u0131 piramit tap\u0131naklar\u0131yla klasik Maya uygarl\u0131\u011F\u0131n\u0131n b\xFCy\xFCk ba\u015Fkentidir.",
    arDesc: "\u062D\u0627\u0636\u0631\u0629 \u062D\u0636\u0627\u0631\u0629 \u0627\u0644\u0645\u0627\u064A\u0627 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u0648\u0633\u0637 \u0627\u0644\u063A\u0627\u0628\u0627\u062A \u0627\u0644\u0645\u0637\u064A\u0631\u0629 \u0648\u062A\u0636\u0645 \u0645\u0639\u0627\u0628\u062F \u0647\u0631\u0645\u064A\u0629 \u0634\u0627\u0647\u0642\u0629 \u0648\u0633\u0627\u062D\u0627\u062A \u0637\u0642\u0633\u064A\u0629.",
    sig: "Preserves centuries of dated Maya hieroglyphic stelae and urban rainforest water reservoirs.",
    trSig: "Y\xFCzy\u0131llara uzanan Maya hiyeroglif yaz\u0131tlar\u0131 ve orman i\xE7i su rezervuarlar\u0131n\u0131 korur.",
    arSig: "\u062A\u062D\u0641\u0638 \u0642\u0631\u0648\u0646\u0627\u064B \u0645\u0646 \u0627\u0644\u0645\u0633\u0644\u0627\u062A \u0627\u0644\u0647\u064A\u0631\u0648\u063A\u0644\u064A\u0641\u064A\u0629 \u0644\u0644\u0645\u0627\u064A\u0627 \u0648\u062E\u0632\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u062D\u0636\u0631\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Tikal",
    unescoUrl: "https://whc.unesco.org/en/list/64/"
  }),
  makeWorldLoc({
    id: "loc-mesa-verde",
    slug: "mesa-verde-cliff-dwellings",
    code: "AMR-008",
    name: "Mesa Verde Cliff Dwellings",
    trName: "Mesa Verde Kaya Yerle\u015Fimleri",
    arName: "\u0645\u0633\u0627\u0643\u0646 \u062C\u0631\u0641 \u0645\u064A\u0633\u0627 \u0641\u064A\u0631\u062F\u064A",
    city: "Montezuma County, Colorado",
    region: "Americas",
    country: "United States",
    lat: 37.1853,
    lng: -108.4887,
    elevationM: 2100,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Ancestral Puebloan",
    dateText: "c. 600\u20131300 CE",
    startYear: 600,
    endYear: 1300,
    desc: "Sandstone masonry villages including Cliff Palace built beneath deep canyon alcoves by Ancestral Puebloan communities.",
    trDesc: "Ata Pueblo topluluklar\u0131n\u0131n derin kanyon kovuklar\u0131 i\xE7ine kumta\u015F\u0131 har\xE7la in\u015Fa etti\u011Fi Cliff Palace kaya k\xF6yleridir.",
    arDesc: "\u0642\u0631\u0649 \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0631\u0645\u0644\u064A \u0634\u064A\u062F\u0647\u0627 \u0634\u0639\u0628 \u0628\u0648\u064A\u0628\u0644\u0648 \u0627\u0644\u0642\u062F\u064A\u0645 \u062F\u0627\u062E\u0644 \u062A\u062C\u0627\u0648\u064A\u0641 \u0627\u0644\u0623\u062E\u0627\u062F\u064A\u062F \u0627\u0644\u0635\u062E\u0631\u064A\u0629 \u0623\u0628\u0631\u0632\u0647\u0627 \u0642\u0635\u0631 \u0627\u0644\u062C\u0631\u0641.",
    sig: "Remarkable North American cliffside urban architecture adapted to high-desert solar orientation.",
    trSig: "Kuzey Amerika\u2019da g\xFCne\u015F y\xF6nelimine uyumlu u\xE7urum i\xE7i \u015Fehirle\u015Fmenin e\u015Fsiz \xF6rne\u011Fidir.",
    arSig: "\u0646\u0645\u0648\u0630\u062C \u0641\u0631\u064A\u062F \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u062C\u0631\u0648\u0641 \u0641\u064A \u0623\u0645\u0631\u064A\u0643\u0627 \u0627\u0644\u0634\u0645\u0627\u0644\u064A\u0629 \u0645\u062A\u0643\u064A\u0641 \u0645\u0639 \u0645\u0646\u0627\u062E \u0627\u0644\u0647\u0636\u0627\u0628 \u0627\u0644\u0635\u062D\u0631\u0627\u0648\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Mesa_Verde_National_Park",
    unescoUrl: "https://whc.unesco.org/en/list/27/"
  }),
  makeWorldLoc({
    id: "loc-nan-madol",
    slug: "nan-madol",
    code: "OCN-003",
    name: "Nan Madol",
    trName: "Nan Madol Ta\u015F Adalar\u0131",
    arName: "\u0646\u0627\u0646 \u0645\u0627\u062F\u0648\u0644",
    city: "Pohnpei",
    region: "Oceania",
    country: "Micronesia",
    lat: 6.8442,
    lng: 158.3347,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Saudeluer Dynasty Pacific",
    dateText: "c. 1200\u20131600 CE",
    startYear: 1200,
    endYear: 1600,
    desc: "Ceremonial city of nearly 100 artificial islets engineered from prismatic basalt logs interlaced across a shallow coral-reef lagoon.",
    trDesc: "S\u0131\u011F mercan lag\xFCn\xFC \xFCzerine prizmatik bazalt s\xFCtunlar\u0131n \xF6r\xFClmesiyle kurulmu\u015F yakla\u015F\u0131k 100 yapay adal\u0131 t\xF6rensel kenttir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0627\u062D\u062A\u0641\u0627\u0644\u064A\u0629 \u062A\u0636\u0645 \u0646\u062D\u0648 \u0645\u0626\u0629 \u062C\u0632\u064A\u0631\u0629 \u0627\u0635\u0637\u0646\u0627\u0639\u064A\u0629 \u0634\u064F\u064A\u062F\u062A \u0645\u0646 \u0623\u0639\u0645\u062F\u0629 \u0627\u0644\u0628\u0627\u0632\u0644\u062A \u0641\u0648\u0642 \u0628\u062D\u064A\u0631\u0629 \u0645\u0631\u062C\u0627\u0646\u064A\u0629.",
    sig: "Megalithic maritime engineering feat built entirely in the central Pacific Ocean without mortar.",
    trSig: "Pasifik Okyanusu ortas\u0131nda har\xE7s\u0131z bazalt k\xFCt\xFCklerle kurulan an\u0131tsal su \u015Fehridir.",
    arSig: "\u0625\u0646\u062C\u0627\u0632 \u0647\u0646\u062F\u0633\u064A \u0628\u062D\u0631\u064A \u0641\u0631\u064A\u062F \u0641\u064A \u0648\u0633\u0637 \u0627\u0644\u0645\u062D\u064A\u0637 \u0627\u0644\u0647\u0627\u062F\u0626 \u0628\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0628\u0627\u0632\u0644\u062A \u062F\u0648\u0646 \u0645\u0644\u0627\u0637.",
    wikiUrl: "https://en.wikipedia.org/wiki/Nan_Madol",
    unescoUrl: "https://whc.unesco.org/en/list/1503/"
  })
];
function makeWorldCam(input) {
  return {
    id: input.id,
    locationId: input.locationId,
    name: input.name,
    publisher: input.publisher,
    publisherWebsite: input.publisherWebsite,
    category: input.category,
    latitude: input.lat,
    longitude: input.lng,
    viewerPageUrl: input.viewerPageUrl,
    streamUrl: input.streamUrl ?? null,
    streamType: input.streamType ?? "IFRAME",
    embeddable: input.embeddable ?? true,
    accessConditions: input.accessConditions ?? "Publicly listed landmark webcam stream. Built-in sandboxed viewer with official page fallback.",
    license: "Publisher public viewing terms",
    coverage: input.coverage,
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Global landmark webcam directory entry; sandboxed iframe or archival daylight view.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    lastCheckedAt: "2026-12-18T10:00:00Z"
  };
}
var WORLD_SEED_CAMERAS = [
  makeWorldCam({
    id: "cam-rome-colosseum",
    locationId: "loc-colosseum",
    name: "Rome \u2014 Colosseum Panoramic Live Cam",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 41.8908,
    lng: 12.4926,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/colosseo.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/colosseo.html",
    coverage: "Elevated south-facing view overlooking the Roman Colosseum outer travertine arcades."
  }),
  makeWorldCam({
    id: "cam-rome-pantheon",
    locationId: "loc-pantheon-rome",
    name: "Rome \u2014 Piazza della Rotonda & Pantheon",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 41.8992,
    lng: 12.4768,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/pantheon.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/pantheon.html",
    coverage: "Direct view across Piazza della Rotonda toward the portico and fountain of the Pantheon."
  }),
  makeWorldCam({
    id: "cam-athens-acropolis",
    locationId: "loc-acropolis",
    name: "Athens \u2014 Acropolis & Parthenon Vista",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 37.9721,
    lng: 23.7262,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/ellada/atiki/athina/acropolis.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/ellada/atiki/athina/acropolis.html",
    coverage: "Wide daytime and illuminated night view of the Parthenon ridge above Athens."
  }),
  makeWorldCam({
    id: "cam-paris-eiffel",
    locationId: "loc-eiffel-tower",
    name: "Paris \u2014 Eiffel Tower & Seine Horizon",
    publisher: "WorldCam / Public Paris Portal",
    publisherWebsite: "https://www.paris.fr/",
    category: "PANORAMIC_SYSTEM",
    lat: 48.8591,
    lng: 2.2939,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/france/ile-de-france/paris/tour-eiffel.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/france/ile-de-france/paris/tour-eiffel.html",
    coverage: "Panoramic skyline overlooking the Champ de Mars and Eiffel Tower."
  }),
  makeWorldCam({
    id: "cam-london-thames",
    locationId: "loc-tower-of-london",
    name: "London \u2014 River Thames & Tower Bridge Approach",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "CITY_WEBCAM",
    lat: 51.5065,
    lng: -0.0754,
    viewerPageUrl: "https://www.earthcam.com/world/england/london/towerbridge/",
    streamUrl: "https://www.earthcam.com/world/england/london/towerbridge/",
    coverage: "Thames embankment facing Tower Bridge and the historic Tower of London precinct."
  }),
  makeWorldCam({
    id: "cam-prague-charles",
    locationId: "loc-charles-bridge",
    name: "Prague \u2014 Charles Bridge & Vltava River",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 50.0861,
    lng: 14.412,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/czech-republic/prague/prague/charles-bridge.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/czech-republic/prague/prague/charles-bridge.html",
    coverage: "Riverfront panorama across Charles Bridge toward Prague Castle hill."
  }),
  makeWorldCam({
    id: "cam-granada-alhambra",
    locationId: "loc-alhambra",
    name: "Granada \u2014 Alhambra & Sierra Nevada Ridge",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 37.1765,
    lng: -3.5889,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/espana/andalucia/granada/alhambra.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/espana/andalucia/granada/alhambra.html",
    coverage: "Mirador vista framing the red ramparts of the Alhambra against the Sierra Nevada."
  }),
  makeWorldCam({
    id: "cam-giza-pyramids",
    locationId: "loc-giza-pyramids",
    name: "Giza \u2014 Great Pyramids Plateau View",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 29.9788,
    lng: 31.1362,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/egypt/giza/giza/pyramids-of-giza.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/egypt/giza/giza/pyramids-of-giza.html",
    coverage: "Desert plateau framing the Great Pyramid of Khufu and Khafre from the eastern rim."
  }),
  makeWorldCam({
    id: "cam-jerusalem-dome",
    locationId: "loc-dome-of-the-rock",
    name: "Jerusalem \u2014 Old City Skyline & Dome of the Rock",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 31.7785,
    lng: 35.2349,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/israel/jerusalem/jerusalem/western-wall.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/israel/jerusalem/jerusalem/western-wall.html",
    coverage: "Wide Old City vantage spanning historic limestone domes and courtyards."
  }),
  makeWorldCam({
    id: "cam-tokyo-sensoji",
    locationId: "loc-sensoji",
    name: "Tokyo \u2014 Asakusa & Sens\u014D-ji District Cam",
    publisher: "YouTube Live Public Broadcast",
    publisherWebsite: "https://www.youtube.com/",
    category: "TOURISM_WEBCAM",
    lat: 35.7142,
    lng: 139.7962,
    viewerPageUrl: "https://www.youtube.com/results?search_query=asakusa+sensoji+live+cam",
    streamUrl: "https://www.youtube.com/embed/live_stream?channel=UCk0M9Q8X4Y3mH7n1qR7J5wA",
    embeddable: false,
    streamType: "EXTERNAL_LINK",
    coverage: "Historic Asakusa approach toward Kaminarimon Gate and Sens\u014D-ji pagoda."
  }),
  makeWorldCam({
    id: "cam-kyoto-city",
    locationId: "loc-kyoto-temples",
    name: "Kyoto \u2014 Higashiyama & Historic Pagoda Horizon",
    publisher: "YouTube Live / Kyoto Tourism",
    publisherWebsite: "https://kyoto.travel/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 34.9953,
    lng: 135.7844,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/japan/kansai/kyoto/kyoto.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/japan/kansai/kyoto/kyoto.html",
    coverage: "Eastern hills vista over historic wooden roofs and temple spires of Kyoto."
  }),
  makeWorldCam({
    id: "cam-nyc-liberty",
    locationId: "loc-statue-of-liberty",
    name: "New York \u2014 Statue of Liberty & Harbor Cam",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "TOURISM_WEBCAM",
    lat: 40.6889,
    lng: -74.0439,
    viewerPageUrl: "https://www.earthcam.com/usa/newyork/statueofliberty/?cam=liberty_hd",
    streamUrl: "https://www.earthcam.com/usa/newyork/statueofliberty/?cam=liberty_hd",
    coverage: "Upper New York Bay view framing Liberty Island and the Lower Manhattan skyline."
  }),
  makeWorldCam({
    id: "cam-rio-christ",
    locationId: "loc-christ-redeemer",
    name: "Rio de Janeiro \u2014 Corcovado & Guanabara Bay",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: -22.9514,
    lng: -43.2102,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html",
    coverage: "Coastal mountain panorama across Rio\u2019s shoreline toward the granite peaks."
  }),
  makeWorldCam({
    id: "cam-sydney-opera",
    locationId: "loc-sydney-opera",
    name: "Sydney \u2014 Harbour & Opera House Panorama",
    publisher: "Sydney Harbour Webcam",
    publisherWebsite: "https://www.sydney.com/",
    category: "PANORAMIC_SYSTEM",
    lat: -33.8562,
    lng: 151.2147,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/australia/new-south-wales/sydney/sydney-opera-house.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/australia/new-south-wales/sydney/sydney-opera-house.html",
    coverage: "Harbour-wide view of Bennelong Point and the concrete sail vaults of the Opera House."
  }),
  makeWorldCam({
    id: "cam-machu-picchu",
    locationId: "loc-machu-picchu",
    name: "Peru \u2014 Sacred Valley & Andes Approach",
    publisher: "SkylineWebcams / Andes Portal",
    publisherWebsite: "https://www.machupicchu.gob.pe/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: -13.1628,
    lng: -72.5446,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/peru/cusco/cusco/plaza-de-armas.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/peru/cusco/cusco/plaza-de-armas.html",
    coverage: "High-altitude Andean light and cloud conditions over the Cusco / Machu Picchu gateway."
  }),
  // ── Expanded Türkiye Network ──
  makeWorldCam({
    id: "cam-ist-ortakoy",
    locationId: "loc-galata-tower",
    name: "\u0130stanbul \u2014 Ortak\xF6y Camii & Bo\u011Fazi\xE7i",
    publisher: "\u0130BB \u015Eehir Kameralar\u0131",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PANORAMIC_SYSTEM",
    lat: 41.0472,
    lng: 29.0269,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/",
    streamUrl: "https://istanbuluseyret.ibb.gov.tr/",
    coverage: "Ortak\xF6y Mosque shoreline framing the 15 July Martyrs Bridge across the Bosphorus."
  }),
  makeWorldCam({
    id: "cam-ist-taksim",
    locationId: "loc-galata-tower",
    name: "\u0130stanbul \u2014 Taksim Meydan\u0131 & Beyo\u011Flu",
    publisher: "\u0130BB \u015Eehir Kameralar\u0131",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 41.0369,
    lng: 28.985,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/",
    streamUrl: "https://istanbuluseyret.ibb.gov.tr/",
    coverage: "Live municipal panorama across Taksim Square and \u0130stiklal Avenue entrance."
  }),
  makeWorldCam({
    id: "cam-ist-kadikoy",
    locationId: "loc-maidens-tower",
    name: "\u0130stanbul \u2014 Kad\u0131k\xF6y R\u0131ht\u0131m & Vapur \u0130skelesi",
    publisher: "\u0130BB \u015Eehir Kameralar\u0131",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "CITY_WEBCAM",
    lat: 40.9927,
    lng: 29.023,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/",
    streamUrl: "https://istanbuluseyret.ibb.gov.tr/",
    coverage: "Asian-side ferry terminal view looking toward the Historical Peninsula."
  }),
  makeWorldCam({
    id: "cam-ist-camlica",
    locationId: "loc-hagia-sophia",
    name: "\u0130stanbul \u2014 B\xFCy\xFCk \xC7aml\u0131ca Panoramik",
    publisher: "\u0130BB \u015Eehir Kameralar\u0131",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PANORAMIC_SYSTEM",
    lat: 41.0277,
    lng: 29.0681,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/",
    streamUrl: "https://istanbuluseyret.ibb.gov.tr/",
    coverage: "Wide ridge panorama spanning the Bosphorus strait and Marmara Sea."
  }),
  makeWorldCam({
    id: "cam-ankara-kizilay",
    locationId: null,
    name: "Ankara \u2014 K\u0131z\u0131lay Meydan\u0131 & \u015Eehir Merkezi",
    publisher: "Ankara B\xFCy\xFCk\u015Fehir Belediyesi",
    publisherWebsite: "https://www.ankara.bel.tr/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 39.9208,
    lng: 32.8541,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/central-anatolia/ankara.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/central-anatolia/ankara.html",
    coverage: "Central boulevard vista overlooking K\u0131z\u0131lay and \xC7ankaya skyline."
  }),
  makeWorldCam({
    id: "cam-izmir-konak",
    locationId: null,
    name: "\u0130zmir \u2014 Konak Saat Kulesi & Kordon",
    publisher: "SkylineWebcams / \u0130zmir",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 38.4189,
    lng: 27.1287,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/aegean/izmir.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/aegean/izmir.html",
    coverage: "Aegean bay promenade overlooking Konak Square and Clock Tower."
  }),
  makeWorldCam({
    id: "cam-antalya-kaleici",
    locationId: null,
    name: "Antalya \u2014 Kalei\xE7i & Akdeniz Liman\u0131",
    publisher: "SkylineWebcams / Antalya",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "TOURISM_WEBCAM",
    lat: 36.8841,
    lng: 30.7056,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/mediterranean/antalya.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/mediterranean/antalya.html",
    coverage: "Clifftop view of the Roman harbour and Beyda\u011Flar\u0131 coastal range."
  }),
  makeWorldCam({
    id: "cam-goreme-cappadocia",
    locationId: null,
    name: "Kapadokya \u2014 G\xF6reme Vadisi & Balonlar",
    publisher: "SkylineWebcams / Cappadocia",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 38.6431,
    lng: 34.8289,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/central-anatolia/nevsehir/cappadocia.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/central-anatolia/nevsehir/cappadocia.html",
    coverage: "Sunrise balloon ridge and volcanic fairy-chimney valley panorama."
  }),
  makeWorldCam({
    id: "cam-alanya-castle",
    locationId: null,
    name: "Alanya \u2014 K\u0131z\u0131lkule & Kale Panoramas\u0131",
    publisher: "SkylineWebcams / Alanya",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 36.5364,
    lng: 31.9978,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/mediterranean/alanya.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/mediterranean/alanya.html",
    coverage: "Seljuk coastal peninsula and harbour walls along the Mediterranean."
  }),
  makeWorldCam({
    id: "cam-bodrum-marina",
    locationId: null,
    name: "Bodrum \u2014 Kale & Ege Koy G\xF6r\xFCn\xFCm\xFC",
    publisher: "SkylineWebcams / Bodrum",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "TOURISM_WEBCAM",
    lat: 37.0319,
    lng: 27.4292,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/aegean/bodrum.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/aegean/bodrum.html",
    coverage: "Castle of St. Peter overlooking the Aegean harbour of Bodrum."
  }),
  makeWorldCam({
    id: "cam-trabzon-uzungol",
    locationId: null,
    name: "Trabzon \u2014 Uzung\xF6l & Karadeniz Yaylalar\u0131",
    publisher: "SkylineWebcams / Trabzon",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 40.6194,
    lng: 40.2942,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/black-sea/trabzon/uzungol.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/black-sea/trabzon/uzungol.html",
    coverage: "Alpine lake nestled beneath mist-covered Pontic mountain slopes."
  }),
  makeWorldCam({
    id: "cam-bursa-uludag",
    locationId: null,
    name: "Bursa \u2014 Uluda\u011F & Tarihi Merkez",
    publisher: "Bursa B\xFCy\xFCk\u015Fehir",
    publisherWebsite: "https://www.bursa.bel.tr/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 40.1045,
    lng: 29.1319,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/turkey/marmara/bursa.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/turkey/marmara/bursa.html",
    coverage: "Mountain slopes above historic Ottoman Bursa."
  }),
  // ── Expanded Europe ──
  makeWorldCam({
    id: "cam-venice-san-marco",
    locationId: null,
    name: "Venice \u2014 Piazza San Marco & Lagoon",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 45.4342,
    lng: 12.3385,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/veneto/venezia/piazza-san-marco.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/veneto/venezia/piazza-san-marco.html",
    coverage: "Iconic lagoon view of St. Mark\u2019s Basilica, Campanile, and Doge\u2019s Palace."
  }),
  makeWorldCam({
    id: "cam-venice-rialto",
    locationId: null,
    name: "Venice \u2014 Grand Canal & Rialto Bridge",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 45.438,
    lng: 12.3359,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/veneto/venezia/canal-grande.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/veneto/venezia/canal-grande.html",
    coverage: "Continuous canal traffic sweeping beneath the stone arch of Rialto Bridge."
  }),
  makeWorldCam({
    id: "cam-florence-duomo",
    locationId: null,
    name: "Florence \u2014 Piazza del Duomo & Brunelleschi Dome",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 43.7731,
    lng: 11.2559,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/toscana/firenze/firenze.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/toscana/firenze/firenze.html",
    coverage: "Terracotta skyline centered on Santa Maria del Fiore cathedral."
  }),
  makeWorldCam({
    id: "cam-milan-duomo",
    locationId: null,
    name: "Milan \u2014 Piazza del Duomo Live",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 45.4642,
    lng: 9.19,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/lombardia/milano/duomo-milano.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/lombardia/milano/duomo-milano.html",
    coverage: "Gothic marble spires of Milan Cathedral across the central piazza."
  }),
  makeWorldCam({
    id: "cam-barcelona-sagrada",
    locationId: null,
    name: "Barcelona \u2014 Sagrada Fam\xEDlia Vista",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 41.4036,
    lng: 2.1744,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/espana/cataluna/barcelona/sagrada-familia.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/espana/cataluna/barcelona/sagrada-familia.html",
    coverage: "Elevated angle on Antoni Gaud\xED\u2019s monumental basilica towers."
  }),
  makeWorldCam({
    id: "cam-madrid-sol",
    locationId: null,
    name: "Madrid \u2014 Puerta del Sol Live",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 40.4169,
    lng: -3.7035,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/espana/comunidad-de-madrid/madrid/puerta-del-sol.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/espana/comunidad-de-madrid/madrid/puerta-del-sol.html",
    coverage: "Historic heart of Madrid showing constant pedestrian square activity."
  }),
  makeWorldCam({
    id: "cam-lisbon-tagus",
    locationId: null,
    name: "Lisbon \u2014 Pra\xE7a do Com\xE9rcio & Tagus River",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 38.7075,
    lng: -9.1364,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/portugal/lisboa/lisboa/praca-do-comercio.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/portugal/lisboa/lisboa/praca-do-comercio.html",
    coverage: "Atlantic riverfront square looking toward the 25 de Abril Bridge."
  }),
  makeWorldCam({
    id: "cam-amsterdam-dam",
    locationId: null,
    name: "Amsterdam \u2014 Dam Square & Royal Palace",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 52.3731,
    lng: 4.8926,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/netherlands/north-holland/amsterdam/dam-square.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/netherlands/north-holland/amsterdam/dam-square.html",
    coverage: "Historic plaza in front of the Royal Palace of Amsterdam."
  }),
  makeWorldCam({
    id: "cam-brussels-grand-place",
    locationId: null,
    name: "Brussels \u2014 Grand-Place Guildhalls",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 50.8467,
    lng: 4.3525,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/belgique/bruxelles/bruxelles/grand-place.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/belgique/bruxelles/bruxelles/grand-place.html",
    coverage: "UNESCO-listed gilded Baroque guildhalls surrounding Grand-Place."
  }),
  makeWorldCam({
    id: "cam-vienna-stephansplatz",
    locationId: null,
    name: "Vienna \u2014 St. Stephen\u2019s Cathedral & City",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "CITY_WEBCAM",
    lat: 48.2085,
    lng: 16.3731,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/austria/vienna/vienna/st-stephen.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/austria/vienna/vienna/st-stephen.html",
    coverage: "Patterned tiled roof and spire of Stephansdom across Vienna\u2019s Innere Stadt."
  }),
  makeWorldCam({
    id: "cam-berlin-brandenburg",
    locationId: null,
    name: "Berlin \u2014 Brandenburg Gate & Pariser Platz",
    publisher: "EarthCam / Berlin Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 52.5163,
    lng: 13.3777,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/deutschland/berlin/berlin/brandenburg-gate.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/deutschland/berlin/berlin/brandenburg-gate.html",
    coverage: "Neoclassical monument and Quadriga facing Unter den Linden."
  }),
  makeWorldCam({
    id: "cam-munich-marienplatz",
    locationId: null,
    name: "Munich \u2014 Marienplatz & Rathaus-Glockenspiel",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 48.1374,
    lng: 11.5755,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/deutschland/bayern/munchen/marienplatz.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/deutschland/bayern/munchen/marienplatz.html",
    coverage: "Bavarian Gothic town hall facade overlooking central Munich."
  }),
  makeWorldCam({
    id: "cam-dubrovnik-walls",
    locationId: null,
    name: "Dubrovnik \u2014 Old Town Walls & Adriatic",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 42.6412,
    lng: 18.108,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/hrvatska/dubrovacko-neretvanska/dubrovnik/stradun.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/hrvatska/dubrovacko-neretvanska/dubrovnik/stradun.html",
    coverage: "Limestone Stradun promenade framed by fortified medieval ramparts."
  }),
  makeWorldCam({
    id: "cam-santorini-oia",
    locationId: null,
    name: "Santorini \u2014 Oia Caldera & Sunset Cliff",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 36.4618,
    lng: 25.3753,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/ellada/naegaean/kyklades/oia-santorini.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/ellada/naegaean/kyklades/oia-santorini.html",
    coverage: "Whitewashed volcanic caldera skyline overlooking the Aegean Sea."
  }),
  makeWorldCam({
    id: "cam-zermatt-matterhorn",
    locationId: null,
    name: "Swiss Alps \u2014 Matterhorn & Zermatt Ridge",
    publisher: "SkylineWebcams / Alps",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 45.9765,
    lng: 7.6586,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/schweiz/valais/zermatt/matterhorn.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/schweiz/valais/zermatt/matterhorn.html",
    coverage: "High-altitude alpine ridge capturing live snow and cloud conditions."
  }),
  makeWorldCam({
    id: "cam-dublin-templebar",
    locationId: null,
    name: "Dublin \u2014 Temple Bar Street Cam",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "CITY_WEBCAM",
    lat: 53.3455,
    lng: -6.2644,
    viewerPageUrl: "https://www.earthcam.com/world/ireland/dublin/?cam=templebar",
    streamUrl: "https://www.earthcam.com/world/ireland/dublin/?cam=templebar",
    coverage: "Cobblestone cultural quarter in central Dublin."
  }),
  makeWorldCam({
    id: "cam-reykjavik-harbour",
    locationId: null,
    name: "Reykjavik \u2014 City Skyline & North Atlantic",
    publisher: "SkylineWebcams / Iceland",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 64.1466,
    lng: -21.9426,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/iceland/capital-region/reykjavik/reykjavik.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/iceland/capital-region/reykjavik/reykjavik.html",
    coverage: "Hallgr\xEDmskirkja horizon and sub-arctic light over Reykjavik."
  }),
  // ── Expanded Middle East & Asia ──
  makeWorldCam({
    id: "cam-dubai-downtown",
    locationId: null,
    name: "Dubai \u2014 Downtown Skyline & Burj Khalifa",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 25.1972,
    lng: 55.2744,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/united-arab-emirates/dubai/dubai/dubai-skyline.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/united-arab-emirates/dubai/dubai/dubai-skyline.html",
    coverage: "Downtown tower panorama centered on the Burj Khalifa spire."
  }),
  makeWorldCam({
    id: "cam-cairo-nile",
    locationId: "loc-giza-pyramids",
    name: "Cairo \u2014 Nile River & Gezira Horizon",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "CITY_WEBCAM",
    lat: 30.0444,
    lng: 31.2357,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/egypt/cairo/cairo/nile.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/egypt/cairo/cairo/nile.html",
    coverage: "Wide urban riverfront framing Cairo Tower and the Nile embankment."
  }),
  makeWorldCam({
    id: "cam-singapore-marina",
    locationId: null,
    name: "Singapore \u2014 Marina Bay & Merlion Waterfront",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 1.2834,
    lng: 103.8607,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/singapore/singapore/singapore/marina-bay.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/singapore/singapore/singapore/marina-bay.html",
    coverage: "Night-illuminated Marina Bay skyline across the harbour basin."
  }),
  makeWorldCam({
    id: "cam-hong-kong-victoria",
    locationId: null,
    name: "Hong Kong \u2014 Victoria Harbour Panorama",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 22.2932,
    lng: 114.1694,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/china/hong-kong/hong-kong/victoria-harbour.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/china/hong-kong/hong-kong/victoria-harbour.html",
    coverage: "Harbour-wide view connecting Kowloon and Hong Kong Island skyscrapers."
  }),
  makeWorldCam({
    id: "cam-seoul-namsan",
    locationId: null,
    name: "Seoul \u2014 Namsan Tower & Han River Horizon",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "CITY_WEBCAM",
    lat: 37.5512,
    lng: 126.9882,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/south-korea/seoul/seoul/seoul.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/south-korea/seoul/seoul/seoul.html",
    coverage: "Elevated urban panorama looking across central Seoul ridges."
  }),
  makeWorldCam({
    id: "cam-bali-ubud",
    locationId: null,
    name: "Bali \u2014 Ubud & Tropical Terraces",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: -8.5069,
    lng: 115.2625,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/indonesia/bali/gianyar/ubud.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/indonesia/bali/gianyar/ubud.html",
    coverage: "Balinese highland rainforest canopy and monsoon daylight conditions."
  }),
  // ── Expanded Americas, Africa & Oceania ──
  makeWorldCam({
    id: "cam-nyc-times-square",
    locationId: null,
    name: "New York \u2014 Times Square 4K Live",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 40.758,
    lng: -73.9855,
    viewerPageUrl: "https://www.earthcam.com/usa/newyork/timessquare/?cam=tsrobo1",
    streamUrl: "https://www.earthcam.com/usa/newyork/timessquare/?cam=tsrobo1",
    coverage: "Iconic crossroads of Broadway and 7th Avenue in Midtown Manhattan."
  }),
  makeWorldCam({
    id: "cam-sf-goldengate",
    locationId: null,
    name: "San Francisco \u2014 Golden Gate Bridge & Bay",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 37.8199,
    lng: -122.4783,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/united-states/california/san-francisco/golden-gate-bridge.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/united-states/california/san-francisco/golden-gate-bridge.html",
    coverage: "Pacific fog and tidal strait crossing beneath the Golden Gate Bridge."
  }),
  makeWorldCam({
    id: "cam-niagara-falls",
    locationId: null,
    name: "Niagara Falls \u2014 Horseshoe Falls Panorama",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 43.0799,
    lng: -79.0747,
    viewerPageUrl: "https://www.earthcam.com/canada/niagarafalls/?cam=niagarafalls_str",
    streamUrl: "https://www.earthcam.com/canada/niagarafalls/?cam=niagarafalls_str",
    coverage: "Wide hydro-plume vista across the Canadian Horseshoe Falls."
  }),
  makeWorldCam({
    id: "cam-chicago-skyline",
    locationId: null,
    name: "Chicago \u2014 Lakefront & Loop Skyline",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "CITY_WEBCAM",
    lat: 41.8781,
    lng: -87.6298,
    viewerPageUrl: "https://www.earthcam.com/usa/illinois/chicago/field/?cam=fieldmuseum",
    streamUrl: "https://www.earthcam.com/usa/illinois/chicago/field/?cam=fieldmuseum",
    coverage: "Skyscrapers overlooking Lake Michigan and Millennium Park."
  }),
  makeWorldCam({
    id: "cam-buenos-aires",
    locationId: null,
    name: "Buenos Aires \u2014 Obelisco & Av. 9 de Julio",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "CITY_WEBCAM",
    lat: -34.6037,
    lng: -58.3816,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/argentina/buenos-aires/buenos-aires/obelisco.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/argentina/buenos-aires/buenos-aires/obelisco.html",
    coverage: "Monumental avenue axis centered on the Obelisk of Buenos Aires."
  }),
  makeWorldCam({
    id: "cam-cape-town",
    locationId: null,
    name: "Cape Town \u2014 Table Mountain & Waterfront",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: -33.9036,
    lng: 18.4205,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/south-africa/western-cape/cape-town/table-mountain.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/south-africa/western-cape/cape-town/table-mountain.html",
    coverage: "Table Bay harbour facing the sandstone plateau of Table Mountain."
  }),
  makeWorldCam({
    id: "cam-queenstown-nz",
    locationId: null,
    name: "New Zealand \u2014 Queenstown & Lake Wakatipu",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: -45.0312,
    lng: 168.6626,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/new-zealand/otago/queenstown/queenstown.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/new-zealand/otago/queenstown/queenstown.html",
    coverage: "Southern Alps vista overlooking glacial Lake Wakatipu."
  })
];

// server/data/expandedCameras.ts
function makeCam(input) {
  return {
    id: input.id,
    locationId: null,
    name: input.name,
    publisher: input.publisher,
    publisherWebsite: input.publisherWebsite,
    category: input.category,
    latitude: input.lat,
    longitude: input.lng,
    viewerPageUrl: input.viewerPageUrl,
    streamUrl: input.embeddable === false ? null : input.viewerPageUrl,
    streamType: input.streamType ?? "EXTERNAL_LINK",
    embeddable: input.embeddable ?? false,
    accessConditions: "Publicly listed landmark & city portal. Open inside HeritageAR Live Weather & AR Console or launch official portal.",
    license: "Publisher public viewing terms",
    coverage: input.coverage,
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Expanded global heritage camera directory station.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-19T00:00:00Z",
    lastCheckedAt: "2026-12-19T00:00:00Z"
  };
}
var EXPANDED_WORLD_CAMERAS = [
  // Türkiye (18 new stations)
  makeCam({ id: "cam-tr-uskudar", name: "\u0130stanbul \u2014 \xDCsk\xFCdar Sahil & Bo\u011Faz", publisher: "\u0130BB \u0130stanbulu Seyret", publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 41.0266, lng: 29.0156, viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/", coverage: "Anatolian Bosphorus waterfront looking toward historic peninsula and Karak\xF6y." }),
  makeCam({ id: "cam-tr-bebek", name: "\u0130stanbul \u2014 Bebek Koyu Panorama", publisher: "\u0130BB \u0130stanbulu Seyret", publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 41.0772, lng: 29.0434, viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/", coverage: "Scenic sweep over Bebek Bay along the European Bosphorus strait." }),
  makeCam({ id: "cam-tr-pierre-loti", name: "\u0130stanbul \u2014 Pierre Loti & Hali\xE7", publisher: "\u0130BB \u0130stanbulu Seyret", publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/", category: "PANORAMIC_SYSTEM", lat: 41.0537, lng: 28.9339, viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/", coverage: "Elevated viewpoint over the entire Golden Horn estuary and Ey\xFCp hills." }),
  makeCam({ id: "cam-tr-anadolu-hisari", name: "\u0130stanbul \u2014 Anadolu Hisar\u0131 Bo\u011Faz\u0131", publisher: "\u0130BB \u0130stanbulu Seyret", publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 41.0825, lng: 29.0672, viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/", coverage: "Narrowest section of the Bosphorus overlooking the 14th-century Ottoman fortress." }),
  makeCam({ id: "cam-tr-edirne-selimiye", name: "Edirne \u2014 Selimiye Meydan\u0131", publisher: "Edirne Belediyesi", publisherWebsite: "https://www.edirne.bel.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 41.6781, lng: 26.5594, viewerPageUrl: "https://www.edirne.bel.tr/", coverage: "Central square facing Mimar Sinan\u2019s UNESCO-listed Selimiye Mosque complex." }),
  makeCam({ id: "cam-tr-canakkale-kordon", name: "\xC7anakkale \u2014 Kordon & Bo\u011Faz", publisher: "\xC7anakkale Belediyesi", publisherWebsite: "https://www.canakkale.bel.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 40.1489, lng: 26.4017, viewerPageUrl: "https://www.canakkale.bel.tr/", coverage: "Dardanelles strait promenade near the historic Trojan Horse monument." }),
  makeCam({ id: "cam-tr-pamukkale", name: "Denizli \u2014 Pamukkale Travertenleri", publisher: "Denizli B\xFCy\xFCk\u015Fehir", publisherWebsite: "https://www.denizli.bel.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 37.9204, lng: 29.1187, viewerPageUrl: "https://www.denizli.bel.tr/", coverage: "White calcium terraces beneath ancient Hierapolis ridge." }),
  makeCam({ id: "cam-tr-ephesus-selcuk", name: "\u0130zmir \u2014 Sel\xE7uk & Efes \xC7evresi", publisher: "Sel\xE7uk Belediyesi", publisherWebsite: "https://www.selcuk.bel.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 37.9489, lng: 27.3688, viewerPageUrl: "https://www.selcuk.bel.tr/", coverage: "Aegean heritage corridor linking Ayasuluk Citadel and ancient Ephesus." }),
  makeCam({ id: "cam-tr-cesme", name: "\u0130zmir \u2014 \xC7e\u015Fme Marina & Kale", publisher: "\xC7e\u015Fme Belediyesi", publisherWebsite: "https://www.cesme.bel.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 38.3237, lng: 26.3029, viewerPageUrl: "https://www.cesme.bel.tr/", coverage: "16th-century Genoese/Ottoman fortress overlooking \xC7e\u015Fme harbour." }),
  makeCam({ id: "cam-tr-kas", name: "Antalya \u2014 Ka\u015F Liman\u0131", publisher: "Ka\u015F Belediyesi", publisherWebsite: "https://www.kas.bel.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 36.2008, lng: 29.6391, viewerPageUrl: "https://www.kas.bel.tr/", coverage: "Lycian coastal bay facing Meis island along the Mediterranean." }),
  makeCam({ id: "cam-tr-fethiye", name: "Mu\u011Fla \u2014 Fethiye K\xF6rfezi & Kordon", publisher: "Fethiye Belediyesi", publisherWebsite: "https://www.fethiye.bel.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 36.6226, lng: 29.1112, viewerPageUrl: "https://www.fethiye.bel.tr/", coverage: "Harbour promenade beneath ancient Telmessos rock tombs." }),
  makeCam({ id: "cam-tr-marmaris", name: "Mu\u011Fla \u2014 Marmaris Kalesi & Yat Liman\u0131", publisher: "Marmaris Belediyesi", publisherWebsite: "https://www.marmaris.bel.tr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 36.8511, lng: 28.2747, viewerPageUrl: "https://www.marmaris.bel.tr/", coverage: "Natural Mediterranean bay framed by Marmaris historic citadel." }),
  makeCam({ id: "cam-tr-safranbolu", name: "Karab\xFCk \u2014 Tarihi Safranbolu \xC7ar\u015F\u0131s\u0131", publisher: "Safranbolu Belediyesi", publisherWebsite: "https://www.safranbolu.bel.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 41.2463, lng: 32.6941, viewerPageUrl: "https://www.safranbolu.bel.tr/", coverage: "UNESCO Ottoman timber-framed houses and historic bazaar roofs." }),
  makeCam({ id: "cam-tr-amasya", name: "Amasya \u2014 Ye\u015Fil\u0131rmak & Kral Kaya Mezarlar\u0131", publisher: "Amasya Belediyesi", publisherWebsite: "https://www.amasya.bel.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 40.6536, lng: 35.8331, viewerPageUrl: "https://www.amasya.bel.tr/", coverage: "Pontic royal rock tombs illuminated above the Ye\u015Fil\u0131rmak river mansions." }),
  makeCam({ id: "cam-tr-konya-mevlana", name: "Konya \u2014 Mevlana Meydan\u0131", publisher: "Konya B\xFCy\xFCk\u015Fehir", publisherWebsite: "https://www.konya.bel.tr/", category: "PUBLIC_SQUARE_CAMERA", lat: 37.8706, lng: 32.505, viewerPageUrl: "https://www.konya.bel.tr/", coverage: "Wide plaza view toward the turquoise dome of the Mevlana Museum." }),
  makeCam({ id: "cam-tr-gaziantep", name: "Gaziantep \u2014 Tarihi Kale & Meydan", publisher: "Gaziantep B\xFCy\xFCk\u015Fehir", publisherWebsite: "https://www.gaziantep.bel.tr/", category: "HISTORICAL_SITE_WEBCAM", lat: 37.0662, lng: 37.3833, viewerPageUrl: "https://www.gaziantep.bel.tr/", coverage: "Historic hill citadel overlooking the old Silk Road quarters." }),
  makeCam({ id: "cam-tr-mardin", name: "Mardin \u2014 Eski Mardin & Mezopotamya Ovas\u0131", publisher: "Mardin B\xFCy\xFCk\u015Fehir", publisherWebsite: "https://www.mardin.bel.tr/", category: "PANORAMIC_SYSTEM", lat: 37.3122, lng: 40.7351, viewerPageUrl: "https://www.mardin.bel.tr/", coverage: "Terraced limestone architecture gazing across northern Mesopotamia." }),
  makeCam({ id: "cam-tr-van", name: "Van \u2014 Van Kalesi & G\xF6l\xFC", publisher: "Van B\xFCy\xFCk\u015Fehir", publisherWebsite: "https://www.van.bel.tr/", category: "PANORAMIC_SYSTEM", lat: 38.5025, lng: 43.3396, viewerPageUrl: "https://www.van.bel.tr/", coverage: "Urartian fortress rock ridge overlooking Lake Van." }),
  // Europe (22 new stations)
  makeCam({ id: "cam-naples-vesuvius", name: "Naples \u2014 Bay & Mount Vesuvius", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PANORAMIC_SYSTEM", lat: 40.8359, lng: 14.2488, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/campania/napoli/golfo-di-napoli.html", coverage: "Gulf of Naples shoreline with Mount Vesuvius in clear view." }),
  makeCam({ id: "cam-pisa-tower", name: "Pisa \u2014 Piazza dei Miracoli & Tower", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "HISTORICAL_SITE_WEBCAM", lat: 43.723, lng: 10.3966, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/toscana/pisa/torre-di-pisa.html", coverage: "UNESCO cathedral square featuring the Leaning Tower and Baptistery." }),
  makeCam({ id: "cam-verona-arena", name: "Verona \u2014 Piazza Bra & Roman Arena", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 45.4388, lng: 10.9944, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/veneto/verona/piazza-bra.html", coverage: "First-century Roman amphitheater overlooking Piazza Bra." }),
  makeCam({ id: "cam-amalfi-coast", name: "Amalfi \u2014 Cathedral Square & Coast", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 40.634, lng: 14.6027, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/campania/salerno/amalfi.html", coverage: "Tyrrhenian cliffside harbour and Piazza Duomo steps." }),
  makeCam({ id: "cam-nice-promenade", name: "Nice \u2014 Promenade des Anglais", publisher: "Nice C\xF4te d\u2019Azur", publisherWebsite: "https://www.nice.fr/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 43.6947, lng: 7.2653, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/france/provence-alpes-cote-dazur/nice/promenade-des-anglais.html", coverage: "Baie des Anges Mediterranean curve from Castle Hill." }),
  makeCam({ id: "cam-lyon-rhone", name: "Lyon \u2014 Place Bellecour & Fourvi\xE8re", publisher: "Ville de Lyon", publisherWebsite: "https://www.lyon.fr/", category: "PUBLIC_SQUARE_CAMERA", lat: 45.7578, lng: 4.832, viewerPageUrl: "https://www.lyon.fr/", coverage: "Historic Presqu\u2019\xEEle plaza beneath Basilica of Notre-Dame de Fourvi\xE8re." }),
  makeCam({ id: "cam-seville-giralda", name: "Seville \u2014 Cathedral & Giralda", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "HISTORICAL_SITE_WEBCAM", lat: 37.3861, lng: -5.9926, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/espana/andalucia/sevilla/catedral-de-sevilla.html", coverage: "Andalusian Gothic cathedral spire and Moorish minaret base." }),
  makeCam({ id: "cam-valencia-arts", name: "Valencia \u2014 Plaza del Ayuntamiento", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 39.4699, lng: -0.3763, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/espana/comunidad-valenciana/valencia/plaza-del-ayuntamiento.html", coverage: "Civic center plaza surrounded by modernist facades." }),
  makeCam({ id: "cam-porto-ribeira", name: "Porto \u2014 Ribeira & Dom Lu\xEDs I Bridge", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PANORAMIC_SYSTEM", lat: 41.1404, lng: -8.6114, viewerPageUrl: "https://www.skylinewebcams.com/", coverage: "Douro River gorge and Gustave Eiffel-student double-deck arch bridge." }),
  makeCam({ id: "cam-edinburgh-castle", name: "Edinburgh \u2014 Royal Mile & Castle Rock", publisher: "Edinburgh Live Cam", publisherWebsite: "https://www.edinburgh.gov.uk/", category: "HISTORICAL_SITE_WEBCAM", lat: 55.9486, lng: -3.1999, viewerPageUrl: "https://www.skylinewebcams.com/", coverage: "Volcanic basalt crag crowned by Scotland\u2019s medieval fortress." }),
  makeCam({ id: "cam-budapest-parliament", name: "Budapest \u2014 Danube & Parliament", publisher: "Id\u0151k\xE9p / Budapest Live", publisherWebsite: "https://www.idokep.hu/", category: "PANORAMIC_SYSTEM", lat: 47.5071, lng: 19.0457, viewerPageUrl: "https://www.idokep.hu/", coverage: "Neo-Gothic Hungarian Parliament reflected across the Danube river." }),
  makeCam({ id: "cam-krakow-square", name: "Krak\xF3w \u2014 Main Market Square", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 50.0619, lng: 19.9369, viewerPageUrl: "https://www.skylinewebcams.com/", coverage: "Medieval Rynek G\u0142\xF3wny, Cloth Hall, and St. Mary\u2019s Basilica." }),
  makeCam({ id: "cam-warsaw-oldtown", name: "Warsaw \u2014 Royal Castle Square", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 52.2478, lng: 21.0138, viewerPageUrl: "https://www.skylinewebcams.com/", coverage: "Reconstructed Old Town square and Sigismund\u2019s Column." }),
  makeCam({ id: "cam-stockholm-gamlastan", name: "Stockholm \u2014 Gamla Stan Waterfront", publisher: "Stockholms Stad", publisherWebsite: "https://www.stockholm.se/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 59.3251, lng: 18.0711, viewerPageUrl: "https://www.stockholm.se/", coverage: "13th-century island centre rising above Lake M\xE4laren." }),
  makeCam({ id: "cam-oslo-fjord", name: "Oslo \u2014 Opera House & Oslofjord", publisher: "Oslo Kommune", publisherWebsite: "https://www.oslo.kommune.no/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 59.9075, lng: 10.7531, viewerPageUrl: "https://www.oslo.kommune.no/", coverage: "Sloping white marble roof meeting the inner harbour fjord." }),
  makeCam({ id: "cam-copenhagen-nyhavn", name: "Copenhagen \u2014 Nyhavn Canal", publisher: "VisitCopenhagen", publisherWebsite: "https://www.visitcopenhagen.com/", category: "CITY_WEBCAM", lat: 55.6799, lng: 12.5913, viewerPageUrl: "https://www.visitcopenhagen.com/", coverage: "17th-century waterfront townhouses and historic wooden ships." }),
  makeCam({ id: "cam-helsinki-senate", name: "Helsinki \u2014 Senate Square & Cathedral", publisher: "Helsingin Kaupunki", publisherWebsite: "https://www.hel.fi/", category: "PUBLIC_SQUARE_CAMERA", lat: 60.1699, lng: 24.9522, viewerPageUrl: "https://www.hel.fi/", coverage: "Neoclassical white cathedral steps overlooking the harbour district." }),
  makeCam({ id: "cam-zurich-lake", name: "Z\xFCrich \u2014 Lakefront & Alps Horizon", publisher: "Z\xFCrich Tourism", publisherWebsite: "https://www.zuerich.com/", category: "PANORAMIC_SYSTEM", lat: 47.3667, lng: 8.5451, viewerPageUrl: "https://www.zuerich.com/", coverage: "Limmat river exit and snow-capped Glarus Alps behind Lake Z\xFCrich." }),
  makeCam({ id: "cam-salzburg-hohensalzburg", name: "Salzburg \u2014 Hohensalzburg Fortress", publisher: "Salzburg.info", publisherWebsite: "https://www.salzburg.info/", category: "HISTORICAL_SITE_WEBCAM", lat: 47.7952, lng: 13.0476, viewerPageUrl: "https://www.salzburg.info/", coverage: "Clifftop medieval castle looming over Mozart\u2019s baroque Old Town." }),
  makeCam({ id: "cam-split-riva", name: "Split \u2014 Diocletian\u2019s Palace & Riva", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 43.5081, lng: 16.4402, viewerPageUrl: "https://www.skylinewebcams.com/", coverage: "Adriatic promenade built directly beside the Roman emperor\u2019s palace." }),
  makeCam({ id: "cam-malta-valletta", name: "Valletta \u2014 Grand Harbour Bastions", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 35.895, lng: 14.513, viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/malta/malta/valletta/grand-harbour.html", coverage: "Honey-limestone fortifications flanking Malta\u2019s historic deep harbour." }),
  makeCam({ id: "cam-mykonos-windmills", name: "Mykonos \u2014 Little Venice & Windmills", publisher: "SkylineWebcams", publisherWebsite: "https://www.skylinewebcams.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 37.445, lng: 25.326, viewerPageUrl: "https://www.skylinewebcams.com/", coverage: "Cycladic waterfront cottages and 16th-century grain windmills." }),
  // Asia (16 new stations)
  makeCam({ id: "cam-tokyo-shibuya", name: "Tokyo \u2014 Shibuya Scramble Crossing", publisher: "EarthCam / Public Live", publisherWebsite: "https://www.earthcam.com/", category: "CITY_WEBCAM", lat: 35.6595, lng: 139.7005, viewerPageUrl: "https://www.earthcam.com/", coverage: "World\u2019s busiest pedestrian intersection framed by neon glass towers." }),
  makeCam({ id: "cam-tokyo-fuji", name: "Yamanashi \u2014 Mount Fuji & Lake Kawaguchi", publisher: "Fujigoko Live", publisherWebsite: "https://www.fujigoko.tv/", category: "PANORAMIC_SYSTEM", lat: 35.5171, lng: 138.7518, viewerPageUrl: "https://www.fujigoko.tv/", coverage: "North-side view across Lake Kawaguchiko to Japan\u2019s sacred stratovolcano." }),
  makeCam({ id: "cam-osaka-dotonbori", name: "Osaka \u2014 Dotonbori Canal", publisher: "Osaka Info", publisherWebsite: "https://osaka-info.jp/", category: "CITY_WEBCAM", lat: 34.6687, lng: 135.5013, viewerPageUrl: "https://osaka-info.jp/", coverage: "Historic merchant canal promenade illuminated at dusk." }),
  makeCam({ id: "cam-beijing-mutianyu", name: "Beijing \u2014 Great Wall Mountain Ridge", publisher: "Beijing Heritage Portal", publisherWebsite: "https://www.visitbeijing.com.cn/", category: "HISTORICAL_SITE_WEBCAM", lat: 40.4319, lng: 116.5704, viewerPageUrl: "https://www.visitbeijing.com.cn/", coverage: "Watchtowers tracing the forested ridge north of Beijing." }),
  makeCam({ id: "cam-shanghai-bund", name: "Shanghai \u2014 The Bund & Pudong Skyline", publisher: "Shanghai Tourism", publisherWebsite: "https://www.meet-in-shanghai.net/", category: "PANORAMIC_SYSTEM", lat: 31.2397, lng: 121.4908, viewerPageUrl: "https://www.meet-in-shanghai.net/", coverage: "Huangpu river divide between colonial facades and modern skyscrapers." }),
  makeCam({ id: "cam-taipei-101", name: "Taipei \u2014 Elephant Mountain & 101", publisher: "Taipei Travel Live", publisherWebsite: "https://www.travel.taipei/", category: "PANORAMIC_SYSTEM", lat: 25.0339, lng: 121.5645, viewerPageUrl: "https://www.travel.taipei/", coverage: "Subtropical basin skyline anchored by Taipei 101 tower." }),
  makeCam({ id: "cam-bangkok-chao", name: "Bangkok \u2014 Wat Arun & Chao Phraya", publisher: "Tourism Thailand", publisherWebsite: "https://www.tourismthailand.org/", category: "HISTORICAL_SITE_WEBCAM", lat: 13.7437, lng: 100.4889, viewerPageUrl: "https://www.tourismthailand.org/", coverage: "Porcelain-clad Temple of Dawn spire above the central river." }),
  makeCam({ id: "cam-siem-reap-angkor", name: "Siem Reap \u2014 Angkor Heritage Basin", publisher: "APSARA Authority", publisherWebsite: "https://www.apsaraauthority.gov.kh/", category: "HISTORICAL_SITE_WEBCAM", lat: 13.4125, lng: 103.867, viewerPageUrl: "https://www.apsaraauthority.gov.kh/", coverage: "Khmer sandstone temple complex surrounded by tropical moat." }),
  makeCam({ id: "cam-agra-taj", name: "Agra \u2014 Taj Mahal & Yamuna View", publisher: "Incredible India", publisherWebsite: "https://www.incredibleindia.gov.in/", category: "HISTORICAL_SITE_WEBCAM", lat: 27.1751, lng: 78.0421, viewerPageUrl: "https://www.incredibleindia.gov.in/", coverage: "White marble Mughal mausoleum overlooking the Yamuna River bend." }),
  makeCam({ id: "cam-jaipur-hawa", name: "Jaipur \u2014 Pink City & Hawa Mahal", publisher: "Rajasthan Tourism", publisherWebsite: "https://www.tourism.rajasthan.gov.in/", category: "HISTORICAL_SITE_WEBCAM", lat: 26.9239, lng: 75.8267, viewerPageUrl: "https://www.tourism.rajasthan.gov.in/", coverage: "Five-storey sandstone lattice palace rising over old Jaipur." }),
  makeCam({ id: "cam-varanasi-ghats", name: "Varanasi \u2014 Ganges River Ghats", publisher: "Incredible India", publisherWebsite: "https://www.incredibleindia.gov.in/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 25.3069, lng: 83.0104, viewerPageUrl: "https://www.incredibleindia.gov.in/", coverage: "Ancient stepped riverfront terraces along the sacred Ganges." }),
  makeCam({ id: "cam-kathmandu-durbar", name: "Kathmandu \u2014 Boudhanath & Valley", publisher: "Nepal Tourism", publisherWebsite: "https://ntb.gov.np/", category: "HISTORICAL_SITE_WEBCAM", lat: 27.7215, lng: 85.362, viewerPageUrl: "https://ntb.gov.np/", coverage: "Himalayan stupa dome encircled by prayer flags." }),
  makeCam({ id: "cam-kuala-lumpur", name: "Kuala Lumpur \u2014 Petronas Towers Plaza", publisher: "Visit Malaysia", publisherWebsite: "https://www.malaysia.travel/", category: "CITY_WEBCAM", lat: 3.1579, lng: 101.7116, viewerPageUrl: "https://www.malaysia.travel/", coverage: "Twin skybridge towers towering over KLCC park." }),
  makeCam({ id: "cam-hanoi-hoankiem", name: "Hanoi \u2014 Ho\xE0n Ki\u1EBFm Lake & Turtle Tower", publisher: "Vietnam Tourism", publisherWebsite: "https://vietnam.travel/", category: "CITY_WEBCAM", lat: 21.0285, lng: 105.8525, viewerPageUrl: "https://vietnam.travel/", coverage: "Historic lake heart connecting the Old Quarter and French Quarter." }),
  makeCam({ id: "cam-samarkand-registan", name: "Samarkand \u2014 Registan Square", publisher: "Uzbekistan Travel", publisherWebsite: "https://uzbekistan.travel/", category: "HISTORICAL_SITE_WEBCAM", lat: 39.6547, lng: 66.9756, viewerPageUrl: "https://uzbekistan.travel/", coverage: "Timurid blue-tiled madrasa ensemble along the Silk Road." }),
  makeCam({ id: "cam-baku-oldcity", name: "Baku \u2014 \u0130\xE7\u0259ri\u015F\u0259h\u0259r & Flame Towers", publisher: "Azerbaijan Travel", publisherWebsite: "https://azerbaijan.travel/", category: "PANORAMIC_SYSTEM", lat: 40.3661, lng: 49.8352, viewerPageUrl: "https://azerbaijan.travel/", coverage: "Caspian walled Old City meeting contemporary glass skyline." }),
  // Americas (16 new stations)
  makeCam({ id: "cam-washington-mall", name: "Washington, D.C. \u2014 National Mall", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 38.8895, lng: -77.0353, viewerPageUrl: "https://www.earthcam.com/", coverage: "Axis linking the Capitol Dome, Washington Monument, and Lincoln Memorial." }),
  makeCam({ id: "cam-boston-harbor", name: "Boston \u2014 Historic Harbour & Skyline", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 42.3554, lng: -71.05, viewerPageUrl: "https://www.earthcam.com/", coverage: "Colonial wharf district meeting the Charles River estuary." }),
  makeCam({ id: "cam-miami-beach", name: "Miami Beach \u2014 Art Deco Shoreline", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 25.7825, lng: -80.1304, viewerPageUrl: "https://www.earthcam.com/", coverage: "Atlantic Ocean boardwalk beside Ocean Drive historic district." }),
  makeCam({ id: "cam-new-orleans", name: "New Orleans \u2014 Bourbon & French Quarter", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "CITY_WEBCAM", lat: 29.9584, lng: -90.0644, viewerPageUrl: "https://www.earthcam.com/", coverage: "Wrought-iron balconies inside the historic Vieux Carr\xE9." }),
  makeCam({ id: "cam-seattle-needle", name: "Seattle \u2014 Space Needle & Puget Sound", publisher: "Space Needle Live", publisherWebsite: "https://www.spaceneedle.com/", category: "PANORAMIC_SYSTEM", lat: 47.6205, lng: -122.3493, viewerPageUrl: "https://www.spaceneedle.com/", coverage: "Olympic Mountains and Elliott Bay seen from Queen Anne hill." }),
  makeCam({ id: "cam-la-venice", name: "Los Angeles \u2014 Griffith & Hollywood Basin", publisher: "Griffith Observatory", publisherWebsite: "https://griffithobservatory.org/", category: "PANORAMIC_SYSTEM", lat: 34.1184, lng: -118.3004, viewerPageUrl: "https://griffithobservatory.org/", coverage: "Pacific basin panorama across Los Angeles skyline and Hollywood hills." }),
  makeCam({ id: "cam-las-vegas-strip", name: "Las Vegas \u2014 Boulevard Skyline", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "CITY_WEBCAM", lat: 36.1147, lng: -115.1728, viewerPageUrl: "https://www.earthcam.com/", coverage: "Mojave desert resort corridor illuminated through the night." }),
  makeCam({ id: "cam-toronto-cn", name: "Toronto \u2014 CN Tower & Lake Ontario", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "PANORAMIC_SYSTEM", lat: 43.6426, lng: -79.3871, viewerPageUrl: "https://www.earthcam.com/", coverage: "Harbourfront skyline anchored by the 553 m CN Tower." }),
  makeCam({ id: "cam-vancouver-coal", name: "Vancouver \u2014 Coal Harbour & Mountains", publisher: "Destination Vancouver", publisherWebsite: "https://www.destinationvancouver.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 49.2888, lng: -123.1111, viewerPageUrl: "https://www.destinationvancouver.com/", coverage: "North Shore alpine peaks rising above Stanley Park bay." }),
  makeCam({ id: "cam-montreal-oldport", name: "Montr\xE9al \u2014 Old Port & St. Lawrence", publisher: "Tourisme Montr\xE9al", publisherWebsite: "https://www.mtl.org/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 45.5048, lng: -73.5536, viewerPageUrl: "https://www.mtl.org/", coverage: "Cobblestone riverside promenade beneath Notre-Dame Basilica." }),
  makeCam({ id: "cam-mexico-zocalo", name: "Mexico City \u2014 Z\xF3calo & Templo Mayor", publisher: "Webcams de M\xE9xico", publisherWebsite: "https://www.webcamsdemexico.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 19.4326, lng: -99.1332, viewerPageUrl: "https://www.webcamsdemexico.com/", coverage: "Historic Plaza de la Constituci\xF3n above the ancient Mexica capital." }),
  makeCam({ id: "cam-chichen-itza", name: "Yucat\xE1n \u2014 Chich\xE9n Itz\xE1 Zone", publisher: "Webcams de M\xE9xico", publisherWebsite: "https://www.webcamsdemexico.com/", category: "HISTORICAL_SITE_WEBCAM", lat: 20.6843, lng: -88.5678, viewerPageUrl: "https://www.webcamsdemexico.com/", coverage: "Maya stepped pyramid plain surrounded by Yucat\xE1n jungle." }),
  makeCam({ id: "cam-havana-malecon", name: "Havana \u2014 Malec\xF3n & El Morro", publisher: "EarthCam", publisherWebsite: "https://www.earthcam.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 23.1489, lng: -82.3571, viewerPageUrl: "https://www.earthcam.com/", coverage: "Seaside boulevard looking across the channel to Castillo del Morro." }),
  makeCam({ id: "cam-cartagena-walls", name: "Cartagena \u2014 Walled Old City", publisher: "Colombia Travel", publisherWebsite: "https://colombia.travel/", category: "HISTORICAL_SITE_WEBCAM", lat: 10.4236, lng: -75.5478, viewerPageUrl: "https://colombia.travel/", coverage: "Caribbean colonial ramparts and bright pastel plazas." }),
  makeCam({ id: "cam-santiago-andes", name: "Santiago \u2014 Plaza & Andes Range", publisher: "Chile Travel", publisherWebsite: "https://chile.travel/", category: "PANORAMIC_SYSTEM", lat: -33.4372, lng: -70.6506, viewerPageUrl: "https://chile.travel/", coverage: "Central valley skyline backed by snow-covered Andean peaks." }),
  makeCam({ id: "cam-ushuaia-beagle", name: "Ushuaia \u2014 Beagle Channel Port", publisher: "Argentina Travel", publisherWebsite: "https://www.argentina.travel/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: -54.8072, lng: -68.3074, viewerPageUrl: "https://www.argentina.travel/", coverage: "Southernmost city harbour looking across the sub-Antarctic channel." }),
  // MENA & Africa (8 new stations)
  makeCam({ id: "cam-petra-jordan", name: "Petra \u2014 Treasury Valley Horizon", publisher: "Visit Jordan", publisherWebsite: "https://www.visitjordan.com/", category: "HISTORICAL_SITE_WEBCAM", lat: 30.3222, lng: 35.4519, viewerPageUrl: "https://www.visitjordan.com/", coverage: "Rose-red Nabataean sandstone canyon opening toward Al-Khazneh." }),
  makeCam({ id: "cam-doha-corniche", name: "Doha \u2014 Corniche & West Bay", publisher: "Visit Qatar", publisherWebsite: "https://visitqatar.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: 25.2952, lng: 51.529, viewerPageUrl: "https://visitqatar.com/", coverage: "Crescent bay linking the Museum of Islamic Art to West Bay towers." }),
  makeCam({ id: "cam-abu-dhabi-mosque", name: "Abu Dhabi \u2014 Corniche & Heritage", publisher: "Visit Abu Dhabi", publisherWebsite: "https://visitabudhabi.ae/", category: "PANORAMIC_SYSTEM", lat: 24.4128, lng: 54.475, viewerPageUrl: "https://visitabudhabi.ae/", coverage: "Persian Gulf skyline and white marble grand mosque axis." }),
  makeCam({ id: "cam-marrakech-jemaa", name: "Marrakech \u2014 Jemaa el-Fnaa & Koutoubia", publisher: "Visit Morocco", publisherWebsite: "https://www.visitmorocco.com/", category: "PUBLIC_SQUARE_CAMERA", lat: 31.6258, lng: -7.9891, viewerPageUrl: "https://www.visitmorocco.com/", coverage: "Historic medina square framed by the 12th-century Koutoubia minaret." }),
  makeCam({ id: "cam-luxor-karnak", name: "Luxor \u2014 Nile Corniche & East Bank", publisher: "Experience Egypt", publisherWebsite: "https://www.experienceegypt.eg/", category: "HISTORICAL_SITE_WEBCAM", lat: 25.6995, lng: 32.6396, viewerPageUrl: "https://www.experienceegypt.eg/", coverage: "Upper Nile shoreline linking Luxor Temple and the Karnak avenue." }),
  makeCam({ id: "cam-nairobi-park", name: "Nairobi \u2014 Skyline & Savannah Edge", publisher: "Magical Kenya", publisherWebsite: "https://magicalkenya.com/", category: "PANORAMIC_SYSTEM", lat: -1.3733, lng: 36.8589, viewerPageUrl: "https://magicalkenya.com/", coverage: "Horizon where acacia parklands meet East Africa\u2019s capital skyline." }),
  makeCam({ id: "cam-zanzibar-stone", name: "Zanzibar \u2014 Stone Town Seafront", publisher: "Tanzania Tourist Board", publisherWebsite: "https://www.tanzaniatourism.go.tz/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: -6.1622, lng: 39.1886, viewerPageUrl: "https://www.tanzaniatourism.go.tz/", coverage: "Indian Ocean dhow harbour facing coral-stone Swahili facades." }),
  makeCam({ id: "cam-victoria-falls", name: "Livingstone \u2014 Victoria Falls Gorge", publisher: "Zambia Tourism", publisherWebsite: "https://www.zambiatourism.com/", category: "PANORAMIC_SYSTEM", lat: -17.9243, lng: 25.8572, viewerPageUrl: "https://www.zambiatourism.com/", coverage: "Mist plume rising above the Zambezi basalt canyon." }),
  // Oceania (4 new stations)
  makeCam({ id: "cam-melbourne-yarra", name: "Melbourne \u2014 Yarra River & Flinders", publisher: "City of Melbourne", publisherWebsite: "https://www.melbourne.vic.gov.au/", category: "CITY_WEBCAM", lat: -37.8183, lng: 144.9671, viewerPageUrl: "https://www.melbourne.vic.gov.au/", coverage: "Historic railway station and pedestrian bridges crossing the Yarra." }),
  makeCam({ id: "cam-auckland-sky", name: "Auckland \u2014 Waitemat\u0101 Harbour & Sky Tower", publisher: "Auckland Live", publisherWebsite: "https://www.aucklandnz.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: -36.8485, lng: 174.7633, viewerPageUrl: "https://www.aucklandnz.com/", coverage: "Sail-filled harbour framed by Rangitoto volcanic island." }),
  makeCam({ id: "cam-uluru-redcentre", name: "Uluru \u2014 Red Centre Horizon", publisher: "Parks Australia", publisherWebsite: "https://parksaustralia.gov.au/uluru/", category: "HISTORICAL_SITE_WEBCAM", lat: -25.3444, lng: 131.0369, viewerPageUrl: "https://parksaustralia.gov.au/uluru/", coverage: "Sacred sandstone monolith glowing across the outback horizon." }),
  makeCam({ id: "cam-wellington-harbour", name: "Wellington \u2014 Lambton Harbour Bay", publisher: "Wellington.nz", publisherWebsite: "https://www.wellingtonnz.com/", category: "PUBLIC_LANDSCAPE_CAMERA", lat: -41.2865, lng: 174.7762, viewerPageUrl: "https://www.wellingtonnz.com/", coverage: "Compact capital waterfront facing Cook Strait hills." })
];

// server/lib/geo.ts
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}
function normalizeTurkish(input) {
  return input.replace(/İ/g, "i").replace(/I/g, "i").replace(/ı/g, "i").replace(/ş/g, "s").replace(/Ş/g, "s").replace(/ğ/g, "g").replace(/Ğ/g, "g").replace(/ü/g, "u").replace(/Ü/g, "u").replace(/ö/g, "o").replace(/Ö/g, "o").replace(/ç/g, "c").replace(/Ç/g, "c").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function levenshtein(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = Array.from(
    { length: a.length + 1 },
    () => new Array(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}
function scoreTextMatch(queryRaw, candidateRaw, weight) {
  const q = normalizeTurkish(queryRaw);
  const c = normalizeTurkish(candidateRaw);
  if (!q || !c) return 0;
  if (c === q) return Math.round(100 * weight);
  if (c.startsWith(q)) return Math.round(88 * weight);
  const words = c.split(/[\s\-/,()']+/).filter(Boolean);
  if (words.some((w) => w === q)) return Math.round(82 * weight);
  if (words.some((w) => w.startsWith(q))) return Math.round(72 * weight);
  if (c.includes(q)) return Math.round(62 * weight);
  if (q.length >= 3) {
    const maxDist = q.length >= 6 ? 2 : 1;
    let best = Infinity;
    for (const w of words) {
      if (Math.abs(w.length - q.length) <= maxDist + 1) {
        const d = levenshtein(q, w);
        if (d < best) best = d;
      }
    }
    if (best <= maxDist) {
      return Math.round((best === 1 ? 58 : 46) * weight);
    }
    if (Math.abs(c.length - q.length) <= 3 && c.length <= 28) {
      const d = levenshtein(q, c);
      if (d <= 2) return Math.round(54 * weight);
    }
  }
  return 0;
}

// server/lib/security.ts
import crypto2 from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
var SCRYPT_N = 16384;
var SCRYPT_R = 8;
var SCRYPT_P = 1;
var KEY_LEN = 64;
async function hashPassword(password) {
  const salt = crypto2.randomBytes(16);
  const derived = await new Promise((resolve, reject) => {
    crypto2.scrypt(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}
async function verifyPassword(password, stored) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4], "hex");
  const expected = Buffer.from(parts[5], "hex");
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || expected.length !== KEY_LEN) {
    return false;
  }
  const actual = await new Promise((resolve, reject) => {
    crypto2.scrypt(password, salt, KEY_LEN, { N, r, p }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return actual.length === expected.length && crypto2.timingSafeEqual(actual, expected);
}
var cachedDummyHash = null;
async function verifyDummyPassword(password) {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword(crypto2.randomBytes(24).toString("hex"));
  }
  await verifyPassword(password, cachedDummyHash);
}
function sha256Hex(value) {
  return crypto2.createHash("sha256").update(value).digest("hex");
}
function generateOpaqueToken(bytes = 32) {
  return crypto2.randomBytes(bytes).toString("hex");
}
var EPHEMERAL_SECRET = crypto2.randomBytes(32).toString("hex");
function getSessionSecret() {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) return envSecret;
  return EPHEMERAL_SECRET;
}
function hashIp(ip) {
  if (!ip) return null;
  return crypto2.createHmac("sha256", getSessionSecret()).update(ip).digest("hex").slice(0, 24);
}
function isPrivateOrReservedIp(ip) {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0 && parts[2] === 2) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) {
      return true;
    }
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice("::ffff:".length);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    if (normalized.startsWith("ff")) return true;
    return false;
  }
  return true;
}
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "instance-data",
  "metadata",
  "0.0.0.0"
]);
async function assertSafeExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Embedded credentials in URLs are forbidden");
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Target host is blocked by security policy");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Private or loopback IP targets are forbidden");
    }
    return parsed;
  }
  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error("Unable to resolve target hostname");
  }
  if (addresses.length === 0) {
    throw new Error("Target hostname resolved to no addresses");
  }
  for (const addr of addresses) {
    if (isPrivateOrReservedIp(addr.address)) {
      throw new Error("Target hostname resolves to a restricted network address");
    }
  }
  return parsed;
}
async function safeFetchExternalPage(initialUrl, timeoutMs, maxRedirects = 3) {
  let currentUrl = initialUrl;
  const start2 = Date.now();
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);
    const response = await fetch(safeUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent": "HeritageAR-HealthCheck/1.0 (official public page verification)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5"
      }
    });
    const isRedirect = response.status >= 300 && response.status < 400;
    const location = response.headers.get("location");
    if (response.body) {
      response.body.cancel().catch(() => {
      });
    }
    if (isRedirect && location) {
      if (hop === maxRedirects) {
        throw new Error("Too many redirects");
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }
    return {
      status: response.status,
      latencyMs: Date.now() - start2,
      finalUrl: safeUrl.toString(),
      redirectsFollowed: hop
    };
  }
  throw new Error("Redirect limit exceeded");
}

// server/store.ts
var CAMERA_STATUS_LABELS = {
  AVAILABLE: "Publisher page responded at last check (link-out)",
  TEMPORARILY_UNAVAILABLE: "Publisher page temporarily unavailable",
  OFFLINE: "Offline \u2014 omitted from public listings",
  RESTRICTED: "Restricted viewing conditions",
  EXTERNAL_ONLY: "View on official publisher portal",
  NOT_VERIFIED: "Not yet reachability-checked"
};
function createStore() {
  const sources = new Map(
    Object.entries({ ...SEED_SOURCES, ...WORLD_SEED_SOURCES }).map(([, s]) => [s.id, { ...s }])
  );
  const locations = new Map(
    [...SEED_LOCATIONS, ...WORLD_SEED_LOCATIONS].map((l) => [l.id, structuredClone(l)])
  );
  const cameras = new Map(
    [...SEED_CAMERAS, ...WORLD_SEED_CAMERAS, ...EXPANDED_WORLD_CAMERAS].map((c) => [c.id, structuredClone(c)])
  );
  const cameraHealthChecks = /* @__PURE__ */ new Map();
  const arModels = new Map(
    SEED_AR_MODELS.map((m) => [m.id, structuredClone(m)])
  );
  const arExperiences = new Map(
    SEED_AR_EXPERIENCES.map((e) => [e.id, structuredClone(e)])
  );
  const quests = new Map(SEED_QUESTS.map((q) => [q.id, structuredClone(q)]));
  const quizzes = new Map(SEED_QUIZZES.map((q) => [q.id, structuredClone(q)]));
  const achievements = new Map(SEED_ACHIEVEMENTS.map((a) => [a.id, { ...a }]));
  const users = /* @__PURE__ */ new Map();
  const sessions = /* @__PURE__ */ new Map();
  const resetTokens = /* @__PURE__ */ new Map();
  const devInbox = [];
  const bookmarks = [];
  const questProgress = /* @__PURE__ */ new Map();
  const quizResults = [];
  const userAchievements = [];
  const submissions = /* @__PURE__ */ new Map();
  const auditLogs = [];
  const notifications = [];
  const appStates = /* @__PURE__ */ new Map();
  let adminClaimed = false;
  for (const cam of cameras.values()) {
    if (cam.lastCheckedAt) {
      cameraHealthChecks.set(cam.id, [
        {
          id: `hc-${crypto3.randomUUID().slice(0, 8)}`,
          cameraId: cam.id,
          checkedAt: cam.lastCheckedAt,
          status: cam.lastKnownStatus,
          httpStatus: cam.lastKnownStatus === "AVAILABLE" ? 200 : cam.lastKnownStatus === "OFFLINE" ? 503 : null,
          latencyMs: cam.lastKnownStatus === "AVAILABLE" ? 310 : 840,
          note: cam.lastKnownStatus === "AVAILABLE" ? "Official publisher page confirmed reachable at curation time." : cam.verificationNotes
        }
      ]);
    }
  }
  async function initEnvAdmin() {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (email && password && password.length >= 10) {
      const existing = [...users.values()].find((u) => u.email === email);
      if (!existing) {
        const id = `usr-${crypto3.randomUUID().slice(0, 10)}`;
        users.set(id, {
          id,
          email,
          passwordHash: await hashPassword(password),
          displayName: "Lead Curator",
          role: "SUPER_ADMIN",
          preferredLanguage: "en",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        adminClaimed = true;
      }
    }
  }
  function hasAdmin() {
    return adminClaimed || [...users.values()].some((u) => u.role === "SUPER_ADMIN" || u.role === "ADMIN");
  }
  function markAdminClaimed() {
    adminClaimed = true;
  }
  function toUserDTO(u) {
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      displayName: u.displayName,
      preferredLanguage: u.preferredLanguage,
      createdAt: u.createdAt,
      avatarUrl: u.avatarUrl ?? null,
      hasPassword: u.hasPassword !== false
    };
  }
  function writeAudit(entry) {
    auditLogs.unshift({
      id: `aud-${crypto3.randomUUID().slice(0, 10)}`,
      actorId: entry.actorId,
      actorEmail: entry.actorEmail,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ?? {},
      ipHash: entry.ipHash ?? null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (auditLogs.length > 2e3) auditLogs.pop();
  }
  function pushNotification(userId, type, title, body) {
    notifications.unshift({
      id: `ntf-${crypto3.randomUUID().slice(0, 10)}`,
      userId,
      type,
      title,
      body,
      readAt: null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  function evaluateAchievements(userId) {
    const earnedSet = new Set(
      userAchievements.filter((ua) => ua.userId === userId).map((ua) => ua.achievementId)
    );
    const grant = (achId) => {
      if (earnedSet.has(achId)) return;
      const ach = achievements.get(achId);
      if (!ach) return;
      userAchievements.push({
        userId,
        achievementId: achId,
        earnedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      pushNotification(userId, "ACHIEVEMENT", `Achievement earned: ${ach.title}`, ach.description);
    };
    const bmCount = bookmarks.filter((b) => b.userId === userId).length;
    if (bmCount >= 1) grant("ach-first-bm");
    if (bmCount >= 5) grant("ach-five-bm");
    const finishedQuest = [...questProgress.values()].some(
      (p) => p.userId === userId && p.status === "COMPLETED"
    );
    if (finishedQuest) grant("ach-quest");
    const perfectQuiz = quizResults.some((r) => r.userId === userId && r.total > 0 && r.score === r.total);
    if (perfectQuiz) grant("ach-quiz");
  }
  function mapCameraDTO(c, distanceKm) {
    const loc = c.locationId ? locations.get(c.locationId) : null;
    return {
      id: c.id,
      locationId: c.locationId,
      locationName: loc?.officialName ?? null,
      name: c.name,
      publisher: c.publisher,
      publisherWebsite: c.publisherWebsite,
      category: c.category,
      latitude: c.latitude,
      longitude: c.longitude,
      viewerPageUrl: c.viewerPageUrl,
      streamUrl: c.streamUrl,
      streamType: c.streamType,
      embeddable: c.embeddable,
      accessConditions: c.accessConditions,
      license: c.license,
      coverage: c.coverage,
      authorizationState: c.authorizationState,
      lastKnownStatus: c.lastKnownStatus,
      statusLabel: CAMERA_STATUS_LABELS[c.lastKnownStatus],
      sourceVerified: c.authorizationState === "AUTHORIZED" && Boolean(c.lastVerifiedAt),
      lastVerifiedAt: c.lastVerifiedAt,
      lastCheckedAt: c.lastCheckedAt,
      ...distanceKm !== void 0 ? { distanceKm } : {}
    };
  }
  function getNearbyCameras(lat, lng, radiusKm = 1.5, limit = 50) {
    const matching = [...cameras.values()].filter(
      (c) => c.active && c.authorizationState === "AUTHORIZED" && c.lastKnownStatus !== "OFFLINE"
    ).map((c) => ({ c, distanceKm: haversineKm(lat, lng, c.latitude, c.longitude) })).filter((item) => item.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit).map((item) => mapCameraDTO(item.c, item.distanceKm));
    return {
      cameras: matching,
      searchRadiusKm: radiusKm,
      message: matching.length === 0 ? `No authorized public live camera is available within ${radiusKm} km of this location.` : null
    };
  }
  function getPublicCameras(category) {
    return [...cameras.values()].filter(
      (c) => c.active && c.authorizationState === "AUTHORIZED" && c.lastKnownStatus !== "OFFLINE" && (!category || c.category === category)
    ).sort((a, b) => a.name.localeCompare(b.name)).map((c) => mapCameraDTO(c));
  }
  function getLocationSummary(loc, lang = "en", distanceKm) {
    const trans = loc.translations[lang] ?? loc.translations.en;
    const nearbyCams = getNearbyCameras(loc.latitude, loc.longitude, 1.5, 20).cameras;
    const hasAr = [...arExperiences.values()].some((e) => e.locationId === loc.id);
    return {
      id: loc.id,
      slug: loc.slug,
      accessionCode: loc.accessionCode,
      officialName: loc.officialName,
      localizedName: trans.name,
      altNames: loc.altNames,
      historicalNames: loc.historicalNames,
      city: loc.city,
      region: loc.region,
      country: loc.country,
      latitude: loc.latitude,
      longitude: loc.longitude,
      category: loc.category,
      periodSlug: loc.periodSlug,
      periodLabel: trans.periodLabel,
      constructionDateText: loc.constructionDateText,
      verificationStatus: loc.verificationStatus,
      confidence: loc.confidence,
      hasArExperience: hasAr,
      hasAuthorizedCamera: nearbyCams.length > 0,
      cameraCount: nearbyCams.length,
      thumbnailUrl: loc.thumbnailUrl,
      excerpt: trans.description.length > 155 ? `${trans.description.slice(0, 152)}\u2026` : trans.description,
      ...distanceKm !== void 0 ? { distanceKm } : {},
      quarantine: loc.quarantine
    };
  }
  function findLocationByKey(idOrSlug) {
    const byId = locations.get(idOrSlug);
    if (byId) return byId;
    const normalized = idOrSlug.toLowerCase();
    return [...locations.values()].find(
      (l) => l.slug.toLowerCase() === normalized || l.wikidataId?.toLowerCase() === normalized
    );
  }
  function getLocationDetail(loc, lang = "en") {
    const summary = getLocationSummary(loc, lang);
    const trans = loc.translations[lang] ?? loc.translations.en;
    const cams = getNearbyCameras(loc.latitude, loc.longitude, 1.5, 10);
    const arExps = [...arExperiences.values()].filter((e) => e.locationId === loc.id);
    const related = [...locations.values()].filter((other) => other.id !== loc.id && !other.quarantine).map((other) => ({
      other,
      d: haversineKm(loc.latitude, loc.longitude, other.latitude, other.longitude)
    })).sort((a, b) => a.d - b.d).slice(0, 4).map((x) => getLocationSummary(x.other, lang, x.d));
    const timeline = [...loc.events].sort((a, b) => (a.startYear ?? 9999) - (b.startYear ?? 9999)).map((ev) => ({
      id: ev.id,
      title: ev.title,
      description: ev.description,
      startYear: ev.startYear,
      endYear: ev.endYear,
      datePrecision: ev.datePrecision,
      periodLabel: ev.periodLabel,
      confidence: ev.confidence,
      verificationStatus: ev.verificationStatus,
      claims: [
        {
          id: `cl-${ev.id}`,
          text: ev.description,
          verificationStatus: ev.verificationStatus,
          confidence: ev.confidence,
          source: sources.get(ev.sourceId) ?? null
        }
      ]
    }));
    const claims = loc.claims.filter((c) => c.verificationStatus !== "REJECTED").map((c) => ({
      id: c.id,
      text: c.text,
      verificationStatus: c.verificationStatus,
      confidence: c.confidence,
      source: sources.get(c.sourceId) ?? null
    }));
    const historicalMedia = loc.media.filter(
      (m) => m.type !== "MODERN_PHOTOGRAPH" && m.verificationStatus !== "REJECTED"
    );
    const currentMedia = loc.media.filter(
      (m) => m.type === "MODERN_PHOTOGRAPH" && m.verificationStatus !== "REJECTED"
    );
    return {
      ...summary,
      description: trans.description,
      datePrecision: loc.datePrecision,
      address: loc.address,
      elevationM: loc.elevationM,
      currentCondition: loc.currentCondition,
      historicalSignificance: trans.historicalSignificance,
      wikidataId: loc.wikidataId,
      wikipediaUrl: loc.wikipediaUrl,
      lastVerifiedAt: loc.lastVerifiedAt,
      updatedAt: loc.updatedAt,
      translations: loc.translations,
      presentInfo: loc.presentInfo,
      timeline,
      claims,
      historicalMedia,
      currentMedia,
      cameras: cams,
      arExperiences: arExps,
      comparisons: loc.comparisons,
      relatedLocations: related
    };
  }
  function searchLocations(query, filters, lang = "en") {
    const start2 = Date.now();
    const candidates = [...locations.values()].filter((l) => {
      if (l.quarantine) return false;
      if (filters?.category && l.category !== filters.category) return false;
      if (filters?.city && l.city.toLowerCase() !== filters.city.toLowerCase()) return false;
      if (filters?.period && l.periodSlug !== filters.period) return false;
      return true;
    });
    const scored = candidates.map((l) => {
      const checks = [
        [l.officialName, 1, "officialName"],
        [l.translations[lang]?.name ?? l.officialName, 0.98, "localizedName"],
        ...l.altNames.map((n) => [n, 0.95, "altName"]),
        ...l.historicalNames.map((n) => [n, 0.9, "historicalName"]),
        [l.city, 0.65, "city"],
        [l.region, 0.55, "region"],
        [l.description, 0.45, "description"]
      ];
      let bestScore = 0;
      let matchedField = "officialName";
      for (const [text, weight, field] of checks) {
        const s = scoreTextMatch(query, text, weight);
        if (s > bestScore) {
          bestScore = s;
          matchedField = field;
        }
      }
      return { l, score: bestScore, matchedField };
    }).filter((r) => r.score >= 38).sort((a, b) => b.score - a.score || a.l.officialName.localeCompare(b.l.officialName));
    return {
      results: scored.map((r) => ({
        type: "location",
        id: r.l.id,
        slug: r.l.slug,
        name: r.l.translations[lang]?.name ?? r.l.officialName,
        officialName: r.l.officialName,
        city: r.l.city,
        country: r.l.country,
        category: r.l.category,
        matchedField: r.matchedField,
        score: r.score,
        thumbnailUrl: r.l.thumbnailUrl,
        verificationStatus: r.l.verificationStatus
      })),
      total: scored.length,
      tookMs: Date.now() - start2
    };
  }
  function getQuestsForUser(userId) {
    return [...quests.values()].map((q) => {
      const p = userId ? questProgress.get(`${userId}:${q.id}`) : void 0;
      return {
        ...q,
        progress: p ? {
          status: p.status,
          completedSteps: p.completedSteps,
          completedAt: p.completedAt
        } : { status: "NOT_STARTED", completedSteps: [], completedAt: null }
      };
    });
  }
  function getAchievementsForUser(userId) {
    return [...achievements.values()].map((a) => {
      const earned = userAchievements.find((ua) => ua.userId === userId && ua.achievementId === a.id);
      return {
        ...a,
        earned: Boolean(earned),
        earnedAt: earned?.earnedAt ?? null
      };
    });
  }
  function getNotificationsForUser(userId) {
    return notifications.filter((n) => n.userId === userId).slice(0, 50);
  }
  function mapSubmissionDTO(s) {
    const u = users.get(s.userId);
    const l = s.locationId ? locations.get(s.locationId) : null;
    return {
      id: s.id,
      userId: s.userId,
      userEmail: u?.email ?? "deleted-user",
      locationId: s.locationId,
      locationName: l?.officialName ?? null,
      type: s.type,
      title: s.title,
      description: s.description,
      sourceUrl: s.sourceUrl,
      sourceName: s.sourceName,
      rightsConfirmed: s.rightsConfirmed,
      status: s.status,
      reviewNotes: s.reviewNotes,
      promotedTo: s.promotedTo,
      createdAt: s.createdAt,
      reviewedAt: s.reviewedAt
    };
  }
  function getAuditLogs(options) {
    const filtered = options.action ? auditLogs.filter((l) => l.action.toLowerCase().includes(options.action.toLowerCase())) : auditLogs;
    const rawOffset = Number(options.offset);
    const rawLimit = Number(options.limit);
    const offset = Math.max(0, Number.isFinite(rawOffset) ? Math.floor(rawOffset) : 0);
    const limit = Math.min(200, Math.max(1, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 50));
    return {
      total: filtered.length,
      logs: filtered.slice(offset, offset + limit)
    };
  }
  return {
    sources,
    locations,
    cameras,
    cameraHealthChecks,
    arModels,
    arExperiences,
    quests,
    quizzes,
    achievements,
    users,
    sessions,
    resetTokens,
    devInbox,
    bookmarks,
    questProgress,
    quizResults,
    userAchievements,
    submissions,
    auditLogs,
    notifications,
    appStates,
    initEnvAdmin,
    hasAdmin,
    markAdminClaimed,
    toUserDTO,
    writeAudit,
    pushNotification,
    evaluateAchievements,
    mapCameraDTO,
    getNearbyCameras,
    getPublicCameras,
    getLocationSummary,
    findLocationByKey,
    getLocationDetail,
    searchLocations,
    getQuestsForUser,
    getAchievementsForUser,
    getNotificationsForUser,
    mapSubmissionDTO,
    getAuditLogs
  };
}

// server/lib/errors.ts
var AppError = class extends Error {
  status;
  code;
  details;
  constructor(status, code, message, details) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
};
function formatZodError(err) {
  const fieldErrors = {};
  for (const issue of err.issues) {
    const key = issue.path.map(String).join(".") || "_root";
    if (!fieldErrors[key]) fieldErrors[key] = [];
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

// server/services/chronosService.ts
import fs from "node:fs";
import path from "node:path";

// server/data/chronosEpochs.ts
var CHRONOS_EPOCHS = [
  {
    id: "prehistory-bronze",
    labelTr: "Tarih \xD6ncesi ve Erken Tun\xE7",
    labelEn: "Prehistory & Early Bronze",
    startYear: -15e3,
    endYear: -1200,
    color: "#F59E0B",
    summaryTr: "G\xF6beklitepe\u2019den tar\u0131m devrimine, yaz\u0131 icad\u0131, S\xFCmer, Eski M\u0131s\u0131r, \u0130ndus Vadisi ve Hitit uygarl\u0131klar\u0131n\u0131n y\xFCkseli\u015Fi.",
    summaryEn: "From G\xF6bekli Tepe and the Neolithic transition through writing, Sumer, Old Kingdom Egypt, the Indus Valley, and the Hittites."
  },
  {
    id: "classical",
    labelTr: "Klasik Antik \xC7a\u011F",
    labelEn: "Classical Antiquity",
    startYear: -1200,
    endYear: 500,
    color: "#38BDF8",
    summaryTr: "Pers, Yunan polisleri, B\xFCy\xFCk \u0130skender, Roma, Han \xC7in\u2019i, Maurya ve Maya \u015Fehir devletlerinin felsefe ve mimari \xE7a\u011F\u0131.",
    summaryEn: "The era of Achaemenid Persia, Greek city-states, Rome, Han China, Maurya India, and Classic Maya astronomy and philosophy."
  },
  {
    id: "medieval",
    labelTr: "Orta \xC7a\u011F ve Alt\u0131n \xC7a\u011Flar",
    labelEn: "Medieval & Golden Ages",
    startYear: 500,
    endYear: 1450,
    color: "#A78BFA",
    summaryTr: "Bizans, Abbasi Bilgelik Evi, Sel\xE7uklu, Tang ve Song \xC7in\u2019i, Angkor, Mali ve \u0130nkalar\u0131n bilim, ticaret ve m\xFChendislik \xE7a\u011F\u0131.",
    summaryEn: "Byzantium, the Abbasid House of Wisdom, Seljuks, Tang/Song China, Angkor, Mali, and Andean highway networks."
  },
  {
    id: "renaissance",
    labelTr: "R\xF6nesans ve Erken Modern",
    labelEn: "Renaissance & Early Modern",
    startYear: 1450,
    endYear: 1789,
    color: "#34D399",
    summaryTr: "Osmanl\u0131, Safevi, Bab\xFCr, \u0130talyan R\xF6nesans\u0131, matbaa, okyanus ke\u015Fifleri ve bilimsel devrimin ba\u015Flang\u0131c\u0131.",
    summaryEn: "Ottoman, Safavid, and Mughal empires, the Italian Renaissance, printing, oceanic navigation, and the Scientific Revolution."
  },
  {
    id: "industrial",
    labelTr: "Sanayi ve Modern \xC7a\u011F",
    labelEn: "Industrial & Modern Era",
    startYear: 1789,
    endYear: 1945,
    color: "#60A5FA",
    summaryTr: "Buhar g\xFCc\xFC, elektrik, anayasal cumhuriyetler, T\xFCrkiye Cumhuriyeti\u2019nin kurulu\u015Fu ve modern fizik devrimi.",
    summaryEn: "Steam power, electricity, constitutional republics, the founding of the Turkish Republic, and modern physics."
  },
  {
    id: "contemporary",
    labelTr: "\xC7a\u011Fda\u015F ve Uzay \xC7a\u011F\u0131",
    labelEn: "Contemporary & Space Age",
    startYear: 1945,
    endYear: 2026,
    color: "#2DD4BF",
    summaryTr: "Bilgisayar bilimi, uydu g\xF6zlemi, uzay yolculu\u011Fu, genomik ve k\xFCresel k\xFClt\xFCrel miras\u0131n dijital korunmas\u0131.",
    summaryEn: "Computing, satellite earth observation, spaceflight, genomics, and digital preservation of world heritage."
  }
];

// server/data/chronosCivilizations.ts
var RAW_CIVS = [
  // Türkiye & Anatolia (34)
  ["G\xF6beklitepe Culture", "T\xFCrkiye & Anatolia", -9500, -8e3, "\u015Eanl\u0131urfa", "Neolithic monumental sanctuary builders in Upper Mesopotamia predating pottery and agriculture.", "G\xF6bekli Tepe"],
  ["\xC7atalh\xF6y\xFCk Settlement", "T\xFCrkiye & Anatolia", -7500, -5700, "Konya", "Dense Neolithic proto-city renowned for roof-entry mudbrick houses and wall murals.", "\xC7atalh\xF6y\xFCk"],
  ["Hattians", "T\xFCrkiye & Anatolia", -2500, -2e3, "Hattusa", "Indigenous Bronze Age culture of central Anatolia whose rituals shaped later Hittite religion."],
  ["Troy (Wilusa)", "T\xFCrkiye & Anatolia", -3e3, -1180, "Hisarl\u0131k", "Strategic citadel overlooking the Dardanelles immortalized in Homer\u2019s Iliad.", "Troy"],
  ["Hittite Empire", "T\xFCrkiye & Anatolia", -1650, -1180, "Hattusa", "Bronze Age superpower famous for ironworking, diplomacy, and the Treaty of Kadesh."],
  ["Assyrian Karum (K\xFCltepe)", "T\xFCrkiye & Anatolia", -1975, -1720, "Kanesh", "Anatolian trade colony network documenting the earliest written records in T\xFCrkiye.", "K\xFCltepe"],
  ["Urartu Kingdom", "T\xFCrkiye & Anatolia", -860, -590, "Tushpa (Van)", "Iron Age highland empire celebrated for rock-cut fortresses, canals, and metallurgy.", "Urartu"],
  ["Phrygia", "T\xFCrkiye & Anatolia", -1200, -676, "Gordion", "Iron Age kingdom famed for King Midas, tumulus tombs, and rock-cut monuments."],
  ["Lydia", "T\xFCrkiye & Anatolia", -1200, -546, "Sardis", "Western Anatolian kingdom credited with minting the world\u2019s earliest standardized electrum coinage."],
  ["Lycia", "T\xFCrkiye & Anatolia", -1250, -546, "Xanthos", "Maritime league renowned for cliffside rock-cut tombs and early federal governance."],
  ["Caria", "T\xFCrkiye & Anatolia", -1100, -545, "Halicarnassus", "Southwestern Anatolian kingdom home to the Mausoleum, one of the Seven Wonders."],
  ["Ionian League", "T\xFCrkiye & Anatolia", -1050, -546, "Miletus", "Aegean Greek city-states sparking natural philosophy, geometry, and urban grid planning."],
  ["Kingdom of Pontus", "T\xFCrkiye & Anatolia", -281, -62, "Amaseia", "Black Sea Hellenistic kingdom whose cliff tombs overlook modern Amasya."],
  ["Kingdom of Pergamon", "T\xFCrkiye & Anatolia", -282, -133, "Pergamon", "Hellenistic cultural powerhouse famed for its Great Altar, library, and parchment."],
  ["Commagene Kingdom", "T\xFCrkiye & Anatolia", -163, 72, "Samosata", "Mountain kingdom uniting Greek and Persian heritage atop Mount Nemrut."],
  ["Galatia", "T\xFCrkiye & Anatolia", -278, -25, "Ankara", "Celtic confederation settled in central Anatolia around modern Ankara."],
  ["Byzantine Empire", "T\xFCrkiye & Anatolia", 330, 1453, "Constantinople", "Eastern Roman Empire preserving classical law, art, and monumental dome architecture.", "Byzantine Empire"],
  ["Danishmendids", "T\xFCrkiye & Anatolia", 1071, 1178, "Sivas", "Early Turkmen principality establishing madrasas and stone architecture across central Anatolia."],
  ["Sultanate of Rum", "T\xFCrkiye & Anatolia", 1077, 1308, "Konya", "Anatolian Seljuk state famed for monumental caravanserais, glazed tilework, and Sufism."],
  ["Artuqids", "T\xFCrkiye & Anatolia", 1102, 1409, "Mardin", "Southeastern dynasty celebrated for stone bridges, automata engineering, and hilltop castles."],
  ["Beylik of Karaman", "T\xFCrkiye & Anatolia", 1250, 1487, "Karaman", "Central Anatolian principality championing Turkish as an official administrative language."],
  ["Beylik of Aydin", "T\xFCrkiye & Anatolia", 1308, 1425, "Birgi", "Aegean maritime beylik linking western Anatolia with Mediterranean trade routes."],
  ["Beylik of Mentese", "T\xFCrkiye & Anatolia", 1261, 1424, "Milas", "Southwestern Anatolian maritime state leaving fine marble mosques in Milas and Pe\xE7in."],
  ["Empire of Trebizond", "T\xFCrkiye & Anatolia", 1204, 1461, "Trabzon", "Black Sea successor state to Byzantium known for frescoed monasteries like Sumela."],
  ["Ottoman Empire", "T\xFCrkiye & Anatolia", 1299, 1922, "Istanbul", "Intercontinental empire bridging Europe, Asia, and North Africa for over six centuries."],
  ["Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1923, 2026, "Ankara", "Modern constitutional republic founded in 1923 following the War of Independence.", "Turkey"],
  ["Kingdom of Cilicia", "T\xFCrkiye & Anatolia", 1080, 1375, "Sis", "Mediterranean medieval kingdom controlling Taurus mountain passes and coastal forts.", "Armenian Kingdom of Cilicia"],
  ["Bithynia", "T\xFCrkiye & Anatolia", -297, -74, "Nicomedia", "Northwestern Anatolian kingdom straddling the Marmara and Black Sea coasts."],
  ["Cappadocia Kingdom", "T\xFCrkiye & Anatolia", -331, 17, "Mazaka", "Volcanic plateau state noted for subterranean refuge cities and rock-cut chapels.", "Cappadocia"],
  ["Paphlagonia", "T\xFCrkiye & Anatolia", -800, -100, "Gangra", "Ancient Black Sea highland region famous for timber, iron, and rock tombs."],
  ["Pamphylia", "T\xFCrkiye & Anatolia", -1200, -133, "Perge", "Mediterranean coastal plain producing Aspendos, Side, and monumental Roman theaters."],
  ["Pisidia", "T\xFCrkiye & Anatolia", -800, -25, "Sagalassos", "Taurus mountain federation preserving high-altitude classical fountains and agoras."],
  ["Sultans of Akkoyunlu", "T\xFCrkiye & Anatolia", 1378, 1503, "Diyarbak\u0131r", "Eastern Anatolian Turkmen federation patronizing scholarship and stone architecture.", "Aq Qoyunlu"],
  ["Saltukids", "T\xFCrkiye & Anatolia", 1071, 1202, "Erzurum", "Early Anatolian Turkmen beylik erecting landmark octagonal tombs in Erzurum."],
  // MENA (38)
  ["Sumer", "MENA", -4500, -1900, "Uruk", "World\u2019s earliest urban civilization inventing cuneiform writing, wheels, and city-states."],
  ["Akkadian Empire", "MENA", -2334, -2154, "Akkad", "First multi-ethnic territorial empire uniting the cities of Mesopotamia under Sargon."],
  ["Third Dynasty of Ur", "MENA", -2112, -2004, "Ur", "Neo-Sumerian renaissance constructing the Great Ziggurat and early written law codes."],
  ["Old Babylonian Empire", "MENA", -1894, -1595, "Babylon", "Mesopotamian state codified under Hammurabi\u2019s enduring legal stela."],
  ["Neo-Babylonian Empire", "MENA", -626, -539, "Babylon", "Builder of the Ishtar Gate and renowned center of Babylonian astronomy."],
  ["Assyrian Empire", "MENA", -2025, -609, "Nineveh", "Military and administrative giant compiling the vast Library of Ashurbanipal."],
  ["Old Kingdom of Egypt", "MENA", -2686, -2181, "Memphis", "Age of the monumental pyramids of Giza and centralized pharaonic engineering."],
  ["Middle Kingdom of Egypt", "MENA", -2055, -1650, "Thebes", "Golden era of Egyptian literature, sculpture, and Nubian frontier fortresses."],
  ["New Kingdom of Egypt", "MENA", -1550, -1069, "Thebes", "Imperial apex of Karnak, Luxor, Valley of the Kings, Hatshepsut, and Ramesses II."],
  ["Ptolemaic Kingdom", "MENA", -305, -30, "Alexandria", "Hellenistic Egyptian dynasty sponsoring the Great Library and Pharos Lighthouse."],
  ["Elam", "MENA", -3200, -539, "Susa", "Ancient Iranian civilization shaping Mesopotamian politics and monumental ziggurats."],
  ["Median Empire", "MENA", -678, -549, "Ecbatana", "Iranian confederation establishing the political precursor to the Achaemenid Empire."],
  ["Achaemenid Empire", "MENA", -550, -330, "Persepolis", "First Persian world empire famed for the Royal Road, satrapies, and Cyrus Cylinder."],
  ["Parthian Empire", "MENA", -247, 224, "Ctesiphon", "Silk Road powerhouse balancing Rome and Han China across Iran and Mesopotamia."],
  ["Sasanian Empire", "MENA", 224, 651, "Ctesiphon", "Late antique Persian golden age in urbanism, silk art, medicine, and philosophy."],
  ["Phoenicia", "MENA", -1500, -332, "Tyre", "Levantine maritime traders spreading the phonetic alphabet across the Mediterranean."],
  ["Nabataean Kingdom", "MENA", -168, 106, "Petra", "Desert caravan engineers carving rose-red sandstone cities and hidden water cisterns."],
  ["Palmyrene Empire", "MENA", 260, 273, "Palmyra", "Oasis metropolis synthesizing Roman, Greek, and Aramaic monumental colonnades."],
  ["Kingdom of Judah", "MENA", -930, -587, "Jerusalem", "Ancient Levantine kingdom centered on Jerusalem\u2019s highland citadel."],
  ["Kingdom of Israel", "MENA", -930, -720, "Samaria", "Northern Iron Age Levantine kingdom prominent in regional diplomacy."],
  ["Ebla", "MENA", -3e3, -1600, "Ebla", "Bronze Age Syrian kingdom preserving thousands of cuneiform archive tablets."],
  ["Mari", "MENA", -2900, -1761, "Mari", "Euphrates trading city famous for its royal palace archives and aqueducts."],
  ["Mitanni", "MENA", -1500, -1300, "Washukanni", "Hurrian-led Bronze Age empire famed for chariot warfare and diplomatic letters."],
  ["Dilmun", "MENA", -3e3, -400, "Qal\u2019at al-Bahrain", "Persian Gulf maritime hub connecting Sumer with the Indus Valley."],
  ["Kingdom of Saba", "MENA", -1e3, 275, "Marib", "South Arabian incense kingdom renowned for the ancient Marib Dam."],
  ["Himyarite Kingdom", "MENA", -110, 525, "Zafar", "Late antique Yemeni kingdom uniting much of southern Arabia."],
  ["Rashidun Caliphate", "MENA", 632, 661, "Medina", "First caliphate rapidly organizing administration across the Arabian Peninsula and Levant."],
  ["Umayyad Caliphate", "MENA", 661, 750, "Damascus", "Transcontinental dynasty building the Dome of the Rock and Great Mosque of Damascus."],
  ["Abbasid Caliphate", "MENA", 750, 1258, "Baghdad", "Islamic Golden Age sponsoring the House of Wisdom, algebra, optics, and medicine."],
  ["Fatimid Caliphate", "MENA", 909, 1171, "Cairo", "North African and Egyptian dynasty founding Cairo and Al-Azhar University."],
  ["Ayyubid Dynasty", "MENA", 1171, 1260, "Cairo", "Dynasty founded by Saladin uniting Egypt, Syria, and the Hejaz."],
  ["Mamluk Sultanate", "MENA", 1250, 1517, "Cairo", "Patron of monumental medieval Cairo stone architecture and scholar networks."],
  ["Safavid Empire", "MENA", 1501, 1736, "Isfahan", "Early modern Iranian dynasty celebrated for Isfahan\u2019s cobalt-tiled squares and arts."],
  ["Qajar Dynasty", "MENA", 1789, 1925, "Tehran", "Iranian dynasty modernizing cities, telegraph networks, and royal palaces."],
  ["Ilkhanate", "MENA", 1256, 1335, "Tabriz", "Mongol realm in Iran sponsoring Maragheh Observatory and Persian miniature painting."],
  ["Buyid Dynasty", "MENA", 934, 1062, "Shiraz", "Iranian cultural renaissance patronizing Avicenna, Al-Biruni, and libraries."],
  ["Almoravid Dynasty", "MENA", 1040, 1147, "Marrakech", "Berber empire linking sub-Saharan gold routes with Andalusia and founding Marrakech."],
  ["Almohad Caliphate", "MENA", 1121, 1269, "Marrakech", "Maghreb-Andalusian caliphate erecting the Koutoubia and Seville\u2019s Giralda tower."],
  // Europe (42)
  ["Minoan Civilization", "Europe", -2700, -1450, "Knossos", "Bronze Age Cretan maritime culture building labyrinthine multi-story frescoed palaces."],
  ["Mycenaean Greece", "Europe", -1600, -1100, "Mycenae", "Fortified Bronze Age Greek palaces preserving Linear B administrative script."],
  ["Classical Athens", "Europe", -508, -322, "Athens", "Birthplace of democracy, dramatic tragedy, Socratic philosophy, and the Parthenon."],
  ["Sparta", "Europe", -900, -192, "Sparta", "Disciplined Laconic polis shaping classical Greek military and civic tradition."],
  ["Macedonian Empire", "Europe", -808, -168, "Pella", "Philip II and Alexander\u2019s empire spreading Hellenistic urbanism to India."],
  ["Etruscan Civilization", "Europe", -900, -27, "Tarquinia", "Pre-Roman Italian culture shaping Roman arches, divination, and urban rituals."],
  ["Roman Republic", "Europe", -509, -27, "Rome", "Civic senate system constructing roads, aqueducts, and codified Mediterranean law."],
  ["Roman Empire", "Europe", -27, 476, "Rome", "Intercontinental empire pioneering concrete domes, monumental forums, and Pax Romana."],
  ["Carthaginian Empire", "Europe", -814, -146, "Carthage", "Phoenician western Mediterranean maritime republic rivaling early Rome."],
  ["Celtic La T\xE8ne Culture", "Europe", -450, -50, "Bibracte", "Iron Age European society renowned for intricate spiral metalwork and hillforts."],
  ["Dacian Kingdom", "Europe", -82, 106, "Sarmizegetusa", "Carpathian mountain kingdom famed for gold artifacts and terraced stone sanctuaries."],
  ["Kievan Rus\u2019", "Europe", 882, 1240, "Kyiv", "Medieval river federation linking Baltic trade with Constantinople."],
  ["Carolingian Empire", "Europe", 800, 888, "Aachen", "Charlemagne\u2019s revival of literacy, manuscript illumination, and Western European law."],
  ["Holy Roman Empire", "Europe", 962, 1806, "Frankfurt", "Central European confederation of free cities, universities, and duchies."],
  ["Vikings (Norse Age)", "Europe", 793, 1066, "Hedeby", "North Atlantic navigators reaching Iceland, Greenland, Newfoundland, and Byzantium."],
  ["Republic of Venice", "Europe", 697, 1797, "Venice", "Maritime lagoon republic bridging Eastern Mediterranean trade and Renaissance art."],
  ["Republic of Florence", "Europe", 1115, 1532, "Florence", "Cradle of the Italian Renaissance, modern banking, and Brunelleschi\u2019s dome."],
  ["Republic of Genoa", "Europe", 1005, 1797, "Genoa", "Mediterranean maritime republic building Galata Tower and Black Sea colonies."],
  ["Papal States", "Europe", 756, 1870, "Rome", "Central Italian polity patronizing Michelangelo, Raphael, and Vatican libraries."],
  ["Duchy of Milan", "Europe", 1395, 1797, "Milan", "Lombard hub sponsoring Gothic cathedrals and Leonardo da Vinci\u2019s workshop."],
  ["Emirate & Caliphate of C\xF3rdoba", "Europe", 756, 1031, "C\xF3rdoba", "Al-Andalus intellectual capital celebrated for libraries, irrigation, and convivencia."],
  ["Nasrid Emirate of Granada", "Europe", 1230, 1492, "Granada", "Final Iberian Islamic polity crafting the geometric stucco gardens of the Alhambra."],
  ["Crown of Castile", "Europe", 1230, 1715, "Toledo", "Iberian kingdom bridging Toledo translation schools and transatlantic exploration."],
  ["Portuguese Empire", "Europe", 1415, 1999, "Lisbon", "Pioneer of Atlantic caravel navigation charting routes to India and Brazil."],
  ["Spanish Empire", "Europe", 1492, 1898, "Madrid", "Global early modern empire uniting European courts with the Americas and Philippines."],
  ["Kingdom of France", "Europe", 987, 1792, "Paris", "Monarchy behind Gothic cathedrals, Enlightenment salons, and Versailles architecture."],
  ["Kingdom of England", "Europe", 927, 1707, "London", "Origin of Magna Carta, common law, parliamentary governance, and Shakespearean drama."],
  ["British Empire", "Europe", 1603, 1997, "London", "Global maritime and industrial network shaping modern engineering and telecommunications."],
  ["Dutch Republic", "Europe", 1588, 1795, "Amsterdam", "Golden Age center of painting, optics, cartography, and maritime finance."],
  ["Hanseatic League", "Europe", 1159, 1669, "L\xFCbeck", "Northern European commercial guild confederation linking Baltic and North Sea ports."],
  ["Polish\u2013Lithuanian Commonwealth", "Europe", 1569, 1795, "Krak\xF3w", "Large multi-ethnic republic pioneering early European constitutional charters."],
  ["Kingdom of Hungary", "Europe", 1e3, 1918, "Buda", "Central European realm guarding the Danube corridor and fostering Renaissance courts."],
  ["Kingdom of Bohemia", "Europe", 1198, 1918, "Prague", "Heart of Central Europe home to Charles University and early astronomical clocks."],
  ["Bulgarian Empire (First & Second)", "Europe", 681, 1396, "Veliko Tarnovo", "Balkan empire adopting and diffusing the Cyrillic script across Slavic Europe."],
  ["Serbian Empire", "Europe", 1346, 1371, "Skopje", "Medieval Balkan polity noted for frescoed monasteries and Du\u0161an\u2019s legal code."],
  ["Republic of Ragusa", "Europe", 1358, 1808, "Dubrovnik", "Adriatic maritime republic famed for diplomacy and fortified limestone walls."],
  ["Austro-Hungarian Empire", "Europe", 1867, 1918, "Vienna", "Danubian dual monarchy famed for symphonic music, Secession art, and science."],
  ["German Empire", "Europe", 1871, 1918, "Berlin", "Industrial and research powerhouse driving modern physics, chemistry, and engineering."],
  ["Russian Empire", "Europe", 1721, 1917, "Saint Petersburg", "Trans-Eurasian empire patronizing classical ballet, literature, and periodic chemistry."],
  ["Kingdom of Sweden", "Europe", 1523, 1905, "Stockholm", "Nordic power championing taxonomy, metallurgy, and Baltic maritime trade."],
  ["French Republic", "Europe", 1792, 2026, "Paris", "Modern republic advancing civic rights, metric standards, and scientific institutes."],
  ["European Union", "Europe", 1993, 2026, "Brussels", "Contemporary political and economic union of 27 European states.", "European Union"],
  // Asia (44)
  ["Indus Valley Civilization", "Asia", -3300, -1300, "Mohenjo-daro", "Bronze Age urban culture pioneering grid streets, standardized bricks, and drainage."],
  ["Vedic Civilization", "Asia", -1500, -500, "Kuru", "Formative era of Sanskrit hymns, early astronomy, and philosophical Upanishads."],
  ["Maurya Empire", "Asia", -322, -185, "Pataliputra", "Pan-Indian empire uniting the subcontinent and spreading Ashoka\u2019s stone edicts."],
  ["Gupta Empire", "Asia", 319, 550, "Pataliputra", "India\u2019s classical golden age advancing decimal zero, trigonometry, and literature."],
  ["Chola Dynasty", "Asia", 848, 1279, "Thanjavur", "South Indian maritime empire raising monumental granite Dravidian temples."],
  ["Pallava Dynasty", "Asia", 275, 897, "Kanchipuram", "Pioneers of rock-cut coastal temple architecture at Mahabalipuram."],
  ["Vijayanagara Empire", "Asia", 1336, 1646, "Hampi", "Southern Indian empire celebrated for Hampi\u2019s stone chariots and aqueducts."],
  ["Delhi Sultanate", "Asia", 1206, 1526, "Delhi", "Northern Indian sultanates introducing Indo-Islamic arches, domes, and Qutb Minar."],
  ["Mughal Empire", "Asia", 1526, 1857, "Agra", "Subcontinental empire crafting the Taj Mahal, Fatehpur Sikri, and miniature painting."],
  ["Maratha Empire", "Asia", 1674, 1818, "Raigad", "Deccan confederation reshaping 18th-century South Asian politics and hill forts."],
  ["Sikh Empire", "Asia", 1799, 1849, "Lahore", "Punjabi empire known for religious pluralism and Amritsar\u2019s gilded architecture."],
  ["Kushan Empire", "Asia", 30, 375, "Peshawar", "Central-South Asian nexus fostering Gandhara Greco-Buddhist art along the Silk Road."],
  ["Bactria (Greco-Bactrian)", "Asia", -256, -120, "Balkh", "Hellenistic kingdom linking Greek sculpture with Central Asian steppe trade."],
  ["Sogdiana", "Asia", -600, 900, "Samarkand", "Merchant cities operating as the primary commercial backbone of the Silk Road."],
  ["G\xF6kt\xFCrk Khaganate", "Asia", 552, 744, "\xD6t\xFCken", "First steppe empire bearing the Turk name, leaving the Orkhon stone inscriptions."],
  ["Uyghur Khaganate", "Asia", 744, 840, "Ordu-Baliq", "Steppe polity developing trade diplomacy, irrigation, and literary scripts."],
  ["Samanid Empire", "Asia", 819, 999, "Bukhara", "Central Asian Persianate dynasty reviving Bukhara and Samarkand scholarship."],
  ["Karakhanid Khanate", "Asia", 840, 1212, "Balasagun", "Early Turkic dynasty sponsoring the Kutadgu Bilig and classic brick minarets."],
  ["Ghaznavid Empire", "Asia", 977, 1186, "Ghazni", "Patron of Shahnameh epic poetry and astronomical studies across eastern Iran."],
  ["Great Seljuk Empire", "Asia", 1037, 1194, "Isfahan", "Turkmen empire advancing Nizamiyya universities, Omar Khayyam, and brick domes."],
  ["Khwarazmian Empire", "Asia", 1077, 1231, "Gurganj", "Silk Road oasis empire bridging Iran and Central Asia before Mongol expansion."],
  ["Timurid Empire", "Asia", 1370, 1507, "Samarkand", "Central Asian renaissance building Registan\u2019s turquoise madrasas and Ulugh Beg\u2019s observatory."],
  ["Mongol Empire", "Asia", 1206, 1368, "Karakorum", "Largest contiguous land empire unifying Eurasian postal and commercial routes."],
  ["Golden Horde", "Asia", 1242, 1502, "Sarai", "Western Mongol khanate connecting Eurasian steppe diplomacy with Black Sea ports."],
  ["Shang Dynasty", "Asia", -1600, -1046, "Yin", "Bronze Age Chinese dynasty producing oracle bone script and ritual bronze vessels."],
  ["Zhou Dynasty", "Asia", -1046, -256, "Haojing", "Formative era of Confucius, Laozi, the Mandate of Heaven, and iron casting."],
  ["Qin Dynasty", "Asia", -221, -206, "Xianyang", "First unified imperial China standardizing script, coinage, and the Terracotta Army."],
  ["Han Dynasty", "Asia", -202, 220, "Chang\u2019an", "Golden age opening the Silk Road and inventing papermaking and seismoscopes."],
  ["Tang Dynasty", "Asia", 618, 907, "Chang\u2019an", "Cosmopolitan golden era of poetry, woodblock printing, and international trade."],
  ["Song Dynasty", "Asia", 960, 1279, "Kaifeng", "Pioneers of movable type, magnetic compasses, gunpowder, and paper currency."],
  ["Yuan Dynasty", "Asia", 1271, 1368, "Dadu", "Kublai Khan\u2019s Eurasian dynasty linking Beijing directly to Europe and Persia."],
  ["Ming Dynasty", "Asia", 1368, 1644, "Beijing", "Builders of the Forbidden City, Great Wall masonry, and Zheng He\u2019s treasure fleets."],
  ["Qing Dynasty", "Asia", 1644, 1912, "Beijing", "Final Chinese imperial dynasty shaping modern East Asian geographic borders."],
  ["Goguryeo", "Asia", -37, 668, "Pyongyang", "Powerful Korean northern kingdom famed for mountain fortresses and tomb murals."],
  ["Silla Kingdom", "Asia", -57, 935, "Gyeongju", "Korean kingdom producing golden crowns and East Asia\u2019s oldest surviving observatory."],
  ["Joseon Dynasty", "Asia", 1392, 1897, "Hanyang (Seoul)", "Korean dynasty creating the Hangul phonetic alphabet and rain-gauge networks."],
  ["Nara & Heian Japan", "Asia", 710, 1185, "Kyoto", "Classical Japanese eras giving birth to The Tale of Genji and timber temple craft."],
  ["Tokugawa Shogunate", "Asia", 1603, 1868, "Edo (Tokyo)", "Centuries of urban growth, woodblock ukiyo-e art, and literacy across Japan."],
  ["Khmer Empire", "Asia", 802, 1431, "Angkor", "Southeast Asian hydraulic empire erecting Angkor Wat\u2019s vast sandstone complex."],
  ["Srivijaya", "Asia", 650, 1377, "Palembang", "Sumatran maritime empire commanding spice and Buddhist learning across Malacca."],
  ["Majapahit Empire", "Asia", 1293, 1527, "Trowulan", "Javanese archipelagic empire influencing Indonesian art, literature, and governance."],
  ["Bagan Kingdom", "Asia", 849, 1297, "Bagan", "Irrawaddy valley kingdom raising over two thousand brick stupas and temples."],
  ["Ayutthaya Kingdom", "Asia", 1351, 1767, "Ayutthaya", "Siamese island capital trading globally across Asia, Persia, and Europe."],
  ["Tibetan Empire", "Asia", 618, 842, "Lhasa", "High-plateau empire bridging Himalayan passes between Tang China and India."],
  // Africa (26)
  ["Kingdom of Kush", "Africa", -1070, 350, "Mero\xEB", "Nubian empire building steep sandstone pyramids and mastering iron smelting."],
  ["Kerma Culture", "Africa", -2500, -1500, "Kerma", "Early Nubian kingdom centered on monumental mudbrick deffufa temples."],
  ["Kingdom of Aksum", "Africa", 100, 940, "Aksum", "Red Sea trade power erecting towering carved monolith stelae and minting gold coin."],
  ["Ethiopian Empire", "Africa", 1270, 1974, "Gondar", "Highland polity preserving Ge\u2019ez manuscripts and rock-hewn churches of Lalibela."],
  ["Land of Punt", "Africa", -2500, -1e3, "Horn of Africa", "Ancient maritime trading realm renowned in Egyptian temple reliefs for frankincense."],
  ["Nok Culture", "Africa", -1500, 500, "Jos Plateau", "West African pioneers of life-sized terracotta sculpture and early iron metallurgy."],
  ["Ghana Empire (Wagadou)", "Africa", 300, 1235, "Koumbi Saleh", "Sahelian trading empire brokering trans-Saharan gold and salt caravans."],
  ["Mali Empire", "Africa", 1235, 1670, "Niani", "Wealthy West African empire famed for Mansa Musa and Timbuktu\u2019s scholarly mosques."],
  ["Songhai Empire", "Africa", 1430, 1591, "Gao", "Largest pre-colonial West African state hosting Sankore University libraries."],
  ["Kanem\u2013Bornu Empire", "Africa", 700, 1900, "Njimi", "Central Sahelian dynasty thriving over a millennium around Lake Chad."],
  ["Hausa Kingdoms", "Africa", 1e3, 1808, "Kano", "Network of walled caravan cities famed for textiles, leathercraft, and scholarship."],
  ["Kingdom of Benin", "Africa", 1180, 1897, "Benin City", "Forest kingdom celebrated for lost-wax cast brass plaques and vast earthworks."],
  ["Oyo Empire", "Africa", 1300, 1896, "Oyo-Ile", "Yoruba cavalry empire balancing regional kingship with council oversight."],
  ["Kingdom of Ife", "Africa", 1e3, 1420, "Ile-Ife", "Sacred Yoruba city producing extraordinarily naturalistic bronze and terracotta heads."],
  ["Ashanti Empire", "Africa", 1670, 1902, "Kumasi", "Forest state famed for kente weaving, gold weights, and the Golden Stool."],
  ["Kingdom of Kongo", "Africa", 1390, 1914, "Mbanza-Kongo", "Central African federation engaging early diplomatic exchange with Europe."],
  ["Kingdom of Great Zimbabwe", "Africa", 1100, 1450, "Great Zimbabwe", "Mortarless granite stone city commanding Indian Ocean gold and ivory trade."],
  ["Mutapa Empire", "Africa", 1430, 1760, "Zvongombe", "Southern African successor state linked to coastal Swahili trading ports."],
  ["Swahili Coast City-States", "Africa", 800, 1500, "Kilwa", "Coral-stone Indian Ocean ports blending Bantu, Arab, Persian, and Indian culture."],
  ["Sultanate of Kilwa", "Africa", 957, 1513, "Kilwa Kisiwani", "Wealthy East African island port famed for Husuni Kubwa palace."],
  ["Ajuran Sultanate", "Africa", 1300, 1699, "Mareeg", "Somali hydraulic empire building massive limestone reservoirs and coastal fortresses."],
  ["Kingdom of Buganda", "Africa", 1300, 1966, "Kampala", "Great Lakes kingdom featuring sophisticated road networks and drum traditions."],
  ["Merina Kingdom", "Africa", 1540, 1897, "Antananarivo", "Highland Madagascar dynasty unifying the island with terraced rice agriculture."],
  ["Zulu Kingdom", "Africa", 1816, 1897, "uMgungundlovu", "Southern African nation unified under Shaka with innovative military tactics."],
  ["Garamantes", "Africa", -500, 700, "Germa", "Saharan oasis civilization engineering underground foggara irrigation channels."],
  ["Numidia", "Africa", -202, -46, "Cirta", "Berber kingdom in North Africa celebrated for cavalry and Hellenistic monuments."],
  // Americas (26)
  ["Olmec Civilization", "Americas", -1500, -400, "La Venta", "Mesoamerica\u2019s foundational culture famed for colossal basalt heads and early calendars."],
  ["Zapotec Civilization", "Americas", -700, 1521, "Monte Alb\xE1n", "Oaxacan mountaintop city builders inventing early Mesoamerican writing systems."],
  ["Teotihuacan", "Americas", -100, 650, "Teotihuacan", "Monumental highland metropolis anchored by the Pyramids of the Sun and Moon."],
  ["Maya Civilization", "Americas", -2e3, 1697, "Tikal", "Mathematicians and astronomers crafting positional zero, hieroglyphs, and jungle pyramids."],
  ["Toltec Civilization", "Americas", 900, 1150, "Tula", "Central Mexican warrior-artisan society leaving basalt Atlantean columns."],
  ["Aztec (Mexica) Empire", "Americas", 1428, 1521, "Tenochtitlan", "Island metropolis engineered with chinampa floating gardens and grand aqueducts."],
  ["Pur\xE9pecha Empire", "Americas", 1300, 1530, "Tzintzuntzan", "Western Mexican bronze-working empire famed for keyhole-shaped y\xE1cata pyramids."],
  ["Mixtec Civilization", "Americas", 900, 1521, "Tilantongo", "Master goldsmiths and codex painters of southern Mexico\u2019s highland valleys."],
  ["Caral-Supe Civilization", "Americas", -3500, -1800, "Caral", "Oldest known urban civilization of the Americas featuring sunken circular plazas."],
  ["Chav\xEDn Culture", "Americas", -900, -200, "Chav\xEDn de Hu\xE1ntar", "Andean temple center uniting highland and coastal symbolic art traditions."],
  ["Nazca Culture", "Americas", -100, 800, "Cahuachi", "Desert coast society famed for underground puquios aqueducts and giant geoglyphs."],
  ["Moche Civilization", "Americas", 100, 700, "Huacas de Moche", "Northern Peruvian engineers crafting portrait ceramics and irrigation canals."],
  ["Tiwanaku Empire", "Americas", 300, 1e3, "Tiwanaku", "Lake Titicaca civilization famed for precision stone masonry and raised fields."],
  ["Wari Empire", "Americas", 600, 1e3, "Huari", "Highland Andean road builders prefiguring later Inca administrative highways."],
  ["Chim\xFA Empire", "Americas", 900, 1470, "Chan Chan", "Coastal Peru builders raising the world\u2019s largest adobe walled city."],
  ["Inca Empire (Tawantinsuyu)", "Americas", 1438, 1533, "Cusco", "Largest pre-Columbian empire uniting the Andes via seismic stonework and quipu cords."],
  ["Muisca Confederation", "Americas", 600, 1541, "Bacat\xE1", "Colombian highland artisans behind the gold metallurgy tradition of El Dorado."],
  ["Tairona Civilization", "Americas", 200, 1600, "Ciudad Perdida", "Sierra Nevada builders engineering terraced mountain villages above dense jungle."],
  ["Mississippian Culture", "Americas", 800, 1600, "Cahokia", "North American mound-building society centered near modern St. Louis."],
  ["Ancestral Puebloans", "Americas", 100, 1300, "Chaco Canyon", "Southwestern desert architects constructing cliff dwellings and astronomical alignments."],
  ["Haudenosaunee Confederacy", "Americas", 1142, 2026, "Onondaga", "Iroquois Great Law democratic alliance inspiring participatory constitutional thought."],
  ["Ta\xEDno Culture", "Americas", 1200, 1550, "Hispaniola", "Caribbean maritime farmers and ball-court builders shaping early Atlantic contact."],
  ["United States", "Americas", 1776, 2026, "Washington, D.C.", "Federal republic driving modern aviation, computing, and space exploration.", "United States"],
  ["Mexican Republic", "Americas", 1821, 2026, "Mexico City", "Latin American republic blending indigenous Mesoamerican and Hispanic heritage.", "Mexico"],
  ["Empire & Republic of Brazil", "Americas", 1822, 2026, "Bras\xEDlia", "South America\u2019s largest nation famed for modernist architecture and biodiversity.", "Brazil"],
  ["Inuit Arctic Culture", "Americas", 1e3, 2026, "Nunavut", "High-Arctic navigators mastering igloo thermal engineering, kayaks, and sea-ice lore.", "Inuit"],
  // Oceania (8)
  ["Lapita Culture", "Oceania", -1600, -500, "Vanuatu", "Ancestral Austronesian seafarers pioneering dentate pottery across the Pacific."],
  ["Polynesian Voyagers", "Oceania", -1e3, 1700, "Raiatea", "Master celestial navigators settling Hawaii, Rapa Nui, and Aotearoa by outrigger."],
  ["Rapa Nui (Easter Island)", "Oceania", 700, 1888, "Hanga Roa", "Isolated Pacific culture carving nearly 900 monolithic volcanic moai statues."],
  ["Tu\u2019i Tonga Empire", "Oceania", 950, 1865, "Mu\u2019a", "Maritime Polynesian chiefdom projecting influence across Samoa, Fiji, and Niue."],
  ["M\u0101ori Civilization", "Oceania", 1320, 2026, "Aotearoa", "Polynesian settlers of New Zealand famed for wood carving, p\u0101 forts, and oral history.", "M\u0101ori people"],
  ["Aboriginal Australian Cultures", "Oceania", -65e3, 2026, "Continental", "World\u2019s oldest continuous living cultures grounded in Songlines and land stewardship.", "Aboriginal Australians"],
  ["Hawaiian Kingdom", "Oceania", 1795, 1893, "Honolulu", "Unified Pacific archipelago kingdom blending ancient kapu stewardship with diplomacy."],
  ["Nan Madol (Saudeleur)", "Oceania", 1100, 1628, "Pohnpei", "Micronesian stone megalithic city engineered across basalt coral lagoon islets."]
];
function slugify(input) {
  return input.toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
var CHRONOS_CIVILIZATIONS = RAW_CIVS.map(
  ([name, region, startYear, endYear, capital, summary, wikiTitle], idx) => ({
    id: `civ-${idx + 1}-${slugify(name)}`,
    name,
    region,
    startYear,
    endYear,
    capital,
    summary,
    wikiTitle: wikiTitle ?? name
  })
);

// server/data/chronosFigures.ts
var RAW_FIGURES = [
  // Türkiye & Anatolia (52)
  ["Mustafa Kemal Atat\xFCrk", "Reformer", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1881, 1938, "Founder and first President of the modern Republic of T\xFCrkiye, leading sweeping civic, legal, and educational reforms."],
  ["Mimar Sinan", "Architect", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1490, 1588, "Chief Ottoman architect designing over 300 monuments including S\xFCleymaniye and Selimiye mosques."],
  ["Mehmed II (Fatih)", "Ruler", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1432, 1481, "Conqueror of Constantinople in 1453, patron of Renaissance arts, astronomy, and multilingual scholarship.", "Mehmed II"],
  ["Suleiman the Magnificent", "Ruler", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1494, 1566, "Longest-reigning Ottoman sultan known as Kanuni for harmonizing imperial law and arts."],
  ["Piri Reis", "Explorer", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1465, 1553, "Ottoman admiral and cartographer famous for the 1513 world map and Kitab-\u0131 Bahriye."],
  ["Hez\xE2rfen Ahmed \xC7elebi", "Scientist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1609, 1640, "Legendary Ottoman aviation pioneer recorded flying across the Bosphorus from Galata Tower."],
  ["Evliya \xC7elebi", "Writer", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1611, 1682, "Prolific traveler authoring the ten-volume Seyahatn\xE2me chronicling 17th-century Eurasia."],
  ["Katip \xC7elebi", "Scientist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1609, 1657, "Ottoman polymath compiling monumental bibliographic and geographic encyclopedias."],
  ["Takiy\xFCddin", "Scientist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1526, 1585, "Astronomer and engineer building the Istanbul Observatory and early steam-powered spit.", "Taqi ad-Din Muhammad ibn Ma'ruf"],
  ["Lag\xE2ri Hasan \xC7elebi", "Scientist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1600, 1640, "Ottoman engineer remembered for an experimental gunpowder rocket flight over Sarayburnu."],
  ["Sabiha G\xF6k\xE7en", "Explorer", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1913, 2001, "World\u2019s first female combat pilot and pioneering aviator of early Republican T\xFCrkiye."],
  ["Cahit Arf", "Mathematician", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1910, 1997, "Leading algebraist known for the Arf invariant, Hasse\u2013Arf theorem, and Arf rings."],
  ["Aziz Sancar", "Scientist", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1946, 2026, "Nobel laureate biochemist uncovering mechanistic pathways of cellular DNA repair."],
  ["Feza G\xFCrsey", "Scientist", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1921, 1992, "Theoretical physicist advancing chiral symmetry models in particle physics."],
  ["Oktay Sinano\u011Flu", "Scientist", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1935, 2015, "Physical chemist known for many-electron theory of atoms and molecules."],
  ["Yunus Emre", "Writer", "Sultanate of Rum", "T\xFCrkiye & Anatolia", 1238, 1320, "Iconic Anatolian mystical poet shaping plain-spoken Turkish literary humanism."],
  ["Mevlana Rumi", "Philosopher", "Sultanate of Rum", "T\xFCrkiye & Anatolia", 1207, 1273, "Poet and mystic philosopher based in Konya whose Masnavi resonates worldwide.", "Rumi"],
  ["Nasreddin Hodja", "Philosopher", "Sultanate of Rum", "T\xFCrkiye & Anatolia", 1208, 1284, "Beloved Anatolian satirist and folk philosopher remembered for witty parables."],
  ["Hac\u0131 Bekta\u015F-\u0131 Veli", "Philosopher", "Sultanate of Rum", "T\xFCrkiye & Anatolia", 1209, 1271, "Humanist mystic advocating equality, education, and mutual compassion in Anatolia."],
  ["Karacao\u011Flan", "Writer", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1606, 1679, "Lyrical folk bard of the Taurus mountains shaping Anatolian oral poetry."],
  ["Fuz\xFBl\xEE", "Writer", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1494, 1556, "Master poet writing lyrical classics across Turkish, Persian, and Arabic."],
  ["B\xE2k\xEE", "Writer", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1526, 1600, "Celebrated \u201CSultan of Poets\u201D during classical Ottoman literary apex."],
  ["Osman Hamdi Bey", "Artist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1842, 1910, "Painter, archaeologist, and founder of the Istanbul Archaeology Museums and art academy."],
  ["Matrak\xE7\u0131 Nasuh", "Mathematician", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1480, 1564, "Mathematician, miniaturist, and cartographer painting fortified cities along imperial campaigns."],
  ["Ali Ku\u015F\xE7u", "Scientist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1403, 1474, "Astronomer and mathematician bridging Samarkand\u2019s observatory with Istanbul\u2019s madrasas."],
  ["Al-Jazari", "Scientist", "Artuqids", "T\xFCrkiye & Anatolia", 1136, 1206, "Master mechanical engineer in Diyarbak\u0131r inventing crankshafts, clocks, and programmable automata.", "Ismail al-Jazari"],
  ["N\xE2z\u0131m Hikmet", "Writer", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1902, 1963, "Modernist poet transforming 20th-century Turkish free verse and global lyric poetry."],
  ["Ya\u015Far Kemal", "Writer", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1923, 2015, "Epic novelist capturing the landscapes and folklore of \xC7ukurova and Anatolia."],
  ["Halide Edib Ad\u0131var", "Writer", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1884, 1964, "Novelist, educator, and prominent voice for women\u2019s rights and national independence."],
  ["Orhan Pamuk", "Writer", "Republic of T\xFCrkiye", "T\xFCrkiye & Anatolia", 1952, 2026, "Nobel laureate novelist exploring Istanbul\u2019s memory, identity, and East\u2013West heritage."],
  ["Thales of Miletus", "Philosopher", "Ionian League", "T\xFCrkiye & Anatolia", -624, -546, "First known Greek natural philosopher predicting solar eclipses and foundational geometry."],
  ["Heraclitus", "Philosopher", "Ionian League", "T\xFCrkiye & Anatolia", -535, -475, "Ephesian thinker proposing constant cosmic flux and dynamic equilibrium."],
  ["Anaximander", "Philosopher", "Ionian League", "T\xFCrkiye & Anatolia", -610, -546, "Early cosmologist mapping the known world and theorizing the boundless apeiron."],
  ["Anaxagoras", "Philosopher", "Ionian League", "T\xFCrkiye & Anatolia", -500, -428, "Anatolian philosopher introducing nous (cosmic mind) and explaining eclipses accurately."],
  ["Herodotus", "Writer", "Caria", "T\xFCrkiye & Anatolia", -484, -425, "Born in Halicarnassus, hailed as the \u201CFather of History\u201D for his Histories."],
  ["Diogenes of Sinope", "Philosopher", "Paphlagonia", "T\xFCrkiye & Anatolia", -412, -323, "Iconoclastic Cynic philosopher advocating radical simplicity and cosmopolitanism."],
  ["Strabo", "Explorer", "Kingdom of Pontus", "T\xFCrkiye & Anatolia", -64, 24, "Geographer from Amasya compiling the 17-volume Geographica of the ancient world."],
  ["Galen", "Scientist", "Kingdom of Pergamon", "T\xFCrkiye & Anatolia", 129, 216, "Physician from Pergamon whose anatomical treatises guided medicine for over a millennium."],
  ["Hippodamus of Miletus", "Architect", "Ionian League", "T\xFCrkiye & Anatolia", -498, -408, "Ancient urban planner credited with systematizing the orthogonal grid city plan."],
  ["Justinian I", "Ruler", "Byzantine Empire", "T\xFCrkiye & Anatolia", 482, 565, "Emperor commissioning Hagia Sophia and the enduring Corpus Juris Civilis legal code."],
  ["Theodora", "Ruler", "Byzantine Empire", "T\xFCrkiye & Anatolia", 500, 548, "Influential empress advancing women\u2019s legal protections and imperial resilience."],
  ["Anthemius of Tralles", "Architect", "Byzantine Empire", "T\xFCrkiye & Anatolia", 474, 534, "Mathematician and co-architect engineering Hagia Sophia\u2019s revolutionary pendentive dome."],
  ["Isidore of Miletus", "Architect", "Byzantine Empire", "T\xFCrkiye & Anatolia", 442, 537, "Physicist and co-architect collaborating on the structural geometry of Hagia Sophia."],
  ["Mithridates VI", "Ruler", "Kingdom of Pontus", "T\xFCrkiye & Anatolia", -135, -63, "Polyglot Black Sea king challenging Roman expansion for decades."],
  ["King Croesus", "Ruler", "Lydia", "T\xFCrkiye & Anatolia", -585, -546, "Wealthy Lydian monarch standardizing pure gold and silver coinage at Sardis."],
  ["Barbaros Hayreddin Pasha", "Strategist", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1478, 1546, "Grand Admiral securing Ottoman naval supremacy across the Mediterranean.", "Hayreddin Barbarossa"],
  ["K\u0131l\u0131\xE7 Arslan II", "Ruler", "Sultanate of Rum", "T\xFCrkiye & Anatolia", 1113, 1192, "Seljuk sultan fortifying trade highways and building monumental stone bridges."],
  ["Sultan Alp Arslan", "Ruler", "Great Seljuk Empire", "T\xFCrkiye & Anatolia", 1029, 1072, "Seljuk ruler opening Anatolia to Turkmen settlement after Manzikert in 1071."],
  ["Osman I", "Ruler", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1258, 1326, "Founder of the Ottoman beylik in northwestern Anatolia."],
  ["Hattusili III", "Ruler", "Hittite Empire", "T\xFCrkiye & Anatolia", -1310, -1237, "Hittite king co-signing the world\u2019s earliest surviving peace treaty with Ramesses II."],
  ["Puduhepa", "Ruler", "Hittite Empire", "T\xFCrkiye & Anatolia", -1290, -1210, "Prominent Hittite queen co-signing state diplomacy alongside Hattusili III."],
  ["Mimar Hayruddin", "Architect", "Ottoman Empire", "T\xFCrkiye & Anatolia", 1450, 1515, "Ottoman architect designing Istanbul\u2019s Bayezid II Mosque and monumental bridges."],
  // MENA (56)
  ["Hammurabi", "Ruler", "Old Babylonian Empire", "MENA", -1810, -1750, "Babylonian monarch inscribing one of humanity\u2019s earliest comprehensive written law codes."],
  ["Sargon of Akkad", "Ruler", "Akkadian Empire", "MENA", -2350, -2279, "Founder of history\u2019s first documented multi-city empire in Mesopotamia."],
  ["Nebuchadnezzar II", "Ruler", "Neo-Babylonian Empire", "MENA", -642, -562, "Rebuilder of Babylon\u2019s glazed Ishtar Gate, processional way, and temples."],
  ["Gilgamesh", "Ruler", "Sumer", "MENA", -2900, -2500, "King of Uruk immortalized in the world\u2019s earliest surviving epic poem."],
  ["Imhotep", "Architect", "Old Kingdom of Egypt", "MENA", -2667, -2600, "Polymath architect of the Step Pyramid of Djoser and revered ancient physician."],
  ["Khufu", "Ruler", "Old Kingdom of Egypt", "MENA", -2589, -2566, "Pharaoh commissioning the Great Pyramid of Giza, tallest structure for 3,800 years."],
  ["Hatshepsut", "Ruler", "New Kingdom of Egypt", "MENA", -1507, -1458, "Female pharaoh expanding trade to Punt and erecting the terraced Deir el-Bahari temple."],
  ["Akhenaten", "Ruler", "New Kingdom of Egypt", "MENA", -1380, -1334, "Reformer pharaoh founding Amarna and transforming royal art style."],
  ["Nefertiti", "Ruler", "New Kingdom of Egypt", "MENA", -1370, -1330, "Queen of Egypt remembered through her iconic painted limestone bust."],
  ["Tutankhamun", "Ruler", "New Kingdom of Egypt", "MENA", -1341, -1323, "Young pharaoh whose nearly intact tomb revealed New Kingdom craftsmanship."],
  ["Ramesses II", "Ruler", "New Kingdom of Egypt", "MENA", -1303, -1213, "Prolific builder of Abu Simbel and signatory of the Kadesh peace treaty."],
  ["Cleopatra VII", "Ruler", "Ptolemaic Kingdom", "MENA", -69, -30, "Multilingual final pharaoh navigating late Mediterranean diplomacy."],
  ["Hypatia", "Mathematician", "Ptolemaic Kingdom", "MENA", 355, 415, "Alexandrian astronomer, mathematician, and Neoplatonist philosopher."],
  ["Euclid", "Mathematician", "Ptolemaic Kingdom", "MENA", -325, -265, "Author of the Elements, laying the axiomatic foundation of geometry for two millennia."],
  ["Eratosthenes", "Scientist", "Ptolemaic Kingdom", "MENA", -276, -194, "Chief Librarian of Alexandria calculating Earth\u2019s circumference using shadow angles."],
  ["Ptolemy (Claudius)", "Scientist", "Ptolemaic Kingdom", "MENA", 100, 170, "Alexandrian astronomer compiling the Almagest and Geographia.", "Ptolemy"],
  ["Cyrus the Great", "Ruler", "Achaemenid Empire", "MENA", -600, -530, "Founder of the Achaemenid Empire issuing the tolerant Cyrus Cylinder."],
  ["Darius I", "Ruler", "Achaemenid Empire", "MENA", -550, -486, "Organizer of the Royal Road, satrapies, and Persepolis ceremonial palaces."],
  ["Queen Zenobia", "Ruler", "Palmyrene Empire", "MENA", 240, 274, "Scholarly ruler of Palmyra forging a short-lived desert empire."],
  ["Hannibal Barca", "Strategist", "Carthaginian Empire", "MENA", -247, -183, "Carthaginian general famously crossing the Alps with war elephants.", "Hannibal"],
  ["Al-Khwarizmi", "Mathematician", "Abbasid Caliphate", "MENA", 780, 850, "Father of algebra and algorithms at Baghdad\u2019s House of Wisdom."],
  ["Ibn Sina (Avicenna)", "Scientist", "Buyid Dynasty", "MENA", 980, 1037, "Physician-philosopher authoring the Canon of Medicine used in Europe for centuries.", "Avicenna"],
  ["Al-Biruni", "Scientist", "Ghaznavid Empire", "MENA", 973, 1048, "Polymath measuring Earth\u2019s radius accurately and studying Indian astronomy and cultures."],
  ["Ibn al-Haytham (Alhazen)", "Scientist", "Fatimid Caliphate", "MENA", 965, 1040, "Founder of modern optics and experimental scientific method via camera obscura.", "Ibn al-Haytham"],
  ["Al-Razi (Rhazes)", "Scientist", "Abbasid Caliphate", "MENA", 865, 925, "Pioneering clinician distinguishing smallpox from measles and compiling medical texts."],
  ["Omar Khayyam", "Mathematician", "Great Seljuk Empire", "MENA", 1048, 1131, "Poet of the Rubaiyat and mathematician solving cubic equations geometrically."],
  ["Al-Kindi", "Philosopher", "Abbasid Caliphate", "MENA", 801, 873, "Early Arab philosopher introducing Greek thought and frequency analysis cryptography."],
  ["Al-Farabi", "Philosopher", "Abbasid Caliphate", "MENA", 872, 950, "Logician and music theorist celebrated as the \u201CSecond Teacher\u201D after Aristotle."],
  ["Al-Zahrawi (Abulcasis)", "Scientist", "Emirate & Caliphate of C\xF3rdoba", "MENA", 936, 1013, "Pioneer surgeon illustrating over 200 surgical tools in Kitab al-Tasrif."],
  ["Ibn Battuta", "Explorer", "Marinid / Global", "MENA", 1304, 1369, "Moroccan traveler journeying over 117,000 km across Africa, Asia, and Europe."],
  ["Ibn Khaldun", "Philosopher", "Hafsid / Mamluk", "MENA", 1332, 1406, "Historian and forerunner of sociology authoring the analytical Muqaddimah."],
  ["Ibn Rushd (Averroes)", "Philosopher", "Almohad Caliphate", "MENA", 1126, 1198, "Andalusian philosopher whose Aristotle commentaries reshaped European scholasticism."],
  ["Jabir ibn Hayyan", "Scientist", "Abbasid Caliphate", "MENA", 721, 815, "Early chemist pioneering distillation, crystallization, and laboratory apparatus."],
  ["Al-Idrisi", "Explorer", "Norman Sicily / MENA", "MENA", 1100, 1165, "Cartographer compiling the Tabula Rogeriana, medieval world\u2019s most accurate atlas."],
  ["Al-Zarqali", "Scientist", "Al-Andalus", "MENA", 1029, 1087, "Andalusian astronomer designing the universal astrolabe and Toledo tables."],
  ["Mariam al-Astrulabi", "Scientist", "Hamdanid / Abbasid", "MENA", 920, 980, "10th-century Syrian astrolabe maker advancing astronomical instrumentation."],
  ["Fatima al-Fihri", "Reformer", "Idrisid / Morocco", "MENA", 800, 880, "Founder of Al-Qarawiyyin in Fez, the oldest continually operating degree university."],
  ["Harun al-Rashid", "Ruler", "Abbasid Caliphate", "MENA", 766, 809, "Caliph presiding over Baghdad\u2019s cosmopolitan scientific and diplomatic golden era."],
  ["Al-Ma\u2019mun", "Ruler", "Abbasid Caliphate", "MENA", 786, 833, "Caliph expanding the House of Wisdom translation movement and geodesic surveys."],
  ["Saladin (Salah ad-Din)", "Strategist", "Ayyubid Dynasty", "MENA", 1137, 1193, "Sultan revered across traditions for chivalry, diplomacy, and uniting the Levant.", "Saladin"],
  ["Ferdowsi", "Writer", "Samanid / Ghaznavid", "MENA", 940, 1020, "Persian poet crafting the monumental Shahnameh national epic."],
  ["Hafez", "Writer", "Muzaffarid Persia", "MENA", 1315, 1390, "Shiraz lyric poet revered for subtle ghazals and humanist philosophy."],
  ["Saadi Shirazi", "Writer", "Persia", "MENA", 1210, 1291, "Author of Gulistan and Bustan uniting wisdom tales with ethical poetry."],
  ["Nizami Ganjavi", "Writer", "Eldiguzids", "MENA", 1141, 1209, "Master romantic epic poet inspiring centuries of manuscript illustration."],
  ["Shah Abbas I", "Ruler", "Safavid Empire", "MENA", 1571, 1629, "Patron transforming Isfahan into one of the early modern world\u2019s architectural jewels."],
  ["Nasir al-Din al-Tusi", "Mathematician", "Ilkhanate", "MENA", 1201, 1274, "Astronomer founding Maragheh Observatory and creating the Tusi-couple geometric model."],
  ["Ibn al-Nafis", "Scientist", "Mamluk Sultanate", "MENA", 1213, 1288, "Physician accurately describing pulmonary blood circulation centuries before Harvey."],
  ["Al-Mansur", "Ruler", "Abbasid Caliphate", "MENA", 714, 775, "Caliph founding the circular Round City of Baghdad as an imperial capital."],
  ["Kahlil Gibran", "Writer", "Modern Levant", "MENA", 1883, 1931, "Lebanese-American writer and artist best known for The Prophet."],
  ["Naguib Mahfouz", "Writer", "Modern Egypt", "MENA", 1911, 2006, "Nobel laureate chronicling modern Cairo society across epic novels."],
  ["Ahmed Zewail", "Scientist", "Modern Egypt", "MENA", 1946, 2016, "Nobel laureate founding femtochemistry to observe chemical reactions in real time."],
  ["Zaha Hadid", "Architect", "Modern Iraq / UK", "MENA", 1950, 2016, "Pritzker-winning architect pioneering fluid parametric curvilinear glass structures."],
  ["Umm Kulthum", "Artist", "Modern Egypt", "MENA", 1898, 1975, "Iconic vocalist uniting audiences across the entire Arabic-speaking world."],
  ["Edward Said", "Philosopher", "Modern Palestine / US", "MENA", 1935, 2003, "Cultural critic reshaping global postcolonial literary and historical studies."],
  ["Queen Bilqis (Sheba)", "Ruler", "Kingdom of Saba", "MENA", -1e3, -930, "Legendary southern Arabian sovereign celebrated across historical trade traditions.", "Queen of Sheba"],
  ["Maimonides", "Philosopher", "Almohad / Ayyubid", "MENA", 1138, 1204, "C\xF3rdoba-born physician and philosopher bridging Jewish, Islamic, and Greek thought."],
  // Europe (86)
  ["Socrates", "Philosopher", "Classical Athens", "Europe", -470, -399, "Founder of Western moral philosophy and the dialectical method of inquiry."],
  ["Plato", "Philosopher", "Classical Athens", "Europe", -428, -348, "Founder of the Academy authoring The Republic on justice, knowledge, and politics."],
  ["Aristotle", "Philosopher", "Macedonian Empire", "Europe", -384, -322, "Polymath systematizing logic, biology, ethics, poetics, and political theory."],
  ["Pythagoras", "Mathematician", "Classical Greece", "Europe", -570, -495, "Mathematician linking geometry, musical ratios, and numerical harmony."],
  ["Archimedes", "Scientist", "Classical Syracuse", "Europe", -287, -212, "Engineer discovering buoyancy, lever mechanics, and infinitesimal approximations."],
  ["Hippocrates", "Scientist", "Classical Greece", "Europe", -460, -370, "Physician from Kos establishing clinical observation and medical ethics."],
  ["Pericles", "Ruler", "Classical Athens", "Europe", -495, -429, "Statesman guiding Athens\u2019 democratic golden age and Parthenon program."],
  ["Alexander the Great", "Strategist", "Macedonian Empire", "Europe", -356, -323, "Military genius uniting Mediterranean and Persian worlds into Hellenistic cities."],
  ["Sophocles", "Writer", "Classical Athens", "Europe", -497, -406, "Tragedian crafting Antigone and Oedipus Rex exploring fate and civic ethics."],
  ["Homer", "Writer", "Archaic Greece", "Europe", -850, -750, "Epic poet traditionally credited with composing the Iliad and Odyssey."],
  ["Julius Caesar", "Strategist", "Roman Republic", "Europe", -100, -44, "General, statesman, and author reshaping the transition to the Roman Empire."],
  ["Augustus", "Ruler", "Roman Empire", "Europe", -63, 14, "First Roman emperor initiating two centuries of Pax Romana civic stability."],
  ["Marcus Aurelius", "Philosopher", "Roman Empire", "Europe", 121, 180, "Stoic emperor writing Meditations on duty, self-mastery, and resilience."],
  ["Cicero", "Philosopher", "Roman Republic", "Europe", -106, -43, "Orator and statesman shaping Roman rhetoric, civic republicanism, and Latin prose."],
  ["Virgil", "Writer", "Roman Empire", "Europe", -70, -19, "Poet composing the Aeneid national epic of Rome\u2019s mythical origins."],
  ["Vitruvius", "Architect", "Roman Empire", "Europe", -80, -15, "Engineer writing De architectura on proportion, durability, and civic building."],
  ["Seneca", "Philosopher", "Roman Empire", "Europe", -4, 65, "Stoic essayist and dramatist exploring equanimity and ethical citizenship."],
  ["Trajan", "Ruler", "Roman Empire", "Europe", 53, 117, "Emperor expanding Rome to peak extent and commissioning major public works."],
  ["Hadrian", "Ruler", "Roman Empire", "Europe", 76, 138, "Emperor rebuilding the Pantheon and fortifying frontier zones across Europe."],
  ["Constantine the Great", "Ruler", "Roman Empire", "Europe", 272, 337, "Emperor founding Constantinople and legalizing Christianity in the empire."],
  ["Charlemagne", "Ruler", "Carolingian Empire", "Europe", 748, 814, "King reviving education, script standardization, and Western European unity."],
  ["Hildegard of Bingen", "Philosopher", "Holy Roman Empire", "Europe", 1098, 1179, "Polymath abbess composing sacred music, botanical medicine, and cosmology."],
  ["Thomas Aquinas", "Philosopher", "Medieval Italy", "Europe", 1225, 1274, "Scholastic thinker synthesizing Aristotelian logic with medieval theology."],
  ["Dante Alighieri", "Writer", "Republic of Florence", "Europe", 1265, 1321, "Author of the Divine Comedy elevating vernacular Italian literature."],
  ["Petrarch", "Writer", "Renaissance Italy", "Europe", 1304, 1374, "Early humanist sparking classical manuscript recovery across Europe."],
  ["Johannes Gutenberg", "Scientist", "Holy Roman Empire", "Europe", 1400, 1468, "Inventor of European movable-type printing accelerating global literacy."],
  ["Filippo Brunelleschi", "Architect", "Republic of Florence", "Europe", 1377, 1446, "Renaissance engineer raising Florence\u2019s monumental masonry dome and linear perspective."],
  ["Leonardo da Vinci", "Artist", "Duchy of Milan", "Europe", 1452, 1519, "Archetypal polymath uniting painting, anatomy, aerodynamics, and engineering."],
  ["Michelangelo", "Artist", "Republic of Florence", "Europe", 1475, 1564, "Sculptor, painter, and architect behind David, the Sistine Chapel, and St. Peter\u2019s dome."],
  ["Raphael", "Artist", "Papal States", "Europe", 1483, 1520, "High Renaissance painter celebrated for The School of Athens and harmonious perspective."],
  ["Donatello", "Artist", "Republic of Florence", "Europe", 1386, 1466, "Sculptor reviving classical contrapposto and early bronze casting."],
  ["Niccol\xF2 Machiavelli", "Philosopher", "Republic of Florence", "Europe", 1469, 1527, "Political theorist analyzing realpolitik and republican statecraft in The Prince."],
  ["William Shakespeare", "Writer", "Kingdom of England", "Europe", 1564, 1616, "Playwright and poet transforming world theater with timeless studies of humanity."],
  ["Miguel de Cervantes", "Writer", "Spanish Empire", "Europe", 1547, 1616, "Author of Don Quixote, pioneering the modern psychological novel."],
  ["Nicolaus Copernicus", "Scientist", "Polish\u2013Lithuanian Commonwealth", "Europe", 1473, 1543, "Astronomer placing the Sun near the center of planetary orbits."],
  ["Tycho Brahe", "Scientist", "Kingdom of Denmark", "Europe", 1546, 1601, "Meticulous pre-telescope observer compiling planetary position tables."],
  ["Johannes Kepler", "Scientist", "Holy Roman Empire", "Europe", 1571, 1630, "Astronomer discovering the three mathematical laws of planetary motion."],
  ["Galileo Galilei", "Scientist", "Grand Duchy of Tuscany", "Europe", 1564, 1642, "Pioneer of telescopic astronomy, Jupiter\u2019s moons, and quantitative kinematics."],
  ["Ren\xE9 Descartes", "Philosopher", "Dutch Republic", "Europe", 1596, 1650, "Founder of analytical geometry and modern rationalist philosophy."],
  ["Blaise Pascal", "Mathematician", "Kingdom of France", "Europe", 1623, 1662, "Mathematician inventing early mechanical calculators and probability theory."],
  ["Isaac Newton", "Scientist", "Kingdom of England", "Europe", 1643, 1727, "Formulator of universal gravitation, classical mechanics, optics, and calculus."],
  ["Gottfried Wilhelm Leibniz", "Mathematician", "Holy Roman Empire", "Europe", 1646, 1716, "Co-inventor of calculus and pioneer of binary arithmetic underlying computing."],
  ["Baruch Spinoza", "Philosopher", "Dutch Republic", "Europe", 1632, 1677, "Enlightenment philosopher advocating rational inquiry and democratic tolerance."],
  ["John Locke", "Philosopher", "Kingdom of England", "Europe", 1632, 1704, "Thinker formulating social-contract liberty, empiricism, and natural rights."],
  ["Voltaire", "Philosopher", "Kingdom of France", "Europe", 1694, 1778, "Enlightenment satirist championing civil liberties and freedom of expression."],
  ["Jean-Jacques Rousseau", "Philosopher", "Republic of Geneva", "Europe", 1712, 1778, "Philosopher exploring democratic sovereignty, education, and human nature."],
  ["Immanuel Kant", "Philosopher", "Kingdom of Prussia", "Europe", 1724, 1804, "Epistemologist and ethicist shaping modern moral and political philosophy."],
  ["Adam Smith", "Philosopher", "Kingdom of Great Britain", "Europe", 1723, 1790, "Pioneer of modern economics examining markets, labor, and moral sentiments."],
  ["Mary Wollstonecraft", "Reformer", "Kingdom of Great Britain", "Europe", 1759, 1797, "Early feminist philosopher advocating equal education for women."],
  ["Johann Sebastian Bach", "Artist", "Holy Roman Empire", "Europe", 1685, 1750, "Baroque composer perfecting polyphonic counterpoint and keyboard repertoire."],
  ["Wolfgang Amadeus Mozart", "Artist", "Holy Roman Empire", "Europe", 1756, 1791, "Prolific classical composer shaping opera, symphonies, and chamber music."],
  ["Ludwig van Beethoven", "Artist", "German Confederation", "Europe", 1770, 1827, "Revolutionary composer bridging Classical architecture and Romantic emotion."],
  ["Rembrandt", "Artist", "Dutch Republic", "Europe", 1606, 1669, "Master of light, psychological portraiture, and Golden Age etching."],
  ["Johannes Vermeer", "Artist", "Dutch Republic", "Europe", 1632, 1675, "Painter of luminous domestic interiors and optical clarity."],
  ["Vincent van Gogh", "Artist", "Netherlands", "Europe", 1853, 1890, "Post-Impressionist painter transforming color and emotional brushwork."],
  ["Pablo Picasso", "Artist", "Spain", "Europe", 1881, 1973, "Co-founder of Cubism reshaping 20th-century visual abstraction."],
  ["Claude Monet", "Artist", "French Republic", "Europe", 1840, 1926, "Founder of Impressionism capturing ephemeral light on water and landscapes."],
  ["Frida Kahlo", "Artist", "Mexican Republic", "Americas", 1907, 1954, "Painter uniting surreal symbolism with Mexican folk heritage and autobiography.", "Frida Kahlo"],
  ["Ada Lovelace", "Mathematician", "British Empire", "Europe", 1815, 1852, "Mathematician writing the world\u2019s first algorithm for a general computing engine."],
  ["Charles Babbage", "Scientist", "British Empire", "Europe", 1791, 1871, "Inventor conceiving the programmable Analytical Engine precursor to computers."],
  ["Michael Faraday", "Scientist", "British Empire", "Europe", 1791, 1867, "Experimentalist discovering electromagnetic induction and electric motor principles."],
  ["James Clerk Maxwell", "Scientist", "British Empire", "Europe", 1831, 1879, "Physicist unifying electricity, magnetism, and light in four equations."],
  ["Charles Darwin", "Scientist", "British Empire", "Europe", 1809, 1882, "Naturalist proposing evolution through natural selection."],
  ["Louis Pasteur", "Scientist", "French Republic", "Europe", 1822, 1895, "Microbiologist advancing vaccination, pasteurization, and germ theory."],
  ["Dmitri Mendeleev", "Scientist", "Russian Empire", "Europe", 1834, 1907, "Chemist formulating the predictive Periodic Table of chemical elements."],
  ["Marie Curie", "Scientist", "Poland / France", "Europe", 1867, 1934, "First person winning two Nobel Prizes in separate sciences for radioactivity research."],
  ["Albert Einstein", "Scientist", "Germany / Switzerland / US", "Europe", 1879, 1955, "Physicist transforming space, time, and energy with relativity and photoelectric laws."],
  ["Niels Bohr", "Scientist", "Denmark", "Europe", 1885, 1962, "Quantum physicist modeling atomic energy shells and complementarity."],
  ["Werner Heisenberg", "Scientist", "Germany", "Europe", 1901, 1976, "Physicist formulating quantum matrix mechanics and the uncertainty principle."],
  ["Erwin Schr\xF6dinger", "Scientist", "Austria", "Europe", 1887, 1961, "Physicist deriving the foundational wave equation of quantum systems."],
  ["Alan Turing", "Mathematician", "United Kingdom", "Europe", 1912, 1954, "Founder of theoretical computer science, universal Turing machines, and AI inquiry."],
  ["Rosalind Franklin", "Scientist", "United Kingdom", "Europe", 1920, 1958, "X-ray crystallographer capturing Photo 51 crucial to DNA double-helix discovery."],
  ["Emmy Noether", "Mathematician", "Germany", "Europe", 1882, 1935, "Algebraist proving Noether\u2019s theorem connecting symmetry and conservation laws."],
  ["Carl Friedrich Gauss", "Mathematician", "German Confederation", "Europe", 1777, 1855, "\u201CPrince of Mathematicians\u201D advancing number theory, magnetism, and non-Euclidean geometry."],
  ["Leonhard Euler", "Mathematician", "Switzerland / Russia", "Europe", 1707, 1783, "Prolific mathematician shaping graph theory, topology, and analysis notation."],
  ["Nikola Tesla", "Scientist", "Serbia / Austrian Empire", "Europe", 1856, 1943, "Inventor pioneering alternating-current power grids, induction motors, and radio."],
  ["Guglielmo Marconi", "Scientist", "Italy", "Europe", 1874, 1937, "Engineer pioneering transatlantic wireless telegraphy and radio broadcasting."],
  ["Tim Berners-Lee", "Scientist", "United Kingdom", "Europe", 1955, 2026, "Computer scientist inventing the World Wide Web, HTTP, and HTML."],
  ["Stephen Hawking", "Scientist", "United Kingdom", "Europe", 1942, 2018, "Cosmologist theorizing black hole radiation and popularizing theoretical physics."],
  ["Leo Tolstoy", "Writer", "Russian Empire", "Europe", 1828, 1910, "Novelist crafting War and Peace and Anna Karenina on moral conscience."],
  ["Fyodor Dostoevsky", "Writer", "Russian Empire", "Europe", 1821, 1881, "Psychological novelist probing free will, guilt, and existential ethics."],
  ["Victor Hugo", "Writer", "French Republic", "Europe", 1802, 1885, "Author of Les Mis\xE9rables and champion of heritage preservation in Paris."],
  ["Jane Austen", "Writer", "United Kingdom", "Europe", 1775, 1817, "Acute social novelist transforming modern narrative irony and realism."],
  ["Mary Shelley", "Writer", "United Kingdom", "Europe", 1797, 1851, "Author of Frankenstein, founding modern speculative science fiction."],
  ["Franz Kafka", "Writer", "Bohemia / Austria-Hungary", "Europe", 1883, 1924, "Modernist writer portraying bureaucratic alienation and existential absurdity."],
  ["Elizabeth I", "Ruler", "Kingdom of England", "Europe", 1533, 1603, "Monarch presiding over England\u2019s cultural Renaissance and maritime growth."],
  // Asia (64)
  ["Confucius", "Philosopher", "Zhou Dynasty", "Asia", -551, -479, "Educator shaping East Asian ethics, governance, and reciprocal civic duty."],
  ["Laozi", "Philosopher", "Zhou Dynasty", "Asia", -600, -531, "Sage traditionally credited with the Dao De Jing on natural harmony."],
  ["Siddhartha Gautama (Buddha)", "Philosopher", "Ancient India", "Asia", -563, -483, "Philosopher and teacher founding Buddhism\u2019s contemplative ethics of compassion.", "The Buddha"],
  ["Sun Tzu", "Strategist", "Zhou Dynasty", "Asia", -544, -496, "General and thinker authoring The Art of War on asymmetric strategy."],
  ["Qin Shi Huang", "Ruler", "Qin Dynasty", "Asia", -259, -210, "First Emperor unifying China, standardizing weights, script, and the Terracotta Army."],
  ["Emperor Wu of Han", "Ruler", "Han Dynasty", "Asia", -156, -87, "Expansionist Han ruler initiating imperial Silk Road diplomacy."],
  ["Cai Lun", "Scientist", "Han Dynasty", "Asia", 50, 121, "Official refining lightweight bark-and-fiber papermaking."],
  ["Zhang Heng", "Scientist", "Han Dynasty", "Asia", 78, 139, "Polymath inventing the world\u2019s earliest documented directional seismoscope."],
  ["Bi Sheng", "Scientist", "Song Dynasty", "Asia", 990, 1051, "Artisan inventing ceramic movable-type printing four centuries before Gutenberg."],
  ["Shen Kuo", "Scientist", "Song Dynasty", "Asia", 1031, 1095, "Polymath describing true-north compass navigation and geological erosion."],
  ["Zheng He", "Explorer", "Ming Dynasty", "Asia", 1371, 1433, "Admiral leading massive treasure-fleet voyages across the Indian Ocean to East Africa."],
  ["Empress Wu Zetian", "Ruler", "Tang Dynasty", "Asia", 624, 705, "Only reigning female emperor of China reforming civil service examinations."],
  ["Li Bai", "Writer", "Tang Dynasty", "Asia", 701, 762, "Romantic Tang poet celebrated for vivid imagery of nature and wandering."],
  ["Du Fu", "Writer", "Tang Dynasty", "Asia", 712, 770, "\u201CPoet-Historian\u201D capturing empathy and social realism across Tang China."],
  ["Kublai Khan", "Ruler", "Yuan Dynasty", "Asia", 1215, 1294, "Emperor linking East Asian ports with Eurasian caravan networks."],
  ["Genghis Khan", "Strategist", "Mongol Empire", "Asia", 1162, 1227, "Founder of the Mongol Empire connecting Eurasian trade, relay post, and diplomacy."],
  ["Ashoka the Great", "Ruler", "Maurya Empire", "Asia", -304, -232, "Emperor turning from conquest toward nonviolence, hospitals, and stone edicts.", "Ashoka"],
  ["Aryabhata", "Mathematician", "Gupta Empire", "Asia", 476, 550, "Astronomer proposing Earth\u2019s axial rotation and advancing decimal trigonometry."],
  ["Brahmagupta", "Mathematician", "Classical India", "Asia", 598, 668, "First mathematician formalizing arithmetic rules for zero and negative numbers."],
  ["Sushruta", "Scientist", "Ancient India", "Asia", -600, -500, "Ancient surgeon documenting reconstructive procedures and surgical instruments."],
  ["Charaka", "Scientist", "Kushan Empire", "Asia", 100, 200, "Author of the foundational Charaka Samhita treatise on internal medicine."],
  ["Chanakya (Kautilya)", "Philosopher", "Maurya Empire", "Asia", -375, -283, "Strategist authoring the Arthashastra on economics, law, and statecraft."],
  ["Kalidasa", "Writer", "Gupta Empire", "Asia", 350, 420, "Classical Sanskrit dramatist and poet of Shakuntala."],
  ["Srinivasa Ramanujan", "Mathematician", "Modern India", "Asia", 1887, 1920, "Intuitive genius uncovering groundbreaking infinite series and partition identities."],
  ["C. V. Raman", "Scientist", "Modern India", "Asia", 1888, 1970, "Nobel physicist discovering inelastic light scattering (the Raman effect)."],
  ["Akbar the Great", "Ruler", "Mughal Empire", "Asia", 1542, 1605, "Emperor championing interfaith dialogue, arts, and administrative reform.", "Akbar"],
  ["Shah Jahan", "Ruler", "Mughal Empire", "Asia", 1592, 1666, "Patron commissioning the white marble Taj Mahal and Red Fort."],
  ["Ustad Ahmad Lahori", "Architect", "Mughal Empire", "Asia", 1580, 1649, "Chief architect traditionally credited with designing the Taj Mahal complex."],
  ["Rabindranath Tagore", "Writer", "Modern India", "Asia", 1861, 1941, "First non-European Nobel laureate in Literature, composer, and educator."],
  ["Mahatma Gandhi", "Reformer", "Modern India", "Asia", 1869, 1948, "Leader inspiring global civil rights movements through nonviolent satyagraha."],
  ["B. R. Ambedkar", "Reformer", "Modern India", "Asia", 1891, 1956, "Principal architect of India\u2019s constitution championing equal civic rights."],
  ["Ulugh Beg", "Scientist", "Timurid Empire", "Asia", 1394, 1449, "Astronomer-prince measuring the sidereal year with extraordinary precision in Samarkand."],
  ["Timur (Tamerlane)", "Strategist", "Timurid Empire", "Asia", 1336, 1405, "Conqueror transforming Samarkand into a monumental center of tiled architecture."],
  ["Ali-Shir Nava\u2019i", "Writer", "Timurid Empire", "Asia", 1441, 1501, "Poet and statesman elevating Chagatai Turkic literature across Central Asia."],
  ["Mahmud al-Kashgari", "Writer", "Karakhanid Khanate", "Asia", 1005, 1102, "Lexicographer compiling D\u012Bw\u0101n Lugh\u0101t al-Turk, the first Turkic dictionary and world map."],
  ["Yusuf Khass Hajib", "Philosopher", "Karakhanid Khanate", "Asia", 1017, 1077, "Author of Kutadgu Bilig, foundational mirror-for-princes treatise on just governance."],
  ["Sejong the Great", "Ruler", "Joseon Dynasty", "Asia", 1397, 1450, "Korean king sponsoring the scientific Hangul alphabet, sundials, and rain gauges."],
  ["Yi Sun-sin", "Strategist", "Joseon Dynasty", "Asia", 1545, 1598, "Naval admiral famous for turtle-ship design and unbeaten defensive tactics."],
  ["Jang Yeong-sil", "Scientist", "Joseon Dynasty", "Asia", 1390, 1450, "Inventor creating Korea\u2019s earliest automated water clocks and astronomical globes."],
  ["Murasaki Shikibu", "Writer", "Nara & Heian Japan", "Asia", 973, 1014, "Author of The Tale of Genji, considered the world\u2019s earliest full novel."],
  ["Katsushika Hokusai", "Artist", "Tokugawa Shogunate", "Asia", 1760, 1849, "Woodblock master creating The Great Wave off Kanagawa.", "Hokusai"],
  ["Matsuo Bash\u014D", "Writer", "Tokugawa Shogunate", "Asia", 1644, 1694, "Poet perfecting the meditative haiku form across walking journals."],
  ["Oda Nobunaga", "Strategist", "Tokugawa / Sengoku Japan", "Asia", 1534, 1582, "Statesman initiating the political unification of early modern Japan."],
  ["Tokugawa Ieyasu", "Ruler", "Tokugawa Shogunate", "Asia", 1543, 1616, "Shogun establishing over 250 years of urban stability and literacy in Edo."],
  ["Suryavarman II", "Ruler", "Khmer Empire", "Asia", 1095, 1150, "Khmer king commissioning the monumental sandstone complex of Angkor Wat."],
  ["Jayavarman VII", "Ruler", "Khmer Empire", "Asia", 1122, 1218, "Builder of Angkor Thom, Bayon faces, hospitals, and stone roadhouses."],
  ["Tu Youyou", "Scientist", "Modern China", "Asia", 1930, 2026, "Nobel laureate isolating artemisinin malaria therapy inspired by classical texts."],
  ["Kalpana Chawla", "Explorer", "Modern India / US", "Asia", 1962, 2003, "First woman of Indian origin flying into orbit as an aerospace engineer."],
  ["Subrahmanyan Chandrasekhar", "Scientist", "Modern India / US", "Asia", 1910, 1995, "Astrophysicist determining the mass limit of white dwarf stars."],
  ["Homi J. Bhabha", "Scientist", "Modern India", "Asia", 1909, 1966, "Theoretical physicist pioneering nuclear science institutions in India."],
  ["Rani Lakshmibai", "Strategist", "Modern India", "Asia", 1828, 1858, "Queen of Jhansi remembered for fearless civic defense."],
  ["Xuanzang", "Explorer", "Tang Dynasty", "Asia", 602, 664, "Scholar-monk journeying overland to India and translating hundreds of manuscripts."],
  ["Wang Xizhi", "Artist", "Eastern Jin China", "Asia", 303, 361, "Celebrated master of expressive East Asian brush calligraphy."],
  ["Gajah Mada", "Strategist", "Majapahit Empire", "Asia", 1290, 1364, "Prime minister unifying the Indonesian archipelago under Majapahit."],
  ["R. A. Kartini", "Reformer", "Modern Indonesia", "Asia", 1879, 1904, "Educator championing girls\u2019 schooling and women\u2019s empowerment in Java.", "Kartini"],
  ["Jos\xE9 Rizal", "Reformer", "Modern Philippines", "Asia", 1861, 1896, "Polymath ophthalmologist and novelist inspiring peaceful civic reform."],
  ["Chien-Shiung Wu", "Scientist", "Modern China / US", "Asia", 1912, 1997, "Experimental physicist confirming parity violation in weak nuclear interactions."],
  ["Yang Chen-Ning", "Scientist", "Modern China", "Asia", 1922, 2026, "Nobel laureate co-developing Yang\u2013Mills gauge field theory."],
  ["Hideki Yukawa", "Scientist", "Modern Japan", "Asia", 1907, 1981, "Japan\u2019s first Nobel laureate predicting the meson force carrier."],
  ["Satoshi Nakamoto (pseud.)", "Scientist", "Contemporary Global", "Asia", 1975, 2026, "Anonymous architect publishing the decentralized ledger consensus paper.", "Satoshi Nakamoto"],
  ["Sun Yat-sen", "Reformer", "Modern China", "Asia", 1866, 1925, "Physician and statesman advocating constitutional republican modernization."],
  ["Emperor Meiji", "Ruler", "Modern Japan", "Asia", 1852, 1912, "Monarch overseeing Japan\u2019s rapid industrial and scientific modernization."],
  ["King Seondeok", "Ruler", "Silla Kingdom", "Asia", 606, 647, "Queen building Cheomseongdae, East Asia\u2019s oldest surviving astronomical tower.", "Queen Seondeok of Silla"],
  ["Bilge Khagan", "Ruler", "G\xF6kt\xFCrk Khaganate", "Asia", 683, 734, "Leader whose carved Orkhon inscriptions record early Turkic statecraft."],
  // Africa (34)
  ["Mansa Musa", "Ruler", "Mali Empire", "Africa", 1280, 1337, "Malinese emperor funding libraries, architects, and mosques across Timbuktu."],
  ["Sundiata Keita", "Ruler", "Mali Empire", "Africa", 1217, 1255, "Founder of Mali credited with the oral Kouroukan Fouga civic charter."],
  ["Askia Muhammad I", "Ruler", "Songhai Empire", "Africa", 1443, 1538, "Administrator reviving Timbuktu\u2019s university network and standardized weights."],
  ["Ahmad Baba al-Timbukti", "Philosopher", "Songhai Empire", "Africa", 1556, 1627, "Prolific West African jurist and scholar preserving thousands of manuscripts."],
  ["Piankhi (Piye)", "Ruler", "Kingdom of Kush", "Africa", -750, -714, "Nubian pharaoh uniting the entire Nile valley from Kush to the Delta.", "Piye"],
  ["Queen Amanirenas", "Strategist", "Kingdom of Kush", "Africa", -60, -10, "Kandake queen defending Meroitic independence against Roman legions."],
  ["King Ezana", "Ruler", "Kingdom of Aksum", "Africa", 320, 360, "Aksumite ruler issuing trilingual stone inscriptions and expanding Red Sea trade."],
  ["Emperor Lalibela", "Architect", "Ethiopian Empire", "Africa", 1150, 1221, "Patron carving eleven monolithic churches directly down into volcanic bedrock."],
  ["Queen Amina of Zazzau", "Strategist", "Hausa Kingdoms", "Africa", 1533, 1610, "Strategist fortifying Hausa caravan cities with massive earthen ramparts.", "Amina"],
  ["Yaa Asantewaa", "Strategist", "Ashanti Empire", "Africa", 1840, 1921, "Queen Mother leading spirited defense of Ashanti sovereignty."],
  ["Nzinga of Ndongo", "Ruler", "Ndongo / Matamba", "Africa", 1583, 1663, "Skilled diplomat and strategist resisting Portuguese expansion for decades."],
  ["Shaka Zulu", "Strategist", "Zulu Kingdom", "Africa", 1787, 1828, "Leader unifying southern African clans with disciplined tactical formations.", "Shaka"],
  ["Queen Ranavalona III", "Ruler", "Merina Kingdom", "Africa", 1861, 1917, "Final sovereign of Madagascar championing national schooling and diplomacy."],
  ["Idris Alooma", "Ruler", "Kanem\u2013Bornu Empire", "Africa", 1542, 1603, "Statesman reforming administration, diplomacy, and Saharan trade security."],
  ["Oba Ewuare", "Ruler", "Kingdom of Benin", "Africa", 1410, 1473, "King planning Benin City\u2019s massive boulevards, walls, and brass-casting guilds."],
  ["Usman dan Fodio", "Reformer", "Sokoto Caliphate", "Africa", 1754, 1817, "Scholar and poet promoting widespread literacy and legal reform in West Africa."],
  ["Nana Asma\u2019u", "Writer", "Sokoto Caliphate", "Africa", 1793, 1864, "Multilingual poet and pioneer of women\u2019s community education networks."],
  ["Nelson Mandela", "Reformer", "Modern South Africa", "Africa", 1918, 2013, "Statesman leading peaceful transition to democratic equality and reconciliation."],
  ["Wangari Maathai", "Reformer", "Modern Kenya", "Africa", 1940, 2011, "First African woman winning the Nobel Peace Prize through ecological restoration."],
  ["Chinua Achebe", "Writer", "Modern Nigeria", "Africa", 1930, 2013, "Novelist of Things Fall Apart reshaping global postcolonial literature."],
  ["Wole Soyinka", "Writer", "Modern Nigeria", "Africa", 1934, 2026, "First African Nobel laureate in Literature celebrating Yoruba drama and civic courage."],
  ["Desmond Tutu", "Reformer", "Modern South Africa", "Africa", 1931, 2021, "Human rights leader chairing truth and reconciliation initiatives."],
  ["Cheikh Anta Diop", "Philosopher", "Modern Senegal", "Africa", 1923, 1986, "Historian, physicist, and anthropologist researching African civilizational heritage."],
  ["Miriam Makeba", "Artist", "Modern South Africa", "Africa", 1932, 2008, "Grammy-winning vocalist bringing African music and anti-apartheid advocacy worldwide."],
  ["Haile Selassie", "Ruler", "Ethiopian Empire", "Africa", 1892, 1975, "Emperor founding modern schools and co-founding the Organisation of African Unity."],
  ["Osei Tutu I", "Ruler", "Ashanti Empire", "Africa", 1660, 1717, "Co-founder uniting the Ashanti confederation around Kumasi.", "Osei Tutu"],
  ["Taharqa", "Ruler", "Kingdom of Kush", "Africa", -721, -664, "Nubian pharaoh sponsoring major restorations at Karnak and Jebel Barkal."],
  ["Kofi Annan", "Reformer", "Modern Ghana", "Africa", 1938, 2018, "UN Secretary-General awarded the Nobel Peace Prize for global diplomacy."],
  ["Kwame Nkrumah", "Reformer", "Modern Ghana", "Africa", 1909, 1972, "First leader of independent Ghana advocating Pan-African solidarity."],
  ["Queen Makeda", "Ruler", "Kingdom of Aksum", "Africa", -1e3, -940, "Foundational sovereign remembered in Ethiopian Kebra Nagast tradition.", "Queen of Sheba"],
  ["King Mansa Sulayman", "Ruler", "Mali Empire", "Africa", 1300, 1360, "Ruler praised by Ibn Battuta for civic justice and stable trans-Saharan trade.", "Sulayman of Mali"],
  ["Ewuare II (Heritage)", "Ruler", "Kingdom of Benin", "Africa", 1953, 2026, "Custodian preserving royal Benin bronzes and palace oral archives.", "Ewuare II"],
  ["Saint Augustine", "Philosopher", "Roman North Africa", "Africa", 354, 430, "Philosopher born in Tagaste shaping Western theories of memory, time, and ethics.", "Augustine of Hippo"],
  ["Terence", "Writer", "Roman North Africa", "Africa", -195, -159, "Carthage-born playwright famed for humanist Latin comedy.", "Terence"],
  // Americas (52)
  ["Pachacuti", "Ruler", "Inca Empire (Tawantinsuyu)", "Americas", 1418, 1471, "Emperor rebuilding Cusco and initiating monumental Machu Picchu stonework."],
  ["Moctezuma II", "Ruler", "Aztec (Mexica) Empire", "Americas", 1466, 1520, "Ruler overseeing Tenochtitlan at peak urban engineering and trade."],
  ["Nezahualcoyotl", "Philosopher", "Texcoco / Aztec", "Americas", 1402, 1472, "Poet-king engineering dikes, botanical gardens, and legal codes across Mexico Valley."],
  ["Pakal the Great", "Ruler", "Maya Civilization", "Americas", 603, 683, "Ruler of Palenque transforming the city with inscribed temples and astronomical tombs.", "K'inich Janaab' Pakal"],
  ["Sor Juana In\xE9s de la Cruz", "Writer", "Colonial Mexico", "Americas", 1648, 1695, "Baroque scholar and poet championing women\u2019s right to scientific and literary study."],
  ["Toussaint Louverture", "Strategist", "Haiti", "Americas", 1743, 1803, "Leader spearheading the Haitian Revolution achieving emancipation and independence."],
  ["Sim\xF3n Bol\xEDvar", "Strategist", "Gran Colombia", "Americas", 1783, 1830, "Statesman liberating multiple South American republics."],
  ["Jos\xE9 de San Mart\xEDn", "Strategist", "Argentina / Peru", "Americas", 1778, 1850, "General crossing the Andes to advance South American independence."],
  ["George Washington", "Ruler", "United States", "Americas", 1732, 1799, "First US President setting enduring precedent by peacefully relinquishing power."],
  ["Benjamin Franklin", "Scientist", "United States", "Americas", 1706, 1790, "Polymath inventing bifocals, lightning rods, and civic lending libraries."],
  ["Thomas Jefferson", "Reformer", "United States", "Americas", 1743, 1826, "Drafter of the Declaration of Independence and architect of Monticello."],
  ["Abraham Lincoln", "Ruler", "United States", "Americas", 1809, 1865, "President preserving constitutional union and abolishing chattel slavery."],
  ["Harriet Tubman", "Reformer", "United States", "Americas", 1822, 1913, "Abolitionist guiding scores to freedom along the Underground Railroad."],
  ["Frederick Douglass", "Reformer", "United States", "Americas", 1817, 1895, "Orator, writer, and statesman advancing abolition and universal suffrage."],
  ["Sojourner Truth", "Reformer", "United States", "Americas", 1797, 1883, "Advocate championing abolition and women\u2019s civic equality."],
  ["Martin Luther King Jr.", "Reformer", "United States", "Americas", 1929, 1968, "Civil rights leader mobilizing nonviolent resistance for racial justice."],
  ["Rosa Parks", "Reformer", "United States", "Americas", 1913, 2005, "Activist whose quiet refusal catalyzed the Montgomery Bus Boycott."],
  ["George Washington Carver", "Scientist", "United States", "Americas", 1864, 1943, "Agricultural scientist revolutionizing sustainable crop rotation and soil renewal."],
  ["Katherine Johnson", "Mathematician", "United States", "Americas", 1918, 2020, "NASA mathematician verifying orbital trajectories for Apollo Moon missions."],
  ["Grace Hopper", "Scientist", "United States", "Americas", 1906, 1992, "Computer pioneer inventing the first compiler and shaping COBOL programming."],
  ["Margaret Hamilton", "Scientist", "United States", "Americas", 1936, 2026, "Software engineer leading Apollo onboard flight control software design."],
  ["Richard Feynman", "Scientist", "United States", "Americas", 1918, 1988, "Nobel physicist clarifying quantum electrodynamics and scientific curiosity."],
  ["Carl Sagan", "Scientist", "United States", "Americas", 1934, 1996, "Astrophysicist communicating planetary science and the Pale Blue Dot perspective."],
  ["Edwin Hubble", "Scientist", "United States", "Americas", 1889, 1953, "Astronomer demonstrating galaxies beyond the Milky Way and cosmic expansion."],
  ["Vera Rubin", "Scientist", "United States", "Americas", 1928, 2016, "Astronomer uncovering galaxy rotation curves providing dark matter evidence."],
  ["Linus Pauling", "Scientist", "United States", "Americas", 1901, 1994, "Quantum chemist winning unshared Nobel Prizes in Chemistry and Peace."],
  ["Barbara McClintock", "Scientist", "United States", "Americas", 1902, 1992, "Geneticist discovering mobile genetic elements (transposons)."],
  ["Rachel Carson", "Scientist", "United States", "Americas", 1907, 1964, "Marine biologist launching modern environmental stewardship with Silent Spring."],
  ["Wright Brothers", "Scientist", "United States", "Americas", 1867, 1948, "Engineers achieving the first controlled powered heavier-than-air flights in 1903.", "Wright brothers"],
  ["Thomas Edison", "Scientist", "United States", "Americas", 1847, 1931, "Prolific inventor advancing electric lighting, phonographs, and motion pictures."],
  ["Alexander Graham Bell", "Scientist", "Canada / US", "Americas", 1847, 1922, "Inventor patenting the practical electric telephone and acoustic aids."],
  ["Amelia Earhart", "Explorer", "United States", "Americas", 1897, 1937, "Pioneering aviator setting solo transatlantic flight records."],
  ["Neil Armstrong", "Explorer", "United States", "Americas", 1930, 2012, "Astronaut becoming the first human to walk on the Moon in 1969."],
  ["Sally Ride", "Explorer", "United States", "Americas", 1951, 2012, "Physicist and first American woman to launch into Earth orbit."],
  ["Frank Lloyd Wright", "Architect", "United States", "Americas", 1867, 1959, "Architect integrating organic geometry with natural landscapes."],
  ["Oscar Niemeyer", "Architect", "Empire & Republic of Brazil", "Americas", 1907, 2012, "Modernist architect sculpting the iconic concrete curves of Bras\xEDlia."],
  ["Gabriel Garc\xEDa M\xE1rquez", "Writer", "Colombia", "Americas", 1927, 2014, "Nobel laureate crafting One Hundred Years of Solitude."],
  ["Jorge Luis Borges", "Writer", "Argentina", "Americas", 1899, 1986, "Master of labyrinthine short fiction exploring infinity and libraries."],
  ["Pablo Neruda", "Writer", "Chile", "Americas", 1904, 1973, "Nobel poet celebrating Latin American nature, love, and history."],
  ["Gabriela Mistral", "Writer", "Chile", "Americas", 1889, 1957, "First Latin American Nobel laureate in Literature and educator."],
  ["Diego Rivera", "Artist", "Mexican Republic", "Americas", 1886, 1957, "Muralist portraying Mexico\u2019s indigenous and industrial heritage."],
  ["Mark Twain", "Writer", "United States", "Americas", 1835, 1910, "Humorist and novelist illuminating 19th-century American life."],
  ["Emily Dickinson", "Writer", "United States", "Americas", 1830, 1886, "Lyric poet innovating slant rhyme and concise metaphysical imagery."],
  ["Toni Morrison", "Writer", "United States", "Americas", 1931, 2019, "Nobel laureate probing memory, community, and heritage in America."],
  ["Maya Angelou", "Writer", "United States", "Americas", 1928, 2014, "Poet, memoirist, and civil rights voice inspiring global readers."],
  ["Edgar Allan Poe", "Writer", "United States", "Americas", 1809, 1849, "Author pioneering gothic literature and modern detective fiction."],
  ["Santos Dumont", "Explorer", "Empire & Republic of Brazil", "Americas", 1873, 1932, "Brazilian aviation pioneer flying powered dirigibles and early monoplanes in Paris.", "Alberto Santos-Dumont"],
  ["Mario Molina", "Scientist", "Mexican Republic", "Americas", 1943, 2020, "Nobel chemist alerting humanity to ozone layer depletion."],
  ["Carlos Finlay", "Scientist", "Cuba", "Americas", 1833, 1915, "Epidemiologist identifying mosquitoes as vectors of yellow fever."],
  ["Hiawatha", "Reformer", "Haudenosaunee Confederacy", "Americas", 1400, 1470, "Co-founder uniting five nations into a lasting democratic confederacy."],
  ["Sequoyah", "Reformer", "Cherokee Nation", "Americas", 1770, 1843, "Silversmith independently inventing the Cherokee syllabary writing system."],
  ["Chief Seattle", "Philosopher", "Duwamish / Suquamish", "Americas", 1786, 1866, "Pacific Northwest leader remembered for eloquent ecological stewardship."],
  // Oceania (12)
  ["Tupaia", "Explorer", "Polynesian Voyagers", "Oceania", 1725, 1770, "Raiatean master navigator mapping dozens of Pacific islands from celestial memory."],
  ["Ernest Rutherford", "Scientist", "New Zealand", "Oceania", 1871, 1937, "Father of nuclear physics discovering the atomic nucleus and proton."],
  ["Kate Sheppard", "Reformer", "New Zealand", "Oceania", 1848, 1934, "Leader helping New Zealand become the first nation with women\u2019s suffrage."],
  ["Edmund Hillary", "Explorer", "New Zealand", "Oceania", 1919, 2008, "Mountaineer completing the first confirmed ascent of Everest alongside Tenzing Norgay."],
  ["David Unaipon", "Scientist", "Aboriginal Australian Cultures", "Oceania", 1872, 1967, "Ngarrindjeri inventor, author, and advocate improving mechanical shears."],
  ["Albert Namatjira", "Artist", "Aboriginal Australian Cultures", "Oceania", 1902, 1959, "Watercolor master transforming depictions of Central Australia\u2019s MacDonnell Ranges."],
  ["Queen Lili\u02BBuokalani", "Ruler", "Hawaiian Kingdom", "Oceania", 1838, 1917, "Final sovereign of Hawaii and composer of Aloha \u02BBOe.", "Lili\u02BBuokalani"],
  ["King Kamehameha I", "Ruler", "Hawaiian Kingdom", "Oceania", 1758, 1819, "Unifier of the Hawaiian Islands authoring the humane Law of the Splintered Paddle.", "Kamehameha I"],
  ["Elizabeth Blackburn", "Scientist", "Australia / US", "Oceania", 1948, 2026, "Nobel biologist discovering telomerase enzymes safeguarding chromosome ends."],
  ["Howard Florey", "Scientist", "Australia", "Oceania", 1898, 1968, "Nobel pharmacologist leading the mass clinical development of penicillin."],
  ["Patrick White", "Writer", "Australia", "Oceania", 1912, 1990, "Australian Nobel laureate crafting sweeping modernist epics."],
  ["Katherine Mansfield", "Writer", "New Zealand", "Oceania", 1888, 1923, "Pioneering modernist short-story writer celebrated for delicate clarity."]
];
function slugify2(input) {
  return input.toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
var CHRONOS_FIGURES = RAW_FIGURES.map(
  ([name, role, civilization, region, birthYear, deathYear, summary, wikiTitle], idx) => ({
    id: `fig-${idx + 1}-${slugify2(name)}`,
    name,
    role,
    civilization,
    region,
    birthYear,
    deathYear,
    summary,
    wikiTitle: wikiTitle ?? name
  })
);

// server/services/globalDirectory.ts
import { Country, State, City } from "country-state-city";

// server/data/worldDistricts.ts
var WORLD_DISTRICTS = [
  // Türkiye — 81 Provinces
  { name: "Adana", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37, lng: 35.3213, kind: "province" },
  { name: "Ad\u0131yaman", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.7648, lng: 38.2786, kind: "province" },
  { name: "Afyonkarahisar", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.7507, lng: 30.5567, kind: "province" },
  { name: "A\u011Fr\u0131", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.7191, lng: 43.0503, kind: "province" },
  { name: "Aksaray", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.3687, lng: 34.037, kind: "province" },
  { name: "Amasya", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.6499, lng: 35.8353, kind: "province" },
  { name: "Ankara", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.9334, lng: 32.8597, kind: "province" },
  { name: "Antalya", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.8969, lng: 30.7133, kind: "province" },
  { name: "Ardahan", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.1105, lng: 42.7022, kind: "province" },
  { name: "Artvin", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.1828, lng: 41.8183, kind: "province" },
  { name: "Ayd\u0131n", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.856, lng: 27.8416, kind: "province" },
  { name: "Bal\u0131kesir", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.6484, lng: 27.8826, kind: "province" },
  { name: "Bart\u0131n", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.6344, lng: 32.3375, kind: "province" },
  { name: "Batman", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.8812, lng: 41.1351, kind: "province" },
  { name: "Bayburt", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.2552, lng: 40.2249, kind: "province" },
  { name: "Bilecik", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.1451, lng: 29.9799, kind: "province" },
  { name: "Bing\xF6l", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.8855, lng: 40.4966, kind: "province" },
  { name: "Bitlis", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.4006, lng: 42.1095, kind: "province" },
  { name: "Bolu", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.7392, lng: 31.6089, kind: "province" },
  { name: "Burdur", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.7203, lng: 30.2908, kind: "province" },
  { name: "Bursa", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.1885, lng: 29.061, kind: "province" },
  { name: "\xC7anakkale", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.1553, lng: 26.4142, kind: "province" },
  { name: "\xC7ank\u0131r\u0131", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.6013, lng: 33.6134, kind: "province" },
  { name: "\xC7orum", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.5506, lng: 34.9556, kind: "province" },
  { name: "Denizli", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.7765, lng: 29.0864, kind: "province" },
  { name: "Diyarbak\u0131r", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.9144, lng: 40.2306, kind: "province" },
  { name: "D\xFCzce", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.8438, lng: 31.1565, kind: "province" },
  { name: "Edirne", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.6771, lng: 26.5557, kind: "province" },
  { name: "Elaz\u0131\u011F", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.681, lng: 39.2264, kind: "province" },
  { name: "Erzincan", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.75, lng: 39.5, kind: "province" },
  { name: "Erzurum", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.9, lng: 41.27, kind: "province" },
  { name: "Eski\u015Fehir", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.7767, lng: 30.5206, kind: "province" },
  { name: "Gaziantep", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.0662, lng: 37.3833, kind: "province" },
  { name: "Giresun", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.9128, lng: 38.3895, kind: "province" },
  { name: "G\xFCm\xFC\u015Fhane", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.4603, lng: 39.4814, kind: "province" },
  { name: "Hakk\xE2ri", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.5744, lng: 43.7408, kind: "province" },
  { name: "Hatay", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.2021, lng: 36.1604, kind: "province" },
  { name: "I\u011Fd\u0131r", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.9237, lng: 44.045, kind: "province" },
  { name: "Isparta", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.7648, lng: 30.5566, kind: "province" },
  { name: "\u0130stanbul", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0082, lng: 28.9784, kind: "province" },
  { name: "\u0130zmir", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.4237, lng: 27.1428, kind: "province" },
  { name: "Kahramanmara\u015F", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.5858, lng: 36.9371, kind: "province" },
  { name: "Karab\xFCk", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.2061, lng: 32.6204, kind: "province" },
  { name: "Karaman", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.1759, lng: 33.2287, kind: "province" },
  { name: "Kars", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.6013, lng: 43.0975, kind: "province" },
  { name: "Kastamonu", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.3887, lng: 33.7827, kind: "province" },
  { name: "Kayseri", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.7312, lng: 35.4787, kind: "province" },
  { name: "K\u0131r\u0131kkale", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.8468, lng: 33.5153, kind: "province" },
  { name: "K\u0131rklareli", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.7333, lng: 27.2167, kind: "province" },
  { name: "K\u0131r\u015Fehir", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.1425, lng: 34.1709, kind: "province" },
  { name: "Kilis", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.7184, lng: 37.1212, kind: "province" },
  { name: "Kocaeli", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.8533, lng: 29.8815, kind: "province" },
  { name: "Konya", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.8667, lng: 32.4833, kind: "province" },
  { name: "K\xFCtahya", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.4167, lng: 29.9833, kind: "province" },
  { name: "Malatya", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.3552, lng: 38.3095, kind: "province" },
  { name: "Manisa", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.6191, lng: 27.4289, kind: "province" },
  { name: "Mardin", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.3212, lng: 40.7245, kind: "province" },
  { name: "Mersin", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.8121, lng: 34.6415, kind: "province" },
  { name: "Mu\u011Fla", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.2153, lng: 28.3636, kind: "province" },
  { name: "Mu\u015F", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.9462, lng: 41.7539, kind: "province" },
  { name: "Nev\u015Fehir", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.6244, lng: 34.7239, kind: "province" },
  { name: "Ni\u011Fde", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.9667, lng: 34.6833, kind: "province" },
  { name: "Ordu", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.9839, lng: 37.8764, kind: "province" },
  { name: "Osmaniye", parent: "Akdeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.0742, lng: 36.2478, kind: "province" },
  { name: "Rize", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0201, lng: 40.5234, kind: "province" },
  { name: "Sakarya", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.7569, lng: 30.3783, kind: "province" },
  { name: "Samsun", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.2867, lng: 36.33, kind: "province" },
  { name: "Siirt", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.9333, lng: 41.95, kind: "province" },
  { name: "Sinop", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 42.0231, lng: 35.1531, kind: "province" },
  { name: "Sivas", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.7477, lng: 37.0179, kind: "province" },
  { name: "\u015Eanl\u0131urfa", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.1591, lng: 38.7969, kind: "province" },
  { name: "\u015E\u0131rnak", parent: "G\xFCneydo\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.5164, lng: 42.4611, kind: "province" },
  { name: "Tekirda\u011F", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.9833, lng: 27.5167, kind: "province" },
  { name: "Tokat", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.3167, lng: 36.55, kind: "province" },
  { name: "Trabzon", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0015, lng: 39.7178, kind: "province" },
  { name: "Tunceli", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.1079, lng: 39.5401, kind: "province" },
  { name: "U\u015Fak", parent: "Ege", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.6823, lng: 29.4082, kind: "province" },
  { name: "Van", parent: "Do\u011Fu Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.4891, lng: 43.4089, kind: "province" },
  { name: "Yalova", parent: "Marmara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.65, lng: 29.2667, kind: "province" },
  { name: "Yozgat", parent: "\u0130\xE7 Anadolu", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.8181, lng: 34.8147, kind: "province" },
  { name: "Zonguldak", parent: "Karadeniz", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.4564, lng: 31.7987, kind: "province" },
  // Iconic Turkish Districts (İlçeler)
  { name: "Fatih", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0186, lng: 28.9398, kind: "district" },
  { name: "Kad\u0131k\xF6y", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.9906, lng: 29.0294, kind: "district" },
  { name: "Be\u015Fikta\u015F", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0422, lng: 29.0083, kind: "district" },
  { name: "Beyo\u011Flu", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0369, lng: 28.9775, kind: "district" },
  { name: "\xDCsk\xFCdar", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0258, lng: 29.0153, kind: "district" },
  { name: "Sar\u0131yer", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.1686, lng: 29.057, kind: "district" },
  { name: "Bak\u0131rk\xF6y", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.9819, lng: 28.8772, kind: "district" },
  { name: "Ey\xFCpsultan", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0478, lng: 28.9336, kind: "district" },
  { name: "\u015Ei\u015Fli", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0602, lng: 28.9877, kind: "district" },
  { name: "Silivri", parent: "\u0130stanbul", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.0736, lng: 28.2464, kind: "district" },
  { name: "\xC7ankaya", parent: "Ankara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.9032, lng: 32.8597, kind: "district" },
  { name: "Alt\u0131nda\u011F", parent: "Ankara", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.9415, lng: 32.8645, kind: "district" },
  { name: "Konak", parent: "\u0130zmir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.4192, lng: 27.1287, kind: "district" },
  { name: "Kar\u015F\u0131yaka", parent: "\u0130zmir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.4596, lng: 27.1103, kind: "district" },
  { name: "Sel\xE7uk (Efes)", parent: "\u0130zmir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.9498, lng: 27.3688, kind: "district" },
  { name: "Bergama", parent: "\u0130zmir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.1214, lng: 27.1806, kind: "district" },
  { name: "\xC7e\u015Fme", parent: "\u0130zmir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.3228, lng: 26.3064, kind: "district" },
  { name: "Bodrum", parent: "Mu\u011Fla", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.0344, lng: 27.4305, kind: "district" },
  { name: "Marmaris", parent: "Mu\u011Fla", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.855, lng: 28.2742, kind: "district" },
  { name: "Fethiye", parent: "Mu\u011Fla", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.6217, lng: 29.1164, kind: "district" },
  { name: "Ka\u015F", parent: "Antalya", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.2016, lng: 29.6377, kind: "district" },
  { name: "Alanya", parent: "Antalya", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.5444, lng: 31.9956, kind: "district" },
  { name: "Manavgat (Side)", parent: "Antalya", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 36.7667, lng: 31.3889, kind: "district" },
  { name: "G\xF6reme", parent: "Nev\u015Fehir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.6431, lng: 34.8289, kind: "district" },
  { name: "\xDCrg\xFCp", parent: "Nev\u015Fehir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 38.6311, lng: 34.9136, kind: "district" },
  { name: "Safranbolu", parent: "Karab\xFCk", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 41.2508, lng: 32.6942, kind: "district" },
  { name: "Pamukkale", parent: "Denizli", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.9204, lng: 29.1187, kind: "district" },
  { name: "Ma\xE7ka (S\xFCmela)", parent: "Trabzon", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.6908, lng: 39.6581, kind: "district" },
  { name: "\xC7aykara (Uzung\xF6l)", parent: "Trabzon", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.6194, lng: 40.2942, kind: "district" },
  { name: "Do\u011Fubayaz\u0131t", parent: "A\u011Fr\u0131", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.5472, lng: 44.0844, kind: "district" },
  { name: "Gelibolu", parent: "\xC7anakkale", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.4103, lng: 26.6708, kind: "district" },
  { name: "Bozcaada", parent: "\xC7anakkale", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.8358, lng: 26.0692, kind: "district" },
  { name: "Ayval\u0131k", parent: "Bal\u0131kesir", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 39.3192, lng: 26.6936, kind: "district" },
  { name: "Ku\u015Fadas\u0131", parent: "Ayd\u0131n", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.8579, lng: 27.261, kind: "district" },
  { name: "Artuklu", parent: "Mardin", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.3129, lng: 40.734, kind: "district" },
  { name: "Halfeti", parent: "\u015Eanl\u0131urfa", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 37.245, lng: 37.8689, kind: "district" },
  { name: "\u0130znik", parent: "Bursa", country: "T\xFCrkiye", region: "T\xFCrkiye", lat: 40.4292, lng: 29.7192, kind: "district" },
  // Europe
  { name: "Montmartre", parent: "Paris", country: "France", region: "Europe", lat: 48.8867, lng: 2.3431, kind: "neighborhood" },
  { name: "Le Marais", parent: "Paris", country: "France", region: "Europe", lat: 48.8566, lng: 2.3622, kind: "neighborhood" },
  { name: "Westminster", parent: "London", country: "United Kingdom", region: "Europe", lat: 51.4975, lng: -0.1357, kind: "district" },
  { name: "Camden", parent: "London", country: "United Kingdom", region: "Europe", lat: 51.539, lng: -0.1426, kind: "district" },
  { name: "Trastevere", parent: "Rome", country: "Italy", region: "Europe", lat: 41.8894, lng: 12.4696, kind: "neighborhood" },
  { name: "San Marco", parent: "Venice", country: "Italy", region: "Europe", lat: 45.4342, lng: 12.3385, kind: "district" },
  { name: "Oltrarno", parent: "Florence", country: "Italy", region: "Europe", lat: 43.7647, lng: 11.2485, kind: "neighborhood" },
  { name: "Gothic Quarter", parent: "Barcelona", country: "Spain", region: "Europe", lat: 41.3833, lng: 2.1764, kind: "neighborhood" },
  { name: "Albaic\xEDn", parent: "Granada", country: "Spain", region: "Europe", lat: 37.1819, lng: -3.5931, kind: "neighborhood" },
  { name: "Alfama", parent: "Lisbon", country: "Portugal", region: "Europe", lat: 38.7117, lng: -9.1303, kind: "neighborhood" },
  { name: "Plaka", parent: "Athens", country: "Greece", region: "Europe", lat: 37.9722, lng: 23.7295, kind: "neighborhood" },
  { name: "Oia", parent: "Santorini", country: "Greece", region: "Europe", lat: 36.4618, lng: 25.3753, kind: "district" },
  { name: "Mitte", parent: "Berlin", country: "Germany", region: "Europe", lat: 52.52, lng: 13.405, kind: "district" },
  { name: "Altstadt", parent: "Munich", country: "Germany", region: "Europe", lat: 48.1372, lng: 11.5755, kind: "district" },
  { name: "Jordaan", parent: "Amsterdam", country: "Netherlands", region: "Europe", lat: 52.374, lng: 4.88, kind: "neighborhood" },
  { name: "Mal\xE1 Strana", parent: "Prague", country: "Czechia", region: "Europe", lat: 50.0878, lng: 14.4044, kind: "district" },
  { name: "Innere Stadt", parent: "Vienna", country: "Austria", region: "Europe", lat: 48.2082, lng: 16.3738, kind: "district" },
  { name: "Old Town", parent: "Dubrovnik", country: "Croatia", region: "Europe", lat: 42.6412, lng: 18.108, kind: "district" },
  { name: "Old Town", parent: "Edinburgh", country: "United Kingdom", region: "Europe", lat: 55.9486, lng: -3.1999, kind: "district" },
  { name: "Reykjavik", parent: "Capital Region", country: "Iceland", region: "Europe", lat: 64.1466, lng: -21.9426, kind: "city" },
  { name: "Zermatt", parent: "Valais", country: "Switzerland", region: "Europe", lat: 46.0207, lng: 7.7491, kind: "district" },
  // MENA
  { name: "Giza", parent: "Greater Cairo", country: "Egypt", region: "MENA", lat: 30.0131, lng: 31.2089, kind: "district" },
  { name: "Luxor", parent: "Upper Egypt", country: "Egypt", region: "MENA", lat: 25.6872, lng: 32.6396, kind: "city" },
  { name: "Old City", parent: "Jerusalem", country: "Jerusalem", region: "MENA", lat: 31.7767, lng: 35.2345, kind: "district" },
  { name: "Wadi Musa (Petra)", parent: "Ma\u2019an", country: "Jordan", region: "MENA", lat: 30.3285, lng: 35.4444, kind: "district" },
  { name: "Downtown Dubai", parent: "Dubai", country: "UAE", region: "MENA", lat: 25.1972, lng: 55.2744, kind: "district" },
  { name: "Medina", parent: "Marrakech", country: "Morocco", region: "MENA", lat: 31.6295, lng: -7.9811, kind: "district" },
  { name: "Fes el-Bali", parent: "Fez", country: "Morocco", region: "MENA", lat: 34.0616, lng: -4.9776, kind: "district" },
  // Asia
  { name: "Shibuya", parent: "Tokyo", country: "Japan", region: "Asia", lat: 35.6595, lng: 139.7004, kind: "district" },
  { name: "Asakusa", parent: "Tokyo", country: "Japan", region: "Asia", lat: 35.7148, lng: 139.7967, kind: "district" },
  { name: "Higashiyama", parent: "Kyoto", country: "Japan", region: "Asia", lat: 35.0037, lng: 135.7786, kind: "district" },
  { name: "Jongno-gu", parent: "Seoul", country: "South Korea", region: "Asia", lat: 37.5735, lng: 126.979, kind: "district" },
  { name: "Dongcheng", parent: "Beijing", country: "China", region: "Asia", lat: 39.9288, lng: 116.416, kind: "district" },
  { name: "Tsim Sha Tsui", parent: "Hong Kong", country: "China", region: "Asia", lat: 22.2988, lng: 114.1722, kind: "district" },
  { name: "Marina Bay", parent: "Singapore", country: "Singapore", region: "Asia", lat: 1.2834, lng: 103.8607, kind: "district" },
  { name: "Siem Reap", parent: "Angkor", country: "Cambodia", region: "Asia", lat: 13.3633, lng: 103.8564, kind: "city" },
  { name: "Agra", parent: "Uttar Pradesh", country: "India", region: "Asia", lat: 27.1767, lng: 78.0081, kind: "city" },
  { name: "Jaipur", parent: "Rajasthan", country: "India", region: "Asia", lat: 26.9124, lng: 75.7873, kind: "city" },
  { name: "Ubud", parent: "Bali", country: "Indonesia", region: "Asia", lat: -8.5069, lng: 115.2625, kind: "district" },
  { name: "Phra Nakhon", parent: "Bangkok", country: "Thailand", region: "Asia", lat: 13.7563, lng: 100.493, kind: "district" },
  // Americas
  { name: "Manhattan", parent: "New York", country: "USA", region: "Americas", lat: 40.7831, lng: -73.9712, kind: "district" },
  { name: "Brooklyn", parent: "New York", country: "USA", region: "Americas", lat: 40.6782, lng: -73.9442, kind: "district" },
  { name: "North Beach", parent: "San Francisco", country: "USA", region: "Americas", lat: 37.8005, lng: -122.4091, kind: "neighborhood" },
  { name: "The Loop", parent: "Chicago", country: "USA", region: "Americas", lat: 41.8786, lng: -87.6251, kind: "district" },
  { name: "Centro Hist\xF3rico", parent: "Mexico City", country: "Mexico", region: "Americas", lat: 19.4326, lng: -99.1332, kind: "district" },
  { name: "Cusco", parent: "Sacred Valley", country: "Peru", region: "Americas", lat: -13.5319, lng: -71.9675, kind: "city" },
  { name: "Copacabana", parent: "Rio de Janeiro", country: "Brazil", region: "Americas", lat: -22.9711, lng: -43.1822, kind: "neighborhood" },
  { name: "San Telmo", parent: "Buenos Aires", country: "Argentina", region: "Americas", lat: -34.6212, lng: -58.3731, kind: "neighborhood" },
  // Africa & Oceania
  { name: "V&A Waterfront", parent: "Cape Town", country: "South Africa", region: "Africa", lat: -33.9036, lng: 18.4205, kind: "district" },
  { name: "Stone Town", parent: "Zanzibar", country: "Tanzania", region: "Africa", lat: -6.1659, lng: 39.1912, kind: "district" },
  { name: "The Rocks", parent: "Sydney", country: "Australia", region: "Oceania", lat: -33.8599, lng: 151.209, kind: "neighborhood" },
  { name: "Queenstown", parent: "Otago", country: "New Zealand", region: "Oceania", lat: -45.0312, lng: 168.6626, kind: "city" },
  // Expanded Europe
  { name: "Kensington", parent: "London", country: "United Kingdom", region: "Europe", lat: 51.4991, lng: -0.1938, kind: "district" },
  { name: "Greenwich", parent: "London", country: "United Kingdom", region: "Europe", lat: 51.4826, lng: 77e-4, kind: "district" },
  { name: "Shoreditch", parent: "London", country: "United Kingdom", region: "Europe", lat: 51.5229, lng: -0.0777, kind: "neighborhood" },
  { name: "Temple Bar", parent: "Dublin", country: "Ireland", region: "Europe", lat: 53.3456, lng: -6.264, kind: "neighborhood" },
  { name: "Quartier Latin", parent: "Paris", country: "France", region: "Europe", lat: 48.8462, lng: 2.3459, kind: "neighborhood" },
  { name: "Vieux Lyon", parent: "Lyon", country: "France", region: "Europe", lat: 45.7623, lng: 4.8271, kind: "district" },
  { name: "Vieux-Port", parent: "Marseille", country: "France", region: "Europe", lat: 43.2951, lng: 5.374, kind: "district" },
  { name: "Vieux Nice", parent: "Nice", country: "France", region: "Europe", lat: 43.6961, lng: 7.2756, kind: "district" },
  { name: "Centro Storico", parent: "Naples", country: "Italy", region: "Europe", lat: 40.8518, lng: 14.2681, kind: "district" },
  { name: "Brera", parent: "Milan", country: "Italy", region: "Europe", lat: 45.4722, lng: 9.1879, kind: "neighborhood" },
  { name: "Pompeii", parent: "Campania", country: "Italy", region: "Europe", lat: 40.7462, lng: 14.4989, kind: "city" },
  { name: "Siena", parent: "Tuscany", country: "Italy", region: "Europe", lat: 43.3188, lng: 11.3308, kind: "city" },
  { name: "Sol", parent: "Madrid", country: "Spain", region: "Europe", lat: 40.4169, lng: -3.7035, kind: "district" },
  { name: "Triana", parent: "Seville", country: "Spain", region: "Europe", lat: 37.3826, lng: -6.0044, kind: "neighborhood" },
  { name: "Ciutat Vella", parent: "Valencia", country: "Spain", region: "Europe", lat: 39.4745, lng: -0.3768, kind: "district" },
  { name: "Ribeira", parent: "Porto", country: "Portugal", region: "Europe", lat: 41.1408, lng: -8.613, kind: "neighborhood" },
  { name: "Sintra", parent: "Lisbon Coast", country: "Portugal", region: "Europe", lat: 38.7979, lng: -9.3906, kind: "city" },
  { name: "Grand-Place", parent: "Brussels", country: "Belgium", region: "Europe", lat: 50.8467, lng: 4.3525, kind: "district" },
  { name: "Binnenstad", parent: "Bruges", country: "Belgium", region: "Europe", lat: 51.2093, lng: 3.2247, kind: "district" },
  { name: "Altstadt", parent: "Zurich", country: "Switzerland", region: "Europe", lat: 47.3724, lng: 8.5422, kind: "district" },
  { name: "Altstadt", parent: "Salzburg", country: "Austria", region: "Europe", lat: 47.7982, lng: 13.0468, kind: "district" },
  { name: "Speicherstadt", parent: "Hamburg", country: "Germany", region: "Europe", lat: 53.5436, lng: 9.9918, kind: "district" },
  { name: "Kreuzberg", parent: "Berlin", country: "Germany", region: "Europe", lat: 52.4986, lng: 13.4033, kind: "district" },
  { name: "Altstadt", parent: "Dresden", country: "Germany", region: "Europe", lat: 51.0504, lng: 13.7373, kind: "district" },
  { name: "Stare Miasto", parent: "Krak\xF3w", country: "Poland", region: "Europe", lat: 50.0614, lng: 19.9366, kind: "district" },
  { name: "\u015Ar\xF3dmie\u015Bcie", parent: "Warsaw", country: "Poland", region: "Europe", lat: 52.2319, lng: 21.0067, kind: "district" },
  { name: "Budav\xE1r", parent: "Budapest", country: "Hungary", region: "Europe", lat: 47.5015, lng: 19.0342, kind: "district" },
  { name: "Gamla Stan", parent: "Stockholm", country: "Sweden", region: "Europe", lat: 59.3251, lng: 18.0711, kind: "neighborhood" },
  { name: "Nyhavn", parent: "Copenhagen", country: "Denmark", region: "Europe", lat: 55.68, lng: 12.5898, kind: "neighborhood" },
  { name: "Sentrum", parent: "Oslo", country: "Norway", region: "Europe", lat: 59.9139, lng: 10.7522, kind: "district" },
  { name: "Kluuvi", parent: "Helsinki", country: "Finland", region: "Europe", lat: 60.1719, lng: 24.9414, kind: "district" },
  { name: "Ano Poli", parent: "Thessaloniki", country: "Greece", region: "Europe", lat: 40.6435, lng: 22.9522, kind: "district" },
  { name: "Rhodes Old Town", parent: "Dodecanese", country: "Greece", region: "Europe", lat: 36.4445, lng: 28.2278, kind: "district" },
  { name: "Valletta", parent: "Malta", country: "Malta", region: "Europe", lat: 35.8989, lng: 14.5146, kind: "city" },
  { name: "Old City", parent: "Split", country: "Croatia", region: "Europe", lat: 43.5081, lng: 16.4402, kind: "district" },
  { name: "Stari Grad", parent: "Belgrade", country: "Serbia", region: "Europe", lat: 44.8178, lng: 20.4569, kind: "district" },
  { name: "Ba\u0161\u010Dar\u0161ija", parent: "Sarajevo", country: "Bosnia & Herzegovina", region: "Europe", lat: 43.8598, lng: 18.4313, kind: "district" },
  { name: "Centrul Vechi", parent: "Bucharest", country: "Romania", region: "Europe", lat: 44.4319, lng: 26.1023, kind: "district" },
  { name: "Podil", parent: "Kyiv", country: "Ukraine", region: "Europe", lat: 50.4654, lng: 30.5174, kind: "district" },
  { name: "Tverskoy", parent: "Moscow", country: "Russia", region: "Europe", lat: 55.7642, lng: 37.6051, kind: "district" },
  { name: "Old Tbilisi", parent: "Tbilisi", country: "Georgia", region: "Europe", lat: 41.6902, lng: 44.8062, kind: "district" },
  { name: "Icherisheher", parent: "Baku", country: "Azerbaijan", region: "Europe", lat: 40.3661, lng: 49.8352, kind: "district" },
  // Expanded MENA
  { name: "Islamic Cairo", parent: "Cairo", country: "Egypt", region: "MENA", lat: 30.0478, lng: 31.2625, kind: "district" },
  { name: "Alexandria", parent: "Mediterranean Coast", country: "Egypt", region: "MENA", lat: 31.2001, lng: 29.9187, kind: "city" },
  { name: "Aswan", parent: "Upper Egypt", country: "Egypt", region: "MENA", lat: 24.0889, lng: 32.8998, kind: "city" },
  { name: "Chefchaouen", parent: "Rif Mountains", country: "Morocco", region: "MENA", lat: 35.1688, lng: -5.2636, kind: "city" },
  { name: "Medina", parent: "Tunis", country: "Tunisia", region: "MENA", lat: 36.7986, lng: 10.1711, kind: "district" },
  { name: "Al-Balad", parent: "Jeddah", country: "Saudi Arabia", region: "MENA", lat: 21.4858, lng: 39.1856, kind: "district" },
  { name: "Diriyah", parent: "Riyadh", country: "Saudi Arabia", region: "MENA", lat: 24.734, lng: 46.5754, kind: "district" },
  { name: "Souq Waqif", parent: "Doha", country: "Qatar", region: "MENA", lat: 25.2886, lng: 51.533, kind: "district" },
  { name: "Mutrah", parent: "Muscat", country: "Oman", region: "MENA", lat: 23.6203, lng: 58.5673, kind: "district" },
  { name: "Deira", parent: "Dubai", country: "UAE", region: "MENA", lat: 25.2712, lng: 55.3075, kind: "district" },
  { name: "Saadiyat Island", parent: "Abu Dhabi", country: "UAE", region: "MENA", lat: 24.5391, lng: 54.4148, kind: "district" },
  { name: "Byblos", parent: "Mount Lebanon", country: "Lebanon", region: "MENA", lat: 34.123, lng: 35.6519, kind: "city" },
  { name: "Jerash", parent: "Northern Jordan", country: "Jordan", region: "MENA", lat: 32.2747, lng: 35.8961, kind: "city" },
  { name: "Naqsh-e Jahan", parent: "Isfahan", country: "Iran", region: "MENA", lat: 32.6572, lng: 51.6775, kind: "district" },
  { name: "Shiraz", parent: "Fars", country: "Iran", region: "MENA", lat: 29.5918, lng: 52.5837, kind: "city" },
  { name: "Erbil Citadel", parent: "Erbil", country: "Iraq", region: "MENA", lat: 36.1912, lng: 44.0092, kind: "district" },
  // Expanded Asia
  { name: "Shinjuku", parent: "Tokyo", country: "Japan", region: "Asia", lat: 35.6938, lng: 139.7034, kind: "district" },
  { name: "Gion", parent: "Kyoto", country: "Japan", region: "Asia", lat: 35.0037, lng: 135.7756, kind: "neighborhood" },
  { name: "Dotonbori", parent: "Osaka", country: "Japan", region: "Asia", lat: 34.6687, lng: 135.5013, kind: "neighborhood" },
  { name: "Nara", parent: "Kansai", country: "Japan", region: "Asia", lat: 34.6851, lng: 135.8048, kind: "city" },
  { name: "Myeongdong", parent: "Seoul", country: "South Korea", region: "Asia", lat: 37.5636, lng: 126.9826, kind: "neighborhood" },
  { name: "Haeundae", parent: "Busan", country: "South Korea", region: "Asia", lat: 35.1631, lng: 129.1636, kind: "district" },
  { name: "Gyeongju", parent: "Gyeongsangbuk-do", country: "South Korea", region: "Asia", lat: 35.8562, lng: 129.2247, kind: "city" },
  { name: "The Bund", parent: "Shanghai", country: "China", region: "Asia", lat: 31.24, lng: 121.4906, kind: "district" },
  { name: "Xi\u2019an", parent: "Shaanxi", country: "China", region: "Asia", lat: 34.3416, lng: 108.9398, kind: "city" },
  { name: "Guilin", parent: "Guangxi", country: "China", region: "Asia", lat: 25.274, lng: 110.2993, kind: "city" },
  { name: "Dadaocheng", parent: "Taipei", country: "Taiwan", region: "Asia", lat: 25.0566, lng: 121.5097, kind: "neighborhood" },
  { name: "Old Quarter", parent: "Hanoi", country: "Vietnam", region: "Asia", lat: 21.0338, lng: 105.851, kind: "district" },
  { name: "Hoi An", parent: "Quang Nam", country: "Vietnam", region: "Asia", lat: 15.8801, lng: 108.338, kind: "city" },
  { name: "Chiang Mai", parent: "Northern Thailand", country: "Thailand", region: "Asia", lat: 18.7883, lng: 98.9853, kind: "city" },
  { name: "Ayutthaya", parent: "Central Thailand", country: "Thailand", region: "Asia", lat: 14.3532, lng: 100.5684, kind: "city" },
  { name: "George Town", parent: "Penang", country: "Malaysia", region: "Asia", lat: 5.4141, lng: 100.3288, kind: "city" },
  { name: "Kota Tua", parent: "Jakarta", country: "Indonesia", region: "Asia", lat: -6.1352, lng: 106.8133, kind: "district" },
  { name: "Yogyakarta", parent: "Central Java", country: "Indonesia", region: "Asia", lat: -7.7956, lng: 110.3695, kind: "city" },
  { name: "Intramuros", parent: "Manila", country: "Philippines", region: "Asia", lat: 14.5906, lng: 120.9746, kind: "district" },
  { name: "Varanasi", parent: "Uttar Pradesh", country: "India", region: "Asia", lat: 25.3176, lng: 82.9739, kind: "city" },
  { name: "Old Delhi", parent: "Delhi", country: "India", region: "Asia", lat: 28.6562, lng: 77.241, kind: "district" },
  { name: "Colaba", parent: "Mumbai", country: "India", region: "Asia", lat: 18.9067, lng: 72.8147, kind: "neighborhood" },
  { name: "Hampi", parent: "Karnataka", country: "India", region: "Asia", lat: 15.335, lng: 76.46, kind: "city" },
  { name: "Kathmandu Durbar", parent: "Kathmandu", country: "Nepal", region: "Asia", lat: 27.7042, lng: 85.3069, kind: "district" },
  { name: "Galle Fort", parent: "Galle", country: "Sri Lanka", region: "Asia", lat: 6.0268, lng: 80.217, kind: "district" },
  { name: "Samarkand", parent: "Silk Road", country: "Uzbekistan", region: "Asia", lat: 39.6542, lng: 66.9597, kind: "city" },
  { name: "Bukhara", parent: "Silk Road", country: "Uzbekistan", region: "Asia", lat: 39.7747, lng: 64.4286, kind: "city" },
  { name: "Walled City", parent: "Lahore", country: "Pakistan", region: "Asia", lat: 31.582, lng: 74.3168, kind: "district" },
  { name: "Bagan", parent: "Mandalay", country: "Myanmar", region: "Asia", lat: 21.1717, lng: 94.8585, kind: "city" },
  // Expanded Americas
  { name: "SoHo", parent: "New York", country: "USA", region: "Americas", lat: 40.7233, lng: -74.003, kind: "neighborhood" },
  { name: "Hollywood", parent: "Los Angeles", country: "USA", region: "Americas", lat: 34.0928, lng: -118.3287, kind: "neighborhood" },
  { name: "French Quarter", parent: "New Orleans", country: "USA", region: "Americas", lat: 29.9584, lng: -90.0644, kind: "neighborhood" },
  { name: "Beacon Hill", parent: "Boston", country: "USA", region: "Americas", lat: 42.3588, lng: -71.0707, kind: "neighborhood" },
  { name: "Georgetown", parent: "Washington D.C.", country: "USA", region: "Americas", lat: 38.9076, lng: -77.0723, kind: "neighborhood" },
  { name: "South Beach", parent: "Miami", country: "USA", region: "Americas", lat: 25.7826, lng: -80.1341, kind: "neighborhood" },
  { name: "Capitol Hill", parent: "Seattle", country: "USA", region: "Americas", lat: 47.6253, lng: -122.3222, kind: "neighborhood" },
  { name: "Old Montreal", parent: "Montreal", country: "Canada", region: "Americas", lat: 45.5048, lng: -73.5567, kind: "district" },
  { name: "Old Quebec", parent: "Quebec City", country: "Canada", region: "Americas", lat: 46.8139, lng: -71.208, kind: "district" },
  { name: "Gastown", parent: "Vancouver", country: "Canada", region: "Americas", lat: 49.2827, lng: -123.1066, kind: "neighborhood" },
  { name: "Distillery District", parent: "Toronto", country: "Canada", region: "Americas", lat: 43.6503, lng: -79.3596, kind: "district" },
  { name: "Roma Norte", parent: "Mexico City", country: "Mexico", region: "Americas", lat: 19.4194, lng: -99.162, kind: "neighborhood" },
  { name: "Oaxaca Centro", parent: "Oaxaca", country: "Mexico", region: "Americas", lat: 17.0654, lng: -96.7236, kind: "district" },
  { name: "Tulum", parent: "Quintana Roo", country: "Mexico", region: "Americas", lat: 20.2114, lng: -87.4654, kind: "city" },
  { name: "Habana Vieja", parent: "Havana", country: "Cuba", region: "Americas", lat: 23.1367, lng: -82.3589, kind: "district" },
  { name: "Antigua Guatemala", parent: "Sacatep\xE9quez", country: "Guatemala", region: "Americas", lat: 14.5586, lng: -90.7295, kind: "city" },
  { name: "Ciudad Amurallada", parent: "Cartagena", country: "Colombia", region: "Americas", lat: 10.4236, lng: -75.5499, kind: "district" },
  { name: "La Candelaria", parent: "Bogot\xE1", country: "Colombia", region: "Americas", lat: 4.5964, lng: -74.0721, kind: "district" },
  { name: "Centro Hist\xF3rico", parent: "Quito", country: "Ecuador", region: "Americas", lat: -0.2202, lng: -78.5123, kind: "district" },
  { name: "Miraflores", parent: "Lima", country: "Peru", region: "Americas", lat: -12.1191, lng: -77.0301, kind: "district" },
  { name: "Palermo", parent: "Buenos Aires", country: "Argentina", region: "Americas", lat: -34.579, lng: -58.4259, kind: "neighborhood" },
  { name: "Bellavista", parent: "Santiago", country: "Chile", region: "Americas", lat: -33.4317, lng: -70.635, kind: "neighborhood" },
  { name: "Pelourinho", parent: "Salvador", country: "Brazil", region: "Americas", lat: -12.9718, lng: -38.5083, kind: "district" },
  { name: "Vila Madalena", parent: "S\xE3o Paulo", country: "Brazil", region: "Americas", lat: -23.5558, lng: -46.6914, kind: "neighborhood" },
  { name: "Montevideo Ciudad Vieja", parent: "Montevideo", country: "Uruguay", region: "Americas", lat: -34.9065, lng: -56.205, kind: "district" },
  // Expanded Africa
  { name: "Bo-Kaap", parent: "Cape Town", country: "South Africa", region: "Africa", lat: -33.9209, lng: 18.4148, kind: "neighborhood" },
  { name: "Maboneng", parent: "Johannesburg", country: "South Africa", region: "Africa", lat: -26.2041, lng: 28.0592, kind: "neighborhood" },
  { name: "Victoria Island", parent: "Lagos", country: "Nigeria", region: "Africa", lat: 6.4281, lng: 3.4219, kind: "district" },
  { name: "Karen", parent: "Nairobi", country: "Kenya", region: "Africa", lat: -1.3192, lng: 36.7068, kind: "district" },
  { name: "Lamu Old Town", parent: "Lamu", country: "Kenya", region: "Africa", lat: -2.2694, lng: 40.902, kind: "district" },
  { name: "Addis Ababa", parent: "Piazza", country: "Ethiopia", region: "Africa", lat: 9.0355, lng: 38.7514, kind: "district" },
  { name: "Lalibela", parent: "Amhara", country: "Ethiopia", region: "Africa", lat: 12.0319, lng: 39.0472, kind: "city" },
  { name: "Gor\xE9e Island", parent: "Dakar", country: "Senegal", region: "Africa", lat: 14.6669, lng: -17.3983, kind: "district" },
  { name: "Osu", parent: "Accra", country: "Ghana", region: "Africa", lat: 5.556, lng: -0.1817, kind: "district" },
  { name: "Timbuktu", parent: "Northern Mali", country: "Mali", region: "Africa", lat: 16.7666, lng: -3.0026, kind: "city" },
  { name: "Windhoek", parent: "Khomas", country: "Namibia", region: "Africa", lat: -22.5609, lng: 17.0658, kind: "city" },
  // Expanded Oceania
  { name: "Fitzroy", parent: "Melbourne", country: "Australia", region: "Oceania", lat: -37.7985, lng: 144.9786, kind: "neighborhood" },
  { name: "Bondi", parent: "Sydney", country: "Australia", region: "Oceania", lat: -33.8915, lng: 151.2767, kind: "neighborhood" },
  { name: "South Bank", parent: "Brisbane", country: "Australia", region: "Oceania", lat: -27.4796, lng: 153.0205, kind: "district" },
  { name: "Fremantle", parent: "Perth", country: "Australia", region: "Oceania", lat: -32.0569, lng: 115.7439, kind: "district" },
  { name: "Parnell", parent: "Auckland", country: "New Zealand", region: "Oceania", lat: -36.8576, lng: 174.7824, kind: "neighborhood" },
  { name: "Te Aro", parent: "Wellington", country: "New Zealand", region: "Oceania", lat: -41.2943, lng: 174.7745, kind: "district" },
  { name: "Nadi", parent: "Viti Levu", country: "Fiji", region: "Oceania", lat: -17.7765, lng: 177.4356, kind: "city" },
  { name: "Papeete", parent: "Tahiti", country: "French Polynesia", region: "Oceania", lat: -17.5516, lng: -149.5585, kind: "city" }
];

// server/services/globalDirectory.ts
var MENA_CODES = /* @__PURE__ */ new Set([
  "AE",
  "BH",
  "DZ",
  "EG",
  "IL",
  "IQ",
  "IR",
  "JO",
  "KW",
  "LB",
  "LY",
  "MA",
  "OM",
  "PS",
  "QA",
  "SA",
  "SD",
  "SY",
  "TN",
  "YE"
]);
var EUROPE_CODES = /* @__PURE__ */ new Set([
  "AD",
  "AL",
  "AT",
  "AX",
  "BA",
  "BE",
  "BG",
  "BY",
  "CH",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FO",
  "FR",
  "GB",
  "GG",
  "GI",
  "GR",
  "HR",
  "HU",
  "IE",
  "IM",
  "IS",
  "IT",
  "JE",
  "LI",
  "LT",
  "LU",
  "LV",
  "MC",
  "MD",
  "ME",
  "MK",
  "MT",
  "NL",
  "NO",
  "PL",
  "PT",
  "RO",
  "RS",
  "RU",
  "SE",
  "SI",
  "SJ",
  "SK",
  "SM",
  "UA",
  "VA",
  "XK"
]);
var ASIA_CODES = /* @__PURE__ */ new Set([
  "AF",
  "AM",
  "AZ",
  "BD",
  "BN",
  "BT",
  "CN",
  "GE",
  "HK",
  "ID",
  "IN",
  "IO",
  "JP",
  "KG",
  "KH",
  "KP",
  "KR",
  "KZ",
  "LA",
  "LK",
  "MM",
  "MN",
  "MO",
  "MV",
  "MY",
  "NP",
  "PH",
  "PK",
  "SG",
  "TH",
  "TJ",
  "TL",
  "TM",
  "TW",
  "UZ",
  "VN"
]);
var AMERICAS_CODES = /* @__PURE__ */ new Set([
  "AG",
  "AI",
  "AR",
  "AW",
  "BB",
  "BL",
  "BM",
  "BO",
  "BQ",
  "BR",
  "BS",
  "BZ",
  "CA",
  "CL",
  "CO",
  "CR",
  "CU",
  "CW",
  "DM",
  "DO",
  "EC",
  "FK",
  "GD",
  "GF",
  "GL",
  "GP",
  "GS",
  "GT",
  "GY",
  "HN",
  "HT",
  "JM",
  "KN",
  "KY",
  "LC",
  "MF",
  "MQ",
  "MS",
  "MX",
  "NI",
  "PA",
  "PE",
  "PM",
  "PR",
  "PY",
  "SR",
  "SV",
  "SX",
  "TC",
  "TT",
  "US",
  "UY",
  "VC",
  "VE",
  "VG",
  "VI"
]);
var OCEANIA_CODES = /* @__PURE__ */ new Set([
  "AS",
  "AU",
  "CC",
  "CK",
  "CX",
  "FJ",
  "FM",
  "GU",
  "KI",
  "MH",
  "MP",
  "NC",
  "NF",
  "NR",
  "NU",
  "NZ",
  "PF",
  "PG",
  "PN",
  "PW",
  "SB",
  "TK",
  "TO",
  "TV",
  "UM",
  "VU",
  "WF",
  "WS"
]);
var AFRICA_CODES = /* @__PURE__ */ new Set([
  "AO",
  "BF",
  "BI",
  "BJ",
  "BW",
  "CD",
  "CF",
  "CG",
  "CI",
  "CM",
  "CV",
  "DJ",
  "EH",
  "ER",
  "ET",
  "GA",
  "GH",
  "GM",
  "GN",
  "GQ",
  "GW",
  "KE",
  "KM",
  "LR",
  "LS",
  "MG",
  "ML",
  "MR",
  "MU",
  "MW",
  "MZ",
  "NA",
  "NE",
  "NG",
  "RE",
  "RW",
  "SC",
  "SH",
  "SL",
  "SN",
  "SO",
  "SS",
  "ST",
  "SZ",
  "TD",
  "TF",
  "TG",
  "TZ",
  "UG",
  "YT",
  "ZA",
  "ZM",
  "ZW"
]);
function normalizeSearch(value) {
  return value.replace(/İ/g, "i").replace(/I/g, "i").replace(/ı/g, "i").replace(/Ğ/g, "g").replace(/ğ/g, "g").replace(/Ü/g, "u").replace(/ü/g, "u").replace(/Ş/g, "s").replace(/ş/g, "s").replace(/Ö/g, "o").replace(/ö/g, "o").replace(/Ç/g, "c").replace(/ç/g, "c").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function classifyRegion(isoCode, tzZone, lat, lng) {
  if (isoCode === "TR") return "T\xFCrkiye";
  if (MENA_CODES.has(isoCode)) return "MENA";
  if (EUROPE_CODES.has(isoCode)) return "Europe";
  if (ASIA_CODES.has(isoCode)) return "Asia";
  if (AMERICAS_CODES.has(isoCode)) return "Americas";
  if (OCEANIA_CODES.has(isoCode)) return "Oceania";
  if (AFRICA_CODES.has(isoCode)) return "Africa";
  const zone = tzZone ?? "";
  if (zone.startsWith("Europe/")) return "Europe";
  if (zone.startsWith("America/")) return "Americas";
  if (zone.startsWith("Asia/")) return "Asia";
  if (zone.startsWith("Africa/")) return "Africa";
  if (zone.startsWith("Australia/") || zone.startsWith("Pacific/")) return "Oceania";
  if (typeof lng === "number" && lng < -25) return "Americas";
  if (typeof lat === "number" && lat > 35 && typeof lng === "number" && lng >= -25 && lng <= 45) return "Europe";
  if (typeof lng === "number" && lng >= 110 && typeof lat === "number" && lat < -8) return "Oceania";
  return "Asia";
}
var cachedIndex = null;
function safeCoord(raw, fallback = 0) {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}
function getIndex() {
  if (cachedIndex) return cachedIndex;
  const rawCountries = Country.getAllCountries();
  const rawStates = State.getAllStates();
  const rawCities = City.getAllCities();
  const countryByCode = /* @__PURE__ */ new Map();
  const countries = [];
  for (const c of rawCountries) {
    const lat = safeCoord(c.latitude);
    const lng = safeCoord(c.longitude);
    const region = classifyRegion(c.isoCode, c.timezones?.[0]?.zoneName, lat, lng);
    const entry = {
      isoCode: c.isoCode,
      name: c.name,
      flag: c.flag || "",
      region,
      lat,
      lng,
      stateCount: 0,
      cityCount: 0,
      searchKey: normalizeSearch(`${c.name} ${c.isoCode} ${region}`)
    };
    countries.push(entry);
    countryByCode.set(c.isoCode, entry);
  }
  const statesByCountry = /* @__PURE__ */ new Map();
  const stateMap = /* @__PURE__ */ new Map();
  for (const s of rawStates) {
    const country = countryByCode.get(s.countryCode);
    if (!country) continue;
    const lat = safeCoord(s.latitude, country.lat);
    const lng = safeCoord(s.longitude, country.lng);
    const st = {
      isoCode: s.isoCode,
      countryCode: s.countryCode,
      countryName: country.name,
      name: s.name,
      region: country.region,
      lat,
      lng,
      cityCount: 0,
      searchKey: normalizeSearch(`${s.name} ${s.isoCode} ${country.name}`)
    };
    country.stateCount += 1;
    stateMap.set(`${s.countryCode}|${s.isoCode}`, st);
    const arr = statesByCountry.get(s.countryCode) ?? [];
    arr.push(st);
    statesByCountry.set(s.countryCode, arr);
  }
  for (const arr of statesByCountry.values()) {
    arr.sort((a, b) => a.name.localeCompare(b.name, "en"));
  }
  const citiesByCountryState = /* @__PURE__ */ new Map();
  const citiesByCountry = /* @__PURE__ */ new Map();
  const allCities = [];
  const seenKeys = /* @__PURE__ */ new Set();
  const countryCodeByName = /* @__PURE__ */ new Map();
  for (const c of countries) {
    countryCodeByName.set(normalizeSearch(c.name), c.isoCode);
  }
  countryCodeByName.set("turkiye", "TR");
  countryCodeByName.set("turkey", "TR");
  countryCodeByName.set("usa", "US");
  countryCodeByName.set("uk", "GB");
  countryCodeByName.set("england", "GB");
  countryCodeByName.set("uae", "AE");
  countryCodeByName.set("czechia", "CZ");
  countryCodeByName.set("south korea", "KR");
  countryCodeByName.set("russia", "RU");
  countryCodeByName.set("vietnam", "VN");
  const cleanAdminKey = (val) => normalizeSearch(val).replace(/\b(province|prefecture|state|region|governorate|department|county|district|municipality|metropolitan|oblast|il|ili|ilcesi|ku|city)\b/g, "").replace(/[^a-z0-9]/g, "");
  const seenCoordName = /* @__PURE__ */ new Set();
  for (let i = 0; i < WORLD_DISTRICTS.length; i += 1) {
    const d = WORLD_DISTRICTS[i];
    const cCode = d.region === "T\xFCrkiye" ? "TR" : countryCodeByName.get(normalizeSearch(d.country)) ?? "XX";
    const country = countryByCode.get(cCode);
    const nameNorm = normalizeSearch(d.name);
    const dedupeKey = `${cCode}|${nameNorm}|${cleanAdminKey(d.parent)}`;
    const coordKey = `${cCode}|${nameNorm}|${Math.round(d.lat * 10)}|${Math.round(d.lng * 10)}`;
    if (seenKeys.has(dedupeKey) || seenCoordName.has(coordKey)) continue;
    seenKeys.add(dedupeKey);
    seenCoordName.add(coordKey);
    const item = {
      id: `cur-${i}-${cCode}`,
      name: d.name,
      stateName: d.parent,
      stateCode: "",
      countryName: country?.name ?? d.country,
      countryCode: cCode,
      countryFlag: country?.flag ?? "",
      region: d.region,
      lat: d.lat,
      lng: d.lng,
      kind: d.kind,
      nameNorm,
      searchKey: normalizeSearch(`${d.name} ${d.parent} ${d.country} ${d.region}`)
    };
    allCities.push(item);
    if (country) {
      country.cityCount += 1;
      const list = citiesByCountry.get(cCode) ?? [];
      list.push(item);
      citiesByCountry.set(cCode, list);
    }
  }
  for (let i = 0; i < rawCities.length; i += 1) {
    const c = rawCities[i];
    const country = countryByCode.get(c.countryCode);
    if (!country) continue;
    const state = stateMap.get(`${c.countryCode}|${c.stateCode}`);
    const stateName = state?.name ?? country.name;
    const lat = safeCoord(c.latitude, state?.lat ?? country.lat);
    const lng = safeCoord(c.longitude, state?.lng ?? country.lng);
    const nameNorm = normalizeSearch(c.name);
    const stateNorm = normalizeSearch(stateName);
    const dedupeKey = `${c.countryCode}|${nameNorm}|${cleanAdminKey(stateName)}`;
    const coordKey = `${c.countryCode}|${nameNorm}|${Math.round(lat * 10)}|${Math.round(lng * 10)}`;
    if (seenKeys.has(dedupeKey) || seenCoordName.has(coordKey)) continue;
    seenKeys.add(dedupeKey);
    seenCoordName.add(coordKey);
    const item = {
      id: `${c.countryCode}-${c.stateCode}-${i}`,
      name: c.name,
      stateName,
      stateCode: c.stateCode,
      countryName: country.name,
      countryCode: c.countryCode,
      countryFlag: country.flag,
      region: country.region,
      lat,
      lng,
      kind: "district",
      nameNorm,
      searchKey: `${nameNorm} ${stateNorm} ${country.searchKey}`
    };
    allCities.push(item);
    country.cityCount += 1;
    if (state) {
      state.cityCount += 1;
      const csKey = `${c.countryCode}|${c.stateCode}`;
      const csArr = citiesByCountryState.get(csKey) ?? [];
      csArr.push(item);
      citiesByCountryState.set(csKey, csArr);
    }
    const cArr = citiesByCountry.get(c.countryCode) ?? [];
    cArr.push(item);
    citiesByCountry.set(c.countryCode, cArr);
  }
  countries.sort((a, b) => a.name.localeCompare(b.name, "en"));
  const turkeyProvinceCount = WORLD_DISTRICTS.filter(
    (d) => d.region === "T\xFCrkiye" && d.kind === "province"
  ).length;
  const cityById = /* @__PURE__ */ new Map();
  for (let i = 0; i < allCities.length; i += 1) {
    cityById.set(allCities[i].id, allCities[i]);
  }
  cachedIndex = {
    countries,
    countryByCode,
    statesByCountry,
    citiesByCountryState,
    citiesByCountry,
    cityById,
    allCities,
    curatedDistricts: WORLD_DISTRICTS,
    turkeyProvinceCount,
    totalStates: stateMap.size
  };
  return cachedIndex;
}
function getGlobalDirectoryStats() {
  const idx = getIndex();
  return {
    countries: idx.countries.length,
    states: idx.totalStates,
    cities: idx.allCities.length,
    curatedHighlights: idx.curatedDistricts.length,
    turkeyProvinceCount: idx.turkeyProvinceCount
  };
}
function listGlobalCountries(params = {}) {
  const idx = getIndex();
  const region = params.region && params.region !== "ALL" ? params.region : "";
  const qNorm = params.q ? normalizeSearch(params.q) : "";
  return idx.countries.filter((c) => {
    if (region && c.region !== region) return false;
    if (qNorm && !c.searchKey.includes(qNorm)) return false;
    return true;
  }).map(({ searchKey: _sk, ...rest }) => rest);
}
function listGlobalStates(countryCode, q) {
  const idx = getIndex();
  const code = countryCode.trim().toUpperCase();
  const arr = idx.statesByCountry.get(code) ?? [];
  const qNorm = q ? normalizeSearch(q) : "";
  return arr.filter((s) => !qNorm || s.searchKey.includes(qNorm)).map(({ searchKey: _sk, ...rest }) => rest);
}
function listAllGlobalProvinces(params = {}) {
  const idx = getIndex();
  const region = params.region && params.region !== "ALL" ? params.region : "";
  const countryCode = params.countryCode?.trim().toUpperCase() || "";
  const qNorm = params.q ? normalizeSearch(params.q) : "";
  const limit = Math.min(Math.max(Number(params.limit) || 120, 1), 300);
  const offset = Math.max(Number(params.offset) || 0, 0);
  const exact = [];
  const prefix = [];
  const rest = [];
  const pools = countryCode ? [idx.statesByCountry.get(countryCode) ?? []] : [...idx.statesByCountry.values()];
  for (let p = 0; p < pools.length; p += 1) {
    const arr = pools[p];
    for (let i = 0; i < arr.length; i += 1) {
      const s = arr[i];
      if (region && s.region !== region) continue;
      if (qNorm) {
        const nameNorm = normalizeSearch(s.name);
        if (nameNorm === qNorm) exact.push(s);
        else if (nameNorm.startsWith(qNorm)) prefix.push(s);
        else if (s.searchKey.includes(qNorm)) rest.push(s);
      } else {
        rest.push(s);
      }
    }
  }
  const merged = qNorm ? [...exact, ...prefix, ...rest] : rest;
  return {
    items: merged.slice(offset, offset + limit).map(({ searchKey: _sk, ...s }) => s),
    total: merged.length,
    limit,
    offset
  };
}
function listGlobalCities(params) {
  const idx = getIndex();
  const countryCode = params.countryCode?.trim().toUpperCase() || "";
  const stateCode = params.stateCode?.trim().toUpperCase() || "";
  const region = params.region && params.region !== "ALL" ? params.region : "";
  const qNorm = params.q ? normalizeSearch(params.q) : "";
  const limit = Math.min(Math.max(Number(params.limit) || 120, 1), 500);
  const offset = Math.max(Number(params.offset) || 0, 0);
  let pool;
  if (countryCode && stateCode) {
    pool = idx.citiesByCountryState.get(`${countryCode}|${stateCode}`) ?? [];
  } else if (countryCode) {
    pool = idx.citiesByCountry.get(countryCode) ?? [];
  } else {
    pool = idx.allCities;
  }
  const exactMatches = [];
  const prefixMatches = [];
  const otherMatches = [];
  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    if (region && item.region !== region) continue;
    if (qNorm) {
      if (item.nameNorm === qNorm) {
        exactMatches.push(item);
      } else if (item.nameNorm.startsWith(qNorm)) {
        prefixMatches.push(item);
      } else if (item.searchKey.includes(qNorm)) {
        otherMatches.push(item);
      }
    } else {
      otherMatches.push(item);
    }
  }
  const merged = qNorm ? [...exactMatches, ...prefixMatches, ...otherMatches] : otherMatches;
  const slice = merged.slice(offset, offset + limit).map(({ searchKey: _sk, nameNorm: _nn, ...rest }) => rest);
  return {
    items: slice,
    total: merged.length,
    limit,
    offset
  };
}
function queryWorldDistrictsCompat(params) {
  const idx = getIndex();
  const limit = Math.min(Math.max(Number(params.limit) || 240, 1), 600);
  const offset = Math.max(Number(params.offset) || 0, 0);
  const res = listGlobalCities({
    region: params.region,
    q: params.q,
    limit,
    offset
  });
  const districts = res.items.map((c) => ({
    name: c.name,
    parent: c.stateName && c.stateName !== c.countryName ? `${c.stateName}, ${c.countryName}` : c.countryName,
    country: c.countryName,
    region: c.region,
    lat: c.lat,
    lng: c.lng,
    kind: c.kind
  }));
  return {
    districts,
    total: res.total,
    allTotal: idx.allCities.length,
    countriesTotal: idx.countries.length,
    statesTotal: idx.totalStates,
    turkeyProvinceCount: idx.turkeyProvinceCount
  };
}
function getGlobalCityById(id) {
  const idx = getIndex();
  const found = idx.cityById.get(id.trim());
  if (!found) return null;
  const { searchKey: _sk, nameNorm: _nn, ...rest } = found;
  return rest;
}
function getNearbyGlobalCities(lat, lng, countryCode, excludeId, limit = 12) {
  const idx = getIndex();
  const pool = countryCode ? idx.citiesByCountry.get(countryCode.toUpperCase()) ?? idx.allCities : idx.allCities;
  const scored = [];
  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    if (excludeId && item.id === excludeId) continue;
    const dLat = item.lat - lat;
    const dLng = (item.lng - lng) * Math.cos(lat * Math.PI / 180);
    const dSq = dLat * dLat + dLng * dLng;
    if (dSq > 16) continue;
    scored.push({ item, dSq });
  }
  if (scored.length < 4 && countryCode) {
    for (let i = 0; i < idx.allCities.length; i += 1) {
      const item = idx.allCities[i];
      if (excludeId && item.id === excludeId) continue;
      const dLat = item.lat - lat;
      const dLng = (item.lng - lng) * Math.cos(lat * Math.PI / 180);
      const dSq = dLat * dLat + dLng * dLng;
      if (dSq > 9) continue;
      scored.push({ item, dSq });
    }
  }
  scored.sort((a, b) => a.dSq - b.dSq);
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const { item, dSq } of scored) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const { searchKey: _sk, nameNorm: _nn, ...rest } = item;
    out.push({
      ...rest,
      distanceKm: Math.round(Math.sqrt(dSq) * 111.32 * 10) / 10
    });
    if (out.length >= limit) break;
  }
  return out;
}

// server/services/localization.ts
var GOOGLE_NEWS_LOCALES = {
  en: { hl: "en-US", gl: "US", ceid: "US:en", label: "Google News (EN)" },
  tr: { hl: "tr", gl: "TR", ceid: "TR:tr", label: "Google Haberler (TR)" },
  ar: { hl: "ar", gl: "EG", ceid: "EG:ar", label: "\u0623\u062E\u0628\u0627\u0631 Google (AR)" },
  es: { hl: "es-419", gl: "ES", ceid: "ES:es", label: "Google Noticias (ES)" },
  fr: { hl: "fr", gl: "FR", ceid: "FR:fr", label: "Google Actualit\xE9s (FR)" },
  de: { hl: "de", gl: "DE", ceid: "DE:de", label: "Google News (DE)" },
  it: { hl: "it", gl: "IT", ceid: "IT:it", label: "Google News (IT)" },
  pt: { hl: "pt-BR", gl: "BR", ceid: "BR:pt-419", label: "Google Not\xEDcias (PT)" },
  ru: { hl: "ru", gl: "RU", ceid: "RU:ru", label: "Google \u041D\u043E\u0432\u043E\u0441\u0442\u0438 (RU)" },
  zh: { hl: "zh-CN", gl: "CN", ceid: "CN:zh-Hans", label: "Google \u65B0\u95FB (ZH)" },
  ja: { hl: "ja", gl: "JP", ceid: "JP:ja", label: "Google \u30CB\u30E5\u30FC\u30B9 (JA)" },
  ko: { hl: "ko", gl: "KR", ceid: "KR:ko", label: "Google \uB274\uC2A4 (KO)" },
  hi: { hl: "hi", gl: "IN", ceid: "IN:hi", label: "Google \u0938\u092E\u093E\u091A\u093E\u0930 (HI)" },
  fa: { hl: "fa", gl: "IR", ceid: "IR:fa", label: "Google News (FA)" },
  id: { hl: "id", gl: "ID", ceid: "ID:id", label: "Google Berita (ID)" },
  vi: { hl: "vi", gl: "VN", ceid: "VN:vi", label: "Google Tin t\u1EE9c (VI)" },
  nl: { hl: "nl", gl: "NL", ceid: "NL:nl", label: "Google Nieuws (NL)" },
  pl: { hl: "pl", gl: "PL", ceid: "PL:pl", label: "Google Wiadomo\u015Bci (PL)" },
  uk: { hl: "uk", gl: "UA", ceid: "UA:uk", label: "Google \u041D\u043E\u0432\u0438\u043D\u0438 (UK)" },
  el: { hl: "el", gl: "GR", ceid: "GR:el", label: "\u0395\u03B9\u03B4\u03AE\u03C3\u03B5\u03B9\u03C2 Google (EL)" },
  sv: { hl: "sv", gl: "SE", ceid: "SE:sv", label: "Google Nyheter (SV)" },
  th: { hl: "th", gl: "TH", ceid: "TH:th", label: "Google News (TH)" },
  he: { hl: "he", gl: "IL", ceid: "IL:he", label: "\u05D7\u05D3\u05E9\u05D5\u05EA Google (HE)" },
  ur: { hl: "ur", gl: "PK", ceid: "PK:ur", label: "Google News (UR)" },
  bn: { hl: "bn", gl: "BD", ceid: "BD:bn", label: "Google News (BN)" },
  pa: { hl: "pa", gl: "IN", ceid: "IN:pa", label: "Google News (PA)" },
  ta: { hl: "ta", gl: "IN", ceid: "IN:ta", label: "Google News (TA)" },
  te: { hl: "te", gl: "IN", ceid: "IN:te", label: "Google News (TE)" },
  mr: { hl: "mr", gl: "IN", ceid: "IN:mr", label: "Google News (MR)" },
  gu: { hl: "gu", gl: "IN", ceid: "IN:gu", label: "Google News (GU)" },
  kn: { hl: "kn", gl: "IN", ceid: "IN:kn", label: "Google News (KN)" },
  ml: { hl: "ml", gl: "IN", ceid: "IN:ml", label: "Google News (ML)" },
  sw: { hl: "sw", gl: "KE", ceid: "KE:sw", label: "Google News (SW)" },
  am: { hl: "am", gl: "ET", ceid: "ET:am", label: "Google News (AM)" },
  yo: { hl: "yo", gl: "NG", ceid: "NG:yo", label: "Google News (YO)" },
  ha: { hl: "ha", gl: "NG", ceid: "NG:ha", label: "Google News (HA)" },
  af: { hl: "af", gl: "ZA", ceid: "ZA:af", label: "Google News (AF)" },
  ms: { hl: "ms", gl: "MY", ceid: "MY:ms", label: "Google Berita (MS)" },
  tl: { hl: "tl", gl: "PH", ceid: "PH:tl", label: "Google News (TL)" },
  ro: { hl: "ro", gl: "RO", ceid: "RO:ro", label: "\u0218tiri Google (RO)" },
  cs: { hl: "cs", gl: "CZ", ceid: "CZ:cs", label: "Zpr\xE1vy Google (CS)" },
  hu: { hl: "hu", gl: "HU", ceid: "HU:hu", label: "Google H\xEDrek (HU)" },
  sk: { hl: "sk", gl: "SK", ceid: "SK:sk", label: "Spr\xE1vy Google (SK)" },
  bg: { hl: "bg", gl: "BG", ceid: "BG:bg", label: "Google \u041D\u043E\u0432\u0438\u043D\u0438 (BG)" },
  sr: { hl: "sr", gl: "RS", ceid: "RS:sr", label: "Google \u0412\u0435\u0441\u0442\u0438 (SR)" },
  hr: { hl: "hr", gl: "HR", ceid: "HR:hr", label: "Google Vijesti (HR)" },
  da: { hl: "da", gl: "DK", ceid: "DK:da", label: "Google Nyheder (DA)" },
  no: { hl: "no", gl: "NO", ceid: "NO:no", label: "Google Nyheter (NO)" },
  fi: { hl: "fi", gl: "FI", ceid: "FI:fi", label: "Google Uutiset (FI)" },
  ca: { hl: "ca", gl: "ES", ceid: "ES:ca", label: "Google Not\xEDcies (CA)" }
};
var WIKI_LANG_MAP = {
  en: "en",
  tr: "tr",
  ar: "ar",
  es: "es",
  fr: "fr",
  de: "de",
  it: "it",
  pt: "pt",
  ru: "ru",
  zh: "zh",
  ja: "ja",
  ko: "ko",
  hi: "hi",
  fa: "fa",
  id: "id",
  vi: "vi",
  nl: "nl",
  pl: "pl",
  uk: "uk",
  el: "el",
  sv: "sv",
  th: "th",
  he: "he",
  ur: "ur",
  bn: "bn",
  pa: "pa",
  ta: "ta",
  te: "te",
  mr: "mr",
  gu: "gu",
  kn: "kn",
  ml: "ml",
  sw: "sw",
  am: "am",
  yo: "yo",
  ha: "ha",
  af: "af",
  ms: "ms",
  tl: "tl",
  ro: "ro",
  cs: "cs",
  hu: "hu",
  sk: "sk",
  bg: "bg",
  sr: "sr",
  hr: "hr",
  da: "da",
  no: "no",
  fi: "fi",
  ca: "ca"
};
var WIKI_UA = process.env.WIKIDATA_USER_AGENT || "HeritageAR-GlobalAtlas/2.0 (https://heritagear.local)";
var LABEL_TTL_MS = 24 * 60 * 60 * 1e3;
var ARTICLE_TTL_MS = 6 * 60 * 60 * 1e3;
var labelCache = /* @__PURE__ */ new Map();
var labelInflight = /* @__PURE__ */ new Map();
var articleCache = /* @__PURE__ */ new Map();
function getWikiLang(lang) {
  return WIKI_LANG_MAP[lang] ?? "en";
}
function getGoogleNewsLocale(lang) {
  return GOOGLE_NEWS_LOCALES[lang] ?? GOOGLE_NEWS_LOCALES.en;
}
function getGoogleNewsRssUrl(lang) {
  const cfg = getGoogleNewsLocale(lang);
  return {
    source: cfg.label,
    url: `https://news.google.com/rss?hl=${encodeURIComponent(cfg.hl)}&gl=${encodeURIComponent(cfg.gl)}&ceid=${encodeURIComponent(cfg.ceid)}`
  };
}
function getWikidataLangCandidates(lang) {
  if (lang === "zh") return ["zh", "zh-hans", "zh-cn", "en"];
  if (lang === "pt") return ["pt", "pt-br", "en"];
  return [lang, "en"];
}
async function getWikidataLabelsBatch(qids, lang) {
  if (lang === "en" || lang === "tr" || lang === "ar" || process.env.NODE_ENV === "test") {
    return /* @__PURE__ */ new Map();
  }
  const validQids = [...new Set(qids.filter((q) => /^Q\d+$/.test(q)))];
  if (validQids.length === 0) return /* @__PURE__ */ new Map();
  const cached = labelCache.get(lang);
  if (cached && Date.now() - cached.at < LABEL_TTL_MS) {
    const missing = validQids.some((q) => !cached.map.has(q));
    if (!missing) return cached.map;
  }
  const inflightKey = lang;
  const existing = labelInflight.get(inflightKey);
  if (existing) return existing;
  const task = (async () => {
    const out = new Map(cached?.map ?? []);
    const candidates = getWikidataLangCandidates(lang);
    const langsParam = candidates.join("|");
    const missingQids = validQids.filter((q) => !out.has(q));
    const batches = [];
    for (let i = 0; i < missingQids.length; i += 45) {
      batches.push(missingQids.slice(i, i + 45));
    }
    await Promise.allSettled(
      batches.map(async (batch) => {
        const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(batch.join("|"))}&props=labels|descriptions&languages=${encodeURIComponent(langsParam)}&format=json&origin=*`;
        try {
          await assertSafeExternalUrl(url);
          const res = await fetch(url, {
            headers: { "User-Agent": WIKI_UA, Accept: "application/json" },
            signal: AbortSignal.timeout(4500)
          });
          if (!res.ok) return;
          const data = await res.json();
          for (const qid of batch) {
            const entity = data.entities?.[qid];
            if (!entity) continue;
            let label;
            for (const code of candidates) {
              if (code === "en" && label) break;
              const v = entity.labels?.[code]?.value;
              if (v) {
                label = v;
                break;
              }
            }
            let description = null;
            for (const code of candidates) {
              if (code === "en") break;
              const d = entity.descriptions?.[code]?.value;
              if (d) {
                description = d;
                break;
              }
            }
            if (label) {
              out.set(qid, { label, description });
            }
          }
        } catch {
        }
      })
    );
    if (out.size > 0) {
      labelCache.set(lang, { at: Date.now(), map: out });
    }
    return out;
  })();
  labelInflight.set(inflightKey, task);
  try {
    return await task;
  } finally {
    labelInflight.delete(inflightKey);
  }
}
async function getLocalizedWikiArticle(officialTitle, lang, qid) {
  if (process.env.NODE_ENV === "test") return null;
  const wikiLang = getWikiLang(lang);
  const cacheKey = `${wikiLang}:${qid ?? officialTitle.toLowerCase()}`;
  const cached = articleCache.get(cacheKey);
  if (cached && Date.now() - cached.at < ARTICLE_TTL_MS) {
    return cached.article;
  }
  let targetTitle = officialTitle;
  if (qid && /^Q\d+$/.test(qid) && wikiLang !== "en") {
    const siteKey = `${wikiLang}wiki`;
    try {
      const wdUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=sitelinks&sitefilter=${encodeURIComponent(siteKey)}&format=json&origin=*`;
      await assertSafeExternalUrl(wdUrl);
      const wdRes = await fetch(wdUrl, {
        headers: { "User-Agent": WIKI_UA, Accept: "application/json" },
        signal: AbortSignal.timeout(3500)
      });
      if (wdRes.ok) {
        const wdJson = await wdRes.json();
        const siteTitle = wdJson.entities?.[qid]?.sitelinks?.[siteKey]?.title;
        if (siteTitle) targetTitle = siteTitle;
      }
    } catch {
    }
  }
  const fetchSummary = async (l, t) => {
    try {
      const url = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/\s+/g, "_"))}`;
      await assertSafeExternalUrl(url);
      const res = await fetch(url, {
        headers: { "User-Agent": WIKI_UA, Accept: "application/json" },
        signal: AbortSignal.timeout(3800)
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (!json.extract || json.type === "disambiguation") return null;
      return {
        title: json.title ?? t,
        extract: json.extract,
        url: json.content_urls?.desktop?.page ?? null,
        lang: l
      };
    } catch {
      return null;
    }
  };
  let article = wikiLang === "en" ? await fetchSummary("en", targetTitle) : null;
  if (!article && wikiLang !== "en" && targetTitle !== officialTitle) {
    article = await fetchSummary(wikiLang, targetTitle);
  }
  if (!article && wikiLang !== "en") {
    try {
      const llUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=langlinks&redirects=1&titles=${encodeURIComponent(officialTitle)}&lllang=${encodeURIComponent(wikiLang)}&lllimit=1&format=json&origin=*`;
      await assertSafeExternalUrl(llUrl);
      const llRes = await fetch(llUrl, {
        headers: { "User-Agent": WIKI_UA, Accept: "application/json" },
        signal: AbortSignal.timeout(3500)
      });
      if (llRes.ok) {
        const llJson = await llRes.json();
        const pages = Object.values(llJson.query?.pages ?? {});
        const mappedTitle = pages[0]?.langlinks?.[0]?.["*"];
        if (mappedTitle) {
          article = await fetchSummary(wikiLang, mappedTitle);
        }
      }
    } catch {
    }
  }
  if (!article && wikiLang !== "en") {
    article = await fetchSummary(wikiLang, targetTitle);
  }
  if (!article && wikiLang !== "en") {
    try {
      const searchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(officialTitle)}&srlimit=1&format=json&origin=*`;
      await assertSafeExternalUrl(searchUrl);
      const sRes = await fetch(searchUrl, {
        headers: { "User-Agent": WIKI_UA, Accept: "application/json" },
        signal: AbortSignal.timeout(3200)
      });
      if (sRes.ok) {
        const sJson = await sRes.json();
        const bestTitle = sJson.query?.search?.[0]?.title;
        if (bestTitle) {
          article = await fetchSummary(wikiLang, bestTitle);
        }
      }
    } catch {
    }
  }
  if (articleCache.size > 600) {
    const oldest = articleCache.keys().next().value;
    if (oldest !== void 0) articleCache.delete(oldest);
  }
  articleCache.set(cacheKey, { at: Date.now(), article });
  return article;
}
var BRAND_TOKEN = "\u27E6HAR_BRAND\u27E7";
var BATCH_SEP = "\n\u27E6HAR_S\u27E7\n";
var TR_CACHE_MAX = 15e3;
var trCache = /* @__PURE__ */ new Map();
var trCooldownUntil = /* @__PURE__ */ new Map();
function protectBrand(text) {
  return text.replace(/HeritageAR/g, BRAND_TOKEN);
}
function restoreBrand(text) {
  return text.replace(/⟦HAR_BRAND⟧/g, "HeritageAR");
}
function trCoolingDown(provider) {
  return Date.now() < (trCooldownUntil.get(provider) ?? 0);
}
function trMarkCooldown(provider, seconds = 60) {
  trCooldownUntil.set(provider, Date.now() + seconds * 1e3);
}
function trCacheGet(lang, text) {
  return trCache.get(`${lang}|${text}`);
}
function trCacheSet(lang, text, value) {
  if (trCache.size >= TR_CACHE_MAX) {
    const first = trCache.keys().next().value;
    if (first !== void 0) trCache.delete(first);
  }
  trCache.set(`${lang}|${text}`, value);
}
async function translateViaGtx(texts, targetLang) {
  const out = /* @__PURE__ */ new Map();
  if (trCoolingDown("gtx") || texts.length === 0) return out;
  const tl = targetLang === "zh" ? "zh-CN" : targetLang === "he" ? "iw" : targetLang;
  const joined = texts.map(protectBrand).join(BATCH_SEP);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(joined)}`;
  try {
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": WIKI_UA },
      signal: AbortSignal.timeout(4500)
    });
    if (res.status === 429 || res.status === 403) {
      trMarkCooldown("gtx", 90);
      return out;
    }
    if (!res.ok) return out;
    const data = await res.json();
    const translatedJoined = Array.isArray(data?.[0]) ? data[0].map((seg) => seg[0] ?? "").join("") : "";
    const parts = translatedJoined.split(/\s*⟦HAR_S⟧\s*/);
    if (parts.length === texts.length) {
      texts.forEach((orig, i) => {
        const val = restoreBrand(parts[i] ?? "").trim();
        if (val) out.set(orig, val);
      });
    }
  } catch {
    trMarkCooldown("gtx", 30);
  }
  return out;
}
async function translateViaMyMemory(texts, targetLang) {
  const out = /* @__PURE__ */ new Map();
  if (trCoolingDown("mymemory") || texts.length === 0) return out;
  const tl = targetLang === "zh" ? "zh-CN" : targetLang;
  const subset = texts.slice(0, 6);
  await Promise.allSettled(
    subset.map(async (orig) => {
      if (orig.length > 480) return;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(protectBrand(orig))}&langpair=en|${encodeURIComponent(tl)}`;
      try {
        await assertSafeExternalUrl(url);
        const res = await fetch(url, {
          headers: { Accept: "application/json", "User-Agent": WIKI_UA },
          signal: AbortSignal.timeout(4e3)
        });
        if (res.status === 403 || res.status === 429) {
          trMarkCooldown("mymemory", 120);
          return;
        }
        if (!res.ok) return;
        const json = await res.json();
        const val = restoreBrand(json.responseData?.translatedText ?? "").trim();
        if (val && val.toUpperCase() !== "MYMEMORY WARNING") {
          out.set(orig, val);
        }
      } catch {
      }
    })
  );
  return out;
}
async function translateViaPollinations(texts, targetLang) {
  const out = /* @__PURE__ */ new Map();
  if (trCoolingDown("pollinations") || texts.length === 0) return out;
  const langNames = {
    en: "English",
    tr: "Turkish",
    ar: "Arabic",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    ru: "Russian",
    zh: "Simplified Chinese",
    ja: "Japanese",
    ko: "Korean",
    hi: "Hindi",
    fa: "Persian",
    id: "Indonesian",
    vi: "Vietnamese",
    nl: "Dutch",
    pl: "Polish",
    uk: "Ukrainian",
    el: "Greek",
    sv: "Swedish",
    th: "Thai",
    he: "Hebrew",
    ur: "Urdu",
    bn: "Bengali",
    pa: "Punjabi",
    ta: "Tamil",
    te: "Telugu",
    mr: "Marathi",
    gu: "Gujarati",
    kn: "Kannada",
    ml: "Malayalam",
    sw: "Swahili",
    am: "Amharic",
    yo: "Yoruba",
    ha: "Hausa",
    af: "Afrikaans",
    ms: "Malay",
    tl: "Filipino",
    ro: "Romanian",
    cs: "Czech",
    hu: "Hungarian",
    sk: "Slovak",
    bg: "Bulgarian",
    sr: "Serbian",
    hr: "Croatian",
    da: "Danish",
    no: "Norwegian",
    fi: "Finnish",
    ca: "Catalan"
  };
  const payload = texts.map(protectBrand);
  const url = "https://text.pollinations.ai/openai";
  try {
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(7e3),
      body: JSON.stringify({
        model: "openai-fast",
        temperature: 0,
        messages: [
          {
            role: "system",
            content: `You are a strict UI & museum essay translator. Translate every string in the user's JSON array into ${langNames[targetLang] ?? targetLang}. Keep tokens like ${BRAND_TOKEN} untouched. Return ONLY a valid JSON array of translated strings of identical length, with no markdown fences or commentary.`
          },
          { role: "user", content: JSON.stringify(payload) }
        ]
      })
    });
    if (res.status === 402 || res.status === 429) {
      trMarkCooldown("pollinations", 60);
      return out;
    }
    if (!res.ok) return out;
    const json = await res.json();
    const raw = (json.choices?.[0]?.message?.content ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length === texts.length) {
      texts.forEach((orig, i) => {
        const item = arr[i];
        if (typeof item === "string" && item.trim()) {
          out.set(orig, restoreBrand(item).trim());
        }
      });
    }
  } catch {
    trMarkCooldown("pollinations", 45);
  }
  return out;
}
async function translateTextsBatch(texts, targetLang) {
  const translations = {};
  if (process.env.NODE_ENV === "test" || targetLang === "en") {
    for (const t of texts) translations[t] = t;
    return { translations, missing: [] };
  }
  const unique = [...new Set(texts.map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 2e3))];
  const missing = [];
  for (const t of unique) {
    if (t === "HeritageAR") {
      translations[t] = "HeritageAR";
      continue;
    }
    const cached = trCacheGet(targetLang, t);
    if (cached) {
      translations[t] = cached;
    } else {
      missing.push(t);
    }
  }
  if (missing.length > 0) {
    let remaining = [...missing];
    for (let i = 0; i < remaining.length; i += 20) {
      if (trCoolingDown("gtx")) break;
      const chunk = remaining.slice(i, i + 20);
      const got = await translateViaGtx(chunk, targetLang);
      for (const [k, v] of got.entries()) {
        translations[k] = v;
        trCacheSet(targetLang, k, v);
      }
    }
    remaining = missing.filter((m) => !translations[m]);
    if (remaining.length > 0 && !trCoolingDown("mymemory")) {
      const got = await translateViaMyMemory(remaining, targetLang);
      for (const [k, v] of got.entries()) {
        translations[k] = v;
        trCacheSet(targetLang, k, v);
      }
      remaining = missing.filter((m) => !translations[m]);
    }
    if (remaining.length > 0 && !trCoolingDown("pollinations")) {
      const got = await translateViaPollinations(remaining.slice(0, 25), targetLang);
      for (const [k, v] of got.entries()) {
        translations[k] = v;
        trCacheSet(targetLang, k, v);
      }
      remaining = missing.filter((m) => !translations[m]);
    }
    return { translations, missing: remaining };
  }
  return { translations, missing: [] };
}

// server/services/chronosService.ts
function dedupeThumbnails(items, usedUrls = /* @__PURE__ */ new Set()) {
  return items.map((item) => {
    const raw = item.thumbnailUrl?.trim();
    if (!raw) return item;
    if (usedUrls.has(raw)) {
      return { ...item, thumbnailUrl: null };
    }
    usedUrls.add(raw);
    return item;
  });
}
var wikiCache = /* @__PURE__ */ new Map();
var wikiSearchCache = /* @__PURE__ */ new Map();
var wikiThumbCache = /* @__PURE__ */ new Map();
var WIKI_TTL_MS = 30 * 60 * 1e3;
var WIKI_THUMB_TTL_MS = 60 * 60 * 1e3;
var WIKI_CACHE_MAX = 1e3;
var WIKI_THUMB_CACHE_MAX = 6e3;
var newsCacheByLang = /* @__PURE__ */ new Map();
var NEWS_TTL_MS = 10 * 60 * 1e3;
function foldText(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ö/g, "o").replace(/ü/g, "u");
}
function setBoundedCache(map, key, value) {
  if (map.size >= WIKI_CACHE_MAX) {
    const oldest = map.keys().next().value;
    if (oldest !== void 0) map.delete(oldest);
  }
  map.set(key, value);
}
function slugify3(input) {
  return input.toLowerCase().replace(/[’'`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}
function loadMergedFigures() {
  const seen = /* @__PURE__ */ new Set();
  const list = [];
  for (const f of CHRONOS_FIGURES) {
    const k = foldText(f.name);
    const wk = foldText(f.wikiTitle.replace(/_/g, " "));
    seen.add(k);
    seen.add(wk);
    list.push({
      ...f,
      isLiving: f.deathYear >= 2026
    });
  }
  const candidates = [
    path.resolve(process.cwd(), "server/data/pantheonFigures.json"),
    path.resolve(process.cwd(), "../server/data/pantheonFigures.json")
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (filePath) {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      for (let i = 0; i < raw.length; i += 1) {
        const [name, role, civ, region, birthYear, deathYear, slug, occ] = raw[i];
        const k = foldText(name);
        const wk = foldText((slug || name).replace(/_/g, " "));
        if (seen.has(k) || seen.has(wk)) continue;
        seen.add(k);
        seen.add(wk);
        const isLiving = deathYear >= 2026;
        const lifeSpan = birthYear < 0 ? `${Math.abs(birthYear)} BCE` : `${birthYear}`;
        list.push({
          id: `p-${i + 1}-${slugify3(name)}`,
          name,
          role: role || "Historical Figure",
          civilization: civ || region,
          region: region || "Global",
          birthYear,
          deathYear,
          isLiving,
          summary: isLiving ? `${occ || role} from ${civ || region}, born ${lifeSpan}.` : `${occ || role} from ${civ || region} (${lifeSpan}\u2013${deathYear < 0 ? `${Math.abs(deathYear)} BCE` : deathYear}).`,
          wikiTitle: (slug || name).replace(/_/g, " ")
        });
      }
    } catch {
    }
  }
  const searchKeys = list.map((f) => foldText(`${f.name} ${f.civilization} ${f.role} ${f.region} ${f.summary}`));
  const roleCounts = /* @__PURE__ */ new Map();
  const regionSet = /* @__PURE__ */ new Set();
  for (const f of list) {
    roleCounts.set(f.role, (roleCounts.get(f.role) ?? 0) + 1);
    regionSet.add(f.region);
  }
  const roles = [...roleCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([r]) => r);
  const regions = [...regionSet];
  return { list, searchKeys, roles, regions };
}
var FIGURES_INDEX = loadMergedFigures();
function loadMergedCivilizations() {
  const seen = /* @__PURE__ */ new Set();
  const list = [];
  for (const c of CHRONOS_CIVILIZATIONS) {
    seen.add(foldText(c.name));
    seen.add(foldText(c.wikiTitle.replace(/_/g, " ")));
    list.push(c);
  }
  const candidates = [
    path.resolve(process.cwd(), "server/data/worldCivilizations.json"),
    path.resolve(process.cwd(), "../server/data/worldCivilizations.json")
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (filePath) {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      for (let i = 0; i < raw.length; i += 1) {
        const [name, region, startYear, endYear, capital, summary, wikiTitle] = raw[i];
        const fk = foldText(name);
        if (!fk || seen.has(fk)) continue;
        seen.add(fk);
        list.push({
          id: `wc-${i + 1}-${slugify3(name)}`,
          name,
          region,
          startYear,
          endYear,
          capital,
          summary,
          wikiTitle: (wikiTitle || name).replace(/_/g, " ")
        });
      }
    } catch {
    }
  }
  const searchKeys = list.map((c) => foldText(`${c.name} ${c.capital} ${c.region} ${c.summary}`));
  const regions = [...new Set(list.map((c) => c.region))];
  return { list, searchKeys, regions };
}
var CIVS_INDEX = loadMergedCivilizations();
function yearMatchesEpoch(startYear, endYear, epoch) {
  return startYear <= epoch.endYear && endYear >= epoch.startYear;
}
function listChronosEpochs() {
  return CHRONOS_EPOCHS;
}
function getFiguresTotalCount() {
  return FIGURES_INDEX.list.length;
}
function getChronosFigures(params) {
  const qFold = params.q ? foldText(params.q.trim()) : "";
  const terms = qFold ? qFold.split(/\s+/).filter(Boolean) : [];
  const epochObj = params.epoch ? CHRONOS_EPOCHS.find((e) => e.id === params.epoch) : void 0;
  const regionFilter = params.region && params.region !== "ALL" ? params.region : null;
  const roleFilter = params.role && params.role !== "ALL" ? params.role : null;
  const limit = Math.min(Math.max(params.limit ?? 60, 1), 500);
  const offset = Math.max(params.offset ?? 0, 0);
  const list = FIGURES_INDEX.list;
  const keys = FIGURES_INDEX.searchKeys;
  const exactHits = [];
  const restHits = [];
  let total = 0;
  for (let i = 0; i < list.length; i += 1) {
    const f = list[i];
    if (regionFilter && f.region !== regionFilter) continue;
    if (roleFilter && f.role !== roleFilter) continue;
    if (epochObj && !yearMatchesEpoch(f.birthYear, f.deathYear, epochObj)) continue;
    if (terms.length > 0) {
      const hay = keys[i];
      let ok = true;
      for (let t = 0; t < terms.length; t += 1) {
        if (!hay.includes(terms[t])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      total += 1;
      if (foldText(f.name).startsWith(qFold)) {
        exactHits.push(f);
      } else if (restHits.length < offset + limit + 60) {
        restHits.push(f);
      }
    } else {
      if (total >= offset && restHits.length < limit) {
        restHits.push(f);
      }
      total += 1;
    }
  }
  const items = terms.length > 0 ? [...exactHits, ...restHits].slice(offset, offset + limit) : restHits;
  return {
    items,
    total,
    roles: FIGURES_INDEX.roles,
    regions: FIGURES_INDEX.regions
  };
}
function getChronosCivilizations(params) {
  const qFold = params.q ? foldText(params.q.trim()) : "";
  const terms = qFold ? qFold.split(/\s+/).filter(Boolean) : [];
  const epochObj = params.epoch ? CHRONOS_EPOCHS.find((e) => e.id === params.epoch) : void 0;
  const regionFilter = params.region && params.region !== "ALL" ? params.region : null;
  const limit = Math.min(Math.max(params.limit ?? 120, 1), 400);
  const offset = Math.max(params.offset ?? 0, 0);
  const list = CIVS_INDEX.list;
  const keys = CIVS_INDEX.searchKeys;
  const exactHits = [];
  const restHits = [];
  let total = 0;
  for (let i = 0; i < list.length; i += 1) {
    const c = list[i];
    if (regionFilter && c.region !== regionFilter) continue;
    if (epochObj && !yearMatchesEpoch(c.startYear, c.endYear, epochObj)) continue;
    if (terms.length > 0) {
      const hay = keys[i];
      let ok = true;
      for (let t = 0; t < terms.length; t += 1) {
        if (!hay.includes(terms[t])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      total += 1;
      if (foldText(c.name).startsWith(qFold)) {
        exactHits.push(c);
      } else if (restHits.length < offset + limit + 60) {
        restHits.push(c);
      }
    } else {
      if (total >= offset && restHits.length < limit) {
        restHits.push(c);
      }
      total += 1;
    }
  }
  const items = terms.length > 0 ? [...exactHits, ...restHits].slice(offset, offset + limit) : restHits;
  return {
    items,
    total,
    regions: CIVS_INDEX.regions
  };
}
function getTimelineSnapshot(year) {
  const safeYear = Math.max(-15e3, Math.min(2026, Math.round(year)));
  const activeEpoch = CHRONOS_EPOCHS.find((e) => safeYear >= e.startYear && safeYear <= e.endYear) ?? CHRONOS_EPOCHS[0];
  const activeCivilizations = [];
  let civilizationsTotal = 0;
  for (const c of CIVS_INDEX.list) {
    if (safeYear >= c.startYear && safeYear <= c.endYear) {
      civilizationsTotal += 1;
      if (activeCivilizations.length < 150) activeCivilizations.push(c);
    }
  }
  const activeFigures = [];
  let figuresTotal = 0;
  for (const f of FIGURES_INDEX.list) {
    if (safeYear >= f.birthYear - 15 && safeYear <= f.deathYear + 15) {
      figuresTotal += 1;
      if (activeFigures.length < 120) activeFigures.push(f);
    }
  }
  return {
    year: safeYear,
    epoch: activeEpoch,
    epochs: CHRONOS_EPOCHS,
    civilizations: activeCivilizations,
    civilizationsTotal,
    figures: activeFigures,
    figuresTotal
  };
}
var WIKI_UA2 = "HeritageAR-GlobalAtlas/2.0 (https://heritagear.local)";
function stripHtmlTags(raw) {
  return raw.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}
async function searchWikiLive(query, lang = "tr", limit = 8) {
  const clean = query.trim().slice(0, 140);
  if (clean.length < 2) return [];
  const wikiLang = getWikiLang(lang);
  const cacheKey = `ws:${wikiLang}:${limit}:${clean.toLowerCase()}`;
  const cached = wikiSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < WIKI_TTL_MS) return cached.items;
  const queryLang = async (l) => {
    try {
      const url = `https://${l}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(clean)}&srlimit=${limit}&format=json&origin=*`;
      const res = await fetch(url, {
        headers: { "User-Agent": WIKI_UA2, Accept: "application/json" },
        signal: AbortSignal.timeout(3e3)
      });
      if (!res.ok) return [];
      const json = await res.json();
      return (json.query?.search ?? []).map((s) => ({
        title: s.title,
        snippet: stripHtmlTags(s.snippet ?? ""),
        url: `https://${l}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/\s+/g, "_"))}`,
        lang: l
      }));
    } catch {
      return [];
    }
  };
  let items;
  if (wikiLang === "en") {
    items = await queryLang("en");
  } else {
    const [primary, enHits] = await Promise.all([queryLang(wikiLang), queryLang("en")]);
    const seenTitles = new Set(primary.map((h) => h.title.toLowerCase()));
    items = [...primary];
    for (const h of enHits) {
      if (items.length >= limit) break;
      if (!seenTitles.has(h.title.toLowerCase())) {
        items.push(h);
        seenTitles.add(h.title.toLowerCase());
      }
    }
  }
  const enTitles = items.filter((i) => i.lang === "en").map((i) => i.title);
  const localTitles = items.filter((i) => i.lang !== "en").map((i) => i.title);
  const [enThumbs, localThumbs] = await Promise.all([
    resolveWikiThumbnailsBatch(enTitles, "en"),
    resolveWikiThumbnailsBatch(localTitles, wikiLang)
  ]);
  items = dedupeThumbnails(
    items.map((h) => ({
      ...h,
      thumbnailUrl: (h.lang === "en" ? enThumbs.get(h.title) : localThumbs.get(h.title)) ?? null
    }))
  );
  setBoundedCache(wikiSearchCache, cacheKey, { at: Date.now(), items });
  return items;
}
async function resolveWikiThumbnailsBatch(titles, lang = "en") {
  const result = /* @__PURE__ */ new Map();
  const cleanList = [...new Set(titles.map((t) => t.trim()).filter((t) => t.length >= 2))];
  if (cleanList.length === 0) return result;
  const wikiLang = getWikiLang(lang);
  const now = Date.now();
  const missing = [];
  for (const t of cleanList) {
    const key = `${wikiLang}:${t.toLowerCase()}`;
    const hit = wikiThumbCache.get(key);
    if (hit && now - hit.at < WIKI_THUMB_TTL_MS) {
      if (hit.url) result.set(t, hit.url);
    } else {
      missing.push(t);
    }
  }
  if (missing.length === 0 || process.env.NODE_ENV === "test") {
    return result;
  }
  const chunks = [];
  for (let i = 0; i < missing.length; i += 45) {
    chunks.push(missing.slice(i, i + 45));
  }
  await Promise.allSettled(
    chunks.map(async (chunk) => {
      try {
        const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=480&pilicense=any&redirects=1&format=json&origin=*&titles=${encodeURIComponent(chunk.join("|"))}`;
        const res = await fetch(url, {
          headers: { "User-Agent": WIKI_UA2, Accept: "application/json" },
          signal: AbortSignal.timeout(2200)
        });
        if (!res.ok) return;
        const json = await res.json();
        const normMap = /* @__PURE__ */ new Map();
        for (const n of json.query?.normalized ?? []) normMap.set(n.from, n.to);
        const redirMap = /* @__PURE__ */ new Map();
        for (const r of json.query?.redirects ?? []) redirMap.set(r.from, r.to);
        const titleToThumb = /* @__PURE__ */ new Map();
        for (const page of Object.values(json.query?.pages ?? {})) {
          if (page.title && page.thumbnail?.source) {
            titleToThumb.set(page.title, page.thumbnail.source);
          }
        }
        for (const orig of chunk) {
          let cur = normMap.get(orig) ?? orig;
          for (let step = 0; step < 3; step += 1) {
            const next = redirMap.get(cur);
            if (!next) break;
            cur = next;
          }
          const src = titleToThumb.get(cur) ?? titleToThumb.get(orig) ?? null;
          if (wikiThumbCache.size >= WIKI_THUMB_CACHE_MAX) {
            const oldest = wikiThumbCache.keys().next().value;
            if (oldest !== void 0) wikiThumbCache.delete(oldest);
          }
          wikiThumbCache.set(`${wikiLang}:${orig.toLowerCase()}`, { at: Date.now(), url: src });
          if (src) result.set(orig, src);
        }
      } catch {
      }
    })
  );
  return result;
}
async function fetchChronosWikiSummary(title, lang = "tr") {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;
  const wikiLang = getWikiLang(lang);
  const cacheKey = `${wikiLang}:${cleanTitle.toLowerCase()}`;
  const cached = wikiCache.get(cacheKey);
  if (cached && Date.now() - cached.at < WIKI_TTL_MS) return cached.data;
  const tryLang = async (l, t) => {
    try {
      const apiUrl = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/\s+/g, "_"))}`;
      const res = await fetch(apiUrl, {
        headers: { "User-Agent": WIKI_UA2, Accept: "application/json" },
        signal: AbortSignal.timeout(3e3)
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (!json.extract || json.type === "disambiguation") return null;
      return {
        title: json.title ?? t,
        extract: json.extract,
        thumbnailUrl: json.originalimage?.source ?? json.thumbnail?.source ?? null,
        url: json.content_urls?.desktop?.page ?? null,
        lang: l
      };
    } catch {
      return null;
    }
  };
  let data = null;
  if (wikiLang === "en") {
    data = await tryLang("en", cleanTitle);
  } else {
    const [primary, fallbackEn] = await Promise.all([
      tryLang(wikiLang, cleanTitle),
      tryLang("en", cleanTitle)
    ]);
    data = primary ?? fallbackEn;
  }
  if (!data) {
    const hits = await searchWikiLive(cleanTitle, wikiLang, 3);
    if (hits.length > 0) {
      data = await tryLang(hits[0].lang, hits[0].title);
    }
  }
  setBoundedCache(wikiCache, cacheKey, { at: Date.now(), data });
  return data;
}
async function runPrimeResearch(rawQuery, lang, store) {
  const started = Date.now();
  const q = rawQuery.trim().slice(0, 140);
  const qFold = foldText(q);
  const figRes = getChronosFigures({ q, limit: 24 });
  const civRes = getChronosCivilizations({ q, limit: 18 });
  const cityRes = listGlobalCities({ q, limit: 12 });
  const monumentSearch = store.searchLocations(q, {}, lang);
  const monuments = monumentSearch.results.slice(0, 12).map((r) => {
    const loc = store.locations.get(r.id);
    return store.getLocationSummary(loc, lang);
  });
  const cameras = store.getPublicCameras().filter((c) => foldText(`${c.name} ${c.publisher} ${c.category}`).includes(qFold)).slice(0, 12);
  const figTitles = figRes.items.map((f) => f.wikiTitle || f.name);
  const civTitles = civRes.items.map((c) => c.wikiTitle || c.name);
  const monumentThumbPairs = monuments.filter((m) => !m.thumbnailUrl).map((m) => {
    const loc = store.locations.get(m.id);
    const wikiPart = loc?.wikipediaUrl?.split("/wiki/")[1];
    const title = wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, " ") : m.officialName;
    return { id: m.id, title };
  });
  const [wikiPrimary, wikiRelated, batchThumbs] = await Promise.all([
    fetchChronosWikiSummary(q, lang),
    searchWikiLive(q, lang, 10),
    resolveWikiThumbnailsBatch(
      [...figTitles, ...civTitles, ...monumentThumbPairs.map((p) => p.title)],
      "en"
    )
  ]);
  const usedUrls = /* @__PURE__ */ new Set();
  if (wikiPrimary?.thumbnailUrl) {
    usedUrls.add(wikiPrimary.thumbnailUrl.trim());
  }
  const enrichedFigures = dedupeThumbnails(
    figRes.items.map((f) => ({
      ...f,
      thumbnailUrl: f.thumbnailUrl ?? batchThumbs.get((f.wikiTitle || f.name).trim()) ?? null
    })),
    usedUrls
  );
  const enrichedCivs = dedupeThumbnails(
    civRes.items.map((c) => ({
      ...c,
      thumbnailUrl: c.thumbnailUrl ?? batchThumbs.get((c.wikiTitle || c.name).trim()) ?? null
    })),
    usedUrls
  );
  const enrichedMonuments = dedupeThumbnails(
    monuments.map((m) => {
      if (m.thumbnailUrl) return m;
      const pair = monumentThumbPairs.find((p) => p.id === m.id);
      const resolved = pair ? batchThumbs.get(pair.title.trim()) ?? null : null;
      if (resolved) {
        const loc = store.locations.get(m.id);
        if (loc) loc.thumbnailUrl = resolved;
      }
      return { ...m, thumbnailUrl: resolved };
    }),
    usedUrls
  );
  const dedupedRelated = dedupeThumbnails(wikiRelated, usedUrls);
  const dedupedCameras = dedupeThumbnails(cameras, usedUrls);
  return {
    query: q,
    lang,
    tookMs: Date.now() - started,
    wikiPrimary,
    wikiRelated: dedupedRelated,
    figures: enrichedFigures,
    figuresTotal: figRes.total,
    civilizations: enrichedCivs,
    civilizationsTotal: civRes.total,
    monuments: enrichedMonuments,
    districts: cityRes.items,
    districtsTotal: cityRes.total,
    cameras: dedupedCameras
  };
}
var HUB_CATEGORY_TITLES = {
  "/categories": "Cabinet of curiosities",
  "/learn": "University of Bologna",
  "/games": "Royal Game of Ur",
  "/studio": "Vitruvian Man",
  "/passport": "World Heritage Site",
  "/voyages": "Marco Polo",
  "/curate": "Louvre",
  "/soundscape": "Ancient Theatre of Epidaurus",
  "/chronicle": "Gutenberg Bible",
  "/websites": "Plantin-Moretus Museum",
  "/figures": "Bust of Nefertiti",
  "/civilizations": "Persepolis",
  "/provinces": "Carta marina",
  "/scan": "Topographic map",
  "/eras": "Astrolabe",
  "/#collection": "Rosetta Stone",
  "/cameras": "Camera obscura",
  "/map": "Fra Mauro map",
  "/timeline": "Antikythera mechanism",
  "/solar-system": "Armillary sphere",
  "/monitor": "Printing press",
  "/quests": "Compass"
};
var HUB_TOPIC_TITLES = {
  architecture: "Fallingwater",
  battles: "Battle of Thermopylae",
  inventions: "Steam engine",
  mythology: "Pythia",
  capitals: "Samarkand",
  unesco: "Pompeii",
  "trade-routes": "Silk Road",
  philosophy: "The School of Athens",
  "art-movements": "The Starry Night",
  archaeology: "Tutankhamun"
};
var hubThumbsCache = null;
async function resolveHubThumbnails() {
  if (hubThumbsCache && Date.now() - hubThumbsCache.at < WIKI_THUMB_TTL_MS) {
    return hubThumbsCache;
  }
  const allTitles = [
    ...Object.values(HUB_CATEGORY_TITLES),
    ...Object.values(HUB_TOPIC_TITLES)
  ];
  const thumbMap = await resolveWikiThumbnailsBatch(allTitles, "en");
  const used = /* @__PURE__ */ new Set();
  const claimUnique = (title) => {
    const raw = thumbMap.get(title)?.trim() ?? null;
    if (!raw || used.has(raw)) return null;
    used.add(raw);
    return raw;
  };
  const categoryThumbs = {};
  for (const [route, title] of Object.entries(HUB_CATEGORY_TITLES)) {
    categoryThumbs[route] = claimUnique(title);
  }
  const topicThumbs = {};
  for (const [slug, title] of Object.entries(HUB_TOPIC_TITLES)) {
    topicThumbs[slug] = claimUnique(title);
  }
  const moduleRoutes = [
    "/learn",
    "/games",
    "/studio",
    "/passport",
    "/voyages",
    "/curate",
    "/soundscape",
    "/chronicle",
    "/websites",
    "/categories",
    "/figures",
    "/civilizations",
    "/provinces",
    "/eras",
    "/timeline",
    "/solar-system",
    "/monitor"
  ];
  const moduleThumbs = {};
  for (const route of moduleRoutes) {
    moduleThumbs[route] = categoryThumbs[route] ?? null;
  }
  const entry = {
    at: Date.now(),
    moduleThumbs,
    categoryThumbs,
    topicThumbs
  };
  if (process.env.NODE_ENV !== "test") {
    hubThumbsCache = entry;
  }
  return entry;
}
function decodeXmlEntities(raw) {
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function classifyRegion2(text) {
  const t = text.toLowerCase();
  if (/turkey|türkiye|istanbul|ankara|europe|eu |ukraine|france|germany|uk |britain|italy|spain|greece|poland/.test(t)) {
    return "Europe";
  }
  if (/gaza|israel|iran|iraq|syria|lebanon|saudi|egypt|jordan|yemen|middle east|qatar|uae/.test(t)) {
    return "MENA";
  }
  if (/china|japan|india|korea|pakistan|taiwan|asia|indonesia|vietnam|thailand|philippines/.test(t)) {
    return "Asia";
  }
  if (/usa|u\.s\.|america|canada|mexico|brazil|argentina|trump|biden|congress|peru|chile/.test(t)) {
    return "Americas";
  }
  if (/africa|sudan|kenya|nigeria|congo|ethiopia|ghana|morocco|south africa|somalia/.test(t)) {
    return "Africa";
  }
  return "Global";
}
var RSS_FEEDS = [
  { source: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { source: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { source: "DW World", url: "https://rss.dw.com/xml/rss-en-world" }
];
function extractRssImage(block) {
  const patterns = [
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  for (const re of patterns) {
    const m = block.match(re);
    if (!m) continue;
    const raw = m[1].replace(/&amp;/g, "&").trim();
    if (!/^https:\/\//i.test(raw)) continue;
    if (/bbc_news_120x60|logo|placeholder|1x1|pixel/i.test(raw)) continue;
    return raw;
  }
  return null;
}
function parseRssItems(xml, defaultSource) {
  const items = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  for (let i = 0; i < Math.min(blocks.length, 24); i += 1) {
    const b = blocks[i];
    const titleMatch = b.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = b.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch = b.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i);
    const dateMatch = b.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);
    const sourceMatch = b.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i);
    const rawTitle = titleMatch ? decodeXmlEntities(titleMatch[1]) : "";
    const link = linkMatch ? decodeXmlEntities(linkMatch[1]) : "";
    if (!rawTitle || !/^https:\/\//i.test(link)) continue;
    const source = sourceMatch ? decodeXmlEntities(sourceMatch[1]) || defaultSource : defaultSource;
    const title = sourceMatch ? rawTitle.replace(/\s+-\s+[^-]+$/, "").trim() || rawTitle : rawTitle;
    const rawSummary = descMatch ? decodeXmlEntities(descMatch[1]).slice(0, 260) : "";
    const summary = rawSummary === rawTitle ? "" : rawSummary;
    const publishedAt = dateMatch ? decodeXmlEntities(dateMatch[1]) : (/* @__PURE__ */ new Date()).toISOString();
    const thumbnailUrl = extractRssImage(b);
    items.push({
      id: `${source.toLowerCase().replace(/\s+/g, "-")}-${i}-${title.slice(0, 12).replace(/\W/g, "")}`,
      title,
      link,
      source,
      region: classifyRegion2(`${title} ${summary}`),
      publishedAt,
      summary,
      thumbnailUrl
    });
  }
  return items;
}
async function fetchWorldMonitorNews(params) {
  const lang = params.lang ?? "en";
  const cacheKey = lang;
  let entry = newsCacheByLang.get(cacheKey);
  if (!entry || Date.now() - entry.at > NEWS_TTL_MS) {
    const localizedFeed = lang !== "en" ? getGoogleNewsRssUrl(lang) : null;
    const feeds = localizedFeed ? [localizedFeed] : RSS_FEEDS;
    const fetchFeedList = async (list) => {
      const settled = await Promise.allSettled(
        list.map(async (feed) => {
          await assertSafeExternalUrl(feed.url);
          const res = await fetch(feed.url, {
            headers: { "User-Agent": "HeritageAR-WorldMonitor/2.0" },
            signal: AbortSignal.timeout(4500)
          });
          if (!res.ok) return [];
          const xml = await res.text();
          return parseRssItems(xml, feed.source);
        })
      );
      const combined2 = [];
      for (const s of settled) {
        if (s.status === "fulfilled") combined2.push(...s.value);
      }
      return dedupeThumbnails(combined2);
    };
    let combined = await fetchFeedList(feeds);
    let activeSources = feeds.map((f) => f.source);
    if (combined.length === 0 && localizedFeed) {
      combined = await fetchFeedList(RSS_FEEDS);
      activeSources = RSS_FEEDS.map((f) => f.source);
    }
    entry = { at: Date.now(), items: combined, sources: activeSources };
    newsCacheByLang.set(cacheKey, entry);
  }
  const qFold = params.q ? foldText(params.q.trim()) : "";
  const items = entry.items.filter((item) => {
    if (params.region && params.region !== "ALL" && item.region !== params.region) return false;
    if (qFold) {
      const hay = foldText(`${item.title} ${item.summary} ${item.source}`);
      if (!hay.includes(qFold)) return false;
    }
    return true;
  });
  return {
    items,
    total: items.length,
    sources: entry.sources,
    cachedAt: new Date(entry.at).toISOString()
  };
}

// server/services/assistant.ts
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "and",
  "for",
  "with",
  "about",
  "what",
  "when",
  "where",
  "who",
  "why",
  "how",
  "was",
  "were",
  "are",
  "is",
  "in",
  "on",
  "at",
  "of",
  "to",
  "from",
  "tell",
  "me",
  "this",
  "that",
  "does",
  "did",
  "can",
  "has",
  "have",
  "which",
  "many",
  "today",
  "latest",
  "news",
  "recent",
  "current",
  "now",
  "currently",
  "explain",
  "compare",
  "history",
  "nedir",
  "ne",
  "zaman",
  "nerede",
  "kim",
  "nasil",
  "nas\u0131l",
  "ve",
  "ile",
  "bir",
  "bu",
  "hakkinda"
]);
var ALLOWED_AI_HOSTS = /* @__PURE__ */ new Set([
  "text.pollinations.ai",
  "router.huggingface.co",
  "api.duckduckgo.com"
]);
var POLLINATIONS_ENDPOINT = "https://text.pollinations.ai/openai";
var HF_ROUTER_ENDPOINT = "https://router.huggingface.co/v1/chat/completions";
var HF_MODEL_MAP = {
  "hf-qwen": "Qwen/Qwen2.5-72B-Instruct",
  "hf-llama": "meta-llama/Llama-3.3-70B-Instruct"
};
var POLLINATIONS_MODEL_ALLOWLIST = /* @__PURE__ */ new Set([
  "openai-fast",
  "gpt-oss-20b",
  "gpt-oss",
  "ovh-reasoning",
  "mistral"
]);
var RESPONSE_CACHE_TTL_MS = 1e3 * 60 * 20;
var RESPONSE_CACHE_MAX = 250;
var responseCache = /* @__PURE__ */ new Map();
var providerCooldownUntil = /* @__PURE__ */ new Map();
function cacheKeyFor(question, lang, webSearch, locationId) {
  const normQ = normalizeTurkish(question).replace(/[^a-z0-9]+/g, " ").trim();
  return `${lang}|${webSearch ? 1 : 0}|${locationId ?? ""}|${normQ}`;
}
function getCachedAnswer(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > RESPONSE_CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry.answer;
}
function setCachedAnswer(key, answer) {
  if (responseCache.size >= RESPONSE_CACHE_MAX) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { answer, at: Date.now() });
}
function isCoolingDown(provider) {
  const until = providerCooldownUntil.get(provider) ?? 0;
  return Date.now() < until;
}
function markCooldown(provider, seconds = 45) {
  providerCooldownUntil.set(provider, Date.now() + Math.max(10, Math.min(180, seconds)) * 1e3);
}
function listAvailableAiModels() {
  const hasHfToken = Boolean(process.env.HF_TOKEN?.trim());
  return [
    {
      id: "auto",
      label: "Auto (Free AI + Live Web)",
      provider: hasHfToken ? "hf-router / pollinations" : "pollinations",
      tier: "keyless",
      available: true,
      description: "Automatically picks the fastest live model grounded in web & atlas sources."
    },
    {
      id: "openai-fast",
      label: "OpenAI Fast (Keyless)",
      provider: "pollinations",
      tier: "keyless",
      available: true,
      description: "Low-latency free chat model with zero API key required."
    },
    {
      id: "gpt-oss-20b",
      label: "GPT-OSS 20B (Keyless)",
      provider: "pollinations",
      tier: "keyless",
      available: true,
      description: "Open-weight reasoning and historical synthesis model."
    },
    {
      id: "gpt-oss",
      label: "GPT-OSS (Keyless)",
      provider: "pollinations",
      tier: "keyless",
      available: true,
      description: "Balanced open-weight assistant for deeper essays and comparisons."
    },
    {
      id: "ovh-reasoning",
      label: "OVH Reasoning (Keyless)",
      provider: "pollinations",
      tier: "keyless",
      available: true,
      description: "Step-by-step analytical model for timelines and architecture questions."
    },
    {
      id: "hf-qwen",
      label: hasHfToken ? "Qwen 2.5 72B (HF Router)" : "Qwen 2.5 72B (HF Token optional)",
      provider: "huggingface",
      tier: "hf-router",
      available: hasHfToken,
      description: hasHfToken ? "Direct Hugging Face Inference Router endpoint enabled on server." : "Uses server HF_TOKEN when configured; falls back automatically to free models."
    },
    {
      id: "hf-llama",
      label: hasHfToken ? "Llama 3.3 70B (HF Router)" : "Llama 3.3 70B (HF Token optional)",
      provider: "huggingface",
      tier: "hf-router",
      available: hasHfToken,
      description: hasHfToken ? "Direct Hugging Face Inference Router endpoint enabled on server." : "Uses server HF_TOKEN when configured; falls back automatically to free models."
    },
    {
      id: "extractive",
      label: "Verified Atlas Only (Offline)",
      provider: "local",
      tier: "local",
      available: true,
      description: "Strictly extracts passages from local HeritageAR records with zero network calls."
    }
  ];
}
function detectLanguage(question, explicit) {
  if (explicit) return explicit;
  if (/[\u0590-\u05FF]/.test(question)) return "he";
  if (/[\u0600-\u06FF]/.test(question)) {
    if (/[پچژگک]/.test(question)) return "fa";
    if (/[ٹڈڑںےھ]/.test(question)) return "ur";
    return "ar";
  }
  if (/[\u0900-\u097F]/.test(question)) return "hi";
  if (/[\u0E00-\u0E7F]/.test(question)) return "th";
  if (/[\u3040-\u30FF]/.test(question)) return "ja";
  if (/[\uAC00-\uD7AF]/.test(question)) return "ko";
  if (/[\u4E00-\u9FFF]/.test(question)) return "zh";
  if (/[\u0370-\u03FF]/.test(question)) return "el";
  if (/[\u0400-\u04FF]/.test(question)) {
    if (/[іїєґІЇЄҐ]/.test(question)) return "uk";
    return "ru";
  }
  if (/[ğüşöçıİĞÜŞÖÇ]|\b(nedir|nerede|zaman|cami|kale|saray|tarih|nasıl|bugün|güncel)\b/i.test(question)) {
    return "tr";
  }
  return "en";
}
function sanitizeHttpUrl(raw) {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
function stripHtmlTags2(raw) {
  return raw.replace(/<[^>]*>/g, " ").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}
function buildSearchKeywords(question) {
  return normalizeTurkish(question).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP_WORDS.has(w)).slice(0, 6);
}
function findNamedLocations(question, store) {
  const tokens = buildSearchKeywords(question);
  const candidateQueries = [question];
  for (let len = Math.min(4, tokens.length); len >= 1; len -= 1) {
    for (let i = 0; i <= tokens.length - len; i += 1) {
      candidateQueries.push(tokens.slice(i, i + len).join(" "));
    }
  }
  const scoreMap = /* @__PURE__ */ new Map();
  for (const q of candidateQueries.slice(0, 18)) {
    const res = store.searchLocations(q);
    for (const item of res.results.slice(0, 5)) {
      const prev = scoreMap.get(item.id) ?? 0;
      if (item.score > prev) scoreMap.set(item.id, item.score);
    }
  }
  const ranked = [...scoreMap.entries()].sort((a, b) => b[1] - a[1]).map(([id, score]) => ({ loc: store.locations.get(id), score })).filter((x) => Boolean(x.loc) && !x.loc.quarantine && x.score >= 58);
  const best = ranked[0]?.loc ?? null;
  const suggestions = ranked.slice(0, 3).map((r) => ({
    id: r.loc.id,
    slug: r.loc.slug,
    name: r.loc.officialName
  }));
  return { best, suggestions };
}
function extractPassages(loc, store, lang) {
  const trans = loc.translations[lang] ?? loc.translations.en;
  const passages = [
    {
      text: `${trans.name} (${loc.constructionDateText}, ${loc.city}): ${trans.description}`,
      sourceIds: loc.claims.map((c) => c.sourceId),
      label: "Overview"
    },
    {
      text: `Historical significance: ${trans.historicalSignificance}`,
      sourceIds: loc.claims.map((c) => c.sourceId),
      label: "Significance"
    },
    {
      text: `Present condition: ${loc.currentCondition}. Visitor note: ${loc.presentInfo.visitorInfo}`,
      sourceIds: [],
      label: "Present status"
    }
  ];
  for (const ev of loc.events) {
    passages.push({
      text: `${ev.title} (${ev.startYear ?? "?"}${ev.endYear && ev.endYear !== ev.startYear ? `\u2013${ev.endYear}` : ""}): ${ev.description} [verification: ${ev.verificationStatus}]`,
      sourceIds: [ev.sourceId],
      label: "Timeline"
    });
  }
  for (const cl of loc.claims) {
    if (cl.verificationStatus === "REJECTED") continue;
    passages.push({
      text: `${cl.text} [verification: ${cl.verificationStatus}]`,
      sourceIds: [cl.sourceId],
      label: "Claim"
    });
  }
  const allCitations = [];
  const seenUrls = /* @__PURE__ */ new Set();
  const addSource = (id) => {
    const s = store.sources.get(id);
    if (!s || seenUrls.has(s.id)) return;
    seenUrls.add(s.id);
    allCitations.push({
      label: s.title,
      url: sanitizeHttpUrl(s.url),
      sourceName: s.publisher,
      kind: "atlas"
    });
  };
  for (const p of passages) p.sourceIds.forEach(addSource);
  if (allCitations.length === 0 && loc.wikipediaUrl) {
    allCitations.push({
      label: loc.officialName,
      url: sanitizeHttpUrl(loc.wikipediaUrl),
      sourceName: "Wikipedia",
      kind: "web"
    });
  }
  return { passages, allCitations };
}
function getSafeWikiHost(lang) {
  const safeCode = /^[a-z]{2,3}$/.test(lang) ? lang : "en";
  return `${safeCode}.wikipedia.org`;
}
async function fetchWikiContext(query, lang) {
  const cleanQuery = query.trim().slice(0, 140);
  if (cleanQuery.length < 2) return [];
  const host = getSafeWikiHost(lang);
  const tryHosts = host === "en.wikipedia.org" ? [host] : [host, "en.wikipedia.org"];
  const snippets = [];
  for (const h of tryHosts) {
    if (snippets.length >= 3) break;
    try {
      const searchUrl = `https://${h}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&srlimit=3&utf8=1&format=json`;
      await assertSafeExternalUrl(searchUrl);
      const res = await fetch(searchUrl, {
        headers: { "User-Agent": "HeritageAR-Atlas/2.0 (Educational History Platform)" },
        signal: AbortSignal.timeout(4500)
      });
      if (!res.ok) continue;
      const data = await res.json();
      const hits = data.query?.search ?? [];
      for (const hit of hits.slice(0, 2)) {
        const title = hit.title?.trim();
        if (!title) continue;
        let text = stripHtmlTags2(hit.snippet ?? "");
        const pageUrl = `https://${h}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
        if (snippets.length === 0) {
          try {
            const sumUrl = `https://${h}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`;
            await assertSafeExternalUrl(sumUrl);
            const sRes = await fetch(sumUrl, {
              headers: { "User-Agent": "HeritageAR-Atlas/2.0 (Educational History Platform)" },
              signal: AbortSignal.timeout(3500)
            });
            if (sRes.ok) {
              const sData = await sRes.json();
              if (sData.extract && sData.extract.length > text.length) {
                text = sData.extract.slice(0, 520);
              }
            }
          } catch {
          }
        }
        if (text) {
          snippets.push({
            tag: `W${snippets.length + 1}`,
            label: title,
            text,
            url: sanitizeHttpUrl(pageUrl),
            sourceName: h === "en.wikipedia.org" ? "Wikipedia (EN)" : `Wikipedia (${lang.toUpperCase()})`,
            kind: "web"
          });
        }
      }
    } catch {
    }
  }
  return snippets;
}
async function fetchDuckDuckGoContext(query) {
  const cleanQuery = query.trim().slice(0, 120);
  if (cleanQuery.length < 2) return [];
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}&format=json&no_html=1&skip_disambig=1`;
  const parsed = await assertSafeExternalUrl(url);
  if (!ALLOWED_AI_HOSTS.has(parsed.hostname)) return [];
  try {
    const res = await fetch(parsed.toString(), {
      headers: { "User-Agent": "HeritageAR-Atlas/2.0" },
      signal: AbortSignal.timeout(4e3)
    });
    if (!res.ok) return [];
    const data = await res.json();
    const out = [];
    if (data.AbstractText && data.AbstractText.length > 20) {
      out.push({
        tag: "D1",
        label: data.Heading || cleanQuery,
        text: data.AbstractText.slice(0, 480),
        url: sanitizeHttpUrl(data.AbstractURL),
        sourceName: data.AbstractSource || "DuckDuckGo Instant Answer",
        kind: "web"
      });
    } else if (Array.isArray(data.RelatedTopics)) {
      const first = data.RelatedTopics.find((rt) => typeof rt.Text === "string" && rt.Text.length > 25);
      if (first?.Text) {
        out.push({
          tag: "D1",
          label: cleanQuery,
          text: first.Text.slice(0, 320),
          url: sanitizeHttpUrl(first.FirstURL),
          sourceName: "DuckDuckGo",
          kind: "web"
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}
async function fetchLiveNewsContext(question, lang) {
  try {
    const keywords = buildSearchKeywords(question);
    const isCurrentQuery = /\b(news|today|latest|recent|current|2025|2026|now|update|happening|bugün|güncel|haber|son|yeni)\b/i.test(question);
    const feed = await fetchWorldMonitorNews({ lang });
    if (!feed.items.length) return [];
    const matched = keywords.length ? feed.items.filter((item) => {
      const hay = normalizeTurkish(`${item.title} ${item.summary}`);
      return keywords.some((kw) => hay.includes(kw));
    }) : [];
    const pick = matched.length > 0 ? matched.slice(0, 3) : isCurrentQuery ? feed.items.slice(0, 3) : [];
    return pick.map((item, idx) => ({
      tag: `N${idx + 1}`,
      label: item.title,
      text: `${item.title} (${item.source}, ${item.publishedAt || "recent"}): ${item.summary}`.slice(0, 340),
      url: sanitizeHttpUrl(item.link),
      sourceName: item.source,
      kind: "news"
    }));
  } catch {
    return [];
  }
}
async function fetchLiveWebContext(question, lang) {
  const keywords = buildSearchKeywords(question);
  const compactQuery = keywords.length > 0 ? keywords.join(" ") : question.trim().slice(0, 80);
  const searchQueries = [compactQuery];
  const [wiki, ddg, news] = await Promise.all([
    fetchWikiContext(compactQuery, lang),
    fetchDuckDuckGoContext(compactQuery),
    fetchLiveNewsContext(question, lang)
  ]);
  const seenUrls = /* @__PURE__ */ new Set();
  const combined = [];
  for (const s of [...wiki, ...ddg, ...news]) {
    if (s.url && seenUrls.has(s.url)) continue;
    if (s.url) seenUrls.add(s.url);
    combined.push(s);
  }
  return { snippets: combined.slice(0, 6), searchQueries };
}
function buildFollowUpPrompts(question, loc, lang) {
  const topic = loc?.officialName ?? question.trim().slice(0, 40);
  if (lang === "tr") {
    return [
      `${topic} hakk\u0131nda \u015Fa\u015F\u0131rt\u0131c\u0131 bir mimari detay anlat`,
      `${topic} g\xFCn\xFCm\xFCzde nas\u0131l korunuyor ve son geli\u015Fmeler neler?`,
      `Beni ${topic} ile ilgili 3 soruluk mini teste tabi tut`
    ];
  }
  return [
    `Share a surprising architectural fact about ${topic}`,
    `What is the latest status or recent news about ${topic}?`,
    `Quiz me with 3 fun questions about ${topic}`
  ];
}
function buildExtractiveAnswer(loc, question, lang, store, webSnippets, searchQueries, groundedDate, extraUncertainty, suggestions = []) {
  if (loc) {
    const { passages, allCitations } = extractPassages(loc, store, lang);
    const keywords = buildSearchKeywords(question);
    const scored = passages.map((p, idx) => {
      const hay = normalizeTurkish(p.text);
      let hits = 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) hits += 1;
      }
      return { p, score: hits * 10 - idx * 0.1 };
    }).sort((a, b) => b.score - a.score);
    const selected = scored.some((s) => s.score > 0) ? scored.slice(0, 3).map((s) => s.p) : passages.slice(0, 2);
    const locDisplayName = loc.translations[lang]?.name ?? loc.officialName;
    const header = lang === "tr" ? `Kay\u0131tl\u0131 HeritageAR kaynaklar\u0131na g\xF6re (${locDisplayName}):` : `From verified HeritageAR records (${locDisplayName}):`;
    const citedIds = new Set(selected.flatMap((s) => s.sourceIds));
    let citations = [...citedIds].map((id) => store.sources.get(id)).filter((s) => Boolean(s)).map((s) => ({
      label: s.title,
      url: sanitizeHttpUrl(s.url),
      sourceName: s.publisher,
      kind: "atlas"
    }));
    if (citations.length === 0) citations = allCitations.slice(0, 3);
    const webSections = [];
    for (const ws of webSnippets.slice(0, 2)) {
      webSections.push(`[${ws.tag}] ${ws.label}: ${ws.text}`);
      citations.push({
        label: ws.label,
        url: ws.url,
        sourceName: ws.sourceName,
        kind: ws.kind
      });
    }
    const uncertainties = [];
    if (loc.verificationStatus !== "VERIFIED") {
      uncertainties.push(
        `Location record is marked ${loc.verificationStatus} (${loc.confidence} confidence). Verify key dates against cited references.`
      );
    }
    if (extraUncertainty) uncertainties.push(extraUncertainty);
    const bodyParts = [
      header,
      ...selected.map((s) => `${s.label}: ${s.text}`),
      ...webSections.length > 0 ? ["Live web context:", ...webSections] : [],
      lang === "tr" ? "Not: Bu yan\u0131t do\u011Frudan do\u011Frulanm\u0131\u015F ar\u015Fiv kay\u0131tlar\u0131ndan derlenmi\u015Ftir." : "Assembled directly from database records (extractive fallback mode, no external model called)."
    ];
    return {
      answer: bodyParts.join("\n\n"),
      mode: "extractive_fallback",
      provider: null,
      modelUsed: "extractive",
      webSourcesUsed: webSnippets.length,
      searchQueries,
      groundedDate,
      followUpPrompts: buildFollowUpPrompts(question, loc, lang),
      locationId: loc.id,
      locationName: loc.officialName,
      citations,
      uncertainties,
      suggestions,
      language: lang
    };
  }
  if (webSnippets.length > 0) {
    const citations = webSnippets.map((ws) => ({
      label: ws.label,
      url: ws.url,
      sourceName: ws.sourceName,
      kind: ws.kind
    }));
    const header = lang === "tr" ? `Canl\u0131 web ve ansiklopedi kaynaklar\u0131ndan derlenen g\xFCncel \xF6zet (${groundedDate}):` : `Grounded summary from live web & encyclopedia sources (${groundedDate}):`;
    return {
      answer: [
        header,
        ...webSnippets.slice(0, 3).map((ws) => `${ws.label} (${ws.sourceName}): ${ws.text}`),
        extraUncertainty || (lang === "tr" ? "Not: Haric\xEE yapay zek\xE2 modeli ge\xE7ici olarak yan\u0131t veremedi\u011Fi i\xE7in canl\u0131 web \xF6zetleri birle\u015Ftirildi." : "External chat model was briefly unavailable; assembled directly from live web search results.")
      ].join("\n\n"),
      mode: "extractive_fallback",
      provider: "web-search",
      modelUsed: "web-extractive",
      webSourcesUsed: webSnippets.length,
      searchQueries,
      groundedDate,
      followUpPrompts: buildFollowUpPrompts(question, null, lang),
      locationId: null,
      locationName: null,
      citations,
      uncertainties: extraUncertainty ? [extraUncertainty] : [],
      suggestions,
      language: lang
    };
  }
  return {
    answer: lang === "tr" ? "Bu soru i\xE7in e\u015Fle\u015Fen bir tarih\xEE kay\u0131t veya canl\u0131 web \xF6zeti bulunamad\u0131. Bir an\u0131t ad\u0131 yazarak (\xF6r. Ayasofya, Galata Kulesi, Kolezyum) tekrar deneyin." : "No matching historical location or live web snippet was found for this question. Try naming a site, figure, era, or topic directly (e.g., Hagia Sophia, Petra, or Leonardo da Vinci).",
    mode: "extractive_fallback",
    provider: null,
    modelUsed: "extractive",
    webSourcesUsed: 0,
    searchQueries,
    groundedDate,
    followUpPrompts: buildFollowUpPrompts("Hagia Sophia", null, lang),
    locationId: null,
    locationName: null,
    citations: [],
    uncertainties: extraUncertainty ? [extraUncertainty] : ["No matching record found in atlas or live web context."],
    suggestions: [...store.locations.values()].filter((l) => !l.quarantine).slice(0, 3).map((l) => ({ id: l.id, slug: l.slug, name: l.officialName })),
    language: lang
  };
}
function buildSystemPrompt(lang, groundedDate, atlasPassages, webSnippets) {
  const parts = [
    `You are the HeritageAR Guide \u2014 an energetic, accurate, crystal-clear history, architecture, culture, and world-knowledge educator.`,
    `Today's date is ${groundedDate}. Always answer strictly in language "${lang}".`,
    `Use the supplied Atlas passages [S#] and Live Web / News results [W#]/[D#]/[N#] below so your answer stays accurate and up to date.`,
    `Format cleanly with concise paragraphs and bullet points when helpful. Mention uncertainty honestly if something is disputed or outside the sources. Never fabricate URLs, dates, or quotes.`,
    `End with one brief, fun curiosity or learning prompt when natural so exploring feels rewarding.`
  ];
  if (atlasPassages.length > 0) {
    parts.push(`
Verified HeritageAR Atlas Context:
${atlasPassages.join("\n")}`);
  }
  if (webSnippets.length > 0) {
    parts.push(
      `
Live Web & News Search Context (retrieved ${groundedDate}):
${webSnippets.map((ws) => `[${ws.tag}] (${ws.sourceName}) ${ws.label}: ${ws.text}`).join("\n")}`
    );
  }
  return parts.join("\n");
}
async function callHfRouter(modelId, systemPrompt, messages) {
  const hfToken = process.env.HF_TOKEN?.trim();
  const hfModel = HF_MODEL_MAP[modelId] ?? HF_MODEL_MAP["hf-qwen"];
  if (!hfToken || !hfModel) return null;
  const url = await assertSafeExternalUrl(HF_ROUTER_ENDPOINT);
  if (!ALLOWED_AI_HOSTS.has(url.hostname)) return null;
  const res = await fetch(url.toString(), {
    method: "POST",
    signal: AbortSignal.timeout(18e3),
    headers: {
      Authorization: `Bearer ${hfToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: hfModel,
      temperature: 0.35,
      max_tokens: 650,
      messages: [{ role: "system", content: systemPrompt }, ...messages]
    })
  });
  if (!res.ok) throw new Error(`HF Router HTTP ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error("Empty HF Router response");
  return { text, model: data.model || hfModel };
}
async function callPollinationsKeyless(modelAlias, systemPrompt, messages) {
  if (isCoolingDown("pollinations")) {
    throw new Error("Pollinations temporarily cooling down");
  }
  const safeModel = POLLINATIONS_MODEL_ALLOWLIST.has(modelAlias) ? modelAlias : "openai-fast";
  const url = await assertSafeExternalUrl(POLLINATIONS_ENDPOINT);
  if (!ALLOWED_AI_HOSTS.has(url.hostname)) throw new Error("Blocked AI host");
  const res = await fetch(url.toString(), {
    method: "POST",
    signal: AbortSignal.timeout(18e3),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: safeModel,
      temperature: 0.42,
      max_tokens: 750,
      messages: [{ role: "system", content: systemPrompt }, ...messages]
    })
  });
  if (res.status === 402 || res.status === 429) {
    const bodyText = await res.text().catch(() => "");
    const match = bodyText.match(/after\s+(\d+)\s*s/i);
    markCooldown("pollinations", match ? Number(match[1]) + 2 : 45);
    throw new Error(`Keyless AI cooldown HTTP ${res.status}`);
  }
  if (!res.ok) throw new Error(`Keyless AI HTTP ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text) throw new Error("Empty keyless AI response");
  return { text, model: data.model || safeModel };
}
async function callConfiguredEnvProvider(systemPrompt, messages) {
  const provider = (process.env.AI_PROVIDER ?? "none").trim().toLowerCase();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (provider === "none" || provider === "test-offline" || !apiKey || !model) return null;
  const maxTokens = Math.min(1200, Math.max(120, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 650)));
  const timeoutMs = Math.min(25e3, Math.max(2e3, Number(process.env.AI_TIMEOUT_MS ?? 18e3)));
  if (provider === "openai-compatible") {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
    await assertSafeExternalUrl(`${baseUrl}/chat/completions`);
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: maxTokens,
        messages: [{ role: "system", content: systemPrompt }, ...messages]
      })
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) throw new Error("Empty AI response");
    return { text, provider, model };
  }
  if (provider === "anthropic") {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.anthropic.com").replace(/\/$/, "");
    await assertSafeExternalUrl(`${baseUrl}/v1/messages`);
    const res = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.3,
        system: systemPrompt,
        messages
      })
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = await res.json();
    const text = (data.content ?? []).filter((c) => c.type === "text" && typeof c.text === "string").map((c) => c.text).join("\n").trim();
    if (!text) throw new Error("Empty AI response");
    return { text, provider, model };
  }
  return null;
}
async function askAssistant(store, input) {
  const lang = detectLanguage(input.question, input.language);
  const groundedDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const requestedModel = (input.model ?? "auto").trim();
  const isTestOrOffline = process.env.NODE_ENV === "test" || process.env.AI_PROVIDER === "test-offline" || requestedModel === "extractive";
  let loc = null;
  let suggestions = [];
  if (input.locationId) {
    const found = store.findLocationByKey(input.locationId);
    if (found && !found.quarantine) loc = found;
  }
  if (!loc) {
    const res = findNamedLocations(input.question, store);
    loc = res.best;
    suggestions = res.suggestions;
  }
  if (isTestOrOffline) {
    return buildExtractiveAnswer(
      loc,
      input.question,
      lang,
      store,
      [],
      [],
      groundedDate,
      void 0,
      suggestions
    );
  }
  const shouldWebSearch = input.webSearch !== false;
  const cKey = cacheKeyFor(input.question, lang, shouldWebSearch, loc?.id ?? input.locationId ?? null);
  const cached = getCachedAnswer(cKey);
  if (cached && (!input.history || input.history.length === 0)) {
    return {
      ...cached,
      modelUsed: `${cached.modelUsed} (cached)`
    };
  }
  const { snippets: webSnippets, searchQueries } = shouldWebSearch ? await fetchLiveWebContext(input.question, lang) : { snippets: [], searchQueries: [] };
  const atlasExtracted = loc ? extractPassages(loc, store, lang) : { passages: [], allCitations: [] };
  const atlasPassages = atlasExtracted.passages.map((p, i) => `[S${i + 1}] ${p.label}: ${p.text}`);
  const systemPrompt = buildSystemPrompt(lang, groundedDate, atlasPassages, webSnippets);
  const messages = [
    ...(input.history ?? []).slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: input.question }
  ];
  const combinedCitations = [];
  const seenCitUrls = /* @__PURE__ */ new Set();
  const pushCit = (c) => {
    const key = c.url || `${c.sourceName}:${c.label}`;
    if (seenCitUrls.has(key)) return;
    seenCitUrls.add(key);
    combinedCitations.push(c);
  };
  atlasExtracted.allCitations.slice(0, 3).forEach(pushCit);
  webSnippets.forEach(
    (ws) => pushCit({ label: ws.label, url: ws.url, sourceName: ws.sourceName, kind: ws.kind })
  );
  try {
    const envRes = await callConfiguredEnvProvider(systemPrompt, messages);
    if (envRes) {
      return {
        answer: envRes.text,
        mode: "ai",
        provider: envRes.provider,
        modelUsed: envRes.model,
        webSourcesUsed: webSnippets.length,
        searchQueries,
        groundedDate,
        followUpPrompts: buildFollowUpPrompts(input.question, loc, lang),
        locationId: loc?.id ?? null,
        locationName: loc?.officialName ?? null,
        citations: combinedCitations.slice(0, 6),
        uncertainties: [],
        suggestions,
        language: lang
      };
    }
  } catch {
  }
  if (process.env.HF_TOKEN?.trim() && (requestedModel === "auto" || requestedModel.startsWith("hf-"))) {
    try {
      const hfRes = await callHfRouter(
        requestedModel === "auto" ? "hf-qwen" : requestedModel,
        systemPrompt,
        messages
      );
      if (hfRes) {
        return {
          answer: hfRes.text,
          mode: "ai",
          provider: "huggingface-router",
          modelUsed: hfRes.model,
          webSourcesUsed: webSnippets.length,
          searchQueries,
          groundedDate,
          followUpPrompts: buildFollowUpPrompts(input.question, loc, lang),
          locationId: loc?.id ?? null,
          locationName: loc?.officialName ?? null,
          citations: combinedCitations.slice(0, 6),
          uncertainties: [],
          suggestions,
          language: lang
        };
      }
    } catch {
    }
  }
  const candidateAliases = requestedModel !== "auto" && POLLINATIONS_MODEL_ALLOWLIST.has(requestedModel) ? [requestedModel, "openai-fast"] : ["openai-fast", "gpt-oss-20b"];
  for (const alias of [...new Set(candidateAliases)]) {
    if (isCoolingDown("pollinations")) break;
    try {
      const freeRes = await callPollinationsKeyless(alias, systemPrompt, messages);
      const ans = {
        answer: freeRes.text,
        mode: "ai",
        provider: "pollinations-keyless",
        modelUsed: freeRes.model,
        webSourcesUsed: webSnippets.length,
        searchQueries,
        groundedDate,
        followUpPrompts: buildFollowUpPrompts(input.question, loc, lang),
        locationId: loc?.id ?? null,
        locationName: loc?.officialName ?? null,
        citations: combinedCitations.slice(0, 6),
        uncertainties: [],
        suggestions,
        language: lang
      };
      setCachedAnswer(cKey, ans);
      return ans;
    } catch {
    }
  }
  const synth = buildExtractiveAnswer(
    loc,
    input.question,
    lang,
    store,
    webSnippets,
    searchQueries,
    groundedDate,
    "Live chat model is momentarily cooling down; synthesized thoroughly from verified atlas dossiers and live web search.",
    suggestions
  );
  if (synth.citations.length > 0 || (synth.webSourcesUsed ?? 0) > 0) {
    setCachedAnswer(cKey, synth);
  }
  return synth;
}

// src/data/websitesCatalog.ts
var WEBSITES_CATALOG = [
  // === 1–9: ENGINEERING & VAULTS ===
  {
    slug: "sinan-masonry-lab",
    category: "architecture",
    engine: "blueprint",
    title: "Sinan\u2019s Seismic Masonry Studio",
    tagline: "Test lead-damped pendentives and grand mosque dome thrust ratios.",
    essay: "Ottoman Chief Architect Mimar Sinan stabilized 27-meter domes above earthquake faults by flanking a central shell with semi-domes and hollow terracotta jar acoustics.",
    atlasQuery: "Suleymaniye Mosque",
    yearRange: "1550\u20131557 CE",
    themeAccent: "#38BDF8",
    artKind: "monument",
    spec: {
      spanMeters: 27,
      material: "Cut K\xFCfeki Limestone & Lead Sheets",
      hotspots: [
        { label: "Central Pier", detail: "Four elephant piers carry vertical thrust straight to bedrock." },
        { label: "Semi-Dome Skirt", detail: "Flanking half-domes dissipate outward hoop tension." },
        { label: "Pendentive Shell", detail: "Spherical triangles transition square bay to circular drum." }
      ]
    }
  },
  {
    slug: "pantheon-oculus-optics",
    category: "architecture",
    engine: "blueprint",
    title: "Pantheon Ocular Vault Press",
    tagline: "Inspect Rome\u2019s unreinforced coffered concrete hemisphere.",
    essay: "Roman engineers varied aggregate weight from heavy travertine at the base to volcanic pumice around the 8.9-meter open oculus ring.",
    atlasQuery: "Pantheon",
    yearRange: "125 CE",
    themeAccent: "#F59E0B",
    artKind: "monument",
    spec: {
      spanMeters: 43,
      material: "Graded Roman Pozzolana Concrete",
      hotspots: [
        { label: "Open Oculus", detail: "Compression ring eliminates dead load right at the crown." },
        { label: "Sunken Coffers", detail: "Five stepped rings shave structural weight without losing stiffness." },
        { label: "Step Rings", detail: "Seven external brick haunches brace lower lateral shear." }
      ]
    }
  },
  {
    slug: "nimes-aqueduct-hydraulics",
    category: "architecture",
    engine: "blueprint",
    title: "Pont du Gard Gradient Ledger",
    tagline: "Explore 50-kilometer Roman water channels sloped at 24 cm per km.",
    essay: "Roman surveyors leveled triple-tiered limestone arcades using chorobates water sights to keep spring water flowing under gravity for centuries.",
    atlasQuery: "Pont du Gard",
    yearRange: "40\u201360 CE",
    themeAccent: "#06B6D4",
    artKind: "monument",
    spec: {
      spanMeters: 49,
      material: "Dry-Fitted Yellow Molasse Ashlar",
      hotspots: [
        { label: "Specus Channel", detail: "Lined with hydraulic opus signinum plaster to stay watertight." },
        { label: "6-Ton Voussoirs", detail: "Precision wedged blocks lock without mortar." },
        { label: "Cutwater Piers", detail: "Triangular stone noses split seasonal Gardon floods." }
      ]
    }
  },
  {
    slug: "angkor-baray-hydrology",
    category: "architecture",
    engine: "blueprint",
    title: "Angkor Monsoon Reservoir Matrix",
    tagline: "Balance tropical canal embankments, laterite spillways, and rice basins.",
    essay: "Khmer hydraulic engineers transformed Angkor into the largest low-density urban complex of the medieval world through interconnected rectangular barays.",
    atlasQuery: "Angkor Wat",
    yearRange: "802\u20131431 CE",
    themeAccent: "#10B981",
    artKind: "civilization",
    spec: {
      spanMeters: 65,
      material: "Laterite Core & Dressed Sandstone",
      hotspots: [
        { label: "West Baray Dike", detail: "Holds 50 million cubic meters of monsoon runoff for dry-season irrigation." },
        { label: "Perimeter Moat", detail: "Stabilizes the high sandy water table beneath central temple towers." },
        { label: "Naga Causeway", detail: "Spans axial drainage channels in ceremonial symmetry." }
      ]
    }
  },
  {
    slug: "brunelleschi-herringbone-dome",
    category: "architecture",
    engine: "blueprint",
    title: "Duomo Herringbone Timberlessness",
    tagline: "Study Florence\u2019s self-supporting double brick shell without wooden centering.",
    essay: "Filippo Brunelleschi invented vertical spina di pesce brickwork courses that locked each rising ring before scaffolding could ever collapse.",
    atlasQuery: "Florence",
    yearRange: "1420\u20131436 CE",
    themeAccent: "#FB7185",
    artKind: "monument",
    spec: {
      spanMeters: 45,
      material: "Terracotta Brick & Pietra Forte Chain",
      hotspots: [
        { label: "Herringbone Bricks", detail: "Vertical keys bite into horizontal beds to halt inward sliding." },
        { label: "Inner / Outer Shell", detail: "Hollow cavity cuts weight by a third and hides maintenance stairs." },
        { label: "Chestnut Tension Chain", detail: "24 timber beams clamped with iron pins resist outward burst." }
      ]
    }
  },
  {
    slug: "machu-picchu-seismic-ashlar",
    category: "architecture",
    engine: "blueprint",
    title: "Inca Dancing Ashlar Simulator",
    tagline: "See how polygonal granite blocks settle back after Andean tremors.",
    essay: "Inca master masons shaped interlocking polyhedral walls with slightly battered inward slopes that dance briefly during earthquakes and lock back together.",
    atlasQuery: "Machu Picchu",
    yearRange: "1450 CE",
    themeAccent: "#A78BFA",
    artKind: "monument",
    spec: {
      spanMeters: 22,
      material: "Mortarless Andean Granite",
      hotspots: [
        { label: "L-Shaped Corner Locks", detail: "Steps carved across corners prevent vertical seam tearing." },
        { label: "13-Degree Batter", detail: "Inward taper shifts gravity toward the hill slope." },
        { label: "Sub-Terrace Gravel", detail: "Crushed granite drainage beds carry 1.8m annual rainfall safely away." }
      ]
    }
  },
  {
    slug: "petra-siq-flash-dams",
    category: "architecture",
    engine: "blueprint",
    title: "Nabataean Sandstone Cistern Atlas",
    tagline: "Map subterranean rock-cut pipes channeling desert flash floods.",
    essay: "By sealing terraced canyon basins and ceramic pipe conduits across Petra, the Nabataeans sustained vineyards and fountains deep in Jordan\u2019s rose desert.",
    atlasQuery: "Petra",
    yearRange: "300 BCE\u2013106 CE",
    themeAccent: "#F97316",
    artKind: "monument",
    spec: {
      spanMeters: 38,
      material: "Carved Sandstone & Terracotta Piping",
      hotspots: [
        { label: "Diversion Tunnel", detail: "88-meter bypass protects the Siq canyon from winter torrents." },
        { label: "Pressurized Clay Pipe", detail: "Socketed jars sealed with lime-ash mortar withstand head pressure." },
        { label: "Subsurface Cistern", detail: "Shaded rock reservoirs cut evaporation by over 90%." }
      ]
    }
  },
  {
    slug: "gotland-cog-shipyard",
    category: "architecture",
    engine: "blueprint",
    title: "Baltic Clinker Hull & Windlass",
    tagline: "Inspect overlapping oak strakes and sternpost rudders of the Hanseatic seas.",
    essay: "Flat-bottomed northern cogs combined high cargo capacity with shallow beaching versatility across Visby, L\xFCbeck, and Novgorod.",
    atlasQuery: "Baltic",
    yearRange: "1250\u20131450 CE",
    themeAccent: "#60A5FA",
    artKind: "district",
    spec: {
      spanMeters: 28,
      material: "Quarter-Sawn Baltic Oak & Pine Tar",
      hotspots: [
        { label: "Flush Bottom Strakes", detail: "Lets vessels sit upright on tidal harbor flats at low tide." },
        { label: "Sternpost Rudder", detail: "Centerline pintles outperform fragile side steering oars in swells." },
        { label: "Single Square Sail", detail: "Reef points adapt wind canvas swiftly in sudden squalls." }
      ]
    }
  },
  {
    slug: "yazd-qanat-windcatcher",
    category: "architecture",
    engine: "blueprint",
    title: "Persian Badgir & Qanat Cooling",
    tagline: "Pass desert breezes across underground snow-fed water channels.",
    essay: "Paired wind towers and deep qanat aqueducts dropped mudbrick indoor temperatures by 14\xB0C in Yazd without a single mechanical compressor.",
    atlasQuery: "Persepolis",
    yearRange: "500 BCE\u20131700 CE",
    themeAccent: "#34D399",
    artKind: "civilization",
    spec: {
      spanMeters: 34,
      material: "Sun-Baked Straw Mudbrick (Kahgel)",
      hotspots: [
        { label: "Multi-Directional Shaft", detail: "Captures cool high-altitude breeze from any azimuth." },
        { label: "Qanat Evaporative Well", detail: "Humidifies descending dry desert air above subterranean stream." },
        { label: "Thermal Dome Vent", detail: "Solar stack effect expels warm ceiling air at noon." }
      ]
    }
  },
  // === 10–17: SCHOLAR SALONS ===
  {
    slug: "baghdad-house-of-wisdom",
    category: "scholars",
    engine: "salon",
    title: "Bayt al-Hikma Translation Hall",
    tagline: "Step inside 9th-century Baghdad debates on algebra, optics, and astronomy.",
    essay: "Polylingual scholars in Abbasid Baghdad synthesized Greek geometry, Indian positional numerals, and Persian star tables into foundational mathematical treatises.",
    atlasQuery: "Al-Khwarizmi",
    yearRange: "786\u2013860 CE",
    themeAccent: "#FBBF24",
    artKind: "figure",
    spec: {
      theses: [
        {
          speaker: "Muhammad ibn Musa al-Khwarizmi",
          claim: "Every quadratic unknown can be balanced symmetrically into general algorithmic rules.",
          counterpoint: "Traditional surveyors still rely on problem-by-problem geometric diagrams."
        },
        {
          speaker: "Al-Kindi",
          claim: "Natural philosophy progresses only when rational proof tests inherited authorities.",
          counterpoint: "Strict literati warn against mixing foreign logic with established philology."
        },
        {
          speaker: "Banu Musa Brothers",
          claim: "Self-regulating pneumatic valves can play flutes and pour mixed fluids autonomously.",
          counterpoint: "Artisans ask whether automata hold civic utility beyond royal courts."
        }
      ]
    }
  },
  {
    slug: "alexandria-mouseion-scrolls",
    category: "scholars",
    engine: "salon",
    title: "Mouseion of Alexandria Commons",
    tagline: "Compare Eratosthenes\u2019 Earth circumference with Archimedes\u2019 lever proofs.",
    essay: "Funded by Ptolemaic patronage, scholars along Alexandria\u2019s harbor measured solar solstice angles in Syene and built pneumatic steam spheres.",
    atlasQuery: "Archimedes",
    yearRange: "295\u201348 BCE",
    themeAccent: "#38BDF8",
    artKind: "figure",
    spec: {
      theses: [
        {
          speaker: "Eratosthenes of Cyrene",
          claim: "A single solstice shadow angle and caravan pace suffice to gauge Earth\u2019s circumference.",
          counterpoint: "Skeptics doubt straight camel-pacing distances across Upper Egypt."
        },
        {
          speaker: "Hypatia of Alexandria",
          claim: "Conic sections and astrolabe stereographics unlock universal planetary tables.",
          counterpoint: "Factional civic unrest threatens secular mathematical schools."
        }
      ]
    }
  },
  {
    slug: "bologna-glossators-guild",
    category: "scholars",
    engine: "salon",
    title: "Bologna Universitas Guild",
    tagline: "Debate medieval student charters, civic law glosses, and disputation norms.",
    essay: "Founded in 1088, the student nations of Bologna hired their own professors and fined lecturers who skipped difficult legal passages.",
    atlasQuery: "University of Bologna",
    yearRange: "1088\u20131350 CE",
    themeAccent: "#F43F5E",
    artKind: "monument",
    spec: {
      theses: [
        {
          speaker: "Irnerius",
          claim: "Close textual glosses recover living Roman municipal order for growing Italian communes.",
          counterpoint: "Feudal magnates assert unwritten customary oaths over written Digest statutes."
        },
        {
          speaker: "Bettisia Gozzadini",
          claim: "Disputation honors belong to lucid legal reasoning regardless of civic gender customs.",
          counterpoint: "Conservatives demand closed clerical robes for public lectures."
        }
      ]
    }
  },
  {
    slug: "sankore-timbuktu-courtyard",
    category: "scholars",
    engine: "salon",
    title: "Timbuktu Manuscript Scriptorium",
    tagline: "Trace West African jurisprudence, Sahara star charts, and paper caravans.",
    essay: "Over 300,000 manuscripts circulated across Timbuktu\u2019s mudbrick courtyard libraries, valuing fine books above gold salt ingots in Songhai markets.",
    atlasQuery: "Mali Empire",
    yearRange: "1327\u20131591 CE",
    themeAccent: "#F59E0B",
    artKind: "civilization",
    spec: {
      theses: [
        {
          speaker: "Ahmad Baba al-Timbukti",
          claim: "Over 1,600 volumes preserve African historiography, ethics, and astronomy across the Sahel.",
          counterpoint: "Trans-Saharan paper supply delays compel dense marginal commentary inks."
        },
        {
          speaker: "Mahmud Kati",
          claim: "Askia\u2019s imperial reforms tie river-port tax records to literate judges in every town.",
          counterpoint: "Pastoral confederations negotiate seasonal independence along Niger bends."
        }
      ]
    }
  },
  {
    slug: "nalanda-monastic-colloquium",
    category: "scholars",
    engine: "salon",
    title: "Nalanda Nine-Story Debate Gate",
    tagline: "Enter the gatekeeper logic exam admitting travelers to ancient Bihar\u2019s university.",
    essay: "For seven centuries, scholars from Tibet, Java, China, and India debated Sanskrit grammar, medicine, and Buddhist epistemology under red-brick stupas.",
    atlasQuery: "Maurya Empire",
    yearRange: "427\u20131197 CE",
    themeAccent: "#FB923C",
    artKind: "civilization",
    spec: {
      theses: [
        {
          speaker: "Dharmakirti",
          claim: "Valid cognition rests strictly on direct perception and non-circular inference.",
          counterpoint: "Realist Nyaya logicians defend eternal universals beyond mental constructs."
        },
        {
          speaker: "Xuanzang",
          claim: "Standardized Sanskrit-to-Chinese lexicons harmonize cross-Himalayan scripture exchanges.",
          counterpoint: "Poetic nuances inevitably shift across distinct tonal languages."
        }
      ]
    }
  },
  {
    slug: "samarkand-ulugbek-seminar",
    category: "scholars",
    engine: "salon",
    title: "Registan Observatory Colleagues",
    tagline: "Join Ulugh Beg, Ali Qushji, and al-Kashi refining sine tables to nine decimals.",
    essay: "The Timurid Renaissance turned Samarkand into an instrument factory where royal patronage met trenchant trigonometry.",
    atlasQuery: "Ulugh Beg",
    yearRange: "1417\u20131449 CE",
    themeAccent: "#22D3EE",
    artKind: "figure",
    spec: {
      theses: [
        {
          speaker: "Ali Qushji",
          claim: "Astronomy does not depend on Aristotelian metaphysics; Earth\u2019s motion deserves empirical test.",
          counterpoint: "Traditional commentators hesitate to decouple celestial spheres from philosophy."
        },
        {
          speaker: "Jamshid al-Kashi",
          claim: "Iterative sexagesimal approximation yields 16 decimal digits of 2\u03C0 without flaw.",
          counterpoint: "Scribes demand parallel Indian decimal conversions for merchant clerks."
        }
      ]
    }
  },
  {
    slug: "florence-bottega-perspectiva",
    category: "scholars",
    engine: "salon",
    title: "Medici Optical Perspective Atelier",
    tagline: "Debate vanishing points, anatomical dissections, and oil glaze chemistry.",
    essay: "In Renaissance workshops, painting, bronze casting, military fortifications, and mirror optics formed a unified craft of measured observation.",
    atlasQuery: "Leonardo da Vinci",
    yearRange: "1465\u20131515 CE",
    themeAccent: "#E879F9",
    artKind: "figure",
    spec: {
      theses: [
        {
          speaker: "Leon Battista Alberti",
          claim: "A canvas is a transparent Euclidean plane intersecting visual rays toward one horizon point.",
          counterpoint: "High gothic masters prefer hierarchical gold leaf scale over optical depth."
        },
        {
          speaker: "Leonardo da Vinci",
          claim: "Water eddies and bird wing vortices obey comparable geometric force lines.",
          counterpoint: "Patrons press for completed altar commissions rather than notebook experiments."
        }
      ]
    }
  },
  {
    slug: "royal-society-candle-room",
    category: "scholars",
    engine: "salon",
    title: "Nullius in Verba Experiment Room",
    tagline: "Witness spring mechanics, air-pump bells, and compound flea microscopy.",
    essay: "Seventeenth-century natural philosophers traded secretive alchemy for witnessed public demonstrations and printed correspondence.",
    atlasQuery: "Isaac Newton",
    yearRange: "1660\u20131727 CE",
    themeAccent: "#818CF8",
    artKind: "figure",
    spec: {
      theses: [
        {
          speaker: "Robert Hooke",
          claim: "Microscopic lenses expose hidden cellular pores throughout ordinary cork and moss.",
          counterpoint: "Optical chromatic aberration sparks dispute over artifact fringes."
        },
        {
          speaker: "Robert Boyle",
          claim: "Published failures teach experimentalists as much as triumphant air-pump vacuum trials.",
          counterpoint: "Aristotelian scholars still argue nature inherently abhors a void."
        }
      ]
    }
  },
  // === 18–25: PIGMENTS & ATELIER ===
  {
    slug: "badakhshan-lapis-guild",
    category: "pigments",
    engine: "pigment",
    title: "Badakhshan Ultramarine Mills",
    tagline: "Extract pure blue lazurite crystals using wax-pine resin kneading.",
    essay: "Raw Afghan lapis turned dull gray if ground bluntly; Venetian color-men kneaded crushed stone in wax dough inside lye water to draw out pure ultramarine.",
    atlasQuery: "Herat",
    yearRange: "1200\u20131600 CE",
    themeAccent: "#2563EB",
    artKind: "district",
    spec: {
      swatches: [
        { name: "Ultramarine Ash", hex: "#4B77BE", origin: "Second extraction wash" },
        { name: "Pure Lazurite", hex: "#1D4ED8", origin: "Badakhshan Mine, Afghanistan" },
        { name: "Gilded Saffron Binder", hex: "#EAB308", origin: "Egg tempera glaze" }
      ]
    }
  },
  {
    slug: "iznik-quartz-fritware",
    category: "pigments",
    engine: "pigment",
    title: "Iznik Coral Red Kiln Palette",
    tagline: "Mix white quartz slip, cobalt oxides, and relief Armenian bole glaze.",
    essay: "Sixteenth-century Iznik master potters perfected an opaque iron-oxide tomato red that stood slightly proud beneath crystal lead glaze.",
    atlasQuery: "Istanbul",
    yearRange: "1555\u20131620 CE",
    themeAccent: "#EF4444",
    artKind: "monument",
    spec: {
      swatches: [
        { name: "Armenian Bole Red", hex: "#DC2626", origin: "Kiln relief slip" },
        { name: "Turquoise Copper", hex: "#0D9488", origin: "Anatolian copper slag" },
        { name: "Cobalt Underglaze", hex: "#1E3A8A", origin: "Kashan import pigment" }
      ]
    }
  },
  {
    slug: "tyrian-murex-vats",
    category: "pigments",
    engine: "pigment",
    title: "Phoenician Murex Dye Vats",
    tagline: "Combine sea-snail hypobranchial secretions with sunlit wool mordants.",
    essay: "Twelve thousand Murex brandaris shells yielded scarcely 1.5 grams of fast imperial purple dye that grew brighter rather than fading in Mediterranean sun.",
    atlasQuery: "Phoenicia",
    yearRange: "1200 BCE\u2013300 CE",
    themeAccent: "#9333EA",
    artKind: "civilization",
    spec: {
      swatches: [
        { name: "Imperial Tyrian", hex: "#7E22CE", origin: "Sunlit Murex trunculus" },
        { name: "Byssus Sea Silk", hex: "#D97706", origin: "Golden mussel fiber" },
        { name: "Cretan Lichen Pink", hex: "#EC4899", origin: "Orchil rock moss" }
      ]
    }
  },
  {
    slug: "fayum-encaustic-wax",
    category: "pigments",
    engine: "pigment",
    title: "Fayum Beeswax Portrait Kit",
    tagline: "Blend hot Punic beeswax with red ochre and Egyptian Frit blue.",
    essay: "Greco-Egyptian panel painters used heated bronze cauteria to fuse luminous, lifelike wax portraits onto oasis cedar wood planks.",
    atlasQuery: "Egypt",
    yearRange: "50 BCE\u2013250 CE",
    themeAccent: "#D97706",
    artKind: "civilization",
    spec: {
      swatches: [
        { name: "Egyptian Blue Frit", hex: "#0284C7", origin: "First synthetic pigment (3000 BCE)" },
        { name: "Sinopia Earth Red", hex: "#B45309", origin: "Iron oxide quarry" },
        { name: "Bleached Punic Wax", hex: "#FEF3C7", origin: "Sun-boiled beeswax binder" }
      ]
    }
  },
  {
    slug: "mughal-miniature-mineral-box",
    category: "pigments",
    engine: "pigment",
    title: "Agra Miniature Gilding Tray",
    tagline: "Crush malachite, cochineal lac, and shell gold with acacia gum arabic.",
    essay: "Court artists burnished layered mineral pigments using smooth agate stones so jewel-bright manuscripts gleamed under palace lamps.",
    atlasQuery: "Taj Mahal",
    yearRange: "1556\u20131658 CE",
    themeAccent: "#10B981",
    artKind: "monument",
    spec: {
      swatches: [
        { name: "Indian Yellow (Peori)", hex: "#FACC15", origin: "Traditional luminous glaze" },
        { name: "Verdigris Emerald", hex: "#059669", origin: "Ground malachite stone" },
        { name: "Kermes Crimson", hex: "#BE123C", origin: "Resin lac scale dye" }
      ]
    }
  },
  {
    slug: "edo-ukiyo-woodblock-inks",
    category: "pigments",
    engine: "pigment",
    title: "Edo Woodblock Pigment Press",
    tagline: "Layer fugitive dayflower blue, Prussian bero-ai, and cherry-wood keyblocks.",
    essay: "Hokusai and Hiroshige revolutionized 19th-century Edo prints when synthetic Prussian blue arrived via Nagasaki Dutch traders.",
    atlasQuery: "Kyoto",
    yearRange: "1765\u20131860 CE",
    themeAccent: "#0EA5E9",
    artKind: "district",
    spec: {
      swatches: [
        { name: "Bero-Ai Indigo", hex: "#0369A1", origin: "Imported Berlin Blue" },
        { name: "Beni Safflower", hex: "#E11D48", origin: "Fermented Benibana petal" },
        { name: "Sumi Pine Soot", hex: "#1E293B", origin: "Aged lampblack inkstick" }
      ]
    }
  },
  {
    slug: "maya-paliguarskite-blue",
    category: "pigments",
    engine: "pigment",
    title: "Chichen Maya Blue Crucible",
    tagline: "Bake indigo leaves inside palygorskite clay lattices against acid decay.",
    essay: "Mesoamerican chemists cooked plant indigo into microporous needle-clay, forging a turquoise pigment practically immune to rain or solvents for 1,200 years.",
    atlasQuery: "Chichen Itza",
    yearRange: "600\u20131500 CE",
    themeAccent: "#06B6D4",
    artKind: "monument",
    spec: {
      swatches: [
        { name: "Maya Clay Indigo", hex: "#0891B2", origin: "Ticul palygorskite fusion" },
        { name: "Cinnabar Vermilion", hex: "#DC2626", origin: "Quicksilver ore mercury sulfide" },
        { name: "Copal Smoke Amber", hex: "#92400E", origin: "Sacred pine tree resin" }
      ]
    }
  },
  {
    slug: "kells-vellum-gall-ink",
    category: "pigments",
    engine: "pigment",
    title: "Insular Oak-Gall & Orpiment Bench",
    tagline: "Grind yellow arsenic-gold, woad indigo, and fermented oak-gall iron ink.",
    essay: "Monastic scribes balanced razor-trimmed goose quills across calfskin vellum using iron-sulfate gall ink that bit permanently into parchment pores.",
    atlasQuery: "Dublin",
    yearRange: "700\u2013850 CE",
    themeAccent: "#CA8A04",
    artKind: "district",
    spec: {
      swatches: [
        { name: "Orpiment Gold", hex: "#EAB308", origin: "Golden mineral sulfide" },
        { name: "Caledonian Woad", hex: "#2563EB", origin: "Fermented Isatis leaf" },
        { name: "Aged Iron-Gall", hex: "#451A03", origin: "Wasp oak-gall + copperas" }
      ]
    }
  },
  // === 26–33: SCRIPTS & CIPHERS ===
  {
    slug: "babylonian-base60-tablet",
    category: "scripts",
    engine: "script",
    title: "Babylonian Base-60 Wet Clay Lab",
    tagline: "Translate modern numbers into positional sexagesimal wedges.",
    essay: "Mesopotamian astronomers bequeathed humanity 60-minute hours and 360-degree circles through a sleek two-symbol reed stylus positional system.",
    atlasQuery: "Babylon",
    yearRange: "1900\u2013539 BCE",
    themeAccent: "#F59E0B",
    artKind: "civilization",
    spec: { scriptMode: "babylonian", sampleInput: "142" }
  },
  {
    slug: "roman-lapidary-chisel",
    category: "scripts",
    engine: "script",
    title: "Trajan Epigraphy & Numerals Forge",
    tagline: "Compute subtractive Roman numerals for triumphal arch dedications.",
    essay: "Monumental Roman inscriptions omitted lowercase cursives, pairing V-cut shadow serifs with compact additive/subtractive calendar dates.",
    atlasQuery: "Colosseum",
    yearRange: "100 BCE\u2013400 CE",
    themeAccent: "#E11D48",
    artKind: "monument",
    spec: { scriptMode: "roman", sampleInput: "1453" }
  },
  {
    slug: "cusco-quipu-knot-ledger",
    category: "scripts",
    engine: "script",
    title: "Cusco Quipu Cotton Knot Encoder",
    tagline: "Encode decimal census quantities into twisted alpaca and cotton knot tiers.",
    essay: "Without alphabetical ink, Tawantinsuyu khipukamayuq record-keepers tracked llamas, maize tribute, and military levies in dyed knotted cords.",
    atlasQuery: "Cusco",
    yearRange: "1400\u20131532 CE",
    themeAccent: "#34D399",
    artKind: "district",
    spec: { scriptMode: "quipu", sampleInput: "248" }
  },
  {
    slug: "rosetta-elder-futhark-cipher",
    category: "scripts",
    engine: "script",
    title: "Elder Futhark Stone Stave Translator",
    tagline: "Transliterate names into crisp angular Norse-Germanic woodcarving runes.",
    essay: "Designed deliberately without horizontal grain-splitting strokes, runic staves adapted naturally to beech staves, bog silver, and granite monoliths.",
    atlasQuery: "Oslo",
    yearRange: "150\u2013800 CE",
    themeAccent: "#38BDF8",
    artKind: "district",
    spec: { scriptMode: "runic", sampleInput: "HERITAGE" }
  },
  {
    slug: "plimpton-322-trig-studio",
    category: "scripts",
    engine: "script",
    title: "Plimpton 322 Clay Trigonometry",
    tagline: "Encode exact right-triangle ratios in Old Babylonian base-60 columns.",
    essay: "Dating a millennium before Pythagoras, clay tablet Plimpton 322 catalogues clean Pythagorean triples via sexagesimal reciprocals without irrational roots.",
    atlasQuery: "Mesopotamia",
    yearRange: "1800 BCE",
    themeAccent: "#FBBF24",
    artKind: "civilization",
    spec: { scriptMode: "babylonian", sampleInput: "360" }
  },
  {
    slug: "pompeii-tavern-wax-ledger",
    category: "scripts",
    engine: "script",
    title: "Pompeii Archival Date Stamper",
    tagline: "Convert modern dates & inventory values into Roman Imperial numerals.",
    essay: "Carbonized wax tablets recovered from Pompeii\u2019s houses still preserve bankers\u2019 auction receipts inked with bone styluses.",
    atlasQuery: "Pompeii",
    yearRange: "79 CE",
    themeAccent: "#FB7185",
    artKind: "monument",
    spec: { scriptMode: "roman", sampleInput: "2026" }
  },
  {
    slug: "ollantaytambo-census-string",
    category: "scripts",
    engine: "script",
    title: "Sacred Valley Tribute Knots",
    tagline: "Translate storage silo counts into triple-knot decimal pendant cords.",
    essay: "Storehouse accountants balanced imperial storehouses stretching across 4,000 kilometers of Qhapaq \xD1an mountain highways.",
    atlasQuery: "Inca Empire",
    yearRange: "1438\u20131533 CE",
    themeAccent: "#10B981",
    artKind: "civilization",
    spec: { scriptMode: "quipu", sampleInput: "735" }
  },
  {
    slug: "jelling-harald-runestone",
    category: "scripts",
    engine: "script",
    title: "Jelling Carvers Workshop",
    tagline: "Engrave digital salutations into Scandinavian runic letterforms.",
    essay: "Twisting sea-serpent bands wrapped royal runestones proclaiming bridges built and alliances forged across coastal fjords.",
    atlasQuery: "Copenhagen",
    yearRange: "965 CE",
    themeAccent: "#60A5FA",
    artKind: "district",
    spec: { scriptMode: "runic", sampleInput: "ATLAS" }
  },
  // === 34–41: TRADE & VOYAGES ===
  {
    slug: "sogdian-caravan-exchange",
    category: "trade",
    engine: "trade",
    title: "Sogdian Chang\u2019an-Samarkand Manifest",
    tagline: "Balance bolt silk, raw musk, and blown Roman glass across Pamir passes.",
    essay: "Sogdian merchant letters preserved near Dunhuang reveal complex family credit networks underwriting four-year trans-Asian camel convoys.",
    atlasQuery: "Silk Road",
    yearRange: "300\u2013800 CE",
    themeAccent: "#F59E0B",
    artKind: "civilization",
    spec: {
      goods: [
        { name: "Mulberry Silk Bolts", baseSilver: 45, unitKg: 4 },
        { name: "Kashmir Saffron", baseSilver: 95, unitKg: 1 },
        { name: "Syrian Blown Glass", baseSilver: 60, unitKg: 3 }
      ]
    }
  },
  {
    slug: "venetian-arsenal-galley-deck",
    category: "trade",
    engine: "trade",
    title: "Venetian Muda Convoy Ledger",
    tagline: "Plan spice and alum tonnage for state-auctioned Mediterranean galleys.",
    essay: "Inside the Venice Arsenal, assembly-line shipwrights armed standardized merchant galleys sailing yearly convoys toward Alexandria and Constantinople.",
    atlasQuery: "Venice",
    yearRange: "1300\u20131550 CE",
    themeAccent: "#38BDF8",
    artKind: "district",
    spec: {
      goods: [
        { name: "Malabar Black Pepper", baseSilver: 85, unitKg: 2 },
        { name: "Chios Mastic Resin", baseSilver: 55, unitKg: 2 },
        { name: "Phocaea Loom Alum", baseSilver: 30, unitKg: 8 }
      ]
    }
  },
  {
    slug: "kilwa-monsoon-dhow-harbor",
    category: "trade",
    engine: "trade",
    title: "Kilwa Swahili Dhow Monsoon Desk",
    tagline: "Chart gold dust, porcelain, and cowrie manifests on seasonal Indian Ocean winds.",
    essay: "Northeast winter monsoons pushed teak dhows south from Aden to Kilwa Kisiwani before summer winds carried cargo swiftly home.",
    atlasQuery: "Zanzibar",
    yearRange: "1000\u20131500 CE",
    themeAccent: "#10B981",
    artKind: "district",
    spec: {
      goods: [
        { name: "Longquan Celadon Ware", baseSilver: 70, unitKg: 5 },
        { name: "Monomotapa Gold Thread", baseSilver: 140, unitKg: 1 },
        { name: "Dhofar Frankincense", baseSilver: 50, unitKg: 3 }
      ]
    }
  },
  {
    slug: "malacca-spice-strait-toll",
    category: "trade",
    engine: "trade",
    title: "Malacca Harbor Polyglot Guild",
    tagline: "Manage Banda nutmeg, Sumatran camphor, and Ming porcelain harbor tariffs.",
    essay: "Eighty-four spoken tongues met on Malacca\u2019s bridges where Malay harbor masters coordinated Gujaratis, Javanese, Fujianese, and Ryukyu pilots.",
    atlasQuery: "Malacca",
    yearRange: "1400\u20131511 CE",
    themeAccent: "#22D3EE",
    artKind: "district",
    spec: {
      goods: [
        { name: "Moluccan Whole Cloves", baseSilver: 110, unitKg: 1 },
        { name: "Banda Mace & Nutmeg", baseSilver: 125, unitKg: 1 },
        { name: "Jingdezhen Blue Bowls", baseSilver: 65, unitKg: 4 }
      ]
    }
  },
  {
    slug: "nile-grain-barque-registry",
    category: "trade",
    engine: "trade",
    title: "Ptolemaic Nile Grain Barge Log",
    tagline: "Load annual Alexandrian wheat barges along flooding Nilometer marks.",
    essay: "Stone Nilometers at Elephantine predicted harvest surplus before wheat fleets departed Alexandria across the Aegean.",
    atlasQuery: "Alexandria",
    yearRange: "250 BCE\u2013150 CE",
    themeAccent: "#FBBF24",
    artKind: "district",
    spec: {
      goods: [
        { name: "Delta Emmer Wheat", baseSilver: 22, unitKg: 12 },
        { name: "Nile Papyrus Rolls", baseSilver: 48, unitKg: 2 },
        { name: "Nubian Ebony Logs", baseSilver: 90, unitKg: 6 }
      ]
    }
  },
  {
    slug: "novgorod-amber-fur-ledger",
    category: "trade",
    engine: "trade",
    title: "Novgorod River Birchbark Market",
    tagline: "Calculate Baltic amber, beeswax barrels, and sable pelts bound for Bruges.",
    essay: "Hundreds of ordinary birchbark letters show medieval Novgorod citizens settling debts, loans, and river freight by letter across Eurasia.",
    atlasQuery: "Novgorod",
    yearRange: "1100\u20131478 CE",
    themeAccent: "#A78BFA",
    artKind: "district",
    spec: {
      goods: [
        { name: "Forest Wax Cakes", baseSilver: 38, unitKg: 7 },
        { name: "Arctic Sable Pelts", baseSilver: 130, unitKg: 1 },
        { name: "Samland Raw Amber", baseSilver: 78, unitKg: 2 }
      ]
    }
  },
  {
    slug: "taghaza-saharan-salt-train",
    category: "trade",
    engine: "trade",
    title: "Saharan Salt & Kola Caravan Desk",
    tagline: "Trade quarry salt slabs pound-for-pound against southern forest kola nuts.",
    essay: "Camel trains up to 12,000 animals strong linked Taghaza rock-salt mines to Timbuktu, Gao, and the Akans\u2019 alluvial goldfields.",
    atlasQuery: "Timbuktu",
    yearRange: "900\u20131590 CE",
    themeAccent: "#F97316",
    artKind: "district",
    spec: {
      goods: [
        { name: "Taghaza Rock Salt Slab", baseSilver: 52, unitKg: 15 },
        { name: "Forest Kola Pods", baseSilver: 40, unitKg: 4 },
        { name: "Beaten Brass Basins", baseSilver: 68, unitKg: 5 }
      ]
    }
  },
  {
    slug: "chola-coromandel-fleet",
    category: "trade",
    engine: "trade",
    title: "Chola Bay of Bengal Guild",
    tagline: "Outlay Tamil temple bronze statues, warhorses, and Indonesian sandalwood.",
    essay: "Merchant guilds like the Ayyavole 500 raised royal stone inscriptions from Sumatra to Sri Lanka defending maritime trade autonomy.",
    atlasQuery: "Brihadisvara Temple",
    yearRange: "985\u20131279 CE",
    themeAccent: "#EC4899",
    artKind: "monument",
    spec: {
      goods: [
        { name: "Chola Lost-Wax Bronze", baseSilver: 115, unitKg: 9 },
        { name: "Coromandel Muslin", baseSilver: 58, unitKg: 2 },
        { name: "Timor Sandalwood", baseSilver: 72, unitKg: 4 }
      ]
    }
  },
  // === 42–50: ACOUSTICS & SKIES ===
  {
    slug: "epidaurus-limestone-octave",
    category: "acoustics-skies",
    engine: "organ",
    title: "Epidaurus Theatre Resonance Keys",
    tagline: "Hear pure Pythagorean fifths modeled against 14,000 terraced stone seats.",
    essay: "Corrugated limestone seat rows act as an acoustic high-pass filter, damping low crowd murmur while carrying crisp vocal harmonics up 60 meters.",
    atlasQuery: "Epidauros",
    yearRange: "340 BCE",
    themeAccent: "#38BDF8",
    artKind: "monument",
    spec: {
      rt60: "1.1s Crisp Trap",
      freqs: [
        { note: "Hypate E3", hz: 164.81 },
        { note: "Parhypate F3", hz: 174.61 },
        { note: "Lichanos G3", hz: 196 },
        { note: "Mese A3", hz: 220 },
        { note: "Paramese B3", hz: 246.94 },
        { note: "Nete E4", hz: 329.63 }
      ]
    }
  },
  {
    slug: "anatolian-hicaz-makam-synth",
    category: "acoustics-skies",
    engine: "organ",
    title: "Ottoman Dar\xFC\u015F\u015Fifa Music Therapy",
    tagline: "Play modal pentachord drones used inside Edirne\u2019s 15th-century courtyards.",
    essay: "Seljuk and Ottoman healing complexes paired splashing courtyard fountains with Rast, Rehavi, and Hicaz instrumental ensembles for acoustic calm.",
    atlasQuery: "Edirne",
    yearRange: "1488 CE",
    themeAccent: "#2DD4BF",
    artKind: "district",
    spec: {
      rt60: "2.4s Courtyard Stone",
      freqs: [
        { note: "D\xFCg\xE2h A3", hz: 220 },
        { note: "Dik K\xFCrdi Bb", hz: 235.5 },
        { note: "Nim Hicaz C#", hz: 278.4 },
        { note: "Neva D4", hz: 293.66 },
        { note: "H\xFCseyni E4", hz: 329.63 },
        { note: "Gerdaniye G4", hz: 392 }
      ]
    }
  },
  {
    slug: "stonehenge-bluestone-ring",
    category: "acoustics-skies",
    engine: "organ",
    title: "Salisbury Sarsen Sound Chamber",
    tagline: "Trigger ringing Preseli dolerite and sarsen lintel standing waves.",
    essay: "Welsh Preseli spotted dolerites produce clear metallic lithophone tones when tapped, echoing softly inside the concentric stone ring.",
    atlasQuery: "Stonehenge",
    yearRange: "2500 BCE",
    themeAccent: "#A78BFA",
    artKind: "monument",
    spec: {
      rt60: "0.6s Open-Sky Reflect",
      freqs: [
        { note: "Sarsen Drone G2", hz: 98 },
        { note: "Bluestone I", hz: 261.63 },
        { note: "Bluestone II", hz: 293.66 },
        { note: "Bluestone III", hz: 349.23 },
        { note: "Lintel Harmonic", hz: 523.25 }
      ]
    }
  },
  {
    slug: "hagia-sophia-marble-echo",
    category: "acoustics-skies",
    engine: "organ",
    title: "Hagia Sophia Pendentive Reverb",
    tagline: "Test choral intervals beneath a 55-meter Byzantine dome acoustic canopy.",
    essay: "Modern acoustic sweeps of Hagia Sophia reveal an 11-second reverberation decay tail at low frequencies that wraps single voices in choral shimmer.",
    atlasQuery: "Hagia Sophia",
    yearRange: "537 CE",
    themeAccent: "#FBBF24",
    artKind: "monument",
    spec: {
      rt60: "11.4s Vaulted Tail",
      freqs: [
        { note: "Byzantine Ison C3", hz: 130.81 },
        { note: "Pa D3", hz: 146.83 },
        { note: "Vou E3", hz: 164.81 },
        { note: "Ga F3", hz: 174.61 },
        { note: "Di G3", hz: 196 },
        { note: "Ke A3", hz: 220 }
      ]
    }
  },
  {
    slug: "jaipur-jantar-mantar-gnomon",
    category: "acoustics-skies",
    engine: "cosmos",
    title: "Samrat Yantra Equinoctial Dial",
    tagline: "Simulate India\u2019s 27-meter marble gnomon casting 2-second solar readings.",
    essay: "Maharaja Jai Singh II built giant masonry sundials across Jaipur so shadow fringes move one millimeter every second along calibrated quadrants.",
    atlasQuery: "Jaipur",
    yearRange: "1734 CE",
    themeAccent: "#F97316",
    artKind: "district",
    spec: { latitude: 26.92, observatoryCity: "Jaipur, India" }
  },
  {
    slug: "maragheh-tusi-observatory",
    category: "acoustics-skies",
    engine: "cosmos",
    title: "Maragheh Brass Meridian Arc",
    tagline: "Track solar noon elevations calculated by Nasir al-Din al-Tusi\u2019s team.",
    essay: "Rising in 1259 in northwestern Iran, Maragheh hosted astronomers from Damascus to China refining the Tusi-couple geometric planetary theorems.",
    atlasQuery: "Nasir al-Din al-Tusi",
    yearRange: "1259 CE",
    themeAccent: "#38BDF8",
    artKind: "figure",
    spec: { latitude: 37.38, observatoryCity: "Maragheh, Iran" }
  },
  {
    slug: "chichen-equinox-serpent",
    category: "acoustics-skies",
    engine: "cosmos",
    title: "El Castillo Equinox Shadow Projector",
    tagline: "Adjust solar declination and hour angle along Yucat\xE1n\u2019s stepped pyramid.",
    essay: "Twice every year at spring and autumn equinoxes, seven triangles of sunlight link with carved stone plumed-serpent heads at the balustrade base.",
    atlasQuery: "Chichen Itza",
    yearRange: "1050 CE",
    themeAccent: "#10B981",
    artKind: "monument",
    spec: { latitude: 20.68, observatoryCity: "Yucat\xE1n, Mexico" }
  },
  {
    slug: "uraniborg-tycho-quadrant",
    category: "acoustics-skies",
    engine: "cosmos",
    title: "Hven Island Brass Sextant Almanac",
    tagline: "Plot pre-telescopic naked-eye star altitudes across Scandinavian latitude 55\xB0N.",
    essay: "On wind-swept Ven island, Tycho Brahe achieved 1-arcminute star precision that later allowed Johannes Kepler to uncover elliptical planetary orbits.",
    atlasQuery: "Tycho Brahe",
    yearRange: "1576\u20131597 CE",
    themeAccent: "#818CF8",
    artKind: "figure",
    spec: { latitude: 55.9, observatoryCity: "Hven Island, \xD8resund" }
  },
  {
    slug: "machu-intihuatana-ridge-atlas",
    category: "acoustics-skies",
    engine: "atlas",
    title: "Andean Intihuatana Crest Station",
    tagline: "Survey high-altitude microclimates, agricultural terraces, and cloud-forest pass coordinates.",
    essay: "Perched 2,430 meters above the meandering Urubamba canyon, Machu Picchu bridges frozen glacier summits and warm Amazon foothills.",
    atlasQuery: "Machu Picchu",
    yearRange: "1450 CE",
    themeAccent: "#34D399",
    artKind: "monument",
    spec: {
      coords: { lat: -13.1631, lng: -72.545, elevM: 2430, climate: "Subtropical Highland Cloud Forest" }
    }
  }
];

// server/services/mediaResolver.ts
var NON_PHOTO_REGEX = /\b(svg|icon|logo|flag|coat[_ ]of[_ ]arms|arms[_ ]of|emblem|seal|map|plan|diagram|chart|graph|drawing|sketch|illustration|engraving|etching|woodcut|lithograph|caricature|cartoon|painting|fresco|miniature|manuscript|poster|stamp|signature|autograph|blueprint|layout|vector|schematic|cross[-_ ]section|elevation|watermark)\b/i;
var PHOTO_EXT_REGEX = /\.(jpe?g|png|webp)(\?|$)/i;
var commonsCache = /* @__PURE__ */ new Map();
var COMMONS_TTL_MS = 1e3 * 60 * 60 * 12;
var websiteThumbsCache = null;
var websiteThumbsPromise = null;
function isPhotorealisticUrl(url, title = "") {
  if (!url.startsWith("https://") && !url.startsWith("http://")) return false;
  if (/\.svg(\?|$)/i.test(url)) return false;
  if (!PHOTO_EXT_REGEX.test(url) && !url.includes("/thumb/")) return false;
  if (NON_PHOTO_REGEX.test(title) || NON_PHOTO_REGEX.test(url)) return false;
  return true;
}
async function searchWikimediaCommonsPhoto(query, excludeUrls) {
  const clean = query.trim().slice(0, 120);
  if (!clean) return null;
  const cacheKey = clean.toLowerCase();
  const cached = commonsCache.get(cacheKey);
  if (cached && Date.now() - cached.at < COMMONS_TTL_MS) {
    if (cached.url && !excludeUrls?.has(cached.url)) return cached.url;
    if (!cached.url) return null;
  }
  try {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `${clean} filetype:bitmap`
    )}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|dimensions&iiurlwidth=900&format=json`;
    await assertSafeExternalUrl(apiUrl);
    const res = await fetch(apiUrl, {
      headers: { "User-Agent": "HeritageAR-Atlas/2.0 (Photorealistic Media Resolver)" },
      signal: AbortSignal.timeout(6e3)
    });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    const candidates = [];
    for (const p of pages) {
      const title = p.title ?? "";
      const info = p.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !["image/jpeg", "image/png", "image/webp"].includes(info.mime)) continue;
      const w = info.width ?? 0;
      const h = info.height ?? 0;
      if (w > 0 && h > 0 && (w < 400 || h / w > 2.2)) continue;
      const chosen = info.thumburl || info.url;
      if (!chosen) continue;
      if (!isPhotorealisticUrl(chosen, title)) continue;
      candidates.push(chosen);
    }
    const first = candidates[0] ?? null;
    commonsCache.set(cacheKey, { url: first, at: Date.now() });
    for (const c of candidates) {
      if (!excludeUrls?.has(c)) return c;
    }
    return null;
  } catch {
    return null;
  }
}
async function resolveWebsitePhotorealisticThumbs() {
  const isSparse = websiteThumbsCache && Object.keys(websiteThumbsCache.map).length < Math.ceil(WEBSITES_CATALOG.length * 0.5);
  const ttl = isSparse ? 1e3 * 60 * 2 : COMMONS_TTL_MS;
  if (websiteThumbsCache && Date.now() - websiteThumbsCache.at < ttl) {
    return websiteThumbsCache.map;
  }
  if (websiteThumbsPromise) return websiteThumbsPromise;
  websiteThumbsPromise = (async () => {
    const result = {};
    const used = /* @__PURE__ */ new Set();
    const queue = [...WEBSITES_CATALOG];
    const concurrency = 2;
    const workers = Array.from({ length: concurrency }, async () => {
      while (queue.length > 0) {
        const site = queue.shift();
        if (!site) break;
        const primary = await searchWikimediaCommonsPhoto(site.atlasQuery, used);
        let chosen = primary;
        if (!chosen) {
          await new Promise((r) => setTimeout(r, 180));
          chosen = await searchWikimediaCommonsPhoto(`${site.title.split(" ")[0]} architecture monument`, used);
        }
        if (chosen && !used.has(chosen)) {
          used.add(chosen);
          result[site.slug] = chosen;
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    });
    await Promise.all(workers);
    websiteThumbsCache = { map: result, at: Date.now() };
    websiteThumbsPromise = null;
    return result;
  })();
  return websiteThumbsPromise;
}

// server/services/worldExplorer.ts
var USER_AGENT = process.env.WIKIDATA_USER_AGENT || "HeritageAR-GlobalAtlas/1.0 (https://heritagear.local)";
var cache = /* @__PURE__ */ new Map();
var TTL_MS = 15 * 60 * 1e3;
var GEOM_TTL_MS = 60 * 60 * 1e3;
function getCached(key) {
  const hit = cache.get(key);
  if (!hit || hit.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}
function setCached(key, data, ttl = TTL_MS) {
  if (cache.size > 1e3) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + ttl, data });
}
function weatherLabel(code) {
  if (code === 0) return "Clear sky";
  if (code === 1 || code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Misty / Fog";
  if (code >= 51 && code <= 57) return "Light drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Passing showers";
  if (code >= 95) return "Thunderstorm";
  return "Variable conditions";
}
async function safeJson(url, timeoutMs = 4500, init) {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        ...init?.headers ?? {}
      },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
async function fetchLiveWeather(lat, lng) {
  const roundedKey = `wx:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = getCached(roundedKey);
  if (cached) return cached;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,wind_speed_10m`;
  const data = await safeJson(url, 3800);
  if (!data?.current) return null;
  const c = data.current;
  const out = {
    temperatureC: Math.round(c.temperature_2m * 10) / 10,
    feelsLikeC: Math.round(c.apparent_temperature * 10) / 10,
    windKmh: Math.round(c.wind_speed_10m * 10) / 10,
    humidityPct: Math.round(c.relative_humidity_2m),
    cloudCoverPct: Math.round(c.cloud_cover),
    isDay: c.is_day === 1,
    weatherCode: c.weather_code,
    conditionLabel: weatherLabel(c.weather_code),
    observedAt: c.time
  };
  setCached(roundedKey, out);
  return out;
}
async function searchWikiBestTitle(query, wikiLang) {
  const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json&origin=*`;
  const data = await safeJson(url, 3500);
  return data?.query?.search?.[0]?.title ?? null;
}
async function fetchWikiSummary(title, lang, contextHint) {
  const wikiLang = lang || "en";
  const tryLang = async (l, t) => {
    const url = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/\s+/g, "_"))}`;
    const res2 = await safeJson(url, 3600);
    if (res2?.extract && res2.type !== "disambiguation") {
      return { ...res2, langUsed: l };
    }
    return null;
  };
  let res = await tryLang(wikiLang, title);
  if (res) return res;
  const searchTerm = contextHint ? `${title} ${contextHint}` : title;
  const bestPrimary = await searchWikiBestTitle(searchTerm, wikiLang);
  if (bestPrimary) {
    res = await tryLang(wikiLang, bestPrimary);
    if (res) return res;
  }
  if (wikiLang !== "en") {
    res = await tryLang("en", title);
    if (res) return res;
    const bestEn = await searchWikiBestTitle(searchTerm, "en");
    if (bestEn) {
      res = await tryLang("en", bestEn);
      if (res) return res;
    }
  }
  return null;
}
var SKIP_HEADINGS = /* @__PURE__ */ new Set([
  "kaynak\xE7a",
  "kaynaklar",
  "ayr\u0131ca bak\u0131n\u0131z",
  "d\u0131\u015F ba\u011Flant\u0131lar",
  "notlar",
  "dipnotlar",
  "galeri",
  "references",
  "see also",
  "external links",
  "notes",
  "further reading",
  "gallery",
  "bibliography",
  "citations",
  "\u0645\u0631\u0627\u062C\u0639",
  "\u0627\u0646\u0638\u0631 \u0623\u064A\u0636\u0627",
  "\u0648\u0635\u0644\u0627\u062A \u062E\u0627\u0631\u062C\u064A\u0629",
  "r\xE9f\xE9rences",
  "voir aussi",
  "liens externes",
  "notes et r\xE9f\xE9rences",
  "referencias",
  "v\xE9ase tambi\xE9n",
  "enlaces externos",
  "bibliograf\xEDa",
  "einzelnachweise",
  "siehe auch",
  "weblinks",
  "literatur",
  "note",
  "bibliografia",
  "voci correlate",
  "collegamenti esterni",
  "refer\xEAncias",
  "ver tamb\xE9m",
  "liga\xE7\xF5es externas",
  "\u043F\u0440\u0438\u043C\u0435\u0447\u0430\u043D\u0438\u044F",
  "\u0441\u043C. \u0442\u0430\u043A\u0436\u0435",
  "\u0441\u0441\u044B\u043B\u043A\u0438",
  "\u043B\u0438\u0442\u0435\u0440\u0430\u0442\u0443\u0440\u0430",
  "\u53C2\u8003\u6587\u732E",
  "\u5916\u90E8\u94FE\u63A5",
  "\u53C2\u89C1",
  "\u811A\u6CE8",
  "\u95A2\u9023\u9805\u76EE",
  "\u5916\u90E8\u30EA\u30F3\u30AF",
  "\uAC01\uC8FC",
  "\uAC19\uC774 \uBCF4\uAE30",
  "\uC678\uBD80 \uB9C1\uD06C",
  "\u0645\u0646\u0627\u0628\u0639",
  "\u062C\u0633\u062A\u0627\u0631\u0647\u0627\u06CC \u0648\u0627\u0628\u0633\u062A\u0647",
  "\u067E\u06CC\u0648\u0646\u062F \u0628\u0647 \u0628\u06CC\u0631\u0648\u0646",
  "referensi",
  "lihat pula",
  "pranala luar",
  "tham kh\u1EA3o",
  "xem th\xEAm",
  "li\xEAn k\u1EBFt ngo\xE0i",
  "referenties",
  "zie ook",
  "externe links",
  "przypisy",
  "zobacz te\u017C",
  "linki zewn\u0119trzne",
  "\u043F\u0440\u0438\u043C\u0456\u0442\u043A\u0438",
  "\u0434\u0438\u0432. \u0442\u0430\u043A\u043E\u0436",
  "\u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F",
  "\u03C0\u03B1\u03C1\u03B1\u03C0\u03BF\u03BC\u03C0\u03AD\u03C2",
  "\u03B4\u03B5\u03AF\u03C4\u03B5 \u03B5\u03C0\u03AF\u03C3\u03B7\u03C2",
  "\u03B5\u03BE\u03C9\u03C4\u03B5\u03C1\u03B9\u03BA\u03BF\u03AF \u03C3\u03CD\u03BD\u03B4\u03B5\u03C3\u03BC\u03BF\u03B9",
  "referenser",
  "se \xE4ven",
  "externa l\xE4nkar",
  "\u0E2D\u0E49\u0E32\u0E07\u0E2D\u0E34\u0E07",
  "\u0E14\u0E39\u0E40\u0E1E\u0E34\u0E48\u0E21",
  "\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E2D\u0E37\u0E48\u0E19",
  "\u05D4\u05E2\u05E8\u05D5\u05EA \u05E9\u05D5\u05DC\u05D9\u05D9\u05DD",
  "\u05E8\u05D0\u05D5 \u05D2\u05DD",
  "\u05E7\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD \u05D7\u05D9\u05E6\u05D5\u05E0\u05D9\u05D9\u05DD"
]);
function parseWikiSections(rawText) {
  const sections = [];
  const regex = /\n={2,3}\s*([^=\n]{2,80}?)\s*={2,3}\n/g;
  const parts = [];
  let match;
  while ((match = regex.exec(rawText)) !== null) {
    parts.push({
      heading: match[1].trim(),
      start: match.index + match[0].length,
      end: rawText.length
    });
  }
  for (let i = 0; i < parts.length; i += 1) {
    if (i + 1 < parts.length) {
      parts[i].end = rawText.lastIndexOf("\n=", parts[i + 1].start);
      if (parts[i].end < parts[i].start) parts[i].end = parts[i + 1].start;
    }
    const heading = parts[i].heading;
    if (SKIP_HEADINGS.has(heading.toLowerCase())) continue;
    const body = rawText.slice(parts[i].start, parts[i].end).replace(/={2,4}[^=\n]+={2,4}/g, "").replace(/\n{3,}/g, "\n\n").trim();
    if (body.length < 70) continue;
    sections.push({ heading, content: body.slice(0, 1800) });
    if (sections.length >= 8) break;
  }
  return sections;
}
function parseNumericClaim(claim) {
  if (!Array.isArray(claim) || claim.length === 0) return null;
  const first = claim[0];
  const amount = first?.mainsnak?.datavalue?.value?.amount;
  if (!amount) return null;
  const num2 = Number(amount);
  return Number.isFinite(num2) ? Math.round(num2 * 10) / 10 : null;
}
function parseInceptionClaim(claim) {
  if (!Array.isArray(claim) || claim.length === 0) return null;
  const first = claim[0];
  const t = first?.mainsnak?.datavalue?.value?.time;
  if (typeof t !== "string") return null;
  const m = t.match(/^([+-])(\d{1,5})-/);
  if (!m) return null;
  const year = Number(m[2]);
  if (!Number.isFinite(year) || year === 0) return null;
  return m[1] === "-" ? `M\xD6 ${year} / ${year} BCE` : String(year);
}
function parseWebsiteClaim(claim) {
  if (!Array.isArray(claim) || claim.length === 0) return null;
  const first = claim[0];
  const url = first?.mainsnak?.datavalue?.value;
  if (typeof url === "string" && /^https?:\/\//i.test(url)) return url;
  return null;
}
async function fetchWikidataFacts(qid) {
  if (!/^Q\d+$/.test(qid)) return null;
  const key = `wd:${qid}`;
  const cached = getCached(key);
  if (cached) return cached;
  const data = await safeJson(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, 3800);
  const claims = data?.entities?.[qid]?.claims;
  if (!claims) return null;
  const areaRaw = parseNumericClaim(claims.P2046);
  const out = {
    qid,
    population: parseNumericClaim(claims.P1082),
    elevationM: parseNumericClaim(claims.P2044),
    areaKm2: areaRaw !== null && areaRaw > 0 ? areaRaw : null,
    inceptionYear: parseInceptionClaim(claims.P571),
    website: parseWebsiteClaim(claims.P856)
  };
  setCached(key, out, GEOM_TTL_MS);
  return out;
}
async function fetchWikiLongArticle(title, wikiLang) {
  const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=extracts|pageprops&explaintext=true&exsectionformat=wiki&ppprop=wikibase_item&titles=${encodeURIComponent(title)}&format=json&origin=*`;
  const data = await safeJson(url, 5500);
  const pages = data?.query?.pages;
  if (!pages) return { extendedHistory: null, sections: [], facts: null };
  const first = Object.values(pages)[0];
  const raw = first?.extract?.trim() ?? "";
  const qid = first?.pageprops?.wikibase_item ?? null;
  const sections = raw ? parseWikiSections(raw) : [];
  const extendedHistory = sections.length > 0 ? null : raw ? raw.slice(0, 7500) : null;
  const facts = qid ? await fetchWikidataFacts(qid) : null;
  return { extendedHistory, sections, facts };
}
async function fetchWikiGeosearch(lat, lng, lang) {
  const wikiLang = lang || "en";
  const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat.toFixed(5)}|${lng.toFixed(5)}&gsradius=10000&gslimit=12&format=json&origin=*`;
  const geoRes = await safeJson(url, 4e3);
  let items = geoRes?.query?.geosearch ?? [];
  let usedLang = wikiLang;
  if (items.length < 4 && wikiLang !== "en") {
    const enRes = await safeJson(
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat.toFixed(5)}|${lng.toFixed(5)}&gsradius=10000&gslimit=12&format=json&origin=*`,
      4e3
    );
    if ((enRes?.query?.geosearch?.length ?? 0) > items.length) {
      items = enRes?.query?.geosearch ?? [];
      usedLang = "en";
    }
  }
  const top = items.slice(0, 9);
  const summaries = await Promise.all(
    top.map(async (item) => {
      const sUrl = `https://${usedLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(item.title.replace(/\s+/g, "_"))}`;
      return safeJson(sUrl, 2200);
    })
  );
  const seenThumbs = /* @__PURE__ */ new Set();
  return top.map((item, idx) => {
    const sum = summaries[idx];
    const rawThumb = sum?.originalimage?.source ?? sum?.thumbnail?.source ?? null;
    const cleanThumb = rawThumb && !seenThumbs.has(rawThumb) ? rawThumb : null;
    if (cleanThumb) seenThumbs.add(cleanThumb);
    return {
      pageId: item.pageid,
      title: sum?.title ?? item.title,
      distanceM: Math.round(item.dist),
      lat: item.lat,
      lng: item.lon,
      url: sum?.content_urls?.desktop?.page ?? `https://${usedLang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, "_"))}`,
      summary: sum?.extract ?? null,
      thumbnailUrl: cleanThumb
    };
  });
}
async function fetchMythologyEntries(placeName, country, lang) {
  const wikiLang = lang || "en";
  const primaryQueries = lang === "tr" ? [`${placeName} efsane mitoloji`, `${placeName} antik tarih`] : lang === "ar" ? [`${placeName} \u0623\u0633\u0637\u0648\u0631\u0629 \u062A\u0631\u0627\u062B \u062A\u0627\u0631\u064A\u062E`] : lang === "fr" ? [`${placeName} l\xE9gende mythologie histoire`] : lang === "es" ? [`${placeName} leyenda mitolog\xEDa historia`] : lang === "de" ? [`${placeName} Legende Mythologie Geschichte`] : lang === "ru" ? [`${placeName} \u043B\u0435\u0433\u0435\u043D\u0434\u0430 \u043C\u0438\u0444\u043E\u043B\u043E\u0433\u0438\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u044F`] : lang === "ja" ? [`${placeName} \u4F1D\u8AAC \u795E\u8A71 \u6B74\u53F2`] : lang === "zh" ? [`${placeName} \u4F20\u8BF4 \u795E\u8BDD \u5386\u53F2`] : [`${placeName} ${country ?? ""} mythology legend folklore`.trim(), `${placeName} ancient history legend`];
  let hits = [];
  let usedLang = wikiLang;
  for (const term of primaryQueries) {
    const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}&srlimit=6&format=json&origin=*`;
    const data = await safeJson(url, 3800);
    if ((data?.query?.search?.length ?? 0) > hits.length) {
      hits = data?.query?.search ?? [];
      usedLang = wikiLang;
    }
    if (hits.length >= 3) break;
  }
  if (hits.length < 3 && wikiLang !== "en") {
    const enData = await safeJson(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${placeName} ${country ?? ""} legend mythology history`)}&srlimit=6&format=json&origin=*`,
      3800
    );
    if ((enData?.query?.search?.length ?? 0) > hits.length) {
      hits = enData?.query?.search ?? [];
      usedLang = "en";
    }
  }
  return hits.slice(0, 6).map((h) => ({
    title: h.title,
    excerpt: h.snippet.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").trim(),
    sourceUrl: `https://${usedLang}.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/\s+/g, "_"))}`
  }));
}
async function resolvePlaceByCoords(lat, lng, lang = "en") {
  const key = `scan2:${lang}:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = getCached(key);
  if (cached) return cached;
  const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&zoom=14&addressdetails=1&accept-language=${lang}`;
  const [nom, weather, nearby] = await Promise.all([
    safeJson(nomUrl, 4500),
    fetchLiveWeather(lat, lng),
    fetchWikiGeosearch(lat, lng, lang)
  ]);
  const addr = nom?.address ?? {};
  const suburb = addr.suburb ?? addr.neighbourhood ?? addr.quarter ?? null;
  const district = addr.city_district ?? addr.district ?? addr.county ?? addr.town ?? addr.village ?? null;
  const city = addr.city ?? addr.municipality ?? addr.town ?? addr.state ?? addr.province ?? null;
  const state = addr.state ?? addr.province ?? addr.region ?? null;
  const country = addr.country ?? null;
  const placeName = nom?.name || suburb || district || city || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
  const searchTopic = district && city && district !== city ? district : city || placeName;
  const [wikiMain, mythology] = await Promise.all([
    fetchWikiSummary(searchTopic, lang, country),
    fetchMythologyEntries(searchTopic, country, lang)
  ]);
  const usedLang = wikiMain?.langUsed ?? (lang || "en");
  const article = wikiMain?.title ? await fetchWikiLongArticle(wikiMain.title, usedLang) : { extendedHistory: null, sections: [], facts: null };
  const mainThumb = wikiMain?.originalimage?.source ?? wikiMain?.thumbnail?.source ?? null;
  const dedupedNearby = nearby.map(
    (n) => n.thumbnailUrl && mainThumb && n.thumbnailUrl === mainThumb ? { ...n, thumbnailUrl: null } : n
  );
  const out = {
    query: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    displayName: nom?.display_name ?? [suburb, district, city, country].filter(Boolean).join(", ") ?? placeName,
    placeName,
    district,
    city,
    state,
    country,
    suburb,
    latitude: lat,
    longitude: lng,
    language: lang,
    summary: wikiMain?.extract ?? nearby[0]?.summary ?? null,
    extendedHistory: article.extendedHistory,
    sections: article.sections,
    facts: article.facts,
    thumbnailUrl: mainThumb,
    wikipediaUrl: wikiMain?.content_urls?.desktop?.page ?? nearby[0]?.url ?? null,
    weather,
    nearbySites: dedupedNearby,
    mythology,
    sources: [
      { name: "OpenStreetMap Nominatim", url: `https://www.openstreetmap.org/#map=14/${lat.toFixed(4)}/${lng.toFixed(4)}` },
      ...wikiMain?.content_urls?.desktop?.page ? [{ name: "Wikipedia Archive", url: wikiMain.content_urls.desktop.page }] : [],
      ...article.facts?.qid ? [{ name: `Wikidata (${article.facts.qid})`, url: `https://www.wikidata.org/wiki/${article.facts.qid}` }] : [],
      { name: "Open-Meteo Live Telemetry", url: "https://open-meteo.com/" }
    ],
    generatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  setCached(key, out);
  return out;
}
async function resolvePlaceByQuery(rawQuery, lang = "en") {
  const q = rawQuery.trim().slice(0, 140);
  if (q.length < 2) return null;
  const key = `resolve2:${lang}:${q.toLowerCase()}`;
  const cached = getCached(key);
  if (cached) return cached;
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&limit=1&addressdetails=1&accept-language=${lang}`;
  const hits = await safeJson(nomUrl, 4500);
  if (hits && hits.length > 0) {
    const h = hits[0];
    const lat = Number(h.lat);
    const lng = Number(h.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const addr = h.address ?? {};
      const [weather, nearby, wikiMain, mythology] = await Promise.all([
        fetchLiveWeather(lat, lng),
        fetchWikiGeosearch(lat, lng, lang),
        fetchWikiSummary(h.name || q, lang, addr.country ?? null),
        fetchMythologyEntries(h.name || q, addr.country ?? null, lang)
      ]);
      const usedLang = wikiMain?.langUsed ?? (lang || "en");
      const article = wikiMain?.title ? await fetchWikiLongArticle(wikiMain.title, usedLang) : { extendedHistory: null, sections: [], facts: null };
      const mainThumb = wikiMain?.originalimage?.source ?? wikiMain?.thumbnail?.source ?? null;
      const dedupedNearby = nearby.map(
        (n) => n.thumbnailUrl && mainThumb && n.thumbnailUrl === mainThumb ? { ...n, thumbnailUrl: null } : n
      );
      const out = {
        query: q,
        displayName: h.display_name,
        placeName: h.name || q,
        district: addr.city_district ?? addr.district ?? addr.county ?? addr.town ?? addr.village ?? null,
        city: addr.city ?? addr.municipality ?? addr.state ?? null,
        state: addr.state ?? addr.province ?? addr.region ?? null,
        country: addr.country ?? null,
        suburb: addr.suburb ?? addr.neighbourhood ?? null,
        latitude: lat,
        longitude: lng,
        language: lang,
        summary: wikiMain?.extract ?? nearby[0]?.summary ?? null,
        extendedHistory: article.extendedHistory,
        sections: article.sections,
        facts: article.facts,
        thumbnailUrl: mainThumb,
        wikipediaUrl: wikiMain?.content_urls?.desktop?.page ?? nearby[0]?.url ?? null,
        weather,
        nearbySites: dedupedNearby,
        mythology,
        sources: [
          { name: "OpenStreetMap Nominatim", url: `https://www.openstreetmap.org/#map=13/${lat.toFixed(4)}/${lng.toFixed(4)}` },
          ...wikiMain?.content_urls?.desktop?.page ? [{ name: "Wikipedia Archive", url: wikiMain.content_urls.desktop.page }] : [],
          ...article.facts?.qid ? [{ name: `Wikidata (${article.facts.qid})`, url: `https://www.wikidata.org/wiki/${article.facts.qid}` }] : [],
          { name: "Open-Meteo Live Telemetry", url: "https://open-meteo.com/" }
        ],
        generatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      setCached(key, out);
      return out;
    }
  }
  return null;
}
async function fetchDistrictGeometry(lat, lng) {
  const key = `geom:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = getCached(key);
  if (cached) return cached;
  const radiusM = 300;
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.max(Math.cos(lat * Math.PI / 180), 0.2));
  const south = (lat - dLat).toFixed(5);
  const west = (lng - dLng).toFixed(5);
  const north = (lat + dLat).toFixed(5);
  const east = (lng + dLng).toFixed(5);
  const query = `[out:json][timeout:6];(way["building"](${south},${west},${north},${east});way["leisure"="park"](${south},${west},${north},${east});way["natural"="water"](${south},${west},${north},${east}););out geom 200;`;
  const endpoints = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];
  let data = null;
  try {
    data = await Promise.any(
      endpoints.map(async (ep) => {
        const res = await safeJson(ep, 4200, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `data=${encodeURIComponent(query)}`
        });
        if (!res?.elements || res.elements.length === 0) {
          throw new Error("empty");
        }
        return res;
      })
    );
  } catch {
    data = null;
  }
  const cosLat = Math.cos(lat * Math.PI / 180);
  const project = (gLat, gLng) => [
    Math.round((gLng - lng) * 111320 * cosLat * 10) / 10,
    Math.round(-(gLat - lat) * 111320 * 10) / 10
  ];
  const buildings = [];
  const parks = [];
  const water = [];
  for (const el of data?.elements ?? []) {
    if (!el.geometry || el.geometry.length < 3) continue;
    const pts = el.geometry.slice(0, 48).map((p) => project(p.lat, p.lon));
    const tags = el.tags ?? {};
    if (tags.natural === "water") {
      water.push({ pts, height: 0.4, kind: "water", name: tags.name });
      continue;
    }
    if (tags.leisure === "park") {
      parks.push({ pts, height: 0.6, kind: "park", name: tags.name });
      continue;
    }
    if (tags.building) {
      const hStr = tags.height ? parseFloat(tags.height) : NaN;
      const lvlStr = tags["building:levels"] ? parseFloat(tags["building:levels"]) : NaN;
      const bType = tags.building.toLowerCase();
      const isLandmark = bType === "cathedral" || bType === "mosque" || bType === "church" || bType === "temple" || bType === "museum" || bType === "stadium" || bType === "historic" || bType === "civic" || bType === "castle" || bType === "tower" || Boolean(tags.historic);
      let height = 10;
      if (Number.isFinite(hStr) && hStr > 2 && hStr < 350) {
        height = hStr;
      } else if (Number.isFinite(lvlStr) && lvlStr >= 1 && lvlStr < 100) {
        height = lvlStr * 3.5;
      } else if (isLandmark) {
        height = 24;
      } else if (bType === "house" || bType === "detached" || bType === "residential") {
        height = 8.5;
      } else if (bType === "apartments" || bType === "commercial" || bType === "office") {
        height = 17;
      } else {
        height = 9 + (pts.length * 3 + Math.abs(pts[0][0])) % 12;
      }
      buildings.push({
        pts,
        height: Math.round(height * 10) / 10,
        kind: isLandmark ? "landmark" : "building",
        name: tags.name
      });
    }
  }
  const out = {
    source: buildings.length >= 6 ? "osm" : "empty",
    radiusM,
    buildingCount: buildings.length,
    buildings: buildings.slice(0, 210),
    parks: parks.slice(0, 24),
    water: water.slice(0, 16)
  };
  setCached(key, out, out.source === "osm" ? GEOM_TTL_MS : 5 * 60 * 1e3);
  return out;
}
async function enrichMonument(title, lat, lng, lang = "en") {
  const key = `enrich:${lang}:${title.toLowerCase()}:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = getCached(key);
  if (cached) return cached;
  const [weather, wikiSum, mythology, nearbySites] = await Promise.all([
    fetchLiveWeather(lat, lng),
    fetchWikiSummary(title, lang),
    fetchMythologyEntries(title, null, lang),
    fetchWikiGeosearch(lat, lng, lang)
  ]);
  const usedLang = wikiSum?.langUsed ?? (lang || "en");
  const article = wikiSum?.title ? await fetchWikiLongArticle(wikiSum.title, usedLang) : { extendedHistory: null, sections: [], facts: null };
  const out = {
    weather,
    extendedHistory: article.extendedHistory ?? (article.sections.length > 0 ? article.sections.map((s) => `${s.heading}
${s.content}`).join("\n\n") : null),
    thumbnailUrl: wikiSum?.originalimage?.source ?? wikiSum?.thumbnail?.source ?? null,
    mythology,
    nearbySites: nearbySites.slice(0, 4)
  };
  setCached(key, out);
  return out;
}
async function searchGlobalPlaces(rawQuery, lang = "tr") {
  const q = rawQuery.trim().slice(0, 120);
  if (q.length < 2) return [];
  const key = `search:${lang}:${q.toLowerCase()}`;
  const cached = getCached(key);
  if (cached) return cached;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&limit=8&addressdetails=1&accept-language=${lang}`;
  const hits = await safeJson(url, 4200);
  if (!hits) return [];
  const out = hits.map((h) => {
    const addr = h.address ?? {};
    return {
      name: h.name || h.display_name.split(",")[0],
      displayName: h.display_name,
      district: addr.city_district ?? addr.district ?? addr.county ?? addr.town ?? addr.village ?? null,
      city: addr.city ?? addr.municipality ?? addr.state ?? addr.province ?? null,
      country: addr.country ?? null,
      latitude: Number(h.lat),
      longitude: Number(h.lon),
      type: h.type || "place"
    };
  }).filter((h) => Number.isFinite(h.latitude) && Number.isFinite(h.longitude));
  setCached(key, out);
  return out;
}

// server/app.ts
var SESSION_COOKIE = "heritagear_session";
function parseLang(raw) {
  if (typeof raw === "string" && LANGUAGES.includes(raw)) {
    return raw;
  }
  return "en";
}
function parseBody(schema, data) {
  const res = schema.safeParse(data);
  if (!res.success) {
    throw new AppError(400, "BAD_REQUEST", "Invalid request data", formatZodError(res.error));
  }
  return res.data;
}
var MAX_RATE_LIMIT_KEYS = 2e4;
function createRateLimiter(maxRequests, windowMs, opts) {
  const hits = /* @__PURE__ */ new Map();
  const skipPaths = opts?.skipPaths;
  const kind = opts?.kind ?? "client";
  return (req, res, next) => {
    if (process.env.NODE_ENV === "test" && process.env.TEST_RATE_LIMITS !== "on") return next();
    if (skipPaths && skipPaths.has(req.path)) return next();
    const peer = kind === "socket" ? req.socket.remoteAddress : req.ip;
    const key = `${kind === "socket" ? "s" : "c"}:${peer || "unknown"}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const previous = hits.get(key) ?? [];
    let start2 = 0;
    while (start2 < previous.length && previous[start2] <= cutoff) start2 += 1;
    const arr = start2 > 0 ? previous.slice(start2) : previous;
    if (arr.length >= maxRequests) {
      hits.set(key, arr);
      const retryAfterSec = Math.max(1, Math.ceil((arr[0] + windowMs - now) / 1e3));
      res.setHeader("Retry-After", String(retryAfterSec));
      return next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again shortly."));
    }
    arr.push(now);
    hits.set(key, arr);
    if (hits.size > MAX_RATE_LIMIT_KEYS) {
      for (const [k, v] of hits.entries()) {
        if (v.length === 0 || v[v.length - 1] <= cutoff) hits.delete(k);
      }
      while (hits.size > MAX_RATE_LIMIT_KEYS) {
        const oldest = hits.keys().next().value;
        if (oldest === void 0) break;
        hits.delete(oldest);
      }
    }
    return next();
  };
}
var LOGIN_MAX_FAILURES = 8;
var LOGIN_WINDOW_MS = 15 * 6e4;
var LOGIN_LOCKOUT_MS = 15 * 6e4;
var MAX_TRACKED_LOGIN_KEYS = 2e4;
function createLoginThrottle() {
  const failures = /* @__PURE__ */ new Map();
  const prune = (now) => {
    for (const [k, v] of failures.entries()) {
      if (v.lockedUntil <= now && now - v.firstAt > LOGIN_WINDOW_MS) failures.delete(k);
    }
    while (failures.size > MAX_TRACKED_LOGIN_KEYS) {
      const oldest = failures.keys().next().value;
      if (oldest === void 0) break;
      failures.delete(oldest);
    }
  };
  return {
    retryAfterSeconds(email) {
      const entry = failures.get(email);
      if (!entry) return 0;
      const now = Date.now();
      if (entry.lockedUntil > now) return Math.ceil((entry.lockedUntil - now) / 1e3);
      return 0;
    },
    recordFailure(email) {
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
    clear(email) {
      failures.delete(email);
    },
    prune
  };
}
var MAX_SESSIONS_PER_USER = 20;
var MAX_TOTAL_SESSIONS = 5e4;
async function createApp(customStore) {
  const store = customStore ?? createStore();
  await store.initEnvAdmin();
  const app = express();
  {
    const raw = process.env.TRUST_PROXY?.trim();
    let trust = 1;
    if (raw !== void 0 && raw !== "") {
      if (raw === "false" || raw === "0") trust = false;
      else if (raw === "true") trust = true;
      else if (/^\d+$/.test(raw)) trust = Number(raw);
      else trust = raw;
    }
    app.set("trust proxy", trust);
  }
  app.disable("x-powered-by");
  app.set("json escape", true);
  const allowIframeEmbed = process.env.ALLOW_IFRAME_EMBED === "true";
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
      // Allow Google Identity Services sign-in popups to communicate back to the opener tab.
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" }
    })
  );
  app.use((_req, res, next) => {
    if (!allowIframeEmbed) {
      res.setHeader("X-Frame-Options", "SAMEORIGIN");
      res.setHeader("Content-Security-Policy", "frame-ancestors 'self'");
    }
    next();
  });
  app.use(compression());
  app.use(cookieParser());
  app.use((req, _res, next) => {
    const raw = req.body;
    if (Buffer.isBuffer(raw) || typeof raw === "string") {
      const text = Buffer.isBuffer(raw) ? raw.toString("utf8") : raw;
      if (text.trim()) {
        try {
          req.body = JSON.parse(text);
        } catch {
          req.body = void 0;
        }
      } else {
        req.body = {};
      }
    }
    next();
  });
  app.use(express.json({ limit: "64kb" }));
  app.use((req, res, next) => {
    req.requestId = crypto4.randomUUID().slice(0, 12);
    res.setHeader("X-Request-Id", req.requestId);
    next();
  });
  const configuredOrigins = new Set(
    [
      process.env.WEB_ORIGIN,
      ...process.env.CORS_EXTRA_ORIGINS?.split(",") ?? []
    ].map((s) => s?.trim()).filter((s) => Boolean(s))
  );
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Vary", "Origin");
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      let sameHost = false;
      try {
        sameHost = Boolean(host) && new URL(origin).host === host;
      } catch {
        sameHost = false;
      }
      if (sameHost || configuredOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        res.setHeader("Access-Control-Max-Age", "600");
      }
    }
    if (req.method === "OPTIONS") return res.status(204).end();
    return next();
  });
  const sessionByTokenHash = /* @__PURE__ */ new Map();
  const loginThrottle = createLoginThrottle();
  const pendingRegistrations = /* @__PURE__ */ new Set();
  const defense = createDefense({
    enabled: process.env.DEFENSE_DECOYS_ENABLED !== "false",
    decoyAdminEmail: process.env.DECOY_ADMIN_EMAIL,
    decoyAdminPassword: process.env.DECOY_ADMIN_PASSWORD,
    decoyApiToken: process.env.DECOY_API_TOKEN,
    onEvent: (event) => {
      store.writeAudit({
        actorId: null,
        actorEmail: null,
        action: event.kind,
        entityType: "Defense",
        entityId: event.kind,
        metadata: { ip: event.ip, method: event.method, path: event.path, detail: event.detail ?? null },
        ipHash: event.ip ? hashIp(event.ip) : null
      });
    }
  });
  app.use((req, res, next) => defense.middleware(req, res, next));
  let persistence = null;
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS") {
      res.on("finish", () => {
        if (persistence && res.statusCode < 400) persistence.schedule();
      });
    }
    next();
  });
  const revokeSession = (sessionId) => {
    const sess = store.sessions.get(sessionId);
    if (sess) sessionByTokenHash.delete(sess.tokenHash);
    store.sessions.delete(sessionId);
  };
  const revokeUserSessions = (userId, exceptSessionId) => {
    for (const [sid, sess] of store.sessions.entries()) {
      if (sess.userId !== userId || sid === exceptSessionId) continue;
      sessionByTokenHash.delete(sess.tokenHash);
      store.sessions.delete(sid);
    }
  };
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
  }, 5 * 6e4);
  maintenanceTimer.unref?.();
  app.use((req, res, next) => {
    const authHeader = req.headers.authorization;
    let rawToken;
    let viaCookie = false;
    if (authHeader?.startsWith("Bearer ")) {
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
            res.setHeader("Cache-Control", "no-store");
            if (Date.now() - sess.lastUsedAt > 36e5) sess.lastUsedAt = Date.now();
          } else {
            revokeSession(sess.id);
          }
        }
      }
    }
    next();
  });
  const csrfGuard = (req, _res, next) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
    if (!req.authViaCookie) return next();
    const xReq = req.headers["x-requested-with"];
    if (xReq === "HeritageAR") return next();
    const origin = req.headers.origin;
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    if (origin && host) {
      try {
        if (new URL(origin).host === host) return next();
      } catch {
      }
    }
    return next(new AppError(403, "FORBIDDEN", "CSRF verification failed for cookie-authenticated mutation."));
  };
  const requireAuth = (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "UNAUTHENTICATED", "Authentication required."));
    }
    return next();
  };
  const requireRole = (allowed) => (req, _res, next) => {
    if (!req.user) return next(new AppError(401, "UNAUTHENTICATED", "Authentication required."));
    if (!allowed.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "Insufficient role for this action."));
    }
    return next();
  };
  const issueSession = (res, req, userId) => {
    const userSessions = [...store.sessions.values()].filter((s) => s.userId === userId).sort((a, b) => a.lastUsedAt - b.lastUsedAt);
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
    const sess = {
      id: `ses-${crypto4.randomUUID().slice(0, 12)}`,
      tokenHash: sha256Hex(rawToken),
      userId,
      expiresAt: Date.now() + ttlHours * 36e5,
      lastUsedAt: Date.now(),
      userAgent: req.headers["user-agent"]?.slice(0, 200) ?? null,
      ipHash: hashIp(req.ip)
    };
    store.sessions.set(sess.id, sess);
    sessionByTokenHash.set(sess.tokenHash, sess);
    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Max-Age=${ttlHours * 3600}; SameSite=${isHttps ? "None; Secure; Partitioned" : "Lax"}`
    );
    res.setHeader("Cache-Control", "no-store");
    return rawToken;
  };
  const clearSessionCookie = (res) => {
    res.setHeader("Set-Cookie", [
      `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax`,
      `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure; Partitioned`
    ]);
  };
  const apiLimiter = createRateLimiter(600, 6e4, { skipPaths: /* @__PURE__ */ new Set(["/health", "/translate"]) });
  const apiSocketLimiter = createRateLimiter(3e3, 6e4, { kind: "socket", skipPaths: /* @__PURE__ */ new Set(["/health", "/translate"]) });
  const translateLimiter = createRateLimiter(60, 6e4);
  const translateSocketLimiter = createRateLimiter(300, 6e4, { kind: "socket" });
  const authLimiter = createRateLimiter(30, 15 * 6e4);
  const authSocketLimiter = createRateLimiter(60, 15 * 6e4, { kind: "socket" });
  const assistantLimiter = createRateLimiter(20, 6e4);
  const assistantSocketLimiter = createRateLimiter(120, 6e4, { kind: "socket" });
  const submissionLimiter = createRateLimiter(15, 60 * 6e4);
  const submissionSocketLimiter = createRateLimiter(60, 60 * 6e4, { kind: "socket" });
  const quizLimiter = createRateLimiter(30, 6e4);
  const quizSocketLimiter = createRateLimiter(120, 6e4, { kind: "socket" });
  const devInboxEnabled = process.env.NODE_ENV !== "production" && process.env.DEV_INBOX_ENABLED === "true";
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "heritage-ar-api" });
  });
  const api = express.Router();
  api.use(apiLimiter);
  api.use(apiSocketLimiter);
  api.use(csrfGuard);
  api.use("/auth", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  api.get("/health", (_req, res) => {
    const publicCams = store.getPublicCameras();
    const publicLocs = [...store.locations.values()].filter((l) => !l.quarantine).length;
    res.json({
      status: "ok",
      db: "ok (seeded store)",
      locations: publicLocs,
      authorizedCameras: publicCams.length,
      arStudies: store.arExperiences.size,
      aiMode: (process.env.AI_PROVIDER ?? "none").toLowerCase() !== "none" && process.env.AI_API_KEY ? "configured" : "extractive_fallback"
    });
  });
  api.get("/app/apk-status", (_req, res) => {
    const envUrl = (process.env.APK_DOWNLOAD_URL ?? "").trim();
    if (envUrl && (/^https:\/\//i.test(envUrl) || envUrl.startsWith("/") && !envUrl.startsWith("//"))) {
      return res.json({ available: true, downloadUrl: envUrl, fileName: "HeritageAR.apk" });
    }
    for (const candidate of [
      path2.resolve(process.cwd(), "public", "downloads", "HeritageAR.apk"),
      path2.resolve(process.cwd(), "dist", "downloads", "HeritageAR.apk")
    ]) {
      try {
        const stat = fs2.statSync(candidate);
        if (stat.isFile() && stat.size > 0) {
          return res.json({
            available: true,
            downloadUrl: "/downloads/HeritageAR.apk",
            fileName: "HeritageAR.apk"
          });
        }
      } catch {
      }
    }
    return res.json({ available: false, downloadUrl: null, fileName: "HeritageAR.apk" });
  });
  api.get("/auth/bootstrap-status", (_req, res) => {
    res.json({ adminClaimed: store.hasAdmin() });
  });
  let adminBootstrapInFlight = false;
  api.post("/auth/admin-bootstrap", authLimiter, authSocketLimiter, async (req, res, next) => {
    if (store.hasAdmin() || adminBootstrapInFlight) {
      return next(new AppError(409, "CONFLICT", "Administrator account is already configured."));
    }
    adminBootstrapInFlight = true;
    try {
      const input = parseBody(adminBootstrapSchema, req.body);
      const email = input.email.toLowerCase();
      if ([...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, "CONFLICT", "Email is already registered.");
      }
      const passwordHash = await hashPassword(input.password);
      if (store.hasAdmin()) {
        throw new AppError(409, "CONFLICT", "Administrator account is already configured.");
      }
      const id = `usr-${crypto4.randomUUID().slice(0, 10)}`;
      const user = {
        id,
        email,
        passwordHash,
        displayName: input.displayName || "Lead Curator",
        role: "SUPER_ADMIN",
        preferredLanguage: "en",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.users.set(id, user);
      store.markAdminClaimed();
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.admin_bootstrapped",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ user: store.toUserDTO(user), token });
      return;
    } catch (err) {
      return next(err);
    } finally {
      adminBootstrapInFlight = false;
    }
  });
  api.post("/auth/register", authLimiter, authSocketLimiter, async (req, res, next) => {
    let reservedEmail = null;
    try {
      const input = parseBody(registerSchema, req.body);
      const email = input.email.toLowerCase();
      if (pendingRegistrations.has(email) || [...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, "CONFLICT", "An account with this email already exists.");
      }
      pendingRegistrations.add(email);
      reservedEmail = email;
      const passwordHash = await hashPassword(input.password);
      if ([...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, "CONFLICT", "An account with this email already exists.");
      }
      const id = `usr-${crypto4.randomUUID().slice(0, 10)}`;
      const user = {
        id,
        email,
        passwordHash,
        displayName: input.displayName || email.split("@")[0],
        role: "USER",
        preferredLanguage: input.preferredLanguage ?? "en",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.users.set(id, user);
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.register",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    } finally {
      if (reservedEmail) pendingRegistrations.delete(reservedEmail);
    }
  });
  api.post("/auth/login", authLimiter, authSocketLimiter, async (req, res, next) => {
    try {
      const input = parseBody(loginSchema, req.body);
      const email = input.email.toLowerCase();
      if (defense.isHoneytokenLogin(email, input.password, req)) {
        res.setHeader("Retry-After", String(24 * 3600));
        throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
      }
      const retryAfter = loginThrottle.retryAfterSeconds(email);
      if (retryAfter > 0) {
        res.setHeader("Retry-After", String(retryAfter));
        throw new AppError(429, "RATE_LIMITED", "Too many failed sign-in attempts. Please try again later.");
      }
      const user = [...store.users.values()].find((u) => u.email === email);
      if (!user) {
        await verifyDummyPassword(input.password);
        loginThrottle.recordFailure(email);
        throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
      }
      const ok = await verifyPassword(input.password, user.passwordHash);
      if (!ok) {
        loginThrottle.recordFailure(email);
        throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
      }
      loginThrottle.clear(email);
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.login",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });
  api.get("/auth/google/status", (_req, res) => {
    res.json({ enabled: googleClientIds().length > 0 });
  });
  api.post("/auth/google", authLimiter, authSocketLimiter, async (req, res, next) => {
    try {
      if (googleClientIds().length === 0) {
        throw new AppError(
          503,
          "GOOGLE_AUTH_NOT_CONFIGURED",
          "Google Sign-In is not configured on this server yet."
        );
      }
      const input = parseBody(googleAuthSchema, req.body);
      let identity;
      try {
        identity = await verifyGoogleIdToken(input.idToken);
      } catch (err) {
        if (err instanceof GoogleTokenError) {
          throw new AppError(401, "UNAUTHENTICATED", "Google sign-in could not be verified. Please try again.");
        }
        throw err;
      }
      const email = identity.email.toLowerCase();
      let user = [...store.users.values()].find((u) => u.googleSub === identity.sub);
      let created = false;
      if (!user) {
        const byEmail = [...store.users.values()].find((u) => u.email === email);
        if (byEmail) {
          if (byEmail.googleSub && byEmail.googleSub !== identity.sub) {
            throw new AppError(409, "CONFLICT", "This email is already linked to a different Google account.");
          }
          byEmail.googleSub = identity.sub;
          if (identity.picture && !byEmail.avatarUrl) byEmail.avatarUrl = identity.picture;
          user = byEmail;
        } else {
          const id = `usr-${crypto4.randomUUID().slice(0, 10)}`;
          user = {
            id,
            email,
            // Unusable password hash: Google-only accounts cannot use password login until they
            // set a password through a future flow. Never equals any scrypt verification.
            passwordHash: `google-oauth$${crypto4.randomBytes(24).toString("hex")}`,
            displayName: identity.name || email.split("@")[0] || "Explorer",
            role: "USER",
            preferredLanguage: "en",
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            googleSub: identity.sub,
            avatarUrl: identity.picture,
            hasPassword: false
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
        action: created ? "auth.google_register" : "auth.google_login",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(created ? 201 : 200).json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/logout", (req, res) => {
    if (req.sessionId) revokeSession(req.sessionId);
    if (req.user) {
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "auth.logout",
        entityType: "User",
        entityId: req.user.id,
        ipHash: hashIp(req.ip)
      });
    }
    clearSessionCookie(res);
    res.status(204).end();
  });
  api.get("/auth/me", requireAuth, (req, res) => {
    res.json({ user: store.toUserDTO(req.user) });
  });
  api.patch("/auth/me", requireAuth, (req, res, next) => {
    try {
      const input = parseBody(profileUpdateSchema, req.body);
      const user = req.user;
      if (input.displayName !== void 0) user.displayName = input.displayName;
      if (input.preferredLanguage !== void 0) user.preferredLanguage = input.preferredLanguage;
      res.json({ user: store.toUserDTO(user) });
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/change-password", requireAuth, async (req, res, next) => {
    try {
      const input = parseBody(changePasswordSchema, req.body);
      const user = req.user;
      if (!await verifyPassword(input.currentPassword, user.passwordHash)) {
        throw new AppError(400, "BAD_REQUEST", "Current password is incorrect.");
      }
      user.passwordHash = await hashPassword(input.newPassword);
      revokeUserSessions(user.id, req.sessionId);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.password_changed",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/forgot-password", authLimiter, authSocketLimiter, (req, res, next) => {
    try {
      const input = parseBody(forgotPasswordSchema, req.body);
      const email = input.email.toLowerCase();
      const user = [...store.users.values()].find((u) => u.email === email);
      if (user) {
        for (const rt of store.resetTokens.values()) {
          if (rt.userId === user.id && !rt.usedAt) rt.usedAt = (/* @__PURE__ */ new Date()).toISOString();
        }
        const raw = generateOpaqueToken(24);
        const rtId = `rst-${crypto4.randomUUID().slice(0, 10)}`;
        store.resetTokens.set(rtId, {
          id: rtId,
          userId: user.id,
          tokenHash: sha256Hex(raw),
          expiresAt: Date.now() + 36e5,
          usedAt: null,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        if (devInboxEnabled) {
          store.devInbox.unshift({
            id: `mail-${crypto4.randomUUID().slice(0, 8)}`,
            to: user.email,
            subject: "HeritageAR Password Reset Token (local preview capture)",
            resetToken: raw,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
          if (store.devInbox.length > 20) store.devInbox.pop();
        }
        store.writeAudit({
          actorId: user.id,
          actorEmail: user.email,
          action: "auth.password_reset_requested",
          entityType: "User",
          entityId: user.id,
          ipHash: hashIp(req.ip)
        });
      }
      res.status(202).json({
        message: "If an account matches that email, a password reset instruction has been queued."
      });
    } catch (err) {
      next(err);
    }
  });
  api.get("/auth/dev-inbox", (req, res, next) => {
    if (!devInboxEnabled) {
      return next(new AppError(404, "NOT_FOUND", "Not found"));
    }
    const email = typeof req.query.email === "string" ? req.query.email.toLowerCase() : void 0;
    const items = email ? store.devInbox.filter((m) => m.to === email) : store.devInbox;
    return res.json({ messages: items.slice(0, 5) });
  });
  api.post("/auth/reset-password", authLimiter, authSocketLimiter, async (req, res, next) => {
    try {
      const input = parseBody(resetPasswordSchema, req.body);
      const tokenHash = sha256Hex(input.token);
      const rt = [...store.resetTokens.values()].find((t) => t.tokenHash === tokenHash);
      if (!rt || rt.usedAt || rt.expiresAt <= Date.now()) {
        throw new AppError(400, "BAD_REQUEST", "Invalid or expired reset token.");
      }
      const user = store.users.get(rt.userId);
      if (!user) throw new AppError(400, "BAD_REQUEST", "Invalid reset token.");
      rt.usedAt = (/* @__PURE__ */ new Date()).toISOString();
      user.passwordHash = await hashPassword(input.newPassword);
      store.resetTokens.delete(rt.id);
      revokeUserSessions(user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.password_reset_completed",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
  api.get("/auth/export", requireAuth, (req, res) => {
    const u = req.user;
    const payload = {
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      account: store.toUserDTO(u),
      bookmarks: store.bookmarks.filter((b) => b.userId === u.id).map((b) => ({
        createdAt: b.createdAt,
        location: store.locations.get(b.locationId)?.officialName ?? b.locationId
      })),
      quests: store.getQuestsForUser(u.id).filter((q) => q.progress.status !== "NOT_STARTED"),
      quizResults: store.quizResults.filter((r) => r.userId === u.id),
      achievements: store.getAchievementsForUser(u.id).filter((a) => a.earned),
      submissions: [...store.submissions.values()].filter((s) => s.userId === u.id).map((s) => store.mapSubmissionDTO(s)),
      notifications: store.getNotificationsForUser(u.id)
    };
    res.setHeader("Content-Disposition", 'attachment; filename="heritage-ar-data-export.json"');
    res.json(payload);
  });
  api.delete("/auth/account", requireAuth, async (req, res, next) => {
    try {
      const input = parseBody(deleteAccountSchema, req.body);
      const user = req.user;
      if (!await verifyPassword(input.password, user.passwordHash)) {
        throw new AppError(400, "BAD_REQUEST", "Password confirmation failed.");
      }
      store.writeAudit({
        actorId: null,
        actorEmail: null,
        action: "auth.account_deleted",
        entityType: "User",
        entityId: sha256Hex(user.id).slice(0, 16),
        metadata: { anonymized: true },
        ipHash: hashIp(req.ip)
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
  api.get("/locations/categories", (_req, res) => {
    const counts = /* @__PURE__ */ new Map();
    for (const l of store.locations.values()) {
      if (l.quarantine) continue;
      counts.set(l.category, (counts.get(l.category) ?? 0) + 1);
    }
    const categories = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug, count]) => ({ slug, count }));
    res.json({ categories });
  });
  api.get("/locations/nearby", (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Math.min(200, Math.max(0.05, Number(req.query.radiusKm ?? 10)));
      const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
      const lang = parseLang(req.query.lang);
      const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      const items = [...store.locations.values()].filter((l) => !l.quarantine && (!category || l.category === category)).map((l) => ({ l, distanceKm: haversineKm(lat, lng, l.latitude, l.longitude) })).filter((x) => x.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit).map((x) => store.getLocationSummary(x.l, lang, x.distanceKm));
      res.json({ items, radiusKm });
    } catch (err) {
      next(err);
    }
  });
  api.get("/locations/bbox", (req, res, next) => {
    try {
      const west = Number(req.query.west);
      const south = Number(req.query.south);
      const east = Number(req.query.east);
      const north = Number(req.query.north);
      const lang = parseLang(req.query.lang);
      const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
      if (![west, south, east, north].every(Number.isFinite)) {
        throw new AppError(400, "BAD_REQUEST", "Valid west, south, east, north coordinates are required.");
      }
      const items = [...store.locations.values()].filter(
        (l) => !l.quarantine && (!category || l.category === category) && l.longitude >= west && l.longitude <= east && l.latitude >= south && l.latitude <= north
      ).map((l) => store.getLocationSummary(l, lang));
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });
  api.get("/locations", async (req, res) => {
    const limit = Math.min(250, Math.max(1, Number(req.query.limit ?? 120)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const lang = parseLang(req.query.lang);
    const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
    const city = typeof req.query.city === "string" && req.query.city ? req.query.city : void 0;
    const region = typeof req.query.region === "string" && req.query.region ? req.query.region : void 0;
    const period = typeof req.query.period === "string" && req.query.period ? req.query.period : void 0;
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
    if (lang !== "en" && lang !== "tr" && lang !== "ar") {
      const qids = slice.map((l) => l.wikidataId).filter((q) => Boolean(q));
      const labels = await getWikidataLabelsBatch(qids, lang);
      for (let i = 0; i < slice.length; i += 1) {
        const qid = slice[i].wikidataId;
        if (!qid) continue;
        const localized = labels.get(qid);
        if (localized?.label) {
          items[i] = {
            ...items[i],
            localizedName: localized.label,
            excerpt: localized.description || items[i].excerpt
          };
        }
      }
    }
    const missingPairs = slice.filter((loc) => !loc.thumbnailUrl).map((loc) => {
      const wikiPart = loc.wikipediaUrl?.split("/wiki/")[1];
      const title = wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, " ").trim() : loc.officialName.trim();
      return { loc, title };
    });
    if (missingPairs.length > 0) {
      const resolvedThumbs = await resolveWikiThumbnailsBatch(
        missingPairs.map((p) => p.title),
        "en"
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
  api.get("/locations/:id", async (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc || loc.quarantine) {
      return next(new AppError(404, "NOT_FOUND", "Location not found."));
    }
    const lang = parseLang(req.query.lang);
    const detail = store.getLocationDetail(loc, lang);
    if (lang !== "en" && lang !== "tr" && lang !== "ar") {
      const [labels, article] = await Promise.all([
        loc.wikidataId ? getWikidataLabelsBatch([loc.wikidataId], lang) : Promise.resolve(/* @__PURE__ */ new Map()),
        getLocalizedWikiArticle(loc.officialName, lang, loc.wikidataId)
      ]);
      const wd = loc.wikidataId ? labels.get(loc.wikidataId) : void 0;
      if (wd?.label) {
        detail.localizedName = wd.label;
      } else if (article?.title) {
        detail.localizedName = article.title;
      }
      if (article?.extract) {
        detail.description = article.extract;
        detail.excerpt = article.extract.length > 155 ? `${article.extract.slice(0, 152)}\u2026` : article.extract;
        detail.localizedArticle = article;
      } else if (wd?.description) {
        detail.excerpt = wd.description;
      }
    }
    return res.json(detail);
  });
  api.get("/locations/:id/cameras", (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc || loc.quarantine) return next(new AppError(404, "NOT_FOUND", "Location not found."));
    const radiusKm = Math.min(50, Math.max(0.2, Number(req.query.radiusKm ?? CAMERA_NEARBY_RADIUS_KM)));
    return res.json(store.getNearbyCameras(loc.latitude, loc.longitude, radiusKm));
  });
  const extractCameraWikiTitle = (cam) => {
    if (cam.locationId) {
      const loc = store.findLocationByKey(cam.locationId);
      if (loc) {
        const wikiPart = loc.wikipediaUrl?.split("/wiki/")[1];
        return wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, " ").trim() : loc.officialName.trim();
      }
    }
    const dashParts = cam.name.split("\u2014").map((s) => s.trim()).filter(Boolean);
    const rawPart = dashParts.length >= 2 ? dashParts[1] : dashParts[0] || cam.name;
    return rawPart.split("&")[0].split("/")[0].replace(/\s+/g, " ").trim();
  };
  api.get("/cameras", async (req, res) => {
    const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
    const rawCameras = store.getPublicCameras(category);
    const titles = rawCameras.map((c) => extractCameraWikiTitle(c));
    const thumbMap = await resolveWikiThumbnailsBatch(titles, "en");
    const enriched = dedupeThumbnails(
      rawCameras.map((cam, idx) => {
        const loc = cam.locationId ? store.findLocationByKey(cam.locationId) : null;
        const resolved = thumbMap.get(titles[idx]) ?? loc?.thumbnailUrl ?? null;
        return { ...cam, thumbnailUrl: resolved };
      })
    );
    res.json({
      cameras: enriched,
      total: enriched.length,
      policy: "Only active, publisher-authorized, non-offline public camera portals are listed."
    });
  });
  api.get("/cameras/nearby", (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Math.min(200, Math.max(0.05, Number(req.query.radiusKm ?? CAMERA_NEARBY_RADIUS_KM)));
      const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      res.json(store.getNearbyCameras(lat, lng, radiusKm, limit));
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/scan", async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      const dossier = await resolvePlaceByCoords(lat, lng, parseLang(req.query.lang));
      res.json(dossier);
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/resolve", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 2 and 140 characters.");
      }
      const dossier = await resolvePlaceByQuery(q, parseLang(req.query.lang));
      if (!dossier) {
        throw new AppError(404, "NOT_FOUND", `Could not resolve "${q}" on the global map.`);
      }
      res.json(dossier);
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/weather", async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      const weather = await fetchLiveWeather(lat, lng);
      res.json({ weather });
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/enrich", async (req, res, next) => {
    try {
      const title = typeof req.query.title === "string" ? req.query.title.trim().slice(0, 140) : "";
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!title || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new AppError(400, "BAD_REQUEST", "title, lat, and lng are required.");
      }
      const data = await enrichMonument(title, lat, lng, parseLang(req.query.lang));
      res.json(data);
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/stats", (_req, res) => {
    res.json(getGlobalDirectoryStats());
  });
  api.get("/world/countries", (req, res) => {
    const region = typeof req.query.region === "string" ? req.query.region.trim() : void 0;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : void 0;
    const countries = listGlobalCountries({ region, q });
    res.json({ countries, total: countries.length });
  });
  api.get("/world/states", (req, res, next) => {
    try {
      const country = typeof req.query.country === "string" ? req.query.country.trim().toUpperCase() : "";
      if (!country || country.length !== 2) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter country (2-letter ISO code) is required.");
      }
      const q = typeof req.query.q === "string" ? req.query.q.trim() : void 0;
      const states = listGlobalStates(country, q);
      res.json({ states, total: states.length, country });
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/provinces", async (req, res) => {
    const region = typeof req.query.region === "string" ? req.query.region.trim() : void 0;
    const countryCode = typeof req.query.country === "string" ? req.query.country.trim().toUpperCase() : void 0;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : void 0;
    const limit = Number(req.query.limit) || 120;
    const offset = Number(req.query.offset) || 0;
    const page = listAllGlobalProvinces({ region, countryCode, q, limit, offset });
    const titleQueries = page.items.flatMap((st) => [st.name.trim(), `${st.name.trim()}, ${st.countryName.trim()}`]);
    const thumbMap = await resolveWikiThumbnailsBatch(titleQueries, "en");
    const enrichedItems = dedupeThumbnails(
      page.items.map((st) => ({
        ...st,
        thumbnailUrl: thumbMap.get(`${st.name.trim()}, ${st.countryName.trim()}`) ?? thumbMap.get(st.name.trim()) ?? null
      }))
    );
    res.json({ ...page, items: enrichedItems });
  });
  api.get("/world/cities", (req, res) => {
    const countryCode = typeof req.query.country === "string" ? req.query.country.trim() : void 0;
    const stateCode = typeof req.query.state === "string" ? req.query.state.trim() : void 0;
    const region = typeof req.query.region === "string" ? req.query.region.trim() : void 0;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : void 0;
    const limit = Number(req.query.limit) || 120;
    const offset = Number(req.query.offset) || 0;
    res.json(listGlobalCities({ countryCode, stateCode, region, q, limit, offset }));
  });
  api.get("/world/place/:id", (req, res, next) => {
    try {
      const id = String(req.params.id || "").trim();
      const place = getGlobalCityById(id);
      if (!place) {
        throw new AppError(404, "NOT_FOUND", "District or city not found in global directory.");
      }
      const lang = parseLang(req.query.lang);
      const nearby = getNearbyGlobalCities(place.lat, place.lng, place.countryCode, place.id, 12);
      const curatedMatches = [...store.locations.values()].filter((loc) => !loc.quarantine).map((loc) => {
        const distanceKm = Math.round(haversineKm(place.lat, place.lng, loc.latitude, loc.longitude) * 10) / 10;
        return { ...store.getLocationSummary(loc, lang, distanceKm), distanceKm };
      }).filter((loc) => loc.distanceKm <= 35).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 6);
      res.json({ place, nearby, curatedMatches });
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/nearby", (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      const lang = parseLang(req.query.lang);
      const country = typeof req.query.country === "string" && req.query.country.trim() ? req.query.country.trim() : void 0;
      const nearby = getNearbyGlobalCities(lat, lng, country, void 0, 12);
      const curatedMatches = [...store.locations.values()].filter((loc) => !loc.quarantine).map((loc) => {
        const distanceKm = Math.round(haversineKm(lat, lng, loc.latitude, loc.longitude) * 10) / 10;
        return { ...store.getLocationSummary(loc, lang, distanceKm), distanceKm };
      }).filter((loc) => loc.distanceKm <= 35).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 6);
      res.json({ nearby, curatedMatches });
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/geometry", async (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      const geom = await fetchDistrictGeometry(lat, lng);
      res.json(geom);
    } catch (err) {
      next(err);
    }
  });
  api.get("/world/districts", (req, res) => {
    const region = typeof req.query.region === "string" && req.query.region.trim() ? req.query.region.trim() : void 0;
    const q = typeof req.query.q === "string" && req.query.q.trim() ? req.query.q.trim() : void 0;
    const limit = Number(req.query.limit) || 240;
    const offset = Number(req.query.offset) || 0;
    res.json(queryWorldDistrictsCompat({ region, q, limit, offset }));
  });
  api.get("/world/search", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 120) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 2 and 120 characters.");
      }
      const results = await searchGlobalPlaces(q, parseLang(req.query.lang));
      res.json({ results, total: results.length });
    } catch (err) {
      next(err);
    }
  });
  const handleSummary = async (_req, res) => {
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
      topicThumbs: hubThumbs.topicThumbs
    });
  };
  api.get("/atlas/summary", handleSummary);
  api.get("/chronos/summary", handleSummary);
  const parseMonumentYear = (loc) => {
    const years = loc.events.map((e) => e.startYear).filter((y) => typeof y === "number" && Number.isFinite(y));
    if (years.length > 0) return Math.min(...years);
    const text = loc.constructionDateText || "";
    const m = text.match(/(\d{1,4})/);
    if (!m) return null;
    const n = Number(m[1]);
    return /\b(BCE|BC)\b/i.test(text) ? -n : n;
  };
  const EPOCH_COVER_TITLES = {
    ancient: "G\xF6bekli Tepe",
    classical: "Parthenon",
    medieval: "Alhambra",
    early_modern: "Florence Cathedral",
    industrial: "Eiffel Tower",
    modern: "Apollo 8"
  };
  api.get("/atlas/epochs", async (_req, res) => {
    const epochs = listChronosEpochs();
    const thumbMap = await resolveWikiThumbnailsBatch(Object.values(EPOCH_COVER_TITLES), "en");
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
          thumbnailUrl: wikiTitle ? thumbMap.get(wikiTitle) ?? null : null
        };
      })
    );
    res.json({ epochs: enriched });
  });
  const TOPIC_CATEGORY_QUERIES = {
    architecture: "famous architectural monument style history",
    battles: "decisive historical battle treaty empire",
    inventions: "major scientific invention discovery history",
    mythology: "ancient mythology folklore legends",
    capitals: "historic capital city world civilization",
    unesco: "UNESCO World Heritage Site ancient",
    "trade-routes": "Silk Road maritime trade route ancient",
    philosophy: "history of philosophy ancient thinkers",
    "art-movements": "art movement renaissance baroque literature history",
    archaeology: "archaeological discovery ancient ruins excavation"
  };
  api.get("/categories/explore", async (req, res, next) => {
    try {
      const slug = typeof req.query.slug === "string" ? req.query.slug.trim().toLowerCase() : "";
      const baseQuery = TOPIC_CATEGORY_QUERIES[slug];
      if (!baseQuery) {
        throw new AppError(400, "BAD_REQUEST", "Unknown topic category slug.");
      }
      const lang = parseLang(req.query.lang);
      const userQ = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const finalQ = userQ.length >= 2 ? `${userQ} ${slug.replace("-", " ")}` : baseQuery;
      const hits = await searchWikiLive(finalQ, lang, 12);
      res.json({ slug, lang, query: userQ || baseQuery, items: hits, total: hits.length });
    } catch (err) {
      next(err);
    }
  });
  const handleFigures = async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : void 0;
    const region = typeof req.query.region === "string" ? req.query.region : void 0;
    const role = typeof req.query.role === "string" ? req.query.role : void 0;
    const epoch = typeof req.query.epoch === "string" ? req.query.epoch : void 0;
    const limit = Number(req.query.limit) || 60;
    const offset = Number(req.query.offset) || 0;
    const data = getChronosFigures({ q, region, role, epoch, limit, offset });
    const thumbMap = await resolveWikiThumbnailsBatch(
      data.items.slice(0, 120).map((f) => (f.wikiTitle || f.name).trim()),
      "en"
    );
    res.json({
      ...data,
      items: dedupeThumbnails(
        data.items.map((f) => ({
          ...f,
          thumbnailUrl: f.thumbnailUrl ?? thumbMap.get((f.wikiTitle || f.name).trim()) ?? null
        }))
      )
    });
  };
  api.get("/figures", handleFigures);
  api.get("/chronos/figures", handleFigures);
  const handleCivilizations = async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : void 0;
    const region = typeof req.query.region === "string" ? req.query.region : void 0;
    const epoch = typeof req.query.epoch === "string" ? req.query.epoch : void 0;
    const limit = Number(req.query.limit) || 300;
    const offset = Number(req.query.offset) || 0;
    const data = getChronosCivilizations({ q, region, epoch, limit, offset });
    const thumbMap = await resolveWikiThumbnailsBatch(
      data.items.slice(0, 120).map((c) => (c.wikiTitle || c.name).trim()),
      "en"
    );
    res.json({
      ...data,
      items: dedupeThumbnails(
        data.items.map((c) => ({
          ...c,
          thumbnailUrl: c.thumbnailUrl ?? thumbMap.get((c.wikiTitle || c.name).trim()) ?? null
        }))
      )
    });
  };
  api.get("/civilizations", handleCivilizations);
  api.get("/chronos/civilizations", handleCivilizations);
  const handleTimeline = async (req, res) => {
    const yearParam = Number(req.query.year);
    const year = Number.isFinite(yearParam) ? yearParam : 1453;
    const snap = getTimelineSnapshot(year);
    const titles = [
      ...snap.civilizations.slice(0, 50).map((c) => (c.wikiTitle || c.name).trim()),
      ...snap.figures.slice(0, 50).map((f) => (f.wikiTitle || f.name).trim())
    ];
    const thumbMap = await resolveWikiThumbnailsBatch(titles, "en");
    const sharedUsed = /* @__PURE__ */ new Set();
    res.json({
      ...snap,
      civilizations: dedupeThumbnails(
        snap.civilizations.map((c) => ({
          ...c,
          thumbnailUrl: c.thumbnailUrl ?? thumbMap.get((c.wikiTitle || c.name).trim()) ?? null
        })),
        sharedUsed
      ),
      figures: dedupeThumbnails(
        snap.figures.map((f) => ({
          ...f,
          thumbnailUrl: f.thumbnailUrl ?? thumbMap.get((f.wikiTitle || f.name).trim()) ?? null
        })),
        sharedUsed
      )
    });
  };
  api.get("/timeline", handleTimeline);
  api.get("/chronos/timeline", handleTimeline);
  const handleWikiSummary = async (req, res, next) => {
    try {
      const title = typeof req.query.title === "string" ? req.query.title.trim() : "";
      if (title.length < 2 || title.length > 160) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter title must be between 2 and 160 characters.");
      }
      const data = await fetchChronosWikiSummary(title, parseLang(req.query.lang));
      res.json({ article: data });
    } catch (err) {
      next(err);
    }
  };
  api.get("/wiki/summary", handleWikiSummary);
  api.get("/chronos/wiki", handleWikiSummary);
  api.get("/wiki/search", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 2 and 140 characters.");
      }
      const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 20);
      const items = await searchWikiLive(q, parseLang(req.query.lang), limit);
      res.json({ items, total: items.length });
    } catch (err) {
      next(err);
    }
  });
  api.get("/research", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 2 and 140 characters.");
      }
      const result = await runPrimeResearch(q, parseLang(req.query.lang), store);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });
  api.post("/translate", translateLimiter, translateSocketLimiter, async (req, res, next) => {
    try {
      const body = req.body;
      const targetLang = parseLang(body?.targetLang);
      const rawTexts = Array.isArray(body?.texts) ? body.texts : [];
      const texts = rawTexts.filter((x) => typeof x === "string").map((x) => x.trim()).filter((x) => x.length > 0 && x.length <= 2e3).slice(0, 40);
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
  api.get("/subject-essay", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 140) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 2 and 140 characters.");
      }
      const lang = parseLang(req.query.lang);
      const article = await getLocalizedWikiArticle(q, lang);
      res.json({ article });
    } catch (err) {
      next(err);
    }
  });
  const handleNews = async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q : void 0;
      const region = typeof req.query.region === "string" ? req.query.region : void 0;
      const lang = parseLang(req.query.lang);
      const data = await fetchWorldMonitorNews({ q, region, lang });
      res.json(data);
    } catch (err) {
      next(err);
    }
  };
  api.get("/news", handleNews);
  api.get("/monitor/news", handleNews);
  api.get("/search", (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (!q || q.length > 120) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 1 and 120 characters.");
      }
      const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
      const city = typeof req.query.city === "string" && req.query.city ? req.query.city : void 0;
      const period = typeof req.query.period === "string" && req.query.period ? req.query.period : void 0;
      const lang = parseLang(req.query.lang);
      res.json(store.searchLocations(q, { category, city, period }, lang));
    } catch (err) {
      next(err);
    }
  });
  api.get("/assistant/models", (_req, res) => {
    res.json({
      models: listAvailableAiModels(),
      groundedDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
    });
  });
  api.post("/assistant/ask", assistantLimiter, assistantSocketLimiter, async (req, res, next) => {
    try {
      const input = parseBody(assistantAskSchema, req.body);
      const answer = await askAssistant(store, input);
      res.json(answer);
    } catch (err) {
      next(err);
    }
  });
  api.get("/websites/thumbs", async (_req, res, next) => {
    try {
      const thumbs = await resolveWebsitePhotorealisticThumbs();
      res.json({ thumbs });
    } catch (err) {
      next(err);
    }
  });
  api.get("/media/photo", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2 || q.length > 120) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 2 and 120 characters.");
      }
      const url = await searchWikimediaCommonsPhoto(q);
      res.json({ url });
    } catch (err) {
      next(err);
    }
  });
  api.get("/quests", async (req, res) => {
    const rawQuests = store.getQuestsForUser(req.user?.id);
    const stepLocTitles = [];
    for (const qst of rawQuests) {
      for (const st of qst.steps) {
        if (!st.locationSlug) continue;
        const loc = store.findLocationByKey(st.locationSlug);
        if (loc && !loc.thumbnailUrl) {
          const wikiPart = loc.wikipediaUrl?.split("/wiki/")[1];
          stepLocTitles.push(wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, " ").trim() : loc.officialName.trim());
        }
      }
    }
    const thumbMap = await resolveWikiThumbnailsBatch(stepLocTitles, "en");
    const usedQuestQuizUrls = /* @__PURE__ */ new Set();
    const enriched = dedupeThumbnails(
      rawQuests.map((qst) => {
        for (const st of qst.steps) {
          if (!st.locationSlug) continue;
          const loc = store.findLocationByKey(st.locationSlug);
          if (!loc) continue;
          const wikiPart = loc.wikipediaUrl?.split("/wiki/")[1];
          const title = wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, " ").trim() : loc.officialName.trim();
          const url = loc.thumbnailUrl ?? thumbMap.get(title) ?? null;
          if (url && !usedQuestQuizUrls.has(url)) {
            if (!loc.thumbnailUrl) loc.thumbnailUrl = url;
            return { ...qst, thumbnailUrl: url };
          }
        }
        return { ...qst, thumbnailUrl: null };
      }),
      usedQuestQuizUrls
    );
    res.json({ quests: enriched });
  });
  api.post("/quests/:id/progress", requireAuth, (req, res, next) => {
    try {
      const quest = store.quests.get(String(req.params.id));
      if (!quest) throw new AppError(404, "NOT_FOUND", "Quest not found.");
      const { stepIndex } = parseBody(questProgressSchema, req.body);
      if (stepIndex >= quest.steps.length) {
        throw new AppError(400, "BAD_REQUEST", "Step index out of range.");
      }
      const key = `${req.user.id}:${quest.id}`;
      const existing = store.questProgress.get(key) ?? {
        userId: req.user.id,
        questId: quest.id,
        status: "IN_PROGRESS",
        completedSteps: [],
        startedAt: (/* @__PURE__ */ new Date()).toISOString(),
        completedAt: null
      };
      if (!existing.completedSteps.includes(stepIndex)) {
        existing.completedSteps.push(stepIndex);
        existing.completedSteps.sort((a, b) => a - b);
      }
      if (existing.completedSteps.length >= quest.steps.length) {
        existing.status = "COMPLETED";
        existing.completedAt = existing.completedAt ?? (/* @__PURE__ */ new Date()).toISOString();
        store.pushNotification(
          req.user.id,
          "QUEST_COMPLETED",
          `Quest completed: ${quest.title}`,
          `You completed all ${quest.steps.length} stops and unlocked "${quest.reward}".`
        );
      } else {
        existing.status = "IN_PROGRESS";
      }
      store.questProgress.set(key, existing);
      store.evaluateAchievements(req.user.id);
      res.json({
        questId: quest.id,
        status: existing.status,
        completedSteps: existing.completedSteps,
        completedAt: existing.completedAt
      });
    } catch (err) {
      next(err);
    }
  });
  const QUIZ_COVER_TITLES = {
    "qz-byzantine": "Basilica Cistern",
    "qz-ottoman": "Topkapi Palace",
    "qz-thrace-aegean": "Library of Celsus",
    "qz-governance": "World Heritage Site"
  };
  api.get("/quizzes", async (_req, res) => {
    const thumbMap = await resolveWikiThumbnailsBatch(Object.values(QUIZ_COVER_TITLES), "en");
    const enriched = dedupeThumbnails(
      [...store.quizzes.values()].map((q) => {
        const title = QUIZ_COVER_TITLES[q.id];
        return {
          id: q.id,
          title: q.title,
          description: q.description,
          questionCount: q.questions.length,
          locationSlug: q.locationSlug,
          thumbnailUrl: title ? thumbMap.get(title) ?? null : null
        };
      })
    );
    res.json({ quizzes: enriched });
  });
  api.get("/quizzes/:id", (req, res, next) => {
    const q = store.quizzes.get(String(req.params.id));
    if (!q) return next(new AppError(404, "NOT_FOUND", "Quiz not found."));
    return res.json({
      id: q.id,
      title: q.title,
      description: q.description,
      questionCount: q.questions.length,
      locationSlug: q.locationSlug,
      questions: q.questions.map((item) => ({
        id: item.id,
        question: item.question,
        options: item.options
      }))
    });
  });
  api.post("/quizzes/:id/submit", quizLimiter, quizSocketLimiter, (req, res, next) => {
    try {
      const q = store.quizzes.get(String(req.params.id));
      if (!q) throw new AppError(404, "NOT_FOUND", "Quiz not found.");
      const { answers } = parseBody(quizSubmitSchema, req.body);
      if (answers.length !== q.questions.length) {
        throw new AppError(400, "BAD_REQUEST", `Expected ${q.questions.length} answers.`);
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
          sourceLabel: src ? `${src.title} (${src.publisher})` : "HeritageAR citation",
          sourceUrl: src?.url ?? null
        };
      });
      if (req.user) {
        store.quizResults.push({
          id: `qr-${crypto4.randomUUID().slice(0, 10)}`,
          quizId: q.id,
          userId: req.user.id,
          score,
          total: q.questions.length,
          answers,
          completedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        if (store.quizResults.length > 2e4) {
          store.quizResults.splice(0, store.quizResults.length - 2e4);
        }
        store.evaluateAchievements(req.user.id);
      }
      res.json({ quizId: q.id, score, total: q.questions.length, review });
    } catch (err) {
      next(err);
    }
  });
  api.get("/achievements", requireAuth, (req, res) => {
    res.json({ achievements: store.getAchievementsForUser(req.user.id) });
  });
  api.get("/notifications", requireAuth, (req, res) => {
    res.json({ notifications: store.getNotificationsForUser(req.user.id) });
  });
  api.post("/notifications/read-all", requireAuth, (req, res) => {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    for (const n of store.notifications) {
      if (n.userId === req.user.id && !n.readAt) n.readAt = now;
    }
    res.status(204).end();
  });
  api.post("/notifications/:id/read", requireAuth, (req, res, next) => {
    const n = store.notifications.find((item) => item.id === req.params.id && item.userId === req.user.id);
    if (!n) return next(new AppError(404, "NOT_FOUND", "Notification not found."));
    n.readAt = (/* @__PURE__ */ new Date()).toISOString();
    return res.status(204).end();
  });
  api.get("/me/app-state", requireAuth, (req, res) => {
    const saved = store.appStates.get(req.user.id);
    if (!saved) return res.json({ state: null, updatedAt: null });
    const { userId: _userId, updatedAt, ...state } = saved;
    return res.json({ state, updatedAt });
  });
  api.put("/me/app-state", requireAuth, (req, res, next) => {
    try {
      const input = parseBody(appStateSchema, req.body);
      const state = {
        userId: req.user.id,
        visitedSlugs: [...new Set(input.visitedSlugs)],
        completedSteps: [...new Set(input.completedSteps)],
        quizScores: input.quizScores,
        savedNewsIds: [...new Set(input.savedNewsIds)],
        submissions: input.submissions,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.appStates.set(req.user.id, state);
      return res.json({ ok: true, updatedAt: state.updatedAt });
    } catch (err) {
      return next(err);
    }
  });
  api.get("/me/bookmarks", requireAuth, (req, res) => {
    const lang = parseLang(req.query.lang);
    const items = store.bookmarks.filter((b) => b.userId === req.user.id).map((b) => {
      const loc = store.locations.get(b.locationId);
      if (!loc || loc.quarantine) return null;
      return {
        id: b.id,
        createdAt: b.createdAt,
        location: store.getLocationSummary(loc, lang)
      };
    }).filter(Boolean);
    res.json({ bookmarks: items });
  });
  api.post("/me/bookmarks", requireAuth, (req, res, next) => {
    try {
      const locationId = typeof req.body?.locationId === "string" ? req.body.locationId : "";
      const loc = store.findLocationByKey(locationId);
      if (!loc || loc.quarantine) throw new AppError(404, "NOT_FOUND", "Location not found.");
      if (store.bookmarks.some((b) => b.userId === req.user.id && b.locationId === loc.id)) {
        throw new AppError(409, "CONFLICT", "Location is already bookmarked.");
      }
      store.bookmarks.unshift({
        id: `bm-${crypto4.randomUUID().slice(0, 10)}`,
        userId: req.user.id,
        locationId: loc.id,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      store.evaluateAchievements(req.user.id);
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });
  api.delete("/me/bookmarks/:locationId", requireAuth, (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.locationId));
    const targetId = loc?.id ?? String(req.params.locationId);
    const idx = store.bookmarks.findIndex((b) => b.userId === req.user.id && b.locationId === targetId);
    if (idx === -1) return next(new AppError(404, "NOT_FOUND", "Bookmark not found."));
    store.bookmarks.splice(idx, 1);
    return res.status(204).end();
  });
  api.post("/submissions", requireAuth, submissionLimiter, submissionSocketLimiter, (req, res, next) => {
    try {
      const input = parseBody(submissionCreateSchema, req.body);
      if (input.locationId && !store.findLocationByKey(input.locationId)) {
        throw new AppError(400, "BAD_REQUEST", "Referenced location does not exist.");
      }
      const pendingForUser = [...store.submissions.values()].filter(
        (s) => s.userId === req.user.id && s.status === "PENDING"
      ).length;
      if (pendingForUser >= 25) {
        throw new AppError(429, "RATE_LIMITED", "You already have 25 submissions awaiting review.");
      }
      if (store.submissions.size >= 1e4) {
        throw new AppError(429, "RATE_LIMITED", "Submission queue is currently full. Please try again later.");
      }
      const id = `sub-${crypto4.randomUUID().slice(0, 10)}`;
      const loc = input.locationId ? store.findLocationByKey(input.locationId) : void 0;
      const sub = {
        id,
        userId: req.user.id,
        locationId: loc?.id ?? null,
        type: input.type,
        title: input.title,
        description: input.description,
        sourceUrl: input.sourceUrl ?? null,
        sourceName: input.sourceName || null,
        rightsConfirmed: true,
        status: "PENDING",
        reviewerId: null,
        reviewNotes: null,
        promotedTo: null,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        reviewedAt: null
      };
      store.submissions.set(id, sub);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "submission.created",
        entityType: "UserSubmission",
        entityId: id,
        metadata: { type: sub.type, locationId: sub.locationId },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ submission: store.mapSubmissionDTO(sub) });
    } catch (err) {
      next(err);
    }
  });
  api.get("/submissions/mine", requireAuth, (req, res) => {
    const items = [...store.submissions.values()].filter((s) => s.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((s) => store.mapSubmissionDTO(s));
    res.json({ submissions: items });
  });
  const admin = express.Router();
  admin.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  admin.use(requireRole(ADMIN_ROLES));
  admin.get("/stats", (_req, res) => {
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
      authorizedPublicCameras: cams.filter((c) => c.active && c.authorizationState === "AUTHORIZED" && c.lastKnownStatus !== "OFFLINE").length,
      pendingCameras: cams.filter((c) => c.authorizationState === "PENDING_REVIEW").length,
      arModels: store.arModels.size,
      arExperiences: store.arExperiences.size,
      pendingSubmissions: subs.filter((s) => s.status === "PENDING").length,
      users: store.users.size,
      auditEntries: store.auditLogs.length
    });
  });
  admin.get("/audit-logs", (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);
    const action = typeof req.query.action === "string" ? req.query.action : void 0;
    res.json(store.getAuditLogs({ limit, offset, action }));
  });
  admin.get("/locations", (_req, res) => {
    const items = [...store.locations.values()].map((l) => ({
      ...store.getLocationSummary(l, "en"),
      quarantine: l.quarantine
    }));
    res.json({ items });
  });
  admin.post("/locations", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const input = parseBody(locationCreateSchema, req.body);
      if (store.findLocationByKey(input.slug)) {
        throw new AppError(409, "CONFLICT", "A location with this slug already exists.");
      }
      const id = `loc-${crypto4.randomUUID().slice(0, 8)}`;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const loc = {
        id,
        slug: input.slug,
        accessionCode: `HAR-CUS-${String(store.locations.size + 1).padStart(3, "0")}`,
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
            periodLabel: input.periodLabel
          },
          tr: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel
          },
          ar: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel
          }
        },
        presentInfo: {
          presentName: input.officialName,
          accessibility: "Verify locally before visiting.",
          openingHours: "Check official site notices.",
          restorationStatus: input.currentCondition,
          visitorInfo: "Curator-submitted entry.",
          recentUpdates: "Added via HeritageAR Editorial Console.",
          officialUrl: input.wikipediaUrl ?? null
        },
        events: [],
        claims: [],
        media: [],
        comparisons: []
      };
      store.locations.set(id, loc);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "location.created",
        entityType: "Location",
        entityId: id,
        metadata: { slug: loc.slug },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ location: store.getLocationSummary(loc) });
    } catch (err) {
      next(err);
    }
  });
  admin.post("/locations/:id/quarantine", requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc) return next(new AppError(404, "NOT_FOUND", "Location not found."));
    loc.quarantine = true;
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "location.quarantined",
      entityType: "Location",
      entityId: loc.id,
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  admin.post("/locations/:id/restore", requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc) return next(new AppError(404, "NOT_FOUND", "Location not found."));
    loc.quarantine = false;
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "location.restored",
      entityType: "Location",
      entityId: loc.id,
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  admin.get("/cameras", (_req, res) => {
    const list = [...store.cameras.values()].map((c) => ({
      ...store.mapCameraDTO(c),
      active: c.active,
      verificationNotes: c.verificationNotes,
      verifiedBy: c.verifiedBy
    }));
    res.json({ cameras: list });
  });
  admin.post("/cameras", requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    try {
      if (req.body?.authorizationState === "AUTHORIZED") {
        throw new AppError(
          400,
          "BAD_REQUEST",
          "New cameras cannot be created as AUTHORIZED. Independent admin authorization with notes is required."
        );
      }
      const input = parseBody(cameraCreateSchema, req.body);
      const id = `cam-${crypto4.randomUUID().slice(0, 8)}`;
      const loc = input.locationId ? store.findLocationByKey(input.locationId) : void 0;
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
        lastKnownStatus: "NOT_VERIFIED",
        active: true,
        verificationNotes: input.verificationNotes,
        verifiedBy: null,
        lastVerifiedAt: null,
        lastCheckedAt: null
      };
      store.cameras.set(id, cam);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "camera.created",
        entityType: "CameraSource",
        entityId: id,
        metadata: { authorizationState: cam.authorizationState, publisher: cam.publisher },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ id, authorizationState: cam.authorizationState });
    } catch (err) {
      next(err);
    }
  });
  admin.patch("/cameras/:id", requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, "NOT_FOUND", "Camera not found.");
      const input = parseBody(cameraUpdateSchema, req.body);
      Object.assign(cam, input);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "camera.updated",
        entityType: "CameraSource",
        entityId: cam.id,
        ipHash: hashIp(req.ip)
      });
      res.json({ camera: store.mapCameraDTO(cam) });
    } catch (err) {
      next(err);
    }
  });
  admin.delete("/cameras/:id", requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    const cam = store.cameras.get(String(req.params.id));
    if (!cam) return next(new AppError(404, "NOT_FOUND", "Camera not found."));
    cam.active = false;
    cam.authorizationState = "REVOKED";
    cam.lastKnownStatus = "NOT_VERIFIED";
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "camera.revoked",
      entityType: "CameraSource",
      entityId: cam.id,
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  admin.patch("/cameras/:id/authorization", requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, "NOT_FOUND", "Camera not found.");
      const input = parseBody(cameraAuthorizationSchema, req.body);
      if (input.authorizationState === "AUTHORIZED" && !input.notes?.trim()) {
        throw new AppError(400, "BAD_REQUEST", "Non-blank verification notes are required to authorize a camera.");
      }
      cam.authorizationState = input.authorizationState;
      if (input.notes) cam.verificationNotes = input.notes;
      cam.lastVerifiedAt = (/* @__PURE__ */ new Date()).toISOString();
      cam.verifiedBy = req.user.email;
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: `camera.authorization.${input.authorizationState.toLowerCase()}`,
        entityType: "CameraSource",
        entityId: cam.id,
        metadata: { notes: input.notes ?? null },
        ipHash: hashIp(req.ip)
      });
      res.json({
        id: cam.id,
        authorizationState: cam.authorizationState,
        lastVerifiedAt: cam.lastVerifiedAt
      });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/cameras/:id/health", (req, res, next) => {
    const cam = store.cameras.get(String(req.params.id));
    if (!cam) return next(new AppError(404, "NOT_FOUND", "Camera not found."));
    const history = store.cameraHealthChecks.get(cam.id) ?? [];
    return res.json({ history: history.slice(0, 50) });
  });
  admin.post("/cameras/:id/check", requireRole(CAMERA_MANAGER_ROLES), async (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, "NOT_FOUND", "Camera not found.");
      const timeoutMs = Math.min(15e3, Math.max(1500, Number(process.env.CAMERA_CHECK_TIMEOUT_MS ?? 8e3)));
      let status = "OFFLINE";
      let httpStatus = null;
      let latencyMs = 0;
      let note = "";
      try {
        const result = await safeFetchExternalPage(cam.viewerPageUrl, timeoutMs, 3);
        httpStatus = result.status;
        latencyMs = result.latencyMs;
        if (result.status >= 200 && result.status < 300) {
          status = "AVAILABLE";
          note = `Publisher page responded HTTP ${result.status} (${result.redirectsFollowed} redirect hop(s) validated).`;
        } else if (result.status === 429 || result.status >= 500) {
          status = "TEMPORARILY_UNAVAILABLE";
          note = `Publisher page returned HTTP ${result.status}.`;
        } else {
          status = "OFFLINE";
          note = `Publisher page returned HTTP ${result.status}.`;
        }
      } catch (err) {
        status = "OFFLINE";
        note = err instanceof Error ? `Reachability check failed: ${err.message}` : "Network error during check.";
      }
      const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
      cam.lastKnownStatus = status;
      cam.lastCheckedAt = checkedAt;
      const list = store.cameraHealthChecks.get(cam.id) ?? [];
      list.unshift({
        id: `hc-${crypto4.randomUUID().slice(0, 8)}`,
        cameraId: cam.id,
        checkedAt,
        status,
        httpStatus,
        latencyMs,
        note
      });
      store.cameraHealthChecks.set(cam.id, list.slice(0, 50));
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "camera.checked",
        entityType: "CameraSource",
        entityId: cam.id,
        metadata: { status, httpStatus },
        ipHash: hashIp(req.ip)
      });
      res.json({ status, httpStatus, latencyMs, note });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/ar", (_req, res) => {
    res.json({
      models: [...store.arModels.values()],
      experiences: [...store.arExperiences.values()]
    });
  });
  admin.post("/models", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const input = parseBody(arModelCreateSchema, req.body);
      const id = `arm-${crypto4.randomUUID().slice(0, 8)}`;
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
        verificationStatus: input.verificationStatus
      };
      store.arModels.set(id, model);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "model.created",
        entityType: "ArModel",
        entityId: id,
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ model });
    } catch (err) {
      next(err);
    }
  });
  admin.post("/locations/:id/ar-experiences", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const loc = store.findLocationByKey(String(req.params.id));
      if (!loc) throw new AppError(404, "NOT_FOUND", "Location not found.");
      const input = parseBody(arExperienceCreateSchema, req.body);
      const model = store.arModels.get(input.modelId);
      if (!model) throw new AppError(400, "BAD_REQUEST", "Referenced AR model does not exist.");
      const id = `arx-${crypto4.randomUUID().slice(0, 8)}`;
      const exp = {
        id,
        locationId: loc.id,
        title: input.title,
        periodLabel: input.periodLabel,
        anchorType: input.anchorType,
        supportedDevices: input.supportedDevices,
        verificationStatus: input.verificationStatus,
        version: input.version,
        preset: input.preset ?? "domed-basilica",
        model
      };
      store.arExperiences.set(id, exp);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "ar_experience.created",
        entityType: "ArExperience",
        entityId: id,
        metadata: { locationId: loc.id, modelId: model.id },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ experience: exp });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/submissions", (req, res) => {
    const status = typeof req.query.status === "string" && req.query.status ? req.query.status : void 0;
    const items = [...store.submissions.values()].filter((s) => !status || s.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((s) => store.mapSubmissionDTO(s));
    res.json({ submissions: items });
  });
  admin.post("/submissions/:id/moderate", requireRole(MEDIA_MODERATOR_ROLES), (req, res, next) => {
    try {
      const sub = store.submissions.get(String(req.params.id));
      if (!sub) throw new AppError(404, "NOT_FOUND", "Submission not found.");
      const input = parseBody(moderateSubmissionSchema, req.body);
      if (sub.status === input.decision) {
        throw new AppError(400, "BAD_REQUEST", "Submission is already in that status.");
      }
      sub.status = input.decision;
      sub.reviewerId = req.user.id;
      sub.reviewNotes = input.reviewNotes ?? null;
      sub.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      store.pushNotification(
        sub.userId,
        "MODERATION",
        `Submission ${input.decision.toLowerCase()}: ${sub.title}`,
        input.reviewNotes || `Moderators updated your contribution to ${input.decision}.`
      );
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: `submission.${input.decision.toLowerCase()}`,
        entityType: "UserSubmission",
        entityId: sub.id,
        metadata: { notes: input.reviewNotes ?? null },
        ipHash: hashIp(req.ip)
      });
      res.json({ id: sub.id, status: sub.status });
    } catch (err) {
      next(err);
    }
  });
  admin.post("/submissions/:id/promote", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const sub = store.submissions.get(String(req.params.id));
      if (!sub) throw new AppError(404, "NOT_FOUND", "Submission not found.");
      if (sub.status !== "APPROVED") {
        throw new AppError(400, "BAD_REQUEST", "Only APPROVED submissions can be promoted to draft content.");
      }
      if (!sub.locationId) {
        throw new AppError(400, "BAD_REQUEST", "Submission must be linked to a location before promotion.");
      }
      const loc = store.locations.get(sub.locationId);
      if (!loc) throw new AppError(404, "NOT_FOUND", "Linked location not found.");
      const input = parseBody(promoteSubmissionSchema, req.body);
      const srcId = `src-sub-${sub.id}`;
      store.sources.set(srcId, {
        id: srcId,
        title: sub.sourceName || sub.title,
        publisher: "Community submission (curator promoted)",
        url: sub.sourceUrl,
        sourceType: "COMMUNITY_SUBMISSION",
        license: "Contributor rights confirmed"
      });
      if (input.target === "claim") {
        loc.claims.push({
          id: `cl-sub-${crypto4.randomUUID().slice(0, 6)}`,
          text: `${sub.title}: ${sub.description}`,
          verificationStatus: "SINGLE_SOURCE",
          confidence: "MEDIUM",
          sourceId: srcId
        });
        sub.promotedTo = `claim:${loc.slug}`;
      } else {
        loc.events.push({
          id: `ev-sub-${crypto4.randomUUID().slice(0, 6)}`,
          title: sub.title,
          description: sub.description,
          startYear: input.startYear ?? null,
          endYear: input.startYear ?? null,
          datePrecision: input.startYear ? "EXACT_YEAR" : "UNKNOWN",
          periodLabel: "Community Draft",
          confidence: "MEDIUM",
          verificationStatus: "UNVERIFIED",
          sourceId: srcId
        });
        sub.promotedTo = `event:${loc.slug}`;
      }
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "submission.promoted",
        entityType: "UserSubmission",
        entityId: sub.id,
        metadata: { target: input.target, locationId: loc.id },
        ipHash: hashIp(req.ip)
      });
      res.json({ id: sub.id, promotedTo: sub.promotedTo });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/users", requireRole(SYSTEM_ADMIN_ROLES), (_req, res) => {
    res.json({ users: [...store.users.values()].map((u) => store.toUserDTO(u)) });
  });
  admin.patch("/users/:id/role", requireRole(["SUPER_ADMIN"]), (req, res, next) => {
    const target = store.users.get(String(req.params.id));
    if (!target) return next(new AppError(404, "NOT_FOUND", "User not found."));
    const nextRole = req.body?.role;
    if (!ROLES.includes(nextRole)) {
      return next(new AppError(400, "BAD_REQUEST", "Invalid role."));
    }
    if (target.role === "SUPER_ADMIN" && nextRole !== "SUPER_ADMIN") {
      const superAdmins = [...store.users.values()].filter((u) => u.role === "SUPER_ADMIN").length;
      if (superAdmins <= 1) {
        return next(new AppError(400, "BAD_REQUEST", "Cannot demote the last remaining SUPER_ADMIN."));
      }
    }
    target.role = nextRole;
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "user.role_changed",
      entityType: "User",
      entityId: target.id,
      metadata: { role: nextRole },
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  app.get("/downloads/HeritageAR.apk", (_req, res, next) => {
    const apkCandidates = [
      path2.resolve(process.cwd(), "public", "downloads", "HeritageAR.apk"),
      path2.resolve(process.cwd(), "dist", "downloads", "HeritageAR.apk")
    ];
    const localApkPath = apkCandidates.find((p) => {
      try {
        return fs2.statSync(p).isFile();
      } catch {
        return false;
      }
    });
    if (!localApkPath) return next(new AppError(404, "NOT_FOUND", "APK file not found."));
    res.setHeader("Content-Type", "application/vnd.android.package-archive");
    res.setHeader("Content-Disposition", 'attachment; filename="HeritageAR.apk"');
    return res.sendFile(localApkPath);
  });
  api.use("/admin", admin);
  api.use((_req, _res, next) => {
    next(new AppError(404, "NOT_FOUND", "API endpoint not found."));
  });
  app.use("/api/v1", api);
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({
        error: {
          code: err.code,
          message: err.message,
          ...err.details ? { details: err.details } : {}
        }
      });
    }
    if (err instanceof SyntaxError && "status" in err && err.status === 400) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "Malformed JSON request body."
        }
      });
    }
    if (err && typeof err === "object" && "status" in err) {
      const status = Number(err.status);
      if (Number.isInteger(status) && status >= 400 && status < 500) {
        const code = status === 413 ? "PAYLOAD_TOO_LARGE" : status === 415 ? "UNSUPPORTED_MEDIA_TYPE" : "BAD_REQUEST";
        const message = status === 413 ? "Request body is too large (maximum 64 KB)." : status === 415 ? "Unsupported request encoding or content type." : "Invalid request.";
        return res.status(status).json({ error: { code, message } });
      }
    }
    console.error("[HeritageAR] Unexpected server error:", err instanceof Error ? err.message : "unknown");
    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred."
      }
    });
  });
  if (process.env.NODE_ENV !== "test" && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      persistence = await initPersistence(store);
      if (persistence) console.log("[HeritageAR] Supabase persistence enabled");
    } catch (err) {
      console.error(
        "[HeritageAR] Supabase persistence unavailable, continuing in-memory:",
        err instanceof Error ? err.message : "unknown"
      );
      persistence = null;
    }
  }
  return { app, store, persistence, defense };
}

// server.ts
async function start() {
  const { app, persistence } = await createApp();
  const port = Number(process.env.PORT ?? 3e3);
  const host = "0.0.0.0";
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(process.cwd(), "dist");
    const assetsDir = path3.resolve(process.cwd(), "src/assets");
    if (fs3.existsSync(assetsDir)) {
      app.use("/src/assets", express2.static(assetsDir));
    }
    app.use(express2.static(distDir));
    app.use((req, res, next) => {
      if (req.method === "GET" && !req.path.startsWith("/api/") && !req.path.startsWith("/health")) {
        return res.sendFile(path3.join(distDir, "index.html"));
      }
      return next();
    });
  }
  const server = app.listen(port, host, () => {
    console.log(`HeritageAR listening on http://${host}:${port} (${isProd ? "production" : "development"})`);
  });
  server.headersTimeout = 2e4;
  server.requestTimeout = 3e4;
  server.keepAliveTimeout = 5e3;
  server.maxHeadersCount = 100;
  server.setTimeout(6e4);
  server.maxRequestsPerSocket = 1e3;
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`HeritageAR received ${signal}, flushing data and shutting down...`);
    server.close(() => {
      void (async () => {
        try {
          await persistence?.flush();
        } catch (err) {
          console.error("[HeritageAR] Failed to flush persistence on shutdown:", err instanceof Error ? err.message : err);
        } finally {
          persistence?.stop();
          process.exit(0);
        }
      })();
    });
    setTimeout(() => process.exit(0), 5e3).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
start().catch((err) => {
  console.error("Failed to start HeritageAR server:", err);
  process.exit(1);
});
