import PDFDocument from 'pdfkit';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const regularFont = fileURLToPath(new URL('../_assets/LiberationSans-Regular.ttf', import.meta.url));
const boldFont = fileURLToPath(new URL('../_assets/LiberationSans-Bold.ttf', import.meta.url));
const officialFormPath = new URL('../../public/legal/obrazac-za-odustanak.pdf', import.meta.url);
export const OFFICIAL_WITHDRAWAL_FORM_URL = '/legal/obrazac-za-odustanak.pdf';

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const rsd = (value) => `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} RSD`;

export function acceptedContractText(contract) {
  return [
    'SAČUVANI PREGLED PRIHVAĆENE PORUDŽBINE',
    `Prodavac: ${contract.seller.legalName}`,
    `Adresa: ${contract.seller.address}`,
    `PIB: ${contract.seller.pib}; Matični broj: ${contract.seller.registrationNumber}`,
    `Kontakt: ${contract.seller.email}; ${contract.seller.phone}`,
    `Proizvod: ${contract.product.name}`,
    `Glavna svojstva: ${contract.product.mainFeatures.join('; ')}`,
    `Puna cena sa PDV-om: ${rsd(contract.fullPriceRsd)}`,
    `Avans (${contract.depositPercent}%): ${rsd(contract.advanceRsd)}`,
    `Ostatak cene: ${rsd(contract.balanceRsd)}`,
    `Plaćanje ostatka: ${contract.balancePayment.termsText}`,
    ...(contract.balancePayment.bankAccount ? [`Račun za uplatu ostatka: ${contract.balancePayment.bankAccount.beneficiary}; ${contract.balancePayment.bankAccount.bankName}; ${contract.balancePayment.bankAccount.accountNumber}; ${contract.balancePayment.bankAccount.currency}`] : []),
    `Dostava: ${contract.shipping.termsText}`,
    `Adresa isporuke / preuzimanja: ${contract.deliveryAddress}`,
    `${contract.fulfillment?.promisedDateKind === 'pickup_ready' ? 'Preuzimanje dostupno od' : 'Isporuka najkasnije do'}: ${contract.promisedDeliveryDate} (${contract.timeZone})`,
    ...(contract.fulfillment?.deliveryMethod === 'courier' ? [`Predaja kuriru: ${contract.fulfillment.dispatchDate} (${contract.timeZone})`] : []),
    `Trošak vraćanja: ${contract.returnCostRule.text}`,
    `Reklamacije: ${contract.complaintsContact.email}; ${contract.complaintsContact.phone}; ${contract.complaintsContact.address}`,
    `Prihvaćeni uslovi: ${contract.terms.version}; obaveštenje: ${contract.withdrawalNotice.version}`,
    `Jezik: ${contract.language}; vreme prihvatanja: ${contract.acceptedAt}`,
    `Saglasnost za elektronski fiskalni račun: ${contract.consents.fiscalEmailConsent ? 'DA' : 'NE - štampani račun'}`,
    `Marketinška saglasnost: ${contract.consents.marketingConsent ? 'DA' : 'NE'}`,
    '', 'TEKST USLOVA PRIHVAĆEN U TRENUTKU PORUČIVANJA', '', contract.terms.text,
  ].join('\n');
}

// The text comes exclusively from the accepted order snapshot. Rendering never
// looks up current legal copy, prices, merchant details, or delivery promises.
export async function createSnapshotPdf({ title, orderId, version, acceptedAt, text }) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('CONTRACT_DOCUMENT_TEXT_MISSING');
  const document = new PDFDocument({
    size: 'A4', margins: { top: 48, bottom: 48, left: 48, right: 48 },
    bufferPages: true, autoFirstPage: true,
    info: { Title: title, Author: 'Pogon', Subject: `Porudžbina ${orderId}`, Creator: 'Pogon potvrda ugovora' },
  });
  const parts = [];
  const result = new Promise((resolve, reject) => {
    document.on('data', (part) => parts.push(part));
    document.on('end', () => resolve(Buffer.concat(parts)));
    document.on('error', reject);
  });
  document.registerFont('Serbian', regularFont);
  document.registerFont('Serbian-Bold', boldFont);
  document.font('Serbian-Bold').fontSize(18).fillColor('#182820').text(title);
  document.moveDown(0.5);
  document.font('Serbian').fontSize(9).fillColor('#4b5550')
    .text(`Porudžbina: ${orderId}\nVerzija: ${version}\nPrihvaćeno: ${acceptedAt}`);
  document.moveDown(1.1);
  document.font('Serbian').fontSize(10).fillColor('#17211b').text(text, { lineGap: 3, paragraphGap: 5 });
  const range = document.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index++) {
    document.switchToPage(index);
    // Footer text is outside the body margin. Temporarily allow that region;
    // otherwise PDFKit starts a new page just to place each page number.
    const bottomMargin = document.page.margins.bottom;
    document.page.margins.bottom = 0;
    document.font('Serbian').fontSize(8).fillColor('#5d665f')
      .text(`${orderId} | ${index + 1} / ${range.count}`, 48, 810, { width: 499, align: 'right', lineBreak: false });
    document.page.margins.bottom = bottomMargin;
  }
  document.end();
  return result;
}

export async function loadOfficialWithdrawalForm(contract, read = readFile) {
  if (!contract?.withdrawalForm?.verified
    || contract.withdrawalForm.url !== OFFICIAL_WITHDRAWAL_FORM_URL) {
    throw new Error('OFFICIAL_WITHDRAWAL_FORM_NOT_VERIFIED');
  }
  const content = Buffer.from(await read(officialFormPath));
  if (!content.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('OFFICIAL_WITHDRAWAL_FORM_INVALID');
  if (!/^[a-f0-9]{64}$/i.test(String(contract.withdrawalForm.sha256 || ''))
    || digest(content) !== contract.withdrawalForm.sha256.toLowerCase()) {
    throw new Error('OFFICIAL_WITHDRAWAL_FORM_SNAPSHOT_MISMATCH');
  }
  return content;
}

export async function buildConfirmationAttachments(order, contract, dependencies = {}) {
  if (!contract) return [];
  const render = dependencies.render || createSnapshotPdf;
  const loadForm = dependencies.loadForm || loadOfficialWithdrawalForm;
  const [terms, withdrawalNotice, officialForm] = await Promise.all([
    render({ title: 'Ugovor i prihvaćeni uslovi kupovine', orderId: order.order_id,
      version: contract.terms.version, acceptedAt: contract.acceptedAt, text: acceptedContractText(contract) }),
    render({ title: 'Obaveštenje o pravu na odustanak', orderId: order.order_id,
      version: contract.withdrawalNotice.version, acceptedAt: contract.acceptedAt, text: contract.withdrawalNotice.text }),
    loadForm(contract),
  ]);
  return [
    { filename: `uslovi-ugovora-${order.order_id}.pdf`, content: terms },
    { filename: `obavestenje-o-odustanku-${order.order_id}.pdf`, content: withdrawalNotice },
    { filename: 'obrazac-za-odustanak.pdf', content: officialForm },
  ].map((attachment) => ({ ...attachment, contentType: 'application/pdf', contentDisposition: 'attachment' }));
}
