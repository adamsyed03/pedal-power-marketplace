import { preferredPreorderOffer } from '../src/lib/preorder-display.mjs';

// A published campaign price and permission to take payment are separate facts.
// All Serbian prerenders use this mapping so a closed launch gate does not
// replace the current quoted price or advertise payment availability.
export function productPriceMetadata({ key, priceRsd, available }, now = Date.now(), policyConfig) {
  const preorderOffer = available === false ? preferredPreorderOffer(key, priceRsd, now, policyConfig) : null;
  const currentPriceRsd = preorderOffer?.campaignOpen ? preorderOffer.fullPriceRsd : priceRsd;
  const availability = preorderOffer
    ? (preorderOffer.isOpen ? 'https://schema.org/PreOrder' : 'https://schema.org/OutOfStock')
    : 'https://schema.org/InStock';
  return {
    preorderOffer,
    priceRsd: currentPriceRsd,
    referencePriceRsd: preorderOffer?.campaignOpen && preorderOffer.canAdvertiseDiscount && preorderOffer.discountPercent > 0 ? priceRsd : null,
    offerFields: {
      price: String(currentPriceRsd), availability,
      ...(preorderOffer?.campaignOpen ? { priceValidUntil: preorderOffer.endsAt.slice(0, 10) } : {}),
      ...(preorderOffer?.isOpen ? { availabilityEnds: preorderOffer.endsAt } : {}),
    },
  };
}
