import { createHash } from 'node:crypto';
import { dbRequest, findOrderById } from './supabase.mjs';
import { orderPaymentSummary } from './order.mjs';
import { getPreorderContract } from './preorder-contract.mjs';
import { calendarDate, nextWorkingDay, nonDeliveryRefundDeadline } from './preorder-calendar.mjs';
import { isCalendarDate } from '../../src/lib/preorder-policy.mjs';

const jsonWrite = body => ({ method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(body) });
export async function createWorkflowTask(task, env, request = dbRequest) {
  const rows = await request('preorder_tasks?on_conflict=task_key', jsonWrite(task), env);
  return rows?.[0] || null;
}
export async function recordConfirmationFailureTask(order, env, deps = {}) {
  return (deps.createTask || createWorkflowTask)({
    task_key: `confirmation-failure:${order.order_id}`, order_id: order.order_id,
    kind: 'CONFIRMATION_FAILURE', title: 'Potvrda porudžbine nije dostavljena — potrebna ručna provera',
    due_on: calendarDate(deps.now || new Date()), details: { errorCode: order.confirmation_email_last_error_code || 'CONFIRMATION_DELIVERY_FAILED' },
  }, env);
}
export async function recordVerifiedPayment(order, env, deps = {}) {
  if (order?.payment_status !== 'PAID') return false;
  const summary = orderPaymentSummary(order);
  if (summary.purchaseType !== 'preorder') return false;
  const contract = getPreorderContract(order);
  const now = deps.now || order.callback_received_at || new Date();
  const createTask = deps.createTask || createWorkflowTask;
  await createTask({ task_key: `advance-sale:${order.order_id}`, order_id: order.order_id,
    kind: 'ADVANCE_SALE', title: 'Izdati fiskalni račun: Avans - Prodaja',
    due_on: nextWorkingDay(now), amount_rsd: order.total_rsd,
    details: { orderNumber: order.order_id, fiscalEmailConsent: contract?.consents?.fiscalEmailConsent === true,
      receiptDeliveryMethod: contract?.consents?.fiscalEmailConsent === true ? 'email' : 'printed' },
  }, env);
  if (!contract) await createTask({ task_key: `legacy-documents:${order.order_id}`, order_id: order.order_id,
    kind: 'LEGACY_DOCUMENT_REVIEW', title: 'Proveriti originalnu dokumentaciju ranije prednarudžbine',
    due_on: calendarDate(now), details: { reason: 'Historical accepted legal documents were not stored; do not reconstruct them.' },
  }, env);
  return true;
}
export async function listPreorderWorkflow(env, request = dbRequest) {
  const [tasks, withdrawals, events] = await Promise.all([
    request('preorder_tasks?select=*&order=created_at.desc&limit=300', {}, env),
    request('preorder_withdrawals?select=id,order_id,submitted_order_number,email,message,language,received_at,refund_due_on,acknowledgment_status&order=received_at.desc&limit=200', {}, env),
    request('preorder_order_events?select=*&order=created_at.desc&limit=300', {}, env),
  ]);
  return { tasks, withdrawals, events };
}
async function orderEvents(orderId, env, request) {
  return request(`preorder_order_events?order_id=eq.${encodeURIComponent(orderId)}&select=*`, {}, env);
}
export async function completeFiscalTask(input, env, deps = {}) {
  const request = deps.request || dbRequest;
  if (!/^[0-9a-f-]{36}$/i.test(String(input.taskId || ''))) throw new Error('INVALID_TASK');
  const [task] = await request(`preorder_tasks?id=eq.${encodeURIComponent(input.taskId)}&limit=1`, {}, env);
  if (!task || !['ADVANCE_SALE','SALE','ADVANCE_REFUND','SALE_REFUND'].includes(task.kind)) throw new Error('INVALID_TASK');
  const order = await (deps.findOrder || findOrderById)(task.order_id, env);
  if (!order || !['PAID','REFUNDED'].includes(order.payment_status)) throw new Error('ORDER_NOT_PAID');
  const consent = getPreorderContract(order)?.consents?.fiscalEmailConsent === true;
  const channel = input.deliveryMethod;
  if (!['email','printed'].includes(channel) || (channel === 'email' && !consent)) throw new Error('FISCAL_EMAIL_CONSENT_REQUIRED');
  const receiptNumber = String(input.receiptNumber || '').trim();
  if (!receiptNumber || receiptNumber.length > 120) throw new Error('INVALID_RECEIPT_NUMBER');
  let verificationUrl;
  try { verificationUrl = new URL(input.verificationUrl); } catch { throw new Error('INVALID_VERIFICATION_URL'); }
  if (verificationUrl.protocol !== 'https:' || verificationUrl.username || verificationUrl.password || verificationUrl.href.length > 2000) throw new Error('INVALID_VERIFICATION_URL');
  if (input.sentConfirmed !== true) throw new Error('RECEIPT_DELIVERY_CONFIRMATION_REQUIRED');
  const now = new Date(deps.now || Date.now()).toISOString();
  const rows = await request(`preorder_tasks?id=eq.${encodeURIComponent(task.id)}&status=eq.OPEN`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
      status: 'COMPLETED', receipt_number: receiptNumber, verification_url: verificationUrl.href,
      receipt_delivery_method: channel, receipt_sent_at: now, completed_at: now,
    }),
  }, env);
  return rows?.[0] || task;
}

