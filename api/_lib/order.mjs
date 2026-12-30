import { randomBytes } from 'node:crypto';
import { assertPreorderPolicy, validatePreorderContract } from './preorder-contract.mjs';
import { belgradeCalendarDate } from '../../src/lib/preorder-policy.mjs';

export const PAYMENT_STATUSES = Object.freeze([
  'PENDING', '3D_PENDING', 'AUTHORIZING', 'PAID', 'DECLINED',
  'FAILED', 'UNKNOWN', 'CANCELLED', 'REFUNDED',
]);

export function createOrderId(now = new Date()) {
  const year = now.getUTCFullYear();
  return `PGN-${year}-${randomBytes(8).toString('hex').toUpperCase()}`;
}

// Preorder evidence lives in the existing immutable order_items snapshot. All
// ordinary monetary columns continue to describe this payment, not a future
// balance, so existing accounting totals and database constraints stay valid.
export function orderPaymentSummary(order) {
  const items = order?.order_items;
  const preorderItems = Array.isArray(items) ? items.filter((item) => item?.preorder !== undefined) : [];
  if (!preorderItems.length) return { purchaseType: 'purchase' };
  const item = preorderItems[0];
  const preorder = item.preorder;
  // Version 1 orders retain their original 25% terms. Version 2 records its
  // own regular price, campaign discount and cutoff. Validate saved arithmetic
  // without consulting today's catalog or changing any historical price.
  const validVersion = preorder?.version === 1
    ? preorder.depositPercent === 25
    : [2, 3].includes(preorder?.version) && preorder.depositPercent === 10
      && Number.isSafeInteger(preorder.regularPriceRsd) && preorder.regularPriceRsd > 0
      && Number.isSafeInteger(preorder.discountPercent) && preorder.discountPercent >= 0 && preorder.discountPercent < 100
      && preorder.fullPriceRsd === Math.round(preorder.regularPriceRsd * (100 - preorder.discountPercent) / 100)
      && preorder.discountRsd === preorder.regularPriceRsd - preorder.fullPriceRsd
      && typeof preorder.endsAt === 'string' && Number.isFinite(Date.parse(preorder.endsAt));
  const contract = preorder?.version === 3 ? validatePreorderContract(preorder.contract, preorder) : null;
  const deliveryFeeRsd = contract?.shipping.chargeWhen === 'advance' ? contract.shipping.feeRsd : 0;
  if (items.length !== 1 || preorderItems.length !== 1 || !preorder || !validVersion
    || preorder.deliveryDeferred !== true
    || typeof preorder.productName !== 'string' || !preorder.productName
    || !Number.isSafeInteger(preorder.fullPriceRsd) || preorder.fullPriceRsd <= 0
    || !Number.isSafeInteger(preorder.depositRsd) || preorder.depositRsd <= 0
    || preorder.depositRsd !== Math.round(preorder.fullPriceRsd * preorder.depositPercent / 100)
    || preorder.balanceRsd !== preorder.fullPriceRsd - preorder.depositRsd
    || item.quantity !== 1 || item.product !== order.product || order.quantity !== 1
    || item.unitPriceRsd !== preorder.depositRsd || item.lineTotalRsd !== preorder.depositRsd
    || order.unit_price_rsd !== preorder.depositRsd || order.subtotal_rsd !== preorder.depositRsd
    || order.total_rsd !== preorder.depositRsd + deliveryFeeRsd || order.delivery_fee_rsd !== deliveryFeeRsd
    || (contract && (contract.product.key !== item.product || contract.product.name !== preorder.productName))) {
    throw new Error('INVALID_PREORDER_ORDER');
  }
  return {
    purchaseType: 'preorder', fullPriceRsd: preorder.fullPriceRsd,
    canAdvertiseDiscount: contract?.canAdvertiseDiscount === true,
    depositPercent: preorder.depositPercent, depositRsd: preorder.depositRsd,
    balanceRsd: preorder.balanceRsd, deliveryDeferred: true,
    ...([2, 3].includes(preorder.version) ? {
      regularPriceRsd: preorder.regularPriceRsd, discountPercent: preorder.discountPercent,
      discountRsd: preorder.discountRsd, endsAt: preorder.endsAt,
    } : {}),
    ...(contract ? { contract, promisedDeliveryDate: contract.promisedDeliveryDate,
      latestDeliveryDate: contract.fulfillment ? contract.fulfillment.latestDeliveryDate : contract.promisedDeliveryDate,
      promisedDateKind: contract.fulfillment?.promisedDateKind || 'delivery',
      ...(contract.fulfillment ? { fulfillment: contract.fulfillment } : {}),
      shippingFeeRsd: contract.shipping.feeRsd, shippingChargeWhen: contract.shipping.chargeWhen,
      termsVersion: contract.terms.version, withdrawalVersion: contract.withdrawalNotice.version,
      fiscalEmailConsent: contract.consents.fiscalEmailConsent, fiscalReceiptDelivery: contract.fiscalReceiptDelivery,
      receiptDelivery: contract.fiscalReceiptDelivery } : {}),
  };
}

// The deadline governs initiation only. Payment callbacks and status/receipt
// reads deliberately validate the snapshot without invoking this check.
export function assertPreorderPaymentOpen(order, now = Date.now(), policyConfig) {
  const summary = orderPaymentSummary(order);
  if (summary.purchaseType === 'preorder' && summary.endsAt
    && !(new Date(now).getTime() < Date.parse(summary.endsAt))) throw new Error('PREORDER_CLOSED');
  if (summary.contract) {
    assertPreorderPolicy(order.product, now, policyConfig, order.delivery_method || summary.contract.fulfillment?.deliveryMethod);
    if (summary.contract.promisedDeliveryDate < belgradeCalendarDate(now)) throw new Error('PREORDER_DELIVERY_DATE_PAST');
  }
}
