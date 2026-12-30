import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PREORDER_LEGAL } from '../src/lib/preorder-legal.mjs';
import { withdrawalAcknowledgment, WITHDRAWAL_RESPONSE } from '../api/_lib/preorder-withdrawal.mjs';

const decode = value => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const markdown = html => decode(html
  .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, url, text) => `[${text.replace(/<[^>]+>/g, '')}](${url})`)
  .replace(/<h[12][^>]*>/g, '\n\n### ').replace(/<\/h[12]>/g, '\n\n')
  .replace(/<h[3-6][^>]*>/g, '\n\n#### ').replace(/<\/h[3-6]>/g, '\n\n')
  .replace(/<li[^>]*>/g, '\n- ').replace(/<\/(?:p|div|section|nav|dl|dd|form|label|details|summary)>/g, '\n\n')
  .replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')).trim();

await mkdir(new URL('../docs/', import.meta.url), { recursive: true });
const sections = [
  '# DRAFT FOR LAWYER REVIEW — Pogon Serbian preorder customer text',
  'Generated from the implementation. This is an authored draft, not an official legal opinion or approval. New preorders remain blocked. Dynamic product, price, seller, shipping and promised-date values come from the accepted server snapshot. The planned 1 February 2027 date is unconfirmed and must not be presented as a promise.',
  '## Items requiring a decision',
  '- Confirm seller data, each model’s fixed latest delivery date, delivery charges and charge timing, the remaining 90% payment method/date, and the return-cost/collection rule.\n- Approve the Serbian text and translations, the privacy controller/processors/transfers/retention details, and the currently applicable official withdrawal form.\n- Assess the return-collection obligation for a bicycle under article 35 and sales channel facts.\n- Assess article 6 online price-list publication and implementing regulation 76/2026.\n- Verify previous-price evidence under Trade Act article 37 before enabling any reference-price or saving claim.\n- Confirm bank disclosures, permitted advance-payment instalments and any surcharge without changing the promised advance unnoticed.\n- Confirm the statutory conformity and complaints wording and relevant deadlines, including article 12 precontract information.',
  '## Reviewed official sources',
  '[Consumer Protection Act, Official Gazette RS 35/2026](https://pravno-informacioni-sistem.rs/eli/rep/sgrs/skupstina/zakon/2026/35/1/reg), [official Gazette PDF](https://slgl.pravno-informacioni-sistem.rs/api/prins/viewdoc?uuid=5e1627a4-81c0-452d-9f5c-d8c3ab84ddd1), [ministry withdrawal-form regulation and form dated 7 February 2022](https://must.gov.rs/extfile/sr/1802/Pravilnik%20o%20obliku%20i%20sadr%C5%BEini%20obrasca%20za%20odustanak%20od%20Ugovora%20zaklju%C4%8Denog%20na%20daljinu%20ili%20izvan%20poslovnih%20prostorija1.pdf), [online price-list regulation 76/2026](https://pravno-informacioni-sistem.rs/eli/rep/sgrs/ministarstva/pravilnik/2026/76/3/reg).',
  'The implementation follows the requested advance/refund safeguards. Continued applicability of the 2022 form is not assumed. The untouched official PDF is bundled locally; its verified flag remains false pending review. The law’s return-collection condition and its application to this bike and channel remain for counsel. This document does not certify legal compliance.',
];
for (const [language, title] of [['sr','Srpski'],['en','English'],['ru','Русский']]) {
  const legal = PREORDER_LEGAL[language];
  sections.push(`## ${title} — accepted legal text`, `Terms version: ${legal.termsVersion}; withdrawal version: ${legal.withdrawalVersion}`);
  for (const [key, label] of [['termsText','Terms'],['withdrawalNoticeText','Withdrawal notice'],['refundText','Refund summary'],['lateDeliveryText','Delivery delay'],['conformityText','Conformity and complaints'],['returnCostText','Return-cost placeholder'],['privacyText','Privacy extension']]) sections.push(`### ${label}`, legal[key]);
  const ack = withdrawalAcknowledgment({ id: '{request-id}', submitted_order_number: '{order-number}', email: 'placeholder@example.test', language, received_at: '2027-01-01T12:00:00Z', refund_due_on: '{refund-deadline}' });
  const sampleReceived = new Intl.DateTimeFormat('sr-RS', { timeZone: 'Europe/Belgrade', dateStyle: 'long', timeStyle: 'long' }).format(new Date('2027-01-01T12:00:00Z'));
  sections.push('### Withdrawal receipt acknowledgment', ack.text.replace(sampleReceived, '{received-at, Europe/Belgrade}'));
}
sections.push('## Common online withdrawal response', WITHDRAWAL_RESPONSE,
  '## Saved pickup terms',
  'Lično preuzimanje bez naknade: Save Maskovica 3, Beograd; termin po dogovoru.',
  'Free collection: Save Maskovica 3, Belgrade; appointment by agreement.',
  'Бесплатный самовывоз: Save Maskovica 3, Белград; время по договорённости.',
  '## Confirmation-email notices',
  'U prilogu su prihvaćeni uslovi ugovora, obaveštenje o pravu na odustanak i zvanični obrazac za odustanak. Ova potvrda i njeni prilozi nisu fiskalni račun.',
  'Za ovu raniju porudžbinu nisu sačuvani tekst prihvaćenih uslova i obaveštenja niti potvrđen datum isporuke. Prodavac će proveriti izvornu dokumentaciju; ova potvrda ne menja ranije prihvaćene uslove.',
  'Elektronskom poštom, prema posebnoj saglasnosti. / Štampani račun; elektronska dostava nije odobrena.',
  'The confirmation also contains immutable order number, seller, product, full VAT-inclusive price, paid advance, balance and payment arrangements, delivery charge/address/latest date, withdrawal notice, refund terms and complaint contact. Its PDFs reproduce the accepted snapshot rather than current site text.',
  await readFile(new URL('../docs/serbian-preorder-ui-copy.md', import.meta.url), 'utf8'));

const previousWindow = globalThis.window;
globalThis.window = { location: { search: '', pathname: '/uslovi-kupovine', origin: 'https://ridepogon.com' } };
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'silent', esbuild: { jsx: 'automatic' }, server: { watch: null, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const terms = await server.ssrLoadModule('/src/app/components/PurchaseTerms.tsx');
  const policy = await server.ssrLoadModule('/src/app/components/CustomerPolicy.tsx');
  const seller = await server.ssrLoadModule('/src/app/components/BusinessInfo.tsx');
  sections.push('## Complete currently rendered Serbian legal pages (including retained text)', 'These are included so counsel can review surrounding site copy as well as the new shared terms. Empty form fields are intentional; runtime values are supplied during ordering.');
  sections.push('### /uslovi-kupovine', markdown(renderToStaticMarkup(createElement(terms.PurchaseTerms))));
  for (const [page, route] of [['refunds','/povracaj-sredstava'],['complaints','/reklamacije'],['privacy','/privatnost'],['delivery','/dostava'],['security','/bezbednost-placanja']]) sections.push(`### ${route}`, markdown(renderToStaticMarkup(createElement(policy.CustomerPolicy, { page }))));
  sections.push('### /informacije-o-trgovcu', markdown(renderToStaticMarkup(createElement(seller.BusinessInfo))));
} finally {
  await server.close();
  if (previousWindow === undefined) delete globalThis.window; else globalThis.window = previousWindow;
}
await writeFile(new URL('../docs/serbian-preorder-legal-review.md', import.meta.url), `${sections.join('\n\n')}\n`, 'utf8');
process.stdout.write('Wrote docs/serbian-preorder-legal-review.md\n');
