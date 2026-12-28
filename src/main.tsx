import { UkLegalPage } from './uk/UkLegalPage';
import { UkCookieConsent } from './uk/UkCookieConsent';
import { UK_COMPANY, UK_LEGAL_LINKS, ukOrganisationData } from './uk/company.mjs';
import { isUkPath } from './uk/consent.mjs';

  import { createRoot, hydrateRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import { Checkout } from "./app/components/Checkout.tsx";
  import { PaymentResult } from "./app/components/PaymentResult.tsx";
  import { CardPayment } from "./app/components/CardPayment.tsx";
  import { PurchaseTerms } from "./app/components/PurchaseTerms.tsx";
  import { BusinessInfo } from "./app/components/BusinessInfo.tsx";
  import { CustomerPolicy } from "./app/components/CustomerPolicy.tsx";
  import { PartnersPage } from "./app/components/PartnersPage.tsx";
  import { ContactPage } from "./app/components/ContactPage.tsx";
  import { ProductPage } from "./app/components/product/ProductPage.tsx";
  import { UkProductPage } from "./uk/UkProductPage.tsx";
  import "./styles/index.css";
  import { initAnalytics } from "./lib/analytics.ts";
  import { breadcrumbStructuredData, setPageMetadata } from "./lib/seo.ts";
  import { languageFromSearch, type BikeKey } from "./lib/productDetails.ts";
  import type { UkProductKey } from "./uk/ukMarket.ts";

  const route = window.location.pathname.replace(/\/+$/, "");
  const productMatch = route.match(/^\/products\/(cargo|core|glide)$/);
  const productKey = productMatch?.[1] as BikeKey | undefined;
  const ukProductMatch = route.match(/^\/uk\/products\/(cargo|core|glide|fold)$/);
  const ukProductKey = ukProductMatch?.[1] as UkProductKey | undefined;
  const landingTestMarket = route === "/uk/1" ? "uk" : route === "/1" ? "serbia" : null;
  const routeMetadata: Record<string, { title: string; description: string }> = {
    "/uk": {
      title: "Pogon UK | Electric bikes for everyday motion",
      description: "Discover the premium Pogon Glide, Core+, Cargo+ and Fold electric bike range and register your interest for the UK launch.",
    },
    "/uslovi-kupovine": {
      title: "Uslovi kupovine i dostave | Pogon",
      description: "Uslovi kupovine Pogon električnih bicikala: cene, plaćanje, dostava, reklamacije, odustanak i povraćaj sredstava.",
    },
    "/informacije-o-trgovcu": {
      title: "Podaci o trgovcu | Pogon Mobility",
      description: "Zvanični podaci o trgovcu Pogon Mobility d.o.o, kontakt, sedište i informacije za kupce.",
    },
    "/kontakt": {
      title: "Kontakt | Pogon Mobility",
      description: "Kontaktirajte Pogon Mobility za informacije o električnim biciklima, test vožnji, kupovini na rate i poslovnoj saradnji. Telefon: 063 15 05 003.",
    },
    "/partneri": {
      title: "Partneri i saradnja | Pogon Mobility",
      description: "Pogon programi kupovine električnih bicikala za zaposlene, članove i penzionere u kompanijama i institucijama širom Srbije.",
    },
    "/dostava": {
      title: "Dostava i preuzimanje | Pogon",
      description: "Informacije o kurirskoj dostavi Pogon električnih bicikala širom Srbije i ličnom preuzimanju iz skladišta u Beogradu uz potvrđen termin.",
    },
    "/reklamacije": {
      title: "Reklamacije | Pogon",
      description: "Kako da podnesete reklamaciju za Pogon proizvod, koje podatke da pošaljete i kako izgleda postupak rešavanja.",
    },
    "/povracaj-sredstava": {
      title: "Povraćaj sredstava | Pogon",
      description: "Informacije o odustanku od kupovine i povraćaju sredstava za Pogon porudžbine i kartična plaćanja.",
    },
    "/privatnost": {
      title: "Zaštita privatnosti | Pogon",
      description: "Saznajte koje podatke Pogon obrađuje, u koje svrhe, koliko ih čuva i kako možete ostvariti svoja prava.",
    },
    "/bezbednost-placanja": {
      title: "Bezbednost kartičnog plaćanja | Pogon",
      description: "Informacije o zaštiti podataka, valuti, konverziji i 3D Secure zaštiti pri kartičnom plaćanju na Pogon sajtu.",
    },
  };

  const privateRoute = route === "/checkout" || route.startsWith("/payment/") || route === "/admin" || route.startsWith("/admin/") || new URLSearchParams(window.location.search).get("admin") === "1";

  if (privateRoute) {
    setPageMetadata({
      title: "Sigurna kupovina | Pogon",
      description: "Privatna stranica za obradu Pogon porudžbine.",
      path: route || "/",
      robots: "noindex, nofollow, noarchive",
      structuredData: null,
    });
  } else if (landingTestMarket) {
    setPageMetadata({
      title: landingTestMarket === "uk" ? "Pogon UK video landing test" : "Pogon original landing test",
      description: landingTestMarket === "uk" ? "Private video-hero landing-page test." : "Private image-hero landing-page test.",
      path: route,
      robots: "noindex, nofollow, noarchive",
      structuredData: null,
      language: landingTestMarket === "uk" ? "en-GB" : "sr-Latn",
    });
  } else if (routeMetadata[route]) {
    const metadata = routeMetadata[route];
    setPageMetadata({
      ...metadata,
      path: route,
      structuredData: route === "/uk" ? null : breadcrumbStructuredData(metadata.title, route),
      ...(route === "/uk" ? { language: "en-GB", image: "https://ridepogon.com/Glide%20main.jpg" } : {}),
    });
  } else if (!productKey && !ukProductKey && route !== "" && route !== "/kviz") {
    setPageMetadata({
      title: "Stranica nije pronađena | Pogon",
      description: "Tražena stranica nije pronađena.",
      path: route,
      robots: "noindex, nofollow",
      structuredData: null,
    });
  }

  const ukSlug = route.slice('/uk/'.length);
  const ukLegal = UK_LEGAL_LINKS.find(([slug]) => slug === ukSlug);
  if (isUkPath(route)) {
    const author = document.querySelector('meta[name="author"]');
    author?.setAttribute('content', UK_COMPANY.legalName);
    setPageMetadata({ title: ukLegal ? ukLegal[1] + ' | POGON UK' : 'POGON UK | Electric bikes for everyday motion',
      description: ukLegal ? ukLegal[1] + ' for the POGON UK enquiry website and upcoming retail launch.' : 'Explore the POGON UK electric bike range. Expressions of interest only; no payment or reservation is taken.',
      path: route, language: 'en-GB', locale: 'en_GB', structuredData: ukOrganisationData(),
      ...(!ukLegal && route !== '/uk' && !ukProductKey ? { robots: 'noindex, nofollow' } : {}),
    });
  }
  initAnalytics();
  const initialLanguage = languageFromSearch(window.location.search);
  const pageContent = ukLegal
    ? <UkLegalPage slug={ukSlug} />
    : ukProductKey
    ? <UkProductPage productKey={ukProductKey} />
    : productKey
    ? <ProductPage productKey={productKey} initialLanguage={initialLanguage} />
    : route === "/uk/1"
    ? <App market="uk" heroVideoTest />
    : route === "/1"
    ? <App />
    : route === "/uk"
    ? <App market="uk" heroVideoTest />
    : route === "/checkout"
    ? <Checkout />
    : route === "/uslovi-kupovine"
    ? <PurchaseTerms />
    : route === "/informacije-o-trgovcu"
    ? <BusinessInfo />
    : route === "/partneri"
    ? <PartnersPage />
    : route === "/kontakt"
    ? <ContactPage />
    : route === "/dostava"
    ? <CustomerPolicy page="delivery" />
    : route === "/reklamacije"
    ? <CustomerPolicy page="complaints" />
    : route === "/povracaj-sredstava"
    ? <CustomerPolicy page="refunds" />
    : route === "/privatnost"
    ? <CustomerPolicy page="privacy" />
    : route === "/bezbednost-placanja"
    ? <CustomerPolicy page="security" />
    : route === "/payment/card"
    ? <CardPayment />
    : route === "/payment/success" || route === "/payment/failed"
    ? <PaymentResult />
    : isUkPath(route)
    ? <UkLegalPage slug="not-found" />
    : <App heroVideoTest />;
  const page = isUkPath(route) ? <>{pageContent}<UkCookieConsent /></> : pageContent;
  const root = document.getElementById("root")!;
  const canHydrateHomepage = root.dataset.prerenderedHome === "true"
    && !privateRoute
    && (route === "" || route === "/kviz");
  const canHydrateProduct = Boolean(productKey && root.dataset.prerenderedProduct === productKey && initialLanguage === "sr");

  if (canHydrateHomepage || canHydrateProduct) {
    hydrateRoot(root, page);
  } else {
    // The deployment serves the SPA document to private and policy routes too.
    // Remove homepage-only static markup before mounting the requested route.
    root.replaceChildren();
    root.removeAttribute("data-prerendered-home");
    root.removeAttribute("data-prerendered-product");
    createRoot(root).render(page);
  }
  
