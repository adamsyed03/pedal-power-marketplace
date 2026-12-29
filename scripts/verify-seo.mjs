import { access, readFile, readdir } from 'node:fs/promises';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cities } from './seo-content.mjs';
import { UK_LEGAL_LINKS } from '../src/uk/company.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public');
const productDir = join(root, 'products');
const failures = [];
const warnings = [];

async function filesBelow(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => entry.isDirectory()
    ? filesBelow(join(directory, entry.name))
    : [join(directory, entry.name)]));
  return nested.flat();
}

const publicFiles = await filesBelow(publicDir);
const productFiles = await filesBelow(productDir);
const htmlFiles = [join(root, 'index.html'), ...productFiles.filter((file) => extname(file) === '.html'), ...publicFiles.filter((file) => extname(file) === '.html' && !/^google.*\.html$/i.test(file.split(/[\\/]/).at(-1)))];
const knownSpaRoutes = new Set([
  '/checkout', '/kviz', '/uslovi-kupovine', '/informacije-o-trgovcu', '/dostava', '/reklamacije',
  '/povracaj-sredstava', '/privatnost', '/bezbednost-placanja', '/payment/card', '/payment/success', '/payment/failed',
]);
const routeForFile = (file) => {
  if (file === join(root, 'index.html')) return '/';
  const baseDirectory = file.startsWith(`${productDir}${sep}`) ? root : publicDir;
  const local = relative(baseDirectory, file).split(sep).join('/');
  if (local === '404.html') return '/404.html';
  return local.endsWith('/index.html') ? `/${local.slice(0, -10)}` : `/${local}`;
};
const routes = new Set(htmlFiles.map(routeForFile));
// These two standalone experiences intentionally stay out of organic search.
const noindexRoutes = new Set(['/pretplata/', '/uzbrdo/']);
// UK pages are generated in dist, not in public. Keep this list aligned with
// prerender-uk.mjs and verify the actual output via npm run uk:check after build.
const ukRoutes = new Set([
  '/uk',
  ...UK_LEGAL_LINKS.map(([slug]) => `/uk/${slug}`),
  ...['cargo', 'core', 'glide', 'fold'].map((key) => `/uk/products/${key}/`),
]);
const titles = new Map();
const canonicals = new Map();

