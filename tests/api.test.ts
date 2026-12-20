import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../server/app.ts';
import { createStore } from '../server/store.ts';
import { SupabasePersistence } from '../server/db/persistence.ts';
import { SupabaseRestClient } from '../server/db/supabase.ts';
import { assertSafeExternalUrl } from '../server/lib/security.ts';

async function startTestServer() {
  process.env.NODE_ENV = 'test';
  const { app, store } = await createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl, store };
}

test('HeritageAR API & security hardening suite', async (t) => {
  const { server, baseUrl, store } = await startTestServer();
  t.after(() => server.close());

  await t.test('returns 120 global seeded locations with multilingual translations', async () => {
    const res = await fetch(`${baseUrl}/api/v1/locations?limit=200&lang=tr`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { items: { slug: string; localizedName: string }[]; total: number };
    assert.ok(data.total >= 115, `Expected at least 115 global locations, got ${data.total}`);
    const hs = data.items.find((l) => l.slug === 'hagia-sophia');
    assert.equal(hs?.localizedName, 'Ayasofya');
    const col = data.items.find((l) => l.slug === 'colosseum');
    assert.equal(col?.localizedName, 'Kolezyum');
    const giza = data.items.find((l) => l.slug === 'great-pyramids-of-giza');
    assert.equal(giza?.localizedName, 'Gize Piramitleri');
  });

  await t.test('public cameras strictly exclude PENDING_REVIEW and OFFLINE records', async () => {
    const res = await fetch(`${baseUrl}/api/v1/cameras`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { cameras: { authorizationState: string; lastKnownStatus: string }[] };
    assert.ok(data.cameras.length >= 60, `Expected at least 60 global public cameras, got ${data.cameras.length}`);
    for (const c of data.cameras) {
      assert.equal(c.authorizationState, 'AUTHORIZED');
      assert.notEqual(c.lastKnownStatus, 'OFFLINE');
    }
  });

  await t.test('world districts index includes all 81 Turkish provinces and global regions', async () => {
    const res = await fetch(`${baseUrl}/api/v1/world/districts`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      districts: { name: string; region: string }[];
      turkeyProvinceCount: number;
      allTotal: number;
    };
    assert.equal(data.turkeyProvinceCount, 81, `Expected 81 TR provinces, got ${data.turkeyProvinceCount}`);
    assert.ok(data.allTotal >= 150, `Expected at least 150 indexed districts, got ${data.allTotal}`);

    const trRes = await fetch(`${baseUrl}/api/v1/world/districts?region=T%C3%BCrkiye&q=kad%C4%B1k%C3%B6y`);
    assert.equal(trRes.status, 200);
    const trData = (await trRes.json()) as { districts: { name: string }[] };
    assert.ok(trData.districts.some((d) => d.name === 'Kadıköy'));
  });

  await t.test('world search endpoint rejects too-short query with 400 BAD_REQUEST', async () => {
    const res = await fetch(`${baseUrl}/api/v1/world/search?q=a`);
    assert.equal(res.status, 400);
    const data = (await res.json()) as { error: { code: string } };
    assert.equal(data.error.code, 'BAD_REQUEST');
  });

  await t.test('maps malformed JSON body explicitly to 400 BAD_REQUEST', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email": broken',
    });
    assert.equal(res.status, 400);
    const data = (await res.json()) as { error: { code: string } };
    assert.equal(data.error.code, 'BAD_REQUEST');
  });

  await t.test('Turkish diacritic-tolerant search resolves ayasofya and selymbria', async () => {
    const res = await fetch(`${baseUrl}/api/v1/search?q=ayasofya`);
    const data = (await res.json()) as { results: { slug: string }[] };
    assert.equal(data.results[0]?.slug, 'hagia-sophia');

    const res2 = await fetch(`${baseUrl}/api/v1/search?q=selymbria`);
    const data2 = (await res2.json()) as { results: { slug: string }[] };
    assert.ok(data2.results.some((r) => r.slug === 'selymbria'));
  });

  await t.test('quiz endpoint never leaks correctIndex before submission', async () => {
    const res = await fetch(`${baseUrl}/api/v1/quizzes/qz-byzantine`);
    const data = (await res.json()) as { questions: Record<string, unknown>[] };
    assert.equal(data.questions.length, 4);
    for (const q of data.questions) {
      assert.equal('correctIndex' in q, false);
      assert.equal('explanation' in q, false);
    }
  });

  await t.test('assistant extractive fallback cites recorded sources without external calls', async () => {
    const res = await fetch(`${baseUrl}/api/v1/assistant/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'When was Hagia Sophia built?' }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as { mode: string; citations: unknown[]; locationId: string };
    assert.equal(data.mode, 'extractive_fallback');
    assert.equal(data.locationId, 'loc-hagia-sophia');
    assert.ok(data.citations.length >= 1);
  });

  await t.test('SSRF guard blocks loopback, metadata, private IPs, and embedded credentials', async () => {
    await assert.rejects(() => assertSafeExternalUrl('http://127.0.0.1/admin'));
    await assert.rejects(() => assertSafeExternalUrl('http://169.254.169.254/latest/meta-data/'));
    await assert.rejects(() => assertSafeExternalUrl('http://10.0.0.1/internal'));
    await assert.rejects(() => assertSafeExternalUrl('https://user:pass@example.org/'));
    await assert.rejects(() => assertSafeExternalUrl('file:///etc/passwd'));
  });

  await t.test('one-time admin bootstrap, camera separation of duties, promotion, and audited account deletion', async () => {
    // Bootstrap admin
    const bootRes = await fetch(`${baseUrl}/api/v1/auth/admin-bootstrap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.local', password: 'StrongTestPassword123!' }),
    });
    assert.equal(bootRes.status, 201);
    const { token: adminToken } = (await bootRes.json()) as { token: string };

    // Second bootstrap attempt is locked
    const bootAgain = await fetch(`${baseUrl}/api/v1/auth/admin-bootstrap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'attacker@test.local', password: 'StrongTestPassword123!' }),
    });
    assert.equal(bootAgain.status, 409);

    // The last remaining SUPER_ADMIN can never be demoted (prevents platform lockout)
    const bootstrapUser = [...store.users.values()].find((u) => u.email === 'admin@test.local')!;
    const demoteRes = await fetch(`${baseUrl}/api/v1/admin/users/${bootstrapUser.id}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ role: 'USER' }),
    });
    assert.equal(demoteRes.status, 400);
    assert.equal([...store.users.values()].find((u) => u.id === bootstrapUser.id)?.role, 'SUPER_ADMIN');

    // Reject creating camera directly as AUTHORIZED
    const badCam = await fetch(`${baseUrl}/api/v1/admin/cameras`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Forbidden Direct Auth Cam',
        publisher: 'Test Pub',
        publisherWebsite: 'https://example.org',
        viewerPageUrl: 'https://example.org/cam',
        category: 'CITY_WEBCAM',
        latitude: 41.01,
        longitude: 28.97,
        streamType: 'EXTERNAL_LINK',
        accessConditions: 'Public page',
        authorizationState: 'AUTHORIZED',
      }),
    });
    assert.equal(badCam.status, 400);

    // Register ordinary user & test audited deletion
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@test.local', password: 'ReaderPassword123!' }),
    });
    assert.equal(regRes.status, 201);
    const { token: userToken } = (await regRes.json()) as { token: string };

    // User blocked from admin stats
    const forbiddenRes = await fetch(`${baseUrl}/api/v1/admin/stats`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(forbiddenRes.status, 403);

    // User submits a note -> admin approves -> promotes to draft claim
    const subRes = await fetch(`${baseUrl}/api/v1/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({
        locationId: 'loc-hagia-sophia',
        type: 'HISTORICAL_INFORMATION',
        title: 'Buttress reinforcement note',
        description: 'Added historic buttress reference documented in restoration survey archives.',
        sourceName: 'Survey Archive',
        sourceUrl: 'https://example.org/survey',
        rightsConfirmed: true,
      }),
    });
    assert.equal(subRes.status, 201);
    const { submission } = (await subRes.json()) as { submission: { id: string } };

    const modRes = await fetch(`${baseUrl}/api/v1/admin/submissions/${submission.id}/moderate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ decision: 'APPROVED', reviewNotes: 'Source verified.' }),
    });
    assert.equal(modRes.status, 200);

    const promoRes = await fetch(`${baseUrl}/api/v1/admin/submissions/${submission.id}/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ target: 'claim' }),
    });
    assert.equal(promoRes.status, 200);

    // Account deletion writes anonymized audit entry
    const delRes = await fetch(`${baseUrl}/api/v1/auth/account`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ password: 'ReaderPassword123!' }),
    });
    assert.equal(delRes.status, 204);
    assert.ok(store.auditLogs.some((a) => a.action === 'auth.account_deleted' && a.actorId === null));
  });

  await t.test('unknown /api/v1/* routes return 404 JSON instead of HTML fallback', async () => {
    const res = await fetch(`${baseUrl}/api/v1/nonexistent-endpoint`);
    assert.equal(res.status, 404);
    const ct = res.headers.get('content-type') || '';
    assert.ok(ct.includes('application/json'), `Expected JSON content-type, got ${ct}`);
    const data = (await res.json()) as { error: { code: string } };
    assert.equal(data.error.code, 'NOT_FOUND');
  });

  await t.test('global provinces directory returns filtered real states across Europe', async () => {
    const res = await fetch(`${baseUrl}/api/v1/world/provinces?region=Europe&limit=10`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { items: { name: string; countryCode: string }[]; total: number };
    assert.ok(data.total > 100, `Expected >100 European provinces, got ${data.total}`);
    assert.equal(data.items.length, 10);
    assert.ok(data.items[0]?.name && data.items[0]?.countryCode);
  });

  await t.test('atlas epochs endpoint returns 6 epochs with real numeric counts', async () => {
    const res = await fetch(`${baseUrl}/api/v1/atlas/epochs`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as {
      epochs: { id: string; figuresCount: number; civilizationsCount: number; monumentsCount: number }[];
    };
    assert.equal(data.epochs.length, 6);
    for (const ep of data.epochs) {
      assert.equal(typeof ep.figuresCount, 'number');
      assert.equal(typeof ep.civilizationsCount, 'number');
      assert.equal(typeof ep.monumentsCount, 'number');
    }
  });

  await t.test('topic categories endpoint rejects unknown slug with 400 BAD_REQUEST', async () => {
    const res = await fetch(`${baseUrl}/api/v1/categories/explore?slug=invalid-topic`);
    assert.equal(res.status, 400);
    const data = (await res.json()) as { error: { code: string } };
    assert.equal(data.error.code, 'BAD_REQUEST');
  });

  await t.test('dev reset-token inbox is closed unless DEV_INBOX_ENABLED=true', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/dev-inbox?email=admin@test.local`);
    assert.equal(res.status, 404);
    // A reset request must not capture the raw token anywhere when the inbox is disabled.
    const forgot = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.local' }),
    });
    assert.equal(forgot.status, 202);
    assert.equal(store.devInbox.length, 0);
  });

  await t.test('logout revokes the session token immediately', async () => {
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'logout@test.local', password: 'LogoutPassword123!' }),
    });
    const { token } = (await reg.json()) as { token: string };
    const meBefore = await fetch(`${baseUrl}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(meBefore.status, 200);
    const out = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(out.status, 204);
    const meAfter = await fetch(`${baseUrl}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(meAfter.status, 401);
  });

  await t.test('account deletion purges personal data (quiz results, achievements, notifications)', async () => {
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'gdpr@test.local', password: 'GdprPassword123!' }),
    });
    const { token, user } = (await reg.json()) as { token: string; user: { id: string } };
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    // Generate a quiz result, bookmark (achievement + notification) for this user.
    const quiz = (await (await fetch(`${baseUrl}/api/v1/quizzes/qz-byzantine`)).json()) as { questionCount: number };
    await fetch(`${baseUrl}/api/v1/quizzes/qz-byzantine/submit`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ answers: Array.from({ length: quiz.questionCount }, () => 0) }),
    });
    await fetch(`${baseUrl}/api/v1/me/bookmarks`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ locationId: 'loc-hagia-sophia' }),
    });
    assert.ok(store.quizResults.some((r) => r.userId === user.id));
    assert.ok(store.userAchievements.some((a) => a.userId === user.id));
    assert.ok(store.notifications.some((n) => n.userId === user.id));

    const del = await fetch(`${baseUrl}/api/v1/auth/account`, {
      method: 'DELETE',
      headers: auth,
      body: JSON.stringify({ password: 'GdprPassword123!' }),
    });
    assert.equal(del.status, 204);
    assert.ok(!store.quizResults.some((r) => r.userId === user.id));
    assert.ok(!store.userAchievements.some((a) => a.userId === user.id));
    assert.ok(!store.notifications.some((n) => n.userId === user.id));
    assert.ok(!store.bookmarks.some((b) => b.userId === user.id));
  });

  await t.test('login lockout throttles distributed guessing per account', async () => {
    const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'lockme@test.local', password: 'LockedPassword123!' }),
    });
    assert.equal(reg.status, 201);
    for (let i = 0; i < 8; i += 1) {
      const bad = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `203.0.113.${i + 1}` },
        body: JSON.stringify({ email: 'lockme@test.local', password: 'WrongPassword123!' }),
      });
      assert.equal(bad.status, 401);
    }
    // 9th attempt is locked even with the *correct* password, regardless of source IP.
    const locked = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.200' },
      body: JSON.stringify({ email: 'lockme@test.local', password: 'LockedPassword123!' }),
    });
    assert.equal(locked.status, 429);
    assert.ok(Number(locked.headers.get('retry-after')) > 0);
  });

  await t.test('concurrent admin bootstrap race lets exactly one caller win', async () => {
    const fresh = await startTestServer();
    try {
      const attempts = await Promise.all(
        Array.from({ length: 6 }, (_, i) =>
          fetch(`${fresh.baseUrl}/api/v1/auth/admin-bootstrap`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: `race${i}@test.local`, password: 'RacePassword123!' }),
          }),
        ),
      );
      const statuses = attempts.map((r) => r.status).sort();
      assert.equal(statuses.filter((s) => s === 201).length, 1, `Expected exactly one 201, got ${statuses}`);
      assert.equal(statuses.filter((s) => s === 409).length, 5, `Expected five 409s, got ${statuses}`);
      const admins = [...fresh.store.users.values()].filter((u) => u.role === 'SUPER_ADMIN');
      assert.equal(admins.length, 1);
      assert.ok(fresh.store.sessions.size === 1);
    } finally {
      fresh.server.close();
    }
  });

  await t.test('rate limits cannot be bypassed by spoofing X-Forwarded-For, and 429s include Retry-After', async () => {
    const prev = process.env.TEST_RATE_LIMITS;
    process.env.TEST_RATE_LIMITS = 'on';
    const limited = await startTestServer();
    try {
      let lastStatus = 0;
      let retryAfter: string | null = null;
      for (let i = 0; i < 65; i += 1) {
        const res = await fetch(`${limited.baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `198.51.100.${i + 1}` },
          body: JSON.stringify({ email: 'nobody@test.local', password: 'whatever' }),
        });
        lastStatus = res.status;
        if (res.status === 429) {
          retryAfter = res.headers.get('retry-after');
          break;
        }
      }
      assert.equal(lastStatus, 429, 'socket-level limiter must trigger even when X-Forwarded-For rotates');
      assert.ok(retryAfter && Number(retryAfter) > 0, 'Retry-After header must be present on 429');
    } finally {
      limited.server.close();
      if (prev === undefined) delete process.env.TEST_RATE_LIMITS;
      else process.env.TEST_RATE_LIMITS = prev;
    }
  });

  await t.test('decoy endpoints serve fake data, are audited, and ban the probing IP', async () => {
    const fresh = await startTestServer();
    try {
      // 1. A classic scanner path gets a believable decoy and is logged.
      const envProbe = await fetch(`${fresh.baseUrl}/.env`);
      assert.equal(envProbe.status, 200);
      const body = await envProbe.text();
      assert.ok(body.includes('SUPABASE_SERVICE_ROLE_KEY='));
      assert.ok(fresh.store.auditLogs.some((l) => l.action === 'defense.decoy_hit' && l.entityType === 'Defense'));

      // 2. The source IP is now blocked for everything, including legitimate API calls.
      const banned = await fetch(`${fresh.baseUrl}/api/v1/locations`);
      assert.equal(banned.status, 403);
      assert.ok(Number(banned.headers.get('retry-after')) > 0);
    } finally {
      fresh.server.close();
      await new Promise((r) => fresh.server.once('close', r));
    }

    // 3. Path traversal probes are rejected without necessarily banning the caller.
    const fresh2 = await startTestServer();
    try {
      const trav = await fetch(`${fresh2.baseUrl}/api/v1/..%2f..%2fetc/passwd`);
      assert.equal(trav.status, 400);
      const stillOk = await fetch(`${fresh2.baseUrl}/api/v1/locations?limit=1`);
      assert.equal(stillOk.status, 200);
    } finally {
      fresh2.server.close();
      await new Promise((r) => fresh2.server.once('close', r));
    }
  });

  await t.test('honeytoken admin login is rejected, logged, and bans the caller', async () => {
    const fresh = await startTestServer();
    try {
      const res = await fetch(`${fresh.baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'emergency-curator@heritagear.local',
          password: 'HeritageAR-Emergency-2024!',
        }),
      });
      assert.equal(res.status, 401);
      assert.ok(fresh.store.auditLogs.some((l) => l.action === 'defense.honeytoken_login'));
      const after = await fetch(`${fresh.baseUrl}/api/v1/auth/me`);
      assert.equal(after.status, 403);
    } finally {
      fresh.server.close();
      await new Promise((r) => fresh.server.once('close', r));
    }
  });

  await t.test('decoy bearer token triggers an immediate ban', async () => {
    const fresh = await startTestServer();
    try {
      const res = await fetch(`${fresh.baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: 'Bearer har_svc_9f3c2a7e1b6d4f80a5c3e9d2b7f1a6c4' },
      });
      assert.equal(res.status, 403);
      assert.ok(fresh.store.auditLogs.some((l) => l.action === 'defense.honeytoken_token'));
    } finally {
      fresh.server.close();
      await new Promise((r) => fresh.server.once('close', r));
    }
  });

  await t.test('Supabase persistence loads, upserts, deletes and skips unchanged rows', async () => {
    // Minimal in-process mock of the PostgREST endpoints used by SupabaseRestClient.
    const tables = new Map<string, Map<string, Record<string, unknown>>>();
    const requests: { method: string; url: string }[] = [];
    const mock = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c as Buffer));
      req.on('end', () => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1');
        const table = decodeURIComponent(url.pathname.replace(/^\/rest\/v1\//, ''));
        requests.push({ method: req.method ?? 'GET', url: req.url ?? '' });
        if (req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify([...tables.get(table)?.values() ?? []]));
          return;
        }
        if (req.method === 'POST') {
          const rows = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>[];
          const bucket = tables.get(table) ?? new Map<string, Record<string, unknown>>();
          const conflictCols = (url.searchParams.get('on_conflict') ?? 'id').split(',');
          for (const row of rows) {
            const key = conflictCols.map((c) => String(row[c])).join('|');
            bucket.set(key, row);
          }
          tables.set(table, bucket);
          res.writeHead(201).end();
          return;
        }
        if (req.method === 'DELETE') {
          const bucket = tables.get(table);
          if (bucket) {
            const m = /^([^=]+)=in\.\((.*)\)$/.exec([...url.searchParams.entries()][0]?.join('=') ?? '');
            if (m) {
              const values = new Set((m[2].match(/"(?:[^"\\]|\\.)*"/g) ?? []).map((s) => JSON.parse(s.replace(/\\(.)/g, '\\$1')) as string));
              for (const [k, row] of bucket) if (values.has(String(row[m[1]]))) bucket.delete(k);
            }
          }
          res.writeHead(204).end();
          return;
        }
        res.writeHead(405).end();
      });
    });
    await new Promise<void>((r) => mock.listen(0, '127.0.0.1', r));
    const port = (mock.address() as { port: number }).port;
    try {
      const store = createStore();
      const client = new SupabaseRestClient({ url: `http://127.0.0.1:${port}`, serviceRoleKey: 'test-service-key' });
      const persistence = new SupabasePersistence(store, client);
      await persistence.load();

      // Insert a user with a tricky id (quotes/comma) and verify the row lands in Supabase.
      const userId = 'usr-test-"quoted",id';
      store.users.set(userId, {
        id: userId,
        email: 'persist@test.local',
        passwordHash: 'hash',
        displayName: 'Persist',
        role: 'USER',
        preferredLanguage: 'en',
        createdAt: new Date().toISOString(),
      });
      await persistence.sync();
      assert.equal(tables.get('app_users')?.size, 1);
      assert.equal(tables.get('app_users')?.get(userId)?.email, 'persist@test.local');

      // Nothing changed -> no further write requests.
      const writesBefore = requests.filter((r) => r.method !== 'GET').length;
      await persistence.sync();
      const writesAfter = requests.filter((r) => r.method !== 'GET').length;
      assert.equal(writesAfter, writesBefore, 'unchanged state must not generate writes');

      // Deleting the user removes the row remotely (delete filter escaping must work too).
      store.users.delete(userId);
      await persistence.sync();
      assert.equal(tables.get('app_users')?.size, 0);

      // Loading existing rows back into a fresh store restores users.
      store.users.set('usr-reload', {
        id: 'usr-reload',
        email: 'reload@test.local',
        passwordHash: 'hash2',
        displayName: 'Reload',
        role: 'USER',
        preferredLanguage: 'en',
        createdAt: new Date().toISOString(),
      });
      await persistence.sync();
      const store2 = createStore();
      const persistence2 = new SupabasePersistence(store2, client);
      await persistence2.load();
      assert.equal(store2.users.get('usr-reload')?.email, 'reload@test.local');
      persistence.stop();
      persistence2.stop();
    } finally {
      mock.close();
    }
  });

  await t.test('Google Sign-In creates, links and authenticates users via verified ID tokens', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'test-kid-1', alg: 'RS256', use: 'sig' };
    const clientId = 'test-web-client.apps.googleusercontent.com';
    const prevClientId = process.env.GOOGLE_CLIENT_ID;
    process.env.GOOGLE_CLIENT_ID = clientId;

    const realFetch = globalThis.fetch;
    const jwksUrl = 'https://www.googleapis.com/oauth2/v3/certs';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === jwksUrl) {
        return new Response(JSON.stringify({ keys: [jwk] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return realFetch(input, init);
    }) as typeof fetch;

    const makeToken = (claims: Record<string, unknown>, opts?: { key?: crypto.KeyObject; kid?: string }) => {
      const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: opts?.kid ?? 'test-kid-1' })).toString('base64url');
      const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
      const sig = crypto.sign('RSA-SHA256', Buffer.from(`${header}.${payload}`), opts?.key ?? privateKey).toString('base64url');
      return `${header}.${payload}.${sig}`;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    const baseClaims = {
      iss: 'https://accounts.google.com',
      aud: clientId,
      iat: nowSec,
      exp: nowSec + 600,
      sub: 'google-sub-1234567890',
      email: 'googler@test.local',
      email_verified: true,
      name: 'Google Explorer',
      picture: 'https://lh3.googleusercontent.com/a/test',
    };

    const google = await startTestServer();
    try {
      const status = await fetch(`${google.baseUrl}/api/v1/auth/google/status`);
      assert.deepEqual(await status.json(), { enabled: true });

      // First sign-in creates the account and persists it in the store (mirrored to Supabase when configured).
      const first = await fetch(`${google.baseUrl}/api/v1/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: makeToken(baseClaims) }),
      });
      assert.equal(first.status, 201);
      const firstBody = (await first.json()) as { user: { id: string; email: string; role: string; hasPassword: boolean; avatarUrl: string }; token: string };
      assert.equal(firstBody.user.email, 'googler@test.local');
      assert.equal(firstBody.user.role, 'USER');
      assert.equal(firstBody.user.hasPassword, false);
      assert.equal(firstBody.user.avatarUrl, baseClaims.picture);
      const stored = google.store.users.get(firstBody.user.id)!;
      assert.equal(stored.googleSub, 'google-sub-1234567890');

      // Returned session token works against the API.
      const me = await fetch(`${google.baseUrl}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${firstBody.token}` } });
      assert.equal(me.status, 200);

      // Second sign-in returns the same account and does not create a duplicate.
      const usersBefore = google.store.users.size;
      const second = await fetch(`${google.baseUrl}/api/v1/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: makeToken({ ...baseClaims, name: 'Renamed On Google' }) }),
      });
      assert.equal(second.status, 200);
      const secondBody = (await second.json()) as { user: { id: string } };
      assert.equal(secondBody.user.id, firstBody.user.id);
      assert.equal(google.store.users.size, usersBefore);

      // Password signup with the same email is linked, not duplicated.
      const pw = await fetch(`${google.baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'linkme@test.local', password: 'LinkMePassword123!' }),
      });
      const pwBody = (await pw.json()) as { user: { id: string } };
      const linked = await fetch(`${google.baseUrl}/api/v1/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: makeToken({ ...baseClaims, sub: 'google-sub-linkme', email: 'linkme@test.local' }) }),
      });
      assert.equal(linked.status, 200);
      const linkedBody = (await linked.json()) as { user: { id: string; hasPassword: boolean } };
      assert.equal(linkedBody.user.id, pwBody.user.id);
      assert.equal(linkedBody.user.hasPassword, true);
      assert.equal(google.store.users.get(pwBody.user.id)?.googleSub, 'google-sub-linkme');

      // Forged signature, wrong audience, expired token and wrong issuer are all rejected.
      const otherKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
      const badTokens = [
        makeToken(baseClaims, { key: otherKey }),
        makeToken({ ...baseClaims, aud: 'someone-elses-client-id' }),
        makeToken({ ...baseClaims, exp: nowSec - 3600 }),
        makeToken({ ...baseClaims, iss: 'https://evil.example' }),
        makeToken({ ...baseClaims, email_verified: false }),
        makeToken(baseClaims, { kid: 'unknown-kid' }),
      ];
      for (const idToken of badTokens) {
        const res = await fetch(`${google.baseUrl}/api/v1/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        assert.equal(res.status, 401, `Expected 401 for tampered Google token, got ${res.status}`);
      }
    } finally {
      google.server.close();
      await new Promise((r) => google.server.once('close', r));
      globalThis.fetch = realFetch;
      if (prevClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevClientId;
    }

    // When no client ID is configured the endpoint reports it clearly.
    const unconfigured = await startTestServer();
    try {
      const res = await fetch(`${unconfigured.baseUrl}/api/v1/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: 'x'.repeat(40) }),
      });
      assert.equal(res.status, 503);
      const data = (await res.json()) as { error: { code: string } };
      assert.equal(data.error.code, 'GOOGLE_AUTH_NOT_CONFIGURED');
    } finally {
      unconfigured.server.close();
      await new Promise((r) => unconfigured.server.once('close', r));
    }
  });
});
