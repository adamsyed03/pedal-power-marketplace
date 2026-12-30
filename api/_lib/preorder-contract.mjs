import { createHash } from 'node:crypto';
import { getPreorderPolicy, isCalendarDate, PREORDER_POLICY } from '../../src/lib/preorder-policy.mjs';
import { getPreorderLegal } from '../../src/lib/preorder-legal.mjs';

const sha256 = (value) => createHash('sha256').update(String(value), 'utf8').digest('hex');
const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
};
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const localize = (value, language) => value?.[language] ?? value?.sr;
const clone = (value) => JSON.parse(JSON.stringify(value));
const pickupTerms = {
  sr: 'Lično preuzimanje bez naknade: Save Maskovica 3, Beograd; termin po dogovoru.',
  en: 'Free collection: Save Maskovica 3, Belgrade; appointment by agreement.',
  ru: 'Бесплатный самовывоз: Save Maskovica 3, Белград; время по договорённости.',
};

function shippingForOrder(input, policy, language = 'sr') {
  return input.deliveryMethod === 'pickup'
    ? { feeRsd: 0, chargeWhen: policy.shipping.chargeWhen, termsText: pickupTerms[language] || pickupTerms.sr }
    : { feeRsd: policy.shipping.feeRsd, chargeWhen: policy.shipping.chargeWhen, termsText: localize(policy.shipping.termsText, language) };
}

export function assertPreorderPolicy(productKey, now = Date.now(), policyConfig = PREORDER_POLICY, deliveryMethod = 'courier') {
  const policy = getPreorderPolicy(productKey, now, policyConfig, deliveryMethod);
  if (!policy.allowed) {
    const error = new Error('PREORDER_POLICY_BLOCKED');
    error.blockers = policy.blockers;
    throw error;
  }
  return policy;
}

export function assertClientPreorderAmounts(input, offer) {
  const shipping = shippingForOrder(input, offer.policy, input.language);
  const expected = {
    regularPriceRsd: offer.regularPriceRsd, discountPercent: offer.discountPercent, discountRsd: offer.discountRsd,
    fullPriceRsd: offer.fullPriceRsd, priceRsd: offer.fullPriceRsd, price: offer.fullPriceRsd,
    depositPercent: offer.depositPercent, advanceRsd: offer.depositRsd, depositRsd: offer.depositRsd,
    balanceRsd: offer.balanceRsd, unitPriceRsd: offer.depositRsd, subtotalRsd: offer.depositRsd,
    deliveryFeeRsd: shipping.chargeWhen === 'advance' ? shipping.feeRsd : 0,
  };
  expected.totalRsd = expected.subtotalRsd + expected.deliveryFeeRsd;
  for (const claim of input.clientAmounts ?? []) {
    if (typeof claim.value !== 'number' || !Number.isSafeInteger(claim.value) || claim.value !== expected[claim.field]) throw new Error('INVALID_PREORDER_AMOUNT');
  }
}

