import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { calculatePreorderTotal } from '../api/_lib/catalog.mjs';
import { PREORDER_POLICY } from '../src/lib/preorder-policy.mjs';
import { dispatchConfirmation, confirmationRetryState, retryConfirmation } from '../api/_lib/confirmation.mjs';
import { buildConfirmationAttachments, createSnapshotPdf, loadOfficialWithdrawalForm } from '../api/_lib/payment-documents.mjs';
import { isSmtpDeliveryUncertain, sendTransactionalEmail } from '../api/_lib/email.mjs';
import { claimConfirmationEmail } from '../api/_lib/supabase.mjs';
import { sendWithdrawalAcknowledgment } from '../api/_lib/preorder-withdrawal.mjs';

const NOW = '2026-12-30T12:00:00.000Z';
const officialForm = await readFile(new URL('../public/legal/obrazac-za-odustanak.pdf', import.meta.url));
const formHash = createHash('sha256').update(officialForm).digest('hex');
const localized = (text) => ({ sr: text, en: text, ru: text });

function readyPolicy() {
  const policy = structuredClone(PREORDER_POLICY);
  policy.seller.confirmed = true;
  policy.legalApproved = true;
  policy.withdrawalForm = { verified: true, version: 'official-form-test-version', url: '/legal/obrazac-za-odustanak.pdf', sha256: formHash };
  for (const model of Object.values(policy.models)) {
    model.latestDeliveryDate = '2027-02-01'; // Synthetic actual receipt deadline for isolated tests.
    model.deliveryConfirmed = true;
  }
  policy.shipping = { ...policy.shipping, confirmed: true, feeRsd: 0, chargeWhen: 'balance', chargeTimingConfirmed: true, termsText: localized('Test: dostava bez naknade.') };
  policy.balancePayment = { ...policy.balancePayment, confirmed: true, when: 'synthetic-due-time', timingConfirmed: true, termsText: localized('Test: preostalih 90% po sintetičkim uslovima testa.') };
  policy.returnCostRule = { confirmed: true, payer: 'seller', text: localized('Test: prodavac plaća neposredni trošak vraćanja.') };
  return policy;
}

function paidOrder(policy = readyPolicy(), deliveryMethod = 'courier') {
  const cart = calculatePreorderTotal([{ product: 'core', quantity: 1 }], NOW, {
    policyConfig: policy, input: { firstName: 'Đorđe', lastName: 'Čović', email: 'customer@example.test', phone: '0631234567',
      street: 'Žička 1', postalCode: '11000', city: 'Beograd', deliveryMethod, language: 'sr',
      termsVersion: policy.termsVersion, withdrawalVersion: policy.withdrawalVersion,
      termsAccepted: true, withdrawalNoticeRead: true, fiscalEmailConsent: false, marketingConsent: false },
  });
  return { order_id: 'PGN-2026-0000000000000011', payment_status: 'PAID', product: 'core', quantity: 1,
    unit_price_rsd: cart.subtotalRsd, subtotal_rsd: cart.subtotalRsd, total_rsd: cart.subtotalRsd,
    delivery_fee_rsd: 0, order_items: cart.items, installment_count: 1, customer_name: 'Đorđe Čović',
    email: 'customer@example.test', phone: '0631234567', street: 'Žička 1', postal_code: '11000', city: 'Beograd',
    delivery_method: deliveryMethod, confirmation_email_attempts: 0 };
}

function outbox(order, { failures = 0, completeFails = false } = {}) {
  const state = { row: structuredClone(order), messages: [], alerts: [], now: new Date(NOW), claims: 0 };
  const dependencies = {
    now: () => state.now,
    claim: async () => {
      if (state.row.confirmation_email_claim_token || state.row.confirmation_email_sent_at || state.row.payment_status !== 'PAID') return null;
      state.claims++;
      state.row.confirmation_email_claim_token = `test-claim-${state.claims}`;
      state.row.confirmation_email_attempts++;
      return { order: structuredClone(state.row), claimToken: state.row.confirmation_email_claim_token };
    },
    complete: async () => {
      if (completeFails) throw new Error('Synthetic acknowledgement failure');
      Object.assign(state.row, { confirmation_email_sent_at: state.now.toISOString(), confirmation_email_claim_token: null });
      return state.row;
    },
    fail: async (_id, _token, failure) => {
      Object.assign(state.row, { confirmation_email_claim_token: null, confirmation_email_next_attempt_at: failure.nextAttemptAt,
        confirmation_email_final_failed_at: failure.finalFailedAt, confirmation_email_last_error_code: failure.lastErrorCode });
      return state.row;
    },
    send: async (message) => {
      if (failures-- > 0) throw new Error('Synthetic SMTP failure containing customer@example.test');
      state.messages.push(message);
    },
    alert: async (value) => { state.alerts.push(value); },
  };
  return { state, dependencies };
}

