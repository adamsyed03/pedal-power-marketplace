import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { calculatePreorderTotal, PRODUCTS } from '../api/_lib/catalog.mjs';
import { getPreorderOffer } from '../src/lib/preorder.mjs';
import { belgradeCalendarDate, getPreorderPolicy, PREORDER_POLICY } from '../src/lib/preorder-policy.mjs';
import { getPreorderLegal } from '../src/lib/preorder-legal.mjs';
import { getPreorderContract } from '../api/_lib/preorder-contract.mjs';
import { assertPreorderPaymentOpen, orderPaymentSummary } from '../api/_lib/order.mjs';
import { callbackAmountMatchesOrder } from '../api/_lib/payment-flow.mjs';
import { validateCheckout } from '../api/_lib/validation.mjs';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';

const NOW = '2026-12-30T15:00:00.000Z';
const input = (overrides = {}) => validateCheckout({
  purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }], installmentCount: 1,
  captchaToken: 'synthetic-captcha-token', termsAccepted: true, withdrawalNoticeRead: true,
  termsVersion: getPreorderLegal('sr').termsVersion, withdrawalVersion: getPreorderLegal('sr').withdrawalVersion,
  deliveryMethod: 'courier', language: 'sr',
  customer: { firstName: 'Test', lastName: 'Customer', email: 'customer@example.test', phone: '0631234567', street: 'Ulica 1', city: 'Beograd', postalCode: '11000' },
  ...overrides,
});
const order = (overrides = {}, policyConfig = confirmedPreorderPolicy(), now = NOW) => {
  const cart = calculatePreorderTotal([{ product: 'core', quantity: 1 }], now, { input: input(overrides), policyConfig });
  return { order_id: 'PGN-2026-1234567890ABCDEF', product: 'core', quantity: 1,
    unit_price_rsd: cart.items[0].unitPriceRsd, subtotal_rsd: cart.subtotalRsd, total_rsd: cart.subtotalRsd + cart.deliveryFeeRsd,
    delivery_fee_rsd: cart.deliveryFeeRsd, order_items: cart.items, payment_status: 'PENDING', installment_count: 1 };
};

test('planned dates and unresolved business/legal facts fail closed in the shared browser/server policy', () => {
  for (const key of ['cargo', 'core', 'glide']) {
    const policy = getPreorderPolicy(key, NOW);
    assert.equal(policy.allowed, false);
    assert.equal(policy.latestDeliveryDate, null);
    assert.equal(policy.deliveryConfirmed, false);
    for (const blocker of ['DELIVERY_DATE_MISSING', 'LEGAL_REVIEW_REQUIRED', 'WITHDRAWAL_FORM_UNVERIFIED', 'SHIPPING_UNCONFIRMED', 'BALANCE_PAYMENT_UNCONFIRMED', 'RETURN_COST_UNCONFIRMED']) assert.ok(policy.blockers.includes(blocker), blocker);
    assert.equal(policy.fulfillment.pickupReadyDate, '2027-02-01');
    assert.equal(policy.fulfillment.pickupReadyConfirmed, true);
    assert.equal(policy.fulfillment.dispatchDate, '2027-02-01');
    assert.equal(policy.fulfillment.dispatchConfirmed, true);
    assert.equal(getPreorderOffer(key, PRODUCTS[key].unitPriceRsd, NOW).isOpen, false);
    assert.throws(() => calculatePreorderTotal([{ product: key, quantity: 1 }], NOW, { input: input() }), key === 'glide' ? /INVALID_PREORDER_PRODUCT/ : /PREORDER_POLICY_BLOCKED/);
  }
  assert.equal(PREORDER_POLICY.seller.pib, '115472260');
  assert.equal(PREORDER_POLICY.seller.registrationNumber, '22162721');
});

