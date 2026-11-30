import { recordPlayStart } from '../_lib/uzbrdo.mjs';
import { rateLimit, requestIp } from '../_lib/security.mjs';

const requestBody = (request: any) => {
  if (typeof request.body === 'string') return JSON.parse(request.body);
  return request.body;
};

export default async function handler(request: any, response: any) {
  response.setHeader('Cache-Control', 'no-store, max-age=0');
  if (request.method !== 'POST') return response.status(405).json({ error: 'Method not allowed.' });
  if (!rateLimit(`uzbrdo-play:${requestIp(request)}`, { limit: 30, windowMs: 60 * 60_000 }).allowed) {
    return response.status(429).json({ error: 'Previše zahteva.' });
  }

  try {
    await recordPlayStart(requestBody(request));
    return response.status(202).json({ recorded: true });
  } catch (cause) {
    if (cause instanceof Error && (cause.message === 'INVALID_UZBRDO_PLAY' || cause instanceof SyntaxError)) {
      return response.status(400).json({ error: 'Neispravan događaj igre.' });
    }
    return response.status(503).json({ error: 'Statistika igre trenutno nije dostupna.' });
  }
}
