import { PREORDER_POLICY } from '../../src/lib/preorder-policy.mjs';

// Synthetic approval flags for isolated tests only. Production deliberately
// remains blocked; this fixture never modifies the exported live policy.
export function confirmedPreorderPolicy() {
  const policy = structuredClone(PREORDER_POLICY);
  policy.seller.confirmed = true;
  policy.legalApproved = true;
  policy.withdrawalForm.verified = true;
  for (const model of Object.values(policy.models)) model.deliveryConfirmed = true;
  const localized = (text) => ({ sr: text, en: text, ru: text });
  policy.shipping = { confirmed: true, feeRsd: 3900, chargeWhen: 'balance', termsText: localized('Synthetic delivery terms: 3900 RSD due with the balance.') };
  policy.balancePayment = { confirmed: true, when: 'Before delivery', how: 'Same checkout', termsText: localized('Synthetic balance payment terms.') };
  policy.returnCostRule = { confirmed: true, payer: 'seller', text: localized('Synthetic return-cost rule.') };
  return policy;
}
