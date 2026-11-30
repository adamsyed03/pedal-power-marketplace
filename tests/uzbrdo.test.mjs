import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { belgradeDay, getPlayStats, normalizePlayStart, recordPlayStart } from '../api/_lib/uzbrdo.mjs';

const env = {
  SUPABASE_URL: 'https://database.invalid',
  SUPABASE_SERVICE_ROLE_KEY: 'server-only',
};

test('Uzbrdo uses the Belgrade game day around the UTC boundary', () => {
  assert.equal(belgradeDay(new Date('2026-11-29T22:30:00Z')), '2026-11-29');
  assert.equal(belgradeDay(new Date('2026-11-29T23:30:00Z')), '2026-11-30');
});

test('play starts are validated and stored under a one-way visitor hash', () => {
  const now = new Date('2026-11-30T10:00:00Z');
  const input = { visitorId: 'local-browser-1234', rideDate: '2026-11-30', rideNumber: 2 };
  const play = normalizePlayStart(input, now);
  assert.match(play.visitor_hash, /^[0-9a-f]{64}$/);
  assert.equal(play.visitor_hash.includes(input.visitorId), false);
  assert.equal(play.ride_date, input.rideDate);
  assert.equal(play.ride_number, input.rideNumber);
  assert.throws(() => normalizePlayStart({ ...input, rideDate: '2026-11-29' }, now), /INVALID_UZBRDO_PLAY/);
  assert.throws(() => normalizePlayStart({ ...input, visitorId: 'bad/id' }, now), /INVALID_UZBRDO_PLAY/);
});

test('play recording is idempotent per browser and game day', async () => {
  let request;
  await recordPlayStart(
    { visitorId: 'local-browser-1234', rideDate: '2026-11-30', rideNumber: 2 },
    env,
    async (url, init) => {
      request = { url, init };
      return { ok: true, status: 201, json: async () => [{}] };
    },
    new Date('2026-11-30T10:00:00Z'),
  );
  assert.match(request.url, /uzbrdo_plays\?on_conflict=visitor_hash,ride_date$/);
  assert.equal(request.init.headers.Prefer, 'resolution=ignore-duplicates,return=representation');
  assert.match(request.init.body, /"ride_date":"2026-11-30"/);
  assert.doesNotMatch(request.init.body, /local-browser-1234/);
});

test('admin stats normalize PostgREST counts', async () => {
  const stats = await getPlayStats(env, async (url) => {
    assert.match(url, /uzbrdo_play_stats\?select=played_today,played_total&limit=1$/);
    return { ok: true, status: 200, json: async () => [{ played_today: 17, played_total: 246 }] };
  }, new Date('2026-11-30T10:00:00Z'));
  assert.deepEqual(stats, { date: '2026-11-30', playedToday: 17, playedTotal: 246 });
});

test('game and admin are wired to the protected play counters', () => {
  const game = readFileSync(new URL('../public/uzbrdo/index.html', import.meta.url), 'utf8');
  const admin = readFileSync(new URL('../src/app/components/AdminLeads.tsx', import.meta.url), 'utf8');
  const publicRoute = readFileSync(new URL('../api/uzbrdo/play.ts', import.meta.url), 'utf8');
  const adminRoute = readFileSync(new URL('../api/admin/uzbrdo-stats.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../supabase/migrations/20261130114517_uzbrdo_play_counter.sql', import.meta.url), 'utf8');
  const executableScripts = [...game.matchAll(/<script(?![^>]*type="application\/json")[^>]*>([\s\S]*?)<\/script>/g)];
  executableScripts.forEach((match, index) => new Script(match[1], { filename: `uzbrdo-inline-${index}.js` }));

  assert.equal(executableScripts.length, 2);
  assert.match(game, /function cinematicRide/);
  assert.match(game, /batteryFill'\)\.style\.width=\(pct\*100\)/);
  assert.match(game, /fetch\('\/api\/uzbrdo\/play'/);
  assert.match(admin, /Uzbrdo today/);
  assert.match(admin, /Uzbrdo total/);
  assert.match(publicRoute, /rateLimit\(`uzbrdo-play:/);
  assert.match(adminRoute, /verifyAdminAccessToken/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /security_invoker = true/);
  assert.match(migration, /revoke all .* anon, authenticated/);
});
