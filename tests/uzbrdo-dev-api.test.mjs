import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { belgradeDay } from '../api/_lib/uzbrdo.mjs';

test('the normal Vite preview serves protected Uzbrdo stats to the admin client', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const databaseUrl = 'https://uzbrdo-dev-api.invalid';
  const accessToken = 'test-admin-access-token-long-enough';
  const databaseRequests = [];
  let adminEmail = 'pogonmobility@gmail.com';
  let databaseAvailable = true;
  let baseUrl;
  let server;

  process.env.SUPABASE_URL = databaseUrl;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-server-only-key';
  globalThis.fetch = async (url, init) => {
    if (typeof url === 'string' && url.startsWith('/')) return originalFetch(`${baseUrl}${url}`, init);
    databaseRequests.push({ url, init });
    if (url === `${databaseUrl}/auth/v1/user`) {
      assert.equal(init.headers.Authorization, `Bearer ${accessToken}`);
      return Response.json({ email: adminEmail });
    }
    if (url === `${databaseUrl}/rest/v1/uzbrdo_play_stats?select=played_today,played_total&limit=1`) {
      assert.equal(init.headers.Authorization, 'Bearer test-server-only-key');
      return databaseAvailable
        ? Response.json([{ played_today: 17, played_total: 246 }])
        : Response.json({ error: 'unavailable' }, { status: 503 });
    }
    if (url === `${databaseUrl}/rest/v1/uzbrdo_plays?on_conflict=visitor_hash,ride_date`) {
      assert.equal(init.method, 'POST');
      assert.equal(init.headers.Authorization, 'Bearer test-server-only-key');
      const play = JSON.parse(init.body);
      assert.match(play.visitor_hash, /^[0-9a-f]{64}$/);
      assert.equal(play.ride_date, belgradeDay());
      assert.equal(play.ride_number, 2);
      assert.doesNotMatch(init.body, /test-browser-1234/);
      return Response.json([], { status: 201 });
    }
    throw new Error(`Unexpected external request: ${url}`);
  };

  try {
    server = await createServer({
      root: fileURLToPath(new URL('..', import.meta.url)),
      logLevel: 'silent',
      server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
      optimizeDeps: { noDiscovery: true, include: [] },
    });
    await server.listen();
    baseUrl = `http://127.0.0.1:${server.httpServer.address().port}`;
    const client = await server.ssrLoadModule('/src/lib/supabase.ts');
    const { default: handler } = await server.ssrLoadModule('/api/uzbrdo.ts');
    const invoke = async (query, method, body) => {
      const response = {
        statusCode: 200,
        setHeader() { return this; },
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; },
      };
      await handler({ query, method, body, headers: {} }, response);
      return response;
    };

    await t.test('the shared function rejects unknown actions and wrong methods', async () => {
      assert.equal((await invoke({}, 'GET')).statusCode, 404);
      assert.equal((await invoke({ action: 'stats' }, 'POST')).statusCode, 405);
      assert.equal((await invoke({ action: 'play' }, 'GET')).statusCode, 405);
      assert.equal(databaseRequests.length, 0);
    });

    await t.test('the public play action still rejects malformed events before writing', async () => {
      assert.equal((await invoke({ action: 'play' }, 'POST', '{')).statusCode, 400);
      assert.equal((await invoke({ action: 'play' }, 'POST', {})).statusCode, 400);
      assert.equal(databaseRequests.length, 0);
    });

    await t.test('missing credentials return JSON 401 instead of the SPA HTML', async () => {
      const response = await originalFetch(`${baseUrl}/api/admin/uzbrdo-stats`);
      assert.equal(response.status, 401);
      assert.match(response.headers.get('content-type'), /application\/json/);
      assert.match(response.headers.get('cache-control'), /private, no-store/);
      assert.equal(response.headers.get('vary'), 'Authorization');
      assert.equal(databaseRequests.length, 0);
    });

    await t.test('non-admin users cannot read the counters', async () => {
      adminEmail = 'customer@example.com';
      await assert.rejects(client.fetchUzbrdoStats(accessToken), /ADMIN_SESSION_EXPIRED/);
      assert.equal(databaseRequests.length, 1);
      adminEmail = 'pogonmobility@gmail.com';
    });

    await t.test('the admin client receives the database counters', async () => {
      assert.deepEqual(await client.fetchUzbrdoStats(accessToken), {
        date: belgradeDay(), playedToday: 17, playedTotal: 246,
      });
    });

    await t.test('the public play action still records valid ride starts', async () => {
      const response = await invoke({ action: 'play' }, 'POST', JSON.stringify({
        visitorId: 'test-browser-1234', rideDate: belgradeDay(), rideNumber: 2,
      }));
      assert.equal(response.statusCode, 202);
      assert.deepEqual(response.body, { recorded: true });
    });

    await t.test('database failures stay visible as unavailable stats', async () => {
      databaseAvailable = false;
      await assert.rejects(client.fetchUzbrdoStats(accessToken), /UZBRDO_STATS_UNAVAILABLE/);
    });

    await t.test('the existing orders API remains protected', async () => {
      const response = await originalFetch(`${baseUrl}/api/admin/orders`);
      assert.equal(response.status, 401);
      assert.match(response.headers.get('content-type'), /application\/json/);
    });
  } finally {
    await server?.close();
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
  }
});

test('both Uzbrdo URLs use one function and the deployment stays within its 12-function limit', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  for (const [pathname, action] of [['/api/admin/uzbrdo-stats', 'stats'], ['/api/uzbrdo/play', 'play']]) {
    const route = config.routes.find((rule) => rule.dest && new RegExp(rule.src).test(pathname));
    assert.equal(route?.dest, `/api/uzbrdo?action=${action}`);
    assert.ok(config.routes.indexOf(route) < config.routes.findIndex((rule) => rule.handle === 'filesystem'));
  }

  const functionFiles = async (directory) => {
    const entries = await readdir(directory, { withFileTypes: true });
    return (await Promise.all(entries.filter((entry) => !entry.name.startsWith('_')).map((entry) => {
      const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
      return entry.isDirectory() ? functionFiles(url) : /\.(?:ts|js|mjs)$/.test(entry.name) ? [url] : [];
    }))).flat();
  };
  const functions = await functionFiles(new URL('../api/', import.meta.url));
  assert.ok(functions.length <= 12, `The deployment has ${functions.length} functions; the plan allows 12.`);
  assert.ok(functions.some((url) => url.pathname.endsWith('/api/uzbrdo.ts')));
});