test('missing, impossible, unconfirmed and past fixed calendar dates block without timezone ambiguity', () => {
  for (const [change, expected] of [
    [{ latestDeliveryDate: null }, 'DELIVERY_DATE_MISSING'],
    [{ latestDeliveryDate: '2027-02-30' }, 'DELIVERY_DATE_MISSING'],
    [{ deliveryConfirmed: false }, 'DELIVERY_DATE_UNCONFIRMED'],
    [{ latestDeliveryDate: '2026-12-29' }, 'DELIVERY_DATE_PAST'],
  ]) {
    const policy = confirmedPreorderPolicy();
    Object.assign(policy.models.core, change);
    assert.ok(getPreorderPolicy('core', NOW, policy).blockers.includes(expected));
  }
  const policy = confirmedPreorderPolicy();
  assert.equal(belgradeCalendarDate('2027-01-31T23:00:00Z'), '2027-02-01');
  assert.equal(getPreorderPolicy('core', '2027-02-01T22:59:59.999Z', policy).allowed, true);
  assert.ok(getPreorderPolicy('core', '2027-02-01T23:00:00Z', policy).blockers.includes('DELIVERY_DATE_PAST'));
});

test('required acceptances are enforced while fiscal email and marketing remain optional and separate', () => {
  assert.throws(() => input({ termsAccepted: false }), /INVALID_CHECKOUT/);
  assert.throws(() => input({ withdrawalNoticeRead: false }), /INVALID_PREORDER_ACCEPTANCE/);
  assert.throws(() => input({ fiscalEmailConsent: 'true' }), /INVALID_PREORDER_ACCEPTANCE/);
  const printed = getPreorderContract(order());
  assert.equal(printed.consents.fiscalEmailConsent, false);
  assert.equal(printed.fiscalReceiptDelivery, 'printed');
  assert.equal(printed.consents.fiscalEmailConsentAt, null);
  assert.equal(printed.consents.marketingConsent, false);
  const emailed = getPreorderContract(order({ fiscalEmailConsent: true }));
  assert.equal(emailed.fiscalReceiptDelivery, 'email');
  assert.equal(emailed.consents.fiscalEmailConsentAt, NOW);
  assert.equal(emailed.consents.marketingConsent, false);
  assert.throws(() => order({ termsVersion: 'old-version' }), /INVALID_PREORDER_TERMS_VERSION/);
  assert.throws(() => order({ withdrawalVersion: 'old-version' }), /INVALID_PREORDER_TERMS_VERSION/);
});

test('server rejects tampered amount claims and builds all accepted contract fields itself', () => {
  for (const claim of [{ totalRsd: 1 }, { depositRsd: 1 }, { fullPriceRsd: 1 }, { depositPercent: 25 }, { discountPercent: 99 }, { unitPriceRsd: '13050' }, { items: [{ product: 'core', quantity: 1, unitPriceRsd: 1 }] }]) {
    assert.throws(() => order(claim), /INVALID_PREORDER_AMOUNT/);
  }
  const contract = getPreorderContract(order({ contract: { promisedDeliveryDate: '2099-01-01' }, language: 'en', fiscalEmailConsent: true }));
  assert.equal(contract.promisedDeliveryDate, '2027-02-01');
  assert.equal(contract.language, 'en');
  assert.equal(contract.depositPercent, 10);
  assert.equal(contract.terms.text, getPreorderLegal('en').termsText);
  assert.equal(contract.withdrawalNotice.text, getPreorderLegal('en').withdrawalNoticeText);
  assert.equal(contract.acceptedAt, NOW);
});