export function createPreorderContract({ product, offer, input, now = Date.now(), policyConfig = PREORDER_POLICY }) {
  const policy = assertPreorderPolicy(product.key, now, policyConfig, input.deliveryMethod);
  if (!input.termsAccepted || !input.withdrawalNoticeRead) throw new Error('INVALID_PREORDER_ACCEPTANCE');
  const language = ['sr', 'en', 'ru'].includes(input.language) ? input.language : 'sr';
  const legal = getPreorderLegal(language);
  if (legal.termsVersion !== policy.termsVersion || legal.withdrawalVersion !== policy.withdrawalVersion
    || input.termsVersion !== legal.termsVersion
    || input.withdrawalVersion !== legal.withdrawalVersion) throw new Error('INVALID_PREORDER_TERMS_VERSION');
  if ((input.promisedDeliveryDate != null && input.promisedDeliveryDate !== policy.promisedDate)
    || (input.policyVersion != null && input.policyVersion !== policy.policyVersion)) throw new Error('INVALID_PREORDER_QUOTE');
  assertClientPreorderAmounts(input, { ...offer, policy });
  const acceptedAt = new Date(now).toISOString();
  const customerAddress = `${input.street}, ${input.postalCode} ${input.city}`;
  const contract = {
    version: 1, policyVersion: policy.policyVersion, language, acceptedAt,
    seller: clone(policy.seller), product: { key: product.key, name: product.name, mainFeatures: policy.mainFeatures.map((feature) => localize(feature, language)) },
    regularPriceRsd: offer.regularPriceRsd, discountPercent: offer.discountPercent, discountRsd: offer.discountRsd,
    canAdvertiseDiscount: offer.canAdvertiseDiscount === true, verifiedPreviousPrice: clone(policy.verifiedPreviousPrice),
    fullPriceRsd: offer.fullPriceRsd, advanceRsd: offer.depositRsd, depositRsd: offer.depositRsd,
    balanceRsd: offer.balanceRsd, depositPercent: offer.depositPercent, currency: 'RSD', vatIncluded: true,
    promisedDeliveryDate: policy.promisedDate, deliveryDateConfirmed: true, timeZone: policy.timeZone,
    ...(policy.fulfillment ? { fulfillment: { ...clone(policy.fulfillment), deliveryMethod: input.deliveryMethod,
      promisedDateKind: policy.promisedDateKind, latestDeliveryDate: policy.latestDeliveryDate } } : {}),
    shipping: shippingForOrder(input, policy, language),
    balancePayment: { when: policy.balancePayment.when, how: policy.balancePayment.how, termsText: localize(policy.balancePayment.termsText, language),
      ...(policy.balancePayment.methodConfirmed !== undefined ? { methodConfirmed: policy.balancePayment.methodConfirmed } : {}),
      ...(policy.balancePayment.timingConfirmed !== undefined ? { timingConfirmed: policy.balancePayment.timingConfirmed } : {}),
      ...(policy.balancePayment.bankAccount ? { bankAccount: clone(policy.balancePayment.bankAccount) } : {}) },
    returnCostRule: { payer: policy.returnCostRule.payer, text: localize(policy.returnCostRule.text, language) },
    refundTerms: legal.refundText, complaintsContact: { email: policy.seller.email, phone: policy.seller.phone, address: policy.seller.address },
    customer: { name: `${input.firstName} ${input.lastName}`, email: input.email, phone: input.phone, address: customerAddress },
    deliveryAddress: input.deliveryMethod === 'pickup' ? 'Save Maskovica 3, Beograd' : customerAddress,
    terms: { version: legal.termsVersion, text: legal.termsText, sha256: sha256(legal.termsText) },
    withdrawalNotice: { version: legal.withdrawalVersion, text: legal.withdrawalNoticeText, sha256: sha256(legal.withdrawalNoticeText) },
    withdrawalForm: clone(policy.withdrawalForm), legalApprovedAtAcceptance: true,
    consents: { termsAccepted: true, withdrawalNoticeRead: true,
      fiscalEmailConsent: input.fiscalEmailConsent === true, marketingConsent: input.marketingConsent === true,
      acceptedAt, fiscalEmailConsentAt: input.fiscalEmailConsent === true ? acceptedAt : null,
      marketingConsentAt: input.marketingConsent === true ? acceptedAt : null },
    fiscalReceiptDelivery: input.fiscalEmailConsent === true ? 'email' : 'printed',
  };
  contract.integrityHash = sha256(canonical(contract));
  validatePreorderContract(contract, offer);
  return clone(contract);
}

