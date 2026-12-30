import { ArrowRight, CreditCard, Gift } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SiteLanguage } from '../../lib/productDetails';
import { isPreorderOpen, PREORDER_ENDS_AT, preorderDeadlineLabel } from '../../lib/preorder.mjs';
import { getPreorderPolicy } from '../../lib/preorder-policy.mjs';

const promotionCopy = {
  sr: {
    label: 'Online ponuda',
    online: 'Online porudžbina',
    order: 'Poruči preko sajta:',
    headline: 'Poklon uz Pogon bicikl',
    gift: 'Kaciga, rukavice ili lanac na poklon',
    action: 'Pogledaj modele',
  },
  en: {
    label: 'Online offer',
    online: 'Online order',
    order: 'Order through the site:',
    headline: 'A gift with every Pogon bike',
    gift: 'Free helmet, gloves, or chain',
    action: 'View models',
  },
  ru: {
    label: 'Онлайн-предложение',
    online: 'Онлайн-заказ',
    order: 'Закажите на сайте:',
    headline: 'Подарок с велосипедом Pogon',
    gift: 'Шлем, перчатки или цепь в подарок',
    action: 'Смотреть модели',
  },
} as const;

type PromotionBannerProps = {
  language: SiteLanguage;
  modelsHref?: string;
  market?: 'serbia' | 'uk';
  preorder?: boolean;
};

export function PromotionBanner({ language, modelsHref = '/#modeli', market = 'serbia', preorder = false }: PromotionBannerProps) {
  const [offerNow, setOfferNow] = useState(() => Date.now());
  const campaignOpen = isPreorderOpen(offerNow) && ['core', 'cargo', 'glide'].some((key) => ['courier', 'pickup'].some((method) => getPreorderPolicy(key, offerNow, undefined, method).allowed));
  useEffect(() => {
    if (market === 'uk' || !preorder || !isPreorderOpen(offerNow)) return;
    const timer = window.setTimeout(() => setOfferNow(Date.now()), Math.min(Math.max(Date.parse(PREORDER_ENDS_AT) - Date.now(), 0) + 20, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [market, offerNow, preorder]);
  const copy = market === 'uk' ? {
    label: 'Pogon UK',
    online: 'Premium European e-bikes',
    order: 'See the road differently:',
    headline: 'European design across the range',
    gift: 'Made for everyday adventure',
    action: 'Discover the range',
  } : preorder ? {
    sr: { label: 'Pretprodaja', online: 'Online prednarudžbina', order: 'Tvoj sledeći Pogon:', headline: campaignOpen ? '10% sada · 90% kasnije' : 'Prednarudžbine trenutno nisu dostupne', gift: campaignOpen ? 'Cena i uslovi pre potvrde porudžbine' : 'Čekamo potvrdu roka i uslova isporuke', action: 'Pogledaj modele' },
    en: { label: 'Preorders', online: 'Online preorder', order: 'Your next Pogon:', headline: campaignOpen ? '10% now · 90% later' : 'Preorders are currently unavailable', gift: campaignOpen ? 'Price and terms before order confirmation' : 'Delivery date and terms await confirmation', action: 'View models' },
    ru: { label: 'Предзаказ', online: 'Онлайн-предзаказ', order: 'Твой следующий Pogon:', headline: campaignOpen ? '10% сейчас · 90% позже' : 'Предзаказ сейчас недоступен', gift: campaignOpen ? 'Цена и условия до подтверждения заказа' : 'Срок и условия доставки ожидают подтверждения', action: 'Смотреть модели' },
  }[language] : promotionCopy[language];
  const Icon = preorder && market !== 'uk' ? CreditCard : Gift;

  if (preorder && market !== 'uk') {
    // Preorder bar: quiet, monochrome announcement strip.
    return (
      <aside className="border-b border-white/10 bg-black text-white" aria-label={copy.label}>
        <a href={modelsHref} className="group mx-auto flex min-h-11 max-w-[1440px] items-center justify-center gap-3 px-4 py-2 text-center font-sans text-[0.6rem] uppercase tracking-[0.2em] sm:gap-5 sm:text-[0.62rem]">
          <span className="hidden font-semibold text-white sm:inline">{copy.label}</span>
          <span className="hidden h-3 w-px bg-white/25 sm:inline-block" aria-hidden="true" />
          <span className="font-semibold text-white">{copy.headline}<span className="mt-0.5 block text-[0.5rem] font-normal tracking-[0.1em] text-white/60 sm:ml-3 sm:mt-0 sm:inline sm:text-[0.58rem]">{language === 'sr' ? 'Do' : language === 'en' ? 'Through' : 'До'} {preorderDeadlineLabel(language)}</span></span>
          <span className="hidden h-3 w-px bg-white/25 md:inline-block" aria-hidden="true" />
          <span className="hidden text-white/60 md:inline">{copy.gift}</span>
          <span className="inline-flex items-center gap-1.5 border-b border-white/40 pb-0.5 font-semibold text-white transition-colors group-hover:border-white">{copy.action}<ArrowRight className="size-3 transition-transform duration-300 group-hover:translate-x-0.5" /></span>
        </a>
      </aside>
    );
  }

  return (
    <aside className="border-b border-black bg-[#7fff00] text-black" aria-label={copy.label}>
      <a href={modelsHref} className="mx-auto flex min-h-[52px] max-w-[1440px] flex-col items-center justify-center px-3 py-1.5 text-center font-sans transition-colors hover:bg-black/5 sm:h-10 sm:min-h-0 sm:flex-row sm:gap-3 sm:px-6 sm:py-0">
        <span className="flex items-center justify-center gap-1.5 sm:hidden">
          <strong className="inline-flex rounded-sm bg-black px-2 py-1 text-[0.72rem] font-extrabold leading-none tracking-[-0.01em] text-[#7fff00]">{copy.headline}</strong>
        </span>
        <span className="mt-1 flex items-center justify-center gap-1 text-[0.58rem] font-medium leading-none text-black/75 sm:hidden">
          <Icon className="size-2.5 shrink-0" />
          <span>{copy.online} · {copy.gift}</span>
        </span>
        <span className="hidden items-center gap-1.5 rounded-full bg-black px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.04em] text-white sm:inline-flex">
          <Icon className="size-3" />{copy.label}
        </span>
        <span className="hidden items-center justify-center gap-1.5 text-[0.72rem] font-semibold leading-none sm:flex">
          <span>{copy.order}</span>
          <strong className="inline-flex border-2 border-black bg-black px-2.5 py-1 text-sm font-extrabold leading-none tracking-[-0.01em] text-[#7fff00] shadow-[2px_2px_0_rgba(255,255,255,0.75)]">{copy.headline}</strong>
          <span>{copy.gift}</span>
        </span>
        <span className="hidden items-center gap-1 text-[0.68rem] font-bold underline underline-offset-2 lg:inline-flex">
          {copy.action}<ArrowRight className="size-3" />
        </span>
      </a>
    </aside>
  );
}