test('new contracts remain unchanged after config edits and survive JSONB object key ordering', () => {
  const policy = confirmedPreorderPolicy();
  const saved = order({}, policy);
  const before = JSON.stringify(saved);
  policy.models.core.latestDeliveryDate = '2027-06-01';
  policy.seller.address = 'Changed later';
  policy.shipping.feeRsd = 0;
  policy.returnCostRule.payer = 'customer';
  assert.equal(JSON.stringify(saved), before);
  assert.equal(getPreorderContract(saved).seller.address, 'Temišvarska 25B, 11102 Beograd, Srbija');
  const reorder = (value) => Array.isArray(value) ? value.map(reorder) : value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, reorder(item)])) : value;
  assert.equal(getPreorderContract(reorder(saved)).integrityHash, getPreorderContract(saved).integrityHash);
  const corrupted = structuredClone(saved);
  corrupted.order_items[0].preorder.contract.terms.text += '\nChanged later';
  assert.throws(() => getPreorderContract(corrupted), /INVALID_PREORDER_CONTRACT/);
});

test('current launch gates and the saved promised date block bank initiation but never rewrite callback evidence', () => {
  const policy = confirmedPreorderPolicy();
  const saved = order({}, policy);
  assert.throws(() => assertPreorderPaymentOpen(saved, NOW), /PREORDER_POLICY_BLOCKED/);
  assert.doesNotThrow(() => assertPreorderPaymentOpen(saved, NOW, policy));
  policy.models.core.latestDeliveryDate = '2026-12-31';
  policy.models.core.fulfillment.dispatchDate = '2026-12-30'; // Synthetic chronology for the expired-promise case.
  const earlierPromise = order({}, policy);
  policy.models.core.latestDeliveryDate = '2027-02-01';
  policy.models.core.fulfillment.dispatchDate = '2027-02-01';
  assert.throws(() => assertPreorderPaymentOpen(earlierPromise, '2027-01-01T00:00:00Z', policy), /PREORDER_DELIVERY_DATE_PAST/);
  assert.equal(callbackAmountMatchesOrder({ amount: String(saved.total_rsd) }, saved), true);
});

test('confirmed shipping is separate from the 10% bike advance and previous-price claims require evidence', () => {
  const policy = confirmedPreorderPolicy();
  policy.shipping.chargeWhen = 'advance';
  const saved = order({}, policy);
  const summary = orderPaymentSummary(saved);
  assert.equal(saved.total_rsd, summary.depositRsd + 3900);
  assert.equal(summary.shippingFeeRsd, 3900);
  assert.equal(summary.shippingChargeWhen, 'advance');
  assert.equal(summary.canAdvertiseDiscount, false);
  policy.models.core.verifiedPreviousPrice = { verified: true, amountRsd: 145_000, evidenceRef: 'test-only-price-history' };
  assert.equal(getPreorderPolicy('core', NOW, policy).canAdvertiseDiscount, true);
});

test('pickup never charges the confirmed courier fee when courier shipping is payable with the advance', () => {
  const policy = confirmedPreorderPolicy();
  policy.shipping.chargeWhen = 'advance';
  const advance = getPreorderOffer('core', PRODUCTS.core.unitPriceRsd, NOW, policy).depositRsd;
  const pickup = order({ deliveryMethod: 'pickup', deliveryFeeRsd: 0, totalRsd: advance }, policy);
  const contract = getPreorderContract(pickup);
  assert.equal(pickup.delivery_fee_rsd, 0);
  assert.equal(pickup.total_rsd, advance);
  assert.equal(contract.shipping.feeRsd, 0);
  assert.equal(orderPaymentSummary(pickup).shippingFeeRsd, 0);
  assert.match(contract.shipping.termsText, /Lično preuzimanje bez naknade.*Save Maskovica 3.*termin po dogovoru/);
  assert.equal(contract.deliveryAddress, 'Save Maskovica 3, Beograd');
  assert.throws(() => order({ deliveryMethod: 'pickup', deliveryFeeRsd: 3900 }, policy), /INVALID_PREORDER_AMOUNT/);
  const courier = order({ deliveryMethod: 'courier', deliveryFeeRsd: 3900, totalRsd: advance + 3900 }, policy);
  assert.equal(courier.total_rsd, advance + 3900);
  assert.equal(getPreorderContract(courier).shipping.feeRsd, 3900);
});

