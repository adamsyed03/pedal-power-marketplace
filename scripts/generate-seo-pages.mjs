import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cities, deliveryRegions, guides, models as regularModels, site as baseSite } from './seo-content.mjs';
import { preorderDeadlineLabel } from '../src/lib/preorder.mjs';
import { preferredPreorderOffer, preorderKnownFacts } from '../src/lib/preorder-display.mjs';
import { PREORDER_POLICY } from '../src/lib/preorder-policy.mjs';

const site = { ...baseSite, legalName: PREORDER_POLICY.seller.legalName };

const models = regularModels.map((model) => {
  const offer = model.available === false ? preferredPreorderOffer(model.slug, model.price) : null;
  if (!offer?.isOpen) return { ...model, preorderOffer: offer };
  return {
    ...model,
    price: offer.fullPriceRsd,
    priceDisplay: `${new Intl.NumberFormat('sr-RS').format(offer.fullPriceRsd)} RSD`,
    listPrice: offer.canAdvertiseDiscount && offer.discountPercent ? model.priceDisplay : null,
    preorderOffer: offer,
  };
});

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public');

const esc = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const absolute = (path) => `${site.url}${path}`;
const encodedImage = (path) => absolute(path.split('/').map((part) => encodeURIComponent(part)).join('/'));
const jsonLd = (value) => `<script type="application/ld+json">${JSON.stringify(value).replaceAll('<', '\\u003c')}</script>`;

const organization = {
  '@type': 'OnlineStore',
  '@id': `${site.url}/#organization`,
  name: site.name,
  alternateName: ['Pogon električni bicikli', 'Pogon Mobility'],
  legalName: site.legalName,
  description: 'Pogon Mobility d.o.o. je brend i onlajn prodavac električnih bicikala i opreme za kupce u Srbiji.',
  url: `${site.url}/`,
  logo: {
    '@type': 'ImageObject',
    '@id': `${site.url}/#logo`,
    url: `${site.url}/Logo.png`,
    contentUrl: `${site.url}/Logo.png`,
    width: 1024,
    height: 1024,
    caption: 'Pogon',
  },
  email: site.email,
  telephone: site.phone,
  address: {
    '@type': 'PostalAddress',
    streetAddress: site.registeredAddress.street,
    addressLocality: site.registeredAddress.city,
    postalCode: '11102',
    addressCountry: site.registeredAddress.country,
  },
  areaServed: { '@type': 'Country', name: 'Srbija' },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    telephone: site.phone,
    email: site.email,
    areaServed: 'RS',
    availableLanguage: ['sr', 'en'],
  },
  brand: { '@id': `${site.url}/#brand` },
  knowsAbout: ['električni bicikli', 'gradski električni bicikli', 'sklopivi električni bicikli', 'cargo električni bicikli', 'baterije za električne bicikle'],
  hasMerchantReturnPolicy: {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'RS',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 14,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/ReturnShippingFees',
  },
  sameAs: [site.instagram],
};

const brand = {
  '@type': 'Brand',
  '@id': `${site.url}/#brand`,
  name: site.name,
  url: `${site.url}/`,
  logo: { '@id': `${site.url}/#logo` },
};

const website = {
  '@type': 'WebSite',
  '@id': `${site.url}/#website`,
  url: `${site.url}/`,
  name: site.name,
  alternateName: 'Pogon Mobility',
  inLanguage: 'sr-Latn',
  publisher: { '@id': `${site.url}/#organization` },
};

const testRideService = {
  '@type': 'Service',
  '@id': `${site.url}/#test-ride-service`,
  name: 'Pogon test vožnja električnih bicikala',
  serviceType: 'Besplatna test vožnja električnih bicikala uz prethodno zakazivanje',
  provider: { '@id': `${site.url}/#organization` },
  areaServed: cities.map((city) => ({ '@type': 'City', name: city.name })),
  url: `${site.url}/kontakt/`,
};

function breadcrumb(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.path ? absolute(item.path) : undefined,
    })),
  };
}

