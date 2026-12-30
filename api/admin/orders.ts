import { listPaidOrders, verifyAdminAccessToken } from '../_lib/admin-orders.mjs';
import { rateLimit, requestIp } from '../_lib/security.mjs';
import { completeFiscalTask, completeWorkflowReview, listPreorderWorkflow, recordPreorderEvent } from '../_lib/preorder-workflow.mjs';
import { runPreorderWorker } from '../_lib/preorder-worker.mjs';

const bearerToken = (request: any) => {
  const authorization = String(request.headers?.authorization || '');
  return authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
};

export default async function handler(request: any, response: any) {
  response.setHeader('Cache-Control', 'private, no-store, max-age=0');
  response.setHeader('Vary', 'Authorization');
  if (!['GET','POST'].includes(request.method)) return response.status(405).json({ error: 'Method not allowed.' });
  if (!rateLimit(`admin-orders:${requestIp(request)}`, { limit: 60, windowMs: 10 * 60_000 }).allowed) {
    return response.status(429).json({ error: 'Previše zahteva.' });
  }

  try {
    const token = bearerToken(request);
    if (request.method === 'GET' && request.query?.action === 'retry' && request.query?.scheduled === '1') {
      if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return response.status(401).json({ error: 'Cron authorization required.' });
      return response.status(200).json(await runPreorderWorker());
    }
    if (!await verifyAdminAccessToken(token)) return response.status(401).json({ error: 'Admin prijava je potrebna.' });
    if (request.method === 'POST') {
      let body = request.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return response.status(400).json({ error: 'Neispravan zahtev.' }); } }
      if (body?.action === 'retry') return response.status(200).json(await runPreorderWorker());
      if (body?.action === 'receipt') return response.status(200).json({ task: await completeFiscalTask(body) });
      if (body?.action === 'complete-review') return response.status(200).json({ task: await completeWorkflowReview(body) });
      if (body?.action === 'event') return response.status(200).json(await recordPreorderEvent(body));
      return response.status(400).json({ error: 'Nepoznata radnja.' });
    }
    if (request.query?.action === 'workflow') return response.status(200).json(await listPreorderWorkflow());
    const orders = await listPaidOrders();
    return response.status(200).json({ orders: orders.map((order: any) => ({
      orderId: order.order_id,
      createdAt: order.created_at,
      customerName: order.customer_name,
      email: order.email,
      phone: order.phone,
      street: order.street,
      city: order.city,
      postalCode: order.postal_code,
      deliveryMethod: order.delivery_method,
      installmentCount: order.installment_count,
      status: order.payment_status,
      product: order.product,
      quantity: order.quantity,
      unitPriceRsd: order.unit_price_rsd,
      subtotalRsd: order.subtotal_rsd,
      deliveryFeeRsd: order.delivery_fee_rsd,
      totalRsd: order.total_rsd,
      items: Array.isArray(order.order_items) ? order.order_items : [],
      transactionId: order.nestpay_transaction_id || null,
      transactionDate: order.transaction_date || null,
    })) });
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (/^(INVALID_|FISCAL_EMAIL_CONSENT_REQUIRED|ORDER_NOT_PAID|ADVANCE_RECEIPT_REQUIRED|REFUND_EVIDENCE_REQUIRED|BUYER_AGREEMENT_REQUIRED|TERMINATION_CONFIRMATION_REQUIRED|RECEIPT_DELIVERY_CONFIRMATION_REQUIRED)/.test(code)) {
      return response.status(400).json({ error: code });
    }
    return response.status(503).json({ error: 'Plaćene porudžbine trenutno nisu dostupne.' });
  }
}
