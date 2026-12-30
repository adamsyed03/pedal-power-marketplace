# DRAFT FOR LAWYER REVIEW — customer-facing UI text

## Visible preorder quote while checkout is blocked

During the published campaign, the homepage, product purchase panel, comparison, final price summary and sticky purchase bar show the current preorder price and 10% advance breakdown even when payment eligibility is blocked. Eligibility still controls every payment link/button. After the campaign ends, current-price presentation returns to regular catalogue prices. Verified previous-price evidence controls crossed-out prices and percentage reductions independently of payment eligibility.

Owner-confirmed comparison prices: Core+ 145,000 RSD before a 10% reduction, current preorder price 130,500 RSD, 10% advance 13,050 RSD and 90% balance 117,450 RSD; Cargo+ 134,000 RSD before a 7% reduction, current preorder price 124,620 RSD, 10% advance 12,462 RSD and 90% balance 112,158 RSD. Glide retains 165,000 RSD, advance 16,500 RSD and balance 148,500 RSD, with no invented comparison price or reduction.

| New price-panel label | sr | en | ru |
| --- | --- | --- | --- |
| Full price | Cena za prednarudžbinu | Preorder bike price | Цена по предзаказу |
| Advance while blocked | Avans 10% | 10% advance | Аванс 10% |
| Blocked-price explanation | Cena i obračun avansa su prikazani informativno. Plaćanje još nije dostupno. | The price and advance are shown for information. Payment is not yet available. | Цена и расчёт аванса указаны для информации. Оплата пока недоступна. |

This file supplements the canonical Serbian, English and Russian terms and withdrawal notice exported from `src/lib/preorder-legal.mjs`. Braced values below come from the server-owned policy or the immutable accepted order; they are not promised dates or invented company facts. The shared legal text appears on terms, returns, complaints, delivery and privacy pages and in the expandable checkout withdrawal notice.

## Checkout — Serbian flow, all language selections

Committing button, with no amount or alternate wording appended:

> Poruči uz obavezu plaćanja

The button remains disabled while required acceptance, CAPTCHA or any launch condition is missing. Its wording remains unchanged while preparing payment.

Immediately before the button:

- DRAFT FOR LAWYER REVIEW — NACRT ZA PREGLED ADVOKATA
- {product name} · {main features from the shared model policy}
- Puna cena sa PDV-om: {full price}. Avans sada ({saved deposit percent}%): {advance}. Preostalo ({remaining percent}%): {balance}.
- {confirmed balance-payment timing and method text}
- Dostava: {confirmed charge}; {confirmed charge timing and delivery terms}.
- Ukupno za plaćanje sada, sa PDV-om: {advance plus any shipping due now}. Uključuje dostavu uz avans. / Dostava se plaća uz ostatak cene.
- Isporuka najkasnije do {confirmed calendar date in Europe/Belgrade}.
- If unconfirmed instead: Najkasniji rok isporuke nije potvrđen. Nova prednarudžbina i plaćanje su blokirani.
- Prodavac: {legal name}, {address}. {email} · {phone}.
- {confirmed return-cost rule}. Until confirmed, the canonical legal TODO is shown and ordering remains blocked.
- Links: Uslovi kupovine; Odustanak i povraćaj; Reklamacije; Zakonska prava zbog nesaobraznosti.

Required terms acceptance, initially unticked:

> Pročitao/la sam i prihvatam Opšte uslove kupovine, uključujući dostavu, reklamacije, odustanak i povraćaj sredstava.

Additional surrounding Serbian notices:

> Prednarudžbina uz {deposit percent}% avansa online i preostalih {remaining percent}% prema uslovima prikazanim pre potvrde porudžbine.

> Cena bicikla uključuje PDV. Avans je deo pune cene. Trošak i trenutak plaćanja dostave prikazani su odvojeno.

> Avans iznosi {advance}. Ukupno za ovu kartičnu transakciju: {total due now}. Podatke kartice unosiš isključivo na zaštićenoj Banca Intesa / NestPay stranici. {confirmed balance-payment text}

> Prodavnica naplaćuje isključivo u RSD.

