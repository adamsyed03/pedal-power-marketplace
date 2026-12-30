import { UkFooter } from '../uk/UkFooter';
import { UkLaunchNotice, UK_PRODUCT_FACTS } from '../uk/UkProductInformation';
import { FormEvent, useCallback, useState, useEffect, useRef, lazy, Suspense } from 'react';
import { ImageWithFallback } from './components/ImageWithFallback';
import { Battery, Bike, CloudRain, Smartphone, Zap, Gauge, Shield, ArrowRight, Star, MapPin, Clock, Instagram, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, X, MessageCircle, Phone, CalendarCheck, CheckCircle2, ChevronDown, Truck, Wrench, Calculator, Car, HeartPulse, Fuel, Timer, Sparkles, Cpu, WalletCards, Headphones, Gift, ShoppingCart, Play } from 'lucide-react';
import { motion, AnimatePresence, useScroll, useTransform } from 'motion/react';
import { LeadContactModal } from './components/LeadContactModal';
import { PaymentBranding } from './components/PaymentBranding';
import { PromotionBanner } from './components/PromotionBanner';
import { HeroBackgroundVideo } from './components/HeroBackgroundVideo';
const AdminLeads = lazy(() => import('./components/AdminLeads').then((m) => ({ default: m.AdminLeads })));
const FinanceApp = lazy(() => import('./components/finance/FinanceApp').then((m) => ({ default: m.FinanceApp })));
const TicTacToeGame = lazy(() => import('./components/TicTacToeGame').then((m) => ({ default: m.TicTacToeGame })));
import { submitLead } from '../lib/supabase';
import { trackEvent } from '../lib/analytics';
import { publicAsset } from '../lib/assets';
import { setHomeMetadata, setPageMetadata } from '../lib/seo';
import { formatRsd as formatProductRsd, isProductAvailable, products, type ProductKey } from '../lib/products';
import { languageFromSearch, persistSiteLanguage } from '../lib/productDetails';
import { submitUkLead } from '../uk/ukLeads';
import { UK_PHONE_DISPLAY, UK_PRODUCT_COPY, UK_PRODUCT_PRICES, UK_WHATSAPP_NUMBER, type UkProductKey } from '../uk/ukMarket';
import { ProductVideo } from '../uk/ProductVideo';
import { ukBikeText } from '../uk/ukNames';
import { availableUkProductVideo } from '../uk/productVideos';
import { isPreorderOpen, PREORDER_ENDS_AT, preorderDeadlineLabel } from '../lib/preorder.mjs';
import { preferredPreorderOffer as getPreorderOffer } from '../lib/preorder-display.mjs';

type Language = 'en' | 'sr' | 'ru';
type Localized<T> = Record<Language, T>;

const modelDisplayPosition: Record<string, number> = {
  cargo: 0,
  core: 1,
  glide: 2,
  fold: 3,
};
const MODEL_BAR_SWIPE_THRESHOLD_PX = 40;
const MODEL_BAR_HORIZONTAL_DOMINANCE = 1.25;
const CART_STORAGE_KEY = 'pogon-cart-v1';
const LEGACY_ACCESSORY_CART_STORAGE_KEY = 'pogon-accessory-cart-v1';
type CartState = Partial<Record<ProductKey, number>>;

function readStoredCart(storageKey = CART_STORAGE_KEY, includeLegacy = true): CartState {
  try {
    const stored = localStorage.getItem(storageKey) || (includeLegacy ? localStorage.getItem(LEGACY_ACCESSORY_CART_STORAGE_KEY) : null) || '{}';
    const parsed = JSON.parse(stored) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).filter(([key, quantity]) =>
      products.some((product) => product.key === key && isProductAvailable(product))
      && Number.isSafeInteger(quantity)
      && Number(quantity) > 0
      && Number(quantity) <= 99,
    )) as CartState;
  } catch {
    return {};
  }
}

const homeCopyEn = {
  heroTitle: 'Forget traffic, parking, and fuel.',
  heroSub: 'Electric bikes for everyday city riding. Save time, money, and stress with up to 110 km of declared range.',
  heroPrimary: 'Book a test ride',
  heroSecondary: 'View models',
  finalTitle: 'Choose a model and kickstart your city routine',
  finalBody: "Message us on WhatsApp and we'll help you pick the right Pogon.",
  finalPrimary: 'View models',
  finalSecondary: 'Message on WhatsApp',
  badge: 'Built for Serbian streets',
  premiumSeries: 'Premium Series',
  modelsCopy: 'Three models. One vision. Endless possibilities.',
  bestSeller: 'Best seller',
  recommended: 'Recommended',
  sale: 'Sale',
  newBadge: 'New',
  buyNow: 'Buy now',
  glideDescription: 'A comfortable, reliable electric city bike for everyday use.',
  coreDescription: 'A foldable fat‑tyre city model for extra comfort and control.',
  cargoDescription: 'A compact fat‑tyre work bike for urban transport and deliveries.',
  rearHub: 'Rear hub motor',
  range: 'Range',
  motor: 'Motor',
  weight: 'Weight',
  upTo: 'Up to',
  power: 'Power',
  topSpeed: 'Max speed',
  clickSpecs: 'Click for specs',
  close: 'Close',
  clickHide: 'Tap again to hide',
  customerReviews: 'Voices of Our Riders',
};

const homeCopySr = {
  heroTitle: 'Zaboravi gužvu, parking i gorivo.',
  heroSub: 'Električni bicikli za svakodnevnu vožnju kroz grad. Uštedi vreme, novac i živce.',
  heroPrimary: 'Zakaži test vožnju',
  heroSecondary: 'Pogledaj modele',
  finalTitle: 'Izaberi model i pokreni gradsku rutinu',
  finalBody: 'Javi nam se na WhatsApp i pomoći ćemo ti da izabereš pravi Pogon.',
  finalPrimary: 'Pogledaj modele',
  finalSecondary: 'Javi se na WhatsApp',
  badge: 'Pravljeno za ulice Srbije',
  premiumSeries: 'Premium serija',
  modelsCopy: 'Tri modela. Jedna vizija. Beskonačne mogućnosti.',
  bestSeller: 'Najprodavaniji',
  recommended: 'Preporučeno',
  sale: 'Akcija',
  newBadge: 'Novo',
  buyNow: 'Kupi Sada',
  glideDescription: 'Gradski e-bicikl za udobnu i pouzdanu vožnju svaki dan.',
  coreDescription: 'Skalabilni foldable model sa debelim gumama za kontrolu i stil.',
  cargoDescription: 'Kompaktan radni e-bicikl za gradske dostave i nošenje tereta.',
  rearHub: 'Zadnji motor',
  range: 'Domet',
  motor: 'Motor',
  weight: 'Težina',
  upTo: 'Do',
  power: 'Snaga',
  topSpeed: 'Maks. brzina',
  clickSpecs: 'Kliknite za specifikacije',
  close: 'Zatvori',
  clickHide: 'Kliknite ponovo da sakrijete',
  customerReviews: 'Glasovi Naših Vozača',
};

const homeCopyRu = {
  heroTitle: 'Забудьте о пробках, парковке и топливе.',
  heroSub: 'Электровелосипеды для ежедневных поездок по городу. Экономьте время, деньги и нервы с заявленным запасом хода до 150 км.',
  heroPrimary: 'Записаться на тест-драйв',
  heroSecondary: 'Смотреть модели',
  finalTitle: 'Выбери модель и запусти свой городской ритм',
  finalBody: 'Напиши нам в WhatsApp, и мы поможем выбрать подходящий Pogon.',
  finalPrimary: 'Смотреть модели',
  finalSecondary: 'Написать в WhatsApp',
  badge: 'Создано для улиц Сербии',
  premiumSeries: 'Премиальная серия',
  modelsCopy: 'Три модели. Одна идея. Больше свободы каждый день.',
  bestSeller: 'Хит продаж',
  recommended: 'Рекомендуем',
  sale: 'Акция',
  newBadge: 'Новинка',
  buyNow: 'Купить сейчас',
  glideDescription: 'Комфортный и надёжный городской электровелосипед на каждый день.',
  coreDescription: 'Складная городская модель с широкими шинами для комфорта и контроля.',
  cargoDescription: 'Компактный рабочий электровелосипед для городских поездок и доставок.',
  rearHub: 'Заднее мотор-колесо',
  range: 'Запас хода',
  motor: 'Мотор',
  weight: 'Вес',
  upTo: 'До',
  power: 'Мощность',
  topSpeed: 'Макс. скорость',
  clickSpecs: 'Нажми, чтобы увидеть характеристики',
  close: 'Закрыть',
  clickHide: 'Нажми ещё раз, чтобы скрыть',
  customerReviews: 'Отзывы наших райдеров',
};

const homeCopy: Localized<typeof homeCopyEn> = {
  en: homeCopyEn,
  sr: homeCopySr,
  ru: homeCopyRu,
};

function ScrollColorWord({
  word,
  index,
  total,
  progress,
  isLast,
}: {
  word: string;
  index: number;
  total: number;
  progress: ReturnType<typeof useScroll>['scrollYProgress'];
  isLast: boolean;
}) {
  const start = index / total;
  const end = Math.min(1, start + 0.18);
  const color = useTransform(progress, [start, end], ['rgba(3,2,19,0.18)', 'rgba(3,2,19,1)']);

  return (
    <motion.span style={{ color }} className="inline-block">
      {word}
      {isLast ? '' : '\u00a0'}
    </motion.span>
  );
}

function ScrollColorSentence({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const words = text.split(' ');
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 82%', 'end 42%'],
  });

  return (
    <div ref={ref} className="mx-auto max-w-3xl">
      <p className="text-balance text-[1.35rem] font-black leading-[1.08] tracking-tight sm:text-3xl lg:text-4xl">
        {words.map((word, index) => (
          <ScrollColorWord
            key={`${word}-${index}`}
            word={word}
            index={index}
            total={words.length}
            progress={scrollYProgress}
            isLast={index === words.length - 1}
          />
        ))}
      </p>
    </div>
  );
}

