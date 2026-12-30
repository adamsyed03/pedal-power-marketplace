import { createHash, randomUUID } from 'node:crypto';
import { dbRequest } from './supabase.mjs';
import { sendTransactionalEmail } from './email.mjs';
import { createWorkflowTask } from './preorder-workflow.mjs';
import { calendarDate, withdrawalRefundDeadline } from './preorder-calendar.mjs';

export const WITHDRAWAL_RESPONSE = 'Zahtev je primljen. Potvrdu prijema šaljemo na navedenu elektronsku adresu. Ako nije moguće povezati podatke, naš tim će ih proveriti. Odustanak možete izjaviti i elektronskom poštom, poštom ili drugom jasnom izjavom.';
const digest = value => createHash('sha256').update(value).digest('hex');
const write = body => ({ method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(body) });
export function normalizeWithdrawalInput(body) {
  let value = body;
  if (typeof value === 'string') {
    if (value.length > 7000) throw new Error('INVALID_WITHDRAWAL');
    try { value = JSON.parse(value); } catch { throw new Error('INVALID_WITHDRAWAL'); }
  }
  const orderId = String(value?.orderId || '').trim().toUpperCase();
  const email = String(value?.email || '').trim().toLowerCase();
  const message = String(value?.message || '').trim();
  if (!/^PGN-\d{4}-[A-F0-9]{16}$/.test(orderId) || email.length > 254
    || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || /[\r\n]/.test(email)
    || message.length < 1 || message.length > 4000) throw new Error('INVALID_WITHDRAWAL');
  return { orderId, email, message, language: ['sr','en','ru'].includes(value.language) ? value.language : 'sr' };
}
export async function consumeWithdrawalLimit(ip, env, request = dbRequest) {
  // Do not store the original IP. Domain separation prevents reuse as another
  // application's identifier. Expired digests are pruned by the SQL function.
  return await request('rpc/consume_preorder_rate_limit', {
    method: 'POST', body: JSON.stringify({ p_key_hash: digest(`pogon-withdrawal-v1:${ip}`) }),
  }, env) === true;
}
export function withdrawalAcknowledgment(withdrawal) {
  const date = new Intl.DateTimeFormat('sr-RS', { timeZone: 'Europe/Belgrade', dateStyle: 'long', timeStyle: 'long' }).format(new Date(withdrawal.received_at));
  const lines = withdrawal.language === 'en' ? [
    'We received your withdrawal statement.', `Submitted order number: ${withdrawal.submitted_order_number}`,
    `Received: ${date} (Europe/Belgrade)`, `Refund review deadline: ${withdrawal.refund_due_on}`,
    'This acknowledges receipt of your statement. Our team will verify the supplied details and process it. No refund is performed automatically.',
    'You may also withdraw by email, post or any clear statement. The online form is optional.',
  ] : withdrawal.language === 'ru' ? [
    'Мы получили ваше заявление об отказе.', `Указанный номер заказа: ${withdrawal.submitted_order_number}`,
    `Получено: ${date} (Europe/Belgrade)`, `Срок рассмотрения возврата: ${withdrawal.refund_due_on}`,
    'Это подтверждение получения заявления. Сотрудник проверит указанные сведения и обработает заявление. Возврат не производится автоматически.',
    'Можно также отправить ясное заявление по электронной или обычной почте. Онлайн-форма необязательна.',
  ] : [
    'Potvrđujemo prijem vaše izjave o odustanku.', `Navedeni broj porudžbine: ${withdrawal.submitted_order_number}`,
    `Primljeno: ${date} (Europe/Belgrade)`, `Rok za postupanje po povraćaju: ${withdrawal.refund_due_on}`,
    'Ovo je potvrda prijema izjave. Naš tim proverava dostavljene podatke i postupa po zahtevu. Povraćaj se ne izvršava automatski.',
    'Odustanak možete izjaviti i elektronskom poštom, poštom ili bilo kojom jasnom izjavom. Onlajn obrazac nije obavezan.',
  ];
  return { to: withdrawal.email, subject: 'Pogon — potvrda prijema izjave o odustanku', text: lines.join('\n'),
    messageId: `<pogon-withdrawal-${withdrawal.id}@ridepogon.com>` };
}
export async function sendWithdrawalAcknowledgment(withdrawal, env, deps = {}) {
  const request = deps.request || dbRequest;
  const now = new Date(deps.now || Date.now());
  if (withdrawal.acknowledgment_sent_at || withdrawal.acknowledgment_claim_token || withdrawal.acknowledgment_final_failed_at
    || Number(withdrawal.acknowledgment_attempts || 0) >= 5
    || (withdrawal.acknowledgment_next_attempt_at && Date.parse(withdrawal.acknowledgment_next_attempt_at) > now.getTime())) return false;
  const claim = randomUUID();
  const [claimed] = await request(`preorder_withdrawals?id=eq.${encodeURIComponent(withdrawal.id)}`
    + '&acknowledgment_sent_at=is.null&acknowledgment_claim_token=is.null&acknowledgment_final_failed_at=is.null&acknowledgment_attempts=lt.5'
    + `&acknowledgment_attempts=eq.${Number(withdrawal.acknowledgment_attempts || 0)}`
    + `&or=(acknowledgment_next_attempt_at.is.null,acknowledgment_next_attempt_at.lte.${encodeURIComponent(now.toISOString())})`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
      acknowledgment_status: 'SENDING', acknowledgment_claim_token: claim, acknowledgment_claimed_at: now.toISOString(),
      acknowledgment_attempts: Number(withdrawal.acknowledgment_attempts || 0) + 1,
    }),
  }, env);
  if (!claimed) return false;
  let delivered = false;
  try {
    await (deps.send || sendTransactionalEmail)(withdrawalAcknowledgment(claimed), env);
    delivered = true;
    const rows = await request(`preorder_withdrawals?id=eq.${encodeURIComponent(claimed.id)}&acknowledgment_claim_token=eq.${claim}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ acknowledgment_status: 'SENT',
        acknowledgment_claim_token: null, acknowledgment_claimed_at: null, acknowledgment_sent_at: now.toISOString(), acknowledgment_next_attempt_at: null }),
    }, env);
    if (!rows?.length) throw new Error('ACKNOWLEDGMENT_STATUS_NOT_SAVED');
    return true;
  } catch (error) {
    const final = Number(claimed.acknowledgment_attempts || 1) >= 5;
    const deliveryUncertain = delivered || error?.deliveryUncertain === true;
    if (!deliveryUncertain) await request(`preorder_withdrawals?id=eq.${encodeURIComponent(claimed.id)}&acknowledgment_claim_token=eq.${claim}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ acknowledgment_status: final ? 'FAILED' : 'RETRY',
        acknowledgment_claim_token: null, acknowledgment_claimed_at: null, acknowledgment_next_attempt_at: final ? null : new Date(now.getTime() + 5 * 60_000).toISOString(),
        acknowledgment_final_failed_at: final ? now.toISOString() : null }),
    }, env);
    if (final || deliveryUncertain) await (deps.createTask || createWorkflowTask)({ task_key: `withdrawal-ack-failed:${claimed.id}`,
      order_id: claimed.order_id, kind: 'WITHDRAWAL_ACK_FAILURE', title: 'Potvrditi prijem odustanka — elektronska dostava zahteva proveru',
      due_on: calendarDate(now), details: { withdrawalId: claimed.id, errorCode: delivered ? 'ACKNOWLEDGMENT_DATABASE_REVIEW_REQUIRED' : deliveryUncertain ? 'ACKNOWLEDGMENT_SMTP_RESULT_UNKNOWN' : 'ACKNOWLEDGMENT_SEND_FAILED' } }, env);
    return false;
  }
}
export async function submitWithdrawal(input, env, deps = {}) {
  const request = deps.request || dbRequest;
  const now = new Date(deps.now || Date.now()).toISOString();
  const requestKey = digest(JSON.stringify([input.orderId, input.email, input.message, input.language, calendarDate(now)]));
  // Historical rows may contain uppercase addresses. Compare exact normalized
  // strings, never an ILIKE pattern where email characters become wildcards.
  const rows = await request(`orders?order_id=eq.${encodeURIComponent(input.orderId)}&select=order_id,email&limit=1`, {}, env);
  const match = rows?.find(row => String(row.email || '').trim().toLowerCase() === input.email.toLowerCase());
  const record = { request_key: requestKey, order_id: match?.order_id || null, submitted_order_number: input.orderId,
    email: input.email, message: input.message, language: input.language, received_at: now, refund_due_on: withdrawalRefundDeadline(now) };
  const inserted = await request('preorder_withdrawals?on_conflict=request_key', write(record), env);
  const withdrawal = inserted?.[0] || (await request(`preorder_withdrawals?request_key=eq.${requestKey}&limit=1`, {}, env))?.[0];
  if (!withdrawal) throw new Error('WITHDRAWAL_NOT_SAVED');
  await ensureWithdrawalTask(withdrawal, env, deps);
  // The HTTP response deliberately has the same body and status for matches
  // and non-matches. Receipt is sent for either, revealing no order existence.
  await (deps.acknowledge || sendWithdrawalAcknowledgment)(withdrawal, env);
  return { message: WITHDRAWAL_RESPONSE };
}

export async function ensureWithdrawalTask(withdrawal, env, deps = {}) {
  return (deps.createTask || createWorkflowTask)({ task_key: `withdrawal:${withdrawal.id}`, order_id: withdrawal.order_id,
    kind: 'WITHDRAWAL_REFUND', title: 'Obraditi odustanak i povraćaj — bez automatske refundacije', due_on: withdrawal.refund_due_on,
    details: { withdrawalId: withdrawal.id, originalPaymentMethod: true, matchNeedsReview: !withdrawal.order_id } }, env);
}
