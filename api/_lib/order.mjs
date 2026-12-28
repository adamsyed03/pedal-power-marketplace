import { randomBytes } from 'node:crypto';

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
  if (items.length !== 1 || preorderItems.length !== 1 || !preorder || preorder.version !== 1
    || preorder.depositPercent !== 25 || preorder.deliveryDeferred !== true
    || typeof preorder.productName !== 'string' || !preorder.productName
    || !Number.isSafeInteger(preorder.fullPriceRsd) || preorder.fullPriceRsd <= 0
    || !Number.isSafeInteger(preorder.depositRsd) || preorder.depositRsd <= 0
    || preorder.depositRsd !== Math.round(preorder.fullPriceRsd * 25 / 100)
    || preorder.balanceRsd !== preorder.fullPriceRsd - preorder.depositRsd
    || item.quantity !== 1 || item.product !== order.product || order.quantity !== 1
    || item.unitPriceRsd !== preorder.depositRsd || item.lineTotalRsd !== preorder.depositRsd
    || order.unit_price_rsd !== preorder.depositRsd || order.subtotal_rsd !== preorder.depositRsd
    || order.total_rsd !== preorder.depositRsd || order.delivery_fee_rsd !== 0) {
    throw new Error('INVALID_PREORDER_ORDER');
  }
  return {
    purchaseType: 'preorder', fullPriceRsd: preorder.fullPriceRsd,
    depositPercent: preorder.depositPercent, depositRsd: preorder.depositRsd,
    balanceRsd: preorder.balanceRsd, deliveryDeferred: true,
  };
}