async function pdfText(bytes) {
  const pdf = await getDocument({ data: new Uint8Array(bytes), useSystemFonts: false }).promise;
  let text = '';
  try {
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      text += content.items.map((item) => item.str).join(' ') + '\n';
    }
    return text;
  } finally { await pdf.destroy(); }
}

test('only a verified PAID order can claim a purchase confirmation', async () => {
  for (const status of ['PENDING', '3D_PENDING', 'AUTHORIZING', 'DECLINED', 'FAILED', 'CANCELLED', 'UNKNOWN', 'REFUNDED']) {
    const { state, dependencies } = outbox({ ...paidOrder(), payment_status: status });
    assert.equal(await dispatchConfirmation(state.row, {}, dependencies), false);
    assert.equal(state.claims, 0);
    assert.equal(state.messages.length, 0);
  }
});

test('concurrent callbacks and subsequent replays send one confirmation with all three real PDF attachments', async () => {
  const { state, dependencies } = outbox(paidOrder());
  await Promise.all([dispatchConfirmation(state.row, {}, dependencies), dispatchConfirmation(state.row, {}, dependencies)]);
  await dispatchConfirmation(state.row, {}, dependencies);
  assert.equal(state.messages.length, 1);
  assert.equal(state.claims, 1);
  const [message] = state.messages;
  assert.equal(message.attachments.length, 3);
  assert.ok(message.attachments.every((attachment) => attachment.contentType === 'application/pdf' && attachment.content.subarray(0, 5).toString() === '%PDF-'));
  assert.ok(message.attachments[2].content.equals(officialForm), 'Official ministry form is attached byte for byte.');
  for (const expected of ['Puna cena bicikla sa PDV-om', 'Plaćen avans (10%)', 'Preostalo za bicikl (90%)', '2027-02-01', 'Europe/Belgrade', 'Pravo na odustanak', 'Povraćaj sredstava', 'Reklamacije', 'Žička 1', 'nisu fiskalni račun']) assert.ok(message.text.includes(expected), expected);
  assert.match(message.messageId, /pogon-confirmation-PGN-/);
});

test('PDFs preserve accepted terms, saved overview and Serbian characters after current policy changes', async () => {
  const policy = readyPolicy();
  const order = paidOrder(policy);
  const contract = order.order_items[0].preorder.contract;
  const acceptedTerms = contract.terms.text;
  policy.seller.legalName = 'CHANGED CURRENT SELLER';
  policy.models.core.latestDeliveryDate = '2030-01-01';
  const attachments = await buildConfirmationAttachments(order, contract);
  const terms = await pdfText(attachments[0].content);
  const notice = await pdfText(attachments[1].content);
  for (const phrase of ['POGON MOBILITY DOO', 'Pogon Core+', '2027-02-01', 'Žička 1', 'Trošak vraćanja', 'TEKST USLOVA PRIHVAĆEN']) assert.ok(terms.includes(phrase), phrase);
  assert.ok(terms.includes(acceptedTerms.split('\n')[0]));
  assert.ok(notice.includes(contract.withdrawalNotice.text.split('\n')[0]));
  assert.ok(!terms.includes('CHANGED CURRENT SELLER'));
  assert.ok(!terms.includes('2030-01-01'));
  const { state, dependencies } = outbox(order);
  await dispatchConfirmation(state.row, { MERCHANT_LEGAL_NAME: 'CHANGED CURRENT SELLER', MERCHANT_ADDRESS: 'Changed current address' }, dependencies);
  const acceptedFullPrice = `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(contract.fullPriceRsd)} RSD`;
  assert.ok(state.messages[0].text.includes(`Puna cena bicikla sa PDV-om: ${acceptedFullPrice}`));
  assert.ok(!state.messages[0].text.includes('CHANGED CURRENT SELLER'));
  assert.ok(!state.messages[0].text.includes('Changed current address'));
  const sample = await createSnapshotPdf({ title: 'Čć Žž Šš Đđ', orderId: order.order_id, version: 'test', acceptedAt: NOW, text: 'Čć Žž Šš Đđ - Đorđe Čović; ćirilica: Ђорђе Човић.' });
  assert.ok((await pdfText(sample)).includes('Čć Žž Šš Đđ - Đorđe Čović; ćirilica: Ђорђе Човић.'));
  const singlePage = await getDocument({ data: new Uint8Array(sample) }).promise;
  assert.equal(singlePage.numPages, 1, 'A footer must not create a blank extra page.');
  await singlePage.destroy();
});

