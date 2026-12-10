import { useState, type FormEvent } from 'react';
import { UK_EMAIL_HREF } from './company.mjs';
export function UkContactForm() {
  const [status, setStatus] = useState<'idle'|'sending'|'success'|'error'>('idle');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (status === 'sending') return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setStatus('sending');
    try {
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fields, market: 'uk' }) });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error();
      setStatus('success'); form.reset();
    } catch { setStatus('error'); }
  };
  return <form onSubmit={submit} className="mt-6 space-y-5 rounded-3xl border border-black/15 bg-white p-5 sm:p-8" aria-label="Contact the UK team">
    <div className="grid gap-5 sm:grid-cols-2"><label>Name<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label><label>Email<input name="email" required type="email" maxLength={254} autoComplete="email" /></label></div>
    <label>What can we help with?<select name="requestType" required defaultValue="Product enquiry"><option>Product enquiry</option><option>Delivery</option><option>Cancellation or return</option><option>Warranty or faulty goods</option><option>Complaint</option><option>Data protection complaint</option><option>Recycling</option></select></label>
    <label>Message<textarea name="message" required minLength={3} maxLength={4000} rows={5} aria-describedby="uk-contact-help" /></label>
    <div hidden aria-hidden="true"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <p id="uk-contact-help" className="text-sm">Please include an order reference if relevant. Do not send payment card details or identity documents. We use these details to answer your message. <a href="/uk/privacy-policy">Privacy policy</a>.</p>
    <button type="submit" disabled={status === 'sending'} className="min-h-12 rounded-full bg-black px-7 py-3 font-bold text-white disabled:opacity-60">{status === 'sending' ? 'Sending…' : 'Send message'}</button>
    {status === 'success' ? <p role="status">Your message has been sent to our UK team. This is not an order confirmation.</p> : null}
    {status === 'error' ? <p role="alert">We could not send your message. Please try again or <a href={UK_EMAIL_HREF}>email us directly</a>.</p> : null}
  </form>;
}
