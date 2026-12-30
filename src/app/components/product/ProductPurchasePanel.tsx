import { useState, type RefObject } from 'react';
import { ArrowRight, CalendarCheck, ChevronDown, CreditCard, LockKeyhole, MessageCircle, ShieldCheck, Wrench } from 'lucide-react';
import { formatRsd, products, type Product, type ProductKey } from '../../../lib/products';
import { localize, type ProductDetails, type SiteLanguage } from '../../../lib/productDetails';
import { productNameFor } from '../../../lib/productNames';
import { preorderDeadlineLabel } from '../../../lib/preorder.mjs';
import { preferredPreorderOffer } from '../../../lib/preorder-display.mjs';
import { preorderBlockerMessage } from '../../../lib/preorder-policy.mjs';
import { formatProductRating, productRatings, productReviews } from '../../../lib/productReviews';
import { ProductRatingStars } from './ProductRatingStars';
import { ProductSpecificationsDropdown } from './ProductSpecificationsDropdown';
import { PreorderKnownFacts } from '../PreorderKnownFacts';

type ProductPurchasePanelProps = {
  details: ProductDetails;
  language: SiteLanguage;
  onBuyNow: (accessoryKeys: ProductKey[]) => void;
  onPreorder: () => void;
  onTestRide: () => void;
  purchasePanelRef: RefObject<HTMLDivElement | null>;
  now: number;
};

const copy = {
  sr: {
    available: 'Prednarudžbine su otvorene', inStock: 'Na stanju', reviews: 'iskustava kupaca', fullPrice: 'Ukupna cena bicikla', vat: 'PDV uključen',
    now: 'Danas plaćaš 10%', advance: 'Avans 10%', preorderPrice: 'Cena za prednarudžbinu', pending: 'Cena i obračun avansa su prikazani informativno. Plaćanje još nije dostupno.', later: 'Preostalih 90%', preorder: 'Prednaruči', buy: 'Kupi sada',
    intro: 'Tvoj sledeći Pogon počinje sa 10%.', note: 'Uslovi za avans, preostali iznos, dostavu i najkasniji rok isporuke prikazani su pre potvrde porudžbine.',
    secure: 'Sigurno kartično plaćanje preko Banca Intesa', test: 'Zakaži test vožnju', whatsapp: 'Imaš pitanje?',
    warranty: '2 godine garancije', service: 'Servis i podrška', equipment: 'Dodaj opremu', accessories: 'Sva oprema',
    accessoriesNote: 'Opremu možeš poručiti zasebno ili dogovoriti sa našim timom.', installments: 'Plaćanje do 12 rata za Banca Intesa kartice.',
    steps: ['Uplati 10% i rezerviši model', 'Preuzimanje ili kurirska dostava', 'Preostalih 90% bankarskim prenosom'],
  },
  en: {
    available: 'Open for preorders', inStock: 'In stock', reviews: 'customer reviews', fullPrice: 'Full bike price', vat: 'VAT included',
    now: 'Pay 10% today', advance: '10% advance', preorderPrice: 'Preorder bike price', pending: 'The price and advance are shown for information. Payment is not yet available.', later: 'Remaining 90%', preorder: 'Preorder', buy: 'Buy now',
    intro: 'Your next Pogon starts with 10%.', note: 'The advance, balance payment, shipping and latest delivery date are shown before you confirm the order.',
    secure: 'Secure card payment through Banca Intesa', test: 'Book a test ride', whatsapp: 'Have a question?',
    warranty: '2-year warranty', service: 'Service and support', equipment: 'Add accessories', accessories: 'All accessories',
    accessoriesNote: 'Order accessories separately or arrange them with our team.', installments: 'Up to 12 instalments for Banca Intesa cards.',
    steps: ['Pay 10% to reserve your model', 'Collection or courier delivery', 'Pay the remaining 90% by bank transfer'],
  },
  ru: {
    available: 'Предзаказ открыт', inStock: 'В наличии', reviews: 'отзывов покупателей', fullPrice: 'Полная цена велосипеда', vat: 'НДС включён',
    now: 'Сейчас — 10%', advance: 'Аванс 10%', preorderPrice: 'Цена по предзаказу', pending: 'Цена и расчёт аванса указаны для информации. Оплата пока недоступна.', later: 'Оставшиеся 90%', preorder: 'Предзаказ', buy: 'Купить сейчас',
    intro: 'Твой следующий Pogon начинается с 10%.', note: 'Условия аванса, оставшейся оплаты, доставки и крайний срок доставки указаны до подтверждения заказа.',
    secure: 'Безопасная оплата картой через Banca Intesa', test: 'Записаться на тест-драйв', whatsapp: 'Есть вопрос?',
    warranty: 'Гарантия 2 года', service: 'Сервис и поддержка', equipment: 'Добавить аксессуары', accessories: 'Все аксессуары',
    accessoriesNote: 'Аксессуары можно заказать отдельно или обсудить с нашей командой.', installments: 'До 12 платежей для карт Banca Intesa.',
    steps: ['Внеси 10% и забронируй модель', 'Самовывоз или курьерская доставка', 'Оставшиеся 90% банковским переводом'],
  },
};

