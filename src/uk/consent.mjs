export const CONSENT_KEY = 'pogon-uk-consent-v1';
export const CONSENT_EVENT = 'pogon:uk-consent';
export const SETTINGS_EVENT = 'pogon:cookie-settings';
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
export const noOptionalConsent = () => ({ essential: true, analytics: false, marketing: false, preferences: false });
export const isUkPath = (path = '') => /^\/uk(?:\/|$)/.test(path);
export function parseConsent(raw, now = Date.now()) {
  try {
    const v = JSON.parse(raw);
    if (!v || v.version !== CONSENT_VERSION || !Number.isFinite(v.savedAt)
      || v.savedAt > now || now - v.savedAt >= CONSENT_MAX_AGE_MS
      || v.essential !== true || ['analytics', 'marketing', 'preferences'].some(k => typeof v[k] !== 'boolean')) return null;
    return v;
  } catch { return null; }
}
let consentStorageFailed = false;
export function readConsent() {
  if (typeof window === 'undefined' || consentStorageFailed) return null;
  try { return parseConsent(window.localStorage.getItem(CONSENT_KEY)); } catch { return null; }
}
export function hasUkConsent(category) {
  return readConsent()?.[category] === true;
}
export function saveConsent(choices) {
  const value = { version: CONSENT_VERSION, savedAt: Date.now(), essential: true,
    analytics: choices.analytics === true, marketing: choices.marketing === true, preferences: choices.preferences === true };
  // Fail closed if browser storage is unavailable; no optional providers may start.
  try { window.localStorage.setItem(CONSENT_KEY, JSON.stringify(value)); consentStorageFailed = false; }
  catch { consentStorageFailed = true; window.dispatchEvent(new CustomEvent(CONSENT_EVENT)); return false; }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT));
  return true;
}
export function openCookieSettings() { window.dispatchEvent(new CustomEvent(SETTINGS_EVENT)); }
// Only remove known tracking/preferences keys. Keep security and requested service state.
export function clearOptionalStorage(categories = ['analytics', 'marketing', 'preferences']) {
  if (!categories.length) return;
  const pattern = new RegExp(categories.map(c => c === 'analytics' ? '^ph_' : c === 'marketing' ? '^(_fbp|_fbc|_gcl_)' : '^pogon-(uk-preference|cart-uk)').join('|'));
  try {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      for (const key of Object.keys(storage)) if (pattern.test(key)) storage.removeItem(key);
    }
    for (const item of document.cookie.split(';')) {
      const key = item.trim().split('=')[0];
      if (!pattern.test(key)) continue;
      const domains = ['', window.location.hostname, '.' + window.location.hostname, '.ridepogon.com'];
      for (const domain of domains) for (const path of ['/', '/uk', '/uk/'])
        document.cookie = key + '=; Max-Age=0; path=' + path + (domain ? '; domain=' + domain : '') + '; SameSite=Lax';
    }
  } catch { /* Browser can refuse access; tracking remains blocked. */ }
}