test('confirmation and accepted PDF distinguish pickup readiness from courier receipt and dispatch dates', async () => {
  for (const deliveryMethod of ['pickup', 'courier']) {
    const policy = readyPolicy();
    policy.models.core.latestDeliveryDate = deliveryMethod === 'pickup' ? null : '2027-02-08';
    policy.models.core.deliveryConfirmed = deliveryMethod === 'courier';
    const order = paidOrder(policy, deliveryMethod);
    const contract = order.order_items[0].preorder.contract;
    const { state, dependencies } = outbox(order);
    await dispatchConfirmation(state.row, {}, dependencies);
    const message = state.messages[0];
    const rendered = await pdfText(message.attachments[0].content);
    const expectedDate = deliveryMethod === 'pickup' ? '2027-02-01' : '2027-02-08';
    const expectedLabel = deliveryMethod === 'pickup' ? 'Preuzimanje dostupno od' : 'Isporuka najkasnije do';
    for (const content of [message.text, rendered]) {
      assert.ok(content.includes(`${expectedLabel}: ${expectedDate}`));
      assert.ok(content.includes('160-6000002510266-40'));
      assert.ok(content.includes('POGON MOBILITY DOO BEOGRAD'));
      if (deliveryMethod === 'pickup') assert.ok(!content.includes('Isporuka najkasnije do: 2027-02-01'));
      else assert.ok(content.includes('Predaja kuriru: 2027-02-01'));
    }
    assert.equal(contract.fulfillment.latestDeliveryDate, deliveryMethod === 'pickup' ? null : '2027-02-08');
  }
});

test('official withdrawal form must match the immutable verified form hash', async () => {
  const contract = paidOrder().order_items[0].preorder.contract;
  assert.ok((await loadOfficialWithdrawalForm(contract)).equals(officialForm));
  await assert.rejects(() => loadOfficialWithdrawalForm({ ...contract, withdrawalForm: { ...contract.withdrawalForm, verified: false } }), /NOT_VERIFIED/);
  await assert.rejects(() => loadOfficialWithdrawalForm({ ...contract, withdrawalForm: { ...contract.withdrawalForm, sha256: '0'.repeat(64) } }), /SNAPSHOT_MISMATCH/);
});

test('SMTP failure retains PAID, stores a safe retry code, and succeeds on the due retry', async () => {
  const { state, dependencies } = outbox(paidOrder(), { failures: 1 });
  await assert.rejects(() => dispatchConfirmation(state.row, {}, dependencies), /PAYMENT_CONFIRMATION_EMAIL_FAILED/);
  assert.equal(state.row.payment_status, 'PAID');
  assert.equal(state.row.confirmation_email_next_attempt_at, '2026-12-30T12:01:00.000Z');
  assert.equal(state.row.confirmation_email_last_error_code, 'PAYMENT_CONFIRMATION_EMAIL_FAILED');
  assert.equal(await dispatchConfirmation(state.row, {}, dependencies), false, 'A retry must wait until due.');
  state.now = new Date(state.row.confirmation_email_next_attempt_at);
  assert.equal((await retryConfirmation(state.row, {}, dependencies)).sent, true);
  assert.equal(state.row.payment_status, 'PAID');
  assert.equal(state.messages.length, 1);
  assert.equal(state.claims, 2);
});

test('final email failure creates one admin alert and never loses the paid order', async () => {
  const { state, dependencies } = outbox(paidOrder(), { failures: 5 });
  for (let attempt = 0; attempt < 5; attempt++) {
    await assert.rejects(() => dispatchConfirmation(state.row, {}, dependencies), /PAYMENT_CONFIRMATION_EMAIL_FAILED/);
    if (state.row.confirmation_email_next_attempt_at) state.now = new Date(state.row.confirmation_email_next_attempt_at);
  }
  assert.equal(state.row.payment_status, 'PAID');
  assert.ok(state.row.confirmation_email_final_failed_at);
  assert.equal(state.alerts.length, 1);
  assert.equal(await dispatchConfirmation(state.row, {}, dependencies), false);
  assert.equal(state.claims, 5);
  assert.equal(confirmationRetryState(5, NOW).nextAttemptAt, null);
});