const paidAccessoryKeys: readonly ProductKey[] = ['gps-addon', 'chain', 'helmet', 'helmet-with-visor', 'rearview-mirror', 'gloves', 'phone-holder'];
const offerCopy = {
  sr: { closed: 'Prednarudžbine su zatvorene', until: 'Pretprodaja traje do', closedNote: 'Rok za uplatu avansa je istekao. Kontaktiraj Pogon tim za dostupnost i narednu ponudu.' },
  en: { closed: 'Preorders are closed', until: 'Preorders through', closedNote: 'The deposit payment deadline has passed. Contact the Pogon team for availability and the next offer.' },
  ru: { closed: 'Предзаказ закрыт', until: 'Предзаказ до', closedNote: 'Срок внесения депозита истёк. Уточните наличие и следующее предложение у команды Pogon.' },
};
// Monochrome, square-edged controls in the style of premium automotive configurators.
const primaryAction = 'group inline-flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 bg-black px-6 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-white transition-colors duration-300 hover:bg-[#2b2b2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2';
const secondaryAction = 'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-black/80 bg-white px-2 text-[0.6rem] font-semibold uppercase tracking-[0.1em] whitespace-nowrap text-black sm:px-3 sm:text-[0.62rem] sm:tracking-[0.16em] transition-colors duration-300 hover:bg-black hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2';
const label = 'text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-black/50';
const formatWholeRsd = (amount: number) => `${new Intl.NumberFormat('sr-RS', { maximumFractionDigits: 0 }).format(amount)} RSD`;

