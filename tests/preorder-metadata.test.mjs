import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRODUCTS } from '../api/_lib/catalog.mjs';
import { PREORDER_ENDS_AT } from '../src/lib/preorder.mjs';
import { PREORDER_POLICY } from '../src/lib/preorder-policy.mjs';
import { productPriceMetadata } from '../scripts/preorder-metadata.mjs';
import { models as seoModels } from '../scripts/seo-content.mjs';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';

const NOW = '2026-12-30T15:00:00.000Z';
const metadata = (key, now = NOW, policyConfig) => productPriceMetadata({ key, priceRsd: PRODUCTS[key].unitPriceRsd, available: PRODUCTS[key].available }, now, policyConfig);

test('campaign prices remain visible while launch gates keep payment availability closed', () => {
  for (const [key, expectedPrice, expectedAdvance] of [['core', 130_500, 13_050], ['cargo', 124_620, 12_462]]) {
    const actual = metadata(key);
    assert.equal(actual.preorderOffer.campaignOpen, true);
    assert.equal(actual.preorderOffer.isOpen, false);
    assert.equal(actual.priceRsd, expectedPrice);
    assert.equal(actual.preorderOffer.depositRsd, expectedAdvance);
    assert.equal(actual.offerFields.price, String(expectedPrice));
    assert.equal(actual.offerFields.availability, 'https://schema.org/OutOfStock');
    assert.equal(actual.offerFields.priceValidUntil, '2027-01-20');
    assert.equal(actual.offerFields.availabilityEnds, undefined);
  }
});

test('expired campaign metadata restores regular prices and removes expired price and availability dates', () => {
  for (const key of ['core', 'cargo']) {
    const actual = metadata(key, PREORDER_ENDS_AT);
    assert.equal(actual.preorderOffer.campaignOpen, false);
    assert.equal(actual.priceRsd, PRODUCTS[key].unitPriceRsd);
    assert.equal(actual.offerFields.price, String(PRODUCTS[key].unitPriceRsd));
    assert.equal(actual.offerFields.availability, 'https://schema.org/OutOfStock');
    assert.equal(actual.offerFields.priceValidUntil, undefined);
    assert.equal(actual.offerFields.availabilityEnds, undefined);
    assert.equal(actual.referencePriceRsd, null);
  }
});

test('metadata advertises preorder availability only for an eligible delivery method', () => {
  const policy = confirmedPreorderPolicy();
  policy.models.core.latestDeliveryDate = null;
  policy.models.core.deliveryConfirmed = false;
  const actual = metadata('core', NOW, policy);
  assert.equal(actual.preorderOffer.deliveryMethod, 'pickup');
  assert.equal(actual.offerFields.availability, 'https://schema.org/PreOrder');
  assert.equal(actual.offerFields.availabilityEnds, PREORDER_ENDS_AT);
  policy.legalApproved = false;
  assert.equal(metadata('core', NOW, policy).offerFields.availability, 'https://schema.org/OutOfStock');
});

test('a reference price requires verified matching evidence even while the actual campaign price is published', () => {
  const policy = structuredClone(PREORDER_POLICY);
  policy.models.core.verifiedPreviousPrice = { verified: false, amountRsd: 145_000, evidenceRef: 'synthetic-reference' };
  assert.equal(metadata('core', NOW, policy).referencePriceRsd, null);
  assert.equal(metadata('core', NOW, policy).priceRsd, 130_500);
  policy.models.core.verifiedPreviousPrice.verified = true;
  assert.equal(metadata('core', NOW, policy).referencePriceRsd, 145_000);
  policy.models.core.verifiedPreviousPrice.amountRsd = 146_000;
  assert.equal(metadata('core', NOW, policy).referencePriceRsd, null);
});

test('ordinary available product metadata retains its catalog price and stock availability', () => {
  const actual = productPriceMetadata({ key: 'helmet', priceRsd: 2999, available: true }, NOW);
  assert.equal(actual.preorderOffer, null);
  assert.deepEqual(actual.offerFields, { price: '2999', availability: 'https://schema.org/InStock' });
});

test('in-stock Glide has full-price purchase metadata without a preorder advance or campaign deadline', () => {
  const glide = seoModels.find(model => model.slug === 'glide');
  assert.equal(glide.available, true);
  assert.equal(glide.price, PRODUCTS.glide.unitPriceRsd);
  for (const now of [NOW, PREORDER_ENDS_AT]) {
    const actual = productPriceMetadata({ key: glide.slug, priceRsd: glide.price, available: glide.available }, now, confirmedPreorderPolicy());
    assert.equal(actual.preorderOffer, null);
    assert.equal(actual.referencePriceRsd, null);
    assert.equal(actual.priceRsd, PRODUCTS.glide.unitPriceRsd);
    assert.deepEqual(actual.offerFields, { price: String(PRODUCTS.glide.unitPriceRsd), availability: 'https://schema.org/InStock' });
  }
});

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
      const expected = metadata(key, Date.now());
      assert.equal(Number(product.offers.price), expected.priceRsd, `${path}: ${key} full price`);
      assert.equal(product.offers.priceCurrency, 'RSD');
      assert.equal(product.offers.availability, expected.offerFields.availability);
      assert.equal(product.offers.priceValidUntil, expected.offerFields.priceValidUntil);
      assert.equal(product.offers.availabilityEnds, expected.offerFields.availabilityEnds);
    }
  }
});