export function validatePreorderContract(contract, preorder) {
  if (!contract || contract.version !== 1 || !text(contract.policyVersion) || !['sr', 'en', 'ru'].includes(contract.language)
    || !Number.isFinite(Date.parse(contract.acceptedAt)) || contract.legalApprovedAtAcceptance !== true
    || !isCalendarDate(contract.promisedDeliveryDate) || contract.deliveryDateConfirmed !== true || contract.timeZone !== 'Europe/Belgrade'
    || contract.currency !== 'RSD' || contract.vatIncluded !== true
    || !text(contract.product?.key) || !text(contract.product.name) || !Array.isArray(contract.product.mainFeatures) || !contract.product.mainFeatures.length || !contract.product.mainFeatures.every(text)
    || !['legalName', 'address', 'email', 'phone', 'pib', 'registrationNumber'].every((key) => text(contract.seller?.[key]))
    || !text(contract.deliveryAddress) || !text(contract.customer?.email)
    || !Number.isSafeInteger(contract.shipping?.feeRsd) || contract.shipping.feeRsd < 0 || !['advance', 'balance'].includes(contract.shipping.chargeWhen) || !text(contract.shipping.termsText)
    || !text(contract.balancePayment?.when) || !text(contract.balancePayment.how) || !text(contract.balancePayment.termsText)
    || !text(contract.returnCostRule?.payer) || !text(contract.returnCostRule.text) || !text(contract.refundTerms)
    || !text(contract.terms?.version) || !text(contract.terms.text) || contract.terms.sha256 !== sha256(contract.terms.text)
    || !text(contract.withdrawalNotice?.version) || !text(contract.withdrawalNotice.text) || contract.withdrawalNotice.sha256 !== sha256(contract.withdrawalNotice.text)
    || contract.withdrawalForm?.verified !== true || !text(contract.withdrawalForm.version) || !text(contract.withdrawalForm.url) || !/^[a-f0-9]{64}$/.test(contract.withdrawalForm.sha256 ?? '')
    || contract.consents?.termsAccepted !== true || contract.consents.withdrawalNoticeRead !== true
    || contract.consents.acceptedAt !== contract.acceptedAt || typeof contract.consents.fiscalEmailConsent !== 'boolean' || typeof contract.consents.marketingConsent !== 'boolean'
    || contract.consents.fiscalEmailConsentAt !== (contract.consents.fiscalEmailConsent ? contract.acceptedAt : null)
    || contract.consents.marketingConsentAt !== (contract.consents.marketingConsent ? contract.acceptedAt : null)
    || contract.fiscalReceiptDelivery !== (contract.consents.fiscalEmailConsent ? 'email' : 'printed')) throw new Error('INVALID_PREORDER_CONTRACT');
  // These fields were introduced after v3 contracts first existed. Validate
  // them when present without changing the meaning or hash of older snapshots.
  if (contract.fulfillment) {
    const fulfillment = contract.fulfillment;
    if (!['courier', 'pickup'].includes(fulfillment.deliveryMethod)
      || !isCalendarDate(fulfillment.pickupReadyDate) || typeof fulfillment.pickupReadyConfirmed !== 'boolean'
      || !isCalendarDate(fulfillment.dispatchDate) || typeof fulfillment.dispatchConfirmed !== 'boolean'
      || (fulfillment.latestDeliveryDate !== null && !isCalendarDate(fulfillment.latestDeliveryDate))
      || fulfillment.promisedDateKind !== (fulfillment.deliveryMethod === 'pickup' ? 'pickup_ready' : 'delivery')
      || (fulfillment.deliveryMethod === 'courier' && fulfillment.dispatchConfirmed
        && fulfillment.latestDeliveryDate < fulfillment.dispatchDate)
      || (fulfillment.deliveryMethod === 'pickup'
        ? fulfillment.pickupReadyConfirmed !== true || contract.promisedDeliveryDate !== fulfillment.pickupReadyDate
        : contract.promisedDeliveryDate !== fulfillment.latestDeliveryDate)) throw new Error('INVALID_PREORDER_CONTRACT');
  }
  const account = contract.balancePayment.bankAccount;
  if ((contract.balancePayment.methodConfirmed !== undefined && contract.balancePayment.methodConfirmed !== true)
    || (contract.balancePayment.timingConfirmed !== undefined && contract.balancePayment.timingConfirmed !== true)
    || (account && (account.confirmed !== true || account.currency !== 'RSD' || !text(account.bankName)
      || !text(account.beneficiary) || !/^\d{3}-\d{13}-\d{2}$/.test(account.accountNumber ?? '')))) throw new Error('INVALID_PREORDER_CONTRACT');
  if (!Number.isSafeInteger(contract.regularPriceRsd) || contract.regularPriceRsd <= 0
    || !Number.isSafeInteger(contract.discountPercent) || contract.discountPercent < 0 || contract.discountPercent >= 100
    || contract.fullPriceRsd !== Math.round(contract.regularPriceRsd * (100 - contract.discountPercent) / 100)
    || contract.discountRsd !== contract.regularPriceRsd - contract.fullPriceRsd
    || contract.depositPercent !== 10 || contract.depositRsd !== Math.round(contract.fullPriceRsd * 0.1)
    || typeof contract.canAdvertiseDiscount !== 'boolean'
    || (contract.canAdvertiseDiscount && (contract.verifiedPreviousPrice?.verified !== true
      || contract.verifiedPreviousPrice.amountRsd !== contract.regularPriceRsd || !contract.verifiedPreviousPrice.evidenceRef))) throw new Error('INVALID_PREORDER_CONTRACT');
  const { integrityHash, ...content } = contract;
  if (integrityHash !== sha256(canonical(content))) throw new Error('INVALID_PREORDER_CONTRACT');
  if (preorder && ['regularPriceRsd', 'discountPercent', 'discountRsd', 'fullPriceRsd', 'depositPercent', 'depositRsd', 'balanceRsd'].some((field) => contract[field] !== preorder[field])) throw new Error('INVALID_PREORDER_CONTRACT');
  if (contract.advanceRsd !== contract.depositRsd || contract.fullPriceRsd !== contract.depositRsd + contract.balanceRsd) throw new Error('INVALID_PREORDER_CONTRACT');
  return contract;
}

