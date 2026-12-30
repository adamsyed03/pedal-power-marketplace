import { PREORDER_LEGAL } from './preorder-legal.mjs';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
};
const localized = (sr, en, ru) => ({ sr, en, ru });
const model = (mainFeatures) => ({
  latestDeliveryDate: '2027-02-01', deliveryConfirmed: false, mainFeatures,
  verifiedPreviousPrice: { verified: false, amountRsd: null, evidenceRef: null },
});

// Public facts only. The server imports this same policy and refuses to take
// a new payment until each TODO has been confirmed by the business/lawyer.
export const PREORDER_POLICY = deepFreeze({
  version: 'sr-preorder-policy-2026-12-30-draft-1', timeZone: 'Europe/Belgrade', depositPercent: 10,
  seller: {
    legalName: 'POGON MOBILITY DOO', address: 'Temišvarska 25B, Beograd',
    email: 'pogonmobility@gmail.com', phone: '+381 63 15 05 003', pib: '115472260',
    registrationNumber: '22162721', mb: '22162721', website: 'https://ridepogon.com', confirmed: false,
    activity: 'Nespecijalizovana trgovina na veliko', activityCode: '4690',
  },
  termsVersion: PREORDER_LEGAL.version, withdrawalVersion: PREORDER_LEGAL.withdrawalVersion,
  legalApproved: false,
  withdrawalForm: {
    verified: false, version: 'official-2022-current-validity-pending-review',
    url: '/legal/obrazac-za-odustanak.pdf',
    sha256: '488e208726a7aade14818e16cf6f8a8db5fbc1201bc378df1f2978b6a35ac256',
  },
  shipping: { confirmed: false, feeRsd: null, chargeWhen: null, termsText: localized(
    'TODO: Pogon mora potvrditi cenu i uslove dostave pre otvaranja prednarudžbina.',
    'TODO: Pogon must confirm delivery charges and terms before preorders open.',
    'TODO: Pogon должен подтвердить стоимость и условия доставки до открытия предзаказа.') },
  balancePayment: { confirmed: false, when: null, how: null, termsText: localized(
    'TODO: Pogon mora potvrditi kada i kako se plaća preostalih 90%.',
    'TODO: Pogon must confirm when and how the remaining 90% is paid.',
    'TODO: Pogon должен подтвердить срок и способ оплаты оставшихся 90%.') },
  returnCostRule: { confirmed: false, payer: null, text: localized(
    'TODO: Pravno potvrditi ko snosi trošak vraćanja i da li Pogon mora preuzeti bicikl.',
    'TODO: Confirm legally who pays return costs and whether Pogon must collect the bike.',
    'TODO: Юрист должен подтвердить, кто оплачивает возврат и обязан ли Pogon забрать велосипед.') },
  models: {
    cargo: model([
      localized('Motor 48 V, 250 W; asistencija do 25 km/h', '48 V, 250 W motor; assistance up to 25 km/h', 'Мотор 48 В, 250 Вт; поддержка до 25 км/ч'),
      localized('Jedna Samsung baterija 840 Wh', 'One Samsung 840 Wh battery', 'Один аккумулятор Samsung 840 Вт·ч'),
      localized('Gume 20 × 4,0 inča; nosivost 130 kg', '20 × 4.0-inch tyres; maximum load 130 kg', 'Шины 20 × 4,0 дюйма; нагрузка до 130 кг'),
    ]),
    core: model([
      localized('Motor 48 V, 250 W; asistencija do 25 km/h', '48 V, 250 W motor; assistance up to 25 km/h', 'Мотор 48 В, 250 Вт; поддержка до 25 км/ч'),
      localized('Jedna Samsung baterija 840 Wh', 'One Samsung 840 Wh battery', 'Один аккумулятор Samsung 840 Вт·ч'),
      localized('Sklopivi ram; točkovi 20 inča; nosivost 130 kg', 'Folding frame; 20-inch wheels; maximum load 130 kg', 'Складная рама; колёса 20 дюймов; нагрузка до 130 кг'),
    ]),
    glide: model([
      localized('Motor 48 V, 250 W; asistencija do 25 km/h', '48 V, 250 W motor; assistance up to 25 km/h', 'Мотор 48 В, 250 Вт; поддержка до 25 км/ч'),
      localized('Samsung baterija 48 V 25 Ah, 1200 Wh', 'Samsung 48 V 25 Ah, 1200 Wh battery', 'Аккумулятор Samsung 48 В 25 А·ч, 1200 Вт·ч'),
      localized('Točkovi 26 inča; nosivost 150 kg', '26-inch wheels; maximum load 150 kg', 'Колёса 26 дюймов; нагрузка до 150 кг'),
    ]),
  },
});