test('pickup has no deferred courier charge and still requires confirmed shipping policy', () => {
  const policy = confirmedPreorderPolicy();
  const pickup = order({ deliveryMethod: 'pickup' }, policy);
  const courier = order({ deliveryMethod: 'courier' }, policy);
  assert.equal(pickup.total_rsd, courier.total_rsd);
  assert.equal(pickup.delivery_fee_rsd, 0);
  assert.equal(getPreorderContract(pickup).shipping.feeRsd, 0);
  assert.equal(getPreorderContract(courier).shipping.feeRsd, 3900);
  assert.equal(orderPaymentSummary(pickup).shippingFeeRsd, 0);
  assert.equal(orderPaymentSummary(courier).shippingFeeRsd, 3900);
  policy.shipping.confirmed = false;
  assert.throws(() => order({ deliveryMethod: 'pickup' }, policy), /PREORDER_POLICY_BLOCKED/);
});

test('a previous-price claim is suppressed unless its verified reference equals the displayed regular price', () => {
  const policy = confirmedPreorderPolicy();
  policy.models.core.verifiedPreviousPrice = { verified: true, amountRsd: 200_000, evidenceRef: 'test-only-different-previous-price' };
  assert.equal(getPreorderOffer('core', PRODUCTS.core.unitPriceRsd, NOW, policy).canAdvertiseDiscount, false);
  assert.equal(getPreorderContract(order({}, policy)).canAdvertiseDiscount, false);
  policy.models.core.verifiedPreviousPrice.amountRsd = PRODUCTS.core.unitPriceRsd;
  assert.equal(getPreorderOffer('core', PRODUCTS.core.unitPriceRsd, NOW, policy).canAdvertiseDiscount, true);
  assert.equal(getPreorderContract(order({}, policy)).canAdvertiseDiscount, true);
});

test('optional displayed quote echoes must match the server delivery promise, policy and calculated amounts', () => {
  const policy = confirmedPreorderPolicy();
  const offer = getPreorderOffer('core', PRODUCTS.core.unitPriceRsd, NOW, policy);
  const displayed = { promisedDeliveryDate: policy.models.core.latestDeliveryDate, policyVersion: policy.version,
    fullPriceRsd: offer.fullPriceRsd, depositRsd: offer.depositRsd, balanceRsd: offer.balanceRsd,
    depositPercent: offer.depositPercent, deliveryFeeRsd: 0, totalRsd: offer.depositRsd };
  const saved = order(displayed, policy);
  assert.equal(getPreorderContract(saved).fullPriceRsd, offer.fullPriceRsd);
  assert.equal(getPreorderContract(saved).promisedDeliveryDate, displayed.promisedDeliveryDate);
  for (const changed of [{ promisedDeliveryDate: '2027-02-02' }, { policyVersion: 'stale-policy-version' }]) {
    assert.throws(() => order({ ...displayed, ...changed }, policy), /INVALID_PREORDER_QUOTE/);
  }
  for (const changed of [{ fullPriceRsd: offer.fullPriceRsd + 1 }, { depositRsd: offer.depositRsd + 1 },
    { balanceRsd: offer.balanceRsd - 1 }, { depositPercent: 25 }, { deliveryFeeRsd: 3900 }, { totalRsd: offer.depositRsd + 1 }]) {
    assert.throws(() => order({ ...displayed, ...changed }, policy), /INVALID_PREORDER_AMOUNT/);
  }
  for (const malformed of [{ promisedDeliveryDate: '2027-02-30' }, { promisedDeliveryDate: null },
    { promisedDeliveryDate: '2027-2-1' }, { policyVersion: '' }, { policyVersion: true }]) {
    assert.throws(() => input(malformed), /INVALID_PREORDER_QUOTE/);
  }
  assert.doesNotThrow(() => order({}, policy), 'Older clients may omit the new echoes.');
});

