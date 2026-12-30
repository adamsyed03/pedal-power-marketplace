import { type FormEvent, useState } from 'react';
import type { SiteLanguage } from '../../lib/productDetails';

const copy = {
  sr: { title: 'Online izjava o odustanku', note: 'Ovaj obrazac je dodatna mogućnost. Odustanak možete poslati i emailom, poštom ili bilo kojom jasnom izjavom; obrazac nije obavezan.', order: 'Broj porudžbine', email: 'Email korišćen pri poručivanju', message: 'Izjava', statement: 'Ovim odustajem od ugovora za navedenu porudžbinu.', submit: 'Pošalji izjavu o odustanku', sending: 'Slanje…', received: 'Zahtev je primljen. Potvrdu prijema šaljemo na navedeni email; tim proverava dostavljene podatke.', error: 'Zahtev nije poslat. Proverite podatke i pokušajte ponovo ili pošaljite jasnu izjavu emailom ili poštom.' },
  en: { title: 'Online withdrawal statement', note: 'This form is an additional option. You may also withdraw by email, post or any clear statement; this form is not mandatory.', order: 'Order number', email: 'Email used for the order', message: 'Statement', statement: 'I withdraw from the contract for the order specified above.', submit: 'Send withdrawal statement', sending: 'Sending…', received: 'The request has been received. An acknowledgment will be sent to the email provided; our team will review the details.', error: 'The request was not sent. Check the details and retry, or send a clear statement by email or post.' },
  ru: { title: 'Онлайн-заявление об отказе', note: 'Это дополнительный способ. Вы также можете направить отказ по электронной или обычной почте либо любым ясным заявлением; форма не обязательна.', order: 'Номер заказа', email: 'Email, указанный при заказе', message: 'Заявление', statement: 'Настоящим я отказываюсь от договора по указанному заказу.', submit: 'Отправить заявление об отказе', sending: 'Отправка…', received: 'Заявление получено. Подтверждение получения будет направлено на указанный email; команда проверит предоставленные данные.', error: 'Заявление не отправлено. Проверьте данные и повторите попытку либо отправьте ясное заявление по электронной или обычной почте.' },
};

export function WithdrawalRequestForm({ language = 'sr', orderId = '', email = '' }: { language?: SiteLanguage; orderId?: string; email?: string }) {
  const t = copy[language];
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'sending') return;
    const form = new FormData(event.currentTarget);
    setStatus('sending');
    try {
      const response = await fetch('/api/orders/status?action=withdrawal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: form.get('orderId'), email: form.get('email'), message: form.get('message'), language }),
      });
      if (!response.ok) throw new Error('WITHDRAWAL_REQUEST_FAILED');
      setStatus('success');
    } catch { setStatus('error'); }
  };
  return <section id="online-odustanak" className="ph-mask ph-no-capture scroll-mt-6 rounded-2xl border border-black/15 bg-white p-5 sm:p-7">
    <h2 className="text-2xl font-black text-black">{t.title}</h2>
    <p className="mt-3 text-sm leading-6 text-black/65">{t.note}</p>
    {status === 'success' ? <p role="status" className="mt-5 rounded-xl bg-black/[0.04] p-4 text-sm leading-6">{t.received}</p> : <form onSubmit={submit} className="ph-mask ph-no-capture mt-5 grid gap-4">
      <label className="text-sm font-bold">{t.order}<input name="orderId" defaultValue={orderId} required maxLength={40} autoComplete="off" className="mt-2 min-h-12 w-full rounded-xl border border-black/15 px-3 font-normal" /></label>
      <label className="text-sm font-bold">{t.email}<input name="email" type="email" defaultValue={email} required maxLength={254} autoComplete="email" className="mt-2 min-h-12 w-full rounded-xl border border-black/15 px-3 font-normal" /></label>
      <label className="text-sm font-bold">{t.message}<textarea name="message" defaultValue={t.statement} required maxLength={2000} rows={3} className="mt-2 w-full rounded-xl border border-black/15 p-3 font-normal" /></label>
      {status === 'error' && <p role="alert" className="text-sm leading-6 text-red-800">{t.error}</p>}
      <button type="submit" disabled={status === 'sending'} className="min-h-12 bg-black px-5 py-3 text-sm font-bold text-white disabled:opacity-40">{status === 'sending' ? t.sending : t.submit}</button>
    </form>}
  </section>;
}