> Pogon ne čuva broj kartice ni sigurnosni kod.

> Prednarudžbine i uplata avansa do 20. januara 2027. uključujući taj dan (vreme u Beogradu).

> Prednarudžbine su završene. Rok je bio 20. januar 2027.

## Compact withdrawal summary and required acknowledgement

The full canonical notice is available in an expandable details section immediately beside this summary. Full terms/notice texts and their versions are sent and saved separately by the server.

### Serbian

> Možete odustati bez navođenja razloga od poručivanja do isteka 14 dana od prijema bicikla, uključujući pre isporuke.

> Pročitaj celo obaveštenje o odustanku

Required, unticked:

> Pročitao/la sam obaveštenje o pravu na odustanak, uključujući odustanak pre isporuke i do 14 dana od prijema bicikla.

### English

> You may withdraw without giving a reason from ordering until 14 days after receiving the bike, including before delivery.

> Read the full withdrawal notice

Required, unticked:

> I have read the withdrawal notice, including my right to withdraw before delivery and until 14 days after receiving the bike.

### Russian

> Вы можете отказаться без объяснения причин с момента заказа до истечения 14 дней после получения велосипеда, в том числе до доставки.

> Полное уведомление о праве на отказ

Required, unticked:

> Я прочитал(а) уведомление о праве на отказ, включая отказ до доставки и в течение 14 дней после получения велосипеда.

## Fiscal receipt email consent — separate, optional and initially unticked

Serbian:

> Opciono: saglasan/na sam da fiskalne račune primam emailom. Bez saglasnosti predviđen je štampani fiskalni račun.

English:

> Optional: I agree to receive fiscal receipts by email. Without consent, a printed receipt will be provided.

Russian:

> Необязательно: я согласен(на) получать фискальные чеки по email. Без согласия предоставляется печатный чек.

No marketing permission is bundled into either required acceptance or fiscal receipt consent.

## Online withdrawal form — an additional option

### Serbian

Title: Online izjava o odustanku

> Ovaj obrazac je dodatna mogućnost. Odustanak možete poslati i emailom, poštom ili bilo kojom jasnom izjavom; obrazac nije obavezan.

Fields: Broj porudžbine; Email korišćen pri poručivanju; Izjava.

Prefilled editable statement:

> Ovim odustajem od ugovora za navedenu porudžbinu.

Button: Pošalji izjavu o odustanku

Generic response, which does not reveal whether an order matches:

> Zahtev je primljen. Potvrdu prijema šaljemo na navedeni email; tim proverava dostavljene podatke.

Failure:

> Zahtev nije poslat. Proverite podatke i pokušajte ponovo ili pošaljite jasnu izjavu emailom ili poštom.

### English

Title: Online withdrawal statement

> This form is an additional option. You may also withdraw by email, post or any clear statement; this form is not mandatory.

Fields: Order number; Email used for the order; Statement.

> I withdraw from the contract for the order specified above.

Button: Send withdrawal statement

> The request has been received. An acknowledgment will be sent to the email provided; our team will review the details.

> The request was not sent. Check the details and retry, or send a clear statement by email or post.

### Russian

Title: Онлайн-заявление об отказе

> Это дополнительный способ. Вы также можете направить отказ по электронной или обычной почте либо любым ясным заявлением; форма не обязательна.

Fields: Номер заказа; Email, указанный при заказе; Заявление.

> Настоящим я отказываюсь от договора по указанному заказу.

Button: Отправить заявление об отказе

> Заявление получено. Подтверждение получения будет направлено на указанный email; команда проверит предоставленные данные.

> Заявление не отправлено. Проверьте данные и повторите попытку либо отправьте ясное заявление по электронной или обычной почте.

## Nonbinding inquiry modal

### Serbian

Title: Upit za {model}

> Ostavite podatke za upit o dostupnosti. Ovaj upit, telefonski razgovor ili WhatsApp poruka ne stvaraju porudžbinu niti obavezu plaćanja. Poručivanje je moguće samo kroz postupak sa potvrđenim uslovima, obaveštenjima i saglasnostima.

