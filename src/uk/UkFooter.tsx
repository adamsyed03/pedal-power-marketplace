import { publicAsset } from '../lib/assets';
import { UK_COMPANY, UK_DISCLOSURE, UK_EMAIL_HREF, UK_LEGAL_LINKS } from './company.mjs';
import { openCookieSettings } from './consent.mjs';

export function UkFooter() {
  return <footer id="kontakt" className="uk-legal-footer border-t border-black/10 bg-[#f5f5f2] px-6 py-12 text-black sm:py-16">
    <div className="mx-auto max-w-7xl">
      <div className="grid gap-8 md:grid-cols-[1.2fr_1fr_1fr]">
        <div><a href="/uk" aria-label="POGON UK home"><img src={publicAsset('Logo.png')} alt="POGON" width={483} height={187} className="h-12 w-auto" /></a>
          <p className="mt-5 max-w-sm text-sm leading-6 text-black/70">Electric bikes for everyday adventure. Explore the range and speak to our UK team.</p>
          <a href={UK_EMAIL_HREF} className="mt-4 inline-block break-all text-sm underline underline-offset-4">{UK_COMPANY.email}</a>
          {UK_COMPANY.telephone ? <p className="mt-2 text-sm"><a href={'tel:' + UK_COMPANY.telephone.replace(/\s/g, '')}>{UK_COMPANY.telephone}</a></p> : null}
          {UK_COMPANY.vatNumber ? <p className="mt-2 text-sm">VAT registration: {UK_COMPANY.vatNumber}</p> : null}</div>
        <nav aria-label="UK models"><h2 className="text-xs font-black uppercase tracking-widest">The range</h2><ul className="mt-5 space-y-3 text-sm">{['cargo','core','glide','fold'].map(k => <li key={k}><a href={'/uk/products/' + k + '/'} className="capitalize hover:underline">{k}</a></li>)}</ul></nav>
        <nav aria-label="UK legal and support"><h2 className="text-xs font-black uppercase tracking-widest">Information and support</h2><ul className="mt-5 space-y-3 text-sm">{UK_LEGAL_LINKS.map(([slug,label]) => <li key={slug}><a href={'/uk/' + slug} className="hover:underline">{label}</a></li>)}<li><button type="button" onClick={openCookieSettings} className="underline underline-offset-4">Cookie Settings</button></li></ul></nav>
      </div>
      <div className="mt-9 border-t border-black/15 pt-6 text-xs leading-6 text-black/70"><p>{UK_DISCLOSURE}</p><p className="mt-2">Registered office for legal correspondence. Visits and bicycle returns are not accepted at this address.</p><p className="mt-3">© {new Date().getFullYear()} {UK_COMPANY.tradingName}. All rights reserved.</p></div>
    </div>
  </footer>;
}
