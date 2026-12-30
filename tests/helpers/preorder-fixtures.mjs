import { PREORDER_POLICY } from '../../src/lib/preorder-policy.mjs';

// Synthetic approval flags for isolated tests only. Production deliberately
// remains blocked; this fixture never modifies the exported live policy.
export function confirmedPreorderPolicy() {
  const policy = structuredClone(PREORDER_POLICY);
  policy.seller.confirmed = true;
  policy.legalApproved = true;
  policy.withdrawalForm.verified = true;
  for (const model of Object.values(policy.models)) {
    model.latestDeliveryDate = '2027-02-01'; // Synthetic actual receipt deadline for isolated tests.
    model.deliveryConfirmed = true;
    // Reference-price evidence is opt-in per test, independent of launch approval.
    model.verifiedPreviousPrice = { verified: false, amountRsd: null, evidenceRef: null };
  }
  const localized = (text) => ({ sr: text, en: text, ru: text });
  policy.shipping = { ...policy.shipping, confirmed: true, feeRsd: 3900, chargeWhen: 'balance', chargeTimingConfirmed: true, termsText: localized('Synthetic delivery terms: 3900 RSD due with the balance.') };
  policy.balancePayment = { ...policy.balancePayment, confirmed: true, when: 'Synthetic due time', timingConfirmed: true, termsText: localized('Synthetic balance payment terms.') };
  policy.returnCostRule = { confirmed: true, payer: 'seller', text: localized('Synthetic return-cost rule.') };
  return policy;
}
