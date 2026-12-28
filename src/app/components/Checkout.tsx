import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CreditCard,
  Gift,
  LockKeyhole,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import { formatRsd, isProductAvailable, products, ProductKey } from '../../lib/products';
import { GAME_PRIZE_LABELS, GamePrizeKey, readStoredGamePrize } from '../../lib/gamePrize';
import { PaymentBranding } from './PaymentBranding';
import { Turnstile } from './Turnstile';

const fieldClassName = 'min-h-13 w-full rounded-2xl border border-black/10 bg-[#f8f7f3] px-4 text-[15px] outline-none transition placeholder:text-black/30 hover:border-black/20 focus:border-orange-500 focus:bg-white focus:ring-4 focus:ring-orange-500/10';

const fields = [
  { name: 'firstName', label: 'Ime', type: 'text', autoComplete: 'given-name', placeholder: 'Petar' },
  { name: 'lastName', label: 'Prezime', type: 'text', autoComplete: 'family-name', placeholder: 'Petrović' },
  { name: 'email', label: 'Email adresa', type: 'email', autoComplete: 'email', placeholder: 'petar@email.com' },
  { name: 'phone', label: 'Broj telefona', type: 'tel', autoComplete: 'tel', placeholder: '+381 64 123 4567' },
  { name: 'street', label: 'Ulica i broj', type: 'text', autoComplete: 'street-address', placeholder: 'Kneza Miloša 12', wide: true },
  { name: 'postalCode', label: 'Poštanski broj', type: 'text', autoComplete: 'postal-code', placeholder: '11000' },
  { name: 'city', label: 'Grad', type: 'text', autoComplete: 'address-level2', placeholder: 'Beograd' },
] as const;

function SectionHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <div className="flex gap-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#171713] text-sm font-black text-white">{number}</span>
      <div>
        <h2 className="text-xl font-black tracking-[-0.02em] sm:text-2xl">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-black/50">{description}</p>
      </div>
    </div>
  );
}

const parseCartParameter = (value: string | null): { product: ProductKey; quantity: number }[] => {
  if (!value) return [];
  const parsed: { product: ProductKey; quantity: number }[] = [];
  const seen = new Set<string>();
  for (const segment of value.split(',')) {
    const [key, rawQuantity, ...extra] = segment.split(':');
    const quantity = Number(rawQuantity);
    if (extra.length || seen.has(key) || !products.some((entry) => entry.key === key && isProductAvailable(entry)) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) return [];
    seen.add(key);
    parsed.push({ product: key as ProductKey, quantity });
  }
  return parsed.length <= products.length ? parsed : [];
};