const messages = {
  INVALID_MODEL: localized('Model nije dostupan za prednarudžbinu.', 'This model is unavailable for preorder.', 'Эта модель недоступна для предзаказа.'),
  DELIVERY_DATE_MISSING: localized('Datum isporuke još nije utvrđen.', 'The delivery date has not been set.', 'Дата доставки ещё не определена.'),
  DELIVERY_DATE_UNCONFIRMED: localized('Planirani datum isporuke još nije potvrđen.', 'The planned delivery date is not confirmed.', 'Плановая дата доставки ещё не подтверждена.'),
  DELIVERY_DATE_PAST: localized('Potvrđeni rok isporuke je prošao.', 'The confirmed delivery deadline has passed.', 'Подтверждённый срок доставки прошёл.'),
  SELLER_UNCONFIRMED: localized('Podaci o prodavcu čekaju potvrdu.', 'Seller details await confirmation.', 'Данные продавца ожидают подтверждения.'),
  LEGAL_REVIEW_REQUIRED: localized('Uslovi i obaveštenje o odustanku čekaju pravnu proveru.', 'The terms and withdrawal notice await legal review.', 'Условия и уведомление об отказе ожидают проверки юристом.'),
  WITHDRAWAL_FORM_UNVERIFIED: localized('Zvanični obrazac za odustanak još nije potvrđen.', 'The official withdrawal form is not yet verified.', 'Официальный бланк отказа ещё не подтверждён.'),
  SHIPPING_UNCONFIRMED: localized('Cena i uslovi dostave čekaju potvrdu.', 'Delivery charges and terms await confirmation.', 'Стоимость и условия доставки ожидают подтверждения.'),
  BALANCE_PAYMENT_UNCONFIRMED: localized('Rok i način plaćanja ostatka cene čekaju potvrdu.', 'The timing and method of the balance payment await confirmation.', 'Срок и способ оплаты остатка ожидают подтверждения.'),
  RETURN_COST_UNCONFIRMED: localized('Pravila troškova vraćanja čekaju pravnu potvrdu.', 'Return-cost rules await legal confirmation.', 'Правила оплаты возврата ожидают подтверждения юристом.'),
  INVALID_POLICY: localized('Prednarudžbine trenutno nisu dostupne.', 'Preorders are currently unavailable.', 'Предзаказ сейчас недоступен.'),
  PRODUCT_FEATURES_MISSING: localized('Glavna svojstva proizvoda čekaju potvrdu.', 'The main product features await confirmation.', 'Основные характеристики товара ожидают подтверждения.'),
};
export const preorderBlockerMessage = (code, language = 'sr') => (messages[code] ?? messages.INVALID_POLICY)[language] ?? messages.INVALID_POLICY.sr;
export const blockerMessage = preorderBlockerMessage;

export function isCalendarDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(`${value}T00:00:00.000Z`))
    && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
}
export function belgradeCalendarDate(now = Date.now()) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const hasLocalizedText = (value) => ['sr', 'en', 'ru'].every((language) => typeof value?.[language] === 'string' && value[language].trim().length > 0 && !/TODO/i.test(value[language]));