test('confirmed pickup readiness and dispatch never become an unconfirmed courier receipt promise', () => {
  const actualCourier = getPreorderPolicy('core', NOW);
  const actualPickup = getPreorderPolicy('core', NOW, PREORDER_POLICY, 'pickup');
  assert.equal(actualCourier.promisedDate, null);
  assert.ok(actualCourier.blockers.includes('DELIVERY_DATE_MISSING'));
  assert.equal(actualPickup.promisedDate, '2027-02-01');
  assert.equal(actualPickup.promisedDateConfirmed, true);
  assert.equal(actualPickup.promisedDateKind, 'pickup_ready');
  assert.equal(actualPickup.latestDeliveryDate, null);
  assert.ok(!actualPickup.blockers.some((code) => /^(DELIVERY|PICKUP)_DATE/.test(code)));
  assert.equal(actualPickup.allowed, false, 'Unanswered payment timing and legal gates remain closed.');
  const policy = confirmedPreorderPolicy();
  policy.models.core.latestDeliveryDate = null;
  policy.models.core.deliveryConfirmed = false;
  assert.equal(getPreorderOffer('core', PRODUCTS.core.unitPriceRsd, NOW, policy, 'pickup').isOpen, true);
  assert.equal(getPreorderOffer('core', PRODUCTS.core.unitPriceRsd, NOW, policy, 'courier').isOpen, false);
  const pickup = order({ deliveryMethod: 'pickup', promisedDeliveryDate: '2027-02-01' }, policy);
  const summary = orderPaymentSummary(pickup);
  assert.equal(summary.promisedDateKind, 'pickup_ready');
  assert.equal(summary.promisedDeliveryDate, '2027-02-01');
  assert.equal(summary.latestDeliveryDate, null);
  assert.equal(summary.contract.fulfillment.dispatchDate, '2027-02-01');
  assert.equal(summary.shippingFeeRsd, 0);
  assert.throws(() => order({ deliveryMethod: 'courier', promisedDeliveryDate: '2027-02-01' }, policy), /PREORDER_POLICY_BLOCKED/);
});

test('a courier receipt promise cannot precede its confirmed dispatch date', () => {
  const policy = confirmedPreorderPolicy();
  policy.models.core.latestDeliveryDate = '2027-01-31';
  assert.ok(getPreorderPolicy('core', NOW, policy).blockers.includes('INVALID_POLICY'));
  assert.throws(() => order({}, policy), /PREORDER_POLICY_BLOCKED/);
  policy.models.core.latestDeliveryDate = '2027-02-01';
  assert.doesNotThrow(() => order({}, policy));
});

test('confirmed seller and bank details do not invent a balance deadline or delivery-fee collection time', () => {
  assert.equal(PREORDER_POLICY.seller.legalName, 'POGON MOBILITY DOO BEOGRAD');
  assert.equal(PREORDER_POLICY.seller.address, 'Temišvarska 25B, 11102 Beograd, Srbija');
  assert.equal(PREORDER_POLICY.seller.confirmed, true);
  assert.equal(PREORDER_POLICY.shipping.feeRsd, 3900);
  assert.equal(PREORDER_POLICY.shipping.feeConfirmed, true);
  assert.equal(PREORDER_POLICY.shipping.coverage, 'Serbia');
  assert.equal(PREORDER_POLICY.shipping.chargeWhen, null);
  assert.equal(PREORDER_POLICY.shipping.chargeTimingConfirmed, false);
  assert.equal(PREORDER_POLICY.balancePayment.how, 'bank_transfer');
  assert.equal(PREORDER_POLICY.balancePayment.methodConfirmed, true);
  assert.equal(PREORDER_POLICY.balancePayment.when, null);
  assert.equal(PREORDER_POLICY.balancePayment.timingConfirmed, false);
  assert.equal(PREORDER_POLICY.balancePayment.bankAccount.accountNumber, '160-6000002510266-40');
  assert.equal(PREORDER_POLICY.balancePayment.bankAccount.confirmed, true);
  const saved = getPreorderContract(order());
  assert.equal(saved.balancePayment.bankAccount.accountNumber, '160-6000002510266-40');
  assert.equal(saved.balancePayment.bankAccount.currency, 'RSD');
  assert.equal(saved.balancePayment.bankAccount.bankName, 'Banca Intesa');
});