test('an accepted SMTP delivery with failed database acknowledgement is not automatically resent', async () => {
  const { state, dependencies } = outbox(paidOrder(), { completeFails: true });
  await assert.rejects(() => dispatchConfirmation(state.row, {}, dependencies), /PAYMENT_CONFIRMATION_EMAIL_FAILED/);
  assert.equal(state.row.payment_status, 'PAID');
  assert.equal(state.messages.length, 1);
  assert.ok(state.row.confirmation_email_claim_token);
  assert.equal(state.alerts[0].confirmation_email_last_error_code, 'CONFIRMATION_DELIVERY_ACKNOWLEDGEMENT_FAILED');
  assert.equal(await dispatchConfirmation(state.row, {}, dependencies), false);
  assert.equal(state.messages.length, 1);
});

test('SMTP adapter forwards attachments and stable Message-ID without a real connection', async () => {
  let sent;
  await sendTransactionalEmail({ to: 'customer@example.test', subject: 'Test', text: 'Test', html: '<p>Test</p>', messageId: '<test@ridepogon.com>', attachments: [{ filename: 'test.pdf', content: Buffer.from('%PDF-test'), contentType: 'application/pdf' }] },
    { SMTP_HOST: 'smtp.invalid', SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_USER: 'synthetic', SMTP_PASS: 'synthetic', EMAIL_FROM: 'sender@example.test' },
    { createTransport: () => ({ sendMail: async (message) => { sent = message; }, close() {} }) });
  assert.equal(sent.attachments.length, 1);
  assert.equal(sent.messageId, '<test@ridepogon.com>');
});

// Simulate a row that changed after a worker read it. The database evaluates
// predicates against the current row, rather than against that worker's copy.
function matchesAttemptAndDue(path, row, attemptsField, dueField) {
  const query = new URL(path, 'https://mock-database.invalid/').searchParams;
  for (const predicate of query.getAll(attemptsField)) {
    if (predicate.startsWith('eq.') && row[attemptsField] !== Number(predicate.slice(3))) return false;
    if (predicate.startsWith('lt.') && !(row[attemptsField] < Number(predicate.slice(3)))) return false;
  }
  const duePredicate = query.get('or');
  if (duePredicate && row[dueField]) {
    const cutoff = duePredicate.match(new RegExp(`${dueField}\\.lte\\.([^)]*)`))?.[1];
    if (cutoff && Date.parse(row[dueField]) > Date.parse(cutoff)) return false;
  }
  return true;
}

test('a delayed confirmation worker cannot reset a newer retry attempt count', async () => {
  const stale = { ...paidOrder(), confirmation_email_attempts: 0 };
  const current = { ...stale, confirmation_email_attempts: 3 };
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.equal(new URL(url).hostname, 'mock-database.invalid');
    if (!matchesAttemptAndDue(url, current, 'confirmation_email_attempts', 'confirmation_email_next_attempt_at')) return Response.json([]);
    Object.assign(current, JSON.parse(init.body));
    return Response.json([current]);
  };
  try {
    assert.equal(await claimConfirmationEmail(stale, { SUPABASE_URL: 'https://mock-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic' }), null);
    assert.equal(current.confirmation_email_attempts, 3);
    const freshClaim = await claimConfirmationEmail({ ...current }, { SUPABASE_URL: 'https://mock-database.invalid', SUPABASE_SERVICE_ROLE_KEY: 'synthetic' });
    assert.equal(freshClaim.order.confirmation_email_attempts, 4);
  } finally { globalThis.fetch = previousFetch; }
});

