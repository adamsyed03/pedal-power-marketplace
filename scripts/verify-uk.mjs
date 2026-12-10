import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { UK_LEGAL_LINKS, UK_COMPANY, UK_DISCLOSURE } from '../src/uk/company.mjs';
const paths = ['/uk', ...UK_LEGAL_LINKS.map(([slug])=>'/uk/'+slug), ...['cargo','core','glide','fold'].map(k=>'/uk/products/'+k+'/'), '/uk/not-found'];
const config = JSON.parse(await readFile('vercel.json','utf8'));
let checkedLinks=0;
for (const route of paths) {
  const filename = 'dist' + route.replace(/\/$/,'') + '/index.html';
  const html=await readFile(filename,'utf8');
  assert.match(html,/<html lang="en-GB">/); assert.ok(html.includes(UK_DISCLOSURE),filename);
  assert.ok(html.includes('<title>') && html.includes('| POGON UK') || html.includes('Pogon '),filename);
  const json = html.match(/<script[^>]*id="route-structured-data"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  const org = JSON.parse(json); assert.equal(org.legalName,UK_COMPANY.legalName); assert.equal(org.telephone,undefined);
  for (const [slug] of UK_LEGAL_LINKS) { assert.ok(html.includes('href="/uk/'+slug+'"'),filename + ': ' + slug); checkedLinks++; }
  assert.ok(html.includes('Cookie Settings'),filename);
  assert.doesNotMatch(html,/googletagmanager\.com|connect\.facebook\.net|facebook\.com\/tr|<noscript>.*tr\?id=/);
  assert.doesNotMatch(html,/\+44 7403|\+381|[0-9] RSD|Sold out/);
  for (const match of html.matchAll(/(?:src|href)="(\/(?:assets\/[^"]+|app\.css))"/g)) await access('dist'+match[1]);
  const rewrite = config.routes.find(r=>r.dest && !r.has && new RegExp(r.src).test(route));
  assert.ok(rewrite,route); const target=route.replace(new RegExp(rewrite.src),rewrite.dest);
  await access('dist'+target);
}
const returns=await readFile('dist/uk/returns-and-refunds/index.html','utf8');
assert.match(returns,/Download cancellation form/);assert.match(returns,/Print cancellation form/);assert.match(returns,/MODEL CANCELLATION FORM/);
console.log('Verified '+paths.length+' UK documents, '+checkedLinks+' legal links, route destinations, built assets, UK company data, cancellation form and absence of embedded advertising.');
