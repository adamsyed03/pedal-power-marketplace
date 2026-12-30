import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { calculateCartTotal, calculatePreorderTotal, PRODUCTS } from '../api/_lib/catalog.mjs';
import { assertPreorderPaymentOpen, orderPaymentSummary } from '../api/_lib/order.mjs';
import { callbackAmountMatchesOrder } from '../api/_lib/payment-flow.mjs';
import { resolveDeliveryFee } from '../api/_lib/delivery.mjs';
import { hashLookupToken } from '../api/_lib/security.mjs';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';

const NOW = '2026-12-31T12:00:00.000Z';
const body = (deliveryMethod = 'courier') => ({
  purchaseType: 'purchase', items: [{ product: 'glide', quantity: 1, unitPriceRsd: 16_500,
    preorder: { depositPercent: 10 } }], installmentCount: 1,
  captchaToken: 'synthetic-captcha-token', termsAccepted: true, deliveryMethod,
  depositPercent: 10, depositRsd: 16_500, totalRsd: 16_500,
  customer: { firstName: 'Synthetic', lastName: 'Buyer', email: 'buyer@example.test', phone: '0631234567',
    street: 'Synthetic 1', city: 'Beograd', postalCode: '11000' },
});

function legacyGlideOrder(version) {
  const depositPercent = version === 1 ? 25 : 10;
  const depositRsd = version === 1 ? 41_250 : 16_500;
  const preorder = { version, productName: 'Pogon Glide', fullPriceRsd: 165_000,
    depositPercent, depositRsd, balanceRsd: 165_000 - depositRsd, deliveryDeferred: true,
    ...(version === 2 ? { regularPriceRsd: 165_000, discountPercent: 0, discountRsd: 0, endsAt: '2027-01-20T23:00:00.000Z' } : {}) };
  return { order_id: `PGN-2026-${String(version).repeat(16)}`, product: 'glide', quantity: 1,
    payment_status: 'PENDING', unit_price_rsd: depositRsd, subtotal_rsd: depositRsd, total_rsd: depositRsd,
    delivery_fee_rsd: 0, installment_count: 1, delivery_method: 'courier',
    order_items: [{ product: 'glide', name: `Pogon Glide — avans ${depositPercent}%`, quantity: 1,
      unitPriceRsd: depositRsd, lineTotalRsd: depositRsd, preorder }] };
}

test('in-stock Glide is a full-price purchase and cannot become a new advance order', () => {
  assert.equal(PRODUCTS.glide.available, true);
  const cart = calculateCartTotal([{ product: 'glide', quantity: 1 }]);
  assert.equal(cart.subtotalRsd, 165_000);
  assert.equal(cart.items[0].preorder, undefined);
  for (const method of ['courier', 'pickup']) {
    const fee = resolveDeliveryFee(method, { COURIER_FIXED_FEE_RSD: '3900' }).feeRsd;
    assert.equal(cart.subtotalRsd + fee, method === 'courier' ? 168_900 : 165_000);
    assert.throws(() => calculatePreorderTotal([{ product: 'glide', quantity: 1 }], NOW,
      { input: { deliveryMethod: method }, policyConfig: confirmedPreorderPolicy() }), /INVALID_PREORDER_PRODUCT/);
  }
});

test('saved Glide advances retain their accepted amounts after current stock changes', () => {
  for (const version of [1, 2]) {
    const order = legacyGlideOrder(version);
    const before = JSON.stringify(order);
    const summary = orderPaymentSummary(order);
    assert.equal(summary.purchaseType, 'preorder');
    assert.equal(summary.depositPercent, version === 1 ? 25 : 10);
    assert.equal(summary.depositRsd, version === 1 ? 41_250 : 16_500);
    assert.equal(summary.balanceRsd, version === 1 ? 123_750 : 148_500);
    assert.doesNotThrow(() => assertPreorderPaymentOpen(order, NOW));
    assert.equal(callbackAmountMatchesOrder({ amount: String(order.total_rsd) }, order), true);
    assert.equal(callbackAmountMatchesOrder({ amount: '165000.00' }, order), false);
    assert.equal(JSON.stringify(order), before);
  }
});

