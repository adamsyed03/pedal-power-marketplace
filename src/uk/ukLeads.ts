export type UkLeadInput = {
  name?: string; phone?: string; email?: string; postcode?: string;
  model?: 'any' | 'glide' | 'core' | 'cargo' | 'fold'; message?: string; source: string;
  page?: string; displayedPriceGbp?: number;
  purchaseTimeframe?: 'as-soon-as-available' | '0-3-months' | '3-6-months' | '6-12-months' | 'researching';
  priceInterest?: boolean; marketingConsent?: boolean; leadType?: 'interest' | 'fold-notify';
};
export async function submitUkLead(input: UkLeadInput) {
  const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, market: 'uk', kind: 'lead', marketingConsent: false, page: input.page ?? window.location.pathname }) });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('UK_ENQUIRY_UNAVAILABLE');
}
