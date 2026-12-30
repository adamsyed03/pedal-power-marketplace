import { PRODUCTS } from './catalog.mjs';
import { buildPaymentConfirmation, sendTransactionalEmail } from './email.mjs';
import { publicMerchantData } from './merchant.mjs';
import { orderPaymentSummary } from './order.mjs';
import { getPreorderContract } from './preorder-contract.mjs';
import { buildConfirmationAttachments } from './payment-documents.mjs';
import { recordConfirmationFailureTask } from './preorder-workflow.mjs';
import {
  claimConfirmationEmail, completeConfirmationEmail, releaseConfirmationEmail, failConfirmationEmail,
} from './supabase.mjs';

export const MAX_CONFIRMATION_ATTEMPTS = 5;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000];

const defaultDependencies = {
  claim: claimConfirmationEmail,
  complete: completeConfirmationEmail,
  release: releaseConfirmationEmail,
  fail: failConfirmationEmail,
  alert: recordConfirmationFailureTask,
  send: sendTransactionalEmail,
  attachments: buildConfirmationAttachments,
  now: () => new Date(),
};

export function confirmationRetryState(attempts, now = new Date()) {
  const time = new Date(now);
  const final = attempts >= MAX_CONFIRMATION_ATTEMPTS;
  return {
    nextAttemptAt: final ? null : new Date(time.getTime() + RETRY_DELAYS_MS[Math.max(0, Math.min(attempts - 1, RETRY_DELAYS_MS.length - 1))]).toISOString(),
    finalFailedAt: final ? time.toISOString() : null,
  };
}

const failureCode = (error) => {
  const code = error instanceof Error ? error.message : '';
  return /^(OFFICIAL_WITHDRAWAL_FORM_(NOT_VERIFIED|INVALID|SNAPSHOT_MISMATCH)|CONTRACT_DOCUMENT_TEXT_MISSING|INVALID_PREORDER_CONTRACT|INVALID_PREORDER_ORDER)$/.test(code)
    ? code : 'PAYMENT_CONFIRMATION_EMAIL_FAILED';
};

export async function dispatchConfirmation(order, env = process.env, dependencies = defaultDependencies) {
  if (!order || order.confirmation_email_sent_at || order.confirmation_email_claim_token) return false;
  // A purchase confirmation is evidence of a verified payment, never of a
  // declined attempt. Replayed callbacks and the retry worker share this gate.
  if (order.payment_status !== 'PAID' || order.confirmation_email_final_failed_at) return false;
  const currentTime = dependencies.now?.() || new Date();
  if (order.confirmation_email_next_attempt_at
    && Date.parse(order.confirmation_email_next_attempt_at) > new Date(currentTime).getTime()) return false;
  if (Number(order.confirmation_email_attempts || 0) >= MAX_CONFIRMATION_ATTEMPTS) return false;

  const claimed = await dependencies.claim(order, env);
  if (!claimed) return false;

  let delivered = false;
  try {
    const current = claimed.order;
    const contract = getPreorderContract(current);
    const merchant = contract?.seller || publicMerchantData(env);
    const customerAddress = `${current.street}, ${current.postal_code} ${current.city}`;
    const template = buildPaymentConfirmation({
      orderId: current.order_id,
      paymentStatus: current.payment_status,
      customerName: contract?.customer.name || current.customer_name,
      email: contract?.customer.email || current.email,
      customerAddress: contract?.customer.address,
      street: current.street,
      postalCode: current.postal_code,
      city: current.city,
      deliveryAddress: contract?.deliveryAddress || (current.delivery_method === 'pickup' ? 'Save Maskovica 3, Beograd' : customerAddress),
      productName: contract?.product.name || current.order_items?.[0]?.preorder?.productName || PRODUCTS[current.product]?.name || current.product,
      items: current.order_items,
      unitPriceRsd: current.unit_price_rsd,
      quantity: current.quantity,
      subtotalRsd: current.subtotal_rsd,
      totalRsd: current.total_rsd,
      ...orderPaymentSummary(current),
      contract,
      deliveryMethod: current.delivery_method,
      deliveryFeeRsd: current.delivery_fee_rsd,
      installmentCount: current.installment_count,
      authorizationCode: current.authorization_code,
      nestpayTransactionId: current.nestpay_transaction_id,
      response: current.response,
      procReturnCode: current.proc_return_code,
      mdStatus: current.md_status,
      transactionDate: current.transaction_date,
      attemptedAt: current.callback_received_at || current.updated_at,
    }, merchant);
    const attachments = await (dependencies.attachments || buildConfirmationAttachments)(current, contract);
    await dependencies.send({ ...template, to: contract?.customer.email || current.email, attachments,
      // Stable Message-ID aids diagnostics; the database claim remains the
      // actual send lock. No customer address is included in the identifier.
      messageId: `<pogon-confirmation-${current.order_id}@ridepogon.com>` }, env);
    delivered = true;
    const completed = await dependencies.complete(current.order_id, claimed.claimToken, env);
    if (!completed) throw new Error('PAYMENT_CONFIRMATION_FINALIZE_FAILED');
    return true;
  } catch (error) {
    // A failed SMTP attempt releases the claim for a safe retry. If SMTP
    // accepted the message but the database acknowledgement failed, retain the
    // claim so a replay cannot send a duplicate.
    const deliveryUncertain = delivered || error?.deliveryUncertain === true;
    if (!deliveryUncertain) {
      const current = claimed.order;
      const attempts = Number(current.confirmation_email_attempts || 0) || Number(order.confirmation_email_attempts || 0) + 1;
      const state = { ...confirmationRetryState(attempts, currentTime), lastErrorCode: failureCode(error) };
      if (dependencies.fail) {
        await dependencies.fail(order.order_id, claimed.claimToken, state, env);
      } else {
        // Test/custom send adapters written before the outbox API can retain
        // their release callback; production always persists the retry state.
        await dependencies.release?.(order.order_id, claimed.claimToken, env);
      }
      if (state.finalFailedAt) {
        await (dependencies.alert || recordConfirmationFailureTask)({ ...current,
          confirmation_email_final_failed_at: state.finalFailedAt,
          confirmation_email_last_error_code: state.lastErrorCode }, env);
      }
    } else {
      await (dependencies.alert || recordConfirmationFailureTask)({ ...claimed.order,
        confirmation_email_last_error_code: delivered ? 'CONFIRMATION_DELIVERY_ACKNOWLEDGEMENT_FAILED' : 'CONFIRMATION_SMTP_RESULT_UNKNOWN' }, env);
    }
    throw new Error('PAYMENT_CONFIRMATION_EMAIL_FAILED');
  }
}

export async function retryConfirmation(order, env = process.env, dependencies = defaultDependencies) {
  try {
    return { sent: await dispatchConfirmation(order, env, dependencies), orderId: order?.order_id };
  } catch {
    return { sent: false, failed: true, orderId: order?.order_id };
  }
}