export function ProductPurchasePanel({ details, language, onBuyNow, onPreorder, onTestRide, purchasePanelRef, now }: ProductPurchasePanelProps) {
  const t = { ...copy[language], ...offerCopy[language] };
  const offer = preferredPreorderOffer(details.key, details.product.priceRsd, now);
  const isSoldOut = details.product.available === false;
  const rating = productRatings[details.key];
  const [selectedAccessoryKeys, setSelectedAccessoryKeys] = useState<ProductKey[]>([]);
  const paidAccessories = paidAccessoryKeys.map((key) => products.find((product) => product.key === key)).filter((product): product is Product => Boolean(product));
  const selectedTotal = details.product.priceRsd + paidAccessories.filter((product) => selectedAccessoryKeys.includes(product.key)).reduce((sum, product) => sum + product.priceRsd, 0);
  const deposit = offer.depositRsd;
  const showPreorderPrice = offer.campaignOpen;
  const whatsappText = isSoldOut
    ? language === 'sr' ? `Zdravo, zanima me prednarudžbina za ${details.product.name} uz 10% avansa.` : language === 'en' ? `Hi, I am interested in preordering ${details.product.name} with a 10% deposit.` : `Здравствуйте, меня интересует предзаказ ${details.product.name} с депозитом 10%.`
    : language === 'sr' ? `Zdravo, želim da poručim ${details.product.name}.` : language === 'en' ? `Hi, I would like to order ${details.product.name}.` : `Здравствуйте, я хочу заказать ${details.product.name}.`;

  return (
    <div className="min-w-0 lg:pl-10 xl:pl-14">
      <span className="inline-flex items-center gap-3 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-black"><span className="h-px w-8 bg-black" />{isSoldOut ? offer.isOpen ? t.available : t.closed : t.inStock}{isSoldOut && offer.campaignOpen && offer.canAdvertiseDiscount && offer.discountPercent > 0 ? <span className="border border-black px-2 py-1 text-black">−{offer.discountPercent}%</span> : null}</span>
      <p className="mt-5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-black/45">{localize(details.eyebrow, language)}</p>
      <h1 className="mt-2 text-[clamp(2.7rem,4.5vw,4.25rem)] font-black leading-none tracking-[-0.055em] text-[#171b14]">{details.product.name}</h1>
      <a href="#reviews" className="mt-4 inline-flex cursor-pointer flex-wrap items-center gap-2 rounded-md text-xs text-black/55 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#397700]">
        <ProductRatingStars rating={rating} /><strong className="text-black">{formatProductRating(rating)}</strong><span>({productReviews.length} {t.reviews})</span><ArrowRight className="size-3" />
      </a>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-black/60">{localize(details.valueProposition, language)}</p>
      <div className="mt-5 grid grid-cols-3 divide-x divide-black/10 border-y border-black/10 py-4">
        {details.highlights.slice(0, 3).map((item) => <div key={item.value} className="px-3 first:pl-0"><p className="text-base font-black tracking-tight sm:text-lg">{item.value}</p><p className="mt-1 text-[0.62rem] text-black/50">{localize(item.label, language)}</p></div>)}
      </div>

      <div ref={purchasePanelRef} className="mt-6 scroll-mt-32" id="preorder">
        {isSoldOut ? (
          <div className="border-t border-black">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-b border-black/10 py-4"><span className={label}>{showPreorderPrice ? t.preorderPrice : t.fullPrice}</span><span className="ml-auto text-right">{showPreorderPrice && offer.canAdvertiseDiscount && offer.discountPercent > 0 ? <del className="mr-2 text-xs text-black/40">{formatWholeRsd(offer.regularPriceRsd)}</del> : null}<span className="whitespace-nowrap text-3xl font-medium tracking-tight tabular-nums text-black">{formatWholeRsd(showPreorderPrice ? offer.fullPriceRsd : offer.regularPriceRsd)}</span><span className="block text-[0.6rem] text-black/45">{t.vat}</span></span></div>
            <p className="mt-3 text-[0.62rem] uppercase tracking-[0.12em] text-black/55">{t.until} {preorderDeadlineLabel(language)} (CET)</p>
            {showPreorderPrice && <>
            <p className="mt-6 text-[0.95rem] font-light tracking-[-0.01em] text-black/75">{t.intro}</p>
            <div className="mt-4 grid grid-cols-[1.25fr_1fr] gap-6">
              <div><p className={label}>{offer.isOpen ? t.now : t.advance}</p><p className="mt-2 text-[clamp(1.7rem,3.2vw,2.75rem)] font-light leading-none tracking-[-0.04em] tabular-nums text-black">{formatWholeRsd(deposit)}</p></div>
              <div className="border-l border-black/10 pl-6"><p className={label}>{t.later}</p><p className="mt-2 text-lg font-light leading-none tabular-nums text-black/55 sm:text-xl">{formatWholeRsd(offer.balanceRsd)}</p></div>
            </div>
            {!offer.isOpen && <p className="mt-3 text-[0.7rem] leading-relaxed text-black/55">{t.pending}</p>}
            </>}
            <PreorderKnownFacts facts={offer.policy} language={language} className="mt-4 text-[0.7rem] leading-relaxed text-black/60" />
            {offer.isOpen ? <>
            <button type="button" onClick={onPreorder} className={`mt-7 ${primaryAction}`}><span>{t.preorder}</span><span className="inline-flex items-center gap-3 font-normal tracking-[0.12em] text-white/70">{formatWholeRsd(deposit)}<ArrowRight className="size-4 shrink-0 text-white transition-transform duration-300 group-hover:translate-x-1" /></span></button>
            <p className="mt-3 flex items-center gap-1.5 text-[0.62rem] text-black/45"><LockKeyhole className="size-3 shrink-0" />{t.secure}</p>
            <p className="mt-4 text-[0.7rem] leading-relaxed text-black/50">{t.note}</p>
            </> : <><button type="button" disabled className={`mt-6 opacity-45 disabled:cursor-not-allowed ${primaryAction}`}>{t.closed}</button><p className="mt-4 text-[0.7rem] leading-relaxed text-black/50">{offer.policy?.reason && offer.campaignOpen ? preorderBlockerMessage(offer.policy.reason, language) : t.closedNote}</p></>}
          </div>
        ) : (
          <div className="border-t border-black pt-4">
            <p className={label}>{t.fullPrice} · {t.vat}</p><p className="mt-3 text-[clamp(2rem,3.2vw,2.75rem)] font-light leading-none tracking-[-0.04em] tabular-nums">{formatWholeRsd(selectedTotal)}</p><p className="mt-3 text-xs text-black/50">{t.installments}</p>
            <button type="button" onClick={() => onBuyNow(selectedAccessoryKeys)} className={`mt-6 ${primaryAction}`}><span className="inline-flex items-center gap-3"><CreditCard className="size-4" />{t.buy}</span><ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" /></button>
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3"><button type="button" onClick={onTestRide} className={secondaryAction}><CalendarCheck className="size-3.5 shrink-0" />{t.test}</button><a href={`https://wa.me/381631505003?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noreferrer" className={secondaryAction}><MessageCircle className="size-3.5 shrink-0" />{t.whatsapp}</a></div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[0.66rem] text-black/50"><span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-black/70" strokeWidth={1.5} />{t.warranty}</span><span className="inline-flex items-center gap-1.5"><Wrench className="size-3.5 text-black/70" strokeWidth={1.5} />{t.service}</span></div>
      {isSoldOut && offer.isOpen ? <ol className="mt-7 grid grid-cols-3 gap-4 border-t border-black/10 pt-5">{t.steps.map((step, index) => <li key={step} className="text-[0.68rem] leading-snug text-black/55"><span className="block text-[0.62rem] font-semibold tabular-nums tracking-[0.2em] text-black">0{index + 1}</span><span className="mt-2 block h-px w-6 bg-black/25" /><span className="mt-2 block">{step}</span></li>)}</ol> : null}
      <ProductSpecificationsDropdown details={details} language={language} className="mt-5" />
      <details className="group mt-3 rounded-xl border border-black/10 px-4">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-xs font-bold">{t.equipment}<ChevronDown className="size-4 transition-transform group-open:rotate-180" /></summary>
        <div className="space-y-2 border-t border-black/10 pb-4 pt-3">
          {isSoldOut ? <p className="text-xs leading-relaxed text-black/55">{t.accessoriesNote}</p> : paidAccessories.map((product) => <label key={product.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-black/10 p-2.5 hover:bg-[#f3f7ed]"><input type="checkbox" checked={selectedAccessoryKeys.includes(product.key)} onChange={() => setSelectedAccessoryKeys((current) => current.includes(product.key) ? current.filter((key) => key !== product.key) : [...current, product.key])} className="size-4 accent-black" /><img src={product.image} alt="" width={40} height={40} loading="lazy" className="size-10 rounded-md object-cover" /><span className="flex-1 text-xs font-medium">{productNameFor(product, language)}</span><strong className="text-xs">{formatRsd(product.priceRsd)}</strong></label>)}
          <a href={language === 'sr' ? '/oprema/' : `/oprema/?lang=${language}`} className="inline-flex min-h-10 items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-black underline decoration-black/30 underline-offset-[6px] hover:decoration-black">{t.accessories}<ArrowRight className="size-3" /></a>
        </div>
      </details>
    </div>
  );
}
