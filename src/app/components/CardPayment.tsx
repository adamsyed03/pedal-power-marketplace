import { useEffect, useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';

type PreparedPayment = {
  mode: string;
  orderId: string;
  totalRsd: number;
  installmentCount: number;
  purchaseType?: 'purchase' | 'preorder';
  fullPriceRsd?: number;
  depositPercent?: number;
  depositRsd?: number;
  balanceRsd?: number;
  regularPriceRsd?: number;
  discountPercent?: number;
  discountRsd?: number;
  endsAt?: string;
  canAdvertiseDiscount?: boolean;
  latestDeliveryDate?: string;
  gateUrl: string;
  fields: Record<string, string>;
};

const formatRsd = (value: number) => `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} RSD`;
const formatOfferEnd = (value: string) => new Intl.DateTimeFormat('sr-RS', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Belgrade' }).format(new Date(new Date(value).getTime() - 1));

// Pogon prepares only the non-card transaction fields. The browser immediately
// POSTs them unchanged to Banca Intesa / NestPay, where the customer enters all
// card data on the bank-hosted HPP page.
export function CardPayment() {
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('orderId') || '';
  const token = params.get('token') || '';
  const [prepared, setPrepared] = useState<PreparedPayment | null>(null);
  const [error, setError] = useState('');
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!orderId || !token) { setError('Nedostaju podaci porudžbine.'); return; }
    fetch('/api/nestpay/prepare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, token }),
    })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error || 'Priprema plaćanja nije uspela.');
        setPrepared(body);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Priprema plaćanja nije uspela.'));
  }, [orderId, token]);

  useEffect(() => {
    if (!prepared || submittedRef.current) return;
    submittedRef.current = true;
    const gateForm = document.createElement('form');
    gateForm.method = 'POST';
    gateForm.action = prepared.gateUrl;
    gateForm.hidden = true;
    for (const [name, value] of Object.entries(prepared.fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      gateForm.appendChild(input);
    }
    document.body.appendChild(gateForm);
    gateForm.submit();
  }, [prepared]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#f3f2ed] px-5 py-12 text-[#171713]">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 shadow-xl">
        <div className="flex items-center justify-between">
          <a href="/" className="text-sm font-bold text-black/50">← Pogon</a>
          <span className="inline-flex items-center gap-2 text-xs font-bold text-black/50">
            <LockKeyhole className="size-4 text-emerald-700" /> Sigurno plaćanje
          </span>
        </div>
        <h1 className="mt-6 text-3xl font-black tracking-tight">Preusmeravanje na banku</h1>
        {prepared && (
          <dl className="mt-5 grid gap-2 rounded-2xl bg-[#f8f7f3] p-4 text-sm">
            <div className="flex justify-between gap-4"><dt>Broj narudžbine</dt><dd className="font-bold">{prepared.orderId}</dd></div>
            {prepared.purchaseType === 'preorder' && prepared.canAdvertiseDiscount === true && (prepared.discountPercent ?? 0) > 0 && <>
              {prepared.regularPriceRsd != null && <div className="flex justify-between gap-4"><dt>Redovna cena bicikla</dt><dd className="text-black/50 line-through">{formatRsd(prepared.regularPriceRsd)}</dd></div>}
              {prepared.discountRsd != null && <div className="flex justify-between gap-4"><dt>Popust za prednarudžbinu ({prepared.discountPercent}%)</dt><dd className="font-bold">−{formatRsd(prepared.discountRsd)}</dd></div>}
            </>}
            {prepared.purchaseType === 'preorder' && prepared.fullPriceRsd != null && <div className="flex justify-between gap-4"><dt>{prepared.canAdvertiseDiscount === true && (prepared.discountPercent ?? 0) > 0 ? 'Cena bicikla sa popustom' : 'Puna cena bicikla'}</dt><dd className="font-bold">{formatRsd(prepared.fullPriceRsd)}</dd></div>}
            {prepared.purchaseType === 'preorder' && prepared.depositRsd != null && <div className="flex justify-between gap-4"><dt>Avans{prepared.depositPercent != null ? ` ${prepared.depositPercent}%` : ''}</dt><dd className="font-bold">{formatRsd(prepared.depositRsd)}</dd></div>}
            <div className="flex justify-between gap-4"><dt>{prepared.purchaseType === 'preorder' ? 'Ukupno za ovu transakciju sa PDV-om' : 'Iznos sa PDV-om'}</dt><dd className="font-black">{formatRsd(prepared.totalRsd)}</dd></div>
            {prepared.purchaseType === 'preorder' && prepared.balanceRsd != null && <div className="flex justify-between gap-4"><dt>{prepared.depositPercent != null ? `Preostalih ${100 - prepared.depositPercent}%` : 'Preostali iznos'} · naknadno</dt><dd className="font-bold">{formatRsd(prepared.balanceRsd)}</dd></div>}
            {prepared.purchaseType === 'preorder' && prepared.endsAt && <div className="flex justify-between gap-4"><dt>Rok ponude</dt><dd className="text-right font-bold">{formatOfferEnd(prepared.endsAt)} uključujući taj dan (Beograd)</dd></div>}
          </dl>
        )}
        {error ? (
          <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800">{error}</p>
        ) : (
          <p className="mt-6 text-sm leading-6 text-black/60">
            Preusmeravamo Vas na zaštićenu Banca Intesa / NestPay stranicu. Podatke platne kartice unosite isključivo na stranici banke.
          </p>
        )}
      </section>
    </main>
  );
}
