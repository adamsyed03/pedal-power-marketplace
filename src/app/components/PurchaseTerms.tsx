import { languageFromSearch } from '../../lib/productDetails';
import { PREORDER_POLICY } from '../../lib/preorder-policy.mjs';
import { PreorderLegalContent } from './PreorderLegalContent';
import { WithdrawalRequestForm } from './WithdrawalRequestForm';

export function PurchaseTerms() {
  const language = typeof window === 'undefined' ? 'sr' : languageFromSearch(window.location.search);
  const seller = PREORDER_POLICY.seller;
  return <main className="min-h-screen bg-[#f3f2ed] px-5 py-12 text-[#030213]">
    <article className="mx-auto max-w-3xl rounded-3xl bg-white p-7 shadow-sm sm:p-10">
      <a href="/" className="text-sm font-bold text-black/50">← Pogon</a>
      <h1 className="mt-6 text-4xl font-black tracking-tight">{language === 'en' ? 'Purchase and delivery terms' : language === 'ru' ? 'Условия покупки и доставки' : 'Uslovi kupovine i dostave'}</h1>
      <section className="mt-6 rounded-2xl border border-black/10 p-5 text-sm leading-7">
        <h2 className="font-black">{seller.legalName}</h2>
        <p>{seller.address} · PIB {seller.pib} · MB {seller.registrationNumber}</p>
        <p>{seller.activity} ({seller.activityCode}) · <a className="underline" href={seller.website}>ridepogon.com</a></p>
        <h3 className="mt-3 font-bold">Kontakt podaci — korisnički servis</h3>
        <p><a className="font-bold underline" href={`mailto:${seller.email}`}>{seller.email}</a> · <a className="font-bold underline" href={`tel:${seller.phone}`}>{seller.phone}</a></p>
        <p className="mt-2">Registrovano sedište nije prodajni salon, test centar, servis niti mesto za lično preuzimanje. Posete kupaca na toj adresi nisu moguće.</p>
      </section>
      <section className="mt-8 text-sm leading-7 text-black/70"><h2 className="text-2xl font-black text-black">Kupovina robe na stanju</h2><p className="mt-3">Sve cene su sa uračunatim PDV-om. Prodavnica naplaćuje isključivo u RSD. Za robu na stanju kurirska dostava iznosi 3.900,00 RSD po porudžbini i prikazuje se pre plaćanja; očekivani rok je 1–3 radna dana kada je izabrani proizvod na stanju. Za prednarudžbine važe zasebni potvrđeni uslovi sačuvani u njihovoj porudžbini.</p><p className="mt-3">Lično preuzimanje iz skladišta na adresi Save Maskovica 3, Beograd dostupno je bez naknade, isključivo nakon unapred dogovorenog i potvrđenog termina. Lokacija nije prodajni salon i nenajavljene posete nisu moguće.</p></section>
      <div className="mt-8"><PreorderLegalContent language={language} /></div>
      <div className="mt-8"><WithdrawalRequestForm language={language} /></div>
      <nav aria-label="Informacije za kupce" className="mt-10 flex flex-wrap gap-x-4 gap-y-2 border-t border-black/10 pt-6 text-sm">
        <a href="/informacije-o-trgovcu" className="font-bold underline">Podaci o trgovcu</a>
        <a href="/dostava" className="font-bold underline">Dostava</a>
        <a href="/reklamacije" className="font-bold underline">Reklamacije i saobraznost</a>
        <a href="/povracaj-sredstava" className="font-bold underline">Odustanak i povraćaj sredstava</a>
        <a href="/privatnost" className="font-bold underline">Privatnost</a>
        <a href="/bezbednost-placanja" className="font-bold underline">Bezbednost plaćanja</a>
      </nav>
    </article>
  </main>;
}
