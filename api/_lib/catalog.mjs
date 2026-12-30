import { getPreorderOffer } from '../../src/lib/preorder.mjs';
import { PREORDER_POLICY } from '../../src/lib/preorder-policy.mjs';
import { assertPreorderPolicy, createPreorderContract } from './preorder-contract.mjs';

export const PRODUCTS = Object.freeze({
  glide: Object.freeze({ key: 'glide', name: 'Pogon Glide', unitPriceRsd: 165_000, category: 'bike', available: false }),
  core: Object.freeze({ key: 'core', name: 'Pogon Core+', unitPriceRsd: 145_000, category: 'bike', available: false }),
  cargo: Object.freeze({ key: 'cargo', name: 'Pogon Cargo+', unitPriceRsd: 134_000, category: 'bike', available: false }),
  chain: Object.freeze({ key: 'chain', name: 'Lanac za zaključavanje', unitPriceRsd: 1_999, category: 'accessory' }),
  'helmet-with-visor': Object.freeze({ key: 'helmet-with-visor', name: 'Kaciga sa vizirom', unitPriceRsd: 3_999, category: 'accessory' }),
  helmet: Object.freeze({ key: 'helmet', name: 'Kaciga', unitPriceRsd: 2_999, category: 'accessory' }),
  'rearview-mirror': Object.freeze({ key: 'rearview-mirror', name: 'Retrovizor', unitPriceRsd: 1_300, category: 'accessory' }),
  gloves: Object.freeze({ key: 'gloves', name: 'Rukavice za upravljač', unitPriceRsd: 2_000, category: 'accessory' }),
  'phone-holder': Object.freeze({ key: 'phone-holder', name: 'Držač telefona', unitPriceRsd: 2_000, category: 'accessory' }),
  'gps-addon': Object.freeze({ key: 'gps-addon', name: 'GPS dodatak — 1 godina', unitPriceRsd: 5_000, category: 'accessory' }),
});

export function calculateOrderTotal(productKey, quantity) {
  const product = PRODUCTS[productKey];
  if (!product) throw new Error('INVALID_PRODUCT');
  if (product.available === false) throw new Error('PRODUCT_UNAVAILABLE');
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
    throw new Error('INVALID_QUANTITY');
  }
  return { product, quantity, unitPriceRsd: product.unitPriceRsd, totalRsd: product.unitPriceRsd * quantity };
}

export function calculateCartTotal(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > Object.keys(PRODUCTS).length) throw new Error('INVALID_ITEMS');
  const seen = new Set();
  const calculatedItems = items.map(({ product: key, quantity }) => {
    if (seen.has(key)) throw new Error('DUPLICATE_PRODUCT');
    seen.add(key);
    const line = calculateOrderTotal(key, quantity);
    return { product: line.product.key, name: line.product.name, category: line.product.category, quantity: line.quantity, unitPriceRsd: line.unitPriceRsd, lineTotalRsd: line.totalRsd };
  });
  return { items: calculatedItems, totalQuantity: calculatedItems.reduce((sum, item) => sum + item.quantity, 0), subtotalRsd: calculatedItems.reduce((sum, item) => sum + item.lineTotalRsd, 0) };
}

// A preorder buys only the campaign reservation deposit for one bike. Keep the
// charge line explicit, and snapshot the full bike price separately so a later
// catalog price change cannot alter the remaining balance of this order.
export function calculatePreorderTotal(items, now = Date.now(), { input, policyConfig = PREORDER_POLICY } = {}) {
  if (!Array.isArray(items) || items.length !== 1 || items[0]?.quantity !== 1) throw new Error('INVALID_PREORDER_ITEMS');
  const product = PRODUCTS[items[0]?.product];
  if (!product || product.category !== 'bike' || product.available !== false) throw new Error('INVALID_PREORDER_PRODUCT');
  const quote = getPreorderOffer(product.key, product.unitPriceRsd, now, policyConfig, input?.deliveryMethod);
  if (!quote.campaignOpen) throw new Error('PREORDER_CLOSED');
  assertPreorderPolicy(product.key, now, policyConfig, input?.deliveryMethod);
  const { isOpen, campaignOpen, policy: publicPolicy, canAdvertiseDiscount, ...offer } = quote;
  const contract = createPreorderContract({ product, offer: quote, input: input ?? {}, now, policyConfig });
  const preorder = {
    version: 3, productName: product.name, ...offer, contract,
    deliveryDeferred: true,
  };
  return {
    items: [{
      product: product.key, name: `${product.name} — avans ${offer.depositPercent}%`, category: 'bike',
      quantity: 1, unitPriceRsd: offer.depositRsd, lineTotalRsd: offer.depositRsd, preorder,
    }],
    totalQuantity: 1, subtotalRsd: offer.depositRsd, promoCode: null,
    deliveryFeeRsd: contract.shipping.chargeWhen === 'advance' ? contract.shipping.feeRsd : 0,
  };
}
