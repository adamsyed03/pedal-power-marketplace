import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../app/components/ui/dialog';
import { CONSENT_EVENT, SETTINGS_EVENT, clearOptionalStorage, noOptionalConsent, readConsent, saveConsent } from './consent.mjs';
import './ukLegal.css';

type Choices = { essential: boolean; analytics: boolean; marketing: boolean; preferences: boolean };
export function UkCookieConsent() {
  const [consent, setConsent] = useState(readConsent);
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<Choices>(() => readConsent() ?? noOptionalConsent());
  const [error, setError] = useState('');
  useEffect(() => {
    const refresh = () => setConsent(readConsent());
    const manage = () => { setChoices(readConsent() ?? noOptionalConsent()); setOpen(true); };
    window.addEventListener(SETTINGS_EVENT, manage);
    window.addEventListener(CONSENT_EVENT, refresh);
    window.addEventListener('storage', refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { window.removeEventListener(SETTINGS_EVENT, manage); window.removeEventListener(CONSENT_EVENT, refresh); window.removeEventListener('storage', refresh); window.clearInterval(timer); };
  }, []);
  const save = (value: Choices) => {
    const revoked = (['analytics','marketing','preferences'] as const).filter(k => !value[k]);
    clearOptionalStorage(revoked);
    if (!saveConsent(value)) { setError('Your browser could not save this choice. Optional technologies remain off.'); return; }
    setError(''); setOpen(false); setConsent(readConsent());
    // An already downloaded third-party script cannot be unloaded. A fresh document
    // stops its timers and requests before consent is evaluated again.
    if (consent && (['analytics','marketing'] as const).some(k => consent[k] && !value[k])) window.location.reload();
  };
  const all = { essential: true, analytics: true, marketing: true, preferences: true };
  return <>
    {!consent && !open ? <aside aria-label="Cookie choices" className="uk-cookie-banner">
      <div><h2 className="text-base font-black">Your privacy, your choice.</h2><p className="mt-2 text-sm leading-6 text-black/75">We use essential storage to remember your cookie choice. Optional analytics and advertising are currently off on UK pages. <a href="/uk/cookie-policy" className="underline">Read our cookie policy</a>.</p></div>
      <div className="uk-cookie-actions"><button type="button" onClick={() => save(all)}>Accept all</button><button type="button" onClick={() => save(noOptionalConsent())}>Reject all non-essential cookies</button><button type="button" onClick={() => { setChoices(noOptionalConsent()); setOpen(true); }}>Manage preferences</button></div>
      {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : null}
    </aside> : null}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="uk-cookie-dialog max-h-[90dvh] overflow-y-auto rounded-3xl border-black/15 bg-[#f5f5f2] text-black">
      <DialogTitle className="pr-6 text-2xl font-black tracking-tight">Cookie preferences</DialogTitle>
      <DialogDescription className="text-sm leading-6 text-black/75">Choose what you allow. Optional services are currently off on UK pages. Change or withdraw your choice at any time through Cookie Settings in the footer.</DialogDescription>
      <div className="space-y-4">{([
        ['essential','Essential','Remembers your consent choice and supports security and services you request. Always on.'],
        ['analytics','Analytics','Measures how the site is used. Currently disabled.'],
        ['marketing','Marketing','Advertising measurement and audience tracking. Currently disabled.'],
        ['preferences','Preferences','Optional saved preferences. No optional preference storage is currently used.'],
      ] as const).map(([key,label,description]) => <label key={key} className="flex items-start gap-3 rounded-xl border border-black/15 bg-white p-4"><input className="mt-1 size-5 shrink-0 accent-black" type="checkbox" checked={choices[key]} disabled={key === 'essential'} onChange={e => setChoices(v => ({ ...v, [key]: e.target.checked }))} /><span><span className="block text-sm font-bold">{label}</span><span className="mt-1 block text-sm leading-5 text-black/75">{description}</span></span></label>)}</div>
      <div className="uk-cookie-actions"><button type="button" onClick={() => save(all)}>Accept all</button><button type="button" onClick={() => save(noOptionalConsent())}>Reject all non-essential cookies</button><button type="button" onClick={() => save(choices)}>Save preferences</button></div>
      {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : null}<a href="/uk/cookie-policy" className="text-sm underline">Cookie policy</a>
    </DialogContent></Dialog>
  </>;
}