export default function App({ market = 'serbia', heroVideoTest = false }: { market?: 'serbia' | 'uk'; heroVideoTest?: boolean }) {
  const isUk = market === 'uk';
  const cartStorageKey = isUk ? 'pogon-cart-uk-v1' : CART_STORAGE_KEY;
  // Keep the first browser render identical to the build-time render. Browser-only
  // preferences are restored immediately after hydration.
  const [lang, setLang] = useState<Language>(isUk ? 'en' : 'sr');
  const [offerNow, setOfferNow] = useState(() => Date.now());
  useEffect(() => {
    if (isUk || !isPreorderOpen(offerNow)) return;
    const timer = window.setTimeout(() => setOfferNow(Date.now()), Math.min(Math.max(Date.parse(PREORDER_ENDS_AT) - Date.now(), 0) + 20, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [isUk, offerNow]);
  const [cart, setCart] = useState<CartState>({});
  const [hasRestoredCart, setHasRestoredCart] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(0);
  const [activeGalleryImages, setActiveGalleryImages] = useState<Record<string, number>>({});
  const [activeLightboxProduct, setActiveLightboxProduct] = useState<string | null>(null);
  const changeLanguage = (next: Language) => {
    persistSiteLanguage(next);
    setLang(next);
  };
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [leadModalSource, setLeadModalSource] = useState<string | null>(null);
  const [isContactWidgetOpen, setIsContactWidgetOpen] = useState(false);
  const [showModelsShortcut, setShowModelsShortcut] = useState(false);
  const [isGameLoaded, setIsGameLoaded] = useState(false);
  const [isGameOpen, setIsGameOpen] = useState(false);
  const [isGameLauncherCompact, setIsGameLauncherCompact] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [testRideForm, setTestRideForm] = useState({ name: '', phone: '', city: '', preferredTime: '' });
  const [testRideFormStatus, setTestRideFormStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [showLeadPopup, setShowLeadPopup] = useState(false);
  const [popupPhone, setPopupPhone] = useState('');
  const [popupSubmitted, setPopupSubmitted] = useState(false);
  const [popupSubmitting, setPopupSubmitting] = useState(false);
  const [popupError, setPopupError] = useState('');
  const [isRangeCalculatorOpen, setIsRangeCalculatorOpen] = useState(false);
  const [rangeCalculator, setRangeCalculator] = useState({
    riderKg: 80,
    averageSpeed: 22,
    voltage: 48,
    ampHours: 25,
    chemistry: 'lithium' as 'lithium' | 'lead',
  });
  const [savingsQuiz, setSavingsQuiz] = useState({
    dailyKm: 20,
    fuelPrice: isUk ? 1.45 : 200,
    fuelConsumption: 9,
  });
  const popupShownRef = useRef(false);
  const productScrollRef = useRef<HTMLDivElement | null>(null);
  const modelBarSwipeRef = useRef<{ pointerId: number; startX: number; startY: number; startIndex: number } | null>(null);
  const savingsQuizRef = useRef<HTMLElement | null>(null);
  const pageRootRef = useRef<HTMLDivElement | null>(null);
  const scrollLockTimeout = useRef<number | null>(null);
  const pageScrollTimeout = useRef<number | null>(null);
  const defaultCopy = homeCopy[lang];
  const copy = isUk ? {
    ...defaultCopy,
    heroTitle: 'choose adventure.',
    heroSub: 'a premium european feel at the frontier of the micromobility revolution',
    badge: 'A premium European e-bike brand',
    premiumSeries: 'European Premium Series',
    modelsCopy: 'Four premium models. One European vision. A world of possibilities.',
    heroPrimary: 'Contact the UK team',
    buyNow: 'Register interest',
    range: 'Catalogue range estimate*',
    finalTitle: 'Choose your Pogon. Find a new way forward.',
    finalBody: 'Contact the UK team with your questions about the upcoming launch.',
    finalSecondary: 'Contact UK team',
  } : defaultCopy;
  const tr = <T,>(translations: Localized<T>) => translations[lang];
  const cartEntries = products
    .map((product) => ({ product, quantity: cart[product.key] || 0 }))
    .filter((entry) => entry.quantity > 0 && isProductAvailable(entry.product));
  const cartQuantity = cartEntries.reduce((sum, entry) => sum + entry.quantity, 0);
  const cartTotal = cartEntries.reduce((sum, entry) => sum + entry.product.priceRsd * entry.quantity, 0);
  const cartDisplayTotal = isUk
    ? cartEntries.reduce((sum, entry) => sum + UK_PRODUCT_PRICES[entry.product.key].amount * entry.quantity, 0)
    : cartTotal;
  const updateCartQuantity = (key: ProductKey, quantity: number) => {
    const product = products.find((entry) => entry.key === key);
    if (!product || !isProductAvailable(product)) return;
    setCart((current) => {
      const next = { ...current };
      if (quantity <= 0) delete next[key];
      else next[key] = Math.min(quantity, 99);
      return next;
    });
  };
  const continueToCartCheckout = () => {
    const cartParameter = cartEntries.map(({ product, quantity }) => `${product.key}:${quantity}`).join(',');
    if (!cartParameter) return;
    if (isUk) {
      setIsCartOpen(false);
      openLeadModal('uk-cart-enquiry');
      return;
    }
    trackEvent('checkout_started', { source: 'shared-cart', items: cartQuantity });
    window.location.assign(`/checkout?cart=${encodeURIComponent(cartParameter)}`);
  };

  useEffect(() => {
    const requestedLanguage = isUk ? 'en' : languageFromSearch(window.location.search);
    setLang(requestedLanguage);
    if (!isUk && new URLSearchParams(window.location.search).has('lang')) persistSiteLanguage(requestedLanguage);
    setCart(isUk ? {} : readStoredCart(cartStorageKey, true));
    setHasRestoredCart(true);
  }, [cartStorageKey, isUk]);

  useEffect(() => {
    if (isUk) trackEvent('uk_page_view', { market: 'UK', path: window.location.pathname, hero_video_test: heroVideoTest });
  }, [heroVideoTest, isUk]);

  useEffect(() => {
    if (!hasRestoredCart) return;
    if (isUk) return;
    try { localStorage.setItem(cartStorageKey, JSON.stringify(cart)); } catch { /* Cart remains available for this visit. */ }
  }, [cart, cartStorageKey, hasRestoredCart, isUk]);

  useEffect(() => {
    if (!isCartOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isCartOpen]);
  const heroBenefits = isUk ? [
    { value: 'Premium', label: 'European design' },
    { value: 'UK launch', label: 'Enquiries open' },
    { value: '4 models', label: 'One premium range' },
  ] : [
    {
      value: tr({ sr: 'Do 110 km', en: 'Up to 110 km', ru: 'До 110 км' }),
      label: tr({ sr: 'Dometa', en: 'Range', ru: 'Запас хода' }),
    },
    {
      value: tr({ sr: 'Do 12 rata', en: 'Up to 12 payments', ru: 'До 12 платежей' }),
      label: tr({ sr: 'Finansiranje', en: 'Financing', ru: 'Рассрочка' }),
    },
    {
      value: tr({ sr: '2 godine', en: '2 years', ru: '2 года' }),
      label: tr({ sr: 'Garancije', en: 'Warranty', ru: 'Гарантия' }),
    },
  ];
  const mobileHeroCopy = isUk ? {
    title: 'See life through a different lens.',
    subtitle: 'Premium European electric bikes made for everyday adventure.',
    secondary: 'Discover Pogon',
  } : tr({
    sr: {
      title: 'Pogon električni bicikli',
      subtitle: 'Auto je za more, Pogon je za grad',
      secondary: 'Zašto Pogon',
    },
    en: {
      title: 'Pogon electric bikes',
      subtitle: 'Electric bikes for city commutes and plans that don’t wait.',
      secondary: 'Why Pogon',
    },
    ru: {
      title: 'Pogon электровелосипеды',
      subtitle: 'Электровелосипеды для города и ежедневных поездок.',
      secondary: 'Почему Pogon',
    },
  });
  const gameLauncherCopy = tr({
    sr: { aria: 'Igraj iks-oks i osvoji nagradu', compact: 'Igraj i osvoji', highlight: 'Osvoji poklon', action: 'Igraj iks-oks' },
    en: { aria: 'Play tic-tac-toe and win a gift', compact: 'Play and win', highlight: 'Win a gift', action: 'Play tic-tac-toe' },
    ru: { aria: 'Играй в крестики-нолики и выиграй подарок', compact: 'Играй и выиграй', highlight: 'Выиграй подарок', action: 'Играй в крестики-нолики' },
  });
  const normalizedPath = typeof window === 'undefined' ? '' : window.location.pathname.replace(/\/+$/, '');
  const isSavingsQuizRoute = normalizedPath === '/kviz';

  useEffect(() => {
    if (normalizedPath === '/admin' || new URLSearchParams(window.location.search).get('admin') === '1') return;
    if (normalizedPath !== '' && !isSavingsQuizRoute) return;

    if (isSavingsQuizRoute) {
      const quizContent = {
        sr: {
          title: 'Kalkulator uštede za električni bicikl | Pogon',
          description: 'Izračunaj koliko možeš da uštediš zamenom gradskih vožnji automobilom za električni bicikl.',
          language: 'sr-Latn',
        },
        en: {
          title: 'Electric bike savings calculator | Pogon',
          description: 'Estimate how much you could save by replacing city car journeys with an electric bike.',
          language: 'en',
        },
        ru: {
          title: 'Калькулятор экономии на электровелосипеде | Pogon',
          description: 'Рассчитайте экономию при замене городских поездок на автомобиле электровелосипедом.',
          language: 'ru',
        },
      }[lang];
      const path = lang === 'sr' ? '/kviz' : `/kviz?lang=${lang}`;

      setPageMetadata({
        ...quizContent,
        path,
        structuredData: {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: quizContent.title,
          description: quizContent.description,
          url: `https://ridepogon.com${path}`,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'RSD' },
        },
      });

      const nextUrl = `${path}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
      return;
    }

    setHomeMetadata(lang);

    const nextUrl = lang === 'sr' ? '/' : `/?lang=${lang}`;
    window.history.replaceState(window.history.state, '', `${nextUrl}${window.location.hash}`);
  }, [isSavingsQuizRoute, lang, normalizedPath]);
  const batteryWh = Math.round(rangeCalculator.voltage * rangeCalculator.ampHours);
  const chemistryFactor = rangeCalculator.chemistry === 'lead' ? 0.5 : 0.9;
  const batteryHealth = 0.8;
  const usableBatteryWh = Math.round(batteryWh * chemistryFactor * batteryHealth);
  const legalMotorWatts = 250;
  const bikeKg = 40;
  const cargoKg = 0;
  const temperatureC = 20;
  const totalWeightKg = rangeCalculator.riderKg + bikeKg + cargoKg;
  const extraWeightKg = Math.max(0, totalWeightKg - 100);
  const weightPenalty = extraWeightKg * 0.045;
  const speedPenalty = rangeCalculator.averageSpeed > 20
    ? (rangeCalculator.averageSpeed - 20) * 0.3
    : rangeCalculator.averageSpeed < 16
    ? (16 - rangeCalculator.averageSpeed) * 0.15
    : 0;
  const temperaturePenalty = (temperatureC < 10 ? 1 : 0) + (temperatureC < 0 ? 2.2 : 0);
  const assistBaseWhPerKm = 7.5;
  const whPerKm = Math.max(
    7,
    Math.min(
      assistBaseWhPerKm
      + weightPenalty
      + speedPenalty
      + temperaturePenalty,
      25,
    ),
  );
  const estimatedRangeKm = Math.max(1, Math.round(usableBatteryWh / whPerKm));
  const rangeLowKm = Math.max(1, Math.round(usableBatteryWh / (whPerKm * 1.15)));
  const rangeHighKm = Math.max(1, Math.round(usableBatteryWh / (whPerKm * 0.9)));
  const fullAssistHours = usableBatteryWh / legalMotorWatts;
  const updateRangeCalculator = (key: 'riderKg' | 'averageSpeed' | 'voltage' | 'ampHours', value: number) => {
    if (!Number.isFinite(value)) return;
    setRangeCalculator((current) => ({ ...current, [key]: value }));
  };
  const updateSavingsQuiz = (key: 'dailyKm' | 'fuelPrice' | 'fuelConsumption', value: number) => {
    if (!Number.isFinite(value)) return;
    setSavingsQuiz((current) => ({ ...current, [key]: value }));
  };
  const dailyFuelCost = (savingsQuiz.dailyKm * savingsQuiz.fuelConsumption * savingsQuiz.fuelPrice) / 100;
  const dailyElectricCost = savingsQuiz.dailyKm * (isUk ? 0.02 : 0.5);
  const monthlySavings = Math.max(0, Math.round((dailyFuelCost - dailyElectricCost) * 30));
  const yearlySavings = Math.max(0, Math.round((dailyFuelCost - dailyElectricCost) * 365));
  const yearlyCo2Kg = Math.max(0, Math.round((savingsQuiz.dailyKm * 365 * savingsQuiz.fuelConsumption * 2.31) / 100));
  const formatMoney = (value: number) => isUk
    ? new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(value)
    : `${new Intl.NumberFormat('sr-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} RSD`;
  const defaultUi = tr({
    sr: {
        navModels: 'Modeli',
        navTechnology: 'Tehnologija',
        navReviews: 'Iskustva',
        navAccessories: 'Oprema',
        navPartners: 'Partneri',
        navContact: 'Kontakt',
        specs: 'Specifikacije',
        innovation: 'Inovacija',
        technologyTitle: 'Tehnologija Koja Pokreće',
        technologyCards: [
          { title: 'Napredna Baterija', body: 'Samsung SDI ćelije sa inteligentnim BMS sistemom za optimalnu autonomiju' },
          { title: 'Električna asistencija', body: 'Motor od 250 W u zadnjem točku pruža mirnu i pouzdanu podršku tokom gradske vožnje' },
          { title: 'Smart Kontrola', body: 'Kolor displej sa GPS navigacijom i praćenjem performansi' },
          { title: 'Sigurnost', body: 'Shimano hidraulične kočnice i integrisani LED svetlosni sistem' },
        ],
        reviewsEyebrow: 'Iskustva',
        services: [
          { title: 'GPS sigurnosni sistemi', body: 'Pametni sistem za sigurnost i zaštitu tokom svake vožnje' },
          { title: '2 Godine Garancije', body: 'Proširena garancija na sve komponente i besplatni servis prve godine' },
          { title: 'Test Vožnja', body: 'Zakažite besplatnu test vožnju u test centrima u Beogradu, Novom Sadu, Kragujevcu i Nišu' },
        ],
        ctaBullets: ['GPS sigurnosni sistemi', '2 godine garancije', 'Transparentna cena'],
        footerBody: 'Lideri u premium električnim biciklima. Transformišemo urbanu mobilnost jednu vožnju po vožnju.',
        footerProducts: 'Proizvodi',
        footerCompare: 'Uporedi Modele',
        footerSupport: 'Podrška',
        footerSupportLinks: ['Test Vožnja', 'Servisi', 'Garancija'],
        footerCompany: 'Kompanija',
        footerCompanyLinks: ['O Nama', 'Kontakt', 'Karijera', 'Blog'],
        copyright: 'Sva prava zadržana.',
        footerLegal: ['Privatnost', 'Uslovi', 'Kolačići'],
      },
    en: {
        navModels: 'Models',
        navTechnology: 'Technology',
        navReviews: 'Reviews',
        navAccessories: 'Accessories',
        navPartners: 'Partners',
        navContact: 'Contact',
        specs: 'Specifications',
        innovation: 'Innovation',
        technologyTitle: 'Technology That Moves You',
        technologyCards: [
          { title: 'Advanced Battery', body: 'Samsung SDI cells with an intelligent BMS system for optimal range' },
          { title: 'Electric assistance', body: 'A 250 W rear-hub motor provides smooth, reliable support for everyday city riding' },
          { title: 'Smart Control', body: 'Color display with GPS navigation and performance tracking' },
          { title: 'Safety', body: 'Shimano hydraulic brakes and an integrated LED lighting system' },
        ],
        reviewsEyebrow: 'Reviews',
        services: [
          { title: 'GPS security systems', body: 'Smart security and protection for every ride' },
          { title: '2-Year Warranty', body: 'Extended warranty on all components and free service in the first year' },
          { title: 'Test Ride', body: 'Book a free test ride at a test centre in Belgrade, Novi Sad, Kragujevac or Niš' },
        ],
        ctaBullets: ['GPS security systems', '2-year warranty', 'Transparent pricing'],
        footerBody: 'Leaders in premium electric bikes. Transforming urban mobility one ride at a time.',
        footerProducts: 'Products',
        footerCompare: 'Compare Models',
        footerSupport: 'Support',
        footerSupportLinks: ['Test Ride', 'Service', 'Warranty'],
        footerCompany: 'Company',
        footerCompanyLinks: ['About Us', 'Contact', 'Careers', 'Blog'],
        copyright: 'All rights reserved.',
        footerLegal: ['Privacy', 'Terms', 'Cookies'],
      },
    ru: {
        navModels: 'Модели',
        navTechnology: 'Технологии',
        navReviews: 'Отзывы',
        navAccessories: 'Аксессуары',
        navPartners: 'Партнёры',
        navContact: 'Контакт',
        specs: 'Характеристики',
        innovation: 'Инновации',
        technologyTitle: 'Технологии, которые двигают тебя вперёд',
        technologyCards: [
          { title: 'Современная батарея', body: 'Ячейки Samsung SDI и умная BMS-система для оптимального запаса хода' },
          { title: 'Электрическая поддержка', body: 'Мотор мощностью 250 Вт в заднем колесе обеспечивает плавную и надёжную поддержку в городе' },
          { title: 'Умное управление', body: 'Цветной дисплей с GPS-навигацией и отслеживанием показателей' },
          { title: 'Безопасность', body: 'Гидравлические тормоза Shimano и встроенная LED-система освещения' },
        ],
        reviewsEyebrow: 'Отзывы',
        services: [
          { title: 'GPS-системы безопасности', body: 'Умная защита и спокойствие в каждой поездке' },
          { title: 'Гарантия 2 года', body: 'Расширенная гарантия на все компоненты и бесплатный сервис в первый год' },
          { title: 'Тест-драйв', body: 'Запишись на бесплатный тест-драйв в тест-центре в Белграде, Нови-Саде, Крагуеваце или Нише' },
        ],
        ctaBullets: ['GPS-системы безопасности', 'Гарантия 2 года', 'Прозрачная цена'],
        footerBody: 'Лидеры в премиальных электровелосипедах. Меняем городскую мобильность, поездка за поездкой.',
        footerProducts: 'Продукты',
        footerCompare: 'Сравнить модели',
        footerSupport: 'Поддержка',
        footerSupportLinks: ['Тест-драйв', 'Сервис', 'Гарантия'],
        footerCompany: 'Компания',
        footerCompanyLinks: ['О нас', 'Контакты', 'Карьера', 'Блог'],
        copyright: 'Все права защищены.',
        footerLegal: ['Конфиденциальность', 'Условия', 'Cookies'],
      },
  });
  const ui = isUk ? {
    ...defaultUi,
    navPartners: 'Why Pogon',
    ctaBullets: ['UK launch enquiries', 'Planned two-year warranty', 'Indicative GBP prices'],
    services: [
      { title: 'Connected features', body: 'Proposed app and GPS features depend on the final UK model and service arrangements.' },
      { title: 'Warranty plans', body: 'A two-year commercial warranty is planned, in addition to statutory consumer rights.' },
      { title: 'UK enquiries', body: 'Contact the UK team about final specifications, availability and support.' },
    ],
    footerBody: 'A premium European electric bike brand, created for everyday adventure and a different way of seeing the road ahead.',
    footerSupportLinks: ['UK enquiry', 'Service information', 'Product questions'],
    footerCompanyLinks: ['About Pogon', 'Contact', 'UK launch', 'Models'],
  } : defaultUi;
  const whatsappNumber = isUk ? UK_WHATSAPP_NUMBER : '381631505003';
  const phoneHref = 'tel:+381631505003';
  const phoneDisplay = '063 15 05 003';
  const buildWhatsappLink = (text: string) => isUk && !whatsappNumber ? '/uk/contact' : `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
  const testRideWhatsappText = tr({
    sr: 'Zdravo, želim da zakažem test vožnju Pogon e-bike-a.',
    en: 'Hi, I want to book a Pogon e-bike test ride.',
    ru: 'Привет! Хочу записаться на тест-драйв электровелосипеда Pogon.',
  });
  const whatsappHref = buildWhatsappLink(testRideWhatsappText);
  const popupWhatsappHref = isUk ? whatsappHref : buildWhatsappLink(tr({
    sr: 'Zdravo, želim da poručim Pogon bicikl. Možete li da mi pomognete oko izbora modela i detalja porudžbine?',
    en: 'Hi, I would like to order a Pogon bike. Could you help me choose a model and discuss the order details?',
    ru: 'Здравствуйте! Хочу заказать велосипед Pogon. Поможете выбрать модель и обсудить детали заказа?',
  }));
  const closeLeadModal = useCallback(() => setLeadModalSource(null), []);
  const openContactWidget = useCallback(() => setIsContactWidgetOpen(true), []);
  const closeContactWidget = useCallback(() => setIsContactWidgetOpen(false), []);
  const preorderModel = leadModalSource?.startsWith('preorder-')
    ? products.find((product) => product.key === leadModalSource.replace('preorder-', ''))?.name
    : undefined;
  const openLeadModal = (source: string) => {
    if (isUk) { window.location.assign('/uk/contact'); return; }
    const event = isUk
      ? source.startsWith('model-') || source.startsWith('purchase-') ? 'uk_model_interest' : 'uk_primary_cta_click'
      : source.startsWith('preorder-') ? 'preorder_click' : source.includes('hero') ? 'primary_cta_click' : 'test_ride_click';
    trackEvent(event, { source, ...(isUk ? { market: 'uk' } : {}) });
    setLeadModalSource(source);
  };
  const handlePhoneClick = (source: string) => trackEvent('phone_call_click', { source });
  const handleWhatsappClick = (source: string) => trackEvent(isUk ? 'uk_phone_click' : 'whatsapp_click', { source, channel: 'whatsapp', ...(isUk ? { market: 'uk' } : {}) });
  const handleModelsShortcutClick = () => {
    const modelsSection = document.getElementById('modeli');
    if (!modelsSection) return;

    const navHeight = document.querySelector('[data-site-header]')?.clientHeight ?? 0;
    const targetTop = Math.max(0, modelsSection.getBoundingClientRect().top + window.scrollY - navHeight - 8);
    trackEvent('models_shortcut_click', { source: 'floating-scroll-shortcut' });
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };
  const openGame = () => {
    setIsGameLoaded(true);
    setIsGameOpen(true);
  };
  const viewModelsFromGame = () => {
    setIsGameOpen(false);
    trackEvent('models_shortcut_click', { source: 'tic-tac-toe-win' });
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const container = productScrollRef.current;
        if (!container) return;
        const cards = Array.from(container.children) as HTMLElement[];
        const target = cards[activeProduct] ?? cards[0] ?? container;
        target.scrollIntoView({ behavior, block: 'center', inline: 'center' });
      });
    });
  };

  useEffect(() => {
    const modelsSection = document.getElementById('modeli');
    if (!modelsSection) return;

    let animationFrame = 0;
    const updateShortcutVisibility = () => {
      animationFrame = 0;
      const modelsRect = modelsSection.getBoundingClientRect();
      const modelsAreVisible = modelsRect.top < window.innerHeight * 0.85 && modelsRect.bottom > window.innerHeight * 0.15;
      const hasStartedScrolling = window.scrollY > Math.min(320, window.innerHeight * 0.35);
      setShowModelsShortcut(hasStartedScrolling && !modelsAreVisible);
    };
    const scheduleVisibilityUpdate = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(updateShortcutVisibility);
    };

    updateShortcutVisibility();
    window.addEventListener('scroll', scheduleVisibilityUpdate, { passive: true });
    window.addEventListener('resize', scheduleVisibilityUpdate);
    return () => {
      window.removeEventListener('scroll', scheduleVisibilityUpdate);
      window.removeEventListener('resize', scheduleVisibilityUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  useEffect(() => {
    let animationFrame = 0;
    const updateGameLauncher = () => {
      animationFrame = 0;
      setIsGameLauncherCompact(window.scrollY > 96);
    };
    const scheduleUpdate = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(updateGameLauncher);
    };

    updateGameLauncher();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  useEffect(() => {
    if (!isSavingsQuizRoute) return;

    const scrollTimeout = window.setTimeout(() => {
      savingsQuizRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      savingsQuizRef.current?.focus({ preventScroll: true });
      trackEvent('savings_quiz_route_view', { path: window.location.pathname });
    }, 250);

    return () => window.clearTimeout(scrollTimeout);
  }, [isSavingsQuizRoute, isUk]);
  const footerSupportMessages = tr({
    sr: [
        'Zdravo, želim da zakažem test vožnju.',
        'Zdravo, zanima me servis za Pogon bicikl.',
        'Zdravo, imam pitanje oko garancije za Pogon.',
      ],
    en: [
        'Hi, I want to book a test ride.',
        'Hi, I have a question about Pogon service.',
        'Hi, I have a question about the Pogon warranty.',
      ],
    ru: [
        'Привет! Хочу записаться на тест-драйв.',
        'Привет! Интересует сервис для велосипеда Pogon.',
        'Привет! Есть вопрос по гарантии Pogon.',
      ],
  });
  const preModelsSentence = tr({
    sr: 'Pogon je e-bike za gradsku rutinu: stabilan, udoban i spreman da proveriš vožnju pre nego što odlučiš.',
    en: 'Pogon is an e-bike for city routines: stable, comfortable and ready to test before you decide.',
    ru: 'Pogon, электровелосипед для городского ритма: устойчивый, удобный и готовый к тест-драйву, прежде чем ты примешь решение.',
  });
  type CustomerReview = {
    name: string;
    location: string;
    rating: number;
    text: Localized<string>;
    photo?: {
      src: string;
      alt: string;
      caption: Localized<string>;
    };
  };

  const reviews: CustomerReview[] = [
    {
      name: 'Vuk Rankovic',
      location: 'Beograd',
      rating: 5,
      photo: {
        src: publicAsset('vukglidereview.jpg'),
        alt: 'Pogon Glide električni bicikl korisnika Vuka pored jezera u Beogradu',
        caption: {
          sr: 'Fotografija kupca · Pogon Glide',
          en: 'Customer photo · Pogon Glide',
          ru: 'Фото клиента · Pogon Glide',
        },
      },
      text: {
        sr: 'Ovaj Pogon model je totalno promenio moje gradske vožnje: tiho, snažno i pouzdano.',
        en: 'This Pogon model totally changed my city rides: quiet, powerful and reliable.',
        ru: 'Эта модель Pogon полностью изменила мои поездки по городу: тихая, мощная и надёжная.',
      },
    },
    {
      name: 'Andreas Spanoudis',
      location: 'Beograd',
      rating: 5,
      text: {
        sr: 'Brza dostava, sjajan osećaj na putu i odlična podrška. Preporučujem svima.',
        en: 'Fast delivery, great ride feel and excellent support. I recommend it to everyone.',
        ru: 'Быстрая доставка, отличные ощущения на дороге и прекрасная поддержка. Рекомендую всем.',
      },
    },
    {
      name: 'Ana Sunjka',
      location: 'Novi Sad',
      rating: 5,
      text: {
        sr: 'Savršeno uklopljen u gradski ritam, dobro drži put i baterija traje dugo.',
        en: 'Perfectly matched to the city rhythm, handles well and the battery lasts long.',
        ru: 'Идеально подходит для городского ритма, хорошо держит дорогу, а батареи хватает надолго.',
      },
    },
    {
      name: 'Aleksa Djuraskovic',
      location: 'Niš',
      rating: 5,
      text: {
        sr: 'Mekano ubrzanje, stabilnost i lep dizajn. Najbolja kupovina ove godine.',
        en: 'Smooth acceleration, stability and great design. Best purchase this year.',
        ru: 'Плавный разгон, устойчивость и красивый дизайн. Лучшая покупка в этом году.',
      },
    },
    {
      name: 'Matija Ilic',
      location: 'Novi Sad',
      rating: 5,
      text: {
        sr: 'Vožnja je sada zabavna, bez gužvi i bez stresa. Pogon je odličan izbor.',
        en: 'Riding is fun now, no traffic lines and no stress. Pogon is an excellent choice.',
        ru: 'Теперь поездки стали приятными: без пробок и стресса. Pogon, отличный выбор.',
      },
    },
    {
      name: 'Marko Jovanovic',
      location: 'Beograd',
      rating: 5,
      text: {
        sr: 'Odličan odnos cene i kvaliteta. Svaki dan sa osmehom idem na posao.',
        en: 'Great value for money. Now I go to work with a smile every day.',
        ru: 'Отличное соотношение цены и качества. Каждый день еду на работу с улыбкой.',
      },
    },
    {
      name: 'Matija Jovovic',
      location: 'Niš',
      rating: 4,
      text: {
        sr: 'Vozilo je veoma stabilno, samo bi voleo da ima još jedan mod vožnje.',
        en: 'The bike is very stable, I just wish it had one more riding mode.',
        ru: 'Велосипед очень устойчивый, хотелось бы только ещё один режим езды.',
      },
    },
    {
      name: 'Marija Antic',
      location: 'Novi Sad',
      rating: 4,
      text: {
        sr: 'Bicikl je odličan, samo je malo teži za žene pri nošenju uz stepenice.',
        en: 'The bike is excellent, just a bit heavy for women when carrying it up stairs.',
        ru: 'Велосипед отличный, просто немного тяжеловат, если нести его по лестнице.',
      },
    },
    {
      name: 'Elena Nikolaou',
      location: 'Beograd',
      rating: 4,
      text: {
        sr: 'Dizajn je fenomenalan, a komponente solidne. Jedino je sedište moglo biti mekše.',
        en: 'The design is phenomenal and components are solid. Only the seat could be softer.',
        ru: 'Дизайн прекрасный, компоненты хорошие. Только сиденье могло бы быть мягче.',
      },
    },
    {
      name: 'Luka Maric',
      location: 'Zemun',
      rating: 4,
      text: {
        sr: 'Lagan za upravljanje i brz. Malo je težak za nošenje stepenicama.',
        en: 'Easy to handle and fast. A bit heavy for carrying up stairs.',
        ru: 'Легко управляется и быстро едет. Немного тяжеловат для переноски по лестнице.',
      },
    },
  ];

  const reviewLoop = [...reviews, ...reviews];

  const reviewText = (review: { text: Localized<string> }) => review.text[lang];
  const trustBadges = isUk ? ['UK launch enquiries', 'Final specifications before purchase', 'Consumer rights protected'] : tr({
    sr: ['Test vožnja dostupna', 'Servis i podrška', 'Dostava dostupna', 'Legalno za vožnju', 'Garancija'],
    en: ['Test ride available', 'Service and support', 'Delivery available', 'Road legal', 'Warranty'],
    ru: ['Есть тест-драйв', 'Сервис и поддержка', 'Есть доставка', 'Разрешён на дорогах', 'Гарантия'],
  });
  const faqItems = isUk ? [
    { question: 'Can I order a bicycle now?', answer: 'UK pages collect enquiries only. No payment or reservation is taken.' },
    { question: 'Are UK specifications and road use verified?', answer: 'Final power rating, cut-off, throttle operation, markings and conformity evidence need verification before UK sales. No road-legal claim is made.' },
    { question: 'What is the range?', answer: 'Catalogue estimates vary by model and depend on rider and cargo weight, terrain, temperature, assistance level and battery condition. Final UK battery configuration is to be confirmed.' },
    { question: 'How will delivery and support work?', answer: 'UK delivery charges, regions, timings and service arrangements will be confirmed before any purchase. Contact the UK team to ask about the launch.' },
  ] : tr({
    sr: [
        { question: 'Koliki je domet?', answer: 'Realni domet zavisi od rute, težine vozača, temperature i nivoa asistencije. Najbolje ga proveriš na test vožnji.' },
        { question: 'Da li mogu da probam bicikl pre kupovine?', answer: 'Da. Besplatne test vožnje zakazuju se u Beogradu, Novom Sadu, Kragujevcu i Nišu, od ponedeljka do subote od 09 do 18 h.' },
        { question: 'Da li je legalan za vožnju?', answer: 'Modeli su podešeni za gradsku vožnju i legalnu upotrebu u skladu sa pravilima za e-bike.' },
        { question: 'Da li treba dozvola?', answer: 'Za standardnu e-bike vožnju nije potrebna posebna dozvola.' },
        { question: 'Koliko traje punjenje?', answer: 'Potpuno punjenje traje do 6 sati, u zavisnosti od baterije i početnog nivoa napunjenosti.' },
        { question: 'Šta ako se pokvari?', answer: 'Tu su servis i podrška. Javiš nam se i dogovaramo najbrže rešenje.' },
        { question: 'Da li imate servis?', answer: 'Da. Servisna podrška je dostupna u više gradova. Za najbližu servisnu lokaciju, uslove i radno vreme pošalji nam poruku na WhatsApp na 063 15 05 003.' },
        { question: 'Da li može uzbrdo?', answer: 'Da. Motor pomaže na usponima, a test vožnja najbolje pokaže kako radi na tvojoj ruti.' },
        { question: 'Kako se plaća?', answer: 'Plaćanje dogovaramo direktno, uz jasne informacije pre kupovine.' },
      ],
    en: [
        { question: 'What is the range?', answer: 'Real range depends on route, rider weight, temperature and assist level. A test ride is the easiest check.' },
        { question: 'Can I try the bike before buying?', answer: 'Yes. Free test rides can be booked in Belgrade, Novi Sad, Kragujevac and Niš, Monday to Saturday from 09:00 to 18:00.' },
        { question: 'Is it road legal?', answer: 'The bikes are set up for city riding and legal e-bike use.' },
        { question: 'Do I need a licence?', answer: 'No special licence is needed for standard e-bike riding.' },
        { question: 'How long does charging take?', answer: 'A full charge takes up to 6 hours, depending on the battery and starting charge level.' },
        { question: 'What if it breaks?', answer: 'Service and support are available. Contact us and we will arrange the quickest solution.' },
        { question: 'Do you offer service?', answer: isUk ? `For UK product and service enquiries, message us on WhatsApp at ${UK_PHONE_DISPLAY} or leave your details and our team will reply on WhatsApp.` : 'Yes. Service support is available in several cities. Message us on WhatsApp at +381 63 15 05 003 for the nearest location, current services and opening hours.' },
        { question: 'Can it go uphill?', answer: 'Yes. The motor helps on climbs, and a test ride shows how it feels on your route.' },
        { question: 'How do I pay?', answer: 'Payment is arranged directly with clear information before purchase.' },
      ],
    ru: [
        { question: 'Какой запас хода?', answer: 'Реальный запас хода зависит от маршрута, веса, температуры и уровня поддержки мотора. Проще всего проверить это на тест-драйве.' },
        { question: 'Можно попробовать велосипед перед покупкой?', answer: 'Да. Бесплатный тест-драйв можно записать в Белграде, Нови-Саде, Крагуеваце и Нише с понедельника по субботу, с 09:00 до 18:00.' },
        { question: 'Он легален для езды по дорогам?', answer: 'Да, модели настроены для городской езды и полностью соответствуют правилам для электровелосипедов.' },
        { question: 'Нужны ли права?', answer: 'Нет, для обычной езды на электровелосипеде специальные права не нужны.' },
        { question: 'Сколько длится зарядка?', answer: 'Полная зарядка занимает до 6 часов, в зависимости от батареи и начального уровня заряда.' },
        { question: 'А если что-то сломается?', answer: 'Не переживай, у нас есть сервис и поддержка. Напиши нам, и мы быстро всё решим.' },
        { question: 'У вас есть сервис?', answer: 'Да. Сервисная поддержка доступна в нескольких городах. Напиши нам в WhatsApp по номеру +381 63 15 05 003, чтобы узнать ближайшую точку, услуги и время работы.' },
        { question: 'Он едет в гору?', answer: 'Да! Мотор помогает на подъёмах, а тест-драйв лучше всего покажет, как он ведёт себя на твоём маршруте.' },
        { question: 'Как оплатить?', answer: 'Оплату согласуем напрямую, вся информация будет понятна до покупки.' },
      ],
  });
  const trustBadgeIcons = [CalendarCheck, Wrench, Truck, Shield, CheckCircle2];

  const handleTestRideFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = testRideForm.name.trim();
    const cleanPhone = testRideForm.phone.trim();

    if (!cleanName || !cleanPhone) {
      setTestRideFormStatus('error');
      return;
    }

    trackEvent('test_ride_form_submit', {
      source: 'bottom-test-ride-form',
      city: testRideForm.city.trim(),
      preferredTime: testRideForm.preferredTime.trim(),
    });

    try {
      setTestRideFormStatus('submitting');
      const source = `test-ride-form${testRideForm.city.trim() ? `-${testRideForm.city.trim()}` : ''}`;
      if (isUk) {
        await submitUkLead({ name: cleanName, phone: cleanPhone, source, postcode: testRideForm.city.trim(), message: testRideForm.preferredTime.trim() });
        trackEvent('uk_lead_submit', { source, market: 'uk' });
      } else {
        await submitLead({
          name: cleanName,
          phone: cleanPhone,
          source,
          language: lang,
          city: testRideForm.city.trim() || null,
          country: null,
          date_contacted: null,
          comment: testRideForm.preferredTime.trim() || null,
        });
      }
      setTestRideFormStatus('success');
      setTestRideForm({ name: '', phone: '', city: '', preferredTime: '' });
    } catch {
      setTestRideFormStatus(isUk ? 'error' : 'success');
    }
  };

  const getCenteredProductIndex = () => {
    const container = productScrollRef.current;
    if (!container) return null;
    const children = Array.from(container.children) as HTMLElement[];
    if (children.length === 0) return null;
    const center = container.scrollLeft + container.clientWidth / 2;
    let nearestIndex = 0;
    let nearestDistance = Infinity;
    children.forEach((child, index) => {
      const childCenter = child.offsetLeft + child.clientWidth / 2;
      const distance = Math.abs(center - childCenter);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });
    return nearestIndex;
  };

  const updateActiveProduct = () => {
    const nearestIndex = getCenteredProductIndex();
    if (nearestIndex !== null) setActiveProduct(nearestIndex);
  };

  const snapToProduct = (index: number) => {
    const container = productScrollRef.current;
    if (!container) return;
    const children = Array.from(container.children) as HTMLElement[];
    const target = children[index];
    if (!target) return;
    const offset = target.offsetLeft - (container.clientWidth - target.clientWidth) / 2;
    container.scrollTo({ left: offset, behavior: 'smooth' });
    setActiveProduct(index);
  };

  const finishModelBarSwipe = (pointerId: number, endX: number, endY: number) => {
    const gesture = modelBarSwipeRef.current;
    if (!gesture || gesture.pointerId !== pointerId) return;
    modelBarSwipeRef.current = null;
    const deltaX = endX - gesture.startX;
    const deltaY = endY - gesture.startY;
    if (Math.abs(deltaX) < MODEL_BAR_SWIPE_THRESHOLD_PX
      || Math.abs(deltaX) <= Math.abs(deltaY) * MODEL_BAR_HORIZONTAL_DOMINANCE) return;
    const direction = deltaX < 0 ? 1 : -1;
    const targetIndex = Math.max(0, Math.min(gesture.startIndex + direction, bikeModels.length - 1));
    if (targetIndex !== gesture.startIndex) snapToProduct(targetIndex);
  };

  const handleProductScroll = () => {
    if (scrollLockTimeout.current) {
      window.clearTimeout(scrollLockTimeout.current);
    }
    scrollLockTimeout.current = window.setTimeout(() => {
      updateActiveProduct();
    }, 100);
  };

  const getPageSections = () => {
    const root = pageRootRef.current;
    if (!root) return [] as HTMLElement[];
    return Array.from(root.querySelectorAll('section')) as HTMLElement[];
  };

  const snapToNearestSection = () => {
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    const sections = getPageSections();
    if (sections.length === 0) return;

    const currentScroll = window.scrollY;
    let nearestSection = sections[0];
    let nearestDistance = Infinity;

    sections.forEach((section) => {
      const sectionTop = section.getBoundingClientRect().top + currentScroll;
      const distance = Math.abs(sectionTop - currentScroll);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestSection = section;
      }
    });

    const navHeight = document.querySelector('nav')?.clientHeight ?? 0;
    const targetTop = Math.max(0, nearestSection.getBoundingClientRect().top + currentScroll - navHeight);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const handlePageScroll = () => {
    if (pageScrollTimeout.current) {
      window.clearTimeout(pageScrollTimeout.current);
    }
    pageScrollTimeout.current = window.setTimeout(() => {
      snapToNearestSection();
    }, 120);
  };

  useEffect(() => {
    updateActiveProduct();
    window.addEventListener('resize', updateActiveProduct);
    return () => {
      window.removeEventListener('resize', updateActiveProduct);
      if (scrollLockTimeout.current) {
        window.clearTimeout(scrollLockTimeout.current);
      }
      if (pageScrollTimeout.current) {
        window.clearTimeout(pageScrollTimeout.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isSavingsQuizRoute || isUk) return;

    const popupStorageKey = window.matchMedia('(min-width: 768px)').matches
      ? 'pogon_popup_done_desktop'
      : 'pogon_popup_done_mobile';
    try { localStorage.removeItem('pogon_popup_done'); } catch { /* */ }
    try { if (localStorage.getItem(popupStorageKey) === '1') return; } catch { /* */ }
    const show = () => {
      if (popupShownRef.current) return;
      popupShownRef.current = true;
      setShowLeadPopup(true);
    };
    const timer = setTimeout(show, 8000);
    const onScroll = () => {
      const pct = window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight);
      if (pct >= 0.35) show();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(timer); window.removeEventListener('scroll', onScroll); };
  }, [isSavingsQuizRoute]);

  const closeLeadPopup = () => {
    setShowLeadPopup(false);
    const popupStorageKey = window.matchMedia('(min-width: 768px)').matches
      ? 'pogon_popup_done_desktop'
      : 'pogon_popup_done_mobile';
    try { localStorage.setItem(popupStorageKey, '1'); } catch { /* */ }
  };

  const handlePopupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const digits = popupPhone.replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length < 6) {
      setPopupError(isUk ? 'Enter a valid WhatsApp number.' : tr({
        sr: 'Unesite ispravan broj telefona.',
        en: 'Enter a valid phone number.',
        ru: 'Введи корректный номер телефона.',
      }));
      return;
    }
    setPopupError('');
    setPopupSubmitting(true);
    try {
      await Promise.race([
        isUk
          ? submitUkLead({ name: 'UK website enquiry', phone: popupPhone.trim(), source: 'lead-popup' })
          : submitLead({ name: 'Upit za porudžbinu', phone: `+381${digits}`, source: 'lead-popup', language: lang, city: null, country: null, date_contacted: null, comment: 'Kupac želi pomoć oko izbora modela i dogovora porudžbine.' }),
        new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000)),
      ]);
      if (isUk) trackEvent('uk_lead_submit', { source: 'lead-popup', market: 'uk' });
    } catch {
      setPopupSubmitting(false);
      setPopupError(isUk ? 'We could not save your enquiry. Please message the UK team on WhatsApp or try again.' : tr({
        sr: 'Upit nije poslat. Pokušaj ponovo ili nam piši na WhatsApp.',
        en: 'Your enquiry was not sent. Try again or message us on WhatsApp.',
        ru: 'Запрос не отправлен. Попробуй ещё раз или напиши нам в WhatsApp.',
      }));
      return;
    }
    setPopupSubmitting(false);
    setPopupSubmitted(true);
  };

  const baseBikeModels = [
    {
      key: 'glide',
      name: 'Glide',
      badgeKey: 'bestSeller' as const,
      badgeClass: 'bg-primary text-primary-foreground px-3 py-1 rounded-full text-xs font-bold uppercase',
      image: { src: publicAsset('Glide main.jpg'), alt: 'Pogon Glide electric bike main product photo', width: 941, height: 1672 },
      gallery: [
        { src: publicAsset('Glide main.jpg'), alt: 'Pogon Glide main product photo', width: 941, height: 1672 },
        { src: publicAsset('Glide 1.jpg'), alt: 'Pogon Glide product photo 1', width: 1254, height: 1254 },
        { src: publicAsset('Glide 2.jpg'), alt: 'Pogon Glide product photo 2', width: 1254, height: 1254 },
        { src: publicAsset('Glide 4.jpg'), alt: 'Pogon Glide product photo 4', width: 1254, height: 1254 },
      ],
      description: copy.glideDescription,
      originalPrice: undefined,
      price: '165.000,00 RSD',
      isUnavailable: true,
      mobileSpecs: { range: '90–110 km', power: '250W motor', battery: '1200 Wh' },
      points: tr({
        sr: [
            'Motor u zadnjem točku',
            'Aluminijumski ram',
            'NFC kartice za otključavanje',
            'Točkovi od 26 inča',
            'Nosivost 150 kg',
            'Domet 90–110 km',
            'GPS sigurnosne funkcije',
          ],
        en: [
            'Rear hub motor',
            'Aluminum frame',
            'NFC unlock cards',
            '26-inch wheels',
            '150 kg maximum load',
            '90–110 km range',
            'GPS security features',
          ],
        ru: [
            'Заднее мотор-колесо',
            'Алюминиевая рама',
            'NFC-карты для разблокировки',
            'Колёса 26 дюймов',
            'Максимальная нагрузка 150 кг',
            'Запас хода 90–110 км',
            'GPS-функции безопасности',
          ],
      }),
    },
    {
      key: 'core',
      name: isUk ? 'Core' : 'Core+',
      badgeKey: null,
      badgeClass: '',
      image: { src: publicAsset('Cargo Main.jpg'), alt: 'Pogon Core+ electric bike main product photo', width: 1122, height: 1402 },
      gallery: [
        { src: publicAsset('Cargo Main.jpg'), alt: 'Pogon Core main product photo', width: 1122, height: 1402 },
        { src: publicAsset('Cargo fold.jpg'), alt: 'Pogon Core+ folded product photo', width: 1122, height: 1402 },
        { src: publicAsset('Cargo 1.jpg'), alt: 'Pogon Core+ product photo 1', width: 1122, height: 1402 },
        { src: publicAsset('Cargo 2.jpg'), alt: 'Pogon Core+ product photo 2', width: 1122, height: 1402 },
      ],
      description: copy.coreDescription,
      originalPrice: undefined,
      price: '145.000,00 RSD',
      isUnavailable: true,
      mobileSpecs: { range: 'Do 85 km', power: '250W motor', battery: '840 Wh' },
      points: tr({
        sr: [
            'Motor u zadnjem točku',
            'Sklopivi čelični ram',
            'Hidraulične kočnice',
            'Jedna Samsung baterija 840 Wh, domet do 85 km (procena)',
            'Fat tyre gume',
            'GPS sigurnosne funkcije',
          ],
        en: [
            'Rear hub motor',
            'Foldable steel frame',
            'Hydraulic brakes',
            'One 840 Wh Samsung battery, up to 85 km range (estimate)',
            'Fat tyre wheels',
            'GPS security features',
          ],
        ru: [
            'Заднее мотор-колесо',
            'Складная стальная рама',
            'Гидравлические тормоза',
            'Аккумулятор Samsung 840 Вт·ч, запас хода до 85 км (расчёт)',
            'Широкие шины fat tyre',
            'GPS-функции безопасности',
          ],
      }),
      isFeatured: true,
    },
    {
      key: 'cargo',
      name: isUk ? 'Cargo' : 'Cargo+',
      badgeKey: 'newBadge' as const,
      badgeClass: 'bg-card text-foreground px-3 py-1 rounded-full text-xs font-bold uppercase border border-border',
      image: { src: publicAsset('Core main.jpg'), alt: 'Pogon Cargo+ electric bike main product photo', width: 1086, height: 1448 },
      gallery: [
        { src: publicAsset('Core main.jpg'), alt: 'Pogon Cargo+ main product photo', width: 1086, height: 1448 },
        { src: publicAsset('Core 1.jpg'), alt: 'Pogon Cargo+ product photo 1', width: 1122, height: 1402 },
        { src: publicAsset('Core 2.jpg'), alt: 'Pogon Cargo+ product photo 2', width: 1122, height: 1402 },
        { src: publicAsset('Core 3.jpg'), alt: 'Pogon Cargo+ product photo 3', width: 1122, height: 1402 },
      ],
      description: copy.cargoDescription,
      originalPrice: undefined,
      price: '134.000,00 RSD',
      isUnavailable: true,
      mobileSpecs: { range: 'Do 85 km', power: '250W motor', battery: '840 Wh' },
      points: tr({
        sr: [
            'Motor u zadnjem točku',
            'Čelični ram',
            'Hidraulične kočnice',
            'Jedna Samsung baterija 840 Wh, domet do 85 km (procena)',
            'Fat tyre gume',
            'GPS sigurnosne funkcije',
          ],
        en: [
            'Rear hub motor',
            'Steel frame',
            'Hydraulic brakes',
            'One 840 Wh Samsung battery, up to 85 km range (estimate)',
            'Fat tyre wheels',
            'GPS security features',
          ],
        ru: [
            'Заднее мотор-колесо',
            'Стальная рама',
            'Гидравлические тормоза',
            'Аккумулятор Samsung 840 Вт·ч, запас хода до 85 км (расчёт)',
            'Широкие шины fat tyre',
            'GPS-функции безопасности',
          ],
      }),
    },
  ].sort((left, right) => modelDisplayPosition[left.key] - modelDisplayPosition[right.key]);

  const bikeModels = isUk ? [
    ...baseBikeModels.map((model) => {
      const ukPrice = UK_PRODUCT_PRICES[model.key];
      const ukCopy = UK_PRODUCT_COPY[model.key];
      return {
        ...model,
        image: { ...model.image, alt: ukBikeText(model.image.alt) },
        gallery: model.gallery.map((item) => ({ ...item, alt: ukBikeText(item.alt) })),
        description: ukCopy.description,
        points: ukCopy.points,
        originalPrice: undefined,
        price: ukPrice.current,
        mobileSpecs: { range: UK_PRODUCT_FACTS[model.key].range + '*', power: '250 W*', battery: UK_PRODUCT_FACTS[model.key].battery + '*' },
        isUnavailable: false,
      };
    }),
    {
      key: 'fold',
      name: UK_PRODUCT_COPY.fold.name,
      badgeKey: null,
      badgeClass: '',
      image: { src: publicAsset('Cargo fold.jpg'), alt: 'Pogon Fold compact folding electric bike', width: 1122, height: 1402 },
      gallery: [
        { src: publicAsset('Cargo fold.jpg'), alt: 'Pogon Fold in its compact folded format', width: 1122, height: 1402 },
      ],
      description: UK_PRODUCT_COPY.fold.description,
      originalPrice: undefined,
      price: UK_PRODUCT_PRICES.fold.current,
      mobileSpecs: { range: '140 km', power: '250 W', battery: '840 Wh' },
      points: UK_PRODUCT_COPY.fold.points,
      isFeatured: false,
      isUnavailable: true,
    },
  ].sort((left, right) => modelDisplayPosition[left.key] - modelDisplayPosition[right.key]) : baseBikeModels;

  type LandingGalleryItem = {
    src: string;
    alt: string;
    width: number;
    height: number;
    poster?: string;
    video?: NonNullable<ReturnType<typeof availableUkProductVideo>>;
  };

  const ukLandingGalleryFor = (model: { key: string; gallery: LandingGalleryItem[] }) => {
    const images = model.gallery;
    if (images.length === 0) return images;
    const video = availableUkProductVideo(model.key as UkProductKey);
    if (!video) return images;
    const poster = images[0].src;
    return [images[0], { src: video.src, alt: video.title, width: images[0].width, height: images[0].height, poster, video }, ...images.slice(1)];
  };

  const lightboxModel = bikeModels.find((model) => model.key === activeLightboxProduct);
  const lightboxGallery = lightboxModel && 'gallery' in lightboxModel
    ? (isUk ? ukLandingGalleryFor(lightboxModel) : lightboxModel.gallery)
    : undefined;
  const lightboxIndex = lightboxModel ? activeGalleryImages[lightboxModel.key] ?? 0 : 0;
  const lightboxItem = lightboxGallery?.[lightboxIndex];
  const canZoomOut = !lightboxItem?.video && lightboxZoom > 1;
  const canZoomIn = !lightboxItem?.video && lightboxZoom < 2;
  const zoomLightboxIn = () => setLightboxZoom((current) => Math.min(2, Number((current + 0.25).toFixed(2))));
  const zoomLightboxOut = () => setLightboxZoom((current) => Math.max(1, Number((current - 0.25).toFixed(2))));
  const setLightboxImage = (index: number) => {
    if (!lightboxModel || !lightboxGallery) return;
    setActiveGalleryImages((current) => ({ ...current, [lightboxModel.key]: index }));
    setLightboxZoom(1);
  };
  const closeLightbox = () => {
    setActiveLightboxProduct(null);
    setLightboxZoom(1);
  };

  const isAdminPath = typeof window !== 'undefined'
    && (window.location.pathname === '/admin' || window.location.pathname === '/admin/');
  const isFinancePath = typeof window !== 'undefined'
    && /^\/admin\/finance(?:\/(?:analytics|payments|inventory))?\/?$/.test(window.location.pathname);
  const isAdminLeadsRoute = typeof window !== 'undefined'
    && (isAdminPath || new URLSearchParams(window.location.search).get('admin') === '1');

  if (isFinancePath) {
    return <Suspense fallback={<div className="min-h-screen bg-[#f4f4f2]" />}><FinanceApp /></Suspense>;
  }

  if (isAdminLeadsRoute) {
    if (isAdminPath && (window.location.pathname !== '/admin' || window.location.search || window.location.hash)) {
      window.history.replaceState(window.history.state, '', '/admin');
    }
    return <Suspense fallback={null}><AdminLeads /></Suspense>;
  }

  return (
    <div ref={pageRootRef} className="min-h-screen bg-background overflow-x-hidden sm:overflow-x-visible px-4 sm:px-0 pb-[4.75rem] md:pb-0">
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scroll-marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .review-marquee {
          animation: scroll-marquee 50s linear infinite;
          min-width: max-content;
        }
        .review-marquee > * {
          flex: 0 0 auto;
        }
        .trust-conveyor {
          animation: scroll-marquee 24s linear infinite;
          min-width: max-content;
        }
        .trust-conveyor > * {
          flex: 0 0 auto;
        }
        @keyframes swipe-hint {
          0%, 100% { transform: translateX(0); opacity: 0.7; }
          50% { transform: translateX(0.9rem); opacity: 1; }
        }
        .swipe-hint-dot {
          animation: swipe-hint 1.25s ease-in-out infinite;
        }
        @keyframes pencil-circle-draw {
          0% { stroke-dashoffset: 1; opacity: 0; }
          8% { opacity: 0.9; }
          100% { stroke-dashoffset: 0; opacity: 0.9; }
        }
        .mobile-pencil-circle {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: pencil-circle-draw 0.9s cubic-bezier(0.65, 0, 0.35, 1) 0.55s forwards;
        }
        .mobile-pencil-circle-secondary {
          animation-delay: 0.72s;
          animation-duration: 0.78s;
          opacity: 0;
        }
        @media (prefers-reduced-motion: reduce) {
          .mobile-pencil-circle,
          .mobile-pencil-circle-secondary {
            animation: none;
            stroke-dashoffset: 0;
            opacity: 0.8;
          }
        }
        @keyframes soft-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-0.45rem); }
        }
        .product-soft-float {
          animation: soft-float 5.5s ease-in-out infinite;
        }
        @media (max-width: 639px) {
          .review-card {
            min-width: min(20rem, calc(100vw - 4rem));
            max-width: min(20rem, calc(100vw - 4rem));
          }
          .review-card--photo {
            min-width: min(22rem, calc(100vw - 3rem));
            max-width: min(22rem, calc(100vw - 3rem));
          }
        }
        @media (min-width: 640px) {
          .review-card--photo {
            min-width: 25rem;
            max-width: 25rem;
          }
        }
        @media (min-width: 1024px) {
          html {
            font-size: 15px;
          }
        }
        @media (min-width: 1024px) and (max-height: 900px) {
          html {
            font-size: 14px;
          }
          #modeli .desktop-product-card {
            border-radius: 1.15rem;
          }
          #modeli .desktop-product-image {
            aspect-ratio: 1.25 / 1;
          }
          #modeli .desktop-product-thumbs {
            gap: 0.3rem;
            padding: 0.35rem;
          }
          #modeli .desktop-product-thumb {
            width: 2.5rem;
            border-radius: 0.55rem;
          }
          #modeli .desktop-product-body {
            padding: 0.65rem 0.8rem 0.75rem;
          }
          #modeli .desktop-product-name {
            margin-bottom: 0.2rem;
            font-size: 1rem;
            line-height: 1.15;
          }
          #modeli .desktop-product-purchase {
            padding-top: 0.45rem;
          }
          #modeli .desktop-product-price-block {
            gap: 0;
            margin-bottom: 0.45rem;
          }
          #modeli .desktop-product-original-price {
            font-size: 0.72rem;
          }
          #modeli .desktop-product-price {
            font-size: 1.65rem;
            line-height: 1;
          }
          #modeli .desktop-product-action {
            padding-top: 0.4rem;
            padding-bottom: 0.4rem;
            font-size: 0.55rem;
          }
          #modeli .desktop-product-preorder {
            min-height: 2.75rem;
            padding-top: 0.65rem;
            padding-bottom: 0.65rem;
            font-size: 0.65rem;
          }
        }
      ` }} />

      <AnimatePresence>
        {showLeadPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center bg-black/75 backdrop-blur-md sm:p-4"
            onMouseDown={(e) => e.target === e.currentTarget && closeLeadPopup()}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="lead-popup-title"
              initial={{ opacity: 0, y: 80 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 60 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-full max-w-sm overflow-hidden rounded-t-[2rem] bg-[#0c0c0c] shadow-[0_-20px_80px_rgba(0,0,0,0.7)] sm:rounded-[2rem] sm:shadow-[0_30px_90px_rgba(0,0,0,0.7)]"
            >
              {/* Green top bar */}
              <div className="h-[3px] w-full bg-gradient-to-r from-transparent via-[#7fff00] to-transparent" />

              <div className="px-6 pb-8 pt-6 sm:px-8">
                <button
                  type="button"
                  onClick={closeLeadPopup}
                  aria-label={copy.close}
                  className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-white/30 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="size-4" />
                </button>

                {popupSubmitted ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3 }}
                    className="py-8 text-center"
                  >
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#7fff00]/15 ring-1 ring-[#7fff00]/30">
                      <CheckCircle2 className="size-8 text-[#7fff00]" />
                    </div>
                    <h2 id="lead-popup-title" className="text-2xl font-black text-white">{tr({ sr: 'Hvala!', en: 'Thank you!', ru: 'Спасибо!' })}</h2>
                    <p className="mt-2 text-sm text-white/40">{isUk ? "We'll be in touch soon." : tr({ sr: 'Javićemo ti se uskoro da dogovorimo detalje porudžbine.', en: "We'll contact you soon to discuss your order details.", ru: 'Скоро свяжемся с тобой, чтобы обсудить детали заказа.' })}</p>
                    <button type="button" onClick={closeLeadPopup} className="mt-7 rounded-full border border-white/15 px-8 py-3 text-sm font-bold text-white/60 transition-colors hover:bg-white/5 hover:text-white">
                      {copy.close}
                    </button>
                  </motion.div>
                ) : (
                  <>
                    {/* Logo */}
                    <motion.img
                      src={publicAsset('Logo.png')}
                      alt="POGON"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 }}
                      className="mb-6 h-9 w-auto brightness-0 invert"
                    />

                    {/* Headline */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.13 }}
                      className="mb-5"
                    >
                      <h2 id="lead-popup-title" className="text-[2rem] font-black leading-[1.1] text-white">
                        {isUk ? (
                          <><span>Want a</span><br /><span className="text-[#7fff00]">test ride?</span></>
                        ) : lang === 'sr' ? (
                          <><span>Želiš da</span><br /><span className="text-[#7fff00]">poručiš?</span></>
                        ) : lang === 'ru' ? (
                          <><span>Хочешь</span><br /><span className="text-[#7fff00]">сделать заказ?</span></>
                        ) : (
                          <><span>Ready to</span><br /><span className="text-[#7fff00]">place an order?</span></>
                        )}
                      </h2>
                      <p className="mt-2.5 text-sm leading-relaxed text-white/40">
                        {isUk ? 'Leave your WhatsApp number. We’ll message you to arrange a slot. No purchase required.' : tr({
                          sr: 'Ostavi broj telefona. Javićemo ti se da izabereš model i dogovorimo detalje porudžbine. Slanje upita ne obavezuje na kupovinu.',
                          en: "Leave your phone number. We'll help you choose a model and discuss your order. Sending an enquiry does not commit you to a purchase.",
                          ru: 'Оставь номер телефона. Поможем выбрать модель и обсудить детали заказа. Отправка запроса не обязывает к покупке.',
                        })}
                      </p>
                    </motion.div>

                    {/* Form */}
                    <motion.form
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.18 }}
                      onSubmit={handlePopupSubmit}
                      noValidate
                      className="space-y-2.5"
                    >
                      <div className={`flex items-center overflow-hidden rounded-2xl border bg-white/[0.06] transition-all ${popupError ? 'border-red-400/60' : 'border-white/10 focus-within:border-[#7fff00]/50'}`}>
                        <span className="select-none pl-4 pr-1 text-sm font-bold text-white/25">{isUk ? '+44' : '+381'}</span>
                        <span className="select-none text-white/10">|</span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          value={popupPhone}
                          onChange={(e) => { setPopupPhone(e.target.value); setPopupError(''); }}
                          placeholder={isUk ? 'WhatsApp number' : tr({ sr: 'Broj telefona', en: 'Phone number', ru: 'Номер телефона' })}
                          className="flex-1 bg-transparent py-4 pl-3 pr-4 text-base text-white outline-none placeholder:text-white/20"
                        />
                      </div>
                      {popupError && <p className="text-xs text-red-400">{popupError}</p>}
                      <button
                        type="submit"
                        disabled={popupSubmitting}
                        className="w-full rounded-2xl bg-[#7fff00] py-4 text-sm font-black uppercase tracking-wider text-black transition-all hover:bg-[#b2ff4d] active:scale-[0.98] disabled:opacity-60"
                      >
                        {popupSubmitting ? '…' : isUk ? 'Message me on WhatsApp' : tr({ sr: 'Pošalji upit', en: 'Send enquiry', ru: 'Отправить запрос' })}
                      </button>
                    </motion.form>

                    {/* Divider */}
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.23 }}
                      className="my-4 flex items-center gap-3"
                    >
                      <div className="h-px flex-1 bg-white/8" />
                      <span className="text-[0.6rem] font-bold uppercase tracking-widest text-white/20">{tr({ sr: 'ili', en: 'or', ru: 'или' })}</span>
                      <div className="h-px flex-1 bg-white/8" />
                    </motion.div>

                    {/* WhatsApp */}
                    <motion.a
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.25 }}
                      href={popupWhatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => { handleWhatsappClick('popup'); closeLeadPopup(); }}
                      className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] py-3.5 text-sm font-bold text-white/70 transition-all hover:bg-white/10 hover:text-white active:scale-[0.98]"
                    >
                      <MessageCircle className="size-4 text-[#25D366]" />
                      {tr({ sr: 'Piši nam na WhatsApp', en: isUk ? 'Contact UK team' : 'Message us on WhatsApp', ru: 'Написать в WhatsApp' })}
                    </motion.a>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Promotion and navigation */}
      <header data-site-header className="fixed left-0 right-0 top-0 z-50">
        <PromotionBanner language={lang} modelsHref={isUk ? '/uk#modeli' : '#modeli'} market={market} preorder={!isUk && products.filter((product) => product.category === 'bike').every((product) => product.available === false)} />
        <nav className="bg-transparent" aria-label="Main navigation">
        <div className="max-w-7xl mx-auto px-3 py-2 sm:px-4 sm:py-2.5 [@media_(orientation:landscape)_and_(max-height:520px)]:py-1.5">
          <div className="relative w-full flex h-8 items-center justify-between gap-2 rounded-full border border-black/10 bg-white/90 px-2 shadow-[0_15px_40px_rgba(0,0,0,0.12)] backdrop-blur-md sm:h-auto sm:py-1.5 [@media_(orientation:landscape)_and_(max-height:520px)]:h-9 [@media_(orientation:landscape)_and_(max-height:520px)]:py-0.5">
            <a href="#top" aria-label="Back to home" className="relative inline-flex h-8 w-20 items-center rounded-full bg-white shadow-sm transition-transform hover:-translate-y-0.5 sm:h-auto sm:w-auto sm:px-4 sm:py-1.5 [@media_(orientation:landscape)_and_(max-height:520px)]:py-0.5">
              <div className="flex items-center justify-center">
                <img src={publicAsset('Logo.png')} alt="POGON" width={1024} height={1024} className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-24 -translate-x-1/2 -translate-y-1/2 object-cover object-center sm:hidden" />
                <img src={publicAsset('Logo.png')} alt="POGON" width={1024} height={1024} className="hidden h-9 w-auto opacity-100 sm:block lg:h-10 [@media_(orientation:landscape)_and_(max-height:520px)]:h-6" />
              </div>
            </a>

            <div className="absolute left-1/2 hidden -translate-x-1/2 items-center justify-center gap-4 text-xs uppercase tracking-wider text-black/65 lg:flex">
              <a href="#modeli" className="transition-colors hover:text-black">{ui.navModels}</a>
              {isUk ? (
                <a href="/uk#accessories" className="transition-colors hover:text-black">{ui.navAccessories}</a>
              ) : (
                <a href={lang === 'sr' ? '/oprema/' : `/oprema/?lang=${lang}`} className="transition-colors hover:text-black">{ui.navAccessories}</a>
              )}
              {isUk ? <a href="/uk#app" className="transition-colors hover:text-black">App</a> : null}
              {isUk ? <a href="/uk/warranty" className="transition-colors hover:text-black">Warranty</a> : <a href="#iskustva" className="transition-colors hover:text-black">{ui.navReviews}</a>}
              <a href={isUk ? '/uk#zasto-pogon' : '/partneri/'} className="transition-colors hover:text-black">{ui.navPartners}</a>
              <a href={isUk ? '/uk#kontakt' : '/kontakt/'} className="transition-colors hover:text-black">{ui.navContact}</a>
            </div>

            <div className="hidden md:flex items-center gap-1.5">
              <button type="button" onClick={() => setIsCartOpen(true)} aria-label={tr({ sr: 'Otvori korpu', en: 'Open cart', ru: 'Открыть корзину' })} className="inline-flex items-center justify-center gap-1 rounded-full border border-black bg-black px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-black/80">
                {tr({ sr: 'Korpa', en: 'Cart', ru: 'Корзина' })}<span className="inline-grid min-h-4 min-w-4 place-items-center rounded-full bg-[#7fff00] px-1 text-[0.58rem] leading-none text-black">{cartQuantity}</span>
              </button>
              {isUk ? <span className="rounded-full border border-black bg-black px-2 py-0.5 text-xs font-black text-white">UK</span> : <>
                <button onClick={() => changeLanguage('sr')} className={`rounded-full border px-1.5 py-0.5 text-xs ${lang === 'sr' ? 'bg-black text-white border-black' : 'bg-transparent text-black/65 border-black/10 hover:text-black'}`}>SRB</button>
                <button onClick={() => changeLanguage('en')} className={`rounded-full border px-1.5 py-0.5 text-xs ${lang === 'en' ? 'bg-black text-white border-black' : 'bg-transparent text-black/65 border-black/10 hover:text-black'}`}>ENG</button>
                <button onClick={() => changeLanguage('ru')} className={`rounded-full border px-1.5 py-0.5 text-xs ${lang === 'ru' ? 'bg-black text-white border-black' : 'bg-transparent text-black/65 border-black/10 hover:text-black'}`}>RUS</button>
              </>}
            </div>

            <div className="flex items-center md:hidden gap-1">
              <button type="button" onClick={() => setIsCartOpen(true)} aria-label={tr({ sr: 'Otvori korpu', en: 'Open cart', ru: 'Открыть корзину' })} className="inline-flex min-h-6 items-center gap-0.5 rounded-full bg-black px-1.5 text-[0.56rem] font-black uppercase text-white">
                <ShoppingCart className="size-3" /><span className="inline-grid min-h-3.5 min-w-3.5 place-items-center rounded-full bg-[#7fff00] px-0.5 text-[0.5rem] text-black">{cartQuantity}</span>
              </button>
              {isUk ? <span className="rounded-full border border-black bg-black px-2 py-0.5 text-[0.6rem] font-black text-white">UK</span> : <>
                <button onClick={() => changeLanguage('sr')} className={`rounded-full border px-1.5 py-0.5 text-xs ${lang === 'sr' ? 'bg-black text-white border-black' : 'bg-transparent text-black/65 border-black/10 hover:text-black'}`}>SRB</button>
                <button onClick={() => changeLanguage('en')} className={`rounded-full border px-1.5 py-0.5 text-xs ${lang === 'en' ? 'bg-black text-white border-black' : 'bg-transparent text-black/65 border-black/10 hover:text-black'}`}>ENG</button>
                <button onClick={() => changeLanguage('ru')} className={`rounded-full border px-1.5 py-0.5 text-xs ${lang === 'ru' ? 'bg-black text-white border-black' : 'bg-transparent text-black/65 border-black/10 hover:text-black'}`}>RUS</button>
              </>}
            </div>
          </div>
        </div>
        </nav>
      </header>

      <AnimatePresence>
        {isCartOpen ? (
          <motion.div
            className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="presentation"
          >
            <button type="button" className="absolute inset-0 h-full w-full cursor-default" onClick={() => setIsCartOpen(false)} aria-label={tr({ sr: 'Zatvori korpu', en: 'Close cart', ru: 'Закрыть корзину' })} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="homepage-cart-title"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="absolute right-0 top-0 flex h-full w-full max-w-[430px] flex-col bg-[#f5f4ef] text-black shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-black/10 px-5 py-5 sm:px-6">
                <div>
                  <p className="text-[0.65rem] font-black uppercase tracking-[0.2em] text-[#397700]">Pogon</p>
                  <h2 id="homepage-cart-title" className="mt-1 text-3xl font-black tracking-tight">{tr({ sr: 'Tvoja korpa', en: 'Your cart', ru: 'Ваша корзина' })}</h2>
                </div>
                <button type="button" onClick={() => setIsCartOpen(false)} className="inline-grid size-10 place-items-center rounded-full border border-black/15 bg-white" aria-label={tr({ sr: 'Zatvori korpu', en: 'Close cart', ru: 'Закрыть корзину' })}><X className="size-5" /></button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-3">
                {cartEntries.length ? cartEntries.map(({ product, quantity }) => (
                  <article key={product.key} className="grid grid-cols-[76px_1fr] gap-3 border-b border-black/10 py-4">
                    <img src={publicAsset(product.image.replace(/^\//, ''))} alt="" className="size-[76px] rounded-2xl bg-white object-contain" />
                    <div className="min-w-0">
                      <strong className="block text-sm font-black">{product.name}</strong>
                      <span className="mt-0.5 block text-xs text-black/55">{isUk ? UK_PRODUCT_PRICES[product.key].current : formatProductRsd(product.priceRsd)}</span>
                      <div className="mt-2 flex items-center gap-2">
                        <button type="button" onClick={() => updateCartQuantity(product.key, quantity - 1)} className="inline-grid size-7 place-items-center rounded-full border border-black/20 bg-white" aria-label={tr({ sr: 'Smanji količinu', en: 'Decrease quantity', ru: 'Уменьшить количество' })}>−</button>
                        <b className="min-w-4 text-center text-sm">{quantity}</b>
                        <button type="button" onClick={() => updateCartQuantity(product.key, quantity + 1)} className="inline-grid size-7 place-items-center rounded-full border border-black/20 bg-white" aria-label={tr({ sr: 'Povećaj količinu', en: 'Increase quantity', ru: 'Увеличить количество' })}>+</button>
                        <button type="button" onClick={() => updateCartQuantity(product.key, 0)} className="ml-1 text-[0.65rem] font-bold text-black/50 underline">{tr({ sr: 'Ukloni', en: 'Remove', ru: 'Удалить' })}</button>
                      </div>
                    </div>
                  </article>
                )) : (
                  <div className="px-3 py-20 text-center">
                    <ShoppingCart className="mx-auto size-8 text-black/25" />
                    <strong className="mt-4 block text-lg">{tr({ sr: 'Korpa je prazna.', en: 'Your cart is empty.', ru: 'Корзина пуста.' })}</strong>
                    <p className="mt-1 text-sm text-black/50">{tr({ sr: 'Dodaj model koji želiš da poručiš.', en: 'Add the model you would like to order.', ru: 'Добавьте модель, которую хотите заказать.' })}</p>
                  </div>
                )}
              </div>

              <div className="border-t border-black/10 bg-white px-5 pb-6 pt-4 sm:px-6">
                <div className="mb-4 flex items-center justify-between"><span className="text-sm text-black/60">{tr({ sr: 'Ukupno proizvodi', en: 'Products total', ru: 'Сумма товаров' })}</span><strong className="text-xl font-black">{formatMoney(cartDisplayTotal)}</strong></div>
                <button type="button" disabled={!cartEntries.length} onClick={continueToCartCheckout} className="min-h-12 w-full rounded-full bg-black px-5 text-sm font-black uppercase tracking-wide text-white disabled:cursor-not-allowed disabled:opacity-35">
                  {isUk ? 'Contact the UK team →' : tr({ sr: 'Nastavi', en: 'Continue to checkout →', ru: 'Перейти к оформлению →' })}
                </button>
                <p className="mt-2 text-center text-[0.65rem] text-black/45">{tr({ sr: 'Bicikle i opremu možeš poručiti zajedno.', en: 'Bikes and accessories can be ordered together.', ru: 'Велосипеды и аксессуары можно заказать вместе.' })}</p>
              </div>
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="hidden lg:block">
        <section id="top" className="relative flex min-h-[calc(100vh-5rem)] items-center justify-center overflow-hidden bg-black px-6 py-28 text-white">
          {heroVideoTest ? <HeroBackgroundVideo mediaQuery="(min-width: 1024px)" alt="Pogon električni bicikl u gradskoj vožnji" className="absolute inset-0 h-full w-full object-cover object-center" /> : <img
            src={publicAsset('Excellent4.optimized.jpg')}
            alt="Pogon električni bicikl u gradskoj vožnji"
            width={1448}
            height={1086}
            fetchpriority="high"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />}
          <div className="absolute inset-0 bg-black/55" aria-hidden="true" />
          <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center">
            <div role="heading" aria-level={1} className="max-w-4xl text-balance text-[clamp(2.65rem,4.5vw,4.5rem)] font-black leading-[0.98] tracking-[-0.035em] text-white">
              {copy.heroTitle}
            </div>
            <p className="mt-6 max-w-2xl text-lg font-light leading-relaxed text-white/80">
              {copy.heroSub}
            </p>
            <div className="mt-9 grid w-full max-w-3xl grid-cols-3 gap-4 rounded-3xl border border-white/15 bg-black/40 p-5 shadow-2xl shadow-black/30 backdrop-blur-md">
              {heroBenefits.map(({ value, label }) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5">
                  <div className="text-2xl font-black leading-none sm:text-3xl">{value}</div>
                  <div className="mt-2 text-[0.68rem] font-bold uppercase tracking-[0.22em] text-white/55">{label}</div>
                </div>
              ))}
            </div>
            <div className="mt-7 flex gap-3">
              <button type="button" onClick={() => openLeadModal('desktop-hero')} className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-black transition-transform hover:scale-[1.03] active:scale-[0.98]">
                <CalendarCheck className="size-4" />
                {copy.heroPrimary}
              </button>
              <a href="#modeli" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-white backdrop-blur-md transition-colors hover:bg-white/15 active:scale-[0.98]">
                <ArrowRight className="size-4" />
                {copy.heroSecondary}
              </a>
            </div>
          </div>
        </section>
        <div className="hidden border-b border-border/60 bg-white/90 py-4 lg:block">
          <div className="mx-auto max-w-7xl overflow-hidden px-6 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
            <div className="trust-conveyor flex gap-3">
              {[...trustBadges, ...trustBadges, ...trustBadges].map((badge, index) => {
                const Icon = trustBadgeIcons[index % trustBadgeIcons.length];
                return (
                  <div key={`desktop-hero-trust-${badge}-${index}`} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-foreground/70">
                    <Icon className="size-4 text-primary" />
                    {badge}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <section className="relative flex touch-pan-y items-center justify-center pb-10 pt-20 sm:pt-14 sm:pb-12 lg:hidden">
        {/* Background: overflow clipped here only so absolute badges aren't clipped */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-accent/10"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(0,0,0,0.05)_0%,transparent_50%)]"></div>
        </div>

        <div className="relative w-full max-w-lg mx-auto px-5">
          <div className="grid grid-cols-1 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-5 text-center"
            >
              <div className="hidden items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/10 rounded-full text-sm md:inline-flex">
                <span className="relative flex size-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full size-2 bg-primary"></span>
                </span>
                <span className="uppercase tracking-wider text-xs font-medium">{copy.badge}</span>
              </div>

              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-foreground/55">Pogon Mobility</p>
                {lang === 'sr' ? (
                  <h1 className="text-[clamp(2.1rem,13vw,3.4rem)] font-black uppercase leading-[0.9] tracking-[-0.05em]">
                    <span className="relative inline-block px-3 py-2">
                      Pogon
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 240 78"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute -inset-x-5 -inset-y-3 h-[calc(100%+1.5rem)] w-[calc(100%+2.5rem)] overflow-visible"
                      >
                        <ellipse pathLength="1" cx="120" cy="39" rx="115" ry="32" fill="none" stroke="#7fff00" strokeWidth="3.2" strokeLinecap="round" className="mobile-pencil-circle" />
                        <ellipse pathLength="1" cx="121" cy="38" rx="112" ry="35" fill="none" stroke="#7fff00" strokeWidth="1.2" strokeLinecap="round" className="mobile-pencil-circle mobile-pencil-circle-secondary" transform="rotate(-2 120 39)" />
                      </svg>
                    </span>
                    {lang === 'sr' ? (
                      <span className="mt-3 block text-[0.48em] tracking-[0.08em]">Električni bicikli</span>
                    ) : (
                      <span className="mt-3 block text-[0.48em] tracking-[0.08em]">{tr({ sr: 'Električni bicikli', en: 'Electric bikes', ru: 'Электровелосипеды' })}</span>
                    )}
                  </h1>
                ) : (
                  <>
                    <h1 className="text-3xl font-black leading-[0.95] tracking-tight sm:text-4xl md:text-5xl">
                      {mobileHeroCopy.title}
                    </h1>
                    <div className="mx-auto h-1 w-20 bg-primary"></div>
                  </>
                )}
              </div>

              <p className="text-base sm:text-lg md:text-xl text-foreground/60 leading-relaxed max-w-lg mx-auto lg:mx-0 font-light">
                {mobileHeroCopy.subtitle}
              </p>

              <div className="flex flex-wrap gap-3 pt-3 justify-center lg:justify-start">
                <button
                  type="button"
                  onClick={() => openLeadModal('mobile-hero')}
                  className="w-full sm:w-auto group bg-primary text-primary-foreground px-6 sm:px-8 py-4 rounded-full hover:bg-primary/90 transition-all hover:scale-105 active:scale-[0.98] text-sm uppercase tracking-wider font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-primary/15"
                >
                  <CalendarCheck className="size-5" />
                  {copy.heroPrimary}
                </button>
                <a href="#zasto-pogon"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border-2 border-border px-6 sm:px-8 py-4 rounded-full hover:bg-accent transition-all active:scale-[0.98] text-sm uppercase tracking-wider font-bold"
                >
                  <ArrowRight className="size-5" />
                  {mobileHeroCopy.secondary}
                </a>
              </div>

              {!heroVideoTest ? <div className="overflow-hidden pt-1 pb-1 [mask-image:linear-gradient(to_right,transparent,black_9%,black_91%,transparent)]">
                <div className="trust-conveyor flex gap-2">
                  {[...trustBadges, ...trustBadges, ...trustBadges].map((badge, index) => {
                    const Icon = trustBadgeIcons[index % trustBadgeIcons.length];
                    return (
                      <div key={`hero-trust-${badge}-${index}`} className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-white/80 px-3 py-2 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-foreground/70">
                        <Icon className="size-3.5 text-primary" />
                        {badge}
                      </div>
                    );
                  })}
                </div>
              </div> : null}

              <div className="grid grid-cols-3 gap-3 pt-7 border-t border-border/50">
                <div className="text-center">
                  <div className="text-3xl font-black tracking-tight sm:text-4xl">140<span className="text-lg text-foreground/40 sm:text-2xl">km</span></div>
                  <div className="mt-1 text-[0.65rem] uppercase tracking-wider text-foreground/50 sm:text-xs">{copy.range}</div>
                </div>
                <div className="text-center">
                  <div className="inline-flex items-end justify-center gap-1 text-black">
                    <span className="text-3xl font-black tracking-tight sm:text-4xl">250<span className="text-lg text-foreground/40 sm:text-2xl">w</span></span>
                  </div>
                  <div className="mt-1 text-[0.65rem] uppercase tracking-wider text-foreground/50 sm:text-xs">{copy.power}</div>
                </div>
                <div className="text-center">
                  <div className="inline-flex items-end justify-center gap-1 text-black">
                    <span className="text-3xl font-black tracking-tight sm:text-4xl">25<span className="text-lg text-foreground/40 sm:text-2xl">km/h</span></span>
                  </div>
                  <div className="mt-1 text-[0.65rem] uppercase tracking-wider text-foreground/50 sm:text-xs">{copy.topSpeed}</div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.1 }}
              className="relative mt-2"
            >
              <div className="absolute -inset-3 bg-gradient-to-br from-primary/25 via-primary/15 to-transparent rounded-3xl blur-2xl pointer-events-none"></div>
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-border/50 shadow-xl">
                {heroVideoTest ? <HeroBackgroundVideo mediaQuery="(max-width: 1023px)" alt="POGON e-bicikl" className="absolute inset-0 h-full w-full object-cover" /> : <ImageWithFallback
                  src={publicAsset('Excellent4.optimized.jpg')}
                  alt="POGON e-bicikl"
                  width={1448}
                  height={1086}
                  loading="eager"
                  className="w-full h-full object-cover"
                />}
                {/* Rating badge inside the image corner, no negative positioning */}
                <div className="absolute bottom-3 left-3 flex items-center gap-2.5 rounded-xl bg-white/90 backdrop-blur-sm border border-border/30 px-3 py-2 shadow-lg">
                  <Star className="size-4 fill-primary stroke-primary shrink-0" />
                  <span className="text-sm font-black">5.0</span>
                  <span className="text-xs text-foreground/50 font-medium">{tr({ sr: 'ocena', en: 'rating', ru: 'оценка' })}</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {isUk ? <UkLaunchNotice /> : null}
      {/* Product Intro */}
      <section className="relative overflow-hidden bg-background px-4 py-6 text-foreground sm:px-6 sm:py-8 lg:py-9">
        <div className="mx-auto max-w-7xl">
          <ScrollColorSentence
            text={isUk
              ? 'meet the electric bike raising the standard. with premium components, strong assistance, and modern technical features, pogon is made for riders who want quality they can feel on every ride.'
              : tr({
                  sr: 'Upoznaj Pogon električni bicikl koji podiže standard u Srbiji. Sa vrhunskim komponentama, snažnom asistencijom i savremenim tehničkim karakteristikama, Pogon je napravljen za kvalitetnu svakodnevnu gradsku vožnju.',
                  en: 'Meet the electric bike raising the standard in Serbia. With premium components, strong assistance, and modern technical features, Pogon is made for riders who want quality they can feel on every ride.',
                  ru: 'Познакомься с электровелосипедом, который задаёт новый стандарт в Сербии. Премиальные компоненты, мощная поддержка мотора и современные технологии: качество, которое чувствуется в каждой поездке.',
                })}
          />
        </div>
      </section>

      {/* Product Showcase */}
      <section id="modeli" className="relative overflow-hidden bg-background pt-8 pb-14 text-foreground sm:pt-10 sm:pb-28 lg:pt-7 lg:pb-10">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-accent/20"></div>
        <div className="relative max-w-7xl mx-auto px-6">
          <div className="text-center mb-8 md:mb-20 lg:mb-6">
            <div className="inline-block px-4 py-1 bg-primary/10 rounded-full text-xs uppercase tracking-widest font-semibold mb-4 lg:mb-3">{copy.premiumSeries}</div>
            <h2 className="text-4xl md:text-6xl lg:text-4xl font-black mb-4 md:mb-6 lg:mb-2 tracking-tight">
              {tr({ sr: 'Pogon modeli električnih bicikala', en: 'Pogon electric bike models', ru: 'Модели электровелосипедов Pogon' })}
            </h2>
            <p className="text-base sm:text-xl lg:text-base text-foreground/60 max-w-2xl mx-auto font-light">
              {copy.modelsCopy}
            </p>
          </div>

          <div className="mb-4 flex items-center justify-center lg:hidden">
            <div
              data-model-swipe-control
              role="group"
              aria-label={tr({ sr: 'Prevuci levo ili desno da promeniš model', en: 'Swipe left or right to change model', ru: 'Проведи влево или вправо, чтобы сменить модель' })}
              onPointerDown={(event) => {
                if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
                modelBarSwipeRef.current = {
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  startIndex: getCenteredProductIndex() ?? activeProduct,
                };
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerUp={(event) => {
                finishModelBarSwipe(event.pointerId, event.clientX, event.clientY);
                if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={(event) => {
                if (modelBarSwipeRef.current?.pointerId === event.pointerId) modelBarSwipeRef.current = null;
              }}
              onLostPointerCapture={(event) => {
                if (modelBarSwipeRef.current?.pointerId === event.pointerId) modelBarSwipeRef.current = null;
              }}
              className="inline-flex touch-pan-y select-none items-center gap-3 rounded-full border border-border bg-card px-4 py-2 text-[0.65rem] font-bold uppercase tracking-[0.22em] text-foreground/70 shadow-sm cursor-grab active:cursor-grabbing"
            >
              <span aria-hidden="true">‹</span>
              <span className="relative h-2 w-10 overflow-hidden rounded-full bg-foreground/10">
                <span className="swipe-hint-dot absolute left-1 top-1/2 h-1.5 w-4 -translate-y-1/2 rounded-full bg-primary"></span>
              </span>
              <span aria-hidden="true">›</span>
              <span>{tr({ sr: 'Prevuci', en: 'Drag', ru: 'Листай' })}</span>
            </div>
          </div>

          <div className="relative">
            <div
              ref={productScrollRef}
              onScroll={handleProductScroll}
              className={`grid grid-flow-col auto-cols-[minmax(17.5rem,calc(100vw-3rem))] gap-4 overflow-x-auto pb-4 -mx-6 px-6 sm:auto-cols-[21rem] lg:mx-0 lg:px-0 ${isUk ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} lg:grid-flow-row lg:auto-cols-auto lg:overflow-visible lg:gap-3 snap-x snap-mandatory`}
            >
              {bikeModels.map((model) => {
                const catalogProduct = products.find((product) => product.key === model.key);
                const isPreorder = !isUk && catalogProduct?.available === false;
                const offer = isPreorder && catalogProduct ? getPreorderOffer(model.key, catalogProduct.priceRsd, offerNow) : null;
                const preorderIsOpen = Boolean(offer?.isOpen);
                const displayPrice = !isUk && catalogProduct ? formatProductRsd(offer?.campaignOpen ? offer.fullPriceRsd : catalogProduct.priceRsd) : model.price;
                const preorderDeposit = preorderIsOpen ? formatProductRsd(offer.depositRsd) : offer?.campaignOpen ? formatProductRsd(offer.depositRsd) : null;
                const preorderBalance = preorderIsOpen ? formatProductRsd(offer.balanceRsd) : offer?.campaignOpen ? formatProductRsd(offer.balanceRsd) : null;
                const preorderClosed = tr({ sr: 'Prednarudžbine zatvorene', en: 'Preorders closed', ru: 'Предзаказ закрыт' });
                const deadline = `${tr({ sr: 'Do', en: 'Through', ru: 'До' })} ${preorderDeadlineLabel(lang)}`;
                const preorderHref = `/checkout?model=${model.key}&preorder=1${offer?.deliveryMethod === 'pickup' ? '&delivery=pickup' : ''}`;
                const gallery = 'gallery' in model
                  ? (isUk ? ukLandingGalleryFor(model) : model.gallery)
                  : undefined;
                const defaultGalleryIndex = gallery?.findIndex((image) => image.src === model.image.src) ?? -1;
                const selectedGalleryIndex = gallery
                  ? activeGalleryImages[model.key] ?? Math.max(defaultGalleryIndex, 0)
                  : 0;
                const setGalleryImage = (index: number) => {
                  if (!gallery) return;
                  setActiveGalleryImages((current) => ({ ...current, [model.key]: index }));
                };
                const selectedMedia = gallery ? gallery[selectedGalleryIndex] : model.image;
                const openProductPage = () => {
                  if (isUk) {
                    window.location.assign(`/uk/products/${model.key}/`);
                    return;
                  }
                  window.location.assign(`/products/${model.key}/`);
                };

                return (
                <motion.div
                  key={model.key}
                  initial={{ opacity: 0, y: 26, scale: 0.96 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.52, delay: bikeModels.findIndex((bike) => bike.key === model.key) * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  role="link"
                  tabIndex={0}
                  aria-label={`${model.name} product page`}
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest('button, a')) return;
                    openProductPage();
                  }}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    openProductPage();
                  }}
                  className={`desktop-product-card group snap-center sm:snap-start min-w-0 cursor-pointer overflow-hidden rounded-3xl transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40 ${model.isFeatured ? 'bg-primary text-primary-foreground border-2 border-primary shadow-2xl hover:-translate-y-2 hover:shadow-2xl lg:product-soft-float' : 'bg-card border-2 border-border hover:border-primary/50 hover:shadow-2xl hover:-translate-y-2'}`}
                >
                <div className="relative overflow-hidden rounded-t-3xl">
                  {model.isFeatured ? <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-primary/80"></div> : null}
                  <div
                    className="desktop-product-image aspect-[4/5] overflow-hidden relative bg-black cursor-pointer group sm:aspect-[5/4] lg:aspect-[5/4]"
                  >
                    <motion.div
                      initial={{ scale: 1.08, opacity: 0 }}
                      whileInView={{ scale: 1, opacity: 1 }}
                      viewport={{ once: true, amount: 0.35 }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                      className="relative h-full w-full"
                    >
                      {'video' in selectedMedia && selectedMedia.video ? <ProductVideo
                        src={selectedMedia.video.src}
                        mimeType={selectedMedia.video.mimeType}
                        poster={selectedMedia.poster ?? model.image.src}
                        title={selectedMedia.video.title}
                        active={activeLightboxProduct === null}
                        className="h-full w-full"
                      /> : <ImageWithFallback
                        src={selectedMedia.src}
                        alt={selectedMedia.alt}
                        width={selectedMedia.width}
                        height={selectedMedia.height}
                        loading="lazy"
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />}
                    </motion.div>
                    {gallery ? (
                      <div className="absolute inset-x-4 top-1/2 z-20 flex -translate-y-1/2 items-center justify-between">
                        <button
                          type="button"
                          aria-label={`Previous ${model.name} photo`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setGalleryImage((selectedGalleryIndex - 1 + gallery.length) % gallery.length);
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-black/45 text-white shadow-lg backdrop-blur-sm transition-colors hover:bg-black/65 lg:h-8 lg:w-8"
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          aria-label={`Next ${model.name} photo`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setGalleryImage((selectedGalleryIndex + 1) % gallery.length);
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-black/45 text-white shadow-lg backdrop-blur-sm transition-colors hover:bg-black/65 lg:h-8 lg:w-8"
                        >
                          ›
                        </button>
                      </div>
                    ) : null}
                    {gallery && !('video' in selectedMedia && selectedMedia.video) ? (
                      <button
                        type="button"
                        aria-label={`Zoom ${model.name} photo`}
                        onClick={(event) => {
                          event.stopPropagation();
                          setActiveLightboxProduct(model.key);
                          setLightboxZoom(1);
                        }}
                        className="absolute bottom-4 right-4 z-30 hidden h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-black/45 text-white shadow-lg backdrop-blur-sm transition-colors hover:bg-black/65 sm:inline-flex lg:bottom-2.5 lg:right-2.5 lg:h-8 lg:w-8"
                      >
                        <ZoomIn className="size-5 lg:size-4" />
                      </button>
                    ) : null}
                    {model.badgeKey ? (
                      <div className={`absolute right-4 z-20 lg:right-2 lg:origin-top-right lg:scale-90 ${isPreorder ? 'top-16 lg:top-14' : 'top-4 lg:top-2'} ${model.badgeClass}`}>
                        {copy[model.badgeKey]}
                      </div>
                    ) : null}
                    {model.isUnavailable && isUk ? (
                      <div className="absolute left-3 top-4 z-30 -rotate-6 border-2 border-white bg-red-600 px-4 py-2 text-sm font-black uppercase tracking-[0.12em] text-white shadow-[4px_4px_0_rgba(0,0,0,0.75)] lg:left-2 lg:top-3">
                        UK launch pending
                      </div>
                    ) : isPreorder ? (
                      <a
                        href={preorderIsOpen ? preorderHref : undefined}
                        aria-disabled={!preorderIsOpen}
                        tabIndex={preorderIsOpen ? undefined : -1}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (!catalogProduct || !getPreorderOffer(model.key, catalogProduct.priceRsd).isOpen) { event.preventDefault(); setOfferNow(Date.now()); return; }
                          trackEvent('preorder_click', { source: 'model-card-badge', model: model.key });
                        }}
                        className="group absolute left-3 top-4 z-30 inline-flex cursor-pointer items-center gap-2 border border-white/20 bg-black/65 px-3 py-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.2em] text-white backdrop-blur-md transition-colors duration-300 hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 lg:left-3 lg:top-3"
                      >
                        {preorderIsOpen ? tr({ sr: 'Pretprodaja · 10% avansa', en: 'Pre-order · 10% deposit', ru: 'Предзаказ · аванс 10%' }) : preorderClosed}
                        {offer?.campaignOpen && offer.canAdvertiseDiscount && offer.discountPercent > 0 ? <span className="border-l border-white/30 pl-2">−{offer.discountPercent}%</span> : null}
                        <ArrowRight className="size-3 transition-transform duration-300 group-hover:translate-x-0.5" />
                      </a>
                    ) : !isUk && catalogProduct ? (
                      <span className="absolute left-3 top-4 z-30 border border-white/20 bg-black/65 px-3 py-1.5 text-[0.56rem] font-semibold uppercase tracking-[0.2em] text-white backdrop-blur-md lg:top-3">
                        {tr({ sr: 'Na stanju', en: 'In stock', ru: 'В наличии' })}
                      </span>
                    ) : null}
                    <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3.5 pb-3 pt-12 text-white lg:hidden">
                        <div className={`max-w-[78%] text-left ${model.isUnavailable && isUk ? 'select-none blur-[5px] opacity-45' : ''}`}>
                        {isUk ? (
                          <a href={`/uk/products/${model.key}/`} onClick={(event) => event.stopPropagation()} className="text-xl font-black leading-none drop-shadow-md">{model.name}</a>
                        ) : (
                          <a href={`/products/${model.key}/`} onClick={(event) => event.stopPropagation()} className="text-xl font-black leading-none drop-shadow-md">{model.name}</a>
                        )}
                        {isUk && model.originalPrice ? <div className="mt-1 text-xs font-bold text-white/55 line-through decoration-2">{model.originalPrice}</div> : null}
                        {offer?.campaignOpen && offer.canAdvertiseDiscount && offer.discountPercent > 0 ? <del className="mt-1 block text-xs text-white/55">{formatProductRsd(offer.regularPriceRsd)}</del> : null}
                        <div className="mt-2 flex items-center gap-1.5 text-white/65">
                          <span className="text-2xl font-black leading-none tracking-tight text-white drop-shadow-md">{displayPrice}</span>
                        </div>
                        {preorderDeposit ? <div className="mt-2 space-y-1 text-[0.62rem] font-medium uppercase tracking-[0.12em] text-white/75"><p>{tr({ sr: 'Avans 10%', en: '10% deposit', ru: 'Аванс 10%' })}: {preorderDeposit}</p><p>{tr({ sr: 'Preostalih 90%', en: 'Remaining 90%', ru: 'Остаток 90%' })}: {preorderBalance}</p></div> : null}
                        {isPreorder ? <p className="mt-2 text-[0.58rem] text-white/65">{deadline}</p> : null}
                      </div>
                    </div>
                  </div>
                  {gallery ? (
                    <div className="desktop-product-thumbs relative z-40 flex gap-1.5 overflow-x-auto border-t border-border bg-white p-1.5 shadow-inner lg:p-1.5">
                      {gallery.map((item, index) => (
                        <button
                          key={item.src}
                          type="button"
                          aria-label={'video' in item && item.video ? `Play ${item.video.title}` : `Show ${model.name} photo ${index + 1}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setGalleryImage(index);
                          }}
                          className={`desktop-product-thumb relative aspect-square w-12 flex-none overflow-hidden rounded-xl border bg-white p-0.5 shadow-sm ring-offset-2 ring-offset-white transition-all sm:w-14 lg:w-11 ${
                            selectedGalleryIndex === index ? 'border-primary ring-2 ring-primary' : 'border-border hover:border-primary/60 hover:ring-2 hover:ring-primary/30'
                          }`}
                        >
                          <ImageWithFallback
                            src={'video' in item && item.video ? item.poster ?? model.image.src : item.src}
                            alt={item.alt}
                            width={item.width}
                            height={item.height}
                            loading="lazy"
                            className="h-full w-full rounded-lg object-cover object-center transition-transform duration-300 hover:scale-105"
                          />
                          {'video' in item && item.video ? <span className="absolute inset-0 grid place-items-center bg-black/20 text-white"><span className="grid size-7 place-items-center rounded-full bg-black/70"><Play className="ml-0.5 size-3 fill-current" /></span></span> : null}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="desktop-product-body p-3 sm:p-4 lg:p-3.5">
                  <h3 className={`desktop-product-name hidden lg:block text-lg font-bold mb-1 ${model.isFeatured ? 'text-primary-foreground' : 'text-foreground'}`}>
                    {isUk ? (
                      <a href={`/uk/products/${model.key}/`} onClick={(event) => event.stopPropagation()}>{model.name}</a>
                    ) : (
                      <a href={`/products/${model.key}/`} onClick={(event) => event.stopPropagation()}>{model.name}</a>
                    )}
                  </h3>
                    {model.isUnavailable && isUk ? (
                      <div className="hidden min-h-[4rem] items-center justify-center pb-2 lg:flex">
                        <div className="w-[12rem] rounded-full bg-black px-3 py-2 text-center text-[0.62rem] font-black leading-tight tracking-[0.04em] text-white shadow-lg">
                        <span className="block">UK launch pending</span>
                        </div>
                      </div>
                    ) : null}
                  <div className={`desktop-product-purchase pt-2 lg:pt-2.5 lg:border-t ${model.isFeatured ? 'lg:border-white/20' : 'lg:border-border'}`}>
                    <div className={`desktop-product-price-block mb-2 hidden flex-col items-start gap-0.5 lg:flex ${model.isFeatured ? 'text-primary-foreground/80' : 'text-foreground/60'} ${model.isUnavailable && isUk ? 'select-none blur-[5px] opacity-45' : ''}`}>
                      {isUk && model.originalPrice ? <span className="desktop-product-original-price text-sm font-bold opacity-60 line-through decoration-2">{model.originalPrice}</span> : null}
                      {offer?.campaignOpen && offer.canAdvertiseDiscount && offer.discountPercent > 0 ? <del className="text-xs opacity-60">{formatProductRsd(offer.regularPriceRsd)}</del> : null}
                      <span className="desktop-product-price text-[1.9rem] font-black leading-none tracking-tight">{displayPrice}</span>
                      {preorderDeposit ? <span className={`mt-1.5 text-xs font-semibold ${model.isFeatured ? 'text-primary-foreground/80' : 'text-foreground/70'}`}>{tr({ sr: 'Avans 10%', en: '10% deposit', ru: 'Аванс 10%' })}: {preorderDeposit}<span className="mt-1 block font-normal">{tr({ sr: 'Preostalih 90%', en: 'Remaining 90%', ru: 'Остаток 90%' })}: {preorderBalance}</span></span> : null}
                      {isPreorder ? <span className="mt-2 text-[0.6rem] opacity-70">{deadline}</span> : null}
                    </div>
                    <div className="mb-2 grid grid-cols-3 gap-1">
                      {[
                        { value: model.mobileSpecs.range, label: copy.range },
                        { value: model.mobileSpecs.power, label: copy.power },
                        { value: model.mobileSpecs.battery, label: tr({ sr: 'Baterija', en: 'Battery', ru: 'Батарея' }) },
                      ].map((spec) => (
                        <div
                          key={`${model.key}-${spec.label}`}
                          className={`min-w-0 rounded-md border px-1 py-1.5 text-center ${
                            model.isFeatured ? 'border-white/25 bg-white/10' : 'border-border bg-background/80'
                          }`}
                        >
                          <div className={`whitespace-nowrap text-[0.68rem] font-black leading-none tracking-[-0.025em] sm:text-xs lg:text-[0.68rem] xl:text-xs ${model.isFeatured ? 'text-primary-foreground' : 'text-foreground'}`}>{spec.value}</div>
                          <div className={`mt-1 whitespace-nowrap text-[0.42rem] font-semibold uppercase leading-none tracking-[0.06em] sm:text-[0.46rem] ${model.isFeatured ? 'text-white/70' : 'text-foreground/45'}`}>{spec.label}</div>
                        </div>
                      ))}
                    </div>
                    {isUk ? (
                      <a
                        href={`/uk/products/${model.key}/`}
                        className={`desktop-product-action w-full inline-flex items-center justify-center gap-2 py-2.5 lg:py-2 rounded-full transition-all font-semibold uppercase text-[0.62rem] sm:text-xs lg:text-[0.62rem] tracking-wider active:scale-[0.98] ${model.isFeatured ? 'bg-primary-foreground text-primary hover:bg-primary-foreground/90' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}
                      >
                        Discover more <ArrowRight className="size-3.5" />
                      </a>
                    ) : isPreorder ? (
                      <a
                        href={preorderIsOpen ? preorderHref : undefined}
                        aria-disabled={!preorderIsOpen}
                        tabIndex={preorderIsOpen ? undefined : -1}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (!catalogProduct || !getPreorderOffer(model.key, catalogProduct.priceRsd).isOpen) { event.preventDefault(); setOfferNow(Date.now()); return; }
                          trackEvent('preorder_click', { source: 'model-card', model: model.key });
                          trackEvent('checkout_started', { source: 'model-card', model: model.key, preorder: true });
                        }}
                        className={`group desktop-product-action desktop-product-preorder inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2.5 px-3 py-3 text-[0.62rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:text-[0.66rem] lg:text-[0.6rem] ${model.isFeatured ? 'bg-white text-black hover:bg-white/85 focus-visible:ring-white focus-visible:ring-offset-black' : 'bg-black text-white hover:bg-[#2b2b2b] focus-visible:ring-black'}`}
                      >
                        {preorderIsOpen ? tr({ sr: 'Prednaruči · plati 10%', en: 'Pre-order · pay 10%', ru: 'Предзаказ · оплатить 10%' }) : preorderClosed}
                        <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={(event) => { event.stopPropagation(); openLeadModal(`model-${model.name}`); }}
                        className={`desktop-product-action w-full inline-flex items-center justify-center gap-2 py-2.5 lg:py-2 rounded-full transition-all font-semibold uppercase text-[0.62rem] sm:text-xs lg:text-[0.62rem] tracking-wider active:scale-[0.98] ${model.isFeatured ? 'bg-primary-foreground text-primary hover:bg-primary-foreground/90' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}
                      >
                        <CalendarCheck className="size-3.5" />
                        {copy.heroPrimary}
                      </button>
                    )}
                    {isPreorder ? (
                      <button
                        type="button"
                        onClick={(event) => { event.stopPropagation(); openLeadModal(`model-${model.name}`); }}
                        className={`desktop-product-action mt-2 inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 border px-3 py-2 text-[0.58rem] font-semibold uppercase tracking-[0.18em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 sm:text-[0.62rem] lg:text-[0.58rem] ${model.isFeatured ? 'border-white/45 text-white hover:bg-white hover:text-black' : 'border-black/80 text-black hover:bg-black hover:text-white'}`}
                      >
                        <CalendarCheck className="size-3.5" />
                        {copy.heroPrimary}
                      </button>
                    ) : isUk ? (
                      <a
                        href={`/uk/products/${model.key}/${model.key === 'fold' ? '#notify' : '#interest'}`}
                        className={`desktop-product-action mt-1.5 w-full inline-flex items-center justify-center gap-1.5 rounded-full border py-2 text-[0.56rem] font-semibold uppercase tracking-wider transition-colors active:scale-[0.98] lg:mt-1 lg:py-1.5 lg:text-[0.54rem] ${model.isFeatured ? 'border-white/35 text-primary-foreground/80 hover:bg-white/10' : 'border-border text-foreground/60 hover:border-primary/60 hover:text-foreground'}`}
                      >
                        {model.key === 'fold' ? 'Notify me' : copy.buyNow}
                        <ArrowRight className="size-3" />
                      </a>
                    ) : (
                      <a
                        href={`/checkout?model=${model.key}`}
                        onClick={() => trackEvent('checkout_started', { source: 'model-card', model: model.key })}
                        className={`desktop-product-action mt-1.5 w-full inline-flex items-center justify-center gap-1.5 rounded-full border py-2 text-[0.56rem] font-semibold uppercase tracking-wider transition-colors active:scale-[0.98] lg:mt-1 lg:py-1.5 lg:text-[0.54rem] ${model.isFeatured ? 'border-white/35 text-primary-foreground/80 hover:bg-white/10' : 'border-border text-foreground/60 hover:border-primary/60 hover:text-foreground'}`}
                      >
                        {copy.buyNow}
                        <ArrowRight className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              </motion.div>
                );
              })}
          </div>
          <div className="lg:hidden mt-4 px-6">
            <div className="flex items-center justify-between gap-3 text-foreground/70 text-xs uppercase tracking-[0.25em]">
              <button
                type="button"
                onClick={() => snapToProduct(Math.max(activeProduct - 1, 0))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-card/80 text-foreground/80"
              >
                ‹
              </button>
              <div className="flex items-center gap-2">
                {bikeModels.map((_, index) => (
                  <span
                    key={`dot-${index}`}
                    className={`h-2 w-2 rounded-full ${activeProduct === index ? 'bg-foreground' : 'bg-foreground/30'}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => snapToProduct(Math.min(activeProduct + 1, bikeModels.length - 1))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-card/80 text-foreground/80"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
      </section>

      {isUk ? (
        <section id="accessories" className="scroll-mt-24 border-y border-black/10 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-4xl font-black leading-none tracking-[-0.05em] text-black sm:text-6xl">choose adventure.</h2>
              <p className="mt-4 text-lg text-black/50">a premium european feel at the frontier of the micromobility revolution</p>
            </div>
            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: Shield, name: 'two-year warranty' },
                { icon: Bike, name: 'rear rack' },
                { icon: CloudRain, name: 'mudguards' },
                { icon: Smartphone, name: 'phone holder' },
              ].map(({ icon: Icon, name }) => (
                <article key={name} className="rounded-3xl border border-[#397700]/25 bg-[#7fff00]/[0.08] p-6 text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#7fff00] text-black"><Icon className="size-5" /></span>
                  <h3 className="mt-5 text-lg font-black text-black">{name}</h3>
                  <p className="mt-2 text-sm font-bold text-[#397700]">free and included</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {isUk ? (
        <section id="app" className="relative scroll-mt-24 overflow-hidden bg-[#090909] py-16 text-white sm:py-24">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_18%,rgba(127,255,0,0.18),transparent_32%)]" />
          <div className="relative mx-auto max-w-7xl px-6">
            <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-end">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#7fff00]/35 bg-[#7fff00]/10 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-[#7fff00]"><Smartphone className="size-4" />Pogon connected app</div>
                <h2 className="mt-6 max-w-3xl text-5xl font-black leading-[0.9] tracking-[-0.055em] sm:text-7xl">Control your bike from your phone.</h2>
              </div>
              <p className="max-w-2xl text-lg leading-8 text-white/60">Cutting-edge technology puts key bike controls, ride information and connected security in your pocket. Check your bike from your phone, manage supported features and stay connected to every journey.</p>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {[
                { icon: Smartphone, title: 'Phone-first control', body: 'Manage supported bike controls and connected functions directly through the Pogon app.' },
                { icon: MapPin, title: 'Bike visibility', body: 'Check your bike location and connected status from your phone wherever supported services are available.' },
                { icon: Shield, title: 'Smart security', body: 'Proposed GPS functions depend on the final UK specification, provider and service coverage. They are not a theft-prevention guarantee.' },
              ].map(({ icon: Icon, title, body }) => (
                <article key={title} className="rounded-3xl border border-white/15 bg-white/[0.06] p-7">
                  <span className="grid size-12 place-items-center rounded-full bg-[#7fff00] text-black"><Icon className="size-5" /></span>
                  <h3 className="mt-6 text-2xl font-black tracking-tight">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-white/55">{body}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 text-xs leading-5 text-white/35">App and connected-feature availability varies by model and will be confirmed with the final UK specification.</p>
          </div>
        </section>
      ) : null}

      {/* Pensioner financing — intentionally separate from institutional partnerships */}
      <section aria-labelledby="pio-finansiranje" className="bg-white py-12 sm:py-16">
        <div className="mx-auto grid max-w-6xl gap-7 px-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#397700]">{isUk ? 'Pogon UK launch' : tr({ sr: 'Fleksibilnija kupovina', en: 'More flexible purchasing', ru: 'Гибкая покупка' })}</p>
            <h2 id="pio-finansiranje" className="mt-2 text-3xl font-black tracking-[-0.04em] text-black sm:text-4xl">{isUk ? 'Talk to our UK team' : tr({ sr: 'Kupovina za penzionere na rate', en: 'Instalment purchase for pensioners', ru: 'Покупка в рассрочку для пенсионеров' })}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-black/60 sm:text-base">{isUk ? 'Ask about Glide, Core, Cargo or Fold and leave your details for a dedicated UK follow-up.' : tr({ sr: 'Pogon električni bicikli dostupni su i uz mogućnost plaćanja putem administrativne zabrane, u skladu sa važećim uslovima.', en: 'Pogon electric bikes may also be purchased through administrative deduction, subject to current terms.', ru: 'Электровелосипеды Pogon также могут быть доступны с оплатой через административное удержание согласно действующим условиям.' })}</p>
          </div>
          <div className="flex flex-col items-start gap-4 rounded-2xl border border-black/10 bg-[#f5f4ef] px-6 py-5 md:min-w-64">
            <strong className="text-2xl font-black tracking-[-0.03em] text-black">{isUk ? UK_PHONE_DISPLAY : tr({ sr: 'Do 12 mesečnih rata', en: 'Up to 12 monthly payments', ru: 'До 12 ежемесячных платежей' })}</strong>
            <a href={isUk ? '/uk#kontakt' : '/kontakt/'} className="inline-flex items-center gap-2 text-sm font-black text-black underline decoration-primary underline-offset-4">{tr({ sr: 'Saznajte više →', en: 'Learn more →', ru: 'Подробнее →' })}</a>
          </div>
        </div>
      </section>

      {/* Why Pogon */}
      <section id="zasto-pogon" className="relative overflow-hidden bg-[#0b0b0b] py-12 text-white sm:py-16">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(127,255,0,0.16),transparent_35%)]" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="grid gap-8 lg:grid-cols-[0.66fr_1.34fr] lg:gap-14">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="text-xs font-black uppercase tracking-[0.28em] text-primary">{tr({ sr: 'Sedam dobrih razloga', en: 'Seven good reasons', ru: 'Семь веских причин' })}</p>
              <h2 className="mt-3 text-4xl font-black uppercase leading-[0.9] tracking-[-0.05em] sm:text-6xl">{tr({ sr: 'Zašto Pogon?', en: 'Why Pogon?', ru: 'Почему Pogon?' })}</h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/55 sm:text-base">{tr({ sr: 'Više od prevoza. Pametniji, zdraviji i elegantniji način da svaki dan stigneš gde želiš.', en: 'More than transport. A smarter, healthier and more elegant way to get where you want, every day.', ru: 'Больше, чем транспорт. Умный, здоровый и элегантный способ каждый день добираться куда нужно.' })}</p>
            </div>
            <ol className="border-t border-white/15">
              {[
                { icon: HeartPulse, stat: isUk ? '150 min weekly' : '5.700', title: tr({ sr: 'Zdravlje', en: 'Health', ru: 'Здоровье' }), body: isUk ? 'NHS guidance recommends at least 150 minutes of moderate activity each week. Every ride can help make movement part of your routine.' : tr({ sr: 'Oko 5.700 smrti u Srbiji pripisano je bolestima povezanim sa gojaznošću. Svakodnevno kretanje pravi razliku.', en: 'About 5,700 deaths in Serbia were attributed to obesity-related conditions. Daily movement makes a difference.', ru: 'Около 5 700 смертей в Сербии связали с заболеваниями, обусловленными ожирением. Ежедневная активность имеет значение.' }) },
                { icon: Fuel, stat: isUk ? '£1,353 yearly' : tr({ sr: '210.000 RSD godišnje', en: 'RSD 210,000 yearly', ru: '210 000 RSD в год' }), title: tr({ sr: 'Uštedi', en: 'Save', ru: 'Экономия' }), body: isUk ? 'A typical UK petrol driver spends about £1,353 a year on fuel. Swap suitable car journeys for an e-bike and keep more for your next adventure.' : tr({ sr: 'Prosečan vozač potroši oko 210.000 RSD godišnje na gorivo. Sa Pogonom taj novac ostaje kod tebe.', en: 'An average driver spends around 210,000 RSD on fuel every year. With Pogon, that money stays with you.', ru: 'Средний водитель тратит около 210 000 RSD на топливо ежегодно. С Pogon эти деньги остаются у тебя.' }) },
                { icon: Timer, stat: isUk ? '59 hours yearly' : tr({ sr: '150 sati godišnje', en: '150 hours yearly', ru: '150 часов в год' }), title: tr({ sr: 'Vreme', en: 'Time', ru: 'Время' }), body: isUk ? 'UK drivers lost an average of 59 hours to congestion in 2025. Make local journeys part of the adventure instead.' : tr({ sr: 'Prosečan beogradski vozač provede najmanje 150 sati godišnje u saobraćajnim gužvama. Pogon prolazi dalje.', en: 'An average Belgrade driver spends at least 150 hours in traffic every year. Pogon keeps moving.', ru: 'Средний белградский водитель проводит в пробках не менее 150 часов ежегодно. Pogon продолжает движение.' }) },
                { icon: Sparkles, stat: isUk ? 'Cutting edge' : '360°', title: tr({ sr: 'Estetika i elegancija', en: 'Aesthetics & elegance', ru: 'Эстетика и элегантность' }), body: isUk ? 'Premium European design, considered details and a finish made to turn heads from every angle.' : tr({ sr: 'Čiste linije, premium završna obrada i dizajn koji privlači pogled iz svakog ugla.', en: 'Clean lines, premium finishing and a design that turns heads from every angle.', ru: 'Чистые линии, премиальная отделка и дизайн, который притягивает взгляд с любого ракурса.' }) },
                { icon: Cpu, stat: isUk ? 'App connected' : 'GPS', title: isUk ? 'Bike control from your phone' : tr({ sr: 'Tehnologija', en: 'Technology', ru: 'Технологии' }), body: isUk ? 'The Pogon app brings supported controls, bike information and connected security together on your phone.' : tr({ sr: 'Pametna GPS zaštita, električna asistencija i savremene komponente u jednom povezanom biciklu.', en: 'Smart GPS protection, electric assistance and modern components in one connected bike.', ru: 'Умная GPS-защита, электроподдержка и современные компоненты в одном подключённом велосипеде.' }) },
                { icon: WalletCards, stat: isUk ? 'UK pricing' : tr({ sr: 'Jasna cena', en: 'Clear price', ru: 'Понятная цена' }), title: tr({ sr: 'Cena i vrednost', en: 'Price & value', ru: 'Цена и ценность' }), body: isUk ? 'UK prices are indicative in pounds and include applicable taxes. Final prices and delivery charges will be confirmed before sales open.' : tr({ sr: 'Cena proizvoda, dostava i ukupan iznos jasno su prikazani pre plaćanja, bez skrivenih troškova.', en: 'The product price, delivery and total are shown clearly before payment, with no hidden costs.', ru: 'Цена товара, доставка и итоговая сумма ясно указаны до оплаты, без скрытых расходов.' }) },
                { icon: Headphones, stat: isUk ? 'UK team' : tr({ sr: '2× zaštita', en: '2× protection', ru: 'Двойная защита' }), title: tr({ sr: 'Podrška i servis', en: 'Support & service', ru: 'Поддержка и сервис' }), body: isUk ? 'Our UK team is here for product questions, availability and after-sales support.' : tr({ sr: 'GPS sigurnosni tim čuva bicikl, a naš mehaničar brine da ostane u savršenom stanju.', en: 'Our GPS security team watches over your bike, while our mechanic keeps it in perfect condition.', ru: 'Команда GPS-безопасности защищает велосипед, а наш механик поддерживает его в идеальном состоянии.' }) },
              ].map(({ icon: Icon, stat, title, body }, index) => (
                <motion.li key={title} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.35 }} transition={{ duration: 0.4, delay: index * 0.04 }} className="group grid grid-cols-[2rem_1fr_auto] items-start gap-3 border-b border-white/15 py-4 sm:grid-cols-[2.5rem_0.6fr_1.4fr] sm:gap-4 sm:py-5">
                  <span className="pt-1 text-xs font-black tracking-[0.2em] text-white/30">{String(index + 1).padStart(2, '0')}</span>
                  <div><p className="mb-1 text-[0.68rem] font-black uppercase tracking-[0.14em] text-[#7fff00] drop-shadow-[0_0_8px_rgba(127,255,0,0.25)]">{stat}</p><h3 className="text-lg font-black tracking-tight sm:text-xl">{title}</h3></div>
                  <div className="col-start-2 flex items-start gap-3 sm:col-start-3"><p className="max-w-xl text-xs leading-relaxed text-white/60 sm:text-sm">{body}</p><span className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/25 text-[#f2f0e9] transition-colors group-hover:border-white/60 group-hover:bg-white/10"><Icon className="size-4" /></span></div>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Test Ride Booking */}
      <section id="test-voznja" className="py-16 sm:py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            viewport={{ once: true, amount: 0.25 }}
            className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center"
          >
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-foreground/75">
                <CalendarCheck className="size-4" />
                {tr({ sr: 'Test vožnja', en: 'Test ride', ru: 'Тест-драйв' })}
              </div>
              <h2 className="mt-5 text-4xl font-black leading-[1.02] tracking-tight sm:text-5xl lg:text-6xl">
                {tr({ sr: 'Provozaj ga pre nego što odlučiš.', en: 'Ride it before you decide.', ru: 'Прокатись, прежде чем решать.' })}
              </h2>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-foreground/65">
                {tr({
                  sr: 'Ne moraš da kupiš e-bike na osnovu slika. Zakaži test vožnju, probaj kako vuče, kako koči i da li ti odgovara za tvoju rutu.',
                  en: isUk ? 'Contact us to ask about future UK demonstrations and availability. UK test-ride locations and appointments have not yet been confirmed.' : 'You do not have to choose an e-bike from photos alone. Book a test ride, feel the pull and braking, and see if it fits your route.',
                  ru: 'Не выбирай электровелосипед только по фотографиям. Запишись на тест-драйв, почувствуй тягу и торможение и проверь, подходит ли он для твоего маршрута.',
                })}
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => handleWhatsappClick('test-ride-section')}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-4 text-sm font-black uppercase tracking-wider text-black transition-transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <MessageCircle className="size-5" />
                  {tr({ sr: 'Zakaži preko WhatsApp-a', en: isUk ? 'Contact UK team' : 'Book on WhatsApp', ru: 'Записаться через WhatsApp' })}
                </a>
                {!isUk ? <a
                  href={phoneHref}
                  onClick={() => handlePhoneClick('test-ride-section')}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-border bg-card px-6 py-4 text-sm font-black uppercase tracking-wider transition-colors hover:bg-accent active:scale-[0.98]"
                >
                  <Phone className="size-5" />
                  {tr({ sr: 'Pozovi odmah', en: 'Call now', ru: 'Позвонить сейчас' })}
                </a> : null}
              </div>
            </div>

            <div className="grid gap-3">
              {[
                ...tr({
                  sr: ['Pošalji poruku ili pozovi', 'Dogovorimo termin', 'Probaš bicikl i odlučiš bez pritiska'],
                  en: isUk ? ['Contact our UK team', 'Ask about launch availability', 'Confirm product and service details before deciding'] : ['Send a message or call', 'We arrange a time', 'Try the bike and decide without pressure'],
                  ru: ['Напиши или позвони', 'Договоримся об удобном времени', 'Пробуешь велосипед и спокойно решаешь'],
                }),
              ].map((step, index) => (
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.45, delay: index * 0.08 }}
                  viewport={{ once: true, amount: 0.4 }}
                  className="flex items-center gap-4 rounded-3xl border border-border bg-card p-5 shadow-sm transition-transform hover:-translate-y-1"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-black text-primary-foreground">
                    {index + 1}
                  </div>
                  <p className="text-base font-bold leading-tight">{step}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Range Explainer */}
      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            viewport={{ once: true, amount: 0.3 }}
            className="overflow-hidden rounded-3xl border border-border bg-primary text-primary-foreground shadow-2xl"
          >
            <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center lg:p-10">
              <div>
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-white/75">
                  <Gauge className="size-4" />
                  {copy.range}
                </div>
                <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
                  {tr({ sr: 'Koliki je realan domet?', en: 'What is the real range?', ru: 'Какой реальный запас хода?' })}
                </h2>
                <p className="mt-4 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg">
                  {tr({
                    sr: 'Domet zavisi od kapaciteta baterije, težine vozača i prosečne brzine. Otvori kalkulator i proveri okvirnu procenu za svoju vožnju.',
                    en: 'Range depends on battery capacity, rider weight, and average speed. Open the calculator to check an estimate for your ride.',
                    ru: 'Запас хода зависит от ёмкости батареи, твоего веса и средней скорости. Открой калькулятор и посмотри примерную оценку для своей поездки.',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRangeCalculatorOpen(true)}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-black uppercase tracking-wider text-black transition-transform hover:scale-[1.02] active:scale-[0.98]"
              >
                <Calculator className="size-5" />
                {tr({ sr: 'Saznaj više', en: 'Learn more', ru: 'Узнать больше' })}
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Savings Quiz */}
      <section id="kviz" ref={savingsQuizRef} tabIndex={-1} className="scroll-mt-24 bg-white px-3 py-6 text-black outline-none sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          viewport={{ once: true, amount: 0.25 }}
          className="mx-auto max-w-5xl rounded-2xl border border-black/10 bg-white p-3 shadow-sm sm:rounded-3xl sm:p-5 lg:p-6"
        >
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1fr_0.78fr] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-black px-2.5 py-1.5 text-[0.58rem] font-black uppercase tracking-[0.14em] text-white sm:px-3 sm:text-[0.6rem]">
                <Car className="size-3.5" />
                {tr({ sr: 'Automobil', en: 'Car', ru: 'Автомобиль' })}
              </div>
              <h2 className="mt-3 max-w-xl text-xl font-black leading-[1.05] tracking-tight sm:mt-4 sm:text-4xl">
                {tr({ sr: 'Koliko ostaje u d\u017eepu?', en: 'How much stays in your pocket?', ru: 'Сколько остаётся в кармане?' })}
              </h2>
              <p className="mt-2 max-w-xl text-xs leading-relaxed text-black/60 sm:mt-3 sm:text-base">
                {tr({
                  sr: 'Unesi svoju dnevnu vo\u017enju i cenu goriva. Dobija\u0161 brzu procenu razlike izme\u0111u automobila i Pogon e-bicikla.',
                  en: 'Enter your daily ride and fuel cost. Get a quick estimate of the difference between a car and a Pogon e-bike.',
                  ru: 'Укажи, сколько ездишь в день и сколько стоит топливо, и сразу увидишь разницу между автомобилем и электровелосипедом Pogon.',
                })}
              </p>
            </div>
            <div className="rounded-2xl bg-black p-3 text-center text-white sm:p-4">
              <div className="text-[0.65rem] font-black uppercase tracking-[0.16em] text-white/50">
                {tr({ sr: 'Godi\u0161nja u\u0161teda', en: 'Yearly savings', ru: 'Экономия в год' })}
              </div>
              <div className="mt-2 text-2xl font-black leading-none sm:text-4xl">{formatMoney(yearlySavings)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[0.7rem] sm:gap-3 sm:text-sm">
                <div>
                  <div className="text-white/45">{tr({ sr: 'Po mesecu', en: 'Monthly', ru: 'В месяц' })}</div>
                  <div className="mt-1 font-black">{formatMoney(monthlySavings)}</div>
                </div>
                <div>
                  <div className="text-white/45">CO2</div>
                  <div className="mt-1 font-black">{new Intl.NumberFormat('sr-RS').format(yearlyCo2Kg)} kg</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:mt-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="grid gap-3 sm:gap-4">
              {[
                {
                  key: 'dailyKm' as const,
                  label: tr({ sr: 'Kilometara dnevno', en: 'Daily kilometers', ru: 'Километров в день' }),
                  suffix: 'km',
                  min: 1,
                  max: 100,
                  step: 1,
                },
                {
                  key: 'fuelPrice' as const,
                  label: tr({ sr: 'Cena goriva', en: 'Fuel price', ru: 'Цена топлива' }),
                  suffix: isUk ? 'GBP' : 'RSD',
                  min: isUk ? 1 : 100,
                  max: isUk ? 3 : 300,
                  step: isUk ? 0.05 : 5,
                },
                {
                  key: 'fuelConsumption' as const,
                  label: tr({ sr: 'Potro\u0161nja auta', en: 'Car consumption', ru: 'Расход автомобиля' }),
                  suffix: 'L/100km',
                  min: 3,
                  max: 15,
                  step: 0.5,
                },
              ].map((field) => (
                <label key={field.key} className="block border-t border-black/10 pt-2.5 first:border-t-0 first:pt-0 sm:pt-3">
                  <div className="mb-2 flex items-center justify-between gap-4">
                    <span className="text-[0.7rem] font-black uppercase tracking-[0.08em] text-black/60 sm:text-sm">{field.label}</span>
                    <span className="text-sm font-black sm:text-base">
                      {savingsQuiz[field.key]} {field.suffix}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={savingsQuiz[field.key]}
                    onChange={(event) => updateSavingsQuiz(field.key, Number(event.target.value))}
                    className="h-1.5 w-full accent-black"
                  />
                </label>
              ))}
            </div>
            <div className="flex h-full flex-col justify-center gap-2 sm:flex-row sm:items-center lg:w-56 lg:flex-col">
              <a href="#modeli" className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-black px-5 text-xs font-black uppercase tracking-wider text-white transition-transform hover:scale-[1.01] active:scale-[0.99] sm:min-h-12 sm:text-sm">
                {tr({ sr: 'Istra\u017ei modele', en: 'Explore models', ru: 'Смотреть модели' })}
              </a>
              <p className="text-center text-[0.7rem] leading-relaxed text-black/45 sm:text-left lg:text-center">
                {isUk ? '* Electricity is estimated at roughly £0.02/km.' : tr({
                  sr: '* Struja je ra\u010dunata okvirno kao 0.5 RSD/km.',
                  en: '* Electricity is estimated at roughly 0.5 RSD/km.',
                  ru: '* Электричество посчитано примерно по 0.5 RSD/км.',
                })}
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Legacy Savings Quiz */}
      <section className="hidden">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          viewport={{ once: true, amount: 0.25 }}
          className="mx-auto grid max-w-7xl gap-5 lg:grid-cols-[0.72fr_1.28fr]"
        >
          <div className="flex flex-col justify-between overflow-hidden rounded-[2rem] bg-black p-6 text-white shadow-xl sm:p-8 lg:min-h-[34rem]">
            <div>
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[0.65rem] font-black uppercase tracking-[0.18em] text-white/60">
                <Car className="size-4" />
                {tr({ sr: 'Automobil', en: 'Car', ru: 'Автомобиль' })}
              </div>
              <h2 className="mt-6 max-w-[10ch] text-4xl font-black leading-[0.96] tracking-tight sm:text-5xl">
                {tr({ sr: 'Izra\u010dunaj u\u0161tedu bez naga\u0111anja', en: 'Calculate savings without guessing', ru: 'Рассчитай экономию без догадок' })}
              </h2>
              <p className="mt-5 max-w-md text-base leading-relaxed text-white/65">
                {tr({
                  sr: 'Podesi svakodnevnu vo\u017enju i cenu goriva. Kalkulator odmah prikazuje koliko prelazak na Pogon mo\u017ee da promeni mese\u010dni i godi\u0161nji tro\u0161ak.',
                  en: 'Adjust your daily ride and fuel price. The calculator shows how switching to Pogon can change monthly and yearly running costs.',
                  ru: 'Настрой ежедневный пробег и цену топлива. Калькулятор сразу покажет, как переход на Pogon изменит твои расходы за месяц и за год.',
                })}
              </p>
            </div>
            <div className="mt-8 rounded-3xl border border-white/10 bg-white px-5 py-4 text-black">
              <div className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-black/45">
                {tr({ sr: 'Procena', en: 'Estimate', ru: 'Оценка' })}
              </div>
              <div className="mt-1 text-2xl font-black leading-none">{formatMoney(yearlySavings)}</div>
              <div className="mt-1 text-xs text-black/50">{tr({ sr: 'godi\u0161nje', en: 'per year', ru: 'в год' })}</div>
            </div>
          </div>
          <div className="rounded-[2rem] border border-black/10 bg-white p-5 shadow-xl sm:p-6 lg:p-8">
          <div className="hidden">
            <div>
              <div className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl border border-black/10 bg-white px-5 text-base font-black text-black sm:w-auto sm:text-lg">
                <Car className="size-5" />
                {tr({ sr: 'Automobil', en: 'Car', ru: 'Автомобиль' })}
              </div>
              <h2 className="sr-only">
                {tr({ sr: 'Koliko možeš da uštediš?', en: 'How much can you save?', ru: 'Сколько можно сэкономить?' })}
              </h2>
            </div>
            <a href="#modeli" className="hidden">
              {ui.navModels}
            </a>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {[
              {
                key: 'dailyKm' as const,
                label: tr({ sr: 'Koliko km dnevno voziš?', en: 'How many km do you ride daily?', ru: 'Сколько км в день ты ездишь?' }),
                suffix: 'km',
                min: 1,
                max: 100,
                step: 1,
              },
              {
                key: 'fuelPrice' as const,
                label: tr({ sr: 'Cena goriva po litru', en: 'Fuel price per liter', ru: 'Цена топлива за литр' }),
                suffix: isUk ? 'GBP' : 'RSD',
                min: isUk ? 1 : 100,
                max: isUk ? 3 : 300,
                step: isUk ? 0.05 : 5,
              },
              {
                key: 'fuelConsumption' as const,
                label: tr({ sr: 'Potrošnja goriva', en: 'Fuel consumption', ru: 'Расход топлива' }),
                suffix: 'L/100km',
                min: 3,
                max: 15,
                step: 0.5,
              },
            ].map((field) => (
              <label key={field.key} className="block rounded-2xl border border-black/10 bg-[#f7f7f4] p-4">
                <div className="mb-3 flex items-center justify-between gap-4">
                  <span className="text-sm font-black leading-tight sm:text-base">{field.label}</span>
                  <span className="shrink-0 rounded-full bg-black px-3 py-1 text-sm font-black text-white">
                    {savingsQuiz[field.key]} {field.suffix}
                  </span>
                </div>
                <input
                  type="range"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={savingsQuiz[field.key]}
                  onChange={(event) => updateSavingsQuiz(field.key, Number(event.target.value))}
                  className="h-2 w-full accent-black"
                />
              </label>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-black/10 bg-[#f7f7f4] p-4 text-center">
              <div className="text-sm text-black/55">{tr({ sr: 'Mesečna ušteda', en: 'Monthly savings', ru: 'Экономия в месяц' })}</div>
              <div className="mt-4 text-xl font-black">{formatMoney(monthlySavings)}</div>
            </div>
            <div className="rounded-2xl bg-black p-4 text-center text-white">
              <div className="text-sm text-white/65">{tr({ sr: 'Godišnja ušteda', en: 'Yearly savings', ru: 'Экономия в год' })}</div>
              <div className="mt-2 text-3xl font-black leading-tight sm:text-4xl">{formatMoney(yearlySavings)}</div>
            </div>
            <div className="rounded-2xl border border-black/10 bg-[#f7f7f4] p-4 text-center">
              <div className="text-sm text-black/55">{tr({ sr: 'CO2 manje godišnje', en: 'Less CO2 yearly', ru: 'Меньше CO2 в год' })}</div>
              <div className="mt-4 text-xl font-black">{new Intl.NumberFormat('sr-RS').format(yearlyCo2Kg)} kg</div>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-black/50 sm:text-sm">
            {isUk ? '* Electricity cost for charging an electric bike is estimated at roughly £0.02/km.' : tr({
              sr: '* Cena struje za punjenje električnog vozila ~0.5 RSD/km',
              en: '* Electricity cost for charging an electric vehicle ~0.5 RSD/km',
              ru: '* Стоимость электричества для зарядки электровелосипеда: примерно 0.5 RSD/км',
            })}
          </p>
          <a href="#modeli" className="mt-5 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-black px-6 text-sm font-black uppercase tracking-wider text-white transition-transform hover:scale-[1.01] active:scale-[0.99]">
            {tr({ sr: 'Istra\u017ei na\u0161e modele', en: 'Explore our models', ru: 'Смотреть наши модели' })}
          </a>
          </div>
        </motion.div>
      </section>

      {/* Testimonials */}
      {!isUk ? <section id="iskustva" className="py-14 sm:py-28">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-8 sm:mb-20">
            <div className="inline-block px-4 py-1 bg-primary/10 rounded-full text-xs uppercase tracking-widest font-semibold mb-4">{ui.reviewsEyebrow}</div>
            <h2 className="text-3xl sm:text-5xl md:text-5xl lg:text-6xl font-black mb-4 sm:mb-6 tracking-tight">{copy.customerReviews}</h2>
          </div>
          <div className="overflow-hidden rounded-[2rem] border border-border/50 bg-background/90">
            <div className="review-marquee flex items-start gap-4 px-6 py-6 min-w-full">
              {reviewLoop.map((review, index) => (
                <div
                  key={`${review.name}-${index}`}
                  className={`review-card ${review.photo ? 'review-card--photo overflow-hidden p-0' : 'p-5 sm:p-6'} min-w-[47vw] max-w-[47vw] sm:min-w-[22rem] md:min-w-[24rem] lg:min-w-[18rem] lg:max-w-[18rem] flex-shrink-0 rounded-3xl border border-border/60 bg-card/90 shadow-md snap-center`}
                >
                  {review.photo ? (
                    <figure className="relative aspect-[16/9] overflow-hidden bg-black">
                      <ImageWithFallback
                        src={review.photo.src}
                        alt={review.photo.alt}
                        width={1600}
                        height={901}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.025]"
                      />
                      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pb-4 pt-12 text-xs font-black uppercase tracking-[0.14em] text-white">
                        {review.photo.caption[lang]}
                      </figcaption>
                    </figure>
                  ) : null}
                  <div className={review.photo ? 'p-5 sm:p-6' : ''}>
                    <div className="mb-3 flex gap-1" aria-label={`${review.rating} od 5 zvezdica`}>
                      {Array.from({ length: review.rating }).map((_, starIndex) => (
                        <Star key={`star-${index}-${starIndex}`} className="size-5 fill-yellow-400 stroke-yellow-400" />
                      ))}
                      {Array.from({ length: 5 - review.rating }).map((_, starIndex) => (
                        <Star key={`star-empty-${index}-${starIndex}`} className="size-5 fill-foreground/30 stroke-foreground/30" />
                      ))}
                    </div>
                    <p className="mb-4 leading-relaxed text-foreground/80">
                      {reviewText(review)}
                    </p>
                    <div>
                      <div className="font-semibold">{review.name}</div>
                      {review.location ? <div className="text-sm text-foreground/60">{review.location}</div> : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section> : null}

      {/* Previous Why Pogon location */}
      <section aria-hidden="true" className="hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(127,255,0,0.16),transparent_35%)]" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="grid gap-8 lg:grid-cols-[0.66fr_1.34fr] lg:gap-14">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="text-xs font-black uppercase tracking-[0.28em] text-primary">
                {tr({ sr: 'Sedam dobrih razloga', en: 'Seven good reasons', ru: 'Семь веских причин' })}
              </p>
              <h2 className="mt-3 text-4xl font-black uppercase leading-[0.9] tracking-[-0.05em] sm:text-6xl">
                {tr({ sr: 'Zašto Pogon?', en: 'Why Pogon?', ru: 'Почему Pogon?' })}
              </h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/55 sm:text-base">
                {tr({
                  sr: 'Više od prevoza. Pametniji, zdraviji i elegantniji način da svaki dan stigneš gde želiš.',
                  en: 'More than transport. A smarter, healthier and more elegant way to get where you want, every day.',
                  ru: 'Больше, чем транспорт. Умный, здоровый и элегантный способ каждый день добираться куда нужно.',
                })}
              </p>
            </div>

            <ol className="border-t border-white/15">
              {[
                { icon: HeartPulse, stat: isUk ? '150 min weekly' : '5.700', title: tr({ sr: 'Zdravlje', en: 'Health', ru: 'Здоровье' }), body: isUk ? 'NHS guidance recommends at least 150 minutes of moderate activity each week. Every ride can help make movement part of your routine.' : tr({ sr: 'Oko 5.700 smrti u Srbiji pripisano je bolestima povezanim sa gojaznošću. Svakodnevno kretanje pravi razliku.', en: 'About 5,700 deaths in Serbia were attributed to obesity-related conditions. Daily movement makes a difference.', ru: 'Около 5 700 смертей в Сербии связали с заболеваниями, обусловленными ожирением. Ежедневная активность имеет значение.' }) },
                { icon: Fuel, stat: isUk ? '£1,353 yearly' : tr({ sr: '210.000 RSD godišnje', en: 'RSD 210,000 yearly', ru: '210 000 RSD в год' }), title: tr({ sr: 'Uštedi', en: 'Save', ru: 'Экономия' }), body: isUk ? 'A typical UK petrol driver spends about £1,353 a year on fuel. Swap suitable car journeys for an e-bike and keep more for your next adventure.' : tr({ sr: 'Prosečan vozač potroši oko 210.000 RSD godišnje na gorivo. Sa Pogonom taj novac ostaje kod tebe.', en: 'An average driver spends around 210,000 RSD on fuel every year. With Pogon, that money stays with you.', ru: 'Средний водитель тратит около 210 000 RSD на топливо ежегодно. С Pogon эти деньги остаются у тебя.' }) },
                { icon: Timer, stat: isUk ? '59 hours yearly' : tr({ sr: '150 sati godišnje', en: '150 hours yearly', ru: '150 часов в год' }), title: tr({ sr: 'Vreme', en: 'Time', ru: 'Время' }), body: isUk ? 'UK drivers lost an average of 59 hours to congestion in 2025. Make local journeys part of the adventure instead.' : tr({ sr: 'Prosečan beogradski vozač provede najmanje 150 sati godišnje u saobraćajnim gužvama. Pogon prolazi dalje.', en: 'An average Belgrade driver spends at least 150 hours in traffic every year. Pogon keeps moving.', ru: 'Средний белградский водитель проводит в пробках не менее 150 часов ежегодно. Pogon продолжает движение.' }) },
                { icon: Sparkles, stat: isUk ? 'Cutting edge' : '360°', title: tr({ sr: 'Estetika i elegancija', en: 'Aesthetics & elegance', ru: 'Эстетика и элегантность' }), body: isUk ? 'Premium European design, considered details and a finish made to turn heads from every angle.' : tr({ sr: 'Čiste linije, premium završna obrada i dizajn koji privlači pogled iz svakog ugla.', en: 'Clean lines, premium finishing and a design that turns heads from every angle.', ru: 'Чистые линии, премиальная отделка и дизайн, который притягивает взгляд с любого ракурса.' }) },
                { icon: Cpu, stat: isUk ? 'App connected' : 'GPS', title: isUk ? 'Bike control from your phone' : tr({ sr: 'Tehnologija', en: 'Technology', ru: 'Технологии' }), body: isUk ? 'The Pogon app brings supported controls, bike information and connected security together on your phone.' : tr({ sr: 'Pametna GPS zaštita, električna asistencija i savremene komponente u jednom povezanom biciklu.', en: 'Smart GPS protection, electric assistance and modern components in one connected bike.', ru: 'Умная GPS-защита, электроподдержка и современные компоненты в одном подключённом велосипеде.' }) },
                { icon: WalletCards, stat: isUk ? 'UK pricing' : tr({ sr: 'Jasna cena', en: 'Clear price', ru: 'Понятная цена' }), title: tr({ sr: 'Cena i vrednost', en: 'Price & value', ru: 'Цена и ценность' }), body: isUk ? 'UK prices are indicative in pounds and include applicable taxes. Final prices and delivery charges will be confirmed before sales open.' : tr({ sr: 'Cena proizvoda, dostava i ukupan iznos jasno su prikazani pre plaćanja, bez skrivenih troškova.', en: 'The product price, delivery and total are shown clearly before payment, with no hidden costs.', ru: 'Цена товара, доставка и итоговая сумма ясно указаны до оплаты, без скрытых расходов.' }) },
                { icon: Headphones, stat: isUk ? 'UK team' : tr({ sr: '2× zaštita', en: '2× protection', ru: 'Двойная защита' }), title: tr({ sr: 'Podrška i servis', en: 'Support & service', ru: 'Поддержка и сервис' }), body: isUk ? 'Our UK team is here for product questions, availability and after-sales support.' : tr({ sr: 'GPS sigurnosni tim čuva bicikl, a naš mehaničar brine da ostane u savršenom stanju.', en: 'Our GPS security team watches over your bike, while our mechanic keeps it in perfect condition.', ru: 'Команда GPS-безопасности защищает велосипед, а наш механик поддерживает его в идеальном состоянии.' }) },
              ].map(({ icon: Icon, stat, title, body }, index) => (
                <motion.li
                  key={title}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.4, delay: index * 0.04 }}
                  className="group grid grid-cols-[2rem_1fr_auto] items-start gap-3 border-b border-white/15 py-4 sm:grid-cols-[2.5rem_0.6fr_1.4fr] sm:gap-4 sm:py-5"
                >
                  <span className="pt-1 text-xs font-black tracking-[0.2em] text-white/30">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="mb-1 text-[0.68rem] font-black uppercase tracking-[0.14em] text-[#7fff00] drop-shadow-[0_0_8px_rgba(127,255,0,0.25)]">{stat}</p>
                    <h3 className="text-lg font-black tracking-tight sm:text-xl">{title}</h3>
                  </div>
                  <div className="col-start-2 flex items-start gap-3 sm:col-start-3">
                    <p className="max-w-xl text-xs leading-relaxed text-white/60 sm:text-sm">{body}</p>
                    <span className="ml-auto flex size-9 shrink-0 items-center justify-center rounded-full border border-white/25 text-[#f2f0e9] transition-colors group-hover:border-white/60 group-hover:bg-white/10">
                      <Icon className="size-4" />
                    </span>
                  </div>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Contact Form and FAQ */}
      <section className="py-16 sm:py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              viewport={{ once: true, amount: 0.25 }}
              className="rounded-3xl border border-border bg-card p-5 shadow-xl sm:p-7"
            >
              <div className="mb-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em]">
                  <Phone className="size-4" />
                  {tr({ sr: 'Kontakt', en: 'Contact', ru: 'Контакты' })}
                </div>
                <h2 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
                  {copy.heroPrimary}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-foreground/60">
                  {isUk ? 'Leave your WhatsApp number and postcode. We will message you to arrange a time.' : tr({
                    sr: 'Ostavi broj i grad. Javićemo ti se uskoro da dogovorimo termin.',
                    en: 'Leave your number and city. We will contact you soon to arrange a time.',
                    ru: 'Оставь номер и город. Мы скоро свяжемся и договоримся о времени.',
                  })}
                </p>
              </div>

              {testRideFormStatus === 'success' ? (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
                  <CheckCircle2 className="mb-3 size-8 text-primary" />
                  <p className="font-bold">
                    {isUk ? 'Thank you. The UK team will reply about availability. No test-ride appointment has been booked.' : tr({
                      sr: 'Hvala! Javićemo ti se uskoro da dogovorimo test vožnju.',
                      en: 'Thank you! We will contact you soon to arrange your test ride.',
                      ru: 'Спасибо! Скоро свяжемся с тобой и договоримся о тест-драйве.',
                    })}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleTestRideFormSubmit} className="space-y-4">
                  {isUk ? <p className="text-sm leading-6 text-black/75">We use your details to reply to this enquiry. No appointment or marketing subscription is created. <a href="/uk/privacy-policy" className="underline">Privacy policy</a>.</p> : null}
                  {[
                    { key: 'name', label: tr({ sr: 'Ime', en: 'Name', ru: 'Имя' }), type: 'text', autoComplete: 'name' },
                    { key: 'phone', label: isUk ? 'WhatsApp number' : tr({ sr: 'Telefon', en: 'Phone', ru: 'Телефон' }), type: 'tel', autoComplete: 'tel' },
                    { key: 'city', label: tr({ sr: 'Grad', en: 'City', ru: 'Город' }), type: 'text', autoComplete: 'address-level2' },
                    { key: 'preferredTime', label: tr({ sr: 'Kada želiš test vožnju?', en: 'When would you like a test ride?', ru: 'Когда тебе удобен тест-драйв?' }), type: 'text', autoComplete: 'off' },
                  ].map((field) => (
                    <label key={field.key} className="block text-xs font-bold uppercase tracking-wider text-foreground/60">
                      {field.label}
                      <input
                        value={testRideForm[field.key as keyof typeof testRideForm]}
                        onChange={(event) => {
                          setTestRideForm((current) => ({ ...current, [field.key]: event.target.value }));
                          if (testRideFormStatus === 'error') setTestRideFormStatus('idle');
                        }}
                        type={field.type}
                        autoComplete={field.autoComplete}
                        inputMode={field.key === 'phone' ? 'tel' : 'text'}
                        className="mt-2 h-14 w-full rounded-2xl border border-border bg-white px-4 text-base font-normal normal-case tracking-normal outline-none transition-colors focus:border-primary"
                      />
                    </label>
                  ))}
                  {testRideFormStatus === 'error' ? (
                    <p className="text-sm font-medium text-red-600" role="alert">
                      {isUk ? 'Enter your name and WhatsApp number so the UK team can message you.' : tr({
                        sr: 'Unesi ime i telefon da bismo mogli da te kontaktiramo.',
                        en: 'Enter your name and phone so we can contact you.',
                        ru: 'Оставь имя и телефон, чтобы мы могли с тобой связаться.',
                      })}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={testRideFormStatus === 'submitting'}
                    className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-sm font-black uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                  >
                    <CalendarCheck className="size-5" />
                    {testRideFormStatus === 'submitting'
                      ? tr({ sr: 'Slanje...', en: 'Sending...', ru: 'Отправка...' })
                      : tr({ sr: 'Pošalji zahtev', en: 'Send request', ru: 'Отправить заявку' })}
                  </button>
                </form>
              )}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              viewport={{ once: true, amount: 0.2 }}
            >
              <div className="mb-6">
                <div className="inline-block rounded-full bg-primary/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em]">FAQ</div>
                <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
                  {tr({ sr: 'Najčešća pitanja', en: 'Frequently asked questions', ru: 'Частые вопросы' })}
                </h2>
              </div>
              <div className="space-y-3">
                {faqItems.map((item, index) => {
                  const isOpen = openFaq === index;
                  return (
                    <div key={item.question} className="overflow-hidden rounded-2xl border border-border bg-card">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : index)}
                        aria-expanded={isOpen}
                        className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left font-bold"
                      >
                        <span>{item.question}</span>
                        <ChevronDown className={`size-5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                      <motion.div
                        initial={false}
                        animate={{ height: isOpen ? 'auto' : 0, opacity: isOpen ? 1 : 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-5 text-sm leading-relaxed text-foreground/60">{item.answer}</p>
                      </motion.div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 sm:py-28 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-accent/5"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_50%,rgba(0,0,0,0.03)_0%,transparent_50%)]"></div>

        <div className="relative max-w-5xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-full text-sm mb-8">
              <span className="relative flex size-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full size-2 bg-primary"></span>
              </span>
              <span className="uppercase tracking-wider text-xs font-medium">{copy.badge}</span>
            </div>

            <h2 className="text-4xl sm:text-5xl md:text-7xl font-black mb-5 sm:mb-8 tracking-tight leading-[1.02] md:leading-none">{copy.finalTitle}</h2>

            <p className="text-lg sm:text-xl md:text-2xl text-foreground/60 mb-8 sm:mb-12 max-w-3xl mx-auto font-light leading-relaxed">{copy.finalBody}</p>

            <div className="flex flex-col gap-3 justify-center mb-10 sm:flex-row sm:flex-wrap sm:gap-4">
              <button
                type="button"
                onClick={() => openLeadModal('final-primary-cta')}
                className="group bg-primary text-primary-foreground px-8 py-5 rounded-full hover:bg-primary/90 transition-all hover:scale-105 active:scale-[0.98] text-sm sm:text-base uppercase tracking-wider font-bold flex items-center justify-center gap-3 shadow-lg shadow-primary/20"
              >
                <CalendarCheck className="size-5" />
                {copy.heroPrimary}
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => handleWhatsappClick('final-cta')}
                className="inline-flex items-center justify-center gap-3 border-2 border-border px-8 py-5 rounded-full hover:bg-accent transition-all active:scale-[0.98] text-sm sm:text-base uppercase tracking-wider font-bold"
              >
                <MessageCircle className="size-5" />
                {isUk ? 'Contact UK team' : 'WhatsApp'}
              </a>
              {!isUk ? <a
                href={phoneHref}
                onClick={() => handlePhoneClick('final-cta')}
                className="inline-flex items-center justify-center gap-3 border-2 border-border px-8 py-5 rounded-full hover:bg-accent transition-all active:scale-[0.98] text-sm sm:text-base uppercase tracking-wider font-bold"
              >
                <Phone className="size-5" />
                {tr({ sr: 'Pozovi odmah', en: 'Call now', ru: 'Позвонить сейчас' })}
              </a> : null}
            </div>

            <div className="mx-auto mb-8 flex max-w-4xl flex-wrap items-center justify-center gap-2">
              {trustBadges.map((badge, index) => {
                const Icon = trustBadgeIcons[index];
                return (
                  <div key={`final-trust-${badge}`} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-foreground/70">
                    <Icon className="size-3.5 text-primary" />
                    {badge}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-8 text-sm text-foreground/60">
              {ui.ctaBullets.map((bullet) => (
                <div key={bullet} className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-primary"></div>
                  {bullet}
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Institutional programmes are part of the Serbian site only. */}
      {!isUk ? <section aria-labelledby="partneri-heading" className="border-y border-black/10 bg-[#f5f4ef] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-black/45">{tr({ sr: 'Partneri i saradnja', en: 'Partners and cooperation', ru: 'Партнёры и сотрудничество' })}</p>
            <h2 id="partneri-heading" className="mt-3 text-3xl font-black tracking-[-0.04em] text-black sm:text-5xl">{tr({ sr: 'Saradnja sa vodećim institucijama i kompanijama', en: 'Working with leading institutions and companies', ru: 'Сотрудничество с ведущими организациями и компаниями' })}</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-black/55 sm:text-base">{tr({ sr: 'Pogon razvija programe kupovine električnih bicikala za zaposlene i penzionere širom Srbije.', en: 'Pogon develops electric-bike purchase programmes for employees and pensioners throughout Serbia.', ru: 'Pogon развивает программы покупки электровелосипедов для сотрудников и пенсионеров по всей Сербии.' })}</p>
          </div>
          <div className="mt-9 grid gap-3 md:grid-cols-3">
            <article className="flex min-h-32 flex-col justify-center rounded-2xl border border-black/10 bg-white px-6 py-7 text-center text-black/70 transition-colors hover:border-black/25"><h3 className="text-xl font-black tracking-[-0.03em]">Stellantis</h3><p className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-black/40">{tr({ sr: 'Kompanija · Kragujevac', en: 'Company · Kragujevac', ru: 'Компания · Крагуевац' })}</p></article>
            <article className="flex min-h-32 flex-col justify-center rounded-2xl border border-black/10 bg-white px-6 py-7 text-center text-black/70 transition-colors hover:border-black/25"><h3 className="select-none text-lg font-black leading-tight tracking-[-0.03em] blur-[5px]">{tr({ sr: 'Univerzitet u Novom Sadu', en: 'University of Novi Sad', ru: 'Университет Нови-Сада' })}</h3><p className="mt-2 select-none text-xs font-bold uppercase tracking-[0.12em] text-black/40 blur-[4px]">{tr({ sr: 'Filozofski fakultet', en: 'Faculty of Philosophy', ru: 'Философский факультет' })}</p></article>
            <article className="flex min-h-32 flex-col justify-center rounded-2xl border border-black/10 bg-white px-6 py-7 text-center text-black/70 transition-colors hover:border-black/25"><h3 className="text-lg font-black leading-tight tracking-[-0.03em]">{tr({ sr: 'Policijska sindikalna organizacija (MUP)', en: 'Police Trade Union Organization (MUP)', ru: 'Полицейская профсоюзная организация (MUP)' })}</h3><p className="mt-2 text-xs font-bold uppercase tracking-[0.12em] text-black/40">{tr({ sr: 'Program za članove', en: 'Members’ program', ru: 'Программа для участников' })}</p></article>
          </div>
          <div className="mt-7 text-center"><a href={isUk ? '/uk#zasto-pogon' : '/partneri/'} className="inline-flex items-center gap-2 text-sm font-black text-black underline decoration-black/25 underline-offset-4 transition-colors hover:decoration-black">{tr({ sr: 'Saznajte više o našim saradnjama →', en: 'Learn more about our partnerships →', ru: 'Подробнее о сотрудничестве →' })}</a></div>
        </div>
      </section> : null}

      {lightboxModel && lightboxGallery && lightboxItem ? (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-black/95 text-white"
          role="dialog"
          aria-modal="true"
          aria-label={`${lightboxModel.name} photo viewer`}
          onClick={closeLightbox}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
            <div>
              <div className="text-lg font-black leading-none">{lightboxModel.name}</div>
              <div className="mt-1 text-xs uppercase tracking-[0.25em] text-white/55">
                {lightboxIndex + 1} / {lightboxGallery.length}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!lightboxItem?.video ? <div className="flex items-center rounded-full border border-white/20 bg-white/10 p-1">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    zoomLightboxOut();
                  }}
                  disabled={!canZoomOut}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="size-4" />
                </button>
                <div className="min-w-14 text-center text-xs font-black tabular-nums text-white/75">
                  {Math.round(lightboxZoom * 100)}%
                </div>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    zoomLightboxIn();
                  }}
                  disabled={!canZoomIn}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="size-4" />
                </button>
              </div> : null}
              {!lightboxItem?.video ? <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setLightboxZoom(1);
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
                aria-label="Reset zoom"
              >
                <RotateCcw className="size-5" />
              </button> : null}
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  closeLightbox();
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
                aria-label="Close photo viewer"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 py-5 sm:px-16">
            <button
              type="button"
              aria-label={`Previous ${lightboxModel.name} photo`}
              onClick={(event) => {
                event.stopPropagation();
                setLightboxImage((lightboxIndex - 1 + lightboxGallery.length) % lightboxGallery.length);
              }}
              className="absolute left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-xl backdrop-blur-sm transition-colors hover:bg-white/20 sm:left-6"
            >
              <ChevronLeft className="size-6" />
            </button>

            {lightboxItem?.video ? <ProductVideo
              src={lightboxItem.video.src}
              mimeType={lightboxItem.video.mimeType}
              poster={lightboxItem.poster ?? lightboxModel.image.src}
              title={lightboxItem.video.title}
              active
              className="h-full w-full rounded-2xl"
            /> : lightboxItem ? <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                if (canZoomIn) {
                  zoomLightboxIn();
                } else {
                  setLightboxZoom(1);
                }
              }}
              className={`flex h-full w-full items-center justify-center overflow-auto rounded-2xl bg-black ${canZoomIn ? 'cursor-zoom-in' : 'cursor-zoom-out'}`}
              aria-label={canZoomIn ? 'Zoom image' : 'Reset zoom'}
            >
              <ImageWithFallback
                src={lightboxItem.src}
                alt={lightboxItem.alt}
                className="max-h-full max-w-full object-contain object-center transition-transform duration-300"
                style={{ transform: `scale(${lightboxZoom})` }}
              />
            </button> : null}

            <button
              type="button"
              aria-label={`Next ${lightboxModel.name} photo`}
              onClick={(event) => {
                event.stopPropagation();
                setLightboxImage((lightboxIndex + 1) % lightboxGallery.length);
              }}
              className="absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-xl backdrop-blur-sm transition-colors hover:bg-white/20 sm:right-6"
            >
              <ChevronRight className="size-6" />
            </button>
          </div>

          <div className="border-t border-white/10 px-4 py-3 sm:px-6">
            <div className="mx-auto flex max-w-3xl gap-2 overflow-x-auto">
              {lightboxGallery.map((item, index) => (
                <button
                  key={`lightbox-${item.src}`}
                  type="button"
                  aria-label={item.video ? `Play ${item.video.title}` : `Show ${lightboxModel.name} photo ${index + 1}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setLightboxImage(index);
                  }}
                  className={`relative aspect-square w-16 flex-none overflow-hidden rounded-xl bg-white transition-all sm:w-20 ${
                    lightboxIndex === index ? 'ring-2 ring-primary' : 'opacity-65 ring-1 ring-white/20 hover:opacity-100'
                  }`}
                >
                  <ImageWithFallback
                    src={item.video ? item.poster ?? lightboxModel.image.src : item.src}
                    alt={item.alt}
                    className="h-full w-full object-cover object-center"
                  />
                  {item.video ? <span className="absolute inset-0 grid place-items-center bg-black/20 text-white"><span className="grid size-8 place-items-center rounded-full bg-black/70"><Play className="ml-0.5 size-3.5 fill-current" /></span></span> : null}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Footer */}
      {isUk ? <UkFooter /> : <footer id={isUk ? 'kontakt' : undefined} className="border-t border-border/50 py-8 sm:py-16 bg-muted/20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-3 gap-x-5 gap-y-8 mb-8 md:grid-cols-5 md:gap-12 md:mb-12">
            <div className="col-span-3 md:col-span-2">
              <div className="flex items-center justify-between gap-4 mb-4 md:block md:mb-6">
                <div className="relative">
                  <img src={publicAsset('Logo.png')} alt="POGON" width={1024} height={1024} className="h-12 w-auto sm:h-20" />
                </div>
                <a href={isUk ? '/uk#kontakt' : 'https://instagram.com/pogon.rs'} target={isUk ? undefined : '_blank'} rel={isUk ? undefined : 'noreferrer'} aria-label={isUk ? 'Contact Pogon UK' : 'Pogon Instagram @pogon.rs'} className="size-10 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors md:mt-6">
                  <Instagram className="size-5" />
                </a>
              </div>
              <p className="max-w-sm text-sm text-foreground/60 leading-relaxed">{ui.footerBody}</p>
              <div className="mt-4 space-y-1 text-sm text-foreground/60">
                {!isUk ? <p><span className="font-bold text-foreground/80">Email:</span> <a href="mailto:pogonmobility@gmail.com" className="underline underline-offset-4 hover:text-foreground">pogonmobility@gmail.com</a></p> : null}
                {isUk
                  ? <p><span className="font-bold text-foreground/80">WhatsApp:</span> <a href={whatsappHref} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">{UK_PHONE_DISPLAY}</a></p>
                  : <p><span className="font-bold text-foreground/80">{tr({ sr: 'Telefon', en: 'Phone', ru: 'Телефон' })}:</span> <a href={phoneHref} className="underline underline-offset-4 hover:text-foreground">{phoneDisplay}</a></p>}
              </div>
            </div>

            <div>
              <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider mb-3 sm:mb-4">{ui.footerProducts}</h4>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-foreground/60">
                <li><a href={isUk ? '/uk/products/glide/' : '/products/glide/'} className="hover:text-foreground transition-colors">Glide</a></li>
                <li><a href={isUk ? '/uk/products/core/' : '/products/core/'} className="hover:text-foreground transition-colors">{isUk ? 'Core' : 'Core+'}</a></li>
                <li><a href={isUk ? '/uk/products/cargo/' : '/products/cargo/'} className="hover:text-foreground transition-colors">{isUk ? 'Cargo' : 'Cargo+'}</a></li>
                {isUk ? <li><a href="/uk/products/fold/" className="hover:text-foreground transition-colors">Fold</a></li> : null}
                <li><a href={isUk ? '/uk#modeli' : lang === 'en' ? '/electric-bikes/' : '/elektricni-bicikli/'} className="hover:text-foreground transition-colors">{tr({ sr: 'Električni bicikli', en: 'Electric bikes', ru: 'Электровелосипеды' })}</a></li>
                <li><a href={isUk ? '/uk#modeli' : '/#modeli'} className="hover:text-foreground transition-colors">{ui.footerCompare}</a></li>
                {!isUk ? <li><a href="/prethodni-modeli/" className="hover:text-foreground transition-colors">{tr({ sr: 'Prethodni modeli', en: 'Previous models', ru: 'Предыдущие модели' })}</a></li> : null}
              </ul>
            </div>

            <div>
              <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider mb-3 sm:mb-4">{ui.footerSupport}</h4>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-foreground/60">
                {ui.footerSupportLinks.map((item, index) => (
                  <li key={item}>
                    {index === 0 ? (
                      <button type="button" onClick={() => openLeadModal('footer-test-ride')} className="hover:text-foreground transition-colors">{item}</button>
                    ) : (
                      <a href={isUk ? '/uk#kontakt' : buildWhatsappLink(footerSupportMessages[index])} target={isUk ? undefined : '_blank'} rel={isUk ? undefined : 'noreferrer'} className="hover:text-foreground transition-colors">{item}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider mb-3 sm:mb-4">{ui.footerCompany}</h4>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-foreground/60">
                <li><a href={isUk ? '/uk#top' : '/informacije-o-trgovcu'} className="hover:text-foreground transition-colors">{ui.footerCompanyLinks[0]}</a></li>
                <li><a href={isUk ? '/uk#kontakt' : '/kontakt/'} className="hover:text-foreground transition-colors">{ui.footerCompanyLinks[1]}</a></li>
                <li><a href={isUk ? '/uk#zasto-pogon' : '/partneri/'} className="hover:text-foreground transition-colors">{tr({ sr: 'Partneri i saradnja', en: 'Partners', ru: 'Партнёры' })}</a></li>
                <li><a href={isUk ? '/uk#top' : '/o-nama/'} className="hover:text-foreground transition-colors">{tr({ sr: 'O nama', en: 'About us', ru: 'О нас' })}</a></li>
                <li><a href={isUk ? '/uk#modeli' : '/vodici/'} className="hover:text-foreground transition-colors">{tr({ sr: 'Vodiči', en: 'Guides', ru: 'Руководства' })}</a></li>
                <li><a href={isUk ? '/uk#kontakt' : '/dostava'} className="hover:text-foreground transition-colors">{tr({ sr: 'Dostava', en: 'Delivery', ru: 'Доставка' })}</a></li>
                <li><a href={isUk ? '/uk#kontakt' : '/reklamacije'} className="hover:text-foreground transition-colors">{tr({ sr: 'Reklamacije', en: 'Complaints', ru: 'Претензии' })}</a></li>
                <li><a href={isUk ? '/uk#kontakt' : '/povracaj-sredstava'} className="hover:text-foreground transition-colors">{tr({ sr: 'Povraćaj sredstava', en: 'Refunds', ru: 'Возврат средств' })}</a></li>
                <li><a href={isUk ? '/uk#kontakt' : '/bezbednost-placanja'} className="hover:text-foreground transition-colors">{tr({ sr: 'Bezbednost plaćanja', en: 'Payment security', ru: 'Безопасность оплаты' })}</a></li>
              </ul>
            </div>
          </div>

          {!isUk ? <PaymentBranding compact /> : null}

          <div className="pt-5 sm:pt-8 border-t border-border/50">
            <div className="flex flex-col md:flex-row justify-between items-center gap-3 md:gap-4">
              <p className="text-sm text-foreground/50">© 2026 POGON. {ui.copyright}</p>
              <div className="flex gap-4 sm:gap-6 text-sm text-foreground/50">
                <a href={isUk ? '/uk#kontakt' : '/privatnost'} className="hover:text-foreground transition-colors">{ui.footerLegal[0]}</a>
                <a href={isUk ? '/uk#kontakt' : '/uslovi-kupovine'} className="hover:text-foreground transition-colors">{ui.footerLegal[1]}</a>
                <a href={isUk ? '/uk#kontakt' : '/privatnost#kolacici'} className="hover:text-foreground transition-colors">{ui.footerLegal[2]}</a>
              </div>
            </div>
          </div>
        </div>
      </footer>}

      <motion.button
        layout
        type="button"
        onClick={openGame}
        initial={{ opacity: 0, x: -24, scale: 0.82 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ layout: { type: 'spring', stiffness: 360, damping: 28 }, opacity: { duration: 0.3 }, x: { type: 'spring', stiffness: 300, damping: 24 }, scale: { type: 'spring', stiffness: 300, damping: 22 } }}
        className={`group fixed bottom-[5.5rem] left-3 z-[65] inline-flex items-center rounded-full border border-white/20 bg-[#080808] font-black uppercase text-white shadow-[0_16px_48px_rgba(0,0,0,0.34)] transition-[padding,gap,transform] duration-300 hover:scale-[1.04] active:scale-[0.98] md:bottom-6 md:left-6 ${isGameLauncherCompact ? 'gap-2 py-2 pl-2 pr-3 text-[0.65rem] tracking-[0.12em] md:py-2.5 md:pr-4 md:text-xs' : 'gap-3 py-3 pl-3 pr-5 text-xs tracking-[0.1em] sm:py-3.5 sm:pl-3.5 sm:pr-6 sm:text-sm'}`}
        aria-label={gameLauncherCopy.aria}
      >
        {!isGameLauncherCompact && (
          <motion.span
            className="pointer-events-none absolute -inset-1 rounded-full border-2 border-[#7fff00]/70"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: [0, 0.75, 0], scale: [0.94, 1.08, 1.14] }}
            transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 0.7, ease: 'easeOut' }}
            aria-hidden="true"
          />
        )}
        <span className={`relative flex shrink-0 items-center justify-center rounded-full bg-[#7fff00] text-black shadow-[0_0_22px_rgba(127,255,0,0.35)] transition-[width,height] duration-300 ${isGameLauncherCompact ? 'size-8' : 'size-11 sm:size-12'}`}>
          <Gift className={isGameLauncherCompact ? 'size-4' : 'size-5 sm:size-6'} strokeWidth={2.6} />
        </span>
        <AnimatePresence mode="popLayout" initial={false}>
          {isGameLauncherCompact ? (
            <motion.span key="compact" initial={{ opacity: 0, x: -5 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="whitespace-nowrap">{gameLauncherCopy.compact}</motion.span>
          ) : (
            <motion.span key="expanded" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex flex-col items-start leading-tight">
              <span className="text-[#9cff45]">{gameLauncherCopy.highlight}</span>
              <span className="mt-1 whitespace-nowrap text-white">{gameLauncherCopy.action}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {isGameLoaded && (
        <Suspense fallback={null}>
          <TicTacToeGame open={isGameOpen} language={lang} onClose={() => setIsGameOpen(false)} onViewModels={viewModelsFromGame} />
        </Suspense>
      )}

      <AnimatePresence>
        {showModelsShortcut && (
          <motion.div
            className="fixed right-2 top-1/2 z-[55] flex -translate-y-1/2 flex-col items-end gap-2 sm:right-4"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <button
              type="button"
              onClick={handleModelsShortcutClick}
              className="group inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/95 py-1.5 pl-3 pr-1.5 text-[0.65rem] font-black uppercase tracking-[0.14em] text-black shadow-[0_12px_35px_rgba(0,0,0,0.18)] backdrop-blur-md transition-transform hover:scale-[1.04] active:scale-[0.98] sm:gap-2.5 sm:pl-4 sm:text-xs"
              aria-label={tr({ sr: 'Vidi modele', en: 'View models', ru: 'Смотреть модели' })}
            >
              <span className="whitespace-nowrap">{tr({ sr: 'Vidi modele', en: 'View models', ru: 'Смотреть модели' })}</span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black text-[#7fff00] transition-transform group-hover:translate-x-0.5 sm:size-9">
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </button>
            <a
              href={isUk ? '/uk#accessories' : lang === 'sr' ? '/oprema/' : `/oprema/?lang=${lang}`}
              onClick={() => trackEvent('accessories_shortcut_click', { source: 'floating-scroll-shortcut' })}
              className="group inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/95 py-1.5 pl-3 pr-1.5 text-[0.65rem] font-black uppercase tracking-[0.14em] text-black shadow-[0_12px_35px_rgba(0,0,0,0.18)] backdrop-blur-md transition-transform hover:scale-[1.04] active:scale-[0.98] sm:gap-2.5 sm:pl-4 sm:text-xs md:hidden"
              aria-label={tr({ sr: 'Vidi opremu', en: 'View accessories', ru: 'Смотреть аксессуары' })}
            >
              <span className="whitespace-nowrap">{tr({ sr: 'Vidi opremu', en: 'View accessories', ru: 'Смотреть аксессуары' })}</span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-black text-[#7fff00] transition-transform group-hover:translate-x-0.5 sm:size-9">
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </a>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed bottom-4 right-4 z-[70] hidden flex-col items-end gap-3 sm:bottom-6 sm:right-6 md:flex" onPointerDown={(event) => event.stopPropagation()}>
        {isContactWidgetOpen && (
          <div id="contact-widget-panel" className="w-[min(20rem,calc(100vw-2rem))] rounded-3xl border border-black/10 bg-white p-5 text-black shadow-[0_24px_70px_rgba(0,0,0,0.2)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[#65c900]">POGON</p>
                <h3 className="mt-1 text-lg font-black">{tr({ sr: 'Tu smo da pomognemo', en: 'We’re here to help', ru: 'Мы рядом, чтобы помочь' })}</h3>
              </div>
              <button type="button" onClick={closeContactWidget} aria-label={copy.close} className="rounded-full p-1.5 text-black/40 hover:bg-black/5 hover:text-black"><X className="size-4" /></button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-black/55">{isUk ? 'Message a Pogon specialist on WhatsApp and find the right bike for you.' : tr({
              sr: 'Razgovarajte sa Pogon stručnjakom i pronađite pravi bicikl za vas.',
              en: 'Talk with a Pogon specialist and find the right bike for you.',
              ru: 'Поговори со специалистом Pogon, и вместе подберём подходящий велосипед.',
            })}</p>
            <button type="button" onClick={() => { closeContactWidget(); openLeadModal('specialist-contact'); }} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-bold text-white transition-transform hover:scale-[1.02]">
              <MessageCircle className="size-4 text-[#7fff00]" />
              {isUk ? 'Message on WhatsApp' : tr({ sr: 'Zakaži razgovor', en: 'Book a call', ru: 'Записаться на звонок' })}
            </button>
          </div>
        )}
        <button type="button" onClick={openContactWidget} aria-controls="contact-widget-panel" aria-expanded={isContactWidgetOpen} className="group inline-flex items-center gap-2 rounded-full bg-black px-4 py-3 text-sm font-bold text-white shadow-[0_12px_35px_rgba(0,0,0,0.3)] transition-transform hover:scale-[1.04] sm:px-5">
          <span className="flex size-8 items-center justify-center rounded-full bg-[#7fff00] text-black"><MessageCircle className="size-4" /></span>
          <span>{tr({ sr: 'Kontaktirajte nas', en: 'Contact us', ru: 'Связаться с нами' })}</span>
        </button>
      </div>

      {/* Mobile sticky CTA bar */}
      <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-border/60 bg-white/95 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.08)] backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <button
            type="button"
            onClick={() => openLeadModal('mobile-sticky-cta')}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-xs font-black uppercase tracking-wider text-primary-foreground shadow-lg shadow-primary/20 transition-transform active:scale-[0.98]"
          >
            <CalendarCheck className="size-4" />
            {copy.heroPrimary}
          </button>
          {!isUk ? <a
            href={phoneHref}
            onClick={() => handlePhoneClick('mobile-sticky-cta')}
            aria-label={copy.heroSecondary}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card text-foreground transition-transform active:scale-[0.98]"
          >
            <Phone className="size-5" />
          </a> : null}
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            onClick={() => handleWhatsappClick('mobile-sticky-cta')}
            aria-label="WhatsApp"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-black transition-transform active:scale-[0.98]"
          >
            <MessageCircle className="size-5" />
          </a>
        </div>
      </div>

      <AnimatePresence>
        {isRangeCalculatorOpen ? (
          <motion.div
            className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-1 backdrop-blur-md sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="range-calculator-title"
            onMouseDown={(event) => event.target === event.currentTarget && setIsRangeCalculatorOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.97 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-[calc(100dvh-0.5rem)] w-full overflow-y-auto rounded-2xl border border-white/10 bg-[#080812] text-white shadow-[0_28px_90px_rgba(0,0,0,0.55)] sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl lg:h-[80dvh] lg:w-[80vw] lg:max-w-none lg:overflow-hidden"
            >
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent" />
              <button
                type="button"
                onClick={() => setIsRangeCalculatorOpen(false)}
                aria-label={copy.close}
                className="absolute right-2 top-2 z-10 rounded-full bg-white/8 p-1.5 text-white/55 transition-colors hover:bg-white/14 hover:text-white sm:right-4 sm:top-4 sm:p-2"
              >
                <X className="size-4 sm:size-5" />
              </button>

              <div className="grid min-h-full gap-0 lg:h-full lg:grid-cols-[0.78fr_1.22fr]">
                <div className="border-b border-white/10 p-2 sm:p-5 lg:flex lg:h-full lg:flex-col lg:border-b-0 lg:border-r lg:p-[clamp(1.5rem,2vw,2.5rem)]">
                  <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/8 px-2.5 py-1 text-[0.52rem] font-bold uppercase tracking-[0.14em] text-white/70 sm:gap-2 sm:px-3 sm:py-1.5 sm:text-[0.62rem]">
                    <Calculator className="size-3.5 text-white sm:size-4" />
                    {tr({ sr: 'Kalkulator dometa', en: 'Range calculator', ru: 'Калькулятор запаса хода' })}
                  </div>
                  <h2 id="range-calculator-title" className="mt-1.5 pr-9 text-base font-black leading-tight tracking-tight sm:mt-3 sm:text-3xl lg:mt-5 lg:pr-0 lg:text-[clamp(2rem,2.9vw,3.6rem)]">
                    {tr({ sr: 'Kako se računa Wh i realan domet?', en: 'How Wh and real range are calculated', ru: 'Как рассчитываются Wh и реальный запас хода?' })}
                  </h2>
                  <p className="mt-2 hidden text-xs leading-relaxed text-white/60 sm:mt-3 sm:text-sm lg:mt-5 lg:block lg:text-base">
                    {tr({
                      sr: 'Kapacitet baterije je V x Ah = Wh.',
                      en: 'Battery capacity is V x Ah = Wh.',
                      ru: 'Ёмкость батареи считается так: V x Ah = Wh.',
                    })}
                  </p>

                  <div className="mt-2 grid grid-cols-2 gap-1.5 sm:mt-4 sm:gap-3 lg:mt-8 lg:gap-4">
                    <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2 sm:rounded-2xl sm:p-3 lg:p-5">
                      <div className="text-[0.56rem] font-bold uppercase tracking-[0.18em] text-white/40 sm:text-[0.62rem]">Wh</div>
                      <div className="mt-1 text-xl font-black sm:text-4xl lg:text-[clamp(2.5rem,4vw,4.5rem)]">{batteryWh}</div>
                      <div className="mt-0.5 text-[0.68rem] text-white/45 sm:text-xs">{usableBatteryWh} {tr({ sr: 'upotrebljivo', en: 'usable', ru: 'доступно' })} Wh</div>
                    </div>
                    <div className="rounded-xl border border-white/20 bg-white/[0.09] p-2 sm:rounded-2xl sm:p-3 lg:p-5">
                      <div className="text-[0.56rem] font-bold uppercase tracking-[0.18em] text-white/55 sm:text-[0.62rem]">{tr({ sr: 'Procena', en: 'Estimate', ru: 'Оценка' })}</div>
                      <div className="mt-1 text-xl font-black text-white sm:text-4xl lg:text-[clamp(2.5rem,4vw,4.5rem)]">{estimatedRangeKm}</div>
                      <div className="mt-0.5 text-[0.68rem] text-white/50 sm:text-xs">{rangeLowKm}-{rangeHighKm} km</div>
                    </div>
                  </div>

                  <div className="hidden">
                    <div className="flex items-center justify-start gap-2 lg:justify-between lg:gap-3">
                      <span>{copy.motor}</span>
                      <span className="font-black text-white">{legalMotorWatts}W</span>
                    </div>
                    <div className="mt-2 hidden h-1.5 overflow-hidden rounded-full bg-white/10 lg:block">
                      <div className="h-full w-full rounded-full bg-white" />
                    </div>
                    <p className="mt-1 hidden text-[0.65rem] leading-relaxed text-white/42 lg:block">
                      {tr({
                        sr: 'Snaga motora ostaje zaključana na 250W jer je to standardni legalni limit za e-bike.',
                        en: 'Motor power stays locked at 250W because that is the standard legal e-bike limit.',
                        ru: 'Мощность мотора остаётся на уровне 250W. Это стандартный легальный лимит для электровелосипедов.',
                      })}
                    </p>
                  </div>
                </div>

                <div className="p-2 sm:p-5 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:p-[clamp(1.5rem,2vw,2.5rem)]">
                  <div className="grid grid-cols-1 items-start gap-1.5 sm:gap-2 lg:grid-cols-2 lg:gap-4">
                    <div className="grid grid-cols-2 items-start gap-1.5 self-start rounded-xl border border-white/10 bg-white/[0.045] p-1 sm:gap-2 sm:rounded-2xl sm:p-2 lg:col-span-2 lg:p-3">
                      {[
                        { key: 'lithium' as const, label: 'Lithium-ion' },
                        { key: 'lead' as const, label: 'Lead-acid' },
                      ].map((option) => {
                        const isSelected = rangeCalculator.chemistry === option.key;
                        return (
                          <button
                            key={option.key}
                            type="button"
                            onClick={() => setRangeCalculator((current) => ({ ...current, chemistry: option.key }))}
                            className={`h-8 rounded-lg px-2 py-1 text-center transition-all sm:h-9 sm:rounded-xl sm:px-2.5 sm:py-2 lg:h-10 lg:text-left ${
                              isSelected ? 'bg-white text-black' : 'bg-white/[0.06] text-white/60 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <div className="text-[0.68rem] font-black leading-none sm:text-xs lg:text-sm">{option.label}</div>
                          </button>
                        );
                      })}
                    </div>
                    {[
                      {
                        key: 'riderKg' as const,
                        label: tr({ sr: 'Težina vozača', en: 'Rider weight', ru: 'Вес райдера' }),
                        suffix: 'kg',
                        min: 45,
                        max: 130,
                        step: 1,
                      },
                      {
                        key: 'averageSpeed' as const,
                        label: tr({ sr: 'Prosečna brzina', en: 'Average speed', ru: 'Средняя скорость' }),
                        suffix: 'km/h',
                        min: 12,
                        max: 40,
                        step: 1,
                      },
                      {
                        key: 'voltage' as const,
                        label: tr({ sr: 'Napon baterije', en: 'Battery voltage', ru: 'Напряжение батареи' }),
                        suffix: 'V',
                        min: 36,
                        max: 60,
                        step: 1,
                      },
                      {
                        key: 'ampHours' as const,
                        label: tr({ sr: 'Kapacitet baterije', en: 'Battery amp-hours', ru: 'Ёмкость батареи' }),
                        suffix: 'Ah',
                        min: 8,
                        max: 35,
                        step: 1,
                      },
                    ].map((field) => (
                      <label key={field.key} className="rounded-xl border border-white/10 bg-white/[0.045] p-1.5 sm:rounded-2xl sm:p-2 lg:p-5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[0.66rem] font-bold leading-tight text-white/78 sm:text-xs lg:text-base">{field.label}</span>
                          <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[0.62rem] font-black text-white sm:px-2 sm:py-1 sm:text-xs lg:text-sm">
                            {rangeCalculator[field.key]} {field.suffix}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={rangeCalculator[field.key]}
                          onChange={(event) => updateRangeCalculator(field.key, Number(event.target.value))}
                          className="mt-1.5 h-1.5 w-full accent-white sm:mt-2 lg:mt-5"
                        />
                        <div className="mt-2 hidden items-center gap-2 lg:flex lg:mt-4">
                          <input
                            type="number"
                            min={field.min}
                            max={field.max}
                            step={field.step}
                            value={rangeCalculator[field.key]}
                            onChange={(event) => updateRangeCalculator(field.key, Number(event.target.value))}
                            className="h-8 w-16 rounded-xl border border-white/10 bg-black/25 px-2 text-sm font-bold text-white outline-none transition-colors focus:border-white/60 sm:w-24 sm:px-3 md:h-11 md:w-28"
                          />
                          <span className="hidden text-[0.68rem] font-medium text-white/38 sm:inline">
                            {field.min} - {field.max} {field.suffix}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:mt-2 sm:gap-2 lg:mt-auto lg:gap-4">
                    <div className="rounded-xl border border-white/10 bg-black/20 p-1.5 sm:rounded-2xl sm:p-2 lg:p-4">
                      <div className="text-[0.55rem] font-bold uppercase tracking-[0.16em] text-white/35">{tr({ sr: 'Potrošnja', en: 'Use', ru: 'Расход' })}</div>
                      <div className="mt-0.5 text-base font-black sm:mt-1 sm:text-xl lg:text-2xl">{whPerKm.toFixed(1)}</div>
                      <div className="text-[0.6rem] text-white/40 sm:text-xs">Wh/km</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/20 p-1.5 sm:rounded-2xl sm:p-2 lg:p-4">
                      <div className="text-[0.55rem] font-bold uppercase tracking-[0.16em] text-white/35">{copy.motor}</div>
                      <div className="mt-0.5 text-base font-black sm:mt-1 sm:text-xl lg:text-2xl">{legalMotorWatts}W</div>
                      <div className="text-[0.6rem] text-white/40 sm:text-xs">{tr({ sr: 'limit', en: 'limit', ru: 'лимит' })}</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-black/20 p-1.5 sm:rounded-2xl sm:p-2 lg:p-4">
                      <div className="text-[0.55rem] font-bold uppercase tracking-[0.16em] text-white/35">{tr({ sr: 'Formula', en: 'Formula', ru: 'Формула' })}</div>
                      <div className="mt-0.5 text-xs font-black sm:mt-1 sm:text-base lg:text-lg">V x Ah</div>
                      <div className="text-[0.6rem] text-white/40 sm:text-xs">= Wh</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsRangeCalculatorOpen(false);
                      openLeadModal('range-calculator-test-ride');
                    }}
                    className="mt-1.5 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2 text-[0.7rem] font-black uppercase tracking-wider text-black transition-transform hover:scale-[1.015] active:scale-[0.98] hover:bg-white/90 sm:mt-3 sm:min-h-12 sm:text-sm"
                  >
                    <CalendarCheck className="size-4 sm:size-5" />
                    {copy.heroPrimary}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <LeadContactModal
        isOpen={leadModalSource !== null}
        lang={lang}
        source={leadModalSource ?? 'unknown'}
        intent={preorderModel ? 'preorder' : leadModalSource?.startsWith('purchase-') ? 'purchase' : leadModalSource === 'specialist-contact' ? 'consultation' : 'test-ride'}
        preorderModel={preorderModel}
        whatsappHref={buildWhatsappLink(
          preorderModel
            ? tr({
                sr: `Zdravo, želim da rezervišem ${preorderModel} uz avans.`,
                en: `Hi, I would like to pre-order the ${preorderModel} with an advance payment.`,
                ru: `Привет! Хочу уточнить условия предзаказа ${preorderModel} с авансом.`,
              })
            : leadModalSource === 'specialist-contact'
            ? tr({
                sr: 'Zdravo, želeo/la bih da razgovaram sa Pogon stručnjakom.',
                en: 'Hi, I would like to speak with a Pogon specialist.',
                ru: 'Привет! Хочу поговорить со специалистом Pogon.',
              })
            : leadModalSource?.startsWith('purchase-')
            ? tr({
                sr: `Zdravo, zanima me kupovina ${leadModalSource.replace('purchase-', '')} modela.`,
                en: `Hi, I am interested in buying the ${leadModalSource.replace('purchase-', '')} model.`,
                ru: `Привет! Интересует покупка модели ${leadModalSource.replace('purchase-', '')}.`,
              })
            : tr({
                sr: 'Zdravo, želim da zakažem test vožnju.',
                en: 'Hi, I want to book a test ride.',
                ru: 'Привет! Хочу записаться на тест-драйв.',
              })
        )}
        market={market}
        onClose={closeLeadModal}
      />
    </div>
  );
}
