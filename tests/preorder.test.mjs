import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { PRODUCTS, calculateCartTotal, calculatePreorderTotal } from '../api/_lib/catalog.mjs';
import { orderPaymentSummary } from '../api/_lib/order.mjs';
import { callbackAmountMatchesOrder } from '../api/_lib/payment-flow.mjs';
import { validateCheckout } from '../api/_lib/validation.mjs';
import { dispatchConfirmation } from '../api/_lib/confirmation.mjs';

const corePrice = PRODUCTS.core.unitPriceRsd;
const coreDeposit = corePrice / 4;
const coreBalance = corePrice - coreDeposit;
const formatRsd = (value) => `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} RSD`;

const baseInput = {
  purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }],
  installmentCount: 1, captchaToken: 'synthetic-captcha-token', termsAccepted: true,
  deliveryMethod: 'courier', promoCode: null, gamePrize: null,
  customer: { firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '0631234567', street: 'Ulica 1', city: 'Beograd', postalCode: '11000' },
};

const depositOrder = (product = 'core') => {
  const cart = calculatePreorderTotal([{ product, quantity: 1 }]);
  return {
    order_id: 'PGN-2026-1234567890ABCDEF', product, quantity: 1,
    unit_price_rsd: cart.items[0].unitPriceRsd, subtotal_rsd: cart.subtotalRsd,
    total_rsd: cart.subtotalRsd, delivery_fee_rsd: 0, order_items: cart.items,
    installment_count: 1, payment_status: 'PENDING',
  };
};

test('preorders charge a server-priced 25% bike deposit and retain the full balance snapshot', () => {
  for (const product of ['cargo', 'core', 'glide']) {
    const fullPrice = PRODUCTS[product].unitPriceRsd;
    const deposit = fullPrice / 4, balance = fullPrice * 3 / 4;
    const order = depositOrder(product);
    assert.equal(order.total_rsd, deposit);
    assert.equal(order.total_rsd, order.subtotal_rsd + order.delivery_fee_rsd);
    assert.equal(order.order_items[0].lineTotalRsd, deposit);
    assert.match(order.order_items[0].name, /avans 25%/);
    assert.deepEqual(orderPaymentSummary(order), {
      purchaseType: 'preorder', fullPriceRsd: fullPrice, depositPercent: 25,
      depositRsd: deposit, balanceRsd: balance, deliveryDeferred: true,
    });
    assert.throws(() => calculateCartTotal([{ product, quantity: 1 }]), /PRODUCT_UNAVAILABLE/);
  }
  for (const items of [[], [{ product: 'helmet', quantity: 1 }], [{ product: 'unknown', quantity: 1 }], [{ product: 'core', quantity: 2 }], [{ product: 'core', quantity: 1 }, { product: 'chain', quantity: 1 }]]) {
    assert.throws(() => calculatePreorderTotal(items), /INVALID_PREORDER/);
  }
  const manipulated = calculatePreorderTotal([{ product: 'core', quantity: 1, unitPriceRsd: 1, preorder: { depositPercent: 1 } }]);
  assert.equal(manipulated.subtotalRsd, coreDeposit);
});

test('preorder validation requires explicit mode and rejects incompatible items and discounts', () => {
  assert.equal(validateCheckout(baseInput).purchaseType, 'preorder');
  const { purchaseType, ...ordinary } = baseInput;
  assert.equal(validateCheckout(ordinary).purchaseType, 'purchase');
  for (const changed of [
    { purchaseType: true }, { purchaseType: 'deposit' }, { items: [{ product: 'core', quantity: 2 }] },
    { items: [{ product: 'core', quantity: 1 }, { product: 'helmet', quantity: 1 }] },
    { promoCode: 'ZIMA' }, { gamePrize: 'helmet' },
  ]) assert.throws(() => validateCheckout({ ...baseInput, ...changed }), /INVALID_/);
});

test('gateway amount checks use the saved deposit and reject mismatched or incomplete snapshots', () => {
  const order = depositOrder();
  assert.equal(callbackAmountMatchesOrder({ amount: coreDeposit.toFixed(2) }, order), true);
  assert.equal(callbackAmountMatchesOrder({ Amount: String(coreDeposit) }, order), true);
  assert.equal(callbackAmountMatchesOrder({ amount: corePrice.toFixed(2) }, order), false);
  assert.equal(callbackAmountMatchesOrder({ amount: '1.00' }, order), false);
  assert.equal(callbackAmountMatchesOrder({}, order), false);
  for (const changed of [{ total_rsd: corePrice }, { subtotal_rsd: corePrice }, { delivery_fee_rsd: 3900 }, { quantity: 2 }]) {
    assert.throws(() => orderPaymentSummary({ ...order, ...changed }), /INVALID_PREORDER_ORDER/);
    assert.equal(callbackAmountMatchesOrder({ amount: coreDeposit.toFixed(2) }, { ...order, ...changed }), false);
  }
  const badBalance = structuredClone(order);
  badBalance.order_items[0].preorder.balanceRsd = 0;
  assert.throws(() => orderPaymentSummary(badBalance), /INVALID_PREORDER_ORDER/);
});

