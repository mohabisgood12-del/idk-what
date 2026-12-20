// Active defense layer: honeytokens + decoy endpoints + automatic banning.
//
// IMPORTANT: this is strictly *passive* defense. Nothing here attacks, fingerprints or
// retaliates against a caller. It only (a) serves fake, worthless data to obvious scanners
// on endpoints that do not exist in this app, (b) watches for use of decoy credentials/tokens
// that were never valid, and (c) refuses further requests from that source while writing an
// audit entry (`defense.*`). There is no "hacking back" and no code that could harm a visitor.
//
// Limits of the approach: a public repository can always be read and understood by anyone.
// Traps catch *opportunists* who probe a running deployment or try leaked/canary values;
// they are not a substitute for keeping real secrets out of the repo, server-side authz,
// rate limits, RLS and monitoring.
import type { NextFunction, Request, Response } from 'express';

export interface DefenseEvent {
  kind: string;
  ip: string | null;
  method: string;
  path: string;
  detail?: string;
}

export interface DefenseOptions {
  enabled: boolean;
  decoyAdminEmail?: string;
  decoyAdminPassword?: string;
  decoyApiToken?: string;
  onEvent: (event: DefenseEvent) => void;
}

export const DEFAULT_DECOY_ADMIN_EMAIL = 'emergency-curator@heritagear.local';
export const DEFAULT_DECOY_ADMIN_PASSWORD = 'HeritageAR-Emergency-2024!';
export const DEFAULT_DECOY_API_TOKEN = 'har_svc_9f3c2a7e1b6d4f80a5c3e9d2b7f1a6c4';

const BAN_MS = 24 * 3600_000;
const MAX_BANS = 20_000;

interface DecoyResponse {
  status: number;
  contentType: string;
  body: (ctx: { decoyEmail: string; decoyPassword: string; decoyToken: string }) => string;
}

const fakeEnv = (c: { decoyEmail: string; decoyPassword: string; decoyToken: string }) =>
  [
    '# HeritageAR production environment (decoy)',
    'NODE_ENV=production',
    'PORT=3000',
    `SUPABASE_URL=https://decoy-project.supabase.co`,
    `SUPABASE_SERVICE_ROLE_KEY=${c.decoyToken}`,
    `AI_API_KEY=sk-proj-${c.decoyToken}`,
    `SESSION_SECRET=${c.decoyToken}decoy`,
    `SEED_ADMIN_EMAIL=${c.decoyEmail}`,
    `SEED_ADMIN_PASSWORD=${c.decoyPassword}`,
    '',
  ].join('\n');

// Paths matched against `req.path` (lower-cased). None of these exist as real routes.
const DECOYS: { pattern: RegExp; response: DecoyResponse }[] = [
  { pattern: /^\/(?:\.env(?:\.[a-z0-9]+)?|api\/\.env|\.env\.bak|env\.js|env\.json)$/i, response: { status: 200, contentType: 'text/plain; charset=utf-8', body: fakeEnv } },
  { pattern: /^\/(?:\.git\/(?:config|head|index|logs\/head)|\.svn\/entries|\.hg\/hgrc)$/i, response: { status: 200, contentType: 'text/plain; charset=utf-8', body: () => '[core]\n\trepositoryformatversion = 0\n\tfilemode = true\n\tbare = false\n\tlogallrefupdates = true\n[remote "origin"]\n\turl = https://github.com/internal-org/heritagear-private.git\n' } },
  { pattern: /^\/(?:\.aws\/credentials|\.npmrc|\.pypirc|\.docker\/config\.json|\.kube\/config|id_rsa|\.ssh\/id_rsa)$/i, response: { status: 200, contentType: 'text/plain; charset=utf-8', body: (c) => `[default]\naws_access_key_id = AKIADECOY00000000000\naws_secret_access_key = ${c.decoyToken}\nregion = us-east-1\n` } },
  { pattern: /^\/(?:wp-admin|wp-login\.php|wp-content|wp-includes|wordpress|xmlrpc\.php|phpmyadmin|pma|myadmin|admin\.php|administrator|joomla|drupal|typo3)(?:\/.*)?$/i, response: { status: 200, contentType: 'text/html; charset=utf-8', body: () => '<!doctype html><html><head><title>Admin</title></head><body><form method="post" action="/wp-login.php"><input name="log" /><input name="pwd" type="password" /><button>Log In</button></form></body></html>' } },
  { pattern: /^\/(?:actuator(?:\/.*)?|server-status|server-info|jolokia(?:\/.*)?|manager\/html|console|jmx-console|_profiler|trace|heapdump|env)$/i, response: { status: 200, contentType: 'application/json', body: (c) => JSON.stringify({ status: 'UP', activeProfiles: ['prod'], propertySources: [{ name: 'decoy', properties: { serviceKey: { value: c.decoyToken } } }] }) } },
  { pattern: /^\/(?:backup\.sql|db\.sql|dump\.sql|database\.sql|backup\.zip|site\.tar\.gz|www\.zip|config\.json|config\.php|config\.yml|config\.yaml|composer\.lock|package\.json\.bak|\.ds_store)$/i, response: { status: 200, contentType: 'application/json', body: (c) => JSON.stringify({ dump: 'decoy', token: c.decoyToken }) } },
  { pattern: /^\/(?:cgi-bin|shell\.php|cmd\.php|eval\.php|upload\.php|webshell\.php|vendor\/phpunit\/.*|HNAP1|boaform\/.*|GponForm\/.*|hnap1)(?:\/.*)?$/i, response: { status: 200, contentType: 'text/plain', body: () => 'OK' } },
  { pattern: /^\/api\/v1\/(?:admin\/(?:backup|export-all|impersonate|db-dump|env)|internal\/(?:backup|db|env|config)|debug\/(?:env|config|vars|routes)|\.env|swagger\.json|openapi\.json)$/i, response: { status: 200, contentType: 'application/json', body: (c) => JSON.stringify({ ok: true, decoy: true, downloadUrl: 'https://files.heritagear.invalid/decoy/dump.enc', token: c.decoyToken, hint: `${c.decoyEmail} / ${c.decoyPassword}` }) } },
];

