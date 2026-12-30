import nodemailer from 'nodemailer';

const htmlEscape = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const FINAL_FAILURE_STATES = new Set(['DECLINED', 'FAILED', 'CANCELLED']);
const unavailable = (value) => value === undefined || value === null || value === '' ? '-' : value;
const address = (street, postalCode, city) => [street, [postalCode, city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '-';
const rsd = (value) => value === undefined || value === null
  ? '-'
  : `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value))} RSD`;

export function buildPaymentConfirmation(order, merchant) {
  const paid = order.paymentStatus === 'PAID';
  const contract = order.contract;
  if (!paid && !FINAL_FAILURE_STATES.has(order.paymentStatus)) throw new Error('EMAIL_REQUIRES_FINAL_PAYMENT_STATUS');

  const outcome = paid
    ? 'Uspešno ste izvršili plaćanje – račun Vaše platne kartice je zadužen.'
    : 'Plaćanje neuspešno – račun Vaše platne kartice nije zadužen.';
  const customerAddress = order.customerAddress || address(order.street, order.postalCode, order.city);
  const deliveryAddress = order.deliveryAddress
    || (order.deliveryMethod === 'pickup' ? 'Save Maskovica 3, Beograd' : customerAddress);
  const items = Array.isArray(order.items) && order.items.length
    ? order.items
    : [{
      name: order.productName,
      unitPriceRsd: order.unitPriceRsd,
      quantity: order.quantity,
      lineTotalRsd: order.subtotalRsd ?? Number(order.unitPriceRsd || 0) * Number(order.quantity || 0),
    }];
  const itemRows = items.flatMap((item, index) => [
    [`Proizvod ${index + 1}`, unavailable(item.name || item.product)],
    [`Količina ${index + 1}`, unavailable(item.quantity)],
    [`Jedinična cena ${index + 1}`, rsd(item.unitPriceRsd)],
    ...(Number(item.discountRsd || 0) > 0 ? [
      [`Kod za popust ${index + 1}`, unavailable(item.promoCode)],
      [`Popust ${index + 1}`, rsd(-Number(item.discountRsd))],
    ] : []),
    ...(item.gamePrizeLabel ? [[`Osvojena nagrada ${index + 1}`, unavailable(item.gamePrizeLabel)]] : []),
    [`Ukupno za proizvod ${index + 1}`, rsd(item.lineTotalRsd)],
  ]);
  const rows = [
    ['Ime i prezime kupca', unavailable(order.customerName)],
    ['Email kupca', unavailable(order.email)],
    ['Adresa kupca', customerAddress],
    ['Adresa isporuke / preuzimanja', unavailable(deliveryAddress)],
    ...itemRows,
    ...(contract ? [
      ['Glavna svojstva proizvoda', contract.product.mainFeatures.join('; ')],
    ] : []),
    ['PDV / Porez', 'PDV je uračunat u prikazane cene.'],
    [order.purchaseType === 'preorder' ? 'Ukupan avans sa PDV-om' : 'Ukupan iznos proizvoda sa PDV-om', rsd(order.subtotalRsd)],
    ...(order.purchaseType === 'preorder' ? [
      ['Vrsta porudžbine', `Prednarudžbina — avans ${order.depositPercent}%`],
      ...(contract?.canAdvertiseDiscount === true && order.regularPriceRsd != null ? [
        ['Redovna cena bicikla sa PDV-om', rsd(order.regularPriceRsd)],
        ['Popust za prednarudžbinu', `${order.discountPercent}% (${rsd(order.discountRsd)})`],
      ] : []),
      ['Puna cena bicikla sa PDV-om', rsd(order.fullPriceRsd)],
      [paid ? `Plaćen avans (${order.depositPercent}%)` : `Avans za plaćanje (${order.depositPercent}%)`, rsd(order.depositRsd)],
      [`Preostalo za bicikl (${100 - order.depositPercent}%)`, rsd(order.balanceRsd)],
      ...(order.endsAt ? [['Rok ponude', `${new Intl.DateTimeFormat('sr-Latn-RS', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Belgrade' }).format(new Date(Date.parse(order.endsAt) - 1))} (Europe/Belgrade)`]] : []),
      ['Dostava', contract?.shipping.termsText || 'Dogovara se pre isporuke; nije naplaćena uz avans.'],
      ...(contract ? [
        [contract.fulfillment?.promisedDateKind === 'pickup_ready' ? 'Preuzimanje dostupno od' : 'Isporuka najkasnije do', `${contract.promisedDeliveryDate} (${contract.timeZone})`],
        ...(contract.fulfillment?.deliveryMethod === 'courier' ? [['Predaja kuriru', `${contract.fulfillment.dispatchDate} (${contract.timeZone})`]] : []),
        ['Preostali iznos - rok i način plaćanja', contract.balancePayment.termsText],
        ...(contract.balancePayment.bankAccount ? [['Račun za uplatu ostatka cene', `${contract.balancePayment.bankAccount.beneficiary}; ${contract.balancePayment.bankAccount.bankName}; ${contract.balancePayment.bankAccount.accountNumber}; ${contract.balancePayment.bankAccount.currency}`]] : []),
        ['Pravo na odustanak', contract.withdrawalNotice.text],
        ['Povraćaj sredstava', contract.refundTerms],
        ['Trošak vraćanja', contract.returnCostRule.text],
        ['Reklamacije', `${contract.complaintsContact.email}; ${contract.complaintsContact.phone}; ${contract.complaintsContact.address}`],
        ['Prihvaćeni uslovi', `${contract.terms.version}; ${contract.acceptedAt}; jezik: ${contract.language}`],
        ['Dostava fiskalnog računa', contract.fiscalReceiptDelivery === 'email' ? 'Elektronskom poštom, prema posebnoj saglasnosti.' : 'Štampani račun; elektronska dostava nije odobrena.'],
      ] : [
        ['Istorijska dokumentacija', 'Za ovu raniju porudžbinu nisu sačuvani tekst prihvaćenih uslova i obaveštenja niti potvrđen datum isporuke. Prodavac će proveriti izvornu dokumentaciju; ova potvrda ne menja ranije prihvaćene uslove.'],
      ]),
    ] : [['Dostava', rsd(order.deliveryFeeRsd)]]),
    [order.purchaseType === 'preorder' ? 'Ukupno za ovo plaćanje avansa' : 'Ukupno za plaćanje', rsd(order.totalRsd)],
    ['Broj rata', unavailable(order.installmentCount)],
    ['Order ID / Broj narudžbine', unavailable(order.orderId)],
    ['AuthCode / Autorizacioni kod', unavailable(order.authorizationCode)],
    ['TransId / Broj transakcije', unavailable(order.nestpayTransactionId)],
    ['Response / Status transakcije', unavailable(order.response)],
    ['ProcReturnCode / Kod statusa transakcije', unavailable(order.procReturnCode)],
    ['mdStatus / Statusni kod 3D transakcije', unavailable(order.mdStatus)],
    ['EXTRA.TRXDATE', unavailable(order.transactionDate)],
    ['Datum i vreme transakcije', unavailable(order.transactionDate || order.attemptedAt)],
    ['Trgovac', unavailable(merchant.legalName)],
    ['PIB', unavailable(merchant.pib)],
    ...(merchant.registrationNumber ? [['Matični broj', merchant.registrationNumber]] : []),
    ['Adresa trgovca', unavailable(merchant.address)],
    ['Kontakt trgovca', [merchant.email, merchant.phone].filter(Boolean).join('; ') || '-'],
  ];
  const rowHtml = rows.map(([label, value]) => `<tr><th align="left" style="padding:8px;border-bottom:1px solid #e5e5e5">${htmlEscape(label)}</th><td style="padding:8px;border-bottom:1px solid #e5e5e5">${htmlEscape(value)}</td></tr>`).join('');
  const documentNote = contract
    ? 'U prilogu su prihvaćeni uslovi ugovora, obaveštenje o pravu na odustanak i zvanični obrazac za odustanak. Ova potvrda i njeni prilozi nisu fiskalni račun.'
    : 'Ova potvrda uplate nije fiskalni račun.';
  const text = [outcome, '', ...rows.map(([label, value]) => `${label}: ${value}`), '', documentNote].join('\n');
  return {
    subject: `Pogon potvrda plaćanja – ${order.orderId}`,
    text,
    html: `<div style="font-family:Arial,sans-serif;color:#151515;max-width:760px;margin:auto"><h1>${htmlEscape(outcome)}</h1><table style="width:100%;border-collapse:collapse">${rowHtml}</table><p>${htmlEscape(documentNote)}</p><p style="margin-top:24px">${htmlEscape(merchant.legalName)} · PIB ${htmlEscape(merchant.pib)} · ${htmlEscape(merchant.address)}</p></div>`,
  };
}

export function smtpTransportOptions(env = process.env) {
  const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM'];
  if (required.some((name) => typeof env[name] !== 'string' || env[name].length === 0)) {
    throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
  }
  const port = Number(env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !['true', 'false'].includes(env.SMTP_SECURE)) {
    throw new Error('EMAIL_PROVIDER_INVALID_CONFIGURATION');
  }
  return {
    host: env.SMTP_HOST,
    port,
    secure: env.SMTP_SECURE === 'true',
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    dnsTimeout: 10_000,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  };
}

export async function verifySmtpConnection(env = process.env, nodemailerImpl = nodemailer) {
  const transport = nodemailerImpl.createTransport(smtpTransportOptions(env));
  try {
    return await transport.verify();
  } finally {
    transport.close?.();
  }
}

// A lost connection during DATA or while awaiting its final reply cannot prove
// that the provider rejected the message. Preserve only a safe classification;
// provider responses can contain recipients and must not escape this adapter.
export function isSmtpDeliveryUncertain(error) {
  const responseCode = Number(error?.responseCode);
  if (Number.isInteger(responseCode) && responseCode >= 400 && responseCode <= 599) return false;
  const code = String(error?.code || '').toUpperCase();
  if (['EDNS', 'EAUTH', 'ENOAUTH', 'EOAUTH2', 'ECONFIG', 'EENVELOPE', 'EMAXRECIPIENTS',
    'EFILEACCESS', 'EURLACCESS', 'EFETCH', 'ERR_ACCESS_DENIED', 'ETLS'].includes(code)) return false;
  const command = String(error?.command || '').trim().toUpperCase();
  if (/^(CONN|EHLO|HELO|STARTTLS|API)$/.test(command)
    || /^(AUTH|MAIL|RCPT)(?:\s|$)/.test(command)) return false;
  return true;
}

export async function sendTransactionalEmail(message, env = process.env, nodemailerImpl = nodemailer) {
  const transport = nodemailerImpl.createTransport(smtpTransportOptions(env));
  try {
    return await transport.sendMail({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      ...(message.attachments ? { attachments: message.attachments } : {}),
      ...(message.messageId ? { messageId: message.messageId } : {}),
    });
  } catch (error) {
    const safeError = new Error('PAYMENT_CONFIRMATION_EMAIL_FAILED');
    safeError.deliveryUncertain = isSmtpDeliveryUncertain(error);
    throw safeError;
  } finally {
    transport.close?.();
  }
}
