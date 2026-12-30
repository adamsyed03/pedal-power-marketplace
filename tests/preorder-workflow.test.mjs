import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePreorderTotal } from '../api/_lib/catalog.mjs';
import { validateCheckout } from '../api/_lib/validation.mjs';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';
import { PREORDER_LEGAL } from '../src/lib/preorder-legal.mjs';
import { addCalendarDays, calendarDate, nextWorkingDay, withdrawalRefundDeadline, nonDeliveryRefundDeadline } from '../api/_lib/preorder-calendar.mjs';
import { completeFiscalTask, completeWorkflowReview, ensureEventTask, recordPreorderEvent, recordVerifiedPayment } from '../api/_lib/preorder-workflow.mjs';
import { consumeWithdrawalLimit, normalizeWithdrawalInput, sendWithdrawalAcknowledgment, submitWithdrawal } from '../api/_lib/preorder-withdrawal.mjs';
import { runPreorderWorker } from '../api/_lib/preorder-worker.mjs';

const NOW = '2026-12-30T15:00:00Z';
const ID = 'PGN-2026-1234567890ABCDEF';
function paidOrder(fiscalEmailConsent = false, shippingNow = false) {
  const input = validateCheckout({ purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }], installmentCount: 1, termsAccepted: true,
    withdrawalNoticeRead: true, fiscalEmailConsent, termsVersion: PREORDER_LEGAL.version, withdrawalVersion: PREORDER_LEGAL.withdrawalVersion, language: 'sr', captchaToken: 'synthetic-token', deliveryMethod: 'courier',
    customer: { firstName: 'Test', lastName: 'Buyer', email: 'buyer@example.test', phone: '0631234567', street: 'Test 1', city: 'Beograd', postalCode: '11000' } });
  const policy = confirmedPreorderPolicy();
  if (shippingNow) policy.shipping.chargeWhen = 'advance';
  const cart = calculatePreorderTotal(input.items, NOW, { input, policyConfig: policy });
  return { order_id: ID, payment_status: 'PAID', product: 'core', quantity: 1, unit_price_rsd: cart.items[0].unitPriceRsd,
    subtotal_rsd: cart.subtotalRsd, total_rsd: cart.subtotalRsd + cart.deliveryFeeRsd, delivery_fee_rsd: cart.deliveryFeeRsd,
    order_items: cart.items, callback_received_at: NOW, email: input.email };
}
test('refund deadlines use Belgrade calendar days across month ends, leap days and DST', () => {
  assert.equal(calendarDate('2027-01-31T23:30:00Z'), '2027-02-01');
  assert.equal(withdrawalRefundDeadline('2027-01-31T23:30:00Z'), '2027-02-15');
  assert.equal(withdrawalRefundDeadline('2028-02-20T12:00:00Z'), '2028-03-05');
  assert.equal(withdrawalRefundDeadline('2027-03-27T23:30:00Z'), '2027-04-11');
  assert.equal(nonDeliveryRefundDeadline('2026-12-31T23:30:00Z'), '2027-01-06');
  assert.throws(() => addCalendarDays('2027-02-30', 14), /INVALID_DATE/);
});
test('fiscal next working day skips weekends and configured Serbian public holidays', () => {
  assert.equal(nextWorkingDay('2026-12-31T12:00:00Z'), '2027-01-04');
  assert.equal(nextWorkingDay('2027-01-06T12:00:00Z'), '2027-01-08');
  assert.equal(nextWorkingDay('2027-04-29T12:00:00Z'), '2027-05-05');
  assert.throws(() => nextWorkingDay('2028-01-01T12:00:00Z'), /FISCAL_CALENDAR_REVIEW_REQUIRED/);
});
test('only verified PAID creates one advance task including any shipping paid now; legacy25 remains intact', async () => {
  const tasks = new Map();
  const createTask = async task => { if (!tasks.has(task.task_key)) tasks.set(task.task_key, task); };
  const order = paidOrder(false, true);
  const before = JSON.stringify(order);
  await recordVerifiedPayment(order, {}, { createTask });
  await recordVerifiedPayment(order, {}, { createTask });
  assert.equal(tasks.size, 1);
  assert.equal([...tasks.values()][0].amount_rsd, 16_950);
  assert.equal([...tasks.values()][0].title, 'Izdati fiskalni račun: Avans - Prodaja');
  assert.equal([...tasks.values()][0].details.receiptDeliveryMethod, 'printed');
  for (const status of ['PENDING','3D_PENDING','UNKNOWN','DECLINED','FAILED','CANCELLED']) assert.equal(await recordVerifiedPayment({ ...order, payment_status: status }, {}, { createTask }), false);
  assert.equal(tasks.size, 1);
  assert.equal(JSON.stringify(order), before);
  const legacy = paidOrder();
  legacy.order_id = 'PGN-2026-AAAAAAAAAAAAAAAA';
  const saved = legacy.order_items[0].preorder;
  saved.version = 1; delete saved.contract; saved.depositPercent = 25; saved.depositRsd = 32_625; saved.balanceRsd = 97_875;
  legacy.order_items[0].unitPriceRsd = legacy.order_items[0].lineTotalRsd = legacy.unit_price_rsd = legacy.subtotal_rsd = legacy.total_rsd = 32_625;
  await recordVerifiedPayment(legacy, {}, { createTask });
  assert.equal(tasks.get(`advance-sale:${legacy.order_id}`).amount_rsd, 32_625);
  assert.equal(tasks.get(`advance-sale:${legacy.order_id}`).details.fiscalEmailConsent, false);
  assert.equal(tasks.get(`legacy-documents:${legacy.order_id}`).kind, 'LEGACY_DOCUMENT_REVIEW');
});
test('fiscal email requires saved consent and explicit evidence; printed receipt remains available', async () => {
  const task = { id: '11111111-1111-4111-8111-111111111111', order_id: ID, kind: 'ADVANCE_SALE', status: 'OPEN' };
  let update;
  const request = async (path, init = {}) => { if (init.method === 'PATCH') { update = JSON.parse(init.body); return [{ ...task, ...update }]; } return [task]; };
  const input = { taskId: task.id, receiptNumber: 'REAL-RECEIPT-1', verificationUrl: 'https://suf.purs.gov.rs/verify/test', deliveryMethod: 'email', sentConfirmed: true };
  await assert.rejects(() => completeFiscalTask(input, {}, { request, findOrder: async () => paidOrder(false) }), /FISCAL_EMAIL_CONSENT_REQUIRED/);
  await completeFiscalTask({ ...input, deliveryMethod: 'printed' }, {}, { request, findOrder: async () => paidOrder(false) });
  assert.equal(update.receipt_delivery_method, 'printed');
  await completeFiscalTask(input, {}, { request, findOrder: async () => paidOrder(true) });
  assert.equal(update.receipt_delivery_method, 'email');
  await assert.rejects(() => completeFiscalTask({ ...input, sentConfirmed: false }, {}, { request, findOrder: async () => paidOrder(true) }), /RECEIPT_DELIVERY_CONFIRMATION_REQUIRED/);
  await assert.rejects(() => completeFiscalTask({ ...input, verificationUrl: 'javascript:alert(1)' }, {}, { request, findOrder: async () => paidOrder(true) }), /INVALID_VERIFICATION_URL/);
});
test('delivery and refunds create matching fiscal tasks; new delivery date needs recorded buyer agreement', async () => {
  const events = [];
  const tasks = new Map();
  const createTask = async task => tasks.set(task.task_key, tasks.get(task.task_key) || task);
  const request = async (path, init = {}) => {
    if (path.startsWith('preorder_tasks?')) return [{ receipt_number: 'ADVANCE-123' }];
    if (init.method === 'POST') { const event = JSON.parse(init.body); const existing = events.find(e => e.event_key === event.event_key); if (existing) return []; events.push(event); return [event]; }
    return events;
  };
  const deps = { request, createTask, findOrder: async () => paidOrder(), now: NOW };
  await recordPreorderEvent({ orderId: ID, kind: 'DELIVERED', deliveryConfirmed: true }, {}, deps);
  await recordPreorderEvent({ orderId: ID, kind: 'DELIVERED', deliveryConfirmed: true }, {}, deps);
  assert.equal(events.length, 1); assert.equal(tasks.size, 1);
  assert.equal(tasks.get(`sale:${ID}`).details.advanceReceiptNumber, 'ADVANCE-123');
  await recordPreorderEvent({ orderId: ID, kind: 'REFUNDED', refundConfirmed: true, refundReference: 'ACTUAL-REFUND-123' }, {}, deps);
  assert.equal(tasks.get(`refund:${ID}`).title, 'Promet - Refundacija');
  await assert.rejects(() => recordPreorderEvent({ orderId: ID, kind: 'DELIVERY_DATE_AGREED', newDeliveryDate: '2027-02-03', buyerAgreed: false }, {}, deps), /BUYER_AGREEMENT_REQUIRED/);
  const agreed = await recordPreorderEvent({ orderId: ID, kind: 'DELIVERY_DATE_AGREED', newDeliveryDate: '2027-02-03', buyerAgreed: true, agreementEvidence: 'Synthetic archived buyer reply, 2026-12-30, email' }, {}, deps);
  assert.equal(agreed.event.details.latestDeliveryDate, '2027-02-03');
  const preDelivery = { ...deps, request: async (path, init = {}) => init.method === 'POST' ? [JSON.parse(init.body)] : [] };
  await recordPreorderEvent({ orderId: ID, kind: 'REFUNDED', refundConfirmed: true, refundReference: 'ACTUAL-REFUND-456' }, {}, preDelivery);
  // A separate order's pre-delivery refund is an advance refund.
  const refundTasks = [];
  await recordPreorderEvent({ orderId: ID, kind: 'REFUNDED', refundConfirmed: true, refundReference: 'ACTUAL-REFUND-456' }, {}, { ...preDelivery, createTask: async task => refundTasks.push(task) });
  assert.equal(refundTasks[0].title, 'Avans - Refundacija');
});
test('withdrawal matches number plus email internally but returns identical response and immediate acknowledgment for non-matches', async () => {
  const input = normalizeWithdrawalInput({ orderId: ID.toLowerCase(), email: ' Buyer@Example.test ', message: 'Odustajem od ugovora.', language: 'sr' });
  assert.equal(input.email, 'buyer@example.test');
  assert.throws(() => normalizeWithdrawalInput({ ...input, email: 'bad\r\n@example.test' }), /INVALID_WITHDRAWAL/);
  const run = async match => {
    let stored; let acknowledgment; let task;
    const request = async (path, init = {}) => {
      if (path.startsWith('orders?')) { assert.match(path, /order_id=eq.PGN-/); return match ? [{ order_id: ID, email: 'Buyer@Example.test' }] : []; }
      stored = { id: '22222222-2222-4222-8222-222222222222', ...JSON.parse(init.body) }; return [stored];
    };
    const result = await submitWithdrawal(input, {}, { request, now: '2027-01-31T23:30:00Z', createTask: async value => { task = value; }, acknowledge: async value => { acknowledgment = value; } });
    assert.equal(task.due_on, '2027-02-15'); assert.equal(acknowledgment.received_at, '2027-01-31T23:30:00.000Z');
    assert.equal(stored.order_id, match ? ID : null);
    assert.equal(task.details.matchNeedsReview, !match);
    return result;
  };
  assert.deepEqual(await run(true), await run(false));
});
test('withdrawal limit stores only a digest and respects durable database denial', async () => {
  let body;
  assert.equal(await consumeWithdrawalLimit('192.0.2.1', {}, async (path, init) => { assert.equal(path, 'rpc/consume_preorder_rate_limit'); body = JSON.parse(init.body); return false; }), false);
  assert.match(body.p_key_hash, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(body), /192\.0\.2\.1/);
});
test('failed withdrawal acknowledgment is retried and successful acknowledgment is never duplicated', async () => {
  let row = { id: '33333333-3333-4333-8333-333333333333', order_id: ID, submitted_order_number: ID, email: 'buyer@example.test', language: 'sr', received_at: NOW, refund_due_on: '2027-01-13', acknowledgment_attempts: 0 };
  const request = async (_path, init) => { row = { ...row, ...JSON.parse(init.body) }; return [row]; };
  let sends = 0;
  assert.equal(await sendWithdrawalAcknowledgment(row, {}, { request, now: NOW, send: async () => { sends++; throw new Error('synthetic SMTP failure'); } }), false);
  assert.equal(row.acknowledgment_status, 'RETRY'); assert.equal(row.acknowledgment_claim_token, null);
  assert.equal(await sendWithdrawalAcknowledgment(row, {}, { request, now: '2026-12-30T15:06:00Z', send: async email => { sends++; assert.match(email.text, /Europe\/Belgrade/); } }), true);
  assert.equal(row.acknowledgment_status, 'SENT');
  assert.equal(await sendWithdrawalAcknowledgment(row, {}, { request, send: async () => { sends++; } }), false);
  assert.equal(sends, 2);
});
test('retry worker repairs paid fiscal tasks and alerts stalled claims without sending failure confirmations', async () => {
  const order = paidOrder(); let paid = 0; let retried = 0; let alerts = 0;
  const result = await runPreorderWorker({}, { now: NOW, listConfirmations: async () => [order], recordPayment: async current => { assert.equal(current.payment_status, 'PAID'); paid++; }, retry: async () => { retried++; return { sent: true }; },
    request: async path => path.includes('confirmation_email_claimed_at=lt.') ? [{ order_id: ID }] : path === 'rpc/preorder_payment_repairs' ? [order] : [], createTask: async task => { alerts++; assert.equal(task.kind, 'CONFIRMATION_FAILURE'); } });
  assert.equal(result.confirmationsSent, 1); assert.equal(retried, 1); assert.equal(paid, 2); assert.equal(alerts, 1);
});

