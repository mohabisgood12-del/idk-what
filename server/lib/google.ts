// Google Sign-In ID token verification (no external dependencies).
//
// The website (Google Identity Services) and the Android app (Credential Manager) both obtain a
// signed Google ID token ("credential") and POST it to /api/v1/auth/google. This module verifies
// the RS256 signature against Google's published JWKS and validates the standard claims before
// the caller trusts the identity.
import crypto from 'node:crypto';

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const JWKS_DEFAULT_TTL_MS = 60 * 60_000;
const JWKS_MIN_REFRESH_MS = 30_000;

interface Jwk {
  kty?: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
}

let cachedKeys = new Map<string, Jwk>();
let cacheExpiresAt = 0;
let lastFetchAt = 0;

export class GoogleTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleTokenError';
  }
}

/** Configured Google OAuth client IDs (comma separated). Empty when Google auth is disabled. */
export function googleClientIds(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = [env.GOOGLE_CLIENT_ID ?? '', env.GOOGLE_CLIENT_IDS ?? ''].join(',');
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function decodeSegment(segment: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new GoogleTokenError('Malformed token');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new GoogleTokenError('Malformed token');
  }
  return parsed as Record<string, unknown>;
}

async function fetchJwks(force: boolean): Promise<Map<string, Jwk>> {
  const now = Date.now();
  if (!force && cachedKeys.size > 0 && now < cacheExpiresAt) return cachedKeys;
  if (force && now - lastFetchAt < JWKS_MIN_REFRESH_MS) return cachedKeys;
  lastFetchAt = now;
  const res = await fetch(GOOGLE_JWKS_URL, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new GoogleTokenError('Unable to fetch Google signing keys');
  const body = (await res.json()) as { keys?: Jwk[] };
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new GoogleTokenError('Google signing keys unavailable');
  }
  const next = new Map<string, Jwk>();
  for (const key of body.keys) {
    if (key && typeof key.kid === 'string' && key.kty === 'RSA') next.set(key.kid, key);
  }
  cachedKeys = next;
  cacheExpiresAt = now + JWKS_DEFAULT_TTL_MS;
  return cachedKeys;
}

export function resetGoogleJwksCacheForTests(): void {
  cachedKeys = new Map();
  cacheExpiresAt = 0;
  lastFetchAt = 0;
}

export async function verifyGoogleIdToken(
  idToken: string,
  options?: { clientIds?: string[]; nowMs?: number },
): Promise<GoogleIdentity> {
  const allowedAudiences = options?.clientIds ?? googleClientIds();
  if (allowedAudiences.length === 0) throw new GoogleTokenError('Google sign-in is not configured');

  const parts = idToken.split('.');
  if (parts.length !== 3) throw new GoogleTokenError('Malformed token');
  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const header = decodeSegment(headerSegment);
  const payload = decodeSegment(payloadSegment);

  if (header.alg !== 'RS256') throw new GoogleTokenError('Unsupported token algorithm');
  const kid = typeof header.kid === 'string' ? header.kid : '';
  if (!kid) throw new GoogleTokenError('Missing key id');

  let keys = await fetchJwks(false);
  let jwk = keys.get(kid);
  if (!jwk) {
    // Unknown kid: refresh once (Google rotates keys), with a small refresh throttle.
    keys = await fetchJwks(true);
    jwk = keys.get(kid);
  }
  if (!jwk) throw new GoogleTokenError('Unknown signing key');

  let publicKey: crypto.KeyObject;
  try {
    publicKey = crypto.createPublicKey({
      key: jwk as { kty: 'RSA'; n: string; e: string },
      format: 'jwk',
    });
  } catch {
    throw new GoogleTokenError('Invalid signing key');
  }
  const signature = Buffer.from(signatureSegment, 'base64url');
  const signingInput = Buffer.from(`${headerSegment}.${payloadSegment}`, 'utf8');
  const valid = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
  if (!valid) throw new GoogleTokenError('Invalid token signature');

  const now = options?.nowMs ?? Date.now();
  const nowSec = Math.floor(now / 1000);
  const iss = typeof payload.iss === 'string' ? payload.iss : '';
  if (!GOOGLE_ISSUERS.has(iss)) throw new GoogleTokenError('Invalid token issuer');

  const aud = payload.aud;
  const audList = Array.isArray(aud) ? aud.filter((a): a is string => typeof a === 'string') : typeof aud === 'string' ? [aud] : [];
  if (!audList.some((a) => allowedAudiences.includes(a))) {
    throw new GoogleTokenError('Token audience does not match this application');
  }

  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  if (!exp || exp + 60 < nowSec) throw new GoogleTokenError('Token has expired');
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  if (iat && iat - 300 > nowSec) throw new GoogleTokenError('Token issued in the future');
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : 0;
  if (nbf && nbf - 60 > nowSec) throw new GoogleTokenError('Token is not yet valid');

  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!sub || !email) throw new GoogleTokenError('Token is missing account details');
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
  if (!emailVerified) throw new GoogleTokenError('Google account email is not verified');

  const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim().slice(0, 80) : null;
  const picture = typeof payload.picture === 'string' && /^https:\/\//i.test(payload.picture) ? payload.picture : null;

  return { sub, email, emailVerified, name, picture };
}
