import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchConfirmation } from '../api/_lib/confirmation.mjs';
import {
  claimConfirmationEmail, completeConfirmationEmail, dbRequest, failConfirmationEmail,
  isMissingConfirmationRetrySchema, listDueConfirmations,
} from '../api/_lib/supabase.mjs';

const ENV = { SUPABASE_URL: 'https://mock-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-service-key' };
const RETRY_COLUMNS = ['confirmation_email_status', 'confirmation_email_next_attempt_at',
  'confirmation_email_final_failed_at', 'confirmation_email_last_error_code'];

function paidOrder(legacyPreorder = false) {
  const amount = legacyPreorder ? 36_250 : 1999;
  return {
    order_id: 'PGN-2026-1234567890ABCDEF', payment_status: 'PAID', product: legacyPreorder ? 'core' : 'chain', quantity: 1,
    customer_name: 'Synthetic Buyer', email: 'buyer@example.test', phone: '0631234567',
    street: 'Synthetic 1', city: 'Beograd', postal_code: '11000', delivery_method: 'pickup', installment_count: 1,
    unit_price_rsd: amount, subtotal_rsd: amount, total_rsd: amount, delivery_fee_rsd: 0,
    confirmation_email_attempts: 0, confirmation_email_claim_token: null, confirmation_email_sent_at: null,
    order_items: [{ product: legacyPreorder ? 'core' : 'chain', name: legacyPreorder ? 'Pogon Core+' : 'Lanac',
      quantity: 1, unitPriceRsd: amount, lineTotalRsd: amount,
      ...(legacyPreorder ? { preorder: { version: 1, productName: 'Pogon Core+', fullPriceRsd: 145_000,
        depositPercent: 25, depositRsd: amount, balanceRsd: 108_750, deliveryDeferred: true } } : {}) }],
  };
}

function missingColumn(column, code = '42703') {
  return Response.json({ code, message: `column orders.${column} does not exist`,
    details: 'Sensitive provider detail for buyer@example.test', hint: 'Sensitive provider hint' }, { status: 400 });
}

function database(row, { modern = false } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    assert.equal(new URL(url).hostname, 'mock-database.invalid');
    const query = new URL(url).searchParams;
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url: String(url), body, method: init.method || 'GET' });
    const used = RETRY_COLUMNS.find(column => decodeURIComponent(String(url)).includes(column) || Object.hasOwn(body || {}, column));
    if (!modern && used) return missingColumn(used);
    for (const [field, predicate] of query.entries()) {
      if (predicate === 'is.null' && row[field] != null) return Response.json([]);
      if (predicate.startsWith('eq.') && String(row[field]) !== predicate.slice(3)) return Response.json([]);
      if (predicate.startsWith('lt.') && !(row[field] < Number(predicate.slice(3)))) return Response.json([]);
    }
    if (query.has('or') && row.confirmation_email_next_attempt_at
      && Date.parse(row.confirmation_email_next_attempt_at) > Date.now()) return Response.json([]);
    if (body) Object.assign(row, body);
    return Response.json([row]);
  };
  return { fetch, calls, row };
}

async function withFetch(fetch, run) {
  const previous = globalThis.fetch;
  globalThis.fetch = fetch;
  try { return await run(); } finally { globalThis.fetch = previous; }
}

const dependencies = (send = async () => {}) => ({
  claim: claimConfirmationEmail, complete: completeConfirmationEmail, fail: failConfirmationEmail,
  send, attachments: async () => [], alert: async () => {},
});

test('old-schema accessory and legacy 25% preorder callbacks retain one atomic confirmation send', async () => {
  for (const legacyPreorder of [false, true]) {
    const db = database(paidOrder(legacyPreorder));
    let sends = 0;
    await withFetch(db.fetch, async () => {
      const deps = dependencies(async () => { sends++; });
      await Promise.all([dispatchConfirmation({ ...db.row }, ENV, deps), dispatchConfirmation({ ...db.row }, ENV, deps)]);
      await dispatchConfirmation({ ...db.row }, ENV, deps);
    });
    assert.equal(sends, 1);
    assert.equal(db.row.confirmation_email_attempts, 1);
    assert.ok(db.row.confirmation_email_sent_at);
    assert.equal(db.row.confirmation_email_claim_token, null);
    assert.equal(db.row.payment_status, 'PAID');
    const oldClaim = db.calls.find(call => call.body?.confirmation_email_claim_token && !Object.hasOwn(call.body, 'confirmation_email_status'));
    const predicates = new URL(oldClaim.url).searchParams;
    assert.equal(predicates.get('confirmation_email_claim_token'), 'is.null');
    assert.deepEqual(predicates.getAll('confirmation_email_attempts'), ['lt.5', 'eq.0']);
    assert.equal(predicates.get('payment_status'), 'eq.PAID');
  }
});

test('modern schema uses modern retry predicates even when the supplied order omits new fields', async () => {
  const db = database({ ...paidOrder(), confirmation_email_status: 'RETRY',
    confirmation_email_next_attempt_at: new Date(Date.now() + 60_000).toISOString(),
    confirmation_email_final_failed_at: null, confirmation_email_last_error_code: null }, { modern: true });
  await withFetch(db.fetch, async () => {
    assert.equal(await claimConfirmationEmail(paidOrder(), ENV), null);
  });
  assert.equal(db.calls.length, 1, 'An empty modern result must never trigger legacy fallback.');
  assert.equal(db.row.confirmation_email_attempts, 0);
});

