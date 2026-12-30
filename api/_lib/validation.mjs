import { normalizeGamePrize } from './game-prize.mjs';
import { isCalendarDate } from '../../src/lib/preorder-policy.mjs';

const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;

export function validateCheckout(input) {
  const customer = input?.customer || {};
  const items = Array.isArray(input?.items)
    ? input.items.map((item) => ({ product: text(item?.product, 20), quantity: Number(item?.quantity) }))
    : [{ product: text(input?.product, 20), quantity: Number(input?.quantity) }];
  const installmentCount = Number(input?.installmentCount);
  const result = {
    items,
    purchaseType: input?.purchaseType === undefined ? 'purchase' : input.purchaseType,
    firstName: text(customer.firstName, 80), lastName: text(customer.lastName, 80),
    email: text(customer.email, 254), phone: text(customer.phone, 40),
    street: text(customer.street, 160), city: text(customer.city, 100),
    postalCode: text(customer.postalCode, 20), deliveryMethod: text(input?.deliveryMethod, 20),
    installmentCount, captchaToken: text(input?.captchaToken, 2048),
    promoCode: input?.promoCode === undefined || input?.promoCode === null || input?.promoCode === ''
      ? null
      : text(input.promoCode, 40),
    gamePrize: normalizeGamePrize(input?.gamePrize),
    termsAccepted: input?.termsAccepted === true,
    withdrawalNoticeRead: input?.withdrawalNoticeRead === true,
    fiscalEmailConsent: input?.fiscalEmailConsent === true,
    marketingConsent: input?.marketingConsent === true,
    language: input?.language === undefined ? 'sr' : text(input.language, 2),
    termsVersion: input?.termsVersion === undefined ? null : text(input.termsVersion, 100),
    withdrawalVersion: input?.withdrawalVersion === undefined ? null : text(input.withdrawalVersion, 100),
    promisedDeliveryDate: input?.promisedDeliveryDate === undefined ? null : text(input.promisedDeliveryDate, 10),
    policyVersion: input?.policyVersion === undefined ? null : text(input.policyVersion, 100),
  };
  if (!result.captchaToken) throw new Error('INVALID_CAPTCHA');
  if (!items.length || items.length > 9 || items.some((item) => !item.product || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) ||
      new Set(items.map((item) => item.product)).size !== items.length || !result.firstName || !result.lastName ||
      !result.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email) || !result.phone ||
      !result.street || !result.city || !result.postalCode || !['courier', 'pickup'].includes(result.deliveryMethod) ||
      installmentCount !== 1 || (input?.promoCode && !result.promoCode) || !result.termsAccepted
      || !['purchase', 'preorder'].includes(result.purchaseType)) throw new Error('INVALID_CHECKOUT');
  if (result.purchaseType === 'preorder'
    && (items.length !== 1 || items[0].quantity !== 1 || result.promoCode || result.gamePrize)) {
    throw new Error('INVALID_PREORDER_ITEMS');
  }
  if (result.purchaseType === 'preorder') {
    if ((input.promisedDeliveryDate !== undefined && !isCalendarDate(result.promisedDeliveryDate))
      || (input.policyVersion !== undefined && !result.policyVersion)) throw new Error('INVALID_PREORDER_QUOTE');
    if (!result.withdrawalNoticeRead || !['sr', 'en', 'ru'].includes(result.language)
      || (input.termsVersion !== undefined && !result.termsVersion)
      || (input.withdrawalVersion !== undefined && !result.withdrawalVersion)
      || (input.fiscalEmailConsent !== undefined && typeof input.fiscalEmailConsent !== 'boolean')
      || (input.marketingConsent !== undefined && typeof input.marketingConsent !== 'boolean')) throw new Error('INVALID_PREORDER_ACCEPTANCE');
    const fields = ['regularPriceRsd', 'discountPercent', 'discountRsd', 'fullPriceRsd', 'priceRsd', 'price', 'depositPercent', 'advanceRsd', 'depositRsd', 'balanceRsd', 'unitPriceRsd', 'subtotalRsd', 'totalRsd', 'deliveryFeeRsd'];
    result.clientAmounts = [];
    for (const source of [input, ...(Array.isArray(input.items) ? input.items : [])]) {
      for (const field of fields) if (Object.hasOwn(source ?? {}, field)) result.clientAmounts.push({ field, value: source[field] });
    }
  }
  return result;
}
