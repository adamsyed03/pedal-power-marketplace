import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

test('the HTML shell never queues Google or Meta tracking on private order pages', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, source]) => source)
    .filter(source => /dataset\.appRoute|googletagmanager\.com\/gtag|connect\.facebook\.net/.test(source));
  assert.equal(scripts.length, 3);
  for (const [pathname, search, isPrivate] of [
    ['/checkout', '?model=core&preorder=1', true], ['/payment/success', '?token=synthetic', true],
    ['/admin/finance', '', true], ['/', '?admin=1', true], ['/povracaj-sredstava', '', true],
    ['/', '', false],
  ]) {
    let listeners = 0;
    const context = { URLSearchParams, document: { documentElement: { dataset: {} } },
      location: { pathname, search }, addEventListener() { listeners++; } };
    context.window = context;
    for (const source of scripts) runInNewContext(source, context);
    assert.equal(listeners, isPrivate ? 0 : 2, pathname);
    assert.equal(context.dataLayer === undefined, isPrivate, pathname);
    assert.equal(context.fbq === undefined, isPrivate, pathname);
  }
});

test('private Serbian order and withdrawal pages never start analytics or session replay', async () => {
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  let scheduled = 0;
  globalThis.window = { location: { pathname: '/checkout', search: '' }, setTimeout() { scheduled++; } };
  globalThis.document = { readyState: 'complete' };
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { initAnalytics, trackEvent } = await server.ssrLoadModule('/src/lib/analytics.ts');
    for (const [pathname, search] of [
      ['/checkout', '?model=core&preorder=1'], ['/checkout/', ''],
      ['/payment/card', '?order=synthetic&token=synthetic-secret'], ['/payment/success', ''],
      ['/payment/fail', ''], ['/admin', ''], ['/admin/finance/payments', ''],
      ['/', '?admin=1'], ['/povracaj-sredstava', ''], ['/povracaj-sredstava/', ''],
    ]) {
      globalThis.window.location = { pathname, search };
      initAnalytics();
      trackEvent('site_loaded', { source: 'synthetic-private-page-check' });
      assert.equal(scheduled, 0, pathname);
      assert.equal(globalThis.window.__pogonAnalytics, undefined, pathname);
    }
    globalThis.window.location = { pathname: '/products/core', search: '' };
    initAnalytics();
    assert.equal(scheduled, 1, 'public product pages retain deferred analytics initialization');
  } finally {
    await server.close();
    if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
  }
});
