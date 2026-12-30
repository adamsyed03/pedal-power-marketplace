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
  'Generated from the implementation. This is an authored draft, not an official legal opinion or approval. New preorders remain blocked. Dynamic product, price, seller, shipping and promised-date values come from the accepted server snapshot. Pickup readiness and courier dispatch are confirmed for 1 February 2027. The latest courier receipt date remains unconfirmed; dispatch must not be described as receipt.',
  '## Items requiring a decision',
  '- Confirm each model’s latest courier receipt date, when the 3,900 RSD shipping fee is collected, the remaining 90% bank-transfer deadline/reference, and the return address/cost/collection rule. Seller name/address/PIB/MB and Banca Intesa RSD account 160-6000002510266-40 were supplied by Pogon on 30 December 2026.\n- Review the Serbian text and translations, privacy controller/processors/transfers/retention details, and the currently applicable official withdrawal form. Lawyer approval is a project launch safeguard requested by Pogon, not asserted to be a statutory requirement to hire counsel.\n- Article 35 own-cost collection concerns qualifying off-premises contracts with goods delivered to the home when the contract was concluded and unsuitable for ordinary postal return; do not apply it automatically to every online bicycle sale.\n- Assess article 6 price-list publication and the current implementing regulation (76/2026 and later amendments, including reported 98/2026). Do not assume that exclusion from a narrower portal category removes the broad statutory obligation.\n- Retain and review previous-price evidence under Trade Act article 37. Pogon confirmed Core+ at 145,000 RSD with 10% off and Cargo+ at 134,000 RSD with 7% off on 30 December 2026; their displays use those owner-confirmed references. Other models require separate evidence.\n- Confirm bank disclosures, permitted advance-payment instalments and any surcharge without changing the promised advance unnoticed.\n- Confirm statutory conformity/complaints information and applicable deadlines. Standard-model preorders do not by themselves establish the customized-goods withdrawal exception; no blanket non-refundable advance clause is used.',
  '## Reviewed official sources',
  '[Consumer Protection Act, Official Gazette RS 35/2026](https://pravno-informacioni-sistem.rs/eli/rep/sgrs/skupstina/zakon/2026/35/1/reg), [official Gazette PDF](https://slgl.pravno-informacioni-sistem.rs/api/prins/viewdoc?uuid=5e1627a4-81c0-452d-9f5c-d8c3ab84ddd1), [Ministry listing of the current withdrawal-form regulation 82/2026](https://must.gov.rs/tekst/sr/410/podzakonski-akti.php), [online price-list regulation 76/2026](https://pravno-informacioni-sistem.rs/eli/rep/sgrs/ministarstva/pravilnik/2026/76/3/reg), [official price-list portal guidance](https://data.gov.rs/sr/posts/vodic-za-dostavljanje-i-objavljivanje-cenovnika-proizvoda-na-portalu-otvorenih-podataka-3/).',
  'The Ministry now lists regulation 82/2026 for the withdrawal form. The older 2022 PDF is retained unchanged for provenance; it is not approved as the current form. The verified flag remains false until the current official template is obtained and checked. Any separately generated Pogon draft is clearly marked and cannot satisfy that gate. This document does not certify legal compliance.',
];
sections.push('## Separate printable withdrawal declaration — authored draft, not the official form',
  'File: public/legal/pogon-obrazac-za-odustanak-DRAFT.pdf. The current official-template gate remains closed. This additional draft is supplied for review and does not establish compliance with regulation 82/2026.',
  `RADNI NACRT - NIJE ZVANIČNI OBRAZAC
Izjava o odustanku od ugovora
Pogon | Prodaja na daljinu ili izvan poslovnih prostorija

PODACI O TRGOVCU
POGON MOBILITY DOO BEOGRAD
Temišvarska 25B, 11102 Beograd, Srbija
PIB: 115472260 | Matični broj: 22162721
Telefon: +381 63 15 05 003 | E-pošta: pogonmobility@gmail.com
Faks: podatak nije naveden

IZJAVA I PODACI POTROŠAČA
Ovim saopštavam trgovcu da odustajem od ugovora o kupovini niže navedene robe.
Roba / model i broj porudžbine (ako je poznat): ______
Datum zaključenja ugovora: ______
Datum prijema robe (ako je primljena): ______
Ime i prezime potrošača: ______
Adresa potrošača: ______
Razlog za odustanak: ______
Nije obavezno: potrošač ne mora da navede razlog.
Datum popunjavanja: ______
Svojeručni potpis: ______
Potpis se upisuje ako izjavu dostavljate poštom ili faksom.

Izjavu možete poslati na pogonmobility@gmail.com ili poštom trgovcu na gornju adresu. Ovaj autorski nacrt nije potvrđena reprodukcija zvaničnog obrasca.
Verzija: pogon-draft-2026-12-30-1 | Dodatak pravilnika 82/2026 još nije potvrđen.`);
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
