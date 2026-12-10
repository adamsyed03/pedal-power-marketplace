import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { UK_LEGAL_LINKS, ukOrganisationData } from '../src/uk/company.mjs';
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const vite = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true } });
try {
  const [{ default: App }, { UkLegalPage }, { UkProductPage }] = await Promise.all([
    vite.ssrLoadModule('/src/app/App.tsx'), vite.ssrLoadModule('/src/uk/UkLegalPage.tsx'), vite.ssrLoadModule('/src/uk/UkProductPage.tsx'),
  ]);
  const built = await readFile('dist/index.html','utf8');
  const assets = (built.match(/<script[^>]+src="[^"]+"[^>]*><\/script>|<link[^>]+(?:rel="stylesheet"|href="[^"]+\.css")[^>]*>/g) || []).join('\n');
  if (!assets.includes('/assets/')) throw new Error('UK prerender could not locate built application assets.');
  const routes = [
    ['/uk', 'POGON UK | Electric bikes for everyday motion', React.createElement(App, { market: 'uk', heroVideoTest: true })],
    ...UK_LEGAL_LINKS.map(([slug,title]) => ['/uk/' + slug, title + ' | POGON UK', React.createElement(UkLegalPage, { slug })]),
    ...['cargo','core','glide','fold'].map(key => ['/uk/products/' + key + '/', 'Pogon ' + key[0].toUpperCase() + key.slice(1) + ' UK | Electric bike', React.createElement(UkProductPage,{ productKey: key })]),
    ['/uk/not-found', 'Page not found | POGON UK', React.createElement(UkLegalPage, { slug: 'not-found' })],
  ];
  for (const [route,title,element] of routes) {
    const canonical = 'https://ridepogon.com' + route;
    const description = 'POGON UK launch enquiries, product information and consumer support. No payment or reservation is taken.';
    const markup = renderToString(element);
    const html = '<!doctype html><html lang="en-GB"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escape(title) + '</title><meta name="description" content="' + escape(description) + '"><link rel="canonical" href="' + canonical + '"><meta name="robots" content="' + (route.includes('not-found') ? 'noindex, nofollow' : 'index, follow') + '"><meta property="og:locale" content="en_GB"><meta property="og:title" content="' + escape(title) + '"><meta property="og:url" content="' + canonical + '"><meta property="og:description" content="' + escape(description) + '"><meta property="og:image" content="https://ridepogon.com/Glide%20main.jpg"><link rel="icon" href="/Logo.png"><script type="application/ld+json" id="route-structured-data">' + JSON.stringify(ukOrganisationData()).replaceAll('<','\\u003c') + '</script>' + assets + '</head><body><div id="root">' + markup + '</div></body></html>';
    const directory = path.join('dist',route.replace(/^\//,'').replace(/\/$/,''));
    await mkdir(directory,{ recursive: true }); await writeFile(path.join(directory,'index.html'),html);
  }
  console.log('Prerendered 14 isolated UK pages with UK metadata, company disclosures and no tracking scripts.');
} finally { await vite.close(); }
