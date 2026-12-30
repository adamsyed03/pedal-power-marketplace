import { dbRequest, listDueConfirmations } from './supabase.mjs';
import { retryConfirmation } from './confirmation.mjs';
import { recordVerifiedPayment, createWorkflowTask, ensureEventTask } from './preorder-workflow.mjs';
import { ensureWithdrawalTask, sendWithdrawalAcknowledgment } from './preorder-withdrawal.mjs';
import { calendarDate } from './preorder-calendar.mjs';

export async function runPreorderWorker(env = process.env, deps = {}) {
  const request = deps.request || dbRequest;
  const now = new Date(deps.now || Date.now());
  const clock = deps.clock || Date.now;
  const deadline = clock() + Math.min(180_000, Math.max(5000, Number(deps.budgetMs || 180_000)));
  let budgetExhausted = false;
  const hasTime = () => { if (clock() > deadline - 30_000) budgetExhausted = true; return !budgetExhausted; };
  const query = async (...args) => hasTime() ? request(...args) : [];
  const due = await (deps.listConfirmations || listDueConfirmations)(env);
  // A site release can precede the separately approved workflow migration.
  // Preserve existing confirmation retries while explicitly reporting that
  // the new fiscal/withdrawal workflow is unavailable on the old schema.
  let workflowUnavailable = false;
  try { await query('preorder_tasks?select=task_key&limit=0', {}, env); }
  catch (error) {
    if (!['PGRST205', '42P01'].includes(error?.databaseCode)) throw error;
    workflowUnavailable = true;
  }
  let sent = 0;
  let failures = 0;
  for (const order of due) {
    if (!hasTime()) break;
    if (!workflowUnavailable) {
      try { await (deps.recordPayment || recordVerifiedPayment)(order, env); } catch { failures++; }
    }
    try { const result = await (deps.retry || retryConfirmation)(order, env); if (result.sent) sent++; if (result.failed) failures++; } catch { failures++; }
  }
  if (workflowUnavailable) return {
    confirmationsChecked: due.length, confirmationsSent: sent, withdrawalsChecked: 0,
    paidTasksChecked: 0, stalledClaims: 0, failures, budgetExhausted, workflowUnavailable: true,
  };
  // A callback may have saved PAID immediately before a process failure. Repair
  // missing idempotent tasks independently of whether email was already sent.
  let paidTasksChecked = 0;
  {
    const paid = await query('rpc/preorder_payment_repairs', { method: 'POST', body: '{}' }, env);
    for (const order of paid) {
      if (!hasTime()) break;
      try { await (deps.recordPayment || recordVerifiedPayment)(order, env); } catch { failures++; }
      paidTasksChecked++;
    }
  }
  const withdrawals = await query('preorder_withdrawals?acknowledgment_sent_at=is.null&acknowledgment_claim_token=is.null&acknowledgment_final_failed_at=is.null&acknowledgment_attempts=lt.5'
    + `&or=(acknowledgment_next_attempt_at.is.null,acknowledgment_next_attempt_at.lte.${encodeURIComponent(now.toISOString())})&limit=25`, {}, env);
  for (const withdrawal of withdrawals) {
    if (!hasTime()) break;
    try { await (deps.ensureWithdrawalTask || ensureWithdrawalTask)(withdrawal, env); } catch { failures++; }
    try { await (deps.acknowledge || sendWithdrawalAcknowledgment)(withdrawal, env); } catch { failures++; }
  }
  // Repair refund-review tasks even if the acknowledgment was delivered before
  // a later task write failed, or if a request process stopped after insertion.
  {
    const records = await query('rpc/preorder_withdrawal_task_repairs', { method: 'POST', body: '{}' }, env);
    for (const withdrawal of records) {
      if (!hasTime()) break;
      try { await (deps.ensureWithdrawalTask || ensureWithdrawalTask)(withdrawal, env); } catch { failures++; }
    }
  }
  {
    const events = await query('rpc/preorder_event_task_repairs', { method: 'POST', body: '{}' }, env);
    for (const event of events) {
      if (!hasTime()) break;
      try { await (deps.ensureEventTask || ensureEventTask)(event, env); } catch { failures++; }
    }
  }
  // Never automatically reclaim an ambiguous SMTP claim. Make it visible to
  // an admin instead of risking duplicate confirmations after a process crash.
  const cutoff = new Date(now.getTime() - 15 * 60_000).toISOString();
  const stalled = await query('orders?payment_status=eq.PAID&confirmation_email_sent_at=is.null'
    + `&confirmation_email_claimed_at=lt.${encodeURIComponent(cutoff)}&select=order_id&limit=100`, {}, env);
  const task = async input => { if (!hasTime()) return; try { await (deps.createTask || createWorkflowTask)(input, env); } catch { failures++; } };
  for (const order of stalled) await task({
    task_key: `confirmation-failure:${order.order_id}`, order_id: order.order_id, kind: 'CONFIRMATION_FAILURE',
    title: 'Potvrda porudžbine zahteva ručnu proveru dostave', due_on: calendarDate(now), details: { errorCode: 'SMTP_CLAIM_REVIEW_REQUIRED' },
  });
  const stalledWithdrawals = await query('preorder_withdrawals?acknowledgment_sent_at=is.null'
    + `&acknowledgment_claimed_at=lt.${encodeURIComponent(cutoff)}&select=id,order_id&limit=100`, {}, env);
  for (const withdrawal of stalledWithdrawals) await task({
    task_key: `withdrawal-ack-failed:${withdrawal.id}`, order_id: withdrawal.order_id, kind: 'WITHDRAWAL_ACK_FAILURE',
    title: 'Potvrda prijema odustanka zahteva ručnu proveru', due_on: calendarDate(now), details: { withdrawalId: withdrawal.id, errorCode: 'SMTP_CLAIM_REVIEW_REQUIRED' },
  });
  const finalFailures = await query('orders?payment_status=eq.PAID&confirmation_email_final_failed_at=not.is.null&select=order_id,confirmation_email_last_error_code&limit=200', {}, env);
  for (const order of finalFailures) await task({ task_key: `confirmation-failure:${order.order_id}`, order_id: order.order_id,
    kind: 'CONFIRMATION_FAILURE', title: 'Potvrda porudžbine nije dostavljena — potrebna ručna provera', due_on: calendarDate(now),
    details: { errorCode: order.confirmation_email_last_error_code || 'CONFIRMATION_DELIVERY_FAILED' } });
  const finalWithdrawalFailures = await query('preorder_withdrawals?acknowledgment_final_failed_at=not.is.null&select=id,order_id&limit=200', {}, env);
  for (const withdrawal of finalWithdrawalFailures) await task({ task_key: `withdrawal-ack-failed:${withdrawal.id}`, order_id: withdrawal.order_id,
    kind: 'WITHDRAWAL_ACK_FAILURE', title: 'Potvrditi prijem odustanka — elektronska dostava zahteva proveru', due_on: calendarDate(now),
    details: { withdrawalId: withdrawal.id, errorCode: 'ACKNOWLEDGMENT_SEND_FAILED' } });
  return { confirmationsChecked: due.length, confirmationsSent: sent, withdrawalsChecked: withdrawals.length, paidTasksChecked, stalledClaims: stalled.length + stalledWithdrawals.length, failures, budgetExhausted };
}