export function getPreorderPolicy(productKey, now = Date.now(), policy = PREORDER_POLICY) {
  const selected = policy.models?.[productKey];
  const blockers = [];
  const today = belgradeCalendarDate(now);
  if (!selected) blockers.push('INVALID_MODEL');
  if (!Array.isArray(selected?.mainFeatures) || !selected.mainFeatures.length || !selected.mainFeatures.every(hasLocalizedText)) blockers.push('PRODUCT_FEATURES_MISSING');
  if (!isCalendarDate(selected?.latestDeliveryDate)) blockers.push('DELIVERY_DATE_MISSING');
  else {
    if (selected.deliveryConfirmed !== true) blockers.push('DELIVERY_DATE_UNCONFIRMED');
    if (!today || selected.latestDeliveryDate < today) blockers.push('DELIVERY_DATE_PAST');
  }
  if (policy.seller?.confirmed !== true || !['legalName', 'address', 'email', 'phone', 'pib', 'registrationNumber'].every((key) => typeof policy.seller[key] === 'string' && policy.seller[key].trim())) blockers.push('SELLER_UNCONFIRMED');
  if (policy.legalApproved !== true || !policy.termsVersion || !policy.withdrawalVersion) blockers.push('LEGAL_REVIEW_REQUIRED');
  if (policy.withdrawalForm?.verified !== true || !policy.withdrawalForm.version || !/^\/legal\/[A-Za-z0-9._-]+\.pdf$/.test(policy.withdrawalForm.url ?? '') || !/^[a-f0-9]{64}$/.test(policy.withdrawalForm.sha256 ?? '')) blockers.push('WITHDRAWAL_FORM_UNVERIFIED');
  if (policy.shipping?.confirmed !== true || !Number.isSafeInteger(policy.shipping.feeRsd) || policy.shipping.feeRsd < 0 || !['advance', 'balance'].includes(policy.shipping.chargeWhen) || !hasLocalizedText(policy.shipping.termsText)) blockers.push('SHIPPING_UNCONFIRMED');
  if (policy.balancePayment?.confirmed !== true || !policy.balancePayment.when || !policy.balancePayment.how || !hasLocalizedText(policy.balancePayment.termsText)) blockers.push('BALANCE_PAYMENT_UNCONFIRMED');
  if (policy.returnCostRule?.confirmed !== true || !policy.returnCostRule.payer || !hasLocalizedText(policy.returnCostRule.text)) blockers.push('RETURN_COST_UNCONFIRMED');
  if (policy.depositPercent !== 10 || policy.timeZone !== 'Europe/Belgrade') blockers.push('INVALID_POLICY');
  const previous = selected?.verifiedPreviousPrice;
  return {
    allowed: blockers.length === 0, blockers, reason: blockers[0] ?? null,
    policyVersion: policy.version, latestDeliveryDate: selected?.latestDeliveryDate ?? null,
    deliveryConfirmed: selected?.deliveryConfirmed === true, timeZone: policy.timeZone,
    depositPercent: policy.depositPercent, seller: policy.seller, mainFeatures: selected?.mainFeatures ?? [],
    shipping: policy.shipping, balancePayment: policy.balancePayment, returnCostRule: policy.returnCostRule,
    termsVersion: policy.termsVersion, withdrawalVersion: policy.withdrawalVersion,
    legalApproved: policy.legalApproved === true, withdrawalFormVerified: policy.withdrawalForm?.verified === true,
    withdrawalForm: policy.withdrawalForm,
    canAdvertiseDiscount: previous?.verified === true && Number.isSafeInteger(previous.amountRsd) && previous.amountRsd > 0 && Boolean(previous.evidenceRef),
    verifiedPreviousPrice: previous,
  };
}
export const getPreorderEligibility = getPreorderPolicy;