test('missing retry columns never allow a v3 order to use the legacy confirmation claim', async () => {
  const row = paidOrder();
  row.order_items[0].preorder = { version: 3 };
  const db = database(row);
  await withFetch(db.fetch, async () => {
    await assert.rejects(() => claimConfirmationEmail({ ...row }, ENV), /ORDER_DATABASE_ERROR_400/);
  });
  assert.equal(db.calls.length, 1);
  assert.equal(db.row.confirmation_email_claim_token, null);
});

test('legacy fallback does not swallow authorization, network or unrelated schema failures', async () => {
  for (const failure of [
    () => Response.json({ code: '42501', message: 'permission denied' }, { status: 403 }),
    () => missingColumn('unrelated_column'),
    () => Response.json({ code: 'PGRST100', message: 'invalid query' }, { status: 400 }),
    () => { throw new Error('Synthetic network failure'); },
  ]) {
    let requests = 0;
    await withFetch(async () => { requests++; return failure(); }, async () => {
      await assert.rejects(() => claimConfirmationEmail(paidOrder(), ENV));
    });
    assert.equal(requests, 1);
  }
});

test('database schema errors expose only sanitized code and a known missing retry column', async () => {
  let caught;
  await withFetch(async () => missingColumn('confirmation_email_next_attempt_at', 'PGRST204'), async () => {
    try { await dbRequest('orders', {}, ENV); } catch (error) { caught = error; }
  });
  assert.equal(caught.message, 'ORDER_DATABASE_ERROR_400');
  assert.equal(caught.databaseCode, 'PGRST204');
  assert.equal(caught.missingColumn, 'confirmation_email_next_attempt_at');
  assert.equal(isMissingConfirmationRetrySchema(caught), true);
  assert.ok(!JSON.stringify(caught).includes('buyer@example.test'));
  assert.equal(caught.details, undefined);
  assert.equal(caught.hint, undefined);
  assert.equal(isMissingConfirmationRetrySchema({ databaseCode: '42703', missingColumn: 'unrelated_column' }), false);
  await withFetch(async () => Response.json({ code: 'buyer@example.test', message: 'Sensitive provider text' }, { status: 400 }), async () => {
    try { await dbRequest('orders', {}, ENV); } catch (error) { assert.equal(error.databaseCode, undefined); }
  });
});

test('old-schema failed sends release only their own claim and keep the attempt cap', async () => {
  const db = database(paidOrder());
  let sends = 0;
  await withFetch(db.fetch, async () => {
    const deps = dependencies(async () => { sends++; throw new Error('Synthetic definitely rejected send'); });
    for (let attempt = 0; attempt < 5; attempt++) {
      await assert.rejects(() => dispatchConfirmation({ ...db.row }, ENV, deps), /PAYMENT_CONFIRMATION_EMAIL_FAILED/);
      assert.equal(db.row.confirmation_email_claim_token, null);
    }
    assert.equal(await dispatchConfirmation({ ...db.row }, ENV, deps), false);
  });
  assert.equal(sends, 5);
  assert.equal(db.row.confirmation_email_attempts, 5);
  assert.equal(db.row.payment_status, 'PAID');
});

test('an uncertain old-schema SMTP result retains its claim and is never automatically resent', async () => {
  const db = database(paidOrder());
  let sends = 0;
  await withFetch(db.fetch, async () => {
    const deps = dependencies(async () => { sends++; throw Object.assign(new Error('Synthetic unknown delivery'), { deliveryUncertain: true }); });
    await assert.rejects(() => dispatchConfirmation({ ...db.row }, ENV, deps), /PAYMENT_CONFIRMATION_EMAIL_FAILED/);
    assert.ok(db.row.confirmation_email_claim_token);
    assert.equal(await dispatchConfirmation({ ...db.row }, ENV, deps), false);
  });
  assert.equal(sends, 1);
});

test('legacy completion cannot clear another callback claim and stale workers cannot reset attempts', async () => {
  const row = { ...paidOrder(), confirmation_email_claim_token: 'different-claim' };
  const db = database(row);
  await withFetch(db.fetch, async () => {
    assert.equal(await completeConfirmationEmail(row.order_id, 'stale-claim', ENV), null);
    assert.equal(row.confirmation_email_claim_token, 'different-claim');
    row.confirmation_email_claim_token = null;
    row.confirmation_email_attempts = 3;
    assert.equal(await claimConfirmationEmail({ ...row, confirmation_email_attempts: 0 }, ENV), null);
    assert.equal(row.confirmation_email_attempts, 3);
  });
});

test('due confirmation reads fall back only for confirmed missing retry columns', async () => {
  const db = database(paidOrder());
  const due = await listDueConfirmations(ENV, db.fetch);
  assert.equal(due.length, 1);
  assert.equal(db.calls.length, 2);
  const query = new URL(db.calls[1].url).searchParams;
  assert.equal(query.get('confirmation_email_attempts'), 'lt.5');
  assert.equal(query.get('confirmation_email_claim_token'), 'is.null');
  assert.equal(query.get('limit'), '25');
  assert.equal(query.get('order'), 'created_at.asc');
  let calls = 0;
  await assert.rejects(() => listDueConfirmations(ENV, async () => { calls++; return Response.json({ code: '42501' }, { status: 403 }); }), /ORDER_DATABASE_ERROR_403/);
  assert.equal(calls, 1);
});