Button: Pošalji neobavezujući upit

> Primili smo vaš upit. Ovo nije porudžbina i ne stvara obavezu plaćanja. Ako poručivanje bude dostupno, poslaćemo vam link ka istom postupku sa cenom, rokom, obaveštenjima i saglasnostima pre potvrde.

### English

Title: Inquiry about {model}

> Leave your details to ask about availability. This inquiry, a phone call or a WhatsApp message creates neither an order nor an obligation to pay. Orders can only be placed through the checkout with confirmed terms, notices and consents.

Button: Send a nonbinding inquiry

> We received your inquiry. This is not an order and creates no obligation to pay. If ordering becomes available, we will send you a link to the same checkout with prices, delivery terms, notices and consents before confirmation.

### Russian

Title: Запрос о {model}

> Оставьте контакты для запроса о наличии. Запрос, звонок или сообщение WhatsApp не создают заказа и обязанности платить. Заказ оформляется только через процедуру с подтверждёнными условиями, уведомлениями и согласиями.

Button: Отправить необязывающий запрос

> Мы получили ваш запрос. Это не заказ и он не создаёт обязанности платить. Если заказ станет доступен, мы направим ссылку на ту же процедуру с ценой, сроком, уведомлениями и согласиями до подтверждения.

## Product page notices — Serbian / English / Russian

SR:

> Pre poručivanja vidiš punu cenu sa PDV-om, avans 10%, preostalih 90%, način i rok plaćanja, dostavu i potvrđeni najkasniji datum isporuke.

> Prednarudžbina je dostupna tek kada su potvrđeni najkasniji datum isporuke i uslovi. Cena i trenutak plaćanja dostave prikazuju se posebno pre poručivanja.

> Prednarudžbine trenutno nisu dostupne. Proveri potvrđene uslove i dostupnost sa Pogon timom; upit ne stvara obavezu plaćanja.

EN:

> Before ordering, you see the full VAT-inclusive price, 10% advance, remaining 90%, payment timing and method, shipping and confirmed latest delivery date.

> Preorders are available only after the latest delivery date and terms are confirmed. The shipping charge and its payment timing are shown separately before ordering.

> Preorders are currently unavailable. Ask the Pogon team about confirmed terms and availability; an inquiry creates no obligation to pay.

RU:

> До заказа указаны полная цена с НДС, аванс 10%, остаток 90%, срок и способ оплаты, доставка и подтверждённая крайняя дата доставки.

> Предзаказ доступен только после подтверждения крайней даты и условий доставки. Стоимость доставки и срок её оплаты указаны отдельно до заказа.

> Предзаказ сейчас недоступен. Уточните подтверждённые условия и наличие у команды Pogon; запрос не создаёт обязанности платить.

No struck previous price, percentage reduction or savings claim is displayed without the configured verified previous-price evidence. The 10% advance is a payment split, not a price-reduction claim.

## Result page and fiscal receipt distinction

> Vaša prednarudžbina je potvrđena. Avans iznosi {saved advance}. Kartica je zadužena za ukupno {saved transaction total}. {saved balance-payment terms}

> Isporuka najkasnije do {saved promised date}. Potvrda porudžbine nije fiskalni račun. Pravo na odustanak i povraćaj važi i pre isporuke.

For older orders without a saved promised date:

> Za ovu raniju porudžbinu proverite sačuvanu potvrdu i ugovoreni rok isporuke.

Fiscal receipt labels: Dostavljanje fiskalnog računa; Emailom, prema datoj saglasnosti; Štampani račun.

## Legacy /pretplata page

> Ova stranica služi za informacije i upite. Upit telefonom, WhatsApp-om ili obrascem ne predstavlja porudžbinu i ne stvara obavezu plaćanja.

> Prednarudžbine trenutno nisu dostupne dok ne budu potvrđeni rok isporuke, uslovi i dokumentacija.

> Aktuelnu dostupnost proveri na stranici modela. Kada je poručivanje omogućeno, punu cenu sa PDV-om, avans, ostatak cene, dostavu, najkasniji rok isporuke i prava kupca vidiš pre potvrde u istom postupku poručivanja.

