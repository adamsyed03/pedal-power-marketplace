import { verifyCaptcha } from '../_lib/captcha.mjs';
import { calculateCartTotal, calculatePreorderTotal } from '../_lib/catalog.mjs';
import { applyPromotion, isSingleUsePromotion, singleUsePromotionOrderId } from '../_lib/promotions.mjs';
import { assertPreorderPaymentOpen, createOrderId, orderPaymentSummary } from '../_lib/order.mjs';
import { createLookupToken, hashLookupToken, rateLimit, requestIp } from '../_lib/security.mjs';
import { findOrderByIdempotency, insertOrder, patchOrder } from '../_lib/supabase.mjs';
import { validateCheckout } from '../_lib/validation.mjs';
import { offeredInstallments, resolveDeliveryFee } from '../_lib/delivery.mjs';
import { applyGamePrizeToDelivery, attachGamePrize } from '../_lib/game-prize.mjs';
import { isNestPayConfigured } from '../_lib/nestpay.mjs';
import { preorderRetryMatches } from '../_lib/preorder-contract.mjs';

const cardPageUrl = (orderId: string, token: string) =>
  `/payment/card?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(token)}`;

export default async function handler(request: any, response: any) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' });

  const ip = requestIp(request);
  const limited = rateLimit(`create:${ip}`, { limit: 8, windowMs: 10 * 60_000 });
  if (!limited.allowed) {
    response.setHeader('Retry-After', String(limited.retryAfter));
    return response.status(429).json({ error: 'Previše pokušaja. Pokušajte kasnije.' });
  }

  const idempotencyKey = String(request.headers?.['idempotency-key'] || '');
  if (!/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) return response.status(400).json({ error: 'Nedostaje bezbedan ključ zahteva.' });

  let requestedPromoCode: string | null = null;
  try {
    // Validate the request before touching infrastructure so a missing CAPTCHA
    // is always reported as a client error rather than an unrelated database
    // availability failure. Existing idempotent orders are still looked up
    // before Siteverify so a one-time token is never consumed twice on retry.
    const input = validateCheckout(request.body);
    if (!offeredInstallments().includes(input.installmentCount)) return response.status(400).json({ error: 'Izabrani broj rata nije dostupan.' });
    const paymentConfigured = isNestPayConfigured();
    const existing = await findOrderByIdempotency(idempotencyKey);
    if (existing) {
      // A key must never silently switch a deposit into a full-price purchase
      // (or switch the reserved bike) when a client retries a changed cart.
      const summary = orderPaymentSummary(existing);
      if (summary.purchaseType !== input.purchaseType
        || (input.purchaseType === 'preorder' && (existing.product !== input.items[0].product
          || !preorderRetryMatches(existing, input)))) {
        return response.status(409).json({ error: 'Podaci porudžbine su promenjeni. Osvežite stranicu i pokušajte ponovo.' });
      }
      // The lookup token is stored only as a hash, so a retried create issues a
      // fresh token for the same order. Knowledge of the idempotency key proves
      // the caller created this order.
      if (!['PENDING', '3D_PENDING'].includes(existing.payment_status)) {
        return response.status(200).json({ orderId: existing.order_id, paymentReady: false, message: 'Porudžbina je već obrađena.' });
      }
      assertPreorderPaymentOpen(existing);
      if (!paymentConfigured) {
        return response.status(200).json({
          orderId: existing.order_id,
          paymentReady: false,
          message: 'Plaćanje karticom trenutno nije dostupno.',
        });
      }
      const reissued = createLookupToken();
      await patchOrder(existing.order_id, { lookup_token_hash: hashLookupToken(reissued) }, ['PENDING', '3D_PENDING']);
      return response.status(200).json({
        orderId: existing.order_id, statusToken: reissued, paymentReady: true,
        redirectUrl: cardPageUrl(existing.order_id, reissued),
      });
    }

    const isPreorder = input.purchaseType === 'preorder';
    // Confirm disclosures, delivery and amounts before consuming a one-time
    // CAPTCHA or writing an order. Every accepted fact is snapshotted below.
    const preorderCart = isPreorder ? calculatePreorderTotal(input.items, Date.now(), { input }) : null;
    if (!await verifyCaptcha(input.captchaToken, ip)) return response.status(400).json({ error: 'Bezbednosna provera nije uspela.' });
    const cart = preorderCart ?? applyPromotion(calculateCartTotal(input.items), input.promoCode);
    requestedPromoCode = cart.promoCode;
    // Delivery and the remaining bike balance are agreed before handover;
    // neither amount is collected as part of this reservation payment.
    const delivery = isPreorder
      ? { exact: true, feeRsd: cart.deliveryFeeRsd ?? 0 }
      : applyGamePrizeToDelivery(input.gamePrize, input.deliveryMethod, resolveDeliveryFee(input.deliveryMethod));
    const orderItems = attachGamePrize(cart.items, input.gamePrize);
    const lookupToken = createLookupToken();
    const order = await insertOrder({
      order_id: cart.promoCode && isSingleUsePromotion(cart.promoCode)
        ? singleUsePromotionOrderId(cart.promoCode)
        : createOrderId(),
      product: cart.items[0].product, quantity: cart.totalQuantity,
      unit_price_rsd: cart.items[0].unitPriceRsd, order_items: orderItems, subtotal_rsd: cart.subtotalRsd,
      delivery_fee_rsd: delivery.feeRsd,
      total_rsd: delivery.exact ? cart.subtotalRsd + delivery.feeRsd : null,
      customer_name: `${input.firstName} ${input.lastName}`, email: input.email,
      phone: input.phone, street: input.street, city: input.city, postal_code: input.postalCode,
      delivery_method: input.deliveryMethod, installment_count: input.installmentCount,
      payment_status: 'PENDING', idempotency_key: idempotencyKey,
      lookup_token_hash: hashLookupToken(lookupToken),
      terms_accepted_at: isPreorder ? cart.items[0].preorder.contract.acceptedAt : new Date().toISOString(),
      terms_version: isPreorder ? cart.items[0].preorder.contract.terms.version : '2026-07-30',
    });
    if (!delivery.exact || order.total_rsd == null) {
      return response.status(201).json({
        orderId: order.order_id, statusToken: lookupToken, paymentReady: false,
        message: 'Porudžbina je sačuvana. Trošak dostave mora biti potvrđen pre plaćanja.',
      });
    }
    if (!paymentConfigured) {
      return response.status(201).json({
        orderId: order.order_id,
        statusToken: lookupToken,
        paymentReady: false,
        message: 'Porudžbina je sačuvana. Plaćanje karticom trenutno nije dostupno.',
      });
    }
    return response.status(201).json({
      orderId: order.order_id, statusToken: lookupToken, paymentReady: true,
      redirectUrl: cardPageUrl(order.order_id, lookupToken),
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'PREORDER_POLICY_BLOCKED' || code === 'PREORDER_DELIVERY_DATE_PAST') return response.status(503).json({ error: 'Prednarudžbine još nisu otvorene. Datum isporuke i potpuni uslovi moraju biti potvrđeni.', blockers: (error as any).blockers ?? ['DELIVERY_DATE_PAST'] });
    if (code === 'PREORDER_CLOSED') return response.status(410).json({ error: 'Prednarudžbine su završene 20. januara 2027. Kontaktirajte Pogon tim.' });
    if (code === 'INVALID_CAPTCHA') return response.status(400).json({ error: 'Bezbednosna provera je obavezna.' });
    if (code === 'INVALID_PROMO_CODE') return response.status(400).json({ error: 'Kod za popust nije važeći.' });
    if (code === 'PROMO_NOT_APPLICABLE') return response.status(400).json({ error: 'Kod za popust ne važi za proizvode u korpi.' });
    if (code === 'DISCOUNT_ALREADY_APPLIED') return response.status(400).json({ error: 'Popusti se ne mogu kombinovati.' });
    if (code === 'PRODUCT_UNAVAILABLE') return response.status(409).json({ error: 'Izabrani model trenutno nije na stanju.' });
    if (code === 'ORDER_DATABASE_ERROR_409' && requestedPromoCode === 'MILEBANJA') {
      return response.status(409).json({ error: 'Kod MILEBANJA je već iskorišćen.' });
    }
    if (code === 'INVALID_CHECKOUT' || code.startsWith('INVALID_')) return response.status(400).json({ error: 'Proverite podatke porudžbine.' });
    if (code === 'CAPTCHA_NOT_CONFIGURED' || code === 'CAPTCHA_SERVICE_UNAVAILABLE') {
      return response.status(503).json({ error: 'Bezbednosna provera trenutno nije dostupna.' });
    }
    return response.status(503).json({ error: 'Porudžbinu trenutno nije moguće sačuvati.' });
  }
}
