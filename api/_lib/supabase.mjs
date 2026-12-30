import { randomUUID } from 'node:crypto';

const CONFIRMATION_RETRY_COLUMNS = [
  'confirmation_email_status', 'confirmation_email_next_attempt_at',
  'confirmation_email_final_failed_at', 'confirmation_email_last_error_code',
];

export function isMissingConfirmationRetrySchema(error) {
  return ['42703', 'PGRST204'].includes(error?.databaseCode)
    && CONFIRMATION_RETRY_COLUMNS.includes(error?.missingColumn);
}

async function confirmationSchemaRequest(modern, legacy, allowLegacy = true) {
  try { return await modern(); }
  catch (error) {
    if (!allowLegacy || !isMissingConfirmationRetrySchema(error)) throw error;
    return legacy();
  }
}

function config(env = process.env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('ORDER_DATABASE_NOT_CONFIGURED');
  return { url: env.SUPABASE_URL.replace(/\/$/, ''), key: env.SUPABASE_SERVICE_ROLE_KEY };
}

export async function dbRequest(path, init = {}, env = process.env, fetchImpl = fetch) {
  const { url, key } = config(env);
  const response = await fetchImpl(`${url}/rest/v1/${path}`, {
    signal: AbortSignal.timeout(10_000),
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) {
    const error = new Error(`ORDER_DATABASE_ERROR_${response.status}`);
    // Preserve only known schema identifiers. PostgREST details, hints and
    // other payload text can contain customer data and never escape here.
    let body;
    try { body = await response.json(); } catch { body = null; }
    if (typeof body?.code === 'string' && /^[A-Z0-9]{1,16}$/.test(body.code)) error.databaseCode = body.code;
    if (['42703', 'PGRST204'].includes(error.databaseCode) && typeof body?.message === 'string') {
      const column = CONFIRMATION_RETRY_COLUMNS.find((name) => new RegExp(`\\b${name}\\b`).test(body.message));
      if (column) error.missingColumn = column;
    }
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

export async function insertOrder(order, env, fetchImpl = fetch) {
  const rows = await dbRequest('orders', {
    method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(order),
  }, env, fetchImpl);
  return rows[0];
}

export async function findOrderById(orderId, env) {
  const rows = await dbRequest(`orders?order_id=eq.${encodeURIComponent(orderId)}&limit=1`, {}, env);
  return rows[0] || null;
}

export async function findOrderByIdempotency(idempotencyKey, env) {
  const rows = await dbRequest(`orders?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&limit=1`, {}, env);
  return rows[0] || null;
}

export async function findOrderByLookup(orderId, lookupTokenHash, env) {
  const rows = await dbRequest(`orders?order_id=eq.${encodeURIComponent(orderId)}&lookup_token_hash=eq.${encodeURIComponent(lookupTokenHash)}&limit=1`, {}, env);
  return rows[0] || null;
}

export async function patchOrder(orderId, changes, expectedStatuses, env) {
  const statusFilter = expectedStatuses?.length ? `&payment_status=in.(${expectedStatuses.join(',')})` : '';
  const rows = await dbRequest(`orders?order_id=eq.${encodeURIComponent(orderId)}${statusFilter}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ ...changes, updated_at: new Date().toISOString() }),
  }, env);
  return rows[0] || null;
}

// Atomically claims one final-state confirmation. The database predicate means
// replayed or concurrent callbacks cannot both obtain a send claim.
export async function claimConfirmationEmail(order, env) {
  if (order?.payment_status !== 'PAID' || Number(order.confirmation_email_attempts || 0) >= 5
    || order.confirmation_email_final_failed_at
    || (order.confirmation_email_next_attempt_at && Date.parse(order.confirmation_email_next_attempt_at) > Date.now())) return null;
  const claimToken = randomUUID();
  const basePath = `orders?order_id=eq.${encodeURIComponent(order.order_id)}`
    + `&payment_status=eq.${encodeURIComponent(order.payment_status)}`
    + '&confirmation_email_sent_at=is.null&confirmation_email_claim_token=is.null&confirmation_email_attempts=lt.5'
    + `&confirmation_email_attempts=eq.${Number(order.confirmation_email_attempts || 0)}`;
  const body = {
    confirmation_email_claim_token: claimToken,
    confirmation_email_claimed_at: new Date().toISOString(),
    confirmation_email_attempts: Number(order.confirmation_email_attempts || 0) + 1,
    updated_at: new Date().toISOString(),
  };
  const write = (changes) => ({
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify(changes),
  });
  const isV3 = Array.isArray(order.order_items) && order.order_items.some((item) => item?.preorder?.version === 3);
  const rows = await confirmationSchemaRequest(
    () => dbRequest(basePath + '&confirmation_email_final_failed_at=is.null'
      + `&or=(confirmation_email_next_attempt_at.is.null,confirmation_email_next_attempt_at.lte.${encodeURIComponent(new Date().toISOString())})`,
      write({ ...body, confirmation_email_status: 'SENDING' }), env),
    // Old ordinary/v1/v2 orders retain the original database send lock. A v3
    // purchase must never silently lose its new outbox/schema safeguards.
    () => dbRequest(basePath, write(body), env),
    !isV3,
  );
  return rows[0] ? { order: rows[0], claimToken } : null;
}

export async function completeConfirmationEmail(orderId, claimToken, env) {
  const path = `orders?order_id=eq.${encodeURIComponent(orderId)}`
    + `&confirmation_email_claim_token=eq.${encodeURIComponent(claimToken)}&confirmation_email_sent_at=is.null`;
  const body = {
    confirmation_email_sent_at: new Date().toISOString(), confirmation_email_claim_token: null,
    confirmation_email_claimed_at: null, updated_at: new Date().toISOString(),
  };
  const write = (changes) => ({ method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(changes) });
  const rows = await confirmationSchemaRequest(
    () => dbRequest(path, write({ ...body, confirmation_email_status: 'SENT',
      confirmation_email_next_attempt_at: null, confirmation_email_last_error_code: null }), env),
    () => dbRequest(path, write(body), env),
  );
  return rows[0] || null;
}

export async function releaseConfirmationEmail(orderId, claimToken, env) {
  const rows = await dbRequest(
    `orders?order_id=eq.${encodeURIComponent(orderId)}`
      + `&confirmation_email_claim_token=eq.${encodeURIComponent(claimToken)}`
      + '&confirmation_email_sent_at=is.null',
    {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        confirmation_email_claim_token: null,
        confirmation_email_claimed_at: null,
        updated_at: new Date().toISOString(),
      }),
    }, env,
  );
  return rows[0] || null;
}

export async function failConfirmationEmail(orderId, claimToken, failure, env) {
  const rows = await confirmationSchemaRequest(() => dbRequest(
    `orders?order_id=eq.${encodeURIComponent(orderId)}`
      + `&confirmation_email_claim_token=eq.${encodeURIComponent(claimToken)}&confirmation_email_sent_at=is.null`,
    { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({
      confirmation_email_claim_token: null, confirmation_email_claimed_at: null,
      confirmation_email_status: failure.finalFailedAt ? 'FAILED' : 'RETRY',
      confirmation_email_next_attempt_at: failure.nextAttemptAt || null,
      confirmation_email_final_failed_at: failure.finalFailedAt || null,
      confirmation_email_last_error_code: failure.lastErrorCode || 'CONFIRMATION_SEND_FAILED',
      updated_at: new Date().toISOString(),
    }) }, env,
  ), async () => {
    // Before the additive migration, only the original attempt count and send
    // claim exist. Release a definitely failed send without inventing stored
    // retry dates; the five-attempt cap remains enforced by the claim.
    const released = await releaseConfirmationEmail(orderId, claimToken, env);
    return released ? [released] : [];
  });
  return rows[0] || null;
}

export async function listDueConfirmations(env, fetchImpl = fetch) {
  const path = 'orders?select=*&payment_status=eq.PAID&confirmation_email_sent_at=is.null'
    + '&confirmation_email_claim_token=is.null&confirmation_email_attempts=lt.5';
  const order = '&order=created_at.asc&limit=25';
  return confirmationSchemaRequest(
    () => dbRequest(path + '&confirmation_email_final_failed_at=is.null'
      + `&or=(confirmation_email_next_attempt_at.is.null,confirmation_email_next_attempt_at.lte.${encodeURIComponent(new Date().toISOString())})`
      + order, {}, env, fetchImpl),
    () => dbRequest(path + order, {}, env, fetchImpl),
  );
}
