import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { productPriceMetadata } from './preorder-metadata.mjs';

const projectRoot = process.cwd();
const indexPath = path.join(projectRoot, 'index.html');
const startMarker = '<!-- POGON_HOME_SSR_START -->';
const endMarker = '<!-- POGON_HOME_SSR_END -->';

const vite = await createServer({
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true },
});

try {
  const { default: App } = await vite.ssrLoadModule('/src/app/App.tsx');
  const { products } = await vite.ssrLoadModule('/src/lib/products.ts');
  const homepageMarkup = renderToString(React.createElement(App, { heroVideoTest: true }));

  const requiredContent = [
    'id="modeli"',
    'Pogon Cargo+',
    'Pogon Core+',
    'Pogon Glide',
    'id="zasto-pogon"',
    'id="test-voznja"',
    'id="kviz"',
    'id="iskustva"',
    '>FAQ<',
    'Garancije',
    'Servis',
  ];
  const missingContent = requiredContent.filter((snippet) => !homepageMarkup.includes(snippet));
  if (missingContent.length) {
    throw new Error(`Homepage prerender is missing required content: ${missingContent.join(', ')}`);
  }

  const previousHtml = await readFile(indexPath, 'utf8');
  let indexHtml = previousHtml;
  // Keep the homepage's existing product graph aligned with the visible
  // catalog. Otherwise prerendering updates cards but leaves old search prices.
  indexHtml = indexHtml.replace(/<script([^>]*\btype=["']application\/ld\+json["'][^>]*)>([\s\S]*?)<\/script>/g, (script, attributes, source) => {
    const graph = JSON.parse(source);
    const refreshProducts = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node['@type'] === 'Product') {
        const key = String(node.sku || '').replace(/^POGON-/, '').toLowerCase();
        const product = products.find((entry) => entry.key === key && entry.category === 'bike');
        if (product) {
          const metadata = productPriceMetadata(product);
          const { priceValidUntil, availabilityEnds, ...previousOffer } = node.offers || {};
          node.offers = {
            ...previousOffer,
            ...metadata.offerFields,
          };
        }
      }
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(refreshProducts);
        else refreshProducts(value);
      }
    };
    refreshProducts(graph);
    return `<script${attributes}>${JSON.stringify(graph, null, 2).replaceAll('<', '\\u003c')}</script>`;
  });
  const startIndex = indexHtml.indexOf(startMarker);
  const endIndex = indexHtml.indexOf(endMarker);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error('Homepage prerender markers are missing or out of order in index.html.');
  }

  const prerenderedRoot = `${startMarker}\n      <div id="root" data-prerendered-home="true">${homepageMarkup}</div>\n      ${endMarker}`;
  const nextHtml = `${indexHtml.slice(0, startIndex)}${prerenderedRoot}${indexHtml.slice(endIndex + endMarker.length)}`;
  if (nextHtml !== previousHtml) await writeFile(indexPath, nextHtml, 'utf8');

  console.log(`Prerendered homepage into index.html (${homepageMarkup.length.toLocaleString('en-US')} characters).`);
} finally {
  await vite.close();
}
