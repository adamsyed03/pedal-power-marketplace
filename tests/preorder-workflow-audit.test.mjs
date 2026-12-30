import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePreorderTotal } from '../api/_lib/catalog.mjs';
import { validateCheckout } from '../api/_lib/validation.mjs';
import { getPreorderLegal } from '../src/lib/preorder-legal.mjs';
import { recordPreorderEvent } from '../api/_lib/preorder-workflow.mjs';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';

function fixture() {
  const policy = confirmedPreorderPolicy();
  policy.shipping.chargeWhen = 'advance';
  const input = validateCheckout({ purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }], installmentCount: 1,
    captchaToken: 'synthetic-captcha-token', termsAccepted: true, withdrawalNoticeRead: true,
    termsVersion: getPreorderLegal('sr').termsVersion, withdrawalVersion: getPreorderLegal('sr').withdrawalVersion,
    deliveryMethod: 'courier', customer: { firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '0631234567', street: 'Ulica 1', city: 'Beograd', postalCode: '11000' } });
  const cart = calculatePreorderTotal(input.items, '2026-12-30T12:00:00Z', { input, policyConfig: policy });
  const order = { order_id: 'PGN-2026-1234567890ABCDEF', payment_status: 'PAID', product: 'core', quantity: 1,
    unit_price_rsd: cart.subtotalRsd, subtotal_rsd: cart.subtotalRsd, total_rsd: cart.subtotalRsd + cart.deliveryFeeRsd,
    delivery_fee_rsd: cart.deliveryFeeRsd, order_items: cart.items };
  const events = [], tasks = new Map();
  tasks.set(`advance-sale:${order.order_id}`, { receipt_number: 'ADVANCE-001' });
  const deps = { now: '2027-01-01T12:00:00Z', findOrder: async () => order,
    createTask: async task => { if (!tasks.has(task.task_key)) tasks.set(task.task_key, task); return tasks.get(task.task_key); },
    request: async (path, init = {}) => {
      if (path.startsWith('preorder_tasks?')) {
        const key = new URL('https://synthetic.invalid/' + path).searchParams.get('task_key').slice(3);
        return tasks.has(key) ? [tasks.get(key)] : [];
      }
      assert.ok(path.startsWith('preorder_order_events?'));
      if (init.method === 'POST') {
        const event = JSON.parse(init.body);
        if (events.some(old => old.event_key === event.event_key)) return [];
        events.push(event); return [event];
      }
      return events;
    },
  };
  return { order, events, tasks, deps };
}

test('an actual delivery can precede a refund and its refund receipt references the final sale', async () => {
  const f = fixture();
  await recordPreorderEvent({ orderId: f.order.order_id, kind: 'DELIVERED', deliveryConfirmed: true }, {}, f.deps);
  assert.equal(f.tasks.get(`sale:${f.order.order_id}`).details.advanceReceiptNumber, 'ADVANCE-001');
  f.tasks.get(`sale:${f.order.order_id}`).receipt_number = 'SALE-001';
  const result = await recordPreorderEvent({ orderId: f.order.order_id, kind: 'REFUNDED', refundConfirmed: true, refundReference: 'BANK-REFUND-001' }, {}, f.deps);
  assert.equal(result.task.kind, 'SALE_REFUND');
  assert.equal(result.task.details.originalReceiptNumber, 'SALE-001');
  assert.equal(result.task.details.advanceReceiptNumber, 'ADVANCE-001');
  assert.equal(result.task.details.receiptReferenceNeedsReview, false);
  await assert.rejects(() => recordPreorderEvent({ orderId: f.order.order_id, kind: 'NON_DELIVERY_TERMINATED', terminationConfirmed: true }, {}, f.deps), /TERMINATION_CONFIRMATION_REQUIRED/);
});

test('a refund before delivery includes the full collected amount, preserves the advance reference and blocks later delivery', async () => {
  const f = fixture();
  const result = await recordPreorderEvent({ orderId: f.order.order_id, kind: 'REFUNDED', refundConfirmed: true, refundReference: 'BANK-REFUND-002' }, {}, f.deps);
  assert.equal(result.task.kind, 'ADVANCE_REFUND');
  assert.equal(result.task.amount_rsd, f.order.total_rsd);
  assert.equal(result.task.details.originalReceiptNumber, 'ADVANCE-001');
  await assert.rejects(() => recordPreorderEvent({ orderId: f.order.order_id, kind: 'DELIVERED', deliveryConfirmed: true }, {}, f.deps), /INVALID_DELIVERY_EVENT/);
  await assert.rejects(() => recordPreorderEvent({ orderId: f.order.order_id, kind: 'NON_DELIVERY_TERMINATED', terminationConfirmed: true }, {}, f.deps), /TERMINATION_CONFIRMATION_REQUIRED/);
});

test('repeated delivery-date agreements are idempotent and different accepted dates retain separate evidence', async () => {
  const f = fixture();
  const agreement = { orderId: f.order.order_id, kind: 'DELIVERY_DATE_AGREED', newDeliveryDate: '2027-02-02', buyerAgreed: true, agreementEvidence: 'Customer email confirms this date.' };
  const first = await recordPreorderEvent(agreement, {}, f.deps);
  f.deps.now = '2027-01-02T12:00:00Z';
  const repeat = await recordPreorderEvent(agreement, {}, f.deps);
  assert.equal(f.events.length, 1);
  assert.equal(repeat.event.event_key, first.event.event_key);
  assert.equal(repeat.event.occurred_at, first.event.occurred_at);
  await recordPreorderEvent({ ...agreement, newDeliveryDate: '2027-02-03' }, {}, f.deps);
  assert.equal(f.events.length, 2);
  assert.equal(f.events[1].details.buyerAgreementEvidence, agreement.agreementEvidence);
});