test('a persisted event repairs its missing fiscal task without changing its original due date', async () => {
  const event = { order_id: ID, details: { workflowTask: { task_key: `sale:${ID}`, order_id: ID, due_on: '2027-02-01', title: 'Promet - Prodaja' } } };
  let task;
  assert.equal(await ensureEventTask(event, {}, { createTask: async value => { task = value; } }), true);
  assert.equal(task.due_on, '2027-02-01');
  assert.equal(await ensureEventTask({ ...event, order_id: 'different' }, {}, { createTask: async () => { throw new Error('must not write'); } }), false);
});
test('refund review task cannot be closed before evidence of an actual refund', async () => {
  const task = { id: '44444444-4444-4444-8444-444444444444', order_id: ID, kind: 'WITHDRAWAL_REFUND', status: 'OPEN', details: {} };
  const input = { taskId: task.id, completedConfirmed: true, resolution: 'Actual refund reference verified.' };
  const request = async path => path.startsWith('preorder_tasks?') ? [task] : [];
  await assert.rejects(() => completeWorkflowReview(input, {}, { request }), /REFUND_EVIDENCE_REQUIRED/);
  let changed;
  await completeWorkflowReview(input, {}, { request: async (path, init = {}) => {
    if (init.method === 'PATCH') { changed = JSON.parse(init.body); return [{ ...task, ...changed }]; }
    return path.startsWith('preorder_tasks?') ? [task] : [{ kind: 'REFUNDED' }];
  } });
  assert.equal(changed.status, 'COMPLETED');
});
test('worker isolates a bad item and counts a returned email failure', async () => {
  const good = paidOrder(); let retries = 0;
  const result = await runPreorderWorker({}, { now: NOW, listConfirmations: async () => [good, good], request: async () => [],
    recordPayment: async () => { throw new Error('synthetic record failure'); }, retry: async () => { retries++; return retries === 1 ? { sent: false, failed: true } : { sent: true }; } });
  assert.equal(retries, 2); assert.equal(result.confirmationsSent, 1); assert.equal(result.failures, 3);
});
test('worker stops before claiming more email when the execution budget is exhausted', async () => {
  let tick = 0; let retries = 0;
  const result = await runPreorderWorker({}, { now: NOW, budgetMs: 60_000, clock: () => { tick += 31_000; return tick; },
    listConfirmations: async () => [paidOrder()], request: async () => [], retry: async () => { retries++; return { sent: true }; } });
  assert.equal(retries, 0); assert.equal(result.budgetExhausted, true);
});