> Za ranije potvrđene porudžbine važe iznosi i uslovi iz njihove potvrde. Prava na odustanak, povraćaj i saobraznost nisu ograničena.

## Retained merchant and ordinary in-stock purchase disclosures

> Registrovano sedište nije prodajni salon, test centar, servis niti mesto za lično preuzimanje. Posete kupaca na toj adresi nisu moguće.

> Sve cene su sa uračunatim PDV-om. Prodavnica naplaćuje isključivo u RSD. Za robu na stanju kurirska dostava iznosi 3.900,00 RSD po porudžbini i prikazuje se pre plaćanja; očekivani rok je 1–3 radna dana kada je izabrani proizvod na stanju. Za prednarudžbine važe zasebni potvrđeni uslovi sačuvani u njihovoj porudžbini.

> Lično preuzimanje iz skladišta na adresi Save Maskovica 3, Beograd dostupno je bez naknade, isključivo nakon unapred dogovorenog i potvrđenog termina. Lokacija nije prodajni salon i nenajavljene posete nisu moguće.

The pre-existing RSD conversion, instalment and bank data-protection paragraphs are retained in the canonical legal module and included by the parent legal-review document.
## Shared launch-blocker messages (exact configured text)

### DELIVERY_DATE_MISSING

sr: Datum isporuke još nije utvrđen.

en: The delivery date has not been set.

ru: Дата доставки ещё не определена.

### DELIVERY_DATE_UNCONFIRMED

sr: Planirani datum isporuke još nije potvrđen.

en: The planned delivery date is not confirmed.

ru: Плановая дата доставки ещё не подтверждена.

### DELIVERY_DATE_PAST

sr: Potvrđeni rok isporuke je prošao.

en: The confirmed delivery deadline has passed.

ru: Подтверждённый срок доставки прошёл.

### SELLER_UNCONFIRMED

sr: Podaci o prodavcu čekaju potvrdu.

en: Seller details await confirmation.

ru: Данные продавца ожидают подтверждения.

### LEGAL_REVIEW_REQUIRED

sr: Uslovi i obaveštenje o odustanku čekaju pravnu proveru.

en: The terms and withdrawal notice await legal review.

ru: Условия и уведомление об отказе ожидают проверки юристом.

### WITHDRAWAL_FORM_UNVERIFIED

sr: Zvanični obrazac za odustanak još nije potvrđen.

en: The official withdrawal form is not yet verified.

ru: Официальный бланк отказа ещё не подтверждён.

### SHIPPING_UNCONFIRMED

sr: Cena i uslovi dostave čekaju potvrdu.

en: Delivery charges and terms await confirmation.

ru: Стоимость и условия доставки ожидают подтверждения.

### BALANCE_PAYMENT_UNCONFIRMED

sr: Rok i način plaćanja ostatka cene čekaju potvrdu.

en: The timing and method of the balance payment await confirmation.

ru: Срок и способ оплаты остатка ожидают подтверждения.

### RETURN_COST_UNCONFIRMED

sr: Pravila troškova vraćanja čekaju pravnu potvrdu.

en: Return-cost rules await legal confirmation.

ru: Правила оплаты возврата ожидают подтверждения юристом.

### INVALID_POLICY

sr: Prednarudžbine trenutno nisu dostupne.

en: Preorders are currently unavailable.

ru: Предзаказ сейчас недоступен.

## Official withdrawal form placeholder (before current validity is confirmed)

SR: Zvanični obrazac nije potvrđen. Nova plaćanja prednarudžbina nisu dostupna dok dokumentacija ne bude potvrđena.

EN: The official form has not been verified. New preorder payments remain unavailable until the documentation is confirmed.

RU: Официальная форма не подтверждена. Новые платежи по предзаказам недоступны до подтверждения документации.

The compact checkout uses the corresponding shared launch-blocker sentence for missing shipping, balance-payment or return-cost rules; full draft pages retain the explicit TODO for lawyer review.
# Confirmed collection, dispatch, delivery fee and balance payment facts

