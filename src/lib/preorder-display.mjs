const dateLabel = (value, language) => new Intl.DateTimeFormat(language === 'sr' ? 'sr-Latn-RS' : language, { timeZone: 'Europe/Belgrade', dateStyle: 'long' }).format(new Date(`${value}T12:00:00Z`));
const amountLabel = (value, language) => `${new Intl.NumberFormat(language === 'sr' ? 'sr-RS' : language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} RSD`;
const copy = {
  sr: {
    pickup: (date) => `Spremno za lično preuzimanje od ${date}, uz unapred potvrđen termin.`,
    dispatch: (date) => `Slanje kurirskom službom: ${date}. Datum slanja nije datum prijema pošiljke.`,
    receipt: (date) => `Isporuka najkasnije do ${date}.`, receiptUnknown: 'Najkasniji datum prijema pošiljke još nije potvrđen.',
    shipping: (amount) => `Kurirska dostava na teritoriji Srbije: ${amount}.`,
    shippingAdvance: 'Dostava se plaća uz avans.', shippingBalance: 'Dostava se plaća uz ostatak cene.', shippingUnknown: 'Trenutak plaćanja dostave još nije potvrđen.',
    bank: (percent, account) => `Preostalih ${percent}% plaća se bankarskim prenosom u ${account.currency}: ${account.beneficiary}, ${account.bankName}, račun ${account.accountNumber}.`,
    dueUnknown: 'Rok dospeća i instrukcije za povezivanje uplate sa porudžbinom još nisu potvrđeni.',
  },
  en: {
    pickup: (date) => `Ready for collection from ${date}, by confirmed appointment.`,
    dispatch: (date) => `Courier dispatch: ${date}. Dispatch is separate from receipt of the parcel.`,
    receipt: (date) => `Delivery no later than ${date}.`, receiptUnknown: 'The latest date of receipt has not yet been confirmed.',
    shipping: (amount) => `Courier delivery throughout Serbia: ${amount}.`,
    shippingAdvance: 'Shipping is paid with the advance.', shippingBalance: 'Shipping is paid with the balance.', shippingUnknown: 'The timing of the shipping payment has not yet been confirmed.',
    bank: (percent, account) => `Pay the remaining ${percent}% by ${account.currency} bank transfer to ${account.beneficiary}, ${account.bankName}, account ${account.accountNumber}.`,
    dueUnknown: 'The due date and instructions for matching the transfer to the order have not yet been confirmed.',
  },
  ru: {
    pickup: (date) => `Готов к самовывозу с ${date}, по предварительно согласованному времени.`,
    dispatch: (date) => `Отправка курьером: ${date}. Дата отправки отличается от даты получения посылки.`,
    receipt: (date) => `Доставка не позднее ${date}.`, receiptUnknown: 'Крайняя дата получения посылки ещё не подтверждена.',
    shipping: (amount) => `Курьерская доставка по Сербии: ${amount}.`,
    shippingAdvance: 'Доставка оплачивается вместе с авансом.', shippingBalance: 'Доставка оплачивается вместе с остатком цены.', shippingUnknown: 'Момент оплаты доставки ещё не подтверждён.',
    bank: (percent, account) => `Оставшиеся ${percent}% оплачиваются банковским переводом в ${account.currency}: ${account.beneficiary}, ${account.bankName}, счёт ${account.accountNumber}.`,
    dueUnknown: 'Срок оплаты и инструкции для сопоставления перевода с заказом ещё не подтверждены.',
  },
};

// Both live quotes and saved contracts use these facts. Never substitute a
// dispatch milestone for the buyer's latest receipt date.
export function preorderKnownFacts(facts, { language = 'sr', deliveryMethod, balancePercent = 90, saved = false } = {}) {
  if (!facts) return [];
  const t = copy[language] ?? copy.sr;
  const fulfillment = facts.fulfillment;
  const method = deliveryMethod ?? fulfillment?.deliveryMethod;
  const lines = [];
  if (method !== 'courier' && fulfillment?.pickupReadyConfirmed === true && fulfillment.pickupReadyDate) lines.push(t.pickup(dateLabel(fulfillment.pickupReadyDate, language)));
  if (method !== 'pickup' && fulfillment) {
    if (fulfillment.dispatchConfirmed === true && fulfillment.dispatchDate) lines.push(t.dispatch(dateLabel(fulfillment.dispatchDate, language)));
    const latest = facts.latestDeliveryDate ?? fulfillment.latestDeliveryDate;
    lines.push(latest && (facts.deliveryConfirmed === true || saved) ? t.receipt(dateLabel(latest, language)) : t.receiptUnknown);
  }
  const shipping = facts.shipping;
  if (method !== 'pickup' && (shipping?.feeConfirmed === true || shipping?.confirmed === true) && Number.isSafeInteger(shipping.feeRsd)) {
    lines.push(t.shipping(amountLabel(shipping.feeRsd, language)));
    lines.push(shipping.chargeWhen === 'advance' ? t.shippingAdvance : shipping.chargeWhen === 'balance' ? t.shippingBalance : t.shippingUnknown);
  }
  const balance = facts.balancePayment;
  const account = balance?.bankAccount;
  if (balance?.how === 'bank_transfer' && account?.confirmed === true && account.beneficiary && account.bankName && account.accountNumber && account.currency) {
    lines.push(t.bank(balancePercent, account));
    if (!balance.when) lines.push(t.dueUnknown);
  }
  return lines;
}
import { getPreorderOffer } from './preorder.mjs';

export function preferredPreorderOffer(productKey, regularPriceRsd, now = Date.now(), policyConfig) {
  const courier = getPreorderOffer(productKey, regularPriceRsd, now, policyConfig, 'courier');
  if (courier.isOpen) return { ...courier, deliveryMethod: 'courier' };
  const pickup = getPreorderOffer(productKey, regularPriceRsd, now, policyConfig, 'pickup');
  return pickup.isOpen ? { ...pickup, deliveryMethod: 'pickup' } : { ...courier, deliveryMethod: 'courier' };
}

