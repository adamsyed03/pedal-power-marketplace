// Calendar-day calculations never use the server's local timezone or 24-hour
// durations across DST. Public-holiday dates require accountant review yearly.
export const TIME_ZONE = 'Europe/Belgrade';
export function calendarDate(now = new Date()) {
  const value = new Date(now);
  if (!Number.isFinite(value.getTime())) throw new Error('INVALID_DATE');
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function addCalendarDays(date, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(days)) throw new Error('INVALID_DATE');
  const value = new Date(`${date}T12:00:00Z`);
  if (!Number.isFinite(value.getTime()) || value.toISOString().slice(0, 10) !== date) throw new Error('INVALID_DATE');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export const withdrawalRefundDeadline = receivedAt => addCalendarDays(calendarDate(receivedAt), 14);
export const nonDeliveryRefundDeadline = receivedAt => addCalendarDays(calendarDate(receivedAt), 5);
export const SERBIAN_HOLIDAYS = Object.freeze({
  2026: ['2026-01-01','2026-01-02','2026-01-07','2026-02-15','2026-02-16','2026-02-17','2026-04-10','2026-04-11','2026-04-12','2026-04-13','2026-05-01','2026-05-02','2026-11-11'],
  2027: ['2027-01-01','2027-01-02','2027-01-07','2027-02-15','2027-02-16','2027-04-30','2027-05-01','2027-05-02','2027-05-03','2027-05-04','2027-11-11'],
});
export function nextWorkingDay(now, holidays = SERBIAN_HOLIDAYS) {
  let date = calendarDate(now);
  for (let attempt = 0; attempt < 20; attempt++) {
    date = addCalendarDays(date, 1);
    const year = date.slice(0, 4);
    if (!Array.isArray(holidays[year])) throw new Error('FISCAL_CALENDAR_REVIEW_REQUIRED');
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !holidays[year].includes(date)) return date;
  }
  throw new Error('FISCAL_CALENDAR_REVIEW_REQUIRED');
}
