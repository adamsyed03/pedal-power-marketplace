import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'vite';
import { PRODUCTS, calculateCartTotal, calculatePreorderTotal } from '../api/_lib/catalog.mjs';
import { assertPreorderPaymentOpen, orderPaymentSummary } from '../api/_lib/order.mjs';
import { callbackAmountMatchesOrder } from '../api/_lib/payment-flow.mjs';
import { validateCheckout } from '../api/_lib/validation.mjs';
import { dispatchConfirmation } from '../api/_lib/confirmation.mjs';
import { getPreorderOffer, isPreorderOpen, PREORDER_ENDS_AT } from '../src/lib/preorder.mjs';

const OPEN_AT = '2027-01-20T22:59:59.999Z';
const coreRegularPrice = PRODUCTS.core.unitPriceRsd;
const corePrice = Math.round(coreRegularPrice * 0.9);
const coreDeposit = Math.round(corePrice * 0.1);
const coreBalance = corePrice - coreDeposit;
const formatRsd = (value) => `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} RSD`;

const baseInput = {
  purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }],
  installmentCount: 1, captchaToken: 'synthetic-captcha-token', termsAccepted: true, withdrawalNoticeRead: true,
  deliveryMethod: 'courier', promoCode: null, gamePrize: null,
  customer: { firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '0631234567', street: 'Ulica 1', city: 'Beograd', postalCode: '11000' },
};

const depositOrder = (product = 'core') => {
  // Historical v2 snapshot, before delivery/contract launch gates were added.
  const quote = getPreorderOffer(product, PRODUCTS[product].unitPriceRsd, OPEN_AT);
  const { isOpen, campaignOpen, policy, canAdvertiseDiscount, ...offer } = quote;
  const cart = { subtotalRsd: offer.depositRsd, items: [{ product, name: `${PRODUCTS[product].name} — avans 10%`,
    quantity: 1, unitPriceRsd: offer.depositRsd, lineTotalRsd: offer.depositRsd,
    preorder: { version: 2, productName: PRODUCTS[product].name, ...offer, deliveryDeferred: true } }] };
  return {
    order_id: 'PGN-2026-1234567890ABCDEF', product, quantity: 1,
    unit_price_rsd: cart.items[0].unitPriceRsd, subtotal_rsd: cart.subtotalRsd,
    total_rsd: cart.subtotalRsd, delivery_fee_rsd: 0, order_items: cart.items,
    installment_count: 1, payment_status: 'PENDING',
  };
};

const legacyDepositOrder = () => ({
  order_id: 'PGN-2026-0000000000000001', product: 'core', quantity: 1,
  unit_price_rsd: 33_750, subtotal_rsd: 33_750, total_rsd: 33_750,
  delivery_fee_rsd: 0, installment_count: 1, payment_status: 'PENDING',
  order_items: [{ product: 'core', name: 'Pogon Core+ — avans 25%', category: 'bike', quantity: 1,
    unitPriceRsd: 33_750, lineTotalRsd: 33_750,
    preorder: { version: 1, productName: 'Pogon Core+', depositPercent: 25,
      fullPriceRsd: 135_000, depositRsd: 33_750, balanceRsd: 101_250, deliveryDeferred: true } }],
});

