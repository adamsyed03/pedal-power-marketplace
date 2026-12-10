import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { CONSENT_KEY, CONSENT_MAX_AGE_MS, parseConsent, noOptionalConsent, saveConsent, readConsent, clearOptionalStorage, isUkPath } from '../src/uk/consent.mjs';
import { UK_COMPANY, UK_LEGAL_LINKS, ukOrganisationData } from '../src/uk/company.mjs';
import { normalizeUkEnquiry, ukLeadRecord, ukContactEmail, ukRequestAllowed } from '../api/_lib/uk-enquiry.mjs';

test('consent fails closed for missing, malformed, expired, future and old-version choices', () => {
  const now = Date.now(); const good = { ...noOptionalConsent(), version: 1, savedAt: now };
  assert.deepEqual(parseConsent(JSON.stringify(good), now),good);
  for (const bad of [null, '{}','x', JSON.stringify({...good,version:0}),JSON.stringify({...good,essential:false}),JSON.stringify({...good,analytics:'yes'}),JSON.stringify({...good,savedAt:now+1}),JSON.stringify({...good,savedAt:now-CONSENT_MAX_AGE_MS})]) assert.equal(parseConsent(bad,now),null);
  assert.equal(isUkPath('/uk'),true); assert.equal(isUkPath('/uk/cookie-policy'),true); assert.equal(isUkPath('/ukulele'),false);
});

test('accept, reject, granular changes and storage failures preserve essential data', () => {
  const data = {}; const session = {}; let events = 0;
  const storage = store => Object.assign(store,{ getItem: k => store[k] ?? null, setItem: (k,v) => {store[k]=v}, removeItem: k => {delete store[k]} });
  globalThis.window = { localStorage: storage(data),sessionStorage: storage(session), dispatchEvent:()=>{ events++; }, location: { hostname:'ridepogon.com' } };
  globalThis.document = { cookie:'' }; globalThis.CustomEvent = class { constructor(type){ this.type=type; } };
  try {
    assert.equal(saveConsent({analytics:true,marketing:true,preferences:true}),true);
    assert.equal(readConsent().marketing,true);
    data['ph_test']='x'; data['_fbp']='x'; data['admin-session']='keep';
    clearOptionalStorage([]); assert.equal(data['admin-session'],'keep'); assert.ok(data[CONSENT_KEY]);
    clearOptionalStorage(['analytics']); assert.equal(data['ph_test'],undefined); assert.equal(data['_fbp'],'x');
    assert.equal(saveConsent({analytics:true,marketing:false,preferences:false}),true); assert.equal(readConsent().analytics,true); assert.equal(readConsent().marketing,false);
    assert.equal(saveConsent(noOptionalConsent()),true); clearOptionalStorage(); assert.equal(readConsent().analytics,false); assert.equal(data['_fbp'],undefined); assert.equal(data['admin-session'],'keep');
    assert.equal(events,3);
    window.localStorage = { getItem(){throw new Error()}, setItem(){throw new Error()} };
    assert.equal(readConsent(),null); assert.equal(saveConsent({analytics:true}),false);
  } finally { delete globalThis.window; delete globalThis.document; delete globalThis.CustomEvent; }
});

test('UK enquiry validation rejects invalid contact details, invented topics and marketing opt-ins', () => {
  const valid = {name:'Sample Customer',email:'customer@example.test',message:'Question about launch',requestType:'Product enquiry'};
  assert.equal(normalizeUkEnquiry(valid).email,valid.email);
  for (const patch of [{email:'bad'},{name:'x'},{message:''},{requestType:'arbitrary'},{marketingConsent:true}]) assert.throws(()=>normalizeUkEnquiry({...valid,...patch}),/INVALID_UK_ENQUIRY/);
  assert.throws(()=>normalizeUkEnquiry({kind:'lead',phone:'abc'}),/INVALID_UK_ENQUIRY/);
  const input = normalizeUkEnquiry({kind:'lead',name:'Sample Customer',phone:'07123456789',model:'core',source:'product-core',page:'https://evil.test',marketingConsent:false});
  const record = ukLeadRecord(input); assert.equal(record.phone,'+447123456789'); assert.match(record.source,/UK landing page/); assert.match(record.comment,/General marketing consent: no/); assert.match(record.comment,/Privacy notice version/); assert.match(record.comment,/Page: \/uk/);
  const notify = ukLeadRecord(normalizeUkEnquiry({kind:'lead',email:'sample@example.test',phone:'07123456789',leadType:'fold-notify',model:'fold'}));
  assert.match(notify.comment,/one Fold availability notification/);
  assert.equal(ukRequestAllowed({headers:{origin:'https://evil.test'}}),false);
  assert.equal(ukRequestAllowed({headers:{origin:'https://ridepogon.com'}}),true);
});

test('contact emails address the company without creating a marketing subscription', () => {
  const input = normalizeUkEnquiry({ name:'Sample Customer',email:'sample@example.test',message:'Please investigate my data protection complaint.',requestType:'Data protection complaint' });
  const email = ukContactEmail(input); assert.equal(email.to,UK_COMPANY.email); assert.equal(email.replyTo,input.email); assert.match(email.subject,/Data protection complaint/); assert.match(email.text,/no marketing subscription/);
});

test('UK company data, routes and unresolved fields are consistent', () => {
  assert.equal(UK_COMPANY.number,'17613323'); assert.equal(UK_COMPANY.telephone,null); assert.equal(UK_COMPANY.vatNumber,null);
  const org = ukOrganisationData(); assert.equal(org.legalName,UK_COMPANY.legalName); assert.equal(org.telephone,undefined); assert.equal(org.vatID,undefined);
  const routes = JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8')).routes;
  for (const [slug] of UK_LEGAL_LINKS) for (const path of ['/uk/'+slug,'/uk/'+slug+'/']) assert.ok(routes.some(r=>r.dest==='/uk/$1/index.html' && new RegExp(r.src).test(path)),path);
});


test('HTML fallback never starts advertising scripts on UK routes', () => {
  const html = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).filter(s=>/googletagmanager|connect\.facebook/.test(s));
  assert.equal(scripts.length,2);
  for (const pathname of ['/uk','/uk/1','/uk/products/core/','/uk/privacy-policy']) {
    let events=0;
    const browser={location:{pathname},addEventListener(){events++},setTimeout(){events++}};
    for (const script of scripts) vm.runInNewContext(script,{window:browser});
    assert.equal(events,0); assert.equal(browser.fbq,undefined); assert.equal(browser.dataLayer,undefined);
  }
  assert.doesNotMatch(html,/<noscript>[\s\S]*facebook\.com/);
});
