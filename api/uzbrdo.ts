import { verifyAdminAccessToken } from './_lib/admin-orders.mjs';
import { rateLimit, requestIp } from './_lib/security.mjs';
import { getPlayStats, recordPlayStart } from './_lib/uzbrdo.mjs';

const bearerToken = (request: any) => {
  const authorization = String(request.headers?.authorization || '');
  return authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
};

async function stats(request: any, response: any) {
  response.setHeader('Cache-Control', 'private, no-store, max-age=0');
  response.setHeader('Vary', 'Authorization');
  if (request.method !== 'GET') return response.status(405).json({ error: 'Method not allowed.' });
  if (!rateLimit(`admin-uzbrdo:${requestIp(request)}`, { limit: 60, windowMs: 10 * 60_000 }).allowed) {
    return response.status(429).json({ error: 'Previše zahteva.' });
  }

  try {
    if (!await verifyAdminAccessToken(bearerToken(request))) return response.status(401).json({ error: 'Admin prijava je potrebna.' });
    return response.status(200).json(await getPlayStats());
  } catch {
    return response.status(503).json({ error: 'Uzbrdo statistika trenutno nije dostupna.' });
  }
}

async function play(request: any, response: any) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' });
  if (!rateLimit(`uzbrdo-play:${requestIp(request)}`, { limit: 30, windowMs: 60 * 60_000 }).allowed) {
    return response.status(429).json({ error: 'Previše zahteva.' });
  }

  try {
    const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body;
    await recordPlayStart(body);
    return response.status(202).json({ recorded: true });
  } catch (cause) {
    if (cause instanceof Error && (cause.message === 'INVALID_UZBRDO_PLAY' || cause instanceof SyntaxError)) {
      return response.status(400).json({ error: 'Neispravan događaj igre.' });
    }
    return response.status(503).json({ error: 'Statistika igre trenutno nije dostupna.' });
  }
}

// Both public URLs are rewritten here to stay within the deployment's function limit.
export default async function handler(request: any, response: any) {
  if (request.query?.action === 'stats') return stats(request, response);
  if (request.query?.action === 'play') return play(request, response);
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  return response.status(404).json({ error: 'Not found.' });
}