test('legacy v2 orders preserve the discounted 10% deposit and full offer snapshot', () => {
  for (const product of ['cargo', 'core', 'glide']) {
    const regularPrice = PRODUCTS[product].unitPriceRsd;
    const discountPercent = { cargo: 7, core: 10, glide: 0 }[product];
    const fullPrice = Math.round(regularPrice * (100 - discountPercent) / 100);
    const deposit = Math.round(fullPrice * 0.1), balance = fullPrice - deposit;
    const order = depositOrder(product);
    assert.equal(order.total_rsd, deposit);
    assert.equal(order.total_rsd, order.subtotal_rsd + order.delivery_fee_rsd);
    assert.equal(order.order_items[0].lineTotalRsd, deposit);
    assert.match(order.order_items[0].name, /avans 10%/);
    assert.equal(order.order_items[0].preorder.version, 2);
    assert.deepEqual(orderPaymentSummary(order), {
      purchaseType: 'preorder', fullPriceRsd: fullPrice, depositPercent: 10,
      canAdvertiseDiscount: false,
      depositRsd: deposit, balanceRsd: balance, deliveryDeferred: true,
      regularPriceRsd: regularPrice, discountPercent, discountRsd: regularPrice - fullPrice,
      endsAt: PREORDER_ENDS_AT,
    });
    if (product === 'glide') assert.equal(calculateCartTotal([{ product, quantity: 1 }]).subtotalRsd, regularPrice);
    else assert.throws(() => calculateCartTotal([{ product, quantity: 1 }]), /PRODUCT_UNAVAILABLE/);
  }
  for (const items of [[], [{ product: 'helmet', quantity: 1 }], [{ product: 'unknown', quantity: 1 }], [{ product: 'core', quantity: 2 }], [{ product: 'core', quantity: 1 }, { product: 'chain', quantity: 1 }]]) {
    assert.throws(() => calculatePreorderTotal(items, OPEN_AT), /INVALID_PREORDER/);
  }
  assert.throws(() => calculatePreorderTotal([{ product: 'core', quantity: 1 }], OPEN_AT), /PREORDER_POLICY_BLOCKED/);
});

test('January 20 is inclusive in Serbia and new preorder payments close at the exact cutoff', () => {
  assert.equal(isPreorderOpen(OPEN_AT), true);
  assert.equal(isPreorderOpen(PREORDER_ENDS_AT), false);
  assert.equal(isPreorderOpen('2027-01-21T00:00:00+01:00'), false);
  assert.equal(getPreorderOffer('core', 100_005, OPEN_AT).fullPriceRsd, 90_005);
  assert.equal(getPreorderOffer('core', 100_005, OPEN_AT).depositRsd, 9_001);
  assert.throws(() => calculatePreorderTotal([{ product: 'core', quantity: 1 }], OPEN_AT), /PREORDER_POLICY_BLOCKED/);
  assert.throws(() => calculatePreorderTotal([{ product: 'core', quantity: 1 }], PREORDER_ENDS_AT), /PREORDER_CLOSED/);
  assert.throws(() => assertPreorderPaymentOpen(depositOrder(), PREORDER_ENDS_AT), /PREORDER_CLOSED/);
  assert.doesNotThrow(() => assertPreorderPaymentOpen(legacyDepositOrder(), '2028-01-01T00:00:00Z'));
});

test('historical preorder versions validate saved math without repricing against the current catalog', () => {
  const legacy = legacyDepositOrder();
  assert.deepEqual(orderPaymentSummary(legacy), { purchaseType: 'preorder', fullPriceRsd: 135_000,
    canAdvertiseDiscount: false,
    depositPercent: 25, depositRsd: 33_750, balanceRsd: 101_250, deliveryDeferred: true });
  assert.equal(callbackAmountMatchesOrder({ amount: '33750.00' }, legacy), true);
  assert.equal(callbackAmountMatchesOrder({ amount: coreDeposit.toFixed(2) }, legacy), false);
  const historical = depositOrder();
  historical.unit_price_rsd = historical.subtotal_rsd = historical.total_rsd = 9_000;
  Object.assign(historical.order_items[0], { unitPriceRsd: 9_000, lineTotalRsd: 9_000 });
  Object.assign(historical.order_items[0].preorder, { regularPriceRsd: 100_000, discountPercent: 10,
    discountRsd: 10_000, fullPriceRsd: 90_000, depositRsd: 9_000, balanceRsd: 81_000 });
  assert.equal(orderPaymentSummary(historical).fullPriceRsd, 90_000);
  for (const changed of [{ regularPriceRsd: 99_999 }, { discountRsd: 1 }, { discountPercent: 1 }, { endsAt: 'invalid' }, { depositPercent: 25 }]) {
    const corrupted = structuredClone(historical);
    Object.assign(corrupted.order_items[0].preorder, changed);
    assert.throws(() => orderPaymentSummary(corrupted), /INVALID_PREORDER_ORDER/);
  }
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
  assert.doesNotMatch(message.text, /Redovna cena bicikla|Popust za prednarudžbinu/);
  assert.ok(message.text.includes(`Plaćen avans (10%): ${formatRsd(coreDeposit)}`));
  assert.ok(message.text.includes(`Preostalo za bicikl (90%): ${formatRsd(coreBalance)}`));
  assert.match(message.text, /20\. januar 2027/);
  assert.match(message.text, /Dostava: Dogovara se pre isporuke; nije naplaćena uz avans/);
  const legacy = { ...order, ...legacyDepositOrder(), payment_status: 'PAID' };
  await dispatchConfirmation(legacy, {}, {
    claim: async () => ({ order: legacy, claimToken: 'legacy-claim' }),
    send: async (value) => { message = value; }, complete: async () => legacy,
    release: async () => { throw new Error('Unexpected email release'); },
  });
  assert.ok(message.text.includes('Plaćen avans (25%): 33.750,00 RSD'));
  assert.ok(message.text.includes('Preostalo za bicikl (75%): 101.250,00 RSD'));
  assert.doesNotMatch(message.text, /Popust za prednarudžbinu|Rok ponude/);
});