These sentences are shared by product pages, checkout and saved-order results through `preorderKnownFacts`. Dynamic placeholders use the selected policy or the saved contract. Dispatch is never substituted for the latest receipt deadline. A pickup-only approved offer opens checkout with `delivery=pickup`; unresolved legal, balance-payment timing and shipping-payment timing gates stay active.

| Meaning | sr | en | ru |
| --- | --- | --- | --- |
| Collection milestone | Spremno za lično preuzimanje od {pickupReadyDate}, uz unapred potvrđen termin. | Ready for collection from {pickupReadyDate}, by confirmed appointment. | Готов к самовывозу с {pickupReadyDate}, по предварительно согласованному времени. |
| Dispatch milestone | Slanje kurirskom službom: {dispatchDate}. Datum slanja nije datum prijema pošiljke. | Courier dispatch: {dispatchDate}. Dispatch is separate from receipt of the parcel. | Отправка курьером: {dispatchDate}. Дата отправки отличается от даты получения посылки. |
| Confirmed receipt deadline | Isporuka najkasnije do {latestDeliveryDate}. | Delivery no later than {latestDeliveryDate}. | Доставка не позднее {latestDeliveryDate}. |
| Unconfirmed receipt deadline | Najkasniji datum prijema pošiljke još nije potvrđen. | The latest date of receipt has not yet been confirmed. | Крайняя дата получения посылки ещё не подтверждена. |
| Known shipping price | Kurirska dostava na teritoriji Srbije: {shippingFeeRsd} RSD. | Courier delivery throughout Serbia: {shippingFeeRsd} RSD. | Курьерская доставка по Сербии: {shippingFeeRsd} RSD. |
| Shipping paid now | Dostava se plaća uz avans. | Shipping is paid with the advance. | Доставка оплачивается вместе с авансом. |
| Shipping paid later | Dostava se plaća uz ostatak cene. | Shipping is paid with the balance. | Доставка оплачивается вместе с остатком цены. |
| Unconfirmed shipping timing | Trenutak plaćanja dostave još nije potvrđen. | The timing of the shipping payment has not yet been confirmed. | Момент оплаты доставки ещё не подтверждён. |
| Balance bank details | Preostalih {balancePercent}% plaća se bankarskim prenosom u {currency}: {beneficiary}, {bankName}, račun {accountNumber}. | Pay the remaining {balancePercent}% by {currency} bank transfer to {beneficiary}, {bankName}, account {accountNumber}. | Оставшиеся {balancePercent}% оплачиваются банковским переводом в {currency}: {beneficiary}, {bankName}, счёт {accountNumber}. |
| Unconfirmed balance instructions | Rok dospeća i instrukcije za povezivanje uplate sa porudžbinom još nisu potvrđeni. | The due date and instructions for matching the transfer to the order have not yet been confirmed. | Срок оплаты и инструкции для сопоставления перевода с заказом ещё не подтверждены. |
| Form awaiting review | Obrazac — verzija čeka proveru | Withdrawal form — version awaiting verification | Форма отказа — версия ожидает проверки |

Current confirmed values: collection ready from 1 February 2027 by appointment; courier dispatch 1 February 2027; courier shipping throughout Serbia 3,900 RSD; balance by RSD bank transfer to POGON MOBILITY DOO BEOGRAD, Banca Intesa, account 160-6000002510266-40. Seller: Temišvarska 25B, 11102 Beograd, Srbija; PIB 115472260; MB 22162721. The latest courier receipt date, balance due date/order-matching instructions and shipping-payment timing remain unconfirmed. The checkout does not take payment while required gates are unresolved.

Additional Serbian checkout labels: “Cela Srbija · datum slanja i prijema prikazani su odvojeno”; “trenutak plaćanja čeka potvrdu”; “Trenutak plaćanja dostave još nije potvrđen; plaćanje je blokirano.” The final seller notice includes PIB and MB. Generated SEO delivery estimates of 1–3 working days apply only to goods in stock. Preorder structured data omits a transit-time estimate until an actual receipt deadline is confirmed.
