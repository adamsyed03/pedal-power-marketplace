import { UK_COMPANY, UK_LEGAL_UPDATED } from '../../src/uk/company.mjs';
const topics = new Set(['Product enquiry','Delivery','Cancellation or return','Warranty or faulty goods','Complaint','Data protection complaint','Recycling']);
const clean = (v, max) => typeof v === 'string' ? v.trim().slice(0,max) : '';
export function normalizeUkEnquiry(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('INVALID_UK_ENQUIRY');
  const lead = body.kind === 'lead';
  const input = { kind: lead ? 'lead' : 'contact', name: clean(body.name,100), email: clean(body.email,254).toLowerCase(), phone: clean(body.phone,30),
    postcode: clean(body.postcode,12).toUpperCase(), message: clean(body.message,4000), requestType: clean(body.requestType,60) || 'Product enquiry',
    source: clean(body.source,100) || 'contact', model: clean(body.model,10) || 'any', page: clean(body.page,160),
    displayedPriceGbp: Number.isFinite(body.displayedPriceGbp) && body.displayedPriceGbp > 0 && body.displayedPriceGbp < 100000 ? body.displayedPriceGbp : null,
    purchaseTimeframe: clean(body.purchaseTimeframe,30), leadType: body.leadType === 'fold-notify' ? 'fold-notify' : 'interest' };
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email);
  const phoneValid = /^\+?[\d ()-]{7,30}$/.test(input.phone) && input.phone.replace(/\D/g,'').length >= 7;
  if (!topics.has(input.requestType) || (!lead && (input.name.length < 2 || !emailValid || input.message.length < 3))
    || (lead && !phoneValid) || (input.email && !emailValid) || (input.phone && !phoneValid)
    || !['any','core','cargo','glide','fold'].includes(input.model) || body.marketingConsent === true) throw new Error('INVALID_UK_ENQUIRY');
  if (!/^\/uk(?:\/|$)/.test(input.page)) input.page = '/uk';
  return input;
}
export function ukLeadRecord(input) {
  const digits = input.phone.replace(/\D/g,'');
  const phone = !digits ? '' : digits.startsWith('44') ? '+' + digits : digits.startsWith('0') ? '+44' + digits.slice(1) : '+44' + digits;
  return { name: input.name || input.email || 'UK website enquiry', phone, source: 'UK landing page | ' + input.source,
    language: 'en', city: input.postcode || null,
    comment: ['UK landing page enquiry', 'Model: ' + input.model, input.email && 'Email: ' + input.email,
      input.postcode && 'Postcode: ' + input.postcode, input.message && 'Message: ' + input.message,
      input.displayedPriceGbp && 'Indicative displayed price: £' + input.displayedPriceGbp + ' (applicable taxes included)',
      input.purchaseTimeframe && 'Buying timeframe: ' + input.purchaseTimeframe,
      'Lead type: ' + input.leadType, 'Page: ' + input.page,
      'General marketing consent: no',
      input.leadType === 'fold-notify' ? 'Requested communication: one Fold availability notification' : 'Requested communication: reply to enquiry',
      'Privacy notice version: ' + UK_LEGAL_UPDATED, 'Submitted at: ' + new Date().toISOString(),
    ].filter(Boolean).join('\n') };
}
export function ukContactEmail(input) {
  return { to: UK_COMPANY.email, replyTo: input.email, subject: 'POGON UK — ' + input.requestType,
    text: ['UK contact form', 'Name: ' + input.name, 'Email: ' + input.email, 'Topic: ' + input.requestType, '', input.message,
      '', 'Enquiry/complaint only; no marketing subscription. Privacy notice: ' + UK_LEGAL_UPDATED].join('\n') };
}
export function ukRequestAllowed(request) {
  const origin = request.headers?.origin;
  if (!origin) return true; // Non-browser cancellation/complaint clients are allowed.
  try { const u = new URL(origin); return u.origin === 'https://ridepogon.com' || u.origin === 'https://www.ridepogon.com'
    || (process.env.VERCEL_ENV !== 'production' && ['localhost','127.0.0.1'].includes(u.hostname))
    || Boolean(process.env.VERCEL_URL && u.origin === 'https://' + process.env.VERCEL_URL); } catch { return false; }
}
