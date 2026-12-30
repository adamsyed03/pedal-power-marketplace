import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { confirmedPreorderPolicy } from './helpers/preorder-fixtures.mjs';
import { getPreorderPolicy } from '../src/lib/preorder-policy.mjs';
import { preorderKnownFacts } from '../src/lib/preorder-display.mjs';

const models = [
  { key: 'core', regular: '145.000 RSD', price: '130.500 RSD', deposit: '13.050 RSD', balance: '117.450 RSD' },
  { key: 'cargo', regular: '134.000 RSD', price: '124.620 RSD', deposit: '12.462 RSD', balance: '112.158 RSD' },
];
const visibleText = (html) => html.replace(/<[^>]*>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, value) => String.fromCodePoint(parseInt(value, 16)))
  .replace(/&#(\d+);/g, (_, value) => String.fromCodePoint(Number(value)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const buttons = (html) => [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
  .map(([, attributes, body]) => ({ attributes, text: visibleText(body) }));
const approvedFixture = () => {
  const policy = confirmedPreorderPolicy();
  Object.assign(policy.withdrawalForm, { version: 'synthetic-form', url: '/legal/test-only-form.pdf', sha256: 'a'.repeat(64) });
  return policy;
};

// Only this Vite test server receives an injectable policy. No production
// configuration, live approval flag, API, payment or email is changed.
const TEST_POLICY = '__pogonPreorderUiTestPolicy';
test('rendered Serbian preorder UI uses notices, opt-in consent and the shared launch gates', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const originalPolicy = globalThis[TEST_POLICY];
  let networkRequests = 0;
  globalThis.fetch = async () => { networkRequests++; throw new Error('Network is blocked in preorder UI tests.'); };
  const actualPolicyPath = fileURLToPath(new URL('../src/lib/preorder-policy.mjs', import.meta.url)).replaceAll('\\', '/');
  const virtualId = '\0preorder-ui-test-policy';
  let server;
  try {
    server = await createServer({
      root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'silent', esbuild: { jsx: 'automatic' },
      server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
      plugins: [{ name: 'inject-synthetic-preorder-policy', enforce: 'pre',
        resolveId(source) { if (source.endsWith('/preorder-policy.mjs')) return virtualId; },
        load(id) { if (id !== virtualId) return; return `
          export * from ${JSON.stringify(actualPolicyPath + '?actual')};
          import { getPreorderPolicy as actual, PREORDER_POLICY as original } from ${JSON.stringify(actualPolicyPath + '?actual')};
          export const PREORDER_POLICY = new Proxy({}, { get: (_target, key) => (globalThis.${TEST_POLICY} ?? original)[key] });
          export const getPreorderPolicy = (key, now = Date.now(), policy = PREORDER_POLICY, deliveryMethod = 'courier') => actual(key, now, policy, deliveryMethod);
          export const getPreorderEligibility = getPreorderPolicy;
        `; },
      }],
    });
    const { ProductPurchasePanel } = await server.ssrLoadModule('/src/app/components/product/ProductPurchasePanel.tsx');
    const { default: App } = await server.ssrLoadModule('/src/app/App.tsx');
    const { ProductPage } = await server.ssrLoadModule('/src/app/components/product/ProductPage.tsx');
    const { Checkout, checkoutPayloadFingerprint, preorderPaymentAmounts } = await server.ssrLoadModule('/src/app/components/Checkout.tsx');
    const { PreorderKnownFacts } = await server.ssrLoadModule('/src/app/components/PreorderKnownFacts.tsx');
    const { preferredPreorderOffer } = await server.ssrLoadModule('/src/lib/preorder-display.mjs');
    const { getProductDetails } = await server.ssrLoadModule('/src/lib/productDetails.ts');
    const renderPanel = (key) => renderToStaticMarkup(createElement(ProductPurchasePanel, {
      details: getProductDetails(key), language: 'sr', now: Date.now(), purchasePanelRef: { current: null },
      onPreorder() { throw new Error('SSR must not initiate checkout.'); }, onBuyNow() {}, onTestRide() {},
    }));
    const renderCheckout = (key, delivery = 'courier', preorder = true) => {
      globalThis.window = { location: { search: `?model=${key}${preorder ? '&preorder=1' : ''}&lang=sr&delivery=${delivery}` }, localStorage: { getItem() { return null; } } };
      return renderToStaticMarkup(createElement(Checkout));
    };

    await t.test('in-stock Glide shows full payment and accepts ordinary and old preorder links', () => {
      delete globalThis[TEST_POLICY];
      const panel = renderPanel('glide');
      assert.ok(visibleText(panel).includes('Na stanju'));
      assert.ok(visibleText(panel).includes('165.000 RSD'));
      assert.doesNotMatch(visibleText(panel), /[Aa]vans|[Pp]rednarud|16\.500 RSD|148\.500 RSD/);
      const buy = buttons(panel).find((button) => button.text.startsWith('Kupi sada'));
      assert.ok(buy);
      assert.doesNotMatch(buy.attributes, /\bdisabled(?:\s|=|$)/);
      const whatsapp = decodeURIComponent(panel.match(/href="(https:\/\/wa\.me\/[^\"]+)"/)[1]);
      assert.ok(whatsapp.includes('želim da poručim Pogon Glide'));
      delete globalThis.window;
      const home = renderToStaticMarkup(createElement(App));
      assert.match(home, /href="\/checkout\?model=glide"/);
      assert.ok(visibleText(home).includes('165.000,00 RSD'));
      const page = renderToStaticMarkup(createElement(ProductPage, { productKey: 'glide', language: 'sr' }));
      assert.ok(visibleText(page).includes('Na stanju'));
      assert.doesNotMatch(visibleText(home + page), /16\.500(?:,00)? RSD|148\.500(?:,00)? RSD/);
      for (const preorder of [false, true]) {
        for (const [delivery, total] of [['courier', '168.900,00 RSD'], ['pickup', '165.000,00 RSD']]) {
          const checkout = visibleText(renderCheckout('glide', delivery, preorder));
          assert.ok(checkout.includes('Pogon Glide'));
          assert.ok(checkout.includes(total), `${delivery}: ${total}`);
          assert.doesNotMatch(checkout, /[Aa]vans|Preostalih 90%|16\.500,00 RSD|148\.500,00 RSD/);
        }
      }
    });

    for (const timestamp of ['2026-12-30T12:00:00.000Z', '2027-01-20T22:59:59.999Z']) {
      for (const model of models) await t.test(`${model.key} shows actual 10/90 amounts without unverified discount advertising at ${timestamp}`, (context) => {
        context.mock.method(Date, 'now', () => Date.parse(timestamp));
        globalThis[TEST_POLICY] = approvedFixture();
        const html = renderPanel(model.key);
        const text = visibleText(html);
        assert.ok(text.includes(`Cena za prednarudžbinu ${model.price} PDV uključen`));
        assert.ok(text.includes(`Danas plaćaš 10% ${model.deposit}`));
        assert.ok(text.includes(`Preostalih 90% ${model.balance}`));
        assert.ok(text.includes('20. januara 2027. (CET)'));
        assert.doesNotMatch(html, /<del\b|line-through|−10%|−7%/);
        const actions = buttons(html).filter((button) => button.text.startsWith('Prednaruči'));
        assert.equal(actions.length, 1);
        assert.equal(actions[0].text, `Prednaruči ${model.deposit}`);
        assert.doesNotMatch(actions[0].attributes, /\bdisabled(?:\s|=|$)/);
      });
    }

    await t.test('a previous-price claim is rendered only with configured verification evidence', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      const policy = approvedFixture();
      Object.assign(policy.models.core.verifiedPreviousPrice, { verified: true, amountRsd: 145_000, evidenceRef: 'synthetic-verified-history' });
      globalThis[TEST_POLICY] = policy;
      const html = renderPanel('core');
      const struck = [...html.matchAll(/<del\b[^>]*>([\s\S]*?)<\/del>/g)].map(([, body]) => visibleText(body));
      assert.deepEqual(struck, ['145.000 RSD']);
      assert.ok(visibleText(html).includes('−10%'));
    });

    for (const [label, change, expected] of [
      ['missing date', { latestDeliveryDate: null }, 'Datum isporuke još nije utvrđen.'],
      ['unconfirmed date', { deliveryConfirmed: false }, 'Planirani datum isporuke još nije potvrđen.'],
      ['past date', { latestDeliveryDate: '2026-12-29' }, 'Potvrđeni rok isporuke je prošao.'],
    ]) await t.test(`${label} blocks the product action and checkout`, (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      const policy = approvedFixture();
      Object.assign(policy.models.core, change);
      Object.assign(policy.models.core.fulfillment, { pickupReadyDate: change.latestDeliveryDate ?? null, pickupReadyConfirmed: change.deliveryConfirmed ?? true });
      globalThis[TEST_POLICY] = policy;
      const panel = renderPanel('core');
      const closed = buttons(panel).find((button) => button.text === 'Prednarudžbine su zatvorene');
      assert.ok(closed);
      assert.match(closed.attributes, /\bdisabled(?:\s|=|$)/);
      assert.ok(visibleText(panel).includes(expected));
      const checkout = renderCheckout('core');
      assert.ok(visibleText(checkout).includes(expected));
      const commit = buttons(checkout).find((button) => button.text === 'Poruči uz obavezu plaćanja');
      assert.ok(commit);
      assert.match(commit.attributes, /\bdisabled(?:\s|=|$)/);
    });

    await t.test('blocked production preorders keep full quotes visible and show only verified previous-price claims', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      delete globalThis[TEST_POLICY];
      for (const model of models) {
        const html = renderPanel(model.key);
        const text = visibleText(html);
        assert.ok(text.includes('Datum isporuke još nije utvrđen.'));
        assert.ok(text.includes(model.price));
        assert.ok(text.includes(`Avans 10% ${model.deposit}`));
        assert.ok(text.includes(`Preostalih 90% ${model.balance}`));
        assert.ok(text.includes('Plaćanje još nije dostupno.'));
        const struck = [...html.matchAll(/<del\b[^>]*>([\s\S]*?)<\/del>/g)].map(([, body]) => visibleText(body));
        assert.deepEqual(struck, model.key === 'glide' ? [] : [model.regular]);
        if (model.key !== 'glide') assert.ok(text.includes(model.key === 'core' ? '−10%' : '−7%'));
        else assert.doesNotMatch(html, /<del\b|line-through|−10%|−7%/);
        assert.equal(buttons(html).filter((button) => button.text.startsWith('Prednaruči')).length, 0);
        const closed = buttons(html).find((button) => button.text === 'Prednarudžbine su zatvorene');
        assert.ok(closed); assert.match(closed.attributes, /\bdisabled(?:\s|=|$)/);
      }
    });

    await t.test('blocked unverified quotes still show prices and advance amounts without discount claims', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      const policy = approvedFixture(); policy.legalApproved = false;
      globalThis[TEST_POLICY] = policy;
      for (const model of models) {
        const html = renderPanel(model.key), text = visibleText(html);
        assert.ok(text.includes(`Cena za prednarudžbinu ${model.price} PDV uključen`));
        assert.ok(text.includes(`Avans 10% ${model.deposit}`));
        assert.doesNotMatch(html, /<del\b|line-through|−10%|−7%/);
        assert.match(buttons(html).find((button) => button.text === 'Prednarudžbine su zatvorene').attributes, /\bdisabled(?:\s|=|$)/);
      }
    });

    await t.test('homepage and complete product pages show current quoted prices while checkout stays blocked', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      delete globalThis[TEST_POLICY]; delete globalThis.window;
      const home = renderToStaticMarkup(createElement(App));
      const homeText = visibleText(home);
      for (const model of models) {
        const expected = (amount) => amount.replace(' RSD', ',00 RSD');
        for (const amount of [model.price, model.deposit, model.balance]) assert.ok(homeText.includes(expected(amount)), `homepage ${model.key}: ${amount}`);
        const page = renderToStaticMarkup(createElement(ProductPage, { productKey: model.key, language: 'sr' }));
        const pageText = visibleText(page);
        for (const amount of [model.price, model.deposit, model.balance]) assert.ok(pageText.includes(amount) || pageText.includes(expected(amount)), `PDP ${model.key}: ${amount}`);
        assert.ok(buttons(page).filter((button) => button.text === 'Prednarudžbine su zatvorene').length >= 2);
      }
      assert.doesNotMatch(home, /href="\/checkout\?model=(?:core|cargo|glide)&amp;preorder=1/);
    });

    await t.test('confirmed dispatch, collection, shipping fee and bank details render without an invented receipt or payment deadline', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      delete globalThis[TEST_POLICY];
      const policy = getPreorderPolicy('core', Date.now());
      const panel = visibleText(renderPanel('core'));
      for (const expected of ['Spremno za lično preuzimanje od 1. februar 2027.', 'Slanje kurirskom službom: 1. februar 2027.', 'Datum slanja nije datum prijema', 'Najkasniji datum prijema pošiljke još nije potvrđen.', '3.900,00 RSD', 'Trenutak plaćanja dostave još nije potvrđen.', 'POGON MOBILITY DOO BEOGRAD', 'Banca Intesa', '160-6000002510266-40']) assert.ok(panel.includes(expected), expected);
      assert.ok(!panel.includes('Isporuka najkasnije do 1. februar 2027.'));
      assert.ok(visibleText(renderCheckout('core')).includes('trenutak plaćanja čeka potvrdu'));
      for (const [language, dispatch, unknown] of [['en', 'Courier dispatch:', 'The latest date of receipt has not yet been confirmed.'], ['ru', 'Отправка курьером:', 'Крайняя дата получения посылки ещё не подтверждена.']]) {
        const html = renderToStaticMarkup(createElement(PreorderKnownFacts, { facts: policy, language, deliveryMethod: 'courier' }));
        const text = visibleText(html);
        assert.ok(text.includes(dispatch)); assert.ok(text.includes(unknown)); assert.ok(text.includes('160-6000002510266-40'));
      }
      const pickup = preorderKnownFacts(policy, { deliveryMethod: 'pickup' }).join(' ');
      assert.match(pickup, /Spremno za lično preuzimanje/);
      assert.doesNotMatch(pickup, /Slanje kurirskom|prijema pošiljke|Kurirska dostava/);
      const saved = { fulfillment: { ...policy.fulfillment, dispatchDate: '2027-02-03', latestDeliveryDate: '2027-02-08' }, shipping: policy.shipping, balancePayment: policy.balancePayment };
      const savedText = visibleText(renderToStaticMarkup(createElement(PreorderKnownFacts, { facts: saved, saved: true, deliveryMethod: 'courier' })));
      assert.ok(savedText.includes('Slanje kurirskom službom: 3. februar 2027.'));
      assert.ok(savedText.includes('Isporuka najkasnije do 8. februar 2027.'));
      assert.deepEqual(preorderKnownFacts({ depositPercent: 25 }, { saved: true }), []);
    });

    await t.test('pickup-only eligibility enables the product action and selects pickup checkout while courier remains blocked', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      const policy = approvedFixture();
      policy.models.core.latestDeliveryDate = null; policy.models.core.deliveryConfirmed = false;
      globalThis[TEST_POLICY] = policy;
      const offer = preferredPreorderOffer('core', 145000, Date.now());
      assert.equal(offer.deliveryMethod, 'pickup'); assert.equal(offer.isOpen, true);
      const action = buttons(renderPanel('core')).find((button) => button.text.startsWith('Prednaruči'));
      assert.ok(action); assert.doesNotMatch(action.attributes, /\bdisabled(?:\s|=|$)/);
      const html = renderCheckout('core', 'pickup');
      const pickupChoice = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find(([, , body]) => visibleText(body).startsWith('Lično preuzimanje'));
      assert.ok(pickupChoice); assert.match(pickupChoice[1], /aria-pressed="true"/);
      assert.ok(visibleText(html).includes('Spremno za lično preuzimanje od 1. februar 2027.'));
      assert.doesNotMatch(visibleText(html), /Slanje kurirskom službom:|Najkasniji datum prijema pošiljke/);
    });

    await t.test('checkout presents product, price, seller, delivery and withdrawal notices with separate unticked consents', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      globalThis[TEST_POLICY] = approvedFixture();
      const html = renderCheckout('core');
      const text = visibleText(html);
      for (const expected of ['Pogon Core+', '250 W', '840 Wh', '130.500,00 RSD', '13.050,00 RSD', '117.450,00 RSD', 'PDV', 'Isporuka najkasnije do 1. februar 2027.', 'POGON MOBILITY DOO', 'Temišvarska 25B', 'pogonmobility@gmail.com', '14 dana', 'DRAFT FOR LAWYER REVIEW', 'Synthetic balance payment terms.', 'Synthetic return-cost rule.']) assert.ok(text.includes(expected), expected);
      const inputs = [...html.matchAll(/<input\b[^>]*>/g)].map((match) => match[0]);
      for (const name of ['termsAccepted', 'withdrawalNoticeRead']) {
        const checkbox = inputs.find((input) => input.includes(`name="${name}"`));
        assert.ok(checkbox);
        assert.match(checkbox, /\brequired(?:\s|=|$)/);
        assert.doesNotMatch(checkbox, /\bchecked(?:\s|=|$)/);
      }
      const fiscal = inputs.find((input) => input.includes('name="fiscalEmailConsent"'));
      assert.ok(fiscal);
      assert.doesNotMatch(fiscal, /\brequired(?:\s|=|$)|\bchecked(?:\s|=|$)/);
      const commit = buttons(html).filter((button) => button.text === 'Poruči uz obavezu plaćanja');
      assert.equal(commit.length, 1);
      assert.match(commit[0].attributes, /\bdisabled(?:\s|=|$)/);
      assert.ok(html.indexOf('Specifikacija pre potvrde porudžbine') < html.indexOf('Poruči uz obavezu plaćanja</button>'));
      assert.doesNotMatch(html, /<del\b|line-through|−10%|−7%/);
    });

    await t.test('payable-now summary includes advance courier shipping while pickup remains free', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2026-12-30T12:00:00Z'));
      const policy = approvedFixture();
      policy.shipping.chargeWhen = 'advance';
      globalThis[TEST_POLICY] = policy;
      const text = visibleText(renderCheckout('core'));
      assert.ok(text.includes('Avans 10% 13.050,00 RSD'));
      assert.ok(text.includes('Ukupno za plaćanje sada 16.950,00 RSD'));
      assert.deepEqual(preorderPaymentAmounts(13_050, 'courier', policy.shipping), { shippingFeeRsd: 3900, deliveryFeeRsd: 3900, totalRsd: 16_950 });
      assert.deepEqual(preorderPaymentAmounts(13_050, 'pickup', policy.shipping), { shippingFeeRsd: 0, deliveryFeeRsd: 0, totalRsd: 13_050 });
      policy.shipping.chargeWhen = 'balance';
      assert.deepEqual(preorderPaymentAmounts(13_050, 'courier', policy.shipping), { shippingFeeRsd: 3900, deliveryFeeRsd: 0, totalRsd: 13_050 });
    });

    await t.test('the retry signature ignores CAPTCHA refresh and changes for actual submitted order data', () => {
      const payload = { customer: { email: 'synthetic@example.test', street: 'Street 1' }, purchaseType: 'preorder', items: [{ product: 'core', quantity: 1 }], deliveryMethod: 'courier', language: 'sr', termsAccepted: true, withdrawalNoticeRead: true, fiscalEmailConsent: false, termsVersion: 'synthetic-terms', withdrawalVersion: 'synthetic-notice', fullPriceRsd: 130500, depositRsd: 13050, balanceRsd: 117450, depositPercent: 10, deliveryFeeRsd: 3900, totalRsd: 16950, promisedDeliveryDate: '2027-02-01', policyVersion: 'synthetic-policy', captchaToken: 'first-token' };
      const signature = checkoutPayloadFingerprint(payload);
      assert.equal(checkoutPayloadFingerprint({ ...payload, captchaToken: 'refreshed-token' }), signature);
      for (const changed of [{ customer: { ...payload.customer, email: 'another@example.test' } }, { customer: { ...payload.customer, street: 'Street 2' } }, { deliveryMethod: 'pickup' }, { language: 'en' }, { fiscalEmailConsent: true }, { withdrawalNoticeRead: false }, { termsVersion: 'new-terms' }, { withdrawalVersion: 'new-notice' }, { totalRsd: 13050 }, { promisedDeliveryDate: '2027-02-02' }, { policyVersion: 'new-policy' }, { items: [{ product: 'cargo', quantity: 1 }] }]) assert.notEqual(checkoutPayloadFingerprint({ ...payload, ...changed }), signature);
    });

    await t.test('exact campaign cutoff disables all product preorder actions even with a confirmed policy', (context) => {
      context.mock.method(Date, 'now', () => Date.parse('2027-01-20T23:00:00.000Z'));
      globalThis[TEST_POLICY] = approvedFixture();
      for (const model of models) {
        const html = renderPanel(model.key);
        const action = buttons(html).find((button) => button.text === 'Prednarudžbine su zatvorene');
        assert.ok(action);
        assert.match(action.attributes, /\bdisabled(?:\s|=|$)/);
        assert.doesNotMatch(html, /<a\b[^>]*href=["'][^"']*\/checkout(?:[/?#"'])/);
      }
    });
    assert.equal(networkRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow;
    if (originalPolicy === undefined) delete globalThis[TEST_POLICY]; else globalThis[TEST_POLICY] = originalPolicy;
    await server?.close();
  }
});