test('a stale withdrawal worker cannot reset attempts or bypass a newly scheduled retry time', async () => {
  for (const changed of [
    { acknowledgment_attempts: 3, acknowledgment_next_attempt_at: null },
    { acknowledgment_attempts: 0, acknowledgment_next_attempt_at: '2026-12-30T12:05:00.000Z' },
  ]) {
    const stale = { id: '00000000-0000-4000-8000-000000000001', acknowledgment_attempts: 0, acknowledgment_next_attempt_at: null };
    const current = { ...stale, ...changed };
    let sends = 0;
    const result = await sendWithdrawalAcknowledgment(stale, {}, {
      now: NOW,
      request: async (path, init) => {
        if (!matchesAttemptAndDue(path, current, 'acknowledgment_attempts', 'acknowledgment_next_attempt_at')) return [];
        Object.assign(current, JSON.parse(init.body));
        return [current];
      },
      send: async () => { sends++; },
    });
    assert.equal(result, false);
    assert.equal(sends, 0);
    assert.equal(current.acknowledgment_attempts, changed.acknowledgment_attempts);
    assert.equal(current.acknowledgment_next_attempt_at, changed.acknowledgment_next_attempt_at);
  }
});

test('SMTP errors expose a safe uncertainty flag without provider responses or recipient details', async () => {
  assert.equal(isSmtpDeliveryUncertain({ code: 'EDNS' }), false);
  assert.equal(isSmtpDeliveryUncertain({ code: 'ETIMEDOUT', command: 'CONN' }), false);
  assert.equal(isSmtpDeliveryUncertain({ code: 'EMESSAGE', command: 'DATA', responseCode: 451 }), false);
  assert.equal(isSmtpDeliveryUncertain({ code: 'ETIMEDOUT', command: 'DATA' }), true);
  assert.equal(isSmtpDeliveryUncertain({ code: 'ECONNECTION' }), true);
  let caught;
  try {
    await sendTransactionalEmail({ to: 'customer@example.test', text: 'Test' },
      { SMTP_HOST: 'smtp.invalid', SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_USER: 'synthetic', SMTP_PASS: 'synthetic', EMAIL_FROM: 'sender@example.test' },
      { createTransport: () => ({ sendMail: async () => { throw Object.assign(new Error('Sensitive provider error for customer@example.test'), { code: 'ETIMEDOUT', command: 'DATA', response: 'Sensitive recipient response' }); }, close() {} }) });
  } catch (error) { caught = error; }
  assert.equal(caught.message, 'PAYMENT_CONFIRMATION_EMAIL_FAILED');
  assert.equal(caught.deliveryUncertain, true);
  assert.equal(caught.response, undefined);
  assert.equal(caught.cause, undefined);
  assert.ok(!caught.stack.includes('customer@example.test'));
});

test('a purchase confirmation with an unknown SMTP result keeps its claim for manual review', async () => {
  const { state, dependencies } = outbox(paidOrder());
  dependencies.send = async () => { throw Object.assign(new Error('Synthetic unknown transport result'), { deliveryUncertain: true }); };
  await assert.rejects(() => dispatchConfirmation(state.row, {}, dependencies), /PAYMENT_CONFIRMATION_EMAIL_FAILED/);
  assert.equal(state.row.payment_status, 'PAID');
  assert.ok(state.row.confirmation_email_claim_token);
  assert.equal(state.row.confirmation_email_next_attempt_at, undefined);
  assert.equal(state.alerts[0].confirmation_email_last_error_code, 'CONFIRMATION_SMTP_RESULT_UNKNOWN');
  assert.equal(await dispatchConfirmation(state.row, {}, dependencies), false);
  assert.equal(state.claims, 1);
});

test('a withdrawal acknowledgment with an unknown SMTP result is not automatically resent', async () => {
  const row = { id: '00000000-0000-4000-8000-000000000001', acknowledgment_attempts: 0,
    email: 'customer@example.test', submitted_order_number: 'PGN-2026-0000000000000011',
    received_at: NOW, refund_due_on: '2027-01-13', language: 'sr' };
  const alerts = [];
  let sends = 0;
  const deps = {
    now: NOW,
    request: async (_path, init) => { Object.assign(row, JSON.parse(init.body)); return [{ ...row }]; },
    send: async () => { sends++; throw Object.assign(new Error('Synthetic unknown transport result'), { deliveryUncertain: true }); },
    createTask: async (task) => { alerts.push(task); },
  };
  assert.equal(await sendWithdrawalAcknowledgment({ ...row }, {}, deps), false);
  assert.ok(row.acknowledgment_claim_token);
  assert.equal(row.acknowledgment_next_attempt_at, undefined);
  assert.equal(alerts[0].details.errorCode, 'ACKNOWLEDGMENT_SMTP_RESULT_UNKNOWN');
  assert.equal(await sendWithdrawalAcknowledgment({ ...row }, {}, deps), false);
  assert.equal(sends, 1);
});