test('confirmation distinguishes the paid deposit from the unpaid bike balance', async () => {
  const order = { ...depositOrder(), payment_status: 'PAID', customer_name: 'Test Customer', email: 'customer@example.test', street: 'Ulica 1', postal_code: '11000', city: 'Beograd', delivery_method: 'courier' };
  let message;
  await dispatchConfirmation(order, {}, {
    claim: async () => ({ order, claimToken: 'synthetic-claim' }),
    send: async (value) => { message = value; }, complete: async () => order,
    release: async () => { throw new Error('Unexpected email release'); },
  });
  assert.ok(message.text.includes(`Puna cena bicikla sa PDV-om: ${formatRsd(corePrice)}`));
  assert.ok(message.text.includes(`Plaćen avans (25%): ${formatRsd(coreDeposit)}`));
  assert.ok(message.text.includes(`Preostalo za bicikl (75%): ${formatRsd(coreBalance)}`));
  assert.match(message.text, /Dostava: Dogovara se pre isporuke; nije naplaćena uz avans/);
});

test('checkout, prepare and status APIs preserve a deposit through idempotent retries without real writes', async () => {
  const env = {
    SUPABASE_URL: 'https://preorder-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server-key',
    TURNSTILE_SECRET_KEY: 'synthetic-turnstile-key', NESTPAY_ENV: 'test',
    NESTPAY_MERCHANT_ID: '13IN004634', NESTPAY_STORE_KEY: 'synthetic-store-key',
    APP_BASE_URL: 'https://test.ridepogon.com', VERCEL_ENV: 'preview',
  };
  const previousEnv = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  const stored = [];
  let inserts = 0, captchaCalls = 0, server;
  Object.assign(process.env, env);
  globalThis.fetch = async (url, init = {}) => {
    const parsed = new URL(String(url));
    if (parsed.hostname === 'challenges.cloudflare.com') {
      captchaCalls++;
      return Response.json({ success: true, action: 'checkout' });
    }
    assert.equal(parsed.hostname, 'preorder-database.invalid');
    if (init.method === 'POST') {
      const order = JSON.parse(init.body);
      inserts++;
      stored.push(order);
      return Response.json([order], { status: 201 });
    }
    const rows = stored.filter((order) => {
      for (const field of ['order_id', 'idempotency_key', 'lookup_token_hash']) {
        const filter = parsed.searchParams.get(field);
        if (filter && order[field] !== filter.slice(3)) return false;
      }
      const allowed = parsed.searchParams.get('payment_status');
      return !allowed || allowed.slice(4, -1).split(',').includes(order.payment_status);
    });
    if (init.method === 'PATCH') rows.forEach((order) => Object.assign(order, JSON.parse(init.body)));
    return Response.json(rows);
  };
  try {
    server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
    const { default: create } = await server.ssrLoadModule('/api/checkout/create.ts');
    const { default: prepare } = await server.ssrLoadModule('/api/nestpay/prepare.ts');
    const { default: status } = await server.ssrLoadModule('/api/orders/status.ts');
    let requestCount = 0;
    const invoke = async (handler, body, method = 'POST', query, key = 'synthetic-idempotency-0001') => {
      const response = { statusCode: 200, setHeader() {}, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
      await handler({ method, body, query, headers: { 'idempotency-key': key, 'x-forwarded-for': `192.0.2.${++requestCount}` } }, response);
      return response;
    };
    const created = await invoke(create, { ...baseInput, totalRsd: 1, depositPercent: 1 });
    assert.equal(created.statusCode, 201);
    assert.equal(created.body.paymentReady, true);
    assert.equal(inserts, 1);
    assert.equal(stored[0].total_rsd, coreDeposit);
    assert.equal(stored[0].delivery_fee_rsd, 0);
    assert.equal(stored[0].order_items[0].preorder.fullPriceRsd, corePrice);
    const prepared = await invoke(prepare, { orderId: created.body.orderId, token: created.body.statusToken });
    assert.equal(prepared.statusCode, 200);
    assert.equal(prepared.body.fields.amount, coreDeposit.toFixed(2));
    assert.equal(prepared.body.purchaseType, 'preorder');
    assert.equal(prepared.body.fullPriceRsd, corePrice);
    assert.equal(prepared.body.balanceRsd, coreBalance);
    const retrieved = await invoke(status, null, 'GET', { orderId: created.body.orderId, token: created.body.statusToken });
    assert.equal(retrieved.statusCode, 200);
    assert.equal(retrieved.body.totalRsd, coreDeposit);
    assert.equal(retrieved.body.depositRsd, coreDeposit);
    assert.equal(retrieved.body.fullPriceRsd, corePrice);
    const retried = await invoke(create, baseInput);
    assert.equal(retried.statusCode, 200);
    assert.equal(retried.body.orderId, created.body.orderId);
    assert.equal(inserts, 1);
    assert.equal(captchaCalls, 1);
    assert.equal((await invoke(create, { ...baseInput, purchaseType: 'purchase' })).statusCode, 409);
    assert.equal((await invoke(create, { ...baseInput, items: [{ product: 'cargo', quantity: 1 }] })).statusCode, 409);
    const ordinary = await invoke(create, { ...baseInput, purchaseType: 'purchase' }, 'POST', undefined, 'synthetic-idempotency-0002');
    assert.equal(ordinary.statusCode, 409);
    assert.equal(inserts, 1);
    const accessory = await invoke(create, { ...baseInput, items: [{ product: 'helmet', quantity: 1 }] }, 'POST', undefined, 'synthetic-idempotency-0003');
    assert.equal(accessory.statusCode, 400);
    assert.equal(inserts, 1);
  } finally {
    await server?.close();
    globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