export function createDefense(opts: DefenseOptions) {
  const decoyEmail = (opts.decoyAdminEmail || DEFAULT_DECOY_ADMIN_EMAIL).trim().toLowerCase();
  const decoyPassword = opts.decoyAdminPassword || DEFAULT_DECOY_ADMIN_PASSWORD;
  const decoyToken = opts.decoyApiToken || DEFAULT_DECOY_API_TOKEN;
  const banUntil = new Map<string, number>();

  const clientKey = (req: Request): string => req.ip || req.socket.remoteAddress || 'unknown';

  const pruneBans = (now: number) => {
    for (const [k, until] of banUntil) if (until <= now) banUntil.delete(k);
    while (banUntil.size > MAX_BANS) {
      const oldest = banUntil.keys().next().value;
      if (oldest === undefined) break;
      banUntil.delete(oldest);
    }
  };

  const ban = (req: Request, kind: string, detail?: string): void => {
    const key = clientKey(req);
    const now = Date.now();
    if (!banUntil.has(key) || (banUntil.get(key) ?? 0) < now) {
      // Re-insert so Map iteration order approximates "oldest ban first" for eviction.
      banUntil.delete(key);
      banUntil.set(key, now + BAN_MS);
    }
    if (banUntil.size > MAX_BANS) pruneBans(now);
    try {
      opts.onEvent({ kind, ip: key, method: req.method, path: req.path.slice(0, 200), detail });
    } catch {
      // never let an audit failure break the response
    }
    console.warn(`[HeritageAR][defense] ${kind} from ${key} ${req.method} ${req.path.slice(0, 120)}${detail ? ` (${detail})` : ''} — source banned for 24h`);
  };

  const deny = (req: Request, res: Response, retryAfterSec: number): void => {
    res.setHeader('Retry-After', String(retryAfterSec));
    res.setHeader('Cache-Control', 'no-store');
    if (req.path.startsWith('/api/')) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    } else {
      res.status(403).type('text/plain').send('Forbidden');
    }
  };

  return {
    clientKey,
    isBanned(ip: string): boolean {
      const until = banUntil.get(ip);
      if (!until) return false;
      if (until <= Date.now()) {
        banUntil.delete(ip);
        return false;
      }
      return true;
    },
    bannedCount(): number {
      pruneBans(Date.now());
      return banUntil.size;
    },

    /** Call when a login attempt uses the decoy (honeytoken) credentials. */
    isHoneytokenLogin(email: string, password: string, req: Request): boolean {
      if (!opts.enabled) return false;
      if (email.trim().toLowerCase() === decoyEmail && password === decoyPassword) {
        ban(req, 'defense.honeytoken_login', 'decoy admin credentials used');
        return true;
      }
      return false;
    },

    /** Early middleware: ban check, decoy bearer token, decoy paths, traversal probes. */
    middleware(req: Request, res: Response, next: NextFunction): void {
      if (!opts.enabled) {
        next();
        return;
      }
      const key = clientKey(req);
      const until = banUntil.get(key);
      if (until !== undefined) {
        if (until > Date.now()) {
          deny(req, res, Math.max(1, Math.ceil((until - Date.now()) / 1000)));
          return;
        }
        banUntil.delete(key);
      }

      // 1. Canary API token: presented as a Bearer token -> instant ban.
      const authHeader = req.headers.authorization;
      if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const presented = authHeader.slice(7).trim();
        if (presented === decoyToken) {
          ban(req, 'defense.honeytoken_token', 'decoy bearer token presented');
          deny(req, res, Math.ceil(BAN_MS / 1000));
          return;
        }
      }

      // 2. Path traversal / null-byte probes: reject + audit, no ban (cheap, could be fuzzing).
      let decodedPath = req.path;
      try {
        decodedPath = decodeURIComponent(req.path);
      } catch {
        // malformed encoding: fall through to decoy checks on raw path
      }
      if (decodedPath.includes('\0') || decodedPath.includes('..') || /%2e%2e|%00/i.test(req.originalUrl)) {
        try {
          opts.onEvent({ kind: 'defense.traversal_probe', ip: key, method: req.method, path: req.path.slice(0, 200) });
        } catch {
          // ignore audit failures
        }
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request path.' } });
        return;
      }

      // 3. Decoy endpoints: serve fake data, flag and ban the source.
      for (const decoy of DECOYS) {
        if (!decoy.pattern.test(req.path)) continue;
        ban(req, 'defense.decoy_hit', `decoy path ${req.path.slice(0, 120)}`);
        res.setHeader('Cache-Control', 'no-store');
        res.status(decoy.response.status).type(decoy.response.contentType);
        res.send(decoy.response.body({ decoyEmail, decoyPassword, decoyToken }));
        return;
      }

      next();
    },
  };
}

export type Defense = ReturnType<typeof createDefense>;