test('bank transfer cannot open without a confirmed complete RSD beneficiary account', () => {
  for (const change of [null, { confirmed: false }, { currency: 'EUR' }, { accountNumber: 'invalid' },
    { bankName: ' ' }, { beneficiary: '' }]) {
    const policy = confirmedPreorderPolicy();
    policy.balancePayment.bankAccount = change === null ? null : { ...policy.balancePayment.bankAccount, ...change };
    assert.ok(getPreorderPolicy('core', NOW, policy).blockers.includes('BALANCE_PAYMENT_UNCONFIRMED'));
    assert.throws(() => order({}, policy), /PREORDER_POLICY_BLOCKED/);
  }
});

test('unknown fee timing blocks creation instead of silently charging or deferring the confirmed 3900 RSD fee', () => {
  for (const method of ['courier', 'pickup']) {
    const policy = confirmedPreorderPolicy();
    policy.shipping.chargeWhen = null;
    policy.shipping.chargeTimingConfirmed = false;
    assert.ok(getPreorderPolicy('core', NOW, policy, method).blockers.includes('SHIPPING_UNCONFIRMED'));
    assert.throws(() => order({ deliveryMethod: method }, policy), /PREORDER_POLICY_BLOCKED/);
  }
});

test('pickup and both courier fee timings preserve full price and allocate shipping exactly once', () => {
  for (const chargeWhen of ['advance', 'balance']) {
    for (const deliveryMethod of ['pickup', 'courier']) {
      const policy = confirmedPreorderPolicy();
      policy.shipping.chargeWhen = chargeWhen;
      const saved = order({ deliveryMethod }, policy);
      const summary = orderPaymentSummary(saved);
      const shipping = deliveryMethod === 'courier' ? 3900 : 0;
      const shippingNow = chargeWhen === 'advance' ? shipping : 0;
      const shippingLater = chargeWhen === 'balance' ? shipping : 0;
      assert.equal(summary.depositRsd + summary.balanceRsd, summary.fullPriceRsd);
      assert.equal(summary.depositRsd, Math.round(summary.fullPriceRsd * 0.1));
      assert.equal(saved.delivery_fee_rsd, shippingNow);
      assert.equal(saved.total_rsd, summary.depositRsd + shippingNow);
      assert.equal(summary.shippingFeeRsd, shipping);
      assert.equal(saved.total_rsd + summary.balanceRsd + shippingLater, summary.fullPriceRsd + shipping);
    }
  }
});

test('historical v3 snapshots without fulfillment and bank additions retain their original promise and hash', () => {
  const saved = order();
  const contract = saved.order_items[0].preorder.contract;
  delete contract.fulfillment;
  delete contract.balancePayment.bankAccount;
  delete contract.balancePayment.methodConfirmed;
  delete contract.balancePayment.timingConfirmed;
  contract.seller.legalName = 'POGON MOBILITY DOO';
  contract.seller.address = 'Temišvarska 25B, Beograd';
  const canonical = (value) => Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
    : value && typeof value === 'object' ? `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`
      : JSON.stringify(value);
  const { integrityHash, ...content } = contract;
  contract.integrityHash = createHash('sha256').update(canonical(content)).digest('hex');
  const before = JSON.stringify(saved);
  assert.equal(getPreorderContract(saved).promisedDeliveryDate, '2027-02-01');
  assert.equal(orderPaymentSummary(saved).promisedDateKind, 'delivery');
  assert.equal(orderPaymentSummary(saved).latestDeliveryDate, '2027-02-01');
  assert.equal(getPreorderContract(saved).seller.address, 'Temišvarska 25B, Beograd');
  assert.equal(JSON.stringify(saved), before);
});
