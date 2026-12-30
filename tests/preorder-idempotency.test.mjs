import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { calculatePreorderTotal } from '../api/_lib/catalog.mjs';
import { preorderRetryMatches } from '../api/_lib/preorder-contract.mjs';
import { validateCheckout } from '../api/_lib/validation.mjs';
import { getPreorderLegal } from '../src/lib/preorder-legal.mjs';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';

const NOW = '2026-12-30T12:00:00.000Z';
const legal = getPreorderLegal('sr');
const body = () => ({ purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }],
  installmentCount: 1, captchaToken: 'synthetic-captcha-token', deliveryMethod: 'courier', language: 'sr',
  termsAccepted: true, withdrawalNoticeRead: true, fiscalEmailConsent: false, marketingConsent: false,
  termsVersion: legal.termsVersion, withdrawalVersion: legal.withdrawalVersion,
  customer: { firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '0631234567',
    street: 'Ulica 1', city: 'Beograd', postalCode: '11000' } });

function savedOrder() {
  const input = validateCheckout(body());
  const cart = calculatePreorderTotal(input.items, NOW, { input, policyConfig: confirmedPreorderPolicy() });
  return { order_id: 'PGN-2026-1111111111111111', payment_status: 'PENDING', product: 'core', quantity: 1,
    order_items: cart.items, unit_price_rsd: cart.subtotalRsd, subtotal_rsd: cart.subtotalRsd,
    total_rsd: cart.subtotalRsd + cart.deliveryFeeRsd, delivery_fee_rsd: cart.deliveryFeeRsd,
    customer_name: 'Test Customer', email: input.email, phone: input.phone, street: input.street,
    city: input.city, postal_code: input.postalCode, delivery_method: input.deliveryMethod, installment_count: 1,
    idempotency_key: 'synthetic-idempotency-review', lookup_token_hash: 'existing-valid-token-hash' };
}

test('unchanged v3 retries use saved amounts and reject changed accepted details without changing the snapshot', () => {
  const saved = savedOrder();
  const before = JSON.stringify(saved);
  const normalized = validateCheckout(body());
  assert.equal(preorderRetryMatches(saved, { ...normalized, captchaToken: 'refreshed-one-time-captcha' }), true);
  assert.equal(preorderRetryMatches(saved, { ...normalized, clientAmounts: [
    { field: 'totalRsd', value: saved.total_rsd }, { field: 'fullPriceRsd', value: saved.order_items[0].preorder.fullPriceRsd },
  ] }), true);
  for (const changed of [
    { firstName: 'Different' }, { lastName: 'Buyer' }, { email: 'corrected@example.test' },
    { phone: '0647654321' }, { street: 'Corrected address 2' }, { city: 'Novi Sad' }, { postalCode: '21000' },
    { deliveryMethod: 'pickup' }, { language: 'en' }, { termsVersion: 'another-version' },
    { withdrawalVersion: 'another-version' }, { fiscalEmailConsent: true }, { marketingConsent: true },
    { promisedDeliveryDate: '2027-02-02' }, { policyVersion: 'stale-policy-version' },
    { clientAmounts: [{ field: 'totalRsd', value: 1 }] },
    { clientAmounts: [{ field: 'fullPriceRsd', value: 1 }] },
    { clientAmounts: [{ field: 'deliveryFeeRsd', value: 3900 }] },
  ]) assert.equal(preorderRetryMatches(saved, { ...normalized, ...changed }), false, JSON.stringify(changed));
  assert.equal(JSON.stringify(saved), before);
});

test('historical retries do not require unavailable legal versions or reprice stored orders', () => {
  const normalized = validateCheckout(body());
  const historical = { email: normalized.email, customer_name: 'Test Customer', delivery_method: 'courier',
    order_items: [{ preorder: { version: 1, depositPercent: 25, fullPriceRsd: 135000, depositRsd: 33750 } }] };
  const before = JSON.stringify(historical);
  assert.equal(preorderRetryMatches(historical, { ...normalized, termsVersion: null, withdrawalVersion: null }), true);
  assert.equal(preorderRetryMatches(historical, { ...normalized, email: 'changed@example.test' }), false);
  assert.equal(JSON.stringify(historical), before);
});

test('the create API rejects changed v3 retries before writes, CAPTCHA consumption or lookup-token replacement', async () => {
  const env = { SUPABASE_URL: 'https://idempotency-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server-key',
    NESTPAY_ENV: 'test', NESTPAY_MERCHANT_ID: '13IN004634', NESTPAY_STORE_KEY: 'synthetic-store-key',
    APP_BASE_URL: 'https://test.ridepogon.com', VERCEL_ENV: 'preview' };
  const previousEnv = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  const saved = savedOrder();
  const before = JSON.stringify(saved);
  let writes = 0, requests = 0, server;
  Object.assign(process.env, env);
  globalThis.fetch = async (url, init = {}) => {
    assert.equal(new URL(url).hostname, 'idempotency-database.invalid', 'CAPTCHA and all external services remain untouched.');
    if (init.method && init.method !== 'GET') { writes++; throw new Error('An edited retry must never write.'); }
    return Response.json([{ ...saved }]);
  };
  try {
    server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
    const { default: create } = await server.ssrLoadModule('/api/checkout/create.ts');
    const invoke = async (input) => {
      const response = { status(code) { this.statusCode = code; return this; }, setHeader() {}, json(value) { this.body = value; return this; } };
      await create({ method: 'POST', body: input, headers: { 'idempotency-key': saved.idempotency_key, 'x-forwarded-for': `192.0.2.${++requests}` } }, response);
      return response;
    };
    for (const changed of [
      { customer: { ...body().customer, email: 'corrected@example.test' } },
      { customer: { ...body().customer, street: 'Corrected address 2' } },
      { deliveryMethod: 'pickup' }, { fiscalEmailConsent: true }, { marketingConsent: true },
      { language: 'ru' }, { termsVersion: 'changed-terms' }, { withdrawalVersion: 'changed-notice' },
      { promisedDeliveryDate: '2027-02-02' }, { policyVersion: 'stale-policy-version' },
      { totalRsd: 1 }, { fullPriceRsd: 1 },
    ]) assert.equal((await invoke({ ...body(), ...changed })).statusCode, 409);
    assert.equal(writes, 0);
    assert.equal(JSON.stringify(saved), before);
    saved.payment_status = 'PAID';
    const unchanged = await invoke({ ...body(), captchaToken: 'refreshed-one-time-captcha' });
    assert.equal(unchanged.statusCode, 200);
    assert.equal(unchanged.body.orderId, saved.order_id);
    assert.equal(unchanged.body.paymentReady, false);
    assert.equal(writes, 0);
    assert.equal(saved.lookup_token_hash, 'existing-valid-token-hash');
  } finally {
    await server?.close(); globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});
