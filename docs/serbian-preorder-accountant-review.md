# Prednarudžbine u Srbiji: nacrt za računovođu

Datum provere izvora: **30. decembar 2026.** Vremenska zona procesa: `Europe/Belgrade`.

**RADNI NACRT — potrebno je pisano odobrenje računovođe, pravnika i banke pre otvaranja naplate.** Ovaj dokument opisuje predloženi ručni postupak i otvorena pitanja. Ne potvrđuje Pogonov status u sistemu PDV, poresku stopu, odobrenje fiskalnog rešenja niti pravnu ispravnost objavljenih uslova.

## Šta aplikacija trenutno radi

Nova prednarudžbina čuva prihvaćenu ponudu i ugovor: model, karakteristike, cenu, avans, ostatak, dostavu, obećani datum isporuke, prodavca, tekstove uslova i obaveštenja o odustanku, verzije, saglasnosti i vreme prihvatanja. Nova naplata je blokirana dok obavezni poslovni i pravni podaci ne budu potvrđeni u centralnoj politici.

Za novu ponudu avans je 10% ugovorene cene bicikla; preostali iznos je razlika posle zaokruživanja avansa na ceo RSD. Sačuvane ranije porudžbine sa 25% ili ranijim uslovima zadržavaju svoje originalne iznose. Za njih se dokumentacija proverava pojedinačno, bez naknadnog izmišljanja prihvaćenih tekstova.

Verifikovana bankarska potvrda plaćenog avansa otvara administrativni zadatak `Avans - Prodaja`. Oznaka porudžbine `PAID` odnosi se na tu početnu naplatu, a ne dokazuje da je plaćena cela cena bicikla. Potvrda porudžbine i PDF ugovora nisu fiskalni račun.

**Nema integracije sa fiskalnim provajderom:** aplikacija ne izdaje niti šalje fiskalne račune Poreskoj upravi i ne vraća novac banci. Operater izdaje račun u odobrenom fiskalnom rešenju, stvarno ga dostavlja kupcu, a zatim u zadatak unosi broj, URL za proveru i potvrdu dostavljanja. Povraćaj sredstava obavlja ovlašćeno lice van aplikacije i upisuje dokaz transakcije.

## Avans: trenutak naplate i rok računa