test('new checkout is blocked while legacy deposit APIs retain their original amounts without real writes', async () => {
  const env = {
    SUPABASE_URL: 'https://preorder-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server-key',
    TURNSTILE_SECRET_KEY: 'synthetic-turnstile-key', NESTPAY_ENV: 'test',
    NESTPAY_MERCHANT_ID: '13IN004634', NESTPAY_STORE_KEY: 'synthetic-store-key',
    APP_BASE_URL: 'https://test.ridepogon.com', VERCEL_ENV: 'preview',
  };
  const previousEnv = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
  const previousFetch = globalThis.fetch;
  const RealDate = globalThis.Date;
  const setClock = (timestamp) => {
    const value = RealDate.parse(timestamp);
    globalThis.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [value])); }
      static now() { return value; }
    };
  };
  const stored = [{ ...depositOrder(), idempotency_key: 'synthetic-idempotency-0001' }];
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
    const { processNestPayReturn } = await server.ssrLoadModule('/api/_lib/payment-flow.mjs');
    setClock(OPEN_AT);
    let requestCount = 0;
    const invoke = async (handler, body, method = 'POST', query, key = 'synthetic-idempotency-0001') => {
      const response = { statusCode: 200, setHeader() {}, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
      await handler({ method, body, query, headers: { 'idempotency-key': key, 'x-forwarded-for': `192.0.2.${++requestCount}` } }, response);
      return response;
    };
    const blocked = await invoke(create, baseInput, 'POST', undefined, 'new-order-policy-blocked');
    assert.equal(blocked.statusCode, 503);
    assert.ok(blocked.body.blockers.includes('DELIVERY_DATE_MISSING'));
    assert.equal(inserts, 0);
    assert.equal(captchaCalls, 0);
    const created = await invoke(create, baseInput);
    assert.equal(created.statusCode, 200);
    assert.equal(created.body.paymentReady, true);
    assert.equal(inserts, 0);
    assert.equal(stored[0].total_rsd, coreDeposit);
    assert.equal(stored[0].delivery_fee_rsd, 0);
    assert.equal(stored[0].order_items[0].preorder.fullPriceRsd, corePrice);
    assert.equal(stored[0].order_items[0].preorder.regularPriceRsd, coreRegularPrice);
    assert.equal(stored[0].order_items[0].preorder.discountPercent, 10);
    assert.equal(stored[0].order_items[0].preorder.endsAt, PREORDER_ENDS_AT);
    const prepared = await invoke(prepare, { orderId: created.body.orderId, token: created.body.statusToken });
    assert.equal(prepared.statusCode, 200);
    assert.equal(prepared.body.fields.amount, coreDeposit.toFixed(2));
    assert.equal(prepared.body.purchaseType, 'preorder');
    assert.equal(prepared.body.fullPriceRsd, corePrice);
    assert.equal(prepared.body.balanceRsd, coreBalance);
    assert.equal(prepared.body.depositPercent, 10);
    assert.equal(prepared.body.discountPercent, 10);
    assert.equal(prepared.body.regularPriceRsd, coreRegularPrice);
    const retrieved = await invoke(status, null, 'GET', { orderId: created.body.orderId, token: created.body.statusToken });
    assert.equal(retrieved.statusCode, 200);
    assert.equal(retrieved.body.totalRsd, coreDeposit);
    assert.equal(retrieved.body.depositRsd, coreDeposit);
    assert.equal(retrieved.body.fullPriceRsd, corePrice);
    const retried = await invoke(create, baseInput);
    assert.equal(retried.statusCode, 200);
    assert.equal(retried.body.orderId, created.body.orderId);
    assert.equal(inserts, 0);
    assert.equal(captchaCalls, 0);
    assert.equal((await invoke(create, { ...baseInput, purchaseType: 'purchase' })).statusCode, 409);
    assert.equal((await invoke(create, { ...baseInput, items: [{ product: 'cargo', quantity: 1 }] })).statusCode, 409);
    const ordinary = await invoke(create, { ...baseInput, purchaseType: 'purchase' }, 'POST', undefined, 'synthetic-idempotency-0002');
    assert.equal(ordinary.statusCode, 409);
    assert.equal(inserts, 0);
    const accessory = await invoke(create, { ...baseInput, items: [{ product: 'helmet', quantity: 1 }] }, 'POST', undefined, 'synthetic-idempotency-0003');
    assert.equal(accessory.statusCode, 400);
    assert.equal(inserts, 0);
    setClock(PREORDER_ENDS_AT);
    const lateCreate = await invoke(create, baseInput, 'POST', undefined, 'synthetic-idempotency-closed');
    assert.equal(lateCreate.statusCode, 410);
    assert.equal(inserts, 0);
    assert.equal((await invoke(create, baseInput)).statusCode, 410);
    const latePrepare = await invoke(prepare, { orderId: retried.body.orderId, token: retried.body.statusToken });
    assert.equal(latePrepare.statusCode, 410);
    const lateStatus = await invoke(status, null, 'GET', { orderId: retried.body.orderId, token: retried.body.statusToken });
    assert.equal(lateStatus.statusCode, 200);
    assert.equal(lateStatus.body.depositRsd, coreDeposit);
    // A started bank payment may return after the offer deadline. Its saved
    // amount and discount remain authoritative; every request here is mocked.
    stored[0].confirmation_email_sent_at = 'synthetic-skip-email';
    const returned = { clientid: env.NESTPAY_MERCHANT_ID, oid: stored[0].order_id,
      amount: coreDeposit.toFixed(2), rnd: 'synthetic-bank-nonce', Response: 'Approved', ProcReturnCode: '00', mdStatus: '1' };
    const names = Object.keys(returned);
    const values = names.map((name) => returned[name]).join('|') + '|';
    const callback = { ...returned, hashAlgorithm: 'ver2', HASHPARAMS: names.join('|'), HASHPARAMSVAL: values,
      HASH: createHash('sha512').update(Buffer.from(values + env.NESTPAY_STORE_KEY, 'latin1')).digest('base64') };
    const paid = await processNestPayReturn(callback, env);
    assert.equal(paid.outcome, 'PAID');
    assert.equal(stored[0].total_rsd, coreDeposit);
    // Previously saved 25% reservations remain payable and readable after the
    // new campaign closes; no campaign discount is retroactively applied.
    const legacy = { ...legacyDepositOrder(), lookup_token_hash: stored[0].lookup_token_hash };
    stored.push(legacy);
    const legacyPrepared = await invoke(prepare, { orderId: legacy.order_id, token: retried.body.statusToken });
    assert.equal(legacyPrepared.statusCode, 200);
    assert.equal(legacyPrepared.body.fields.amount, '33750.00');
    assert.equal(legacyPrepared.body.depositPercent, 25);
    const legacyStatus = await invoke(status, null, 'GET', { orderId: legacy.order_id, token: retried.body.statusToken });
    assert.equal(legacyStatus.statusCode, 200);
    assert.equal(legacyStatus.body.fullPriceRsd, 135_000);
    assert.equal(legacyStatus.body.depositPercent, 25);
  } finally {
    globalThis.Date = RealDate;
    await server?.close();
    globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