export function Checkout() {
  const searchParams = new URLSearchParams(window.location.search);
  const requestedKey = (searchParams.get('product') || searchParams.get('model'))?.toLowerCase();
  const isPreorder = searchParams.get('preorder') === '1';
  const selectedProduct = products.find((entry) => entry.key === requestedKey && (isPreorder
    ? entry.category === 'bike' && !isProductAvailable(entry)
    : isProductAvailable(entry))) ?? null;
  const cartItems = isPreorder ? [] : parseCartParameter(searchParams.get('cart'));
  const initialItems = cartItems.length ? cartItems : selectedProduct ? [{ product: selectedProduct.key, quantity: 1 }] : [];
  const accessoriesOnly = initialItems.length > 0 && initialItems.every((item) => products.find((entry) => entry.key === item.product)?.category === 'accessory');
  const returnPath = accessoriesOnly ? '/oprema/' : '/#modeli';
  const [items, setItems] = useState<{ product: ProductKey; quantity: number }[]>(initialItems);
  const [deliveryMethod, setDeliveryMethod] = useState<'courier' | 'pickup'>('courier');
  const [accepted, setAccepted] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [customerSummary, setCustomerSummary] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [error, setError] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [promoError, setPromoError] = useState('');
  const [gamePrize] = useState<GamePrizeKey | null>(() => readStoredGamePrize()?.prize ?? null);
  const idempotencyKey = useRef(crypto.randomUUID());
  const displayedTotal = useMemo(() => items.reduce((sum, item) => {
    const entry = products.find((candidate) => candidate.key === item.product)!;
    return sum + entry.priceRsd * item.quantity;
  }, 0), [items]);
  const hasBike = items.some((item) => products.find((entry) => entry.key === item.product)?.category === 'bike');
  const cargoQuantity = items.find((item) => item.product === 'cargo')?.quantity ?? 0;
  const hasCargoOrGlide = items.some((item) => item.product === 'cargo' || item.product === 'glide');
  const hasGlide = items.some((item) => item.product === 'glide');
  const displayedDiscount = isPreorder ? 0 : promoCode === 'MILEBANJA'
    ? cargoQuantity * 10_000
    : promoCode === 'NBGD' || promoCode === 'POGONNS' || promoCode === 'ZIMA'
      ? Math.min(5_000, displayedTotal)
      : promoCode === 'GLIDEGIVEAWAY'
        ? Math.min(15_000, displayedTotal)
       : promoCode === 'INSTAGRAM'
         ? Math.min(4_000, displayedTotal)
       : promoCode === 'PRESEK'
         ? Math.min(hasGlide ? 6_000 : 3_000, displayedTotal)
       : promoCode === 'KOSMOS'
         ? Math.min(2_000, displayedTotal)
       : 0;
  const displayedDeliveryFee = !isPreorder && deliveryMethod === 'courier' ? 3_900 : 0;
  const displayedPayableTotal = displayedTotal - displayedDiscount + displayedDeliveryFee;
  const displayedDeposit = Math.round(displayedTotal * 0.25);
  const displayedBalance = displayedTotal - displayedDeposit;
  // Preorders use a quiet monochrome treatment; regular checkout keeps its accent colours.
  const tone = isPreorder ? {
    selected: 'border-black bg-white', check: 'text-black', icon: 'text-black', free: 'text-black', accept: 'accent-black',
    submit: 'rounded-none bg-black text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-white hover:bg-[#2b2b2b] disabled:opacity-30',
  } : {
    selected: 'border-orange-500 bg-orange-50/60', check: 'text-orange-600', icon: 'text-orange-600', free: 'text-emerald-700', accept: 'accent-orange-500',
    submit: 'rounded-full bg-orange-500 font-black text-black shadow-[0_8px_28px_rgba(249,115,22,0.25)] hover:bg-orange-400 disabled:opacity-35 disabled:shadow-none',
  };

  useEffect(() => {
    idempotencyKey.current = crypto.randomUUID();
  }, [items, deliveryMethod, promoCode, gamePrize]);

  useEffect(() => {
    if (promoCode && !hasBike) {
      setPromoCode(null);
      setPromoInput('');
      setPromoError('Kodovi za popust važe za porudžbine koje sadrže Pogon bicikl.');
      return;
    }
    if (promoCode === 'MILEBANJA' && cargoQuantity === 0) {
      setPromoCode(null);
      setPromoInput('');
      setPromoError('Kod MILEBANJA važi samo za Pogon Cargo+.');
      return;
    }
    if ((promoCode === 'INSTAGRAM' || promoCode === 'PRESEK') && !hasCargoOrGlide) {
      setPromoCode(null);
      setPromoInput('');
      setPromoError(`Kod ${promoCode} važi samo za Pogon Cargo+ i Glide.`);
      return;
    }
    if (promoCode === 'GLIDEGIVEAWAY' && !hasGlide) {
      setPromoCode(null);
      setPromoInput('');
      setPromoError('Kod GLIDEGIVEAWAY važi samo za Pogon Glide.');
    }
  }, [cargoQuantity, hasBike, hasGlide, hasCargoOrGlide, promoCode]);

  const applyPromoCode = () => {
    const normalized = promoInput.trim().toUpperCase();
    if (promoCode === normalized) {
      setPromoCode(null);
      setPromoInput('');
      setPromoError('');
      return;
    }
    if (!['MILEBANJA', 'NBGD', 'POGONNS', 'ZIMA', 'GLIDEGIVEAWAY', 'INSTAGRAM', 'PRESEK', 'KOSMOS'].includes(normalized)) {
      setPromoCode(null);
      setPromoError('Kod za popust nije važeći.');
      return;
    }
    if (!hasBike) {
      setPromoCode(null);
      setPromoError('Kodovi za popust važe za porudžbine koje sadrže Pogon bicikl.');
      return;
    }
    if (normalized === 'MILEBANJA' && cargoQuantity === 0) {
      setPromoCode(null);
      setPromoError('Kod MILEBANJA važi samo za Pogon Cargo+.');
      return;
    }
    if ((normalized === 'INSTAGRAM' || normalized === 'PRESEK') && !hasCargoOrGlide) {
      setPromoCode(null);
      setPromoError(`Kod ${normalized} važi samo za Pogon Cargo+ i Glide.`);
      return;
    }
    if (normalized === 'GLIDEGIVEAWAY' && !hasGlide) {
      setPromoCode(null);
      setPromoError('Kod GLIDEGIVEAWAY važi samo za Pogon Glide.');
      return;
    }
    setPromoInput(normalized);
    setPromoCode(normalized);
    setPromoError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accepted || !captchaToken) return;
    setStatus('submitting');
    setError('');
    const form = new FormData(event.currentTarget);
    const payload = {
      items,
      purchaseType: isPreorder ? 'preorder' : 'purchase',
      installmentCount: 1,
      customer: {
        firstName: form.get('firstName'),
        lastName: form.get('lastName'),
        email: form.get('email'),
        phone: form.get('phone'),
        street: form.get('street'),
        city: form.get('city'),
        postalCode: form.get('postalCode'),
      },
      deliveryMethod,
      paymentOption: 'card',
      promoCode: isPreorder ? null : promoCode,
      gamePrize: isPreorder ? null : gamePrize,
      captchaToken,
      termsAccepted: accepted,
    };

    try {
      const response = await fetch('/api/checkout/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey.current },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error || 'Plaćanje trenutno nije dostupno.');
      if (body?.paymentReady === false) {
        throw new Error(body.message || `Porudžbina ${body.orderId} je sačuvana, ali plaćanje još nije omogućeno.`);
      }
      if (!body?.redirectUrl) throw new Error('Nedostaje bezbedna adresa za plaćanje.');
      window.location.assign(body.redirectUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Plaćanje trenutno nije dostupno.');
      setStatus('error');
    }
  };

  const changeQuantity = (key: ProductKey, amount: number) => {
    setItems((current) => current.map((item) => item.product === key ? { ...item, quantity: Math.max(1, item.quantity + amount) } : item));
  };

  const addModel = (key: ProductKey) => setItems((current) => current.some((item) => item.product === key) ? current : [...current, { product: key, quantity: 1 }]);
  const removeModel = (key: ProductKey) => setItems((current) => current.filter((item) => item.product !== key));

  if (!initialItems.length) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f2ec] px-4 text-center text-[#171713]">
        <div className="max-w-md rounded-[2rem] border border-black/[0.06] bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-black tracking-tight">Prvo izaberi proizvod</h1>
          <p className="mt-3 leading-7 text-black/50">Checkout se otvara direktno za Pogon bicikl ili opremu koju izabereš.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2"><a href="/#modeli" className="inline-flex min-h-12 items-center rounded-full bg-[#171713] px-6 font-black text-white">Pogledaj modele</a><a href="/oprema/" className="inline-flex min-h-12 items-center rounded-full border border-black/15 px-6 font-black">Pogledaj opremu</a></div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f2ec] text-[#171713] selection:bg-orange-200">
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#f4f2ec]/90 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto grid max-w-7xl grid-cols-3 items-center">
          <a href={returnPath} className="group inline-flex w-fit items-center gap-2 rounded-full px-2 py-2 text-sm font-bold transition hover:bg-black/5">
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="hidden sm:inline">{accessoriesOnly ? 'Nazad na opremu' : 'Nazad na modele'}</span>
            <span className="sm:hidden">Nazad</span>
          </a>
          <a href="/" aria-label="Pogon početna" className="justify-self-center"><img src="/Logo.png" alt="Pogon" className="h-8 w-auto sm:h-9" /></a>
          <span className="inline-flex items-center justify-self-end gap-2 text-xs font-bold text-black/50"><LockKeyhole className="size-4 text-emerald-700" /><span className="hidden sm:inline">Bezbedna kupovina</span></span>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-20 pt-9 sm:px-6 sm:pt-14 lg:px-8">
        <div className="mb-9 max-w-2xl sm:mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-bold text-black/55 shadow-sm">
            <ShieldCheck className="size-4 text-emerald-700" /> Sigurna online porudžbina
          </div>
          <h1 className="text-[2.5rem] font-black leading-[0.98] tracking-[-0.055em] sm:text-6xl">{isPreorder ? 'Tvoj Pogon počinje ovde.' : 'Još samo par detalja.'}</h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-black/55 sm:text-lg">{isPreorder ? 'Rezerviši bicikl uplatom 25% cene online. Preostalih 75% plaćaš naknadno, prema dogovoru pre isporuke.' : 'Unesi podatke za dostavu i proveri porudžbinu pre odlaska na bezbedno plaćanje.'}</p>
          {isPreorder && <div className="mt-6 border-l border-black pl-4 text-sm font-light leading-6 text-black/60"><strong className="mb-1 block text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-black">Prednarudžbina · rok isporuke potvrđujemo naknadno.</strong> Javljamo ti se radi potvrde roka, načina preuzimanja i eventualnih troškova dostave. Dostava nije uključena u depozit.</div>}
        </div>

        <form onSubmit={submit} onInput={(event) => { const input = event.target as HTMLInputElement; if (input.name) setCustomerSummary((current) => ({ ...current, [input.name]: input.value })); }} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_410px] lg:gap-10">
          <div className="space-y-5">
            <section className="rounded-[2rem] border border-black/[0.06] bg-white p-5 shadow-[0_10px_40px_rgba(32,28,18,0.05)] sm:p-8">
              <SectionHeading number="1" title="Kako želiš da preuzmeš porudžbinu?" description={isPreorder ? 'Izaberi željeni način preuzimanja. Termin i troškove potvrđujemo naknadno.' : 'Cena dostave je odmah uključena u ukupan iznos.'} />
              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => setDeliveryMethod('courier')} aria-pressed={deliveryMethod === 'courier'} className={`flex min-h-32 gap-4 rounded-2xl border-2 p-4 text-left transition ${deliveryMethod === 'courier' ? tone.selected : 'border-black/[0.07] hover:border-black/20'}`}>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm"><Truck className="size-5" /></span>
                  <span><span className="flex items-center gap-2 font-black">Kurirska dostava {deliveryMethod === 'courier' && <Check className={`size-4 ${tone.check}`} />}</span><span className="mt-1 block text-sm leading-5 text-black/50">{isPreorder ? 'Cela Srbija · rok potvrđujemo naknadno' : 'Cela Srbija · 1–3 radna dana'}</span><span className="mt-2 block text-sm font-black">{isPreorder ? 'Trošak potvrđujemo naknadno' : formatRsd(3900)}</span></span>
                </button>
                <button type="button" onClick={() => setDeliveryMethod('pickup')} aria-pressed={deliveryMethod === 'pickup'} className={`flex min-h-32 gap-4 rounded-2xl border-2 p-4 text-left transition ${deliveryMethod === 'pickup' ? tone.selected : 'border-black/[0.07] hover:border-black/20'}`}>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm"><Store className="size-5" /></span>
                  <span><span className="flex items-center gap-2 font-black">Lično preuzimanje {deliveryMethod === 'pickup' && <Check className={`size-4 ${tone.check}`} />}</span><span className="mt-1 block text-sm leading-5 text-black/50">Save Maskovica 3, Beograd{isPreorder ? ' · termin po dogovoru' : ''}</span><span className={`mt-2 block text-sm font-black ${tone.free}`}>Besplatno</span></span>
                </button>
              </div>
            </section>

            <section className="rounded-[2rem] border border-black/[0.06] bg-white p-5 shadow-[0_10px_40px_rgba(32,28,18,0.05)] sm:p-8">
              <SectionHeading number="2" title="Podaci za porudžbinu" description={isPreorder ? 'Na ove podatke šaljemo potvrdu prednarudžbine i dogovaramo isporuku.' : deliveryMethod === 'courier' ? 'Na ovu adresu šaljemo proizvode i potvrdu porudžbine.' : 'Koristićemo ih da potvrdimo termin preuzimanja.'} />
              <div className="mt-7 grid gap-x-4 gap-y-5 sm:grid-cols-2">
                {fields.map((field) => (
                  <label key={field.name} className={field.wide ? 'sm:col-span-2' : ''}>
                    <span className="mb-2 block text-sm font-bold">{field.label}</span>
                    <input name={field.name} type={field.type} autoComplete={field.autoComplete} placeholder={field.placeholder} required maxLength={field.name === 'email' ? 254 : 120} className={fieldClassName} />
                  </label>
                ))}
              </div>
            </section>
          </div>

          <aside className="overflow-hidden rounded-[2rem] border border-black/[0.08] bg-white text-[#171713] shadow-[0_24px_70px_rgba(26,23,15,0.12)] lg:sticky lg:top-24">
            <div className="p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-black/45">{isPreorder ? 'Tvoja prednarudžbina' : 'Tvoja porudžbina'}</p>
              <div className="mt-5 space-y-3">
                {items.map((item) => {
                  const entry = products.find((candidate) => candidate.key === item.product)!;
                  return <div key={item.product} className="flex items-center gap-3 rounded-2xl border border-black/10 bg-[#f8f7f3] p-3">
                    <div className="size-16 shrink-0 overflow-hidden rounded-xl"><img src={entry.image} alt={entry.name} className="size-full object-cover" /></div>
                    <div className="min-w-0 flex-1"><h2 className="font-black tracking-tight">{entry.name}</h2><p className="mt-1 text-xs leading-4 text-black/50">{entry.description}</p><p className="mt-1 text-xs font-bold text-black/70">{item.product === 'cargo' && promoCode === 'MILEBANJA' ? <><span className="mr-1.5 text-black/35 line-through">{formatRsd(entry.priceRsd)}</span>{formatRsd(120_000)}</> : <>{entry.listPriceRsd ? <span className="mr-1.5 text-black/35 line-through">{formatRsd(entry.listPriceRsd)}</span> : null}{formatRsd(entry.priceRsd)}</>} {entry.unitLabel ?? 'po komadu'}</p></div>
                    {isPreorder ? <span className="border border-black/15 px-3 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-black/70">1 kom.</span> : <div className="flex items-center gap-0.5 rounded-full bg-black/[0.06] p-1">
                      <button type="button" aria-label="Smanji količinu" onClick={() => item.quantity === 1 && items.length > 1 ? removeModel(item.product) : changeQuantity(item.product, -1)} className="flex size-7 items-center justify-center rounded-full hover:bg-black/[0.06]"><Minus className="size-3" /></button>
                      <span className="min-w-6 text-center text-xs font-black">{item.quantity}</span>
                      <button type="button" aria-label="Dodaj još jedan" onClick={() => changeQuantity(item.product, 1)} className="flex size-7 items-center justify-center rounded-full bg-orange-500 text-black hover:bg-orange-400"><Plus className="size-3" /></button>
                    </div>}
                  </div>;
                })}
              </div>

              {!isPreorder && items.length < products.filter(isProductAvailable).length && <div className="mt-4">
                <p className="mb-2 text-xs font-bold text-black/45">Dodaj još proizvoda</p>
                <div className="flex flex-wrap gap-2">{products.filter((entry) => isProductAvailable(entry) && !items.some((item) => item.product === entry.key)).map((entry) => <button key={entry.key} type="button" onClick={() => addModel(entry.key)} className="rounded-full border border-black/15 px-3 py-2 text-xs font-bold text-black/65 transition hover:border-orange-500 hover:text-black"><Plus className="mr-1 inline size-3" /> {entry.name}</button>)}</div>
              </div>}

              {!isPreorder && gamePrize && (
                <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-600/20 bg-emerald-50 p-4 text-emerald-900">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"><Gift className="size-5" /></span>
                  <div><p className="text-xs font-black uppercase tracking-wider text-emerald-700">Osvojena nagrada</p><p className="mt-0.5 text-sm font-black">{GAME_PRIZE_LABELS[gamePrize]}</p></div>
                </div>
              )}

              {!isPreorder && hasBike && <div className="mt-6 rounded-2xl border border-black/10 bg-[#f8f7f3] p-4">
                <label htmlFor="promo-code" className="flex items-center gap-2 text-sm font-black"><Tag className="size-4 text-orange-600" /> Kod za popust</label>
                <div className="mt-3 flex gap-2">
                  <input
                    id="promo-code"
                    value={promoInput}
                    onChange={(event) => {
                      const next = event.target.value.toUpperCase();
                      setPromoInput(next);
                      setPromoError('');
                      if (promoCode && next.trim() !== promoCode) setPromoCode(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        applyPromoCode();
                      }
                    }}
                    maxLength={40}
                    autoComplete="off"
                    placeholder="Unesi kod"
                    aria-describedby="promo-code-status"
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 text-sm font-bold uppercase outline-none transition placeholder:font-normal placeholder:normal-case placeholder:text-black/30 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
                  />
                  <button type="button" onClick={applyPromoCode} className="min-h-11 rounded-xl bg-[#171713] px-4 text-sm font-black text-white transition hover:bg-black/80">
                    {promoCode ? 'Ukloni' : 'Primeni'}
                  </button>
                </div>
                <p id="promo-code-status" className={`mt-2 min-h-5 text-xs font-bold ${promoError ? 'text-red-700' : promoCode ? 'text-emerald-700' : 'text-black/40'}`}>
                  {promoError || (promoCode ? `Kod ${promoCode} je primenjen: ${formatRsd(displayedDiscount)} popusta.` : 'Kod se proverava i na serveru pre plaćanja.')}
                </p>
              </div>}

              <div className="mt-6 rounded-2xl border border-black/10 bg-[#f8f7f3] p-4">
                <div className="flex items-center gap-3"><CreditCard className={`size-5 ${tone.icon}`} /><div><p className="text-sm font-bold">{isPreorder ? 'Online depozit od 25%' : 'Plaćanje karticom'}</p><p className="text-xs text-black/45">{isPreorder ? 'Preostalih 75% plaćaš naknadno' : 'Plaćanje do 12 rata'}</p></div></div>
                <p className="mt-3 text-xs leading-5 text-black/50">{isPreorder ? `Na zaštićenoj Banca Intesa / NestPay stranici plaćaš depozit od ${formatRsd(displayedDeposit)}. Podatke kartice unosiš isključivo na stranici banke. Preostalih ${formatRsd(displayedBalance)} i eventualnu dostavu dogovaramo pre isporuke.` : 'Nakon potvrde bićete preusmereni na zaštićenu Banca Intesa / NestPay stranicu, gde isključivo unosite podatke platne kartice. Izbor broja rata prikazuje se na stranici banke nakon unosa kartice. Plaćanje na rate dostupno je samo karticama koje je izdala Banca Intesa. Konačan iznos za plaćanje na rate može biti približno 10% viši; tačan iznos banka prikazuje pre potvrde plaćanja.'}</p>
              </div>

              <PaymentBranding compact />

              <div className="mt-6 rounded-2xl border border-black/10 bg-[#f8f7f3] p-4 text-xs leading-5 text-black/65">
                <p className="font-black text-black">Podaci za konačnu specifikaciju</p>
                {customerSummary.firstName || customerSummary.lastName || customerSummary.email ? <dl className="mt-2 grid gap-1">
                  <div><dt className="inline text-black/45">Kupac: </dt><dd className="inline">{`${customerSummary.firstName || ''} ${customerSummary.lastName || ''}`.trim() || '—'}</dd></div>
                  <div><dt className="inline text-black/45">Email: </dt><dd className="inline break-all">{customerSummary.email || '—'}</dd></div>
                  <div><dt className="inline text-black/45">Telefon: </dt><dd className="inline">{customerSummary.phone || '—'}</dd></div>
                  <div><dt className="inline text-black/45">{deliveryMethod === 'courier' ? 'Adresa isporuke' : 'Adresa kupca'}: </dt><dd className="inline">{[customerSummary.street, customerSummary.postalCode, customerSummary.city].filter(Boolean).join(', ') || '—'}</dd></div>
                  <div><dt className="inline text-black/45">Način preuzimanja: </dt><dd className="inline">{deliveryMethod === 'courier' ? 'Kurirska dostava' : 'Lično preuzimanje'}</dd></div>
                </dl> : <p className="mt-2">Popunite podatke kupca u odeljku 2. Ovde će biti prikazani za završnu proveru pre plaćanja.</p>}
              </div>

              <div className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between gap-4 text-black/60"><span>{isPreorder ? 'Puna cena bicikla' : `Proizvodi (${items.reduce((sum, item) => sum + item.quantity, 0)})`}</span><span className="font-medium text-black">{formatRsd(displayedTotal)}</span></div>
                {displayedDiscount > 0 && <div className="flex justify-between gap-4 text-emerald-700"><span>Popust ({promoCode})</span><span className="font-bold">−{formatRsd(displayedDiscount)}</span></div>}
                <div className="flex justify-between gap-4 text-black/60"><span>Dostava</span><span className={!isPreorder && displayedDeliveryFee === 0 ? 'font-bold text-emerald-700' : 'text-right font-medium text-black'}>{isPreorder ? deliveryMethod === 'pickup' ? 'Lično preuzimanje · besplatno' : 'Naknadna potvrda · van depozita' : displayedDeliveryFee === 0 ? 'Besplatno' : formatRsd(displayedDeliveryFee)}</span></div>
                {isPreorder && <div className="flex justify-between gap-4 text-black/60"><span>Preostalo 75% · naknadno</span><span className="font-medium text-black">{formatRsd(displayedBalance)}</span></div>}
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-black/10 pt-5"><span className="font-bold">{isPreorder ? 'Depozit 25% · plaćaš sada' : 'Ukupno'}</span><span className="text-2xl font-black tracking-tight">{formatRsd(isPreorder ? displayedDeposit : displayedPayableTotal)}</span></div>
                <p className="text-right text-[11px] leading-4 text-black/50">{isPreorder ? 'Cena bicikla uključuje PDV. Depozit je deo pune cene; eventualni troškovi dostave potvrđuju se naknadno.' : 'Sve cene su sa uračunatim PDV-om i nema dodatnih ili skrivenih troškova.'}</p>
                <p className="text-right text-[11px] text-black/40">Prodavnica naplaćuje isključivo u RSD.</p>
              </div>
            </div>

            <div className="border-t border-black/10 bg-[#f8f7f3] p-5 sm:p-7">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-black/10 bg-white p-3.5 transition hover:bg-black/[0.02]">
                <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} className={`mt-0.5 size-4 shrink-0 ${tone.accept}`} />
                <span className="text-xs leading-5 text-black/65">Pročitao/la sam i prihvatam <a href="/uslovi-kupovine" target="_blank" rel="noreferrer" className="font-bold text-black underline decoration-black/30 underline-offset-2 hover:decoration-black">Opšte uslove kupovine</a>, uključujući dostavu, reklamacije, odustanak i povraćaj sredstava.</span>
              </label>
              {isPreorder && <p className="mt-3 text-xs leading-5 text-black/65">Potvrdom prihvatam prednarudžbinu: sada plaćam 25% ({formatRsd(displayedDeposit)}), a preostalih 75% ({formatRsd(displayedBalance)}) naknadno. Rok isporuke i eventualni troškovi dostave biće naknadno potvrđeni.</p>}
              <div className="mt-4 overflow-hidden"><Turnstile onToken={setCaptchaToken} /></div>
              {error && <p role="alert" className="mt-4 rounded-2xl border border-red-600/20 bg-red-50 p-3.5 text-sm leading-5 text-red-700">{error}</p>}
              <button disabled={!accepted || !captchaToken || status === 'submitting'} className={`group mt-4 flex min-h-14 w-full items-center justify-center gap-2 px-5 transition disabled:cursor-not-allowed ${tone.submit}`}>
                {status === 'submitting' ? 'Priprema plaćanja…' : <>{isPreorder ? `Plati 25% · ${formatRsd(displayedDeposit).replace(',00 RSD', ' RSD')}` : 'Nastavi na plaćanje'} <ChevronRight className="size-5 transition-transform group-hover:translate-x-0.5" /></>}
              </button>
              <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-black/40"><LockKeyhole className="size-3.5" /> Pogon ne čuva broj kartice ni sigurnosni kod</div>
              <a href="tel:+381631505003" className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-black/55 transition hover:text-black"><Phone className="size-3.5" /> Za veću porudžbinu pozovi +381 63 15 05 003</a>
              <nav aria-label="Informacije za kupce" className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-2 text-[11px] text-black/50">
                <a href="/informacije-o-trgovcu" className="underline hover:text-black">Podaci o trgovcu</a>
                <a href="/dostava" className="underline hover:text-black">Dostava</a>
                <a href="/reklamacije" className="underline hover:text-black">Reklamacije</a>
                <a href="/privatnost" className="underline hover:text-black">Privatnost</a>
                <a href="/bezbednost-placanja" className="underline hover:text-black">Bezbednost plaćanja</a>
              </nav>
            </div>
          </aside>
        </form>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs text-black/40 lg:justify-start">
          <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4" /> Bezbedna obrada</span>
          <span className="inline-flex items-center gap-2"><MapPin className="size-4" /> Dostava širom Srbije</span>
          <span className="inline-flex items-center gap-2"><CreditCard className="size-4" /> Plaćanje u RSD</span>
        </div>
      </div>
    </main>
  );
}