export function getPreorderContract(order) {
  const item = order?.order_items?.find((entry) => entry?.preorder?.contract);
  return item ? validatePreorderContract(item.preorder.contract, item.preorder) : null;
}

// A retry reuses the accepted order, rather than applying edits to it. Compare
// normalized customer input with saved facts before returning any payment URL.
// Older orders may lack some fields; never invent historical legal versions.
export function preorderRetryMatches(order, input) {
  const fields = {
    customer_name: `${input.firstName} ${input.lastName}`, email: input.email,
    phone: input.phone, street: input.street, city: input.city,
    postal_code: input.postalCode, delivery_method: input.deliveryMethod,
  };
  for (const [field, expected] of Object.entries(fields)) {
    if (order[field] !== undefined && order[field] !== null && order[field] !== ''
      && order[field] !== expected) return false;
  }
  const contract = getPreorderContract(order);
  if (!contract) return true;
  if (contract.customer.name !== fields.customer_name || contract.customer.email !== input.email
    || contract.customer.phone !== input.phone
    || contract.customer.address !== `${input.street}, ${input.postalCode} ${input.city}`
    || contract.language !== input.language
    || (input.promisedDeliveryDate != null && input.promisedDeliveryDate !== contract.promisedDeliveryDate)
    || (input.policyVersion != null && input.policyVersion !== contract.policyVersion)
    || contract.terms.version !== input.termsVersion
    || contract.withdrawalNotice.version !== input.withdrawalVersion
    || contract.consents.termsAccepted !== input.termsAccepted
    || contract.consents.withdrawalNoticeRead !== input.withdrawalNoticeRead
    || contract.consents.fiscalEmailConsent !== input.fiscalEmailConsent
    || contract.consents.marketingConsent !== input.marketingConsent) return false;
  try {
    // Use the original accepted amounts, even if today's catalog/policy changed.
    assertClientPreorderAmounts(input, { ...contract, policy: { shipping: contract.shipping } });
  } catch (error) {
    if (error instanceof Error && error.message === 'INVALID_PREORDER_AMOUNT') return false;
    throw error;
  }
  return true;
}