export async function completeWorkflowReview(input, env, deps = {}) {
  const request = deps.request || dbRequest;
  if (!/^[0-9a-f-]{36}$/i.test(String(input.taskId || '')) || input.completedConfirmed !== true
    || !String(input.resolution || '').trim() || String(input.resolution).length > 4000) throw new Error('INVALID_TASK_RESOLUTION');
  const [task] = await request(`preorder_tasks?id=eq.${encodeURIComponent(input.taskId)}&limit=1`, {}, env);
  if (!task || ['ADVANCE_SALE','SALE','ADVANCE_REFUND','SALE_REFUND'].includes(task.kind)) throw new Error('INVALID_TASK');
  if (['WITHDRAWAL_REFUND','NON_DELIVERY_REFUND'].includes(task.kind) && task.order_id) {
    const events = await orderEvents(task.order_id, env, request);
    if (!events.some(event => event.kind === 'REFUNDED')) throw new Error('REFUND_EVIDENCE_REQUIRED');
  }
  const rows = await request(`preorder_tasks?id=eq.${encodeURIComponent(task.id)}&status=eq.OPEN`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'COMPLETED',
      completed_at: new Date(deps.now || Date.now()).toISOString(), details: { ...task.details, resolution: String(input.resolution).trim() } }),
  }, env);
  return rows?.[0] || task;
}

export async function ensureEventTask(event, env, deps = {}) {
  const task = event?.details?.workflowTask;
  if (!task || task.order_id !== event.order_id || !task.task_key) return false;
  await (deps.createTask || createWorkflowTask)(task, env);
  return true;
}

