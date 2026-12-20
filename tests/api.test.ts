import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../server/app.ts';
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
});