function count(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

function capture(source, pattern) {
  return source.match(pattern)?.[1]?.trim() || '';
}

function fail(file, message) {
  failures.push(`${relative(root, file)}: ${message}`);
}

for (const file of htmlFiles) {
  const source = await readFile(file, 'utf8');
  const route = routeForFile(file);
  const is404 = route === '/404.html';
  const expectsNoindex = noindexRoutes.has(route);
  const isProductPdp = file.startsWith(`${productDir}${sep}`);
  const isSerbianSeoPage = file === join(root, 'index.html') || isProductPdp || (
    file.startsWith(`${publicDir}${sep}`) && !route.startsWith('/electric-bikes/') && route !== '/404.html'
  );
  const title = capture(source, /<title>([\s\S]*?)<\/title>/i);
  const description = capture(source, /<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  const canonical = capture(source, /<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
  const robots = capture(source, /<meta\s+name=["']robots["']\s+content=["']([^"']+)["']/i);

  if (!title) fail(file, 'missing title');
  if (!description) fail(file, 'missing meta description');
  if (!is404 && route !== '/uzbrdo/' && !canonical) fail(file, 'missing canonical');
  if (!is404 && canonical && !canonical.startsWith('https://ridepogon.com/')) fail(file, `canonical is not on canonical host: ${canonical}`);
  if (!robots) fail(file, 'missing robots directive');
  if (expectsNoindex && !/\bnoindex\b/i.test(robots)) fail(file, 'expected a noindex directive');
  if (!is404 && !expectsNoindex && /noindex/i.test(robots)) fail(file, 'indexable page is marked noindex');
  if (isSerbianSeoPage && !expectsNoindex && !/<link\s+rel=["']alternate["']\s+type=["']text\/plain["']\s+href=["']\/llms\.txt["']/i.test(source)) fail(file, 'missing llms.txt discovery link');

  // Uzbrdo has a second heading in a hidden fallback for days without a quiz.
  const primaryMarkup = route === '/uzbrdo/'
    ? source.replace(/<section\b[^>]*id="unavailable"\s+hidden[^>]*>[\s\S]*?<\/section>/i, '')
    : source;
  const h1Count = count(primaryMarkup, /<h1(?:\s|>)/gi);
  if (!is404 && h1Count !== 1) fail(file, `expected one H1, found ${h1Count}`);

  if (isProductPdp) {
    const section = capture(source, /<section\b[^>]*\bid="test-ride"[^>]*>([\s\S]*?)<\/section>/i);
    const links = new Set([...section.matchAll(/<a\b[^>]*\shref=["']([^"']+)["']/gi)].map((match) => match[1]));
    for (const city of cities) {
      const href = `/elektricni-bicikli/${city.slug}/`;
      if (!links.has(href)) fail(file, `missing test-ride city link: ${href}`);
    }
  }

  for (const image of source.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\salt=["'][^"']*["']/i.test(image[0])) fail(file, `image missing alt: ${image[0].slice(0, 90)}`);
    if (!/\bwidth=["']\d+["']/i.test(image[0]) || !/\bheight=["']\d+["']/i.test(image[0])) {
      warnings.push(`${relative(root, file)}: image lacks numeric width/height`);
    }
  }

  for (const script of source.matchAll(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed = JSON.parse(script[1]);
      const serialized = JSON.stringify(parsed);
      if (/AggregateRating|"Review"/.test(serialized) && !isProductPdp) fail(file, 'contains prohibited unverified rating/review schema');
      if (isProductPdp) {
        for (const required of ['"@type":"OnlineStore"', '"@type":"WebPage"', '"sku":"POGON-', '"additionalProperty"']) {
          if (!serialized.includes(required)) fail(file, `product graph missing ${required}`);
        }
      }
    } catch (error) {
      fail(file, `invalid JSON-LD: ${error.message}`);
    }
  }

  if (!is404) {
    if (titles.has(title)) fail(file, `duplicate title also used by ${titles.get(title)}`);
    else titles.set(title, relative(root, file));
    if (canonical && canonicals.has(canonical)) fail(file, `duplicate canonical also used by ${canonicals.get(canonical)}`);
    else if (canonical) canonicals.set(canonical, relative(root, file));
  }

  for (const match of source.matchAll(/<a\b[^>]*\shref=["']([^"']+)["'][^>]*>/gi)) {
    const href = match[1];
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const pathname = href.split('#')[0].split('?')[0] || '/';
    if (knownSpaRoutes.has(pathname) || routes.has(pathname) || routes.has(`${pathname}/`)) continue;
    if (extname(pathname)) {
      try { await access(join(publicDir, decodeURIComponent(pathname.slice(1)))); }
      catch { fail(file, `broken asset/document link: ${href}`); }
      continue;
    }
    fail(file, `broken internal link: ${href}`);
  }
}

const sitemap = await readFile(join(publicDir, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const uniqueSitemapUrls = new Set(sitemapUrls);
if (sitemapUrls.length !== uniqueSitemapUrls.size) failures.push('public/sitemap.xml: duplicate URL');
for (const url of sitemapUrls) {
  if (!url.startsWith('https://ridepogon.com/')) failures.push(`public/sitemap.xml: wrong canonical host ${url}`);
  if (/checkout|payment|api|admin|\?/.test(url)) failures.push(`public/sitemap.xml: private or variant URL included ${url}`);
  const pathname = new URL(url).pathname;
  if (noindexRoutes.has(pathname) || noindexRoutes.has(`${pathname}/`)) {
    failures.push(`public/sitemap.xml: noindex route included ${pathname}`);
  }
  if (!ukRoutes.has(pathname) && !knownSpaRoutes.has(pathname.replace(/\/$/, '')) && !routes.has(pathname) && !routes.has(pathname.endsWith('/') ? pathname : `${pathname}/`)) {
    failures.push(`public/sitemap.xml: unresolved route ${pathname}`);
  }
}

const robots = await readFile(join(publicDir, 'robots.txt'), 'utf8');
if (!robots.includes('Sitemap: https://ridepogon.com/sitemap.xml')) failures.push('public/robots.txt: canonical sitemap missing');
for (const route of ['/checkout', '/payment/', '/api/']) {
  if (!robots.includes(`Disallow: ${route}`)) failures.push(`public/robots.txt: missing disallow for ${route}`);
}

const llms = await readFile(join(publicDir, 'llms.txt'), 'utf8');
const llmsFull = await readFile(join(publicDir, 'llms-full.txt'), 'utf8');
for (const required of ['Pogon Mobility', 'Tržište ove dokumentacije: Srbija', 'Valuta onlajn kupovine: RSD', '/products/cargo/', '/products/core/', '/products/glide/', 'UK sadržaj pod /uk/ predstavlja odvojeno tržište']) {
  if (!llms.includes(required)) failures.push(`public/llms.txt: missing verified fact or market boundary: ${required}`);
}
for (const model of ['Pogon Cargo+', 'Pogon Core+', 'Pogon Glide']) {
  if (!llmsFull.includes(`### ${model}`)) failures.push(`public/llms-full.txt: missing model facts for ${model}`);
}
if (!llmsFull.includes('## Edukativni izvori')) failures.push('public/llms-full.txt: missing guide source index');

const guideFiles = htmlFiles.filter((file) => /public[\\/]vodici[\\/][^\\/]+[\\/]index\.html$/.test(file));
for (const file of guideFiles) {
  const source = await readFile(file, 'utf8');
  const visible = source
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[^;]+;/g, ' ');
  const words = visible.trim().split(/\s+/).filter(Boolean).length;
  if (words < 700) warnings.push(`${relative(root, file)}: ${words} visible words (review depth)`);
}

if (warnings.length) {
  console.warn(`SEO warnings (${warnings.length}):`);
  warnings.forEach((warning) => console.warn(`- ${warning}`));
}
if (failures.length) {
  console.error(`SEO verification failed (${failures.length}):`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log(`SEO verification passed for ${htmlFiles.length} HTML files and ${sitemapUrls.length} sitemap URLs.`);
}
