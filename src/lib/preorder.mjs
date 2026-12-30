// The offer includes January 20 in Serbia (CET). New payments close at
// midnight starting January 21, 2027; bank returns still use saved order terms.
import { getPreorderPolicy, PREORDER_POLICY } from './preorder-policy.mjs';

export const PREORDER_ENDS_AT = '2027-01-20T23:00:00.000Z';
export const PREORDER_DEPOSIT_PERCENT = PREORDER_POLICY.depositPercent;
export const PREORDER_DISCOUNTS = Object.freeze({ core: 10, cargo: 7, glide: 0 });

export function isPreorderOpen(now = Date.now()) {
  const timestamp = new Date(now).getTime();
  return Number.isFinite(timestamp) && timestamp < Date.parse(PREORDER_ENDS_AT);
}

// Browser displays and server calculations share the offer rules. The API
// supplies the authoritative catalog price; browser-submitted prices are ignored.
export function getPreorderOffer(productKey, regularPriceRsd, now = Date.now(), policyConfig = PREORDER_POLICY, deliveryMethod = 'courier') {
  if (!Object.hasOwn(PREORDER_DISCOUNTS, productKey)) throw new Error('INVALID_PREORDER_PRODUCT');
  if (!Number.isSafeInteger(regularPriceRsd) || regularPriceRsd <= 0) throw new Error('INVALID_PREORDER_PRICE');
  const discountPercent = PREORDER_DISCOUNTS[productKey];
  const fullPriceRsd = Math.round(regularPriceRsd * (100 - discountPercent) / 100);
  const depositRsd = Math.round(fullPriceRsd * PREORDER_DEPOSIT_PERCENT / 100);
  const policy = getPreorderPolicy(productKey, now, policyConfig, deliveryMethod);
  return {
    regularPriceRsd,
    discountPercent,
    discountRsd: regularPriceRsd - fullPriceRsd,
    fullPriceRsd,
    depositPercent: PREORDER_DEPOSIT_PERCENT,
    depositRsd,
    balanceRsd: fullPriceRsd - depositRsd,
    endsAt: PREORDER_ENDS_AT,
    campaignOpen: isPreorderOpen(now), policy,
    canAdvertiseDiscount: policy.canAdvertiseDiscount && policy.verifiedPreviousPrice.amountRsd === regularPriceRsd,
    isOpen: isPreorderOpen(now) && policy.allowed,
  };
}

export function preorderDeadlineLabel(language = 'sr') {
  return ({ sr: '20. januara 2027.', en: 'January 20, 2027', ru: '20 января 2027 г.' })[language] ?? 'January 20, 2027';
}