// Records completed real-world actions. This function never charges or refunds
// a card, issues a fiscal receipt, or changes the accepted contract snapshot.
export async function recordPreorderEvent(input, env, deps = {}) {
  const request = deps.request || dbRequest;
  const order = await (deps.findOrder || findOrderById)(String(input.orderId || ''), env);
  if (!order || !['PAID','REFUNDED'].includes(order.payment_status)) throw new Error('ORDER_NOT_PAID');
  const summary = orderPaymentSummary(order);
  if (summary.purchaseType !== 'preorder') throw new Error('INVALID_PREORDER');
  const events = await orderEvents(order.order_id, env, request);
  const now = new Date(deps.now || Date.now()).toISOString();
  const contract = getPreorderContract(order);
  const kind = input.kind;
  const createTask = deps.createTask || createWorkflowTask;
  const details = {};
  let task = null;
  if (kind === 'DELIVERED') {
    if (input.deliveryConfirmed !== true || order.payment_status !== 'PAID' || events.some(e => e.kind === 'REFUNDED')) throw new Error('INVALID_DELIVERY_EVENT');
    const [advance] = await request(`preorder_tasks?task_key=eq.${encodeURIComponent(`advance-sale:${order.order_id}`)}&limit=1`, {}, env);
    if (!advance?.receipt_number) throw new Error('ADVANCE_RECEIPT_REQUIRED');
    details.advanceReceiptNumber = advance.receipt_number;
    task = { task_key: `sale:${order.order_id}`, order_id: order.order_id, kind: 'SALE', title: 'Promet - Prodaja',
      due_on: calendarDate(now), amount_rsd: summary.fullPriceRsd + Number(contract?.shipping?.feeRsd || 0),
      details: { advanceReceiptNumber: advance.receipt_number, orderNumber: order.order_id, fiscalEmailConsent: contract?.consents?.fiscalEmailConsent === true } };
  } else if (kind === 'REFUNDED') {
    if (input.refundConfirmed !== true || !String(input.refundReference || '').trim()) throw new Error('REFUND_EVIDENCE_REQUIRED');
    const delivered = events.some(e => e.kind === 'DELIVERED');
    const originalReceiptTaskKey = `${delivered ? 'sale' : 'advance-sale'}:${order.order_id}`;
    const [originalReceipt] = await request(`preorder_tasks?task_key=eq.${encodeURIComponent(originalReceiptTaskKey)}&limit=1`, {}, env);
    details.refundReference = String(input.refundReference).slice(0, 200);
    details.paymentMethod = 'original';
    task = { task_key: `refund:${order.order_id}`, order_id: order.order_id,
      kind: delivered ? 'SALE_REFUND' : 'ADVANCE_REFUND', title: delivered ? 'Promet - Refundacija' : 'Avans - Refundacija',
      due_on: calendarDate(now), amount_rsd: delivered ? summary.fullPriceRsd + Number(contract?.shipping?.feeRsd || 0) : order.total_rsd,
      details: { orderNumber: order.order_id, fiscalEmailConsent: contract?.consents?.fiscalEmailConsent === true,
        originalReceiptTaskKey, originalReceiptNumber: originalReceipt?.receipt_number ?? null,
        advanceReceiptNumber: delivered ? originalReceipt?.details?.advanceReceiptNumber ?? null : originalReceipt?.receipt_number ?? null,
        receiptReferenceNeedsReview: !originalReceipt?.receipt_number } };
  } else if (kind === 'DELIVERY_DATE_AGREED') {
    const date = String(input.newDeliveryDate || '');
    if (!isCalendarDate(date) || date < calendarDate(now)
      || input.buyerAgreed !== true || !String(input.agreementEvidence || '').trim()) throw new Error('BUYER_AGREEMENT_REQUIRED');
    details.latestDeliveryDate = date;
    details.buyerAgreementEvidence = String(input.agreementEvidence).trim().slice(0, 4000);
    details.buyerAgreedAt = now;
  } else if (kind === 'NON_DELIVERY_TERMINATED') {
    if (input.terminationConfirmed !== true || events.some(e => ['DELIVERED', 'REFUNDED'].includes(e.kind))) throw new Error('TERMINATION_CONFIRMATION_REQUIRED');
    task = { task_key: `non-delivery:${order.order_id}`, order_id: order.order_id, kind: 'NON_DELIVERY_REFUND',
      title: 'Vratiti sve uplaćeno zbog neisporuke — rok 5 dana', due_on: nonDeliveryRefundDeadline(now),
      amount_rsd: order.total_rsd, details: { originalPaymentMethod: true } };
  } else throw new Error('INVALID_EVENT');
  const eventKey = kind === 'DELIVERY_DATE_AGREED'
    ? `${kind}:${order.order_id}:${createHash('sha256').update(JSON.stringify([details.latestDeliveryDate, details.buyerAgreementEvidence])).digest('hex')}`
    : `${kind}:${order.order_id}`;
  if (task) details.workflowTask = task;
  const rows = await request('preorder_order_events?on_conflict=event_key', jsonWrite({
    event_key: eventKey, order_id: order.order_id, kind, occurred_at: now, details,
  }), env);
  const saved = rows?.[0] || events.find(e => e.event_key === eventKey) || null;
  if (saved?.details?.workflowTask) await createTask(saved.details.workflowTask, env);
  return { event: saved, task: saved?.details?.workflowTask || task };
}