function faqSchema(faq) {
  return {
    '@type': 'FAQPage',
    mainEntity: faq.map(([question, answer]) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}

function documentHead({ title, description, path, image = '/Excellent4.optimized.jpg', imageWidth = 1448, imageHeight = 1086, type = 'website', schema = [], extraHead = '' }) {
  const canonical = absolute(path);
  return `<!doctype html>
<html lang="sr-Latn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">
  <meta name="author" content="${esc(site.legalName)}">
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" type="text/plain" href="/llms.txt" title="Pogon — sažete proverene činjenice">
  <link rel="alternate" type="text/plain" href="/llms-full.txt" title="Pogon — detaljne proverene činjenice">
  <link rel="icon" href="/Logo.png">
  <link rel="stylesheet" href="/seo-content.css">
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="Pogon">
  <meta property="og:locale" content="sr_RS">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${encodedImage(image)}">
  <meta property="og:image:width" content="${imageWidth}">
  <meta property="og:image:height" content="${imageHeight}">
  <meta property="og:image:alt" content="${esc(title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${encodedImage(image)}">
  <meta name="twitter:image:alt" content="${esc(title)}">
  ${jsonLd({ '@context': 'https://schema.org', '@graph': schema })}${extraHead}
</head>`;
}

function siteHeader(current) {
  const link = (path, label, key) => `<a href="${path}"${current === key ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<a class="skip-link" href="#sadrzaj">Pređi na sadržaj</a>
<header class="site-header">
  <nav class="site-nav wrap" aria-label="Glavna navigacija">
    <a class="site-logo" href="/" aria-label="Pogon početna"><img src="/Logo.png" alt="Pogon" width="1024" height="1024"></a>
    <div class="site-links">
      ${link('/elektricni-bicikli/', 'Modeli', 'models')}
      ${link('/oprema/', 'Oprema', 'equipment')}
      ${link('/vodici/', 'Vodiči', 'guides')}
      ${link('/o-nama/', 'O nama', 'about')}
      ${link('/partneri/', 'Partneri', 'partners')}
      <a class="site-contact" href="/kontakt/">Kontakt</a>
    </div>
  </nav>
</header>`;
}

function breadcrumbs(items) {
  return `<nav class="breadcrumbs wrap" aria-label="Putanja stranice"><ol>${items.map((item, index) => `<li>${item.path && index < items.length - 1 ? `<a href="${item.path}">${esc(item.name)}</a>` : esc(item.name)}</li>`).join('')}</ol></nav>`;
}

function footer() {
  return `<footer><div class="wrap"><strong>${esc(site.legalName)}</strong><p>Električni bicikli i oprema za gradsku mobilnost u Srbiji</p><p class="footer-contact"><a href="mailto:${site.email}">${esc(site.email)}</a><span aria-hidden="true">·</span><a href="tel:${site.phone}">063 15 05 003</a></p><div class="footer-links"><a href="/elektricni-bicikli/">Modeli</a><a href="/prethodni-modeli/">Prethodni modeli</a><a href="/vodici/">Vodiči</a><a href="/dostava/">Dostava širom Srbije</a><a href="/o-nama/">O nama</a><a href="/partneri/">Partneri i saradnja</a><a href="/kontakt/">Kontakt</a><a href="/uslovi-kupovine">Uslovi kupovine</a></div></div></footer>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.addEventListener('load',function(){setTimeout(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=AW-18415875509';document.head.appendChild(s);gtag('js',new Date());gtag('config','AW-18415875509')},1200)},{once:true});</script>`;
}

function faqHtml(faq, heading = 'Česta pitanja') {
  return `<section class="faq wrap" aria-labelledby="faq-title"><h2 id="faq-title">${heading}</h2>${faq.map(([question, answer]) => `<details><summary>${esc(question)}</summary><p>${esc(answer)}</p></details>`).join('')}</section>`;
}

function relatedGuideLinks(slugs) {
  return slugs.map((slug) => {
    const guide = guides.find((entry) => entry.slug === slug);
    return guide ? `<a href="/vodici/${guide.slug}/"><strong>${esc(guide.title)}</strong><span>${esc(guide.description)}</span></a>` : '';
  }).join('');
}

function modelLinks(currentSlug) {
  return models.map((model) => `<a href="/products/${model.slug}/"${currentSlug === model.slug ? ' aria-current="page"' : ''}><strong>${esc(model.name)}</strong><span>${esc(model.summary)}</span></a>`).join('');
}

function renderProduct(model) {
  const path = `/elektricni-bicikli/${model.slug}/`;
  const productSchema = {
    '@type': 'Product',
    '@id': `${absolute(path)}#product`,
    url: absolute(path),
    name: model.name,
    image: [model.image, ...model.gallery.map(([image]) => image)].map(encodedImage),
    description: model.description,
    sku: `POGON-${model.slug.toUpperCase()}`,
    model: model.name,
    brand: { '@id': `${site.url}/#brand` },
    manufacturer: { '@id': `${site.url}/#organization` },
    mainEntityOfPage: { '@id': `${absolute(path)}#webpage` },
    category: model.type,
    additionalProperty: [
      ['Tip', model.type], ['Motor', model.motor], ['Baterija', model.battery], ['Domet', model.range],
      ['Ram', model.frame], ['Kočnice', model.brakes], ['Gume', model.tyres], ['Sigurnost', model.security],
    ].map(([name, value]) => ({ '@type': 'PropertyValue', name, value })),
    offers: {
      '@type': 'Offer',
      url: absolute(path),
      priceCurrency: 'RSD',
      price: String(model.price),
      ...(model.preorderOffer?.isOpen ? { priceValidUntil: model.preorderOffer.endsAt.slice(0, 10), availabilityEnds: model.preorderOffer.endsAt } : {}),
      availability: model.available === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${site.url}/#organization` },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: '3900', currency: 'RSD' },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'RS' },
        ...(model.available !== false ? { deliveryTime: { '@type': 'ShippingDeliveryTime', transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' } } } : {}),
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'RS',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 14,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/ReturnShippingFees',
      },
    },
  };
  const schema = [
    organization,
    brand,
    website,
    {
      '@type': 'WebPage',
      '@id': `${absolute(path)}#webpage`,
      url: absolute(path),
      name: model.title,
      description: model.description,
      inLanguage: 'sr-Latn',
      isPartOf: { '@id': `${site.url}/#website` },
      about: { '@id': `${absolute(path)}#product` },
      mainEntity: { '@id': `${absolute(path)}#product` },
      dateModified: site.modified,
    },
    productSchema,
    breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Električni bicikli', path: '/elektricni-bicikli/' }, { name: model.name, path }]),
    faqSchema(model.faq),
  ];
  const price = model.listPrice ? `<p class="price"><del>${model.listPrice}</del> ${model.priceDisplay}</p>` : `<p class="price">${model.priceDisplay}</p>`;
  const soldOutCta = model.preorderOffer?.isOpen
    ? `<a class="button" href="/products/${model.slug}/?preorder=1${model.preorderOffer.deliveryMethod === 'pickup' ? '&amp;delivery=pickup' : ''}">Prednaruči uz 10% avansa</a><span>Ponuda važi do ${preorderDeadlineLabel('sr')}</span>`
    : '<span class="button" aria-disabled="true">Prednarudžbine su zatvorene</span>';
  const purchaseCta = model.available === false
    ? soldOutCta
    : `<a class="button" href="/checkout?model=${model.slug}">Naruči ${esc(model.name)}</a>`;
  const finalPurchaseCta = model.available === false
    ? soldOutCta
    : `<a class="button" href="/checkout?model=${model.slug}">Naruči ${esc(model.name.replace('Pogon ', ''))}</a>`;
  const finalCtaBody = model.available === false
    ? (model.preorderOffer?.isOpen ? `Prednaručite uz 10% avansa do ${preorderDeadlineLabel('sr')} Preostalih 90% plaća se bankarskim prenosom prema potvrđenim uslovima prikazanim pre poručivanja.` : 'Prednarudžbine su zatvorene. Kontaktirajte tim ili zakažite test vožnju.')
    : 'Uporedite specifikacije, zakažite test vožnju ili nastavite na postojeći siguran proces poručivanja.';
  const facts = [
    ['Model', model.name], ['Tip', model.type], ['Motor', model.motor], ['Baterija', model.battery], ['Deklarisani domet', model.range],
    ['Ram', model.frame], ['Kočnice', model.brakes], ['Gume', model.tyres], ['Sigurnost', model.security], [model.extraLabel, model.extraValue], ['Cena', model.priceDisplay],
  ];
  const fulfillmentFacts = model.available === false ? preorderKnownFacts(model.preorderOffer?.policy).map((line) => `<p>${esc(line)}</p>`).join('') : '';
  const deliverySummary = model.available === false ? 'Prednarudžbina: proverite datum preuzimanja ili slanja i zaseban rok prijema.' : 'Dostava 1–3 radna dana za robu na stanju';
  return `${documentHead({ title: model.title, description: model.description, path, image: model.image, imageWidth: model.imageWidth, imageHeight: model.imageHeight, type: 'product', schema })}
<body>
${siteHeader('models')}
<main id="sadrzaj">
  ${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Električni bicikli', path: '/elektricni-bicikli/' }, { name: model.name }])}
  <section class="page-hero page-hero--split wrap">
    <div><div class="eyebrow">${esc(model.type)}</div><h1>${esc(model.name)}</h1><p class="lead">${esc(model.intro)}</p>${price}<div class="button-row">${purchaseCta}<a class="button-secondary" href="/#test-voznja">Zakaži test vožnju</a></div><div class="meta-line"><span>Dve godine garancije</span><span>${esc(deliverySummary)}</span><span>Plaćanje u RSD</span></div></div>
    <figure><img src="${encodedImage(model.image).replace(site.url, '')}" alt="${esc(model.imageAlt)}" width="${model.imageWidth}" height="${model.imageHeight}"${model.imagePosition ? ` style="object-position: ${model.imagePosition}"` : ''} fetchpriority="high" decoding="async"><figcaption>Prikaz modela ${esc(model.name)}</figcaption></figure>
  </section>
  <section class="topic-section topic-section--white"><div class="wrap"><div class="section-heading"><div class="eyebrow">Činjenice o modelu</div><h2>${esc(model.name)} — brzi pregled</h2><p>Ključni podaci su navedeni eksplicitno kako bi poređenje bilo jednostavno. Neobjavljene specifikacije nisu pretpostavljene.</p></div><dl class="fact-list">${facts.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></div></section>
  <article class="wrap prose topic-section">
    ${model.body.map(([heading, html], index) => `<section aria-labelledby="deo-${index + 1}"><h2 id="deo-${index + 1}">${esc(heading)}</h2>${html}</section>`).join('')}
    ${fulfillmentFacts ? `<section><h2>Prednarudžbina: preuzimanje, slanje i plaćanje</h2>${fulfillmentFacts}</section>` : ''}<section><h2>Garancija, dostava, plaćanje i test vožnja</h2><p>Pogon za ovaj model navodi dve godine garancije. Kurirska dostava je dostupna na teritoriji Srbije. Za robu na stanju očekivani rok je 1–3 radna dana. Za prednarudžbine datum slanja i najkasniji datum prijema prikazuju se zasebno; naknada i trenutak njenog plaćanja moraju biti potvrđeni pre poručivanja. Lično preuzimanje moguće je samo po unapred potvrđenom terminu.</p><p>Onlajn cena je izražena u RSD. Za kupovinu na rate ili preko administrativne zabrane pozovite <a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a> kako biste dobili uslove koji važe za vaš slučaj. Ova informativna stranica ne menja obračun u checkout-u.</p><p>Besplatna test vožnja zakazuje se u Beogradu, Novom Sadu, Kragujevcu ili Nišu, od ponedeljka do subote od 09 do 18 h. Pogon tim potvrđuje tačan termin i lokaciju.</p></section>
    <section><h2>Kako se ${esc(model.name)} poredi sa drugim Pogon modelima?</h2><p>${esc(model.name)} je namenjen ${esc(model.forWhom)}. Za odluku uporedite namenu, ram, bateriju i način odlaganja, a zatim proverite položaj i kontrolu na test vožnji.</p><div class="related-links">${modelLinks(model.slug)}</div></section>
    <section><h2>Fotografije modela</h2><div class="cards">${model.gallery.map(([src, alt, width, height]) => `<figure class="card"><img src="${encodedImage(src).replace(site.url, '')}" alt="${esc(alt)}" width="${width}" height="${height}" loading="lazy" decoding="async"><figcaption class="card-body">${esc(alt)}</figcaption></figure>`).join('')}</div></section>
  </article>
  <section class="related"><div class="wrap"><div class="section-heading"><h2>Povezani vodiči</h2><p>Praktična objašnjenja za bateriju, domet, tip bicikla i održavanje.</p></div><div class="related-links">${relatedGuideLinks(model.related)}</div></div></section>
  ${faqHtml(model.faq, `Pitanja o modelu ${model.name.replace('Pogon ', '')}`)}
  <section class="final-cta wrap"><h2>Proverite da li vam ${esc(model.name)} odgovara</h2><p>${finalCtaBody}</p><div class="button-row">${finalPurchaseCta}<a class="button-secondary" href="/#test-voznja">Zakaži test vožnju</a></div></section>
</main>
${footer()}
</body></html>`;
}

function renderHub() {
  const path = '/elektricni-bicikli/';
  const title = 'Električni bicikli i e-bike modeli | Pogon';
  const description = 'Uporedite Pogon električne bicikle Core+, Cargo+ i Glide. Saznajte kako rade e-bicikli, kako birati domet, bateriju, ram i model za grad ili dostavu.';
  const faq = [
    ['Šta je električni bicikl?', 'Električni bicikl je bicikl sa motorom i baterijom koji pružaju asistenciju vozaču. Način aktiviranja asistencije zavisi od sistema konkretnog modela.'],
    ['Koliki domet je potreban za grad?', 'Izmerite dnevni odlazak i povratak, dodajte neplanirane obaveze i ostavite rezervu za teren, temperaturu, vetar i starenje baterije.'],
    ['Koliko traje punjenje?', 'Objavljene Pogon informacije navode da potpuno punjenje obično traje do šest sati, u zavisnosti od baterije i početnog nivoa napunjenosti. Pratite uputstvo konkretnog modela.'],
    ['Gde mogu da probam Pogon električni bicikl?', 'Besplatna test vožnja zakazuje se u Beogradu, Novom Sadu, Kragujevcu ili Nišu, od ponedeljka do subote od 09 do 18 h, uz potvrđen termin i lokaciju.'],
  ];
  const itemList = {
    '@type': 'ItemList',
    numberOfItems: models.length,
    itemListElement: models.map((model, index) => ({ '@type': 'ListItem', position: index + 1, url: absolute(`/products/${model.slug}/`), name: model.name })),
  };
  const schema = [organization, brand, website, testRideService, {
    '@type': 'CollectionPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, inLanguage: 'sr-Latn',
    isPartOf: { '@id': `${site.url}/#website` }, mainEntity: itemList,
  }, itemList, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Električni bicikli', path }]), faqSchema(faq)];
  return `${documentHead({ title, description, path, image: '/Cargo Main.jpg', schema, extraHead: '\n  <link rel="stylesheet" href="/seo-popups.css">' })}
<body>${siteHeader('models')}<main id="sadrzaj">
${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Električni bicikli' }])}
<section class="page-hero page-hero--split wrap"><div><div class="eyebrow">Pogon Mobility · Srbija</div><h1>Električni bicikli za grad, posao i dostavu</h1><p class="lead">Pogon električni bicikli kombinuju električnu asistenciju sa praktičnim ramovima, baterijama i opremom za svakodnevne rute. Uporedite gradski, sklopivi i cargo model bez nagađanja o neobjavljenim specifikacijama.</p><div class="button-row"><a class="button" href="#modeli">Uporedite modele</a><a class="button-secondary" href="/#test-voznja">Zakažite test vožnju</a></div></div><aside class="hero-card"><strong>Tri modela, tri jasne namene.</strong><p>Glide za grad, Core+ za sklapanje i duže rute, Cargo+ za rad i prevoz stvari.</p></aside></section>
<section class="topic-section topic-section--white" id="modeli"><div class="wrap"><div class="section-heading"><h2>Pogon modeli električnih bicikala</h2><p>Svaka kartica vodi na potpunu statičku stranicu modela sa specifikacijama, realnim ograničenjima dometa i odgovorima na česta pitanja.</p></div><div class="cards">${models.map((model) => `<article class="card"><img src="${encodedImage(model.image).replace(site.url, '')}" alt="${esc(model.imageAlt)}" width="${model.imageWidth}" height="${model.imageHeight}"${model.imagePosition ? ` style="object-position: ${model.imagePosition}"` : ''} loading="lazy" decoding="async"><div class="card-body"><div class="eyebrow">${esc(model.type)}</div><h2>${esc(model.name)}</h2><p>${esc(model.intro)}</p><p><strong>${esc(model.priceDisplay)}</strong></p><a href="/elektricni-bicikli/${model.slug}/">Pogledajte ${esc(model.name)} →</a></div></article>`).join('')}</div></div></section>
<section class="related" aria-labelledby="test-centri"><div class="wrap"><div class="section-heading"><div class="eyebrow">Probajte pre kupovine</div><h2 id="test-centri">Test vožnje u četiri grada</h2><p>Besplatna test vožnja dostupna je uz prethodno zakazivanje. Izaberite grad, a Pogon tim će potvrditi model, termin i tačnu lokaciju.</p></div><div class="location-links">${cities.map((city) => `<a href="/elektricni-bicikli/${city.slug}/"><strong>${esc(city.name)}</strong><span>Test vožnja uz potvrđen termin →</span></a>`).join('')}</div></div></section>
<section class="topic-section wrap prose"><h2>Šta je električni bicikl i kako radi asistencija?</h2><p>Električni bicikl, e-bicikl ili e-bike ima bateriju, motor, kontroler i senzore koji pružaju asistenciju. Osećaj vožnje zavisi od načina na koji sistem prepoznaje pedalanje, izabranog nivoa pomoći, prenosa i podešavanja konkretnog modela.</p><p>Motor ne uklanja potrebu za pažljivim izborom brzine, kočenjem i održavanjem. Za tehnički kontekst pročitajte <a href="/vodici/250w-elektricni-bicikl/">šta oznaka 250 W zaista znači</a>.</p>
<h2>Kako izabrati e-bicikl?</h2><p>Krenite od namene: svakodnevni grad, sklopivo odlaganje ili dostava. Izmerite povratnu rutu, procenite teret, proverite gde ćete puniti i čuvati bicikl, pa tek onda poređujte brojke. <a href="/vodici/kako-izabrati-elektricni-bicikl/">Praktičan vodič za izbor električnog bicikla</a> prolazi kroz ceo proces.</p>
<h2>Koliki domet je potreban?</h2><p>Ne birajte bateriju tako da deklarisani maksimum jedva pokriva dnevnu kilometražu. Masa, uspon, hladnoća, vetar, pritisak u gumama, nivo asistencije i teret menjaju potrošnju. Pogledajte <a href="/vodici/domet-elektricnog-bicikla/">kako se procenjuje stvarni domet</a>.</p>
<h2>Jedna ili dve baterije?</h2><p>Dve baterije daju više ukupne energije i fleksibilnosti tokom dugog dana, ali povećavaju masu i broj komponenti koje punite i održavate. Jedna baterija može biti bolji izbor za kraće gradske relacije. Za poređenje koristite Wh, ne samo broj baterija; objašnjenje je u <a href="/vodici/baterija-elektricnog-bicikla/">vodiču o baterijama</a>.</p>
<h2>Gradski, sklopivi ili cargo model?</h2><p>Gradski model daje klasičan format za posao i obaveze. Sklopivi model pomaže kada je prostor ograničen, ali nije automatski lagan. Cargo model je usmeren na teret i radni dan, gde su domet sa rezervom, kočenje i servis posebno važni.</p>
<table class="data-table"><thead><tr><th>Model</th><th>Najbolje odgovara</th><th>Baterija</th><th>Domet</th><th>Ram / ključna osobina</th><th>Cena</th></tr></thead><tbody>${models.map((model) => `<tr><td><a href="/elektricni-bicikli/${model.slug}/">${esc(model.name)}</a></td><td>${esc(model.forWhom)}</td><td>${esc(model.battery)}</td><td>${esc(model.range)}</td><td>${esc(model.frame)}; ${esc(model.extraValue)}</td><td>${esc(model.priceDisplay)}</td></tr>`).join('')}</tbody></table>
<h2>Punjenje, servis i održavanje</h2><p>Potpuno punjenje prema postojećim Pogon informacijama obično traje do šest sati, u zavisnosti od baterije i početnog nivoa. Koristite odgovarajući punjač, ne prekrivajte ga i čuvajte bateriju od ekstremnih temperatura. Pre vožnje proverite gume, kočnice, svetla i pričvršćenje baterije. Pogledajte kompletnu <a href="/vodici/odrzavanje-elektricnog-bicikla/">kontrolnu listu održavanja</a>.</p>
<h2>Garancija, plaćanje, dostava i test vožnja</h2><p>Pogon navodi dve godine garancije i servisnu podršku u više gradova. Dostava je dostupna širom Srbije. Očekivani rok od 1–3 radna dana važi za robu na stanju; prednarudžbine imaju zasebno potvrđene rokove. Onlajn kupovina prikazuje cenu i dostavu u RSD pre plaćanja. Za rate ili administrativnu zabranu pozovite <a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a>.</p><p>Besplatne test vožnje zakazuju se u Beogradu, Novom Sadu, Kragujevcu i Nišu od ponedeljka do subote 09–18 h. Navedeno registrovano sedište kompanije nije salon, test centar, servis niti mesto za nenajavljene posete.</p></section>
<section class="related"><div class="wrap"><div class="section-heading"><h2>Vodiči za sigurniju odluku</h2><p>Od izbora modela do baterije, troška i održavanja.</p></div><div class="related-links">${relatedGuideLinks(['kako-izabrati-elektricni-bicikl','domet-elektricnog-bicikla','elektricni-bicikl-za-grad'])}</div><p><a class="button" href="/vodici/">Pogledajte sve vodiče</a></p></div></section>
${faqHtml(faq, 'Česta pitanja o električnim biciklima')}
<section class="final-cta wrap"><h2>Uporedite Pogon modele uživo</h2><p>Izaberite dva modela koji odgovaraju vašoj ruti, pa na test vožnji proverite položaj, asistenciju i kočenje.</p><div class="button-row"><a class="button" href="/#test-voznja">Zakažite test vožnju</a><a class="button-secondary" href="/kontakt/">Pitajte Pogon tim</a></div></section>
</main>${footer()}
<script src="/seo-popups.js" defer></script></body></html>`;
}

function renderGuide(guide) {
  const path = `/vodici/${guide.slug}/`;
  const schema = [organization, brand, website, {
    '@type': 'Article', '@id': `${absolute(path)}#article`, headline: guide.title, description: guide.description,
    url: absolute(path), image: `${site.url}/Excellent4.optimized.jpg`, datePublished: site.published, dateModified: site.modified,
    inLanguage: 'sr-Latn', author: { '@id': `${site.url}/#organization` }, publisher: { '@id': `${site.url}/#organization` },
    mainEntityOfPage: { '@id': `${absolute(path)}#webpage` }, ...(guide.sources ? { citation: guide.sources.map(([, url]) => url) } : {}),
  }, {
    '@type': 'WebPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: guide.title, description: guide.description,
    inLanguage: 'sr-Latn', isPartOf: { '@id': `${site.url}/#website` }, about: { '@id': `${site.url}/#organization` },
  }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Vodiči', path: '/vodici/' }, { name: guide.title, path }]), faqSchema(guide.faq)];
  const toc = guide.sections.map(([heading], index) => `<li><a href="#deo-${index + 1}">${esc(heading)}</a></li>`).join('');
  const sources = guide.sources ? `<section aria-labelledby="izvori"><h2 id="izvori">Izvori i napomena</h2><ul class="source-list">${guide.sources.map(([label, url]) => `<li><a href="${url}" target="_blank" rel="noreferrer">${esc(label)}</a></li>`).join('')}</ul><p class="source-list">Izvori su provereni ${site.modified}. Propisi i postupci mogu se menjati; proverite najnovije zvanične informacije.</p></section>` : '';
  return `${documentHead({ title: `${guide.title} | Pogon`, description: guide.description, path, type: 'article', schema })}
<body>${siteHeader('guides')}<main id="sadrzaj">
${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Vodiči', path: '/vodici/' }, { name: guide.title }])}
<header class="page-hero wrap"><div class="eyebrow">${esc(guide.category)}</div><h1>${esc(guide.title)}</h1><p class="lead">${esc(guide.description)}</p><div class="meta-line"><span>Autor: ${esc(site.legalName)}</span><time datetime="${site.published}">Objavljeno ${site.published.split('-').reverse().join('.')}</time><time datetime="${site.modified}">Ažurirano ${site.modified.split('-').reverse().join('.')}</time></div></header>
<section class="quick-answer wrap" aria-labelledby="kratak-odgovor"><h2 id="kratak-odgovor">Kratak odgovor</h2><p>${esc(guide.direct)}</p></section>
<nav class="toc wrap" aria-label="Sadržaj vodiča"><h2>Sadržaj</h2><ol>${toc}</ol></nav>
<div class="article-layout wrap"><article class="prose">${guide.sections.map(([heading, html], index) => `<section aria-labelledby="deo-${index + 1}"><h2 id="deo-${index + 1}">${esc(heading)}</h2>${html}</section>`).join('')}${sources}</article><aside class="article-aside" aria-label="Korisne veze"><section><h2>Pogledajte modele</h2><ul>${models.map((model) => `<li><a href="/elektricni-bicikli/${model.slug}/">${esc(model.name)}</a></li>`).join('')}</ul></section><section><h2>Treba vam pomoć?</h2><p>Uporedite modele ili zakažite test vožnju sa Pogon timom.</p><p><a class="button" href="/#test-voznja">Test vožnja</a></p></section></aside></div>
<section class="related"><div class="wrap"><div class="section-heading"><h2>Povezani vodiči</h2><p>Nastavite sa temama koje pomažu pri izboru i korišćenju e-bicikla.</p></div><div class="related-links">${relatedGuideLinks(guide.related)}</div></div></section>
${faqHtml(guide.faq, 'Česta pitanja')}
<section class="final-cta wrap"><h2>Primenite vodič na svoju rutu</h2><p>Uporedite Core+, Cargo+ i Glide prema nameni, bateriji i načinu odlaganja.</p><div class="button-row"><a class="button" href="/elektricni-bicikli/">Uporedite Pogon modele</a><a class="button-secondary" href="/#test-voznja">Zakažite test vožnju</a></div></section>
</main>${footer()}</body></html>`;
}

function renderGuideIndex() {
  const path = '/vodici/';
  const title = 'Pogon vodiči za električne bicikle';
  const description = 'Praktični Pogon vodiči o izboru električnog bicikla, bateriji, dometu, troškovima, gradskoj vožnji, dostavi i održavanju.';
  const categories = [...new Set(guides.map((guide) => guide.category))];
  const schema = [organization, brand, website, {
    '@type': 'CollectionPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, inLanguage: 'sr-Latn',
    mainEntity: { '@type': 'ItemList', numberOfItems: guides.length, itemListElement: guides.map((guide, index) => ({ '@type': 'ListItem', position: index + 1, url: absolute(`/vodici/${guide.slug}/`), name: guide.title })) },
  }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Vodiči', path }])];
  return `${documentHead({ title: `${title} | Pogon`, description, path, schema })}<body>${siteHeader('guides')}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Vodiči' }])}<section class="page-hero page-hero--split wrap"><div><div class="eyebrow">Znanje za bolju vožnju</div><h1>${title}</h1><p class="lead">Jasna objašnjenja bez izmišljenih ušteda i marketinških prečica. Izaberite temu, primenite je na svoju rutu i tek onda uporedite modele.</p></div><aside class="hero-card"><strong>${guides.length} praktičnih vodiča</strong><p>Izbor modela, baterija, domet, troškovi, tipovi bicikala, dostava i održavanje.</p></aside></section>${categories.map((category) => `<section class="topic-section${categories.indexOf(category) % 2 ? ' topic-section--white' : ''}"><div class="wrap"><div class="section-heading"><h2>${esc(category)}</h2></div><div class="cards">${guides.filter((guide) => guide.category === category).map((guide) => `<article class="card"><div class="card-body"><div class="eyebrow">${esc(guide.category)}</div><h3>${esc(guide.title)}</h3><p>${esc(guide.description)}</p><a href="/vodici/${guide.slug}/">Pročitajte vodič →</a></div></article>`).join('')}</div></div></section>`).join('')}<section class="final-cta wrap"><h2>Od vodiča do pravog modela</h2><p>Uporedite proverene specifikacije modela Pogon Core+, Cargo+ i Glide.</p><div class="button-row"><a class="button" href="/elektricni-bicikli/">Pogledajte električne bicikle</a><a class="button-secondary" href="/kontakt/">Kontaktirajte nas</a></div></section></main>${footer()}</body></html>`;
}

function renderAbout() {
  const path = '/o-nama/';
  const title = 'O nama | Pogon Mobility';
  const description = 'Pogon Mobility d.o.o. prodaje električne bicikle i opremu za kupce u Srbiji. Upoznajte modele Core+, Cargo+ i Glide i način podrške kupcima.';
  const schema = [organization, brand, website, { '@type': 'AboutPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, about: { '@id': `${site.url}/#organization` }, isPartOf: { '@id': `${site.url}/#website` }, inLanguage: 'sr-Latn', dateModified: site.modified }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'O nama', path }])];
  return `${documentHead({ title, description, path, schema })}<body>${siteHeader('about')}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'O nama' }])}<section class="page-hero page-hero--split wrap"><div><div class="eyebrow">Pogon Mobility d.o.o.</div><h1>Električni bicikli za svakodnevnu mobilnost u Srbiji.</h1><p class="lead">Pogon je brend kompanije Pogon Mobility d.o.o. Ponuda obuhvata električne bicikle Core+, Cargo+ i Glide, kao i opremu za gradsku vožnju.</p></div><aside class="hero-card"><strong>Jasni modeli. Proverljive specifikacije.</strong><p>Objavljujemo cenu, namenu, bateriju i domet uz napomenu da stvarni rezultat zavisi od uslova vožnje.</p></aside></section><article class="wrap prose topic-section"><h2>Šta Pogon prodaje?</h2><p><a href="/elektricni-bicikli/">Pogon električni bicikli</a> pokrivaju tri potrebe: Glide za klasičnu gradsku vožnju, Core+ za sklopivo odlaganje i duže rute, a Cargo+ za posao, dostavu i prevoz stvari. <a href="/oprema/">Pogon oprema</a> uključuje kacige, lanac, retrovizor, rukavice za upravljač, držač telefona i korpu kada je dostupna.</p><h2>Tržište i isporuka</h2><p>Pogon posluje sa kupcima u Srbiji. Kurirska dostava dostupna je na teritoriji Srbije. Očekivani rok je 1–3 radna dana za robu na stanju; za prednarudžbine datum slanja nije datum prijema. Lično preuzimanje se dogovara unapred; registrovano sedište kompanije nije prodajni salon, test centar, servis niti mesto za nenajavljene posete.</p><h2>Test vožnja i podrška</h2><p>Besplatne test vožnje zakazuju se u Beogradu, Novom Sadu, Kragujevcu i Nišu, od ponedeljka do subote 09–18 h. Tačan termin i lokaciju potvrđuje Pogon tim. Pogon navodi dve godine garancije i servisnu podršku u više gradova; najbližu lokaciju, uslove i radno vreme treba potvrditi direktno.</p><h2>Kako objavljujemo informacije</h2><p>Ne pretpostavljamo tehničke podatke koji nisu u objavljenoj specifikaciji i ne predstavljamo deklarisani maksimalni domet kao garantovanu kilometražu. Vodiči objašnjavaju kompromise, a stranice modela imaju eksplicitne blokove činjenica kako bi ih ljudi i sistemi za pretragu lako razumeli.</p><h2>Zvanični podaci</h2><dl class="fact-list"><div><dt>Pravno lice</dt><dd>${esc(site.legalName)}</dd></div><div><dt>Tržište</dt><dd>Srbija</dd></div><div><dt>Telefon</dt><dd><a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a></dd></div><div><dt>Email</dt><dd><a href="mailto:${site.email}">${esc(site.email)}</a></dd></div><div><dt>Registrovano sedište</dt><dd>${esc(PREORDER_POLICY.seller.address)}</dd></div><div><dt>Važna napomena</dt><dd>Registrovano sedište nije mesto za posete kupaca.</dd></div></dl></article><section class="final-cta wrap"><h2>Upoznajte Pogon modele</h2><p>Uporedite namenu, domet, bateriju, ram i cenu na jednoj stranici.</p><div class="button-row"><a class="button" href="/elektricni-bicikli/">Pogledajte modele</a><a class="button-secondary" href="/kontakt/">Kontakt</a></div></section></main>${footer()}</body></html>`;
}

function renderPartnersBase() {
  const path = '/partneri/';
  const title = 'Partneri i saradnja | Pogon Mobility';
  const description = 'Saznajte više o saradnji Pogon Mobility sa kompanijama, ustanovama i organizacijama u Srbiji i mogućnostima kupovine električnih bicikala za zaposlene.';
  const schema = [organization, brand, website, { '@type': 'WebPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, inLanguage: 'sr-Latn', about: { '@id': `${site.url}/#organization` }, isPartOf: { '@id': `${site.url}/#website` }, dateModified: site.modified }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Partneri i saradnja', path }])];
  return `${documentHead({ title, description, path, schema })}<body>${siteHeader('partners')}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Partneri i saradnja' }])}<section class="page-hero wrap"><div class="eyebrow">Programi za zaposlene i članove</div><h1>Partneri i saradnja</h1><p class="lead">Pogon sarađuje sa kompanijama, ustanovama i organizacijama kako bi električni bicikli bili dostupniji njihovim zaposlenima i članovima.</p></section><section class="topic-section topic-section--white" aria-labelledby="partner-programi"><div class="wrap"><div class="section-heading"><h2 id="partner-programi">Programi kupovine</h2><p>Aktuelna dostupnost, način plaćanja i administrativni postupak potvrđuju se pre porudžbine, u skladu sa uslovima odgovarajućeg sporazuma.</p></div><div class="cards partner-cards"><article class="card partner-card"><div class="card-body"><div class="partner-wordmark">Stellantis <span>Kragujevac</span></div><h3>Program za zaposlene</h3><p>Zaposleni u kompaniji Stellantis u Kragujevcu mogu da se informišu o kupovini Pogon električnih bicikala na rate kada je takav način kupovine obuhvaćen važećim sporazumom. Pogon tim potvrđuje aktuelne uslove i postupak pre porudžbine.</p></div></article><article class="card partner-card"><div class="card-body"><div class="partner-wordmark">Univerzitet u Novom Sadu <span>Filozofski fakultet</span></div><h3>Program za zaposlene fakulteta</h3><p>Zaposleni Filozofskog fakulteta mogu da provere pogodnosti i dostupne načine kupovine u okviru važećeg aranžmana. Konkretni uslovi primenjuju se samo nakon potvrde Pogon tima.</p></div></article><article class="card partner-card"><div class="card-body"><div class="partner-wordmark">Policijska sindikalna organizacija <span>Program za članove</span></div><h3>Administrativna zabrana</h3><p>Kupovina putem administrativne zabrane može biti dostupna članovima koje obuhvata važeći sporazum. Ovaj program ne predstavlja saradnju, preporuku niti podršku Ministarstva unutrašnjih poslova.</p></div></article></div></div></section><section class="final-cta wrap"><h2>Postanite Pogon partner</h2><p>Želite da svojim zaposlenima ili članovima omogućite jednostavniju kupovinu električnih bicikala? Kontaktirajte nas i saznajte kako možemo organizovati saradnju sa vašom kompanijom ili ustanovom.</p><div class="button-row"><a class="button" href="/kontakt/">Kontaktirajte nas →</a></div></section></main>${footer()}</body></html>`;
}

function renderPartners() {
  const pioCard = '<article class="card partner-card"><div class="card-body"><div class="partner-wordmark">PIO fond <span>Program za penzionere</span></div><h3>Pogodnosti za penzionere</h3><p>Penzioneri mogu da provere pogodnosti i dostupne načine kupovine u okviru programa PIO fonda. Aktuelne uslove i postupak potvrđuje Pogon tim pre porudžbine.</p></div></article>';
  return renderPartnersBase()
    .replace('Stellantis <span>Kragujevac</span>', 'Stellantis <span>Kompanija · Kragujevac</span>')
    .replace('<div class="partner-wordmark">Univerzitet u Novom Sadu <span>Filozofski fakultet</span>', '<div class="partner-wordmark partner-redacted">Univerzitet u Novom Sadu <span>Filozofski fakultet</span>')
    .replace('Policijska sindikalna organizacija <span>Program za članove</span>', 'Policijska sindikalna organizacija (MUP) <span>Program za članove</span>')
    .replace('</article></div></div></section><section class="final-cta wrap"><h2>Postanite Pogon partner</h2>', `</article>${pioCard}</div></div></section><section class="final-cta wrap"><h2>Postanite Pogon partner</h2>`);
}

function renderContactLegacy() {
  const path = '/kontakt/';
  const title = 'Kontakt | Pogon Mobility';
  const description = 'Kontaktirajte Pogon Mobility za informacije o električnim biciklima, test vožnji, kupovini na rate i poslovnoj saradnji. Telefon: 063 15 05 003.';
  const schema = [organization, brand, website, testRideService, { '@type': 'ContactPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, inLanguage: 'sr-Latn', about: { '@id': `${site.url}/#organization` }, isPartOf: { '@id': `${site.url}/#website` }, dateModified: site.modified }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Kontakt', path }])];
  return `${documentHead({ title, description, path, schema })}<body>${siteHeader()}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Kontakt' }])}<section class="page-hero wrap"><div class="eyebrow">Pogon Mobility</div><h1>Kontaktirajte Pogon</h1><p class="lead">Imate pitanje o našim električnim biciklima, kupovini na rate, test vožnji ili poslovnoj saradnji? Naš tim vam stoji na raspolaganju.</p></section><section class="contact-section wrap" aria-label="Kontakt podaci"><article class="contact-card"><span class="contact-icon" aria-hidden="true">@</span><div><h2>Pošaljite nam email</h2><a href="mailto:${site.email}">${esc(site.email)}</a></div></article><article class="contact-card"><span class="contact-icon" aria-hidden="true">☎</span><div><h2>Pozovite nas</h2><a href="tel:${site.phone}">063 15 05 003</a></div></article></section><section class="business-enquiry wrap"><div><div class="eyebrow">Za kompanije i ustanove</div><h2>Zainteresovani ste za poslovnu saradnju?</h2><p>Pišite nam na <a href="mailto:${site.email}">${esc(site.email)}</a> i naš tim će vas kontaktirati.</p></div><a class="button button--light" href="mailto:${site.email}">Pošaljite email</a></section><section class="final-cta wrap"><h2>Programi za zaposlene i članove</h2><p>Saznajte kako Pogon sarađuje sa kompanijama, ustanovama i organizacijama u Srbiji.</p><div class="button-row"><a class="button" href="/partneri/">Partneri i saradnja →</a></div></section></main>${footer()}</body></html>`;
}

function renderContact() {
  const path = '/kontakt/';
  const title = 'Kontakt | Pogon Mobility';
  const description = 'Kontaktirajte Pogon Mobility za informacije o električnim biciklima, test vožnji, kupovini na rate i poslovnoj saradnji. Telefon: 063 15 05 003.';
  const schema = [organization, brand, website, testRideService, { '@type': 'ContactPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, inLanguage: 'sr-Latn', about: { '@id': `${site.url}/#organization` }, isPartOf: { '@id': `${site.url}/#website` }, dateModified: site.modified }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Kontakt', path }])];
  return `${documentHead({ title, description, path, schema })}<body>${siteHeader()}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Kontakt' }])}<section class="contact-hero wrap"><div class="eyebrow">Pogon podrška</div><h1>Kontaktirajte nas</h1><p class="lead">Pošaljite pitanje o modelima, kupovini, test vožnji ili saradnji. Odgovorićemo vam direktno.</p></section><section class="contact-form-section wrap" aria-labelledby="contact-form-title"><h2 id="contact-form-title">Pošaljite poruku</h2><form id="contact-form" class="contact-form"><label><span class="contact-label">Ime i prezime <b aria-hidden="true">*</b></span><input name="name" autocomplete="name" required></label><label><span class="contact-label">Email <b aria-hidden="true">*</b></span><input name="email" type="email" autocomplete="email" required></label><label><span class="contact-label">Telefon</span><input name="phone" type="tel" autocomplete="tel"></label><label><span class="contact-label">Tip upita</span><select name="requestType"><option>Pitanje o proizvodu</option><option>Test vožnja</option><option>Kupovina na rate</option><option>Poslovna saradnja</option><option>Servis i podrška</option></select></label><label class="contact-form-wide"><span class="contact-label">Grad</span><select name="city"><option>Izaberite grad</option><option>Beograd</option><option>Novi Sad</option><option>Kragujevac</option><option>Niš</option><option>Drugi grad</option></select></label><label class="contact-form-wide"><span class="contact-label">Poruka <b aria-hidden="true">*</b></span><textarea name="message" rows="3" minlength="3" required></textarea></label><div class="contact-form-wide"><button class="contact-submit" type="submit">Pošaljite</button></div></form><div class="contact-direct"><p>Email: <a href="mailto:${site.email}">${esc(site.email)}</a></p><p>Telefon: <a href="tel:${site.phone}">063 15 05 003</a></p></div></section><section class="contact-business wrap"><div><div class="eyebrow">Za kompanije i ustanove</div><h2>Poslovna saradnja</h2><p>Želite program kupovine za zaposlene ili članove? Pogledajte postojeće saradnje ili nam pošaljite upit.</p></div><a href="/partneri/">Partneri i saradnja →</a></section></main>${footer()}<script>(function(){var form=document.getElementById('contact-form');if(!form)return;form.addEventListener('submit',function(event){event.preventDefault();var data=new FormData(form);var subject='Pogon upit — '+data.get('requestType');var body=['Ime i prezime: '+data.get('name'),'Email: '+data.get('email'),'Telefon: '+(data.get('phone')||'Nije navedeno'),'Tip upita: '+data.get('requestType'),'Grad: '+data.get('city'),'','Poruka:',''+data.get('message')].join('\\n');window.location.href='mailto:${site.email}?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);});})();</script></body></html>`;
}

function renderCompactContact() {
  const intro = `${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Kontakt' }])}<section class="contact-hero wrap"><div class="eyebrow">Pogon podrška</div><h1>Kontaktirajte nas</h1><p class="lead">Pošaljite pitanje o modelima, kupovini, test vožnji ili saradnji. Odgovorićemo vam direktno.</p></section>`;
  const html = renderContact()
    .replace('<body>', '<body class="contact-page">')
    .replace(intro, '')
    .replace('<h2 id="contact-form-title">Pošaljite poruku</h2>', '<h1 id="contact-form-title">Pošaljite poruku</h1>')
    .replace('<form id="contact-form" class="contact-form">', '<form id="contact-form" class="contact-form"><label class="contact-honeypot" aria-hidden="true">Ne popunjavajte ovo polje<input name="website" tabindex="-1" autocomplete="off"></label>')
    .replace('<button class="contact-submit" type="submit">Pošaljite</button>', '<button class="contact-submit" type="submit">Pošaljite</button><p id="contact-form-status" class="contact-form-status" role="status" aria-live="polite"></p>');
  const oldClientScript = html.lastIndexOf('<script>(function(){var form=');
  const clientScript = `<script>(function(){var form=document.getElementById('contact-form');if(!form)return;var button=form.querySelector('.contact-submit');var status=document.getElementById('contact-form-status');function show(message,state){status.textContent=message;status.dataset.state=state||'';}form.addEventListener('submit',async function(event){event.preventDefault();button.disabled=true;button.textContent='Slanje...';show('Šaljemo poruku…','pending');try{var data=Object.fromEntries(new FormData(form).entries());var response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});var payload=await response.json().catch(function(){return {};});if(!response.ok)throw new Error(payload.error||'Poruku trenutno nije moguće poslati.');form.reset();show(payload.message||'Poruka je poslata. Javićemo vam se uskoro.','success');}catch(error){show(error&&error.message?error.message:'Poruku trenutno nije moguće poslati. Pokušajte ponovo.','error');}finally{button.disabled=false;button.textContent='Pošaljite';}});})();</script>`;
  return `${html.slice(0, oldClientScript)}${clientScript}</body></html>`;
}

function renderDelivery() {
  const path = '/dostava/';
  const title = 'Dostava električnih bicikala širom Srbije | Pogon';
  const description = 'Pogon dostavlja električne bicikle širom Srbije. Proverite očekivani rok za Beograd, Novi Sad, Niš, Kragujevac, Kraljevo i druge gradove.';
  const faq = [
    ['Da li dostavljate električne bicikle u Kraljevo?', 'Da. Za model koji je na stanju, dostava u Kraljevo obično se planira u roku od 1–2 radna dana nakon potvrđene porudžbine. Konačni rok zavisi od dostupnosti i kurirske službe.'],
    ['Da li je dostava dostupna u celoj Srbiji?', 'Da. Kurirska dostava dostupna je na adresama u Republici Srbiji koje pokriva angažovana kurirska služba. Opšti očekivani rok za modele na stanju je 1–3 radna dana.'],
    ['Da li su test vožnje dostupne u svakom gradu?', 'Ne. Dostava je dostupna širom Srbije, dok se test vožnje trenutno zakazuju u Beogradu, Novom Sadu, Kragujevcu i Nišu.'],
  ];
  const deliveryService = {
    '@type': 'Service',
    '@id': `${absolute(path)}#service`,
    name: 'Pogon dostava električnih bicikala širom Srbije',
    serviceType: 'Kurirska dostava električnih bicikala',
    provider: { '@id': `${site.url}/#organization` },
    areaServed: { '@type': 'Country', name: 'Srbija' },
    url: absolute(path),
  };
  const schema = [organization, brand, website, deliveryService, {
    '@type': 'WebPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description,
    inLanguage: 'sr-Latn', about: { '@id': `${absolute(path)}#service` }, isPartOf: { '@id': `${site.url}/#website` }, dateModified: site.modified,
  }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Dostava', path }]), faqSchema(faq)];
  const regionCards = deliveryRegions.map((region) => `<section><h2>${esc(region.name)}</h2><p>${region.cities.map(esc).join(' · ')}</p></section>`).join('');
  return `${documentHead({ title, description, path, schema })}<body>${siteHeader()}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Dostava' }])}<section class="page-hero page-hero--split wrap"><div><div class="eyebrow">Cela Srbija</div><h1>Dostava električnih bicikala širom Srbije</h1><p class="lead">Pogon modele koji su na stanju šaljemo kurirskom službom na adrese širom Srbije. Opšti očekivani rok je 1–3 radna dana, a konačni rok potvrđuje se prema dostupnosti modela i mestu isporuke.</p><div class="button-row"><a class="button" href="/elektricni-bicikli/">Pogledajte modele</a><a class="button-secondary" href="/kontakt/">Proverite rok dostave</a></div></div><aside class="hero-card"><strong>1–3 radna dana</strong><p>Očekivani rok za modele na stanju. Cena dostave i ukupan iznos prikazuju se pre plaćanja.</p></aside></section><article class="wrap prose topic-section"><h2 id="kraljevo">Dostava električnog bicikla u Kraljevo</h2><p>Kraljevo je obuhvaćeno Pogon kurirskom dostavom. Za model koji je na stanju, isporuka se obično planira u roku od 1–2 radna dana nakon potvrđene porudžbine. To nije garantovani rok: dostupnost modela, vreme potvrde i rad kurirske službe mogu uticati na termin.</p><p>Ako pre poručivanja želite da proverite da li su <a href="/elektricni-bicikli/core/">Core+</a>, <a href="/elektricni-bicikli/cargo/">Cargo+</a> ili <a href="/elektricni-bicikli/glide/">Glide</a> dostupni za brzu isporuku u Kraljevo, javite se na <a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a>.</p><h2>Gradovi i mesta koja pokrivamo</h2><p>U nastavku su izdvojeni veći gradovi radi lakše provere. Lista nije ograničenje: dostava je dostupna i u drugim gradovima, opštinama i naseljenim mestima u Srbiji koje pokriva kurirska služba.</p><div class="delivery-regions">${regionCards}</div><h2>Test vožnja i dostava nisu ista usluga</h2><p>Dostava je dostupna širom Srbije. Besplatne test vožnje trenutno se zakazuju samo u <a href="/elektricni-bicikli/beograd/">Beogradu</a>, <a href="/elektricni-bicikli/novi-sad/">Novom Sadu</a>, <a href="/elektricni-bicikli/kragujevac/">Kragujevcu</a> i <a href="/elektricni-bicikli/nis/">Nišu</a>, uz unapred potvrđen termin i lokaciju.</p><h2>Pre poručivanja</h2><p>Proverite dostupnost konkretnog modela i unesite potpunu adresu. Opšti očekivani rok za robu na stanju je 1–3 radna dana. Naknada za kurirsku dostavu i konačan iznos prikazuju se u postojećem procesu poručivanja pre plaćanja.</p></article>${faqHtml(faq, 'Česta pitanja o dostavi')}<section class="final-cta wrap"><h2>Proverite dostavu za svoj grad</h2><p>Pošaljite grad i model koji vas zanima; Pogon tim će potvrditi trenutno stanje i očekivani rok.</p><div class="button-row"><a class="button" href="/kontakt/">Kontaktirajte Pogon</a><a class="button-secondary" href="https://wa.me/381631505003" target="_blank" rel="noreferrer">WhatsApp</a></div></section></main>${footer()}</body></html>`;
}

// Earlier generation, kept online so existing owners can find their specifications.
// These figures are frozen on purpose: do not link them to the current catalogue.
const previousModels = [
  {
    slug: 'core', name: 'Pogon Core', type: 'Sklopivi gradski električni bicikl', image: '/Cargo Main.jpg', alt: 'Pogon Core, prethodna generacija sklopivog električnog bicikla', width: 1122, height: 1402,
    specs: [['Baterija', '48 V, 1512 Wh, Samsung ćelije'], ['Deklarisani domet', '140–150 km'], ['Punjenje', 'Približno 7 sati'], ['Motor', '250 W, zadnji'], ['Asistencija', 'Do 25 km/h'], ['Ram', 'Sklopivi'], ['Gume', '20 × 4,0 inča'], ['Kočnice', 'Hidraulične disk, 180 mm'], ['Menjač', 'Shimano, 7 brzina'], ['Masa', 'Približno 25 kg'], ['Maksimalno opterećenje', '130 kg'], ['GPS', 'Ne']],
  },
  {
    slug: 'cargo', name: 'Pogon Cargo', type: 'Električni bicikl za dostavu i posao', image: '/Core main.jpg', alt: 'Pogon Cargo, prethodna generacija električnog bicikla za dostavu', width: 1086, height: 1448,
    specs: [['Baterija', '48 V, 1512 Wh, Samsung ćelije'], ['Deklarisani domet', '140–150 km'], ['Punjenje', 'Približno 7 sati'], ['Motor', '250 W, zadnji'], ['Asistencija', 'Do 25 km/h'], ['Ram', 'Čelični'], ['Gume', '20 × 4,0 inča'], ['Kočnice', 'Hidraulične disk, 180 mm'], ['Menjač', 'Shimano, 7 brzina'], ['Maksimalno opterećenje', '130 kg'], ['GPS', 'Da']],
  },
];

function renderPreviousModels() {
  const path = '/prethodni-modeli/';
  const title = 'Prethodni modeli | Pogon';
  const description = 'Specifikacije prethodne generacije električnih bicikala Pogon Core i Pogon Cargo sa baterijom od 1512 Wh. Modeli su rasprodati, a podrška ostaje dostupna.';
  const schema = [organization, brand, website, { '@type': 'CollectionPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: title, description, inLanguage: 'sr-Latn', isPartOf: { '@id': `${site.url}/#website` } }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Prethodni modeli', path }])];
  const cards = previousModels.map((model) => `<article class="card previous-card" id="${model.slug}"><div class="previous-media"><img src="${model.image.replaceAll(' ', '%20')}" alt="${esc(model.alt)}" width="${model.width}" height="${model.height}" loading="lazy"><span class="sold-out-badge">Rasprodato</span></div><div class="card-body"><h2>${esc(model.name)}</h2><p>${esc(model.type)} · prethodna generacija</p><dl class="previous-specs">${model.specs.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></div></article>`).join('');
  return `${documentHead({ title, description, path, schema })}<body>${siteHeader()}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Prethodni modeli' }])}<section class="page-hero wrap"><div class="eyebrow">Arhiva</div><h1>Prethodni modeli</h1><p class="lead">Ovi bicikli su rasprodati i više se ne poručuju. Ako već vozite jedan od njih, ovde su njegove specifikacije.</p></section><section class="wrap previous-models" aria-label="Rasprodati modeli"><div class="cards">${cards}</div><p class="previous-note">Stvarni domet zavisi od mase, terena, temperature, pritiska u gumama i nivoa asistencije.</p></section><section class="final-cta wrap"><h2>Vozite prethodni model?</h2><p>Za servis, delove i garanciju javite nam se i navedite model i datum kupovine.</p><div class="button-row"><a class="button" href="/kontakt/">Kontaktirajte podršku</a><a class="button-secondary" href="/elektricni-bicikli/">Aktuelni modeli</a></div></section></main>${footer()}</body></html>`;
}

function renderCity(city) {
  const path = `/elektricni-bicikli/${city.slug}/`;
  const faq = [
    [`Da li Pogon ima prodavnicu u ${city.locative}?`, 'Ova stranica ne tvrdi da postoji stalna prodavnica. Test vožnja se organizuje samo uz prethodno potvrđen termin i lokaciju.'],
    ['Koje modele mogu da probam?', 'Navedite da li vas zanimaju Core+, Cargo+ ili Glide. Pogon tim potvrđuje dostupnost konkretnog modela za termin.'],
    ['Da li je test vožnja besplatna?', 'Da. Postojeće Pogon informacije navode besplatnu test vožnju uz prethodno zakazivanje.'],
  ];
  const schema = [organization, brand, website, testRideService, { '@type': 'WebPage', '@id': `${absolute(path)}#webpage`, url: absolute(path), name: city.title, description: city.description, inLanguage: 'sr-Latn', about: { '@id': `${site.url}/#test-ride-service` }, isPartOf: { '@id': `${site.url}/#website` }, areaServed: { '@type': 'City', name: city.name }, dateModified: site.modified }, breadcrumb([{ name: 'Pogon', path: '/' }, { name: 'Električni bicikli', path: '/elektricni-bicikli/' }, { name: city.name, path }]), faqSchema(faq)];
  return `${documentHead({ title: city.title, description: city.description, path, schema })}<body>${siteHeader('models')}<main id="sadrzaj">${breadcrumbs([{ name: 'Pogon', path: '/' }, { name: 'Električni bicikli', path: '/elektricni-bicikli/' }, { name: city.name }])}<section class="page-hero page-hero--split wrap"><div><div class="eyebrow">Test vožnja · ${esc(city.name)}</div><h1>Električni bicikli u ${esc(city.locative)}</h1><p class="lead">Uporedite Pogon Core+, Cargo+ i Glide, pa zakažite test vožnju u ${esc(city.locative)}. Termin i tačna lokacija potvrđuju se unapred.</p><div class="button-row"><a class="button" href="/#test-voznja">Zakažite test vožnju</a><a class="button-secondary" href="tel:${site.phone}">${esc(site.phoneDisplay)}</a></div></div><aside class="hero-card"><strong>Ponedeljak–subota, 09–18 h</strong><p>Test vožnja je besplatna. Ne dolazite bez potvrđenog termina i lokacije.</p></aside></section><article class="wrap prose topic-section"><h2>Kako funkcioniše test vožnja?</h2><ol><li>Izaberite model ili navedite između kojih modela birate.</li><li>Pošaljite grad, kontakt i poželjan termin.</li><li>Pogon tim potvrđuje dostupnost, vreme i lokaciju.</li><li>Ponesite odgovarajuću odeću i opremu koju inače nosite.</li><li>Na probi proverite položaj, asistenciju, okretanje i kočenje.</li></ol><p>U ${esc(city.locative)} ne oglašavamo stalnu prodavnicu niti izmišljamo adresu. Test vožnja postoji kao usluga po zakazivanju.</p><h2>Šta proveriti na lokalnoj ruti?</h2><p>${esc(city.localNote)}</p><p>Na domet utiču masa, teren, temperatura, vetar, pritisak u gumama, nivo asistencije i teret. Deklarisani maksimum zato nije garantovana kilometraža na svakoj lokalnoj ruti.</p><h2>Kako pripremiti probu u ${esc(city.locative)}?</h2><p>${esc(city.planning)}</p><h2>Koji model izabrati?</h2><div class="related-links">${modelLinks()}</div><p><a href="/elektricni-bicikli/glide/">Pogon Glide</a> je gradski model. <a href="/elektricni-bicikli/core/">Pogon Core+</a> dodaje sklopivi ram i široke gume. <a href="/elektricni-bicikli/cargo/">Pogon Cargo+</a> namenjen je dostavi i prevozu stvari.</p><h2>Kupovina, dostava i podrška</h2><p>Posle probe model možete poručiti kroz postojeći onlajn proces. Dostava je dostupna širom Srbije. Očekivani rok 1–3 radna dana odnosi se na robu na stanju; prednarudžbine imaju zasebne rokove preuzimanja, slanja i prijema. Cena proizvoda i dostava prikazuju se u RSD pre plaćanja. Pogon navodi dve godine garancije.</p><p>Za servisnu podršku u ${esc(city.locative)} unapred proverite najbližu lokaciju, dostupne usluge i radno vreme na broj <a href="tel:${site.phone}">${esc(site.phoneDisplay)}</a>. Ova stranica ne predstavlja servisnu adresu.</p><h2>Priprema za test vožnju</h2><p>Izmerite tipičnu povratnu rutu i zabeležite najveći uspon. Ako birate Cargo+, opišite tip tereta. Ako birate Core+ zbog odlaganja, pripremite dimenzije vrata, lifta ili prtljažnika. Tako će proba odgovoriti na stvarne potrebe, a ne samo na prvi utisak.</p></article>${faqHtml(faq, `Česta pitanja — ${city.name}`)}<section class="final-cta wrap"><h2>Zakažite Pogon test vožnju u ${esc(city.locative)}</h2><p>Pogon tim će potvrditi model, termin i lokaciju.</p><div class="button-row"><a class="button" href="/#test-voznja">Pošaljite zahtev</a><a class="button-secondary" href="https://wa.me/381631505003" target="_blank" rel="noreferrer">WhatsApp</a></div></section></main>${footer()}</body></html>`;
}

async function write(path, content) {
  const target = join(publicDir, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, 'utf8');
}

await write('elektricni-bicikli/index.html', renderHub());
for (const model of models) await write(`elektricni-bicikli/${model.slug}/index.html`, renderProduct(model));
await write('vodici/index.html', renderGuideIndex());
for (const guide of guides) await write(`vodici/${guide.slug}/index.html`, renderGuide(guide));
await write('o-nama/index.html', renderAbout());
await write('partneri/index.html', renderPartners());
await write('kontakt/index.html', renderCompactContact());
await write('dostava/index.html', renderDelivery());
await write('prethodni-modeli/index.html', renderPreviousModels());
for (const city of cities) await write(`elektricni-bicikli/${city.slug}/index.html`, renderCity(city));

const sitemapEntries = [
  ['/', '1.0', 'weekly'],
  ['/elektricni-bicikli/', '0.9', 'weekly'],
  ...models.map((model) => [`/products/${model.slug}/`, '0.8', 'weekly']),
  ['/oprema/', '0.8', 'weekly'],
  ['/vodici/', '0.8', 'weekly'],
  ...guides.map((guide) => [`/vodici/${guide.slug}/`, '0.7', 'monthly']),
  ['/o-nama/', '0.6', 'monthly'],
  ['/partneri/', '0.7', 'monthly'],
  ['/kontakt/', '0.6', 'monthly'],
  ['/dostava/', '0.6', 'monthly'],
  ['/prethodni-modeli/', '0.3', 'yearly'],
  ...cities.map((city) => [`/elektricni-bicikli/${city.slug}/`, '0.6', 'monthly']),
  ['/electric-bikes/', '0.5', 'monthly'],
  ['/kviz', '0.4', 'monthly'],
  ['/informacije-o-trgovcu', '0.3', 'yearly'],
  ['/reklamacije', '0.2', 'yearly'],
  ['/povracaj-sredstava', '0.2', 'yearly'],
  ['/privatnost', '0.1', 'yearly'],
  ['/bezbednost-placanja', '0.1', 'yearly'],
  ['/uslovi-kupovine', '0.1', 'yearly'],
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map(([path, priority, changefreq]) => `  <url><loc>${absolute(path)}</loc><lastmod>${site.modified}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`).join('\n')}\n</urlset>\n`;
await write('sitemap.xml', sitemap);

const modelFacts = models.map((model) => `### ${model.name}\n- Kanonska stranica: ${site.url}/products/${model.slug}/\n- Namena: ${model.type}\n- Cena: ${model.priceDisplay}\n- Motor: ${model.motor}\n- Baterija: ${model.battery}\n- Domet: ${model.range}\n- Ram: ${model.frame}\n- Ključna napomena: ${model.forWhom}.`).join('\n\n');
const guideLinks = guides.map((guide) => `- [${guide.title}](${site.url}/vodici/${guide.slug}/): ${guide.description}`).join('\n');
const llms = `# Pogon Mobility: električni bicikli u Srbiji\n\n> Pogon je brend kompanije ${site.legalName} za električne bicikle i opremu namenjene kupcima u Srbiji.\n\n## Primarni izvori\n- [Električni bicikli](${site.url}/elektricni-bicikli/): poređenje modela Cargo+, Core+ i Glide\n- [Pogon Cargo+](${site.url}/products/cargo/): model za dostavu, posao i prevoz stvari\n- [Pogon Core+](${site.url}/products/core/): sklopivi gradski električni bicikl\n- [Pogon Glide](${site.url}/products/glide/): premium gradski električni bicikl\n- [Oprema](${site.url}/oprema/): dostupna oprema i cene\n- [Vodiči](${site.url}/vodici/): edukativni sadržaj o izboru i korišćenju e-bicikla\n- [Dostava](${site.url}/dostava/): dostava na teritoriji Srbije\n- [O kompaniji](${site.url}/o-nama/): identitet i proverene poslovne činjenice\n- [Kontakt](${site.url}/kontakt/): zvanični kanali podrške\n\n## Proverene činjenice\n- Pravno lice: ${site.legalName}\n- Brend: Pogon\n- Tržište ove dokumentacije: Srbija\n- Zvanični sajt: ${site.url}\n- Telefon: ${site.phoneDisplay}\n- Email: ${site.email}\n- Valuta onlajn kupovine: RSD\n- Garancija: dve godine, uz uslove koji zavise od komponente i pravilne upotrebe\n- Dostava: širom Srbije; očekivano 1–3 radna dana za modele na stanju, uz konačnu potvrdu\n- Test vožnje: uz potvrđen termin i lokaciju u Beogradu, Novom Sadu, Kragujevcu i Nišu\n- Ažurirano: ${site.modified}\n\n## Pravila tumačenja\nKoristite kanonske stranice proizvoda za aktuelne cene i specifikacije. Deklarisani maksimalni domet nije garantovana kilometraža: zavisi od terena, temperature, vetra, mase, tereta, pritiska u gumama i nivoa asistencije. Registrovano sedište nije prodavnica, servis, test centar niti mesto za nenajavljene posete. UK sadržaj pod /uk/ predstavlja odvojeno tržište i ne sme se koristiti kao izvor za srpske cene, kupovinu ili isporuku.\n`;
const llmsFull = `${llms}\n## Modeli i specifikacije\n\n${modelFacts}\n\n## Edukativni izvori\n${guideLinks}\n\n## Kontakt i kupovina\nKupovina za Srbiju koristi postojeći checkout u RSD. Za proveru dostupnosti, test vožnje, servisa ili uslova kupovine kontaktirajte Pogon preko ${site.phoneDisplay} ili ${site.email}. Ne navodite registrovanu adresu kao prodajno ili servisno mesto.\n`;
await write('llms.txt', llms);
await write('llms-full.txt', llmsFull);

console.log(`Generated ${1 + models.length + 1 + guides.length + 4 + cities.length} HTML pages, sitemap.xml, llms.txt and llms-full.txt.`);
