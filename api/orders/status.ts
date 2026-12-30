import { hashLookupToken, rateLimit, requestIp } from '../_lib/security.mjs';
import { consumeWithdrawalLimit, normalizeWithdrawalInput, submitWithdrawal } from '../_lib/preorder-withdrawal.mjs';
import { publicMerchantData } from '../_lib/merchant.mjs';
import { findOrderByLookup } from '../_lib/supabase.mjs';
import { orderPaymentSummary } from '../_lib/order.mjs';

export default async function handler(request: any, response: any) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'POST' && request.query?.action === 'withdrawal') {
    if (!rateLimit(`withdrawal:${requestIp(request)}`, { limit: 5, windowMs: 60 * 60_000 }).allowed) return response.status(429).json({ error: 'Previše zahteva. Odustanak možete poslati i elektronskom poštom ili poštom.' });
    try {
      const input = normalizeWithdrawalInput(request.body);
      if (!await consumeWithdrawalLimit(requestIp(request))) return response.status(429).json({ error: 'Previše zahteva. Odustanak možete poslati i elektronskom poštom ili poštom.' });
      return response.status(200).json(await submitWithdrawal(input));
    } catch (error) {
      const invalid = error instanceof Error && error.message === 'INVALID_WITHDRAWAL';
      return response.status(invalid ? 400 : 503).json({ error: invalid ? 'Proverite broj porudžbine, elektronsku adresu i izjavu.' : 'Obrazac trenutno nije dostupan. Odustanak možete poslati elektronskom poštom ili poštom.' });
    }
  }
  if (request.method !== 'GET') return response.status(405).json({ error: 'Method not allowed.' });
  if (!rateLimit(`status:${requestIp(request)}`, { limit: 30, windowMs: 10 * 60_000 }).allowed) return response.status(429).json({ error: 'Previše pokušaja.' });
  const orderId = String(request.query?.orderId || '');
  const token = String(request.query?.token || '');
  if (!/^PGN-\d{4}-[A-F0-9]{16}$/.test(orderId) || token.length < 30) return response.status(404).json({ error: 'Porudžbina nije pronađena.' });
  try {
    const order = await findOrderByLookup(orderId, hashLookupToken(token));
    if (!order) return response.status(404).json({ error: 'Porudžbina nije pronađena.' });
    const summary = orderPaymentSummary(order);
    return response.status(200).json({
      orderId: order.order_id, status: order.payment_status, product: order.product, items: order.order_items,
      quantity: order.quantity, unitPriceRsd: order.unit_price_rsd,
      subtotalRsd: order.subtotal_rsd, totalRsd: order.total_rsd,
      ...summary,
      installmentCount: order.installment_count,
      deliveryMethod: order.delivery_method, deliveryFeeRsd: order.delivery_fee_rsd,
      customer: {
        name: order.customer_name,
        email: order.email,
        address: `${order.street}, ${order.postal_code} ${order.city}`,
        deliveryAddress: summary.contract?.deliveryAddress ?? (order.delivery_method === 'courier'
          ? `${order.street}, ${order.postal_code} ${order.city}`
          : 'Save Maskovica 3, Beograd'),
      },
      merchant: summary.contract?.seller ?? publicMerchantData(),
      attemptedAt: order.callback_received_at || order.updated_at,
      ...(order.payment_status === 'PAID' || order.payment_status === 'DECLINED' ? {
        authCode: order.authorization_code, transactionId: order.nestpay_transaction_id,
        response: order.response, procReturnCode: order.proc_return_code,
        mdStatus: order.md_status, transactionDate: order.transaction_date,
      } : {}),
    });
  } catch {
    return response.status(503).json({ error: 'Status trenutno nije dostupan.' });
  }
}