Poreska uprava opisuje obavezu izdavanja fiskalnog računa u trenutku maloprodaje, uključujući primljeni avans. Posebno objašnjava slučaj virmanske uplate koja tog dana nije evidentirana na izvodu: narednog radnog dana izdaje se avansni račun sa stvarnim datumom uplate. To izuzeće ne treba automatski primeniti na plaćanje karticom. [PURS — odgovori na najčešća pitanja, naročito pitanje 14](https://www.purs.gov.rs/lat/eFiskalizacija/odgovori_najcesca_pitanja.html).

U aplikaciji je rok zadatka prvi sledeći radni dan nakon verifikovane potvrde banke. To je **operativni podsetnik, a ne odobrenje da se kartična fiskalizacija odloži do tada**. PURS vodič koristi i širu formulaciju o narednom radnom danu. Računovođa treba da potvrdi važeće pravilo za konkretan kartični ugovor, a banka da razjasni razliku između autorizacije, naplate/capture, prava na naplatu i kasnijeg poravnanja. Do potvrde postupak treba organizovati za izdavanje odmah po relevantnoj naplati, uz dežurstvo ili odgovarajuću automatizaciju. [PURS — obaveze obveznika fiskalizacije, str. 21](https://purs.gov.rs/upload/media/2026/2/2/760611/%D0%9E%D0%B1%D0%B0%D0%B2%D0%B5%D0%B7%D0%B5_%D0%BE%D0%B1%D0%B2%D0%B5%D0%B7%D0%BD%D0%B8%D0%BA%D0%B0_%D1%84%D0%B8%D1%81%D0%BA%D0%B0%D0%BB%D0%B8%D0%B7%D0%B0%D1%86%D0%B8%D1%98%D0%B5.pdf#page=24).

Predložena kontrola za svaku uplatu:

1. Uskladiti broj porudžbine, bankarski ID, stvarni datum/vreme i **bruto** naplaćeni iznos; obraditi neusaglašene ili zakašnjele potvrde ručno. Ne koristiti iznos umanjen za bankarsku proviziju kao iznos koji je kupac platio.
2. U fiskalnom rešenju izdati `Avans - Prodaja` za stvarno primljeni iznos, odgovarajući način plaćanja i poresku oznaku koju je potvrdio računovođa. Uključiti dostavu ako je istom naplatom stvarno primljena i potvrđena kao deo avansa.
3. Sačuvati fiskalni broj, vreme, verifikacioni URL, vezu sa porudžbinom i dokaz uručenja. Aplikacija dozvoljava evidentiranje slanja fiskalnog računa e-poštom samo uz posebnu saglasnost; u ostalim slučajevima predviđa štampani primerak. Računovođa/pravnik treba da potvrde konkretan način uručenja za ovu internet prodaju, uključujući pravila elektronskog izdavanja i rok.
4. Svakodnevno uporediti sve bankarske naplate sa izdatim fiskalnim računima i otvorenim zadacima; praznici i odsustvo operatera ne smeju ostaviti naplatu bez obrade.

## PDV na avans — samo ako je Pogon obveznik

Najpre pribaviti potvrdu statusa u sistemu PDV, datum početka primene i poreski period. PIB sam po sebi ne potvrđuje PDV status. Ako je Pogon obveznik PDV i naplata predstavlja avans za oporezivu isporuku, obaveza obračuna nastaje na raniji relevantni događaj: promet ili novčani avans pre prometa. Ne čeka se isporuka celog bicikla. Ovo pravilo potvrđuje i mišljenje MF od 28. septembra 2026, koje citira Zakon o PDV sa izmenama do 80/2026. [MF — Bilten 9/2026, str. 12](https://www.mfin.gov.rs/upload/media/JfVBuy_6b253a4296df0.pdf#page=13).

Za bruto primljeni avans `G` koji sadrži PDV po potvrđenoj stopi `r`:

```text
PDV u avansu = G × r / (100 + r)
Osnovica     = G − PDV u avansu
```

**Samo ako računovođa potvrdi stopu 20% za konkretan bicikl**, primer `G = 10.000 RSD` daje PDV `1.666,67 RSD` i osnovicu `8.333,33 RSD`, uz zaokruživanje prema fiskalnom rešenju. Avans od 10% nije poreska stopa od 10%. Za više poreskih stopa obračun razdvojiti po potvrđenoj raspodeli; ne primenjivati jednu formulu na mešovitu korpu bez provere. Ako Pogon nije obveznik PDV, ne iskazivati PDV kao da jeste; računovođa potvrđuje odgovarajuće fiskalne oznake i ostale obaveze.

Računovođa treba da odredi knjiženja i poreske evidencije za avans, konačni promet i stvarni povraćaj, bez dvostrukog obračuna na isti primljeni avans. Proveriti važeći tekst i datume primene propisa za prelaz 2026/2027, kao i eventualne SEF obaveze za kupce pravna lica. [MF — važeća zbirna stranica Zakona o PDV](https://mfin.gov.rs/sr/propisi-1/zakon-o-porezu-na-dodatu-vrednost--21).

## Ostatak cene i konačni račun

Pre isporuke uskladiti avans + sve naknadne uplate + dostavu − stvarno izvršene povraćaje sa ugovorenom obavezom. Pogon je potvrdio da se preostalih **90%** plaća bankarskim prenosom: **POGON MOBILITY DOO BEOGRAD**, **Banca Intesa**, **RSD račun 160-6000002510266-40**. Rok uplate i trenutak naplate dostave od **3.900 RSD** tek treba potvrditi. Aplikacija nema posebnu naplatu ni potpunu evidenciju tih uplata. Ako ostatak stigne **pre** prometa, računovođa treba da odredi dodatni avansni račun i vezivanje svih uplata. Ne označavati ostatak kao naplaćen samo zato što porudžbina ima status `PAID`.

Preuzimanje je dostupno od **1. februara 2027**, a slanje kuriru je **1. februara 2027**; datum prijema kod kupca ostaje poseban podatak. Ne koristiti datum slanja kao automatski dokaz prijema, niti status kartičnog avansa kao dokaz prijema bankarskog ostatka. Pri stvarnom povraćaju odvojeno uskladiti kartični avans i bankarski ostatak sa izvornim sredstvom plaćanja.

PURS opisuje lanac pri zatvaranju avansa: poslednji `Avans - Prodaja` → tehnički `Avans - Refundacija` → konačni `Promet - Prodaja`. Konačni račun sadrži i broj/datum poslednjeg avansa u predviđenom polju. Ta tehnička refundacija pri zatvaranju avansa ne predstavlja stvarni povraćaj novca kupcu i ne izdaje se kupcu kao refundacija zbog odustanka. Računovođa i dobavljač ESIR-a treba da potvrde kompletan postupak, uključujući više avansa i načine plaćanja. [PURS — vodič, str. 21](https://purs.gov.rs/upload/media/2026/2/2/760611/%D0%9E%D0%B1%D0%B0%D0%B2%D0%B5%D0%B7%D0%B5_%D0%BE%D0%B1%D0%B2%D0%B5%D0%B7%D0%BD%D0%B8%D0%BA%D0%B0_%D1%84%D0%B8%D1%81%D0%BA%D0%B0%D0%BB%D0%B8%D0%B7%D0%B0%D1%86%D0%B8%D1%98%D0%B5.pdf#page=24).

**Otvorena razlika u aplikaciji:** administrativni događaj isporuke sada otvara zadatak `Promet - Prodaja` sa referencom avansa, ali ne generiše poseban zadatak za tehničko zatvaranje avansa niti njegov fiskalni broj. Celokupan ispravan lanac mora se sprovesti i čuvati u fiskalnom rešenju; pre automatske integracije dodati i te reference u aplikaciju. Računovođa mora potvrditi i pravni trenutak prometa za ugovoreni način dostave/ličnog preuzimanja. Zadatak nastao naknadnim označavanjem „isporučeno” ne sme određivati kasniji zakonski rok za račun.

## Stvarni povraćaj pre i posle isporuke

| Slučaj | Predloženi ručni postupak za potvrdu |
| --- | --- |
| Odustanak ili raskid pre prometa | Uskladiti sve stvarno primljene uplate, izvršiti odgovarajući povraćaj originalnim sredstvom i izdati `Avans - Refundacija` sa ispravnim referencama odgovarajućih prethodnih avansnih računa. Sačuvati bankarski dokaz, fiskalne reference i dokaz uručenja. |
| Povraćaj posle prometa | Proveriti pravo/osnov i iznos povraćaja, izdati `Promet - Refundacija` prema originalnom konačnom računu i sprovesti bankarski povraćaj. Sačuvati vezu konačnog računa sa prethodnim avansima. |
| Delimičan povraćaj, zamena, greška računa ili chargeback | Obavezna pojedinačna obrada sa računovođom; ne primenjivati automatski pretpostavku povraćaja pune cene niti drugi put vratiti isti novac. |

Reference su deo fiskalnog postupka; za refundacije je relevantan PFR broj originalnog računa i, prema slučaju, referentno vreme. Potvrditi zahteve za identifikaciju kupca i dokumentaciju pre obrade. [PURS — tehničko uputstvo za ESIR, referentni broj/vreme](https://tap.sandbox.suf.purs.gov.rs/help/view/315073598/%D0%A0%D1%83%D1%87%D0%BD%D0%BE-%D1%82%D0%B5%D1%81%D1%82%D0%B8%D1%80%D0%B0%D1%9A%D0%B5-%D0%95%D0%A1%D0%98%D0%A0-%D0%BF%D1%80%D0%BE%D0%B8%D0%B7%D0%B2%D0%BE%D0%B4%D0%B0/sr-Cyrl-RS).

Aplikacija čuva zahtev za odustanak i rok za ručnu proveru povraćaja; beleženje „refundirano” zahteva referencu stvarne transakcije. To nije bankarski nalog. Trenutni zadaci pretpostavljaju puni povraćaj; posle isporuke ne dokazuju da je ostatak cene stvarno naplaćen. Pre potvrde ručno uskladiti iznos, dostavu, prethodne povraćaje i eventualno zakonski dopuštene korekcije. Rokovi iz potrošačkih prava i fiskalni/PDV koraci moraju se pratiti odvojeno; pravnik potvrđuje prava, rokove i eventualne uslove zadržavanja povraćaja do vraćanja robe/dokaza.

## Kalendar 2026/2027

Za operativni podsetnik aplikacija preskače subote, nedelje i sledeće datume u Srbiji:

| Godina | Neradni praznični datumi u konfiguraciji |
| --- | --- |
| 2026 | 1–2. i 7. januar; 15–17. februar; 10–13. april; 1–2. maj; 11. novembar |
| 2027 | 1–2. i 7. januar; 15–16. februar; **30. april–4. maj**; 11. novembar |

Opšta pravila o državnim praznicima i prenosu državnog praznika koji padne u nedelju objavljuje Ministarstvo rada. Datumi Vaskrsa 2026. potvrđeni su zvaničnim obaveštenjem ambasade u Budimpešti. Srpski deo kalendara ambasade u Beču za 2027. navodi spojene praznike do **4. maja**, tako da je sledeći radni dan u modelu ponedeljak–petak **5. maj 2027.** [Ministarstvo rada — pravila praznika](https://minrzs.gov.rs/srb-lat/ministarstvo/drzavni-i-verski-praznici-republike-srbije), [MSP — Vaskrs 2026](https://budapest.mfa.gov.rs/mediji/najave-i-obavestenja/obavestenje-neradni-dani), [MSP — kalendar 2027](https://vienna.mfa.gov.rs/gradjani/usluge/prijava-i-odjava-boravka).

Ovo je kalendar podsetnika, ne univerzalna definicija pravnog ili bankarskog radnog dana. Računovođa potvrđuje subotu, rad trgovca za praznike, preporučene dodatne neradne dane i buduće izmene. Ne preuzimati austrijske/mađarske praznike iz rasporeda ambasada. Svake godine obnoviti kalendar; za nepoznatu godinu sistem traži proveru umesto pogađanja datuma.

## Šta dostaviti i dobiti napismeno pre puštanja

- **Pogon:** dokaz PDV statusa i perioda; potvrđeni podaci prodavca; fiskalni poslovni prostor i odobreno rešenje; ugovorena cena i dostava; ko izdaje račune i ko ga menja van radnog vremena; kada/kako se naplaćuje ostatak; potvrđeni datumi isporuke po modelu.
- **Računovođa/ESIR dobavljač:** tačan trenutak avansnog računa za karticu i virman; način/poreske oznake i stopa za bicikl i dostavu; obrazac knjiženja avansa i PDV; dodatni avansi; tehničko zatvaranje i reference konačnog računa; stvarni/delimični povraćaji i ispravke; pravila uručenja i čuvanja dokaza; SEF/B2B granice; kalendar i poreski period prelaza godine.
- **Banka:** da li ponuđenih do 12 rata menja **iznos naplaćen kupcu**, ili samo način otplate banci; da li postoji doplata i ko je obračunava; da li se rate nude samo za avans ili za celu cenu; očekivani iznos u potpisanoj potvrdi, bruto/neto poravnanje, provizije i povraćaj. Server trenutno zahteva tačan ugovoreni iznos avansa: neodobrena promena iznosa na bankarskoj strani može dovesti do neusaglašene potvrde. Ovo je otvoreno bankarsko pitanje, bez pretpostavke da je postojeće podešavanje potvrđeno. Rate kupca prema banci ne treba poistovetiti sa stvarnim sukcesivnim naplatama trgovca bez provere ugovora.
- **Pravnik:** uslovi avansa i ostatka, dostava, datum isporuke, odustanak i troškovi vraćanja, zvanični obrazac, reklamacije, saglasnost za fiskalni račun e-poštom i privatnost. Sačuvati ime odobravaoca, datum i konačnu verziju svake potvrde.

Za pregled pripremiti jedan anonimizovan primer: ugovorena puna cena → kartični avans → provizija/poravnanje → eventualni dodatni avans → offline ostatak i dostava → lanac fiskalnih računa → primer povraćaja. Računovođa zatim potvrđuje kontrolne iznose i knjiženja. Nova naplata ostaje zatvorena dok se otvorene poslovne i pravne činjenice ne potvrde; ovaj dokument sam ne menja te zastavice.
