import { createHash } from 'node:crypto';
import { dbRequest } from './supabase.mjs';

const GAME_TIME_ZONE = 'Europe/Belgrade';
const VISITOR_ID = /^[A-Za-z0-9._:-]{8,128}$/;

export function belgradeDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: GAME_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function normalizePlayStart(input, now = new Date()) {
  const visitorId = typeof input?.visitorId === 'string' ? input.visitorId.trim() : '';
  const rideDate = typeof input?.rideDate === 'string' ? input.rideDate : '';
  const rideNumber = Number(input?.rideNumber);

  if (!VISITOR_ID.test(visitorId)
    || rideDate !== belgradeDay(now)
    || !Number.isSafeInteger(rideNumber)
    || rideNumber < 1
    || rideNumber > 999999) {
    throw new Error('INVALID_UZBRDO_PLAY');
  }

  return {
    visitor_hash: createHash('sha256').update(`uzbrdo:${visitorId}`).digest('hex'),
    ride_date: rideDate,
    ride_number: rideNumber,
  };
}

export async function recordPlayStart(input, env = process.env, fetchImpl = fetch, now = new Date()) {
  const play = normalizePlayStart(input, now);
  await dbRequest('uzbrdo_plays?on_conflict=visitor_hash,ride_date', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
    body: JSON.stringify(play),
  }, env, fetchImpl);
  return play;
}

const countValue = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
};

export async function getPlayStats(env = process.env, fetchImpl = fetch, now = new Date()) {
  const rows = await dbRequest('uzbrdo_play_stats?select=played_today,played_total&limit=1', {}, env, fetchImpl);
  const row = rows?.[0] || {};
  return {
    date: belgradeDay(now),
    playedToday: countValue(row.played_today),
    playedTotal: countValue(row.played_total),
  };
}
