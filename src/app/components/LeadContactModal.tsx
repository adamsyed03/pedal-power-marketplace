import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { CheckCircle2, MessageCircle, Phone, X } from 'lucide-react';
import { submitLead } from '../../lib/supabase';
import { trackEvent } from '../../lib/analytics';
import { submitUkLead } from '../../uk/ukLeads';

type LeadContactModalProps = {
  isOpen: boolean;
  lang: 'en' | 'sr' | 'ru';
  source: string;
  intent?: 'test-ride' | 'purchase' | 'consultation' | 'preorder';
  /** Bike name shown in the pre-order copy and saved with the CRM lead. */
  preorderModel?: string;
  /** Extra details appended to the CRM comment of a pre-order. */
  preorderDetails?: string;
  whatsappHref: string;
  market?: 'serbia' | 'uk';
  onClose: () => void;
};

const getLocalPhoneDigits = (value: string) => {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('381')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 9);
};

const formatLocalPhone = (value: string) => {
  const digits = getLocalPhoneDigits(value);
  return [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 9)].filter(Boolean).join(' ');
};

export function LeadContactModal({ isOpen, lang, source, intent = 'test-ride', preorderModel = 'Pogon', preorderDetails, whatsappHref, market = 'serbia', onClose }: LeadContactModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const tr = (translations: Record<typeof lang, string>) => translations[lang];
  const isPurchase = intent === 'purchase';
  const isConsultation = intent === 'consultation';
  const isPreorder = intent === 'preorder';
  const isNameValid = name.trim().length >= 2;
  const isUk = market === 'uk';
  const localPhoneDigits = isUk ? phone.replace(/\D/g, '') : getLocalPhoneDigits(phone);
  const isPhoneValid = isUk ? localPhoneDigits.length >= 7 : localPhoneDigits.length >= 8;
  const isFormValid = isNameValid && isPhoneValid;

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setPhone('');
    setError('');
    setSubmitted(false);
    setIsSubmitting(false);
    const handleEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = isUk ? phone.trim() : `+381 ${formatLocalPhone(phone)}`;

    if (!isFormValid) {
      setError(isUk ? 'Enter your name and a valid WhatsApp number.' : tr({
        sr: 'Unesite ime i ispravan broj telefona.',
        en: 'Enter your name and a valid phone number.',
        ru: 'Введи имя и корректный номер телефона.',
      }));
      return;
    }

    try {
      setIsSubmitting(true);
      if (isUk) {
        await submitUkLead({ name: cleanName, phone: cleanPhone, source, message: `UK ${intent} enquiry` });
        trackEvent('uk_lead_submit', { source, intent, market: 'uk' });
      } else {
        await submitLead({ name: cleanName, phone: cleanPhone, source, language: lang, city: null, country: null, date_contacted: null, comment: isPreorder ? [`PRE-ORDER INQUIRY: ${preorderModel}`, 'Nonbinding inquiry; no order or obligation to pay; direct buyer to the shared checkout.', preorderDetails].filter(Boolean).join(' · ') : null });
        if (isPreorder) trackEvent('preorder_submitted', { source, model: preorderModel });
      }
      setSubmitted(true);
      setError('');
    } catch {
      setError(tr({
        sr: 'Čuvanje trenutno nije uspelo. Pokušajte putem WhatsApp-a.',
        en: 'We could not save your details. Please try WhatsApp.',
        ru: 'Не удалось сохранить данные. Попробуй через WhatsApp.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="lead-modal-title" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-white/10 bg-[#111] p-6 text-white shadow-2xl sm:p-8">
        <button type="button" onClick={onClose} aria-label={tr({ sr: 'Zatvori', en: 'Close', ru: 'Закрыть' })} className="absolute right-4 top-4 rounded-full p-2 text-white/55 transition-colors hover:bg-white/10 hover:text-white">
          <X className="size-5" />
        </button>

        {submitted ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto mb-5 size-12 text-[#7fff00]" />
            <h2 id="lead-modal-title" className="text-2xl font-black">{tr({ sr: 'Hvala!', en: 'Thank you!', ru: 'Спасибо!' })}</h2>
            <p className="mt-3 text-white/65">{isUk
              ? 'The UK team will message you on WhatsApp soon.'
              : isConsultation
              ? tr({ sr: 'Naš stručnjak će vas uskoro kontaktirati.', en: 'One of our specialists will contact you soon.', ru: 'Наш специалист скоро с тобой свяжется.' })
              : isPreorder
              ? tr({ sr: 'Primili smo vaš upit. Ovo nije porudžbina i ne stvara obavezu plaćanja. Ako poručivanje bude dostupno, poslaćemo vam link ka istom postupku sa cenom, rokom, obaveštenjima i saglasnostima pre potvrde.', en: 'We received your inquiry. This is not an order and creates no obligation to pay. If ordering becomes available, we will send you a link to the same checkout with prices, delivery terms, notices and consents before confirmation.', ru: 'Мы получили ваш запрос. Это не заказ и он не создаёт обязанности платить. Если заказ станет доступен, мы направим ссылку на ту же процедуру с ценой, сроком, уведомлениями и согласиями до подтверждения.' })
              : isPurchase
              ? tr({ sr: 'Javićemo vam se uskoro sa svim informacijama o kupovini.', en: 'We will call you soon with the purchase details.', ru: 'Скоро свяжемся с тобой и расскажем все детали покупки.' })
              : tr({ sr: 'Javićemo vam se uskoro da dogovorimo test vožnju.', en: 'We will call you soon to arrange your test ride.', ru: 'Скоро позвоним и договоримся о тест-драйве.' })}</p>
            <button type="button" onClick={onClose} className="mt-7 rounded-full bg-white px-7 py-3 text-sm font-bold uppercase tracking-wider text-black">
              {tr({ sr: 'Završi', en: 'Done', ru: 'Готово' })}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#7fff00]">POGON</p>
            <h2 id="lead-modal-title" className="mt-2 pr-10 text-2xl font-black">{isUk && isConsultation
              ? 'Message a Pogon specialist'
              : isConsultation
              ? tr({ sr: 'Zakažite razgovor sa stručnjakom', en: 'Book a call with a specialist', ru: 'Запишись на разговор со специалистом' })
              : isPreorder
              ? tr({ sr: `Upit za ${preorderModel}`, en: `Inquiry about ${preorderModel}`, ru: `Запрос о ${preorderModel}` })
              : isPurchase
              ? tr({ sr: 'Zainteresovani ste za kupovinu?', en: 'Interested in buying?', ru: 'Интересует покупка?' })
              : tr({ sr: 'Zakaži test vožnju', en: 'Book a test ride', ru: 'Запишись на тест-драйв' })}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/60">{isUk ? 'Continue in WhatsApp now, or leave your WhatsApp number for the UK team.' : isPreorder ? tr({
              sr: 'Ostavite podatke za upit o dostupnosti. Ovaj upit, telefonski razgovor ili WhatsApp poruka ne stvaraju porudžbinu niti obavezu plaćanja. Poručivanje je moguće samo kroz postupak sa potvrđenim uslovima, obaveštenjima i saglasnostima.',
              en: 'Leave your details to ask about availability. This inquiry, a phone call or a WhatsApp message creates neither an order nor an obligation to pay. Orders can only be placed through the checkout with confirmed terms, notices and consents.',
              ru: 'Оставьте контакты для запроса о наличии. Запрос, звонок или сообщение WhatsApp не создают заказа и обязанности платить. Заказ оформляется только через процедуру с подтверждёнными условиями, уведомлениями и согласиями.',
            }) : tr({ sr: 'Izaberite kako želite da vas kontaktiramo.', en: 'Choose how you would like to get in touch.', ru: 'Выбери, как тебе удобнее связаться.' })}</p>

            <a href={whatsappHref} target="_blank" rel="noreferrer" className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3.5 text-sm font-bold text-black transition-transform hover:scale-[1.02]">
              <MessageCircle className="size-5" />
              {tr({ sr: 'Nastavi putem WhatsApp-a', en: 'Continue with WhatsApp', ru: 'Продолжить через WhatsApp' })}
            </a>

            <div className="my-6 flex items-center gap-3 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/35">
              <span className="h-px flex-1 bg-white/10" />
              {isUk ? 'or leave your WhatsApp number' : tr({ sr: 'ili ostavite broj', en: 'or leave your number', ru: 'или оставь номер' })}
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/60">
                {tr({ sr: 'Ime', en: 'Name', ru: 'Имя' })}
                <div className="relative mt-2">
                  <input
                    autoFocus
                    value={name}
                    onChange={(event) => { setName(event.target.value); setError(''); }}
                    onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                      if (event.key === 'Enter' && isNameValid) {
                        event.preventDefault();
                        phoneInputRef.current?.focus();
                      }
                    }}
                    enterKeyHint="next"
                    autoComplete="name"
                    className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-4 pr-11 text-base font-normal normal-case tracking-normal text-white outline-none transition-all placeholder:text-white/25 focus:border-[#7fff00]/60 focus:bg-white/[0.07]"
                    placeholder={tr({ sr: 'Vaše ime', en: 'Your name', ru: 'Твоё имя' })}
                  />
                  {isNameValid && <CheckCircle2 className="absolute right-4 top-1/2 size-5 -translate-y-1/2 text-[#7fff00]" aria-hidden="true" />}
                </div>
              </label>
              <label className="block text-xs font-bold uppercase tracking-wider text-white/60">
                {isUk ? 'WhatsApp number' : tr({ sr: 'Broj telefona', en: 'Phone number', ru: 'Номер телефона' })}
                <div className="mt-2 flex items-center rounded-xl border border-white/10 bg-white/5 transition-all focus-within:border-[#7fff00]/60 focus-within:bg-white/[0.07]">
                  <div className="flex shrink-0 items-center gap-2 border-r border-white/10 px-3.5 py-3 text-base font-semibold text-white">
                    <span aria-hidden="true">{isUk ? '🇬🇧' : '🇷🇸'}</span>
                    <span>{isUk ? '+44' : '+381'}</span>
                  </div>
                  <div className="relative min-w-0 flex-1">
                    {isUk ? <MessageCircle className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/30" aria-hidden="true" /> : <Phone className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/30" aria-hidden="true" />}
                    <input
                      ref={phoneInputRef}
                      value={phone}
                      onChange={(event) => { setPhone(isUk ? event.target.value.slice(0, 24) : formatLocalPhone(event.target.value)); setError(''); }}
                      type="tel"
                      inputMode={isUk ? 'tel' : 'numeric'}
                      enterKeyHint="done"
                      autoComplete="tel-national"
                      aria-describedby="phone-help"
                      className="w-full bg-transparent py-3 pl-10 pr-10 text-base font-normal normal-case tracking-[0.04em] text-white outline-none placeholder:text-white/25"
                      placeholder={isUk ? '07xxx xxxxxx' : '6x xxx xxxx'}
                    />
                    {isPhoneValid && <CheckCircle2 className="absolute right-3 top-1/2 size-5 -translate-y-1/2 text-[#7fff00]" aria-hidden="true" />}
                  </div>
                </div>
                <span id="phone-help" className="mt-2 block text-[0.68rem] font-normal normal-case tracking-normal text-white/35">
                  {isUk ? 'Enter the UK number you use for WhatsApp.' : tr({
                    sr: 'Unesite broj bez početne nule — mi ćemo dodati pozivni broj.',
                    en: 'Enter the number without the leading zero — we add the country code.',
                    ru: 'Введи номер без нуля в начале — код страны добавим сами.',
                  })}
                </span>
              </label>
              {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
              <button type="submit" disabled={!isFormValid || isSubmitting} className="w-full rounded-full bg-white px-5 py-3.5 text-sm font-bold uppercase tracking-wider text-black transition-all hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:scale-100">
                {isSubmitting
                  ? tr({ sr: 'Čuvanje…', en: 'Saving…', ru: 'Сохранение…' })
                  : isPreorder
                  ? tr({ sr: 'Pošalji neobavezujući upit', en: 'Send a nonbinding inquiry', ru: 'Отправить необязывающий запрос' })
                  : tr({ sr: 'Nastavi', en: 'Continue', ru: 'Продолжить' })}
              </button>
              <p className="text-center text-[0.68rem] leading-relaxed text-white/30">
                {isUk ? 'We only use your details to message you on WhatsApp about Pogon bikes.' : tr({
                  sr: 'Vaše podatke koristimo samo da vas kontaktiramo u vezi sa Pogon biciklima.',
                  en: 'We only use your details to contact you about Pogon bikes.',
                  ru: 'Твои данные нужны нам только для связи по поводу велосипедов Pogon.',
                })}
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