test('Glide create and hosted-payment preparation use full price plus shipping, while rejecting new preorder requests before writes', async () => {
  const env = {
    SUPABASE_URL: 'https://glide-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-key',
    TURNSTILE_SECRET_KEY: 'synthetic-turnstile', COURIER_FIXED_FEE_RSD: '3900',
    NESTPAY_ENV: 'test', NESTPAY_MERCHANT_ID: '13IN004634', NESTPAY_STORE_KEY: 'synthetic-store-key',
    APP_BASE_URL: 'https://test.ridepogon.com', VERCEL_ENV: 'preview',
  };
  const previousEnv = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  const rows = [];
  let captchaCalls = 0, writes = 0, requests = 0, server;
  Object.assign(process.env, env);
  globalThis.fetch = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.hostname === 'challenges.cloudflare.com') {
      captchaCalls++;
      return Response.json({ success: true, action: 'checkout' });
    }
    assert.equal(parsed.hostname, 'glide-database.invalid');
    if (init.method === 'POST') {
      const saved = JSON.parse(init.body);
      writes++; rows.push(saved);
      return Response.json([saved], { status: 201 });
    }
    const matched = rows.filter(order => {
      for (const field of ['order_id', 'idempotency_key', 'lookup_token_hash']) {
        const predicate = parsed.searchParams.get(field);
        if (predicate && order[field] !== predicate.slice(3)) return false;
      }
      const status = parsed.searchParams.get('payment_status');
      return !status || status.slice(4, -1).split(',').includes(order.payment_status);
    });
    if (init.method === 'PATCH') { writes++; matched.forEach(order => Object.assign(order, JSON.parse(init.body))); }
    return Response.json(matched);
  };
  try {
    server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
    const { default: create } = await server.ssrLoadModule('/api/checkout/create.ts');
    const { default: prepare } = await server.ssrLoadModule('/api/nestpay/prepare.ts');
    const invoke = async (handler, input, key) => {
      const response = { setHeader() {}, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
      await handler({ method: 'POST', body: input, headers: { 'idempotency-key': key, 'x-forwarded-for': `192.0.2.${++requests}` } }, response);
      return response;
    };
    for (const method of ['courier', 'pickup']) {
      const created = await invoke(create, body(method), `synthetic-glide-purchase-${method}`);
      assert.equal(created.statusCode, 201);
      assert.equal(created.body.paymentReady, true);
      const saved = rows.at(-1);
      assert.equal(saved.subtotal_rsd, 165_000);
      assert.equal(saved.delivery_fee_rsd, method === 'courier' ? 3900 : 0);
      assert.equal(saved.total_rsd, method === 'courier' ? 168_900 : 165_000);
      assert.equal(saved.order_items[0].preorder, undefined);
      const prepared = await invoke(prepare, { orderId: created.body.orderId, token: created.body.statusToken });
      assert.equal(prepared.statusCode, 200);
      assert.equal(prepared.body.purchaseType, 'purchase');
      assert.equal(prepared.body.fields.amount, method === 'courier' ? '168900.00' : '165000.00');
      assert.equal(prepared.body.depositRsd, undefined);
    }
    const beforeWrites = writes, beforeCaptcha = captchaCalls;
    const rejected = await invoke(create, { ...body(), purchaseType: 'preorder', withdrawalNoticeRead: true }, 'synthetic-glide-new-preorder');
    assert.equal(rejected.statusCode, 400);
    assert.equal(writes, beforeWrites);
    assert.equal(captchaCalls, beforeCaptcha);
    for (const version of [1, 2]) {
      const token = `synthetic-legacy-glide-lookup-token-${version}`;
      const old = { ...legacyGlideOrder(version), lookup_token_hash: hashLookupToken(token) };
      rows.push(old);
      const prepared = await invoke(prepare, { orderId: old.order_id, token });
      assert.equal(prepared.statusCode, 200);
      assert.equal(prepared.body.purchaseType, 'preorder');
      assert.equal(prepared.body.fields.amount, version === 1 ? '41250.00' : '16500.00');
      assert.equal(prepared.body.depositPercent, version === 1 ? 25 : 10);
      assert.equal(prepared.body.fullPriceRsd, 165_000);
    }
  } finally {
    await server?.close(); globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});