test('before the workflow migration, the worker preserves existing confirmation retries and reports unavailable tasks', async () => {
  for (const databaseCode of ['PGRST205', '42P01']) {
    let retries = 0;
    const result = await runPreorderWorker({}, {
      now: NOW, listConfirmations: async () => [paidOrder()],
      request: async path => {
        assert.equal(path, 'preorder_tasks?select=task_key&limit=0');
        throw Object.assign(new Error('ORDER_DATABASE_ERROR_404'), { databaseCode });
      },
      recordPayment: async () => { assert.fail('Unavailable workflow must not receive writes'); },
      retry: async () => { retries++; return { sent: true }; },
    });
    assert.equal(retries, 1);
    assert.equal(result.confirmationsSent, 1);
    assert.equal(result.workflowUnavailable, true);
    assert.equal(result.paidTasksChecked, 0);
    assert.equal(result.withdrawalsChecked, 0);
  }
});

test('workflow permissions and transport failures are not mistaken for an unapplied migration', async () => {
  for (const databaseCode of ['42501', undefined]) {
    let retries = 0;
    await assert.rejects(() => runPreorderWorker({}, {
      now: NOW, listConfirmations: async () => [paidOrder()],
      request: async () => { throw Object.assign(new Error('database unavailable'), { databaseCode }); },
      retry: async () => { retries++; return { sent: true }; },
    }), /database unavailable/);
    assert.equal(retries, 0);
  }
});
