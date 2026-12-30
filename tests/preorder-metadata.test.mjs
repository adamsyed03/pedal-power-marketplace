import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRODUCTS } from '../api/_lib/catalog.mjs';
import { getPreorderOffer } from '../src/lib/preorder.mjs';

test('homepage and product search offers match current server prices and the preorder deadline', () => {
  for (const path of ['index.html', 'products/core/index.html', 'products/cargo/index.html', 'products/glide/index.html']) {
    const source = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    const found = [];
    const inspect = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node['@type'] === 'Product') found.push(node);
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(inspect);
        else inspect(value);
      }
    };
    for (const [, json] of source.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) inspect(JSON.parse(json));
    assert.equal(found.length, path === 'index.html' ? 3 : 1, path);
    for (const product of found) {
      const key = product.sku.replace(/^POGON-/, '').toLowerCase();
      const catalog = PRODUCTS[key];
      assert.ok(catalog, `${path}: known product ${key}`);
      const offer = getPreorderOffer(key, catalog.unitPriceRsd);
      assert.equal(Number(product.offers.price), offer.isOpen ? offer.fullPriceRsd : offer.regularPriceRsd, `${path}: ${key} full price`);
      assert.equal(product.offers.priceCurrency, 'RSD');
      assert.equal(product.offers.availability, offer.isOpen ? 'https://schema.org/PreOrder' : 'https://schema.org/OutOfStock');
      if (offer.isOpen) assert.equal(product.offers.priceValidUntil, '2027-01-20');
    }
  }
});
